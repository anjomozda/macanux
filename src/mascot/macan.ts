import type { SystemEvents } from '../core/events.ts';
import { pick } from '../core/random.ts';
import { createStore, type Store } from '../core/store.ts';
import type { System } from '../core/system.ts';
import type { PersistedStore } from '../storage/persisted.ts';
import { CATNIP_LINES, isWild, untilCatnip } from './catnip.ts';
import {
  applyEffect,
  moodOf,
  passTime,
  type Effect,
  type MacanMemory,
  type Mood,
} from './needs.ts';
import type { Pose, Reaction, ReactionContext, ReactionSet, Trigger } from './types.ts';

export interface Body {
  /** What he was told to do. Without it he does what cats do. */
  pose: Pose | undefined;
  asleep: boolean;
  mood: Mood;
}

/** Pets he puts up with within half a minute. */
const PATIENCE = 6;
/** Milliseconds between two remarks that nobody has asked for, after catnip. */
const BABBLE = 11_000;

/** Macan himself: what he remembers, how he feels and when he comments. */
export class Macan {
  readonly body: Store<Body>;
  readonly #system: System;
  readonly #memory: PersistedStore<MacanMemory>;
  readonly #reactions: ReadonlyMap<Trigger, ReactionSet>;
  readonly #happened = new Map<Trigger, number[]>();
  readonly #used = new Map<Reaction, number>();
  #lastLine = '';
  #poseUntil = 0;
  #annoyedUntil = 0;
  /** Set when somebody sent him to bed. Then typing does not wake him. */
  #tuckedIn = false;
  /** The catnip worked when somebody looked the last time. */
  #wasWild = false;
  #babbleAt = 0;

  constructor(
    system: System,
    memory: PersistedStore<MacanMemory>,
    reactions: Iterable<ReactionSet>,
  ) {
    this.#system = system;
    this.#memory = memory;
    const byTrigger = new Map<Trigger, ReactionSet>();
    for (const set of reactions) {
      const known = byTrigger.get(set.on);
      // Several files may talk about the same event. Their reactions are tried in order.
      byTrigger.set(
        set.on,
        known ? { on: set.on, reactions: [...known.reactions, ...set.reactions] } : set,
      );
    }
    this.#reactions = byTrigger;
    this.body = createStore<Body>({ pose: undefined, asleep: false, mood: 'content' });
    this.#refresh();
    system.events.onAny((type, payload) => this.#notice(type, payload));
  }

  /** His needs right now. */
  get memory(): MacanMemory {
    return passTime(this.#memory.get(), this.#system.now(), this.body.get().asleep);
  }

  get mood(): Mood {
    const { asleep } = this.body.get();
    return moodOf(this.memory, { asleep, wild: this.wild, annoyed: this.annoyed });
  }

  /** Under the influence of catnip, and awake. */
  get wild(): boolean {
    return !this.body.get().asleep && isWild(this.#memory.get(), this.#system.now());
  }

  get annoyed(): boolean {
    return this.#system.now() < this.#annoyedUntil;
  }

  flush(): Promise<void> {
    return this.#memory.flush();
  }

  /** Marks the current visit, and returns how many seconds he was alone. */
  greet(): number {
    const now = this.#system.now();
    const away = Math.max(0, now - this.#memory.get().seenAt) / 1000;
    this.#memory.set({ ...this.memory, seenAt: now });
    this.#refresh();
    return away;
  }

  /** Called while somebody is around, so that `greet` knows when they left. */
  stay(): void {
    this.#memory.set({ ...this.memory, seenAt: this.#system.now() });
    this.#refresh();
  }

  change(effect: Effect): void {
    this.#memory.set(applyEffect(this.memory, effect));
    this.#refresh();
  }

  /** Remembers the day on which he adopted his human. It happens once. */
  adopt(): void {
    if (this.#memory.get().adoptedAt > 0) return;
    this.#memory.set({ ...this.memory, adoptedAt: this.#system.now() });
  }

  /** Gives him catnip. When he has had enough, it returns the seconds until he may have more. */
  catnip(effect: Effect): number {
    const now = this.#system.now();
    const wait = untilCatnip(this.memory, now);
    if (wait > 0) return wait / 1000;
    this.wake();
    const { memory } = this;
    this.#memory.set({
      ...applyEffect(memory, effect),
      catnipAt: now,
      catnipBefore: memory.catnipAt,
    });
    this.#refresh();
    return 0;
  }

  /** Strikes a pose for a moment. After catnip he does not listen. */
  strike(pose: Pose, seconds = 4): void {
    if (this.wild) return;
    this.#poseUntil = this.#system.now() + seconds * 1000;
    this.body.set((body) => ({ ...body, pose }));
  }

  say(text: string, pose?: Pose): void {
    this.#lastLine = text;
    this.#system.events.emit('say', pose ? { text, pose } : { text });
  }

  /** One of the lines, but not the one he said last. After catnip it is none of them. */
  choose(suggested: readonly string[]): string {
    const lines = this.wild ? CATNIP_LINES : suggested;
    const fresh = lines.filter((line) => line !== this.#lastLine);
    const line = pick(this.#system.rng, fresh.length > 0 ? fresh : lines);
    this.#lastLine = line;
    return line;
  }

  /** Counts a pet. False means that it was one too many. */
  pet(): boolean {
    const now = this.#system.now();
    const pets = [...(this.#happened.get('attention') ?? [])].filter((time) => now - time < 30_000);
    if (this.annoyed || pets.length >= PATIENCE) {
      this.#annoyedUntil = now + 20_000;
      this.change({ happiness: -3 });
      return false;
    }
    this.change({ happiness: 4, friendship: 1 });
    return true;
  }

  sleep(tuckedIn = false): void {
    this.#tuckedIn = tuckedIn;
    this.#setAsleep(true);
  }

  wake(): void {
    // The end of the catnip may be news to him. He must not fall asleep because of it later.
    this.#soberUp();
    this.#tuckedIn = false;
    this.#setAsleep(false);
  }

  /** Someone is typing. A light sleeper wakes up, one who was sent to bed does not. */
  stir(): void {
    if (this.body.get().asleep && !this.#tuckedIn) this.#setAsleep(false);
  }

  /** Forgets finished poses and updates the mood. The UI calls this now and then. */
  tick(): void {
    this.#refresh();
    const now = this.#system.now();
    if (!this.wild || now < this.#babbleAt) return;
    this.#babbleAt = now + BABBLE;
    if (this.#system.settings.get().voice === 'chatty') this.say(this.choose(CATNIP_LINES));
  }

  #setAsleep(asleep: boolean): void {
    this.#memory.set(this.memory);
    this.#poseUntil = 0;
    this.body.set((body) => ({ ...body, asleep, pose: undefined }));
    this.#refresh();
  }

  #refresh(): void {
    this.#soberUp();
    const { mood } = this;
    this.body.set((body) => {
      const pose = this.#system.now() < this.#poseUntil ? body.pose : undefined;
      return body.mood === mood && body.pose === pose ? body : { ...body, mood, pose };
    });
  }

  /** Every party ends. He sleeps it off, and typing does not wake him. */
  #soberUp(): void {
    const now = this.#system.now();
    const wild = isWild(this.#memory.get(), now);
    if (wild === this.#wasWild) return;
    this.#wasWild = wild;
    if (wild) {
      this.#poseUntil = 0;
      this.#babbleAt = now + BABBLE;
    } else if (!this.body.get().asleep) this.sleep(true);
  }

  #notice(type: Trigger, payload: unknown): void {
    const set = this.#reactions.get(type);
    const now = this.#system.now();
    const times = [...(this.#happened.get(type) ?? []), now].slice(-50);
    this.#happened.set(type, times);
    if (!set) return;

    const context: ReactionContext<Trigger> = {
      event: payload as SystemEvents[Trigger],
      system: this.#system,
      recent: (seconds) => times.filter((time) => now - time <= seconds * 1000).length,
    };
    const voice = this.#system.settings.get().voice;
    for (const reaction of set.reactions) {
      if (reaction.when && !reaction.when(context)) continue;
      const last = this.#used.get(reaction);
      if (last !== undefined && now - last < (reaction.cooldown ?? 0) * 1000) return;
      if (reaction.chance !== undefined && this.#system.rng() > reaction.chance) return;
      this.#used.set(reaction, now);
      if (reaction.pose) this.strike(reaction.pose);
      const mayTalk = voice === 'chatty' || (voice === 'quiet' && reaction.direct);
      if (!mayTalk || !reaction.say) return;
      const line =
        typeof reaction.say === 'function' && !this.wild
          ? reaction.say(context)
          : this.choose(typeof reaction.say === 'function' ? CATNIP_LINES : reaction.say);
      if (line) this.say(line, reaction.pose);
      return;
    }
  }
}
