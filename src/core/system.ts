import { Achievements } from '../achievements/index.ts';
import { loadCommands } from '../commands/index.ts';
import type { CommandRegistry } from '../commands/registry.ts';
import { loadDisk, syncDisk, type DiskSync } from '../filesystem/persistence.ts';
import { mountSystem } from '../filesystem/mounts.ts';
import { applySeed } from '../filesystem/seed/index.ts';
import { FileSystem } from '../filesystem/vfs.ts';
import { loadMacan, type Macan } from '../mascot/index.ts';
import type { Storage } from '../storage/types.ts';
import type { PersistedStore } from '../storage/persisted.ts';
import { Lives } from '../story/index.ts';
import { History } from '../terminal/history.ts';
import { Emitter } from './emitter.ts';
import type { SystemEvents } from './events.ts';
import { TEST_HOST, type Host } from './host.ts';
import { Notices } from './notices.ts';
import type { Rng } from './random.ts';
import { loadSettings, type Settings } from './settings.ts';
import { Stats } from './stats.ts';
import { createStore, type Store } from './store.ts';
import { Timers } from './timers.ts';

export type Power = 'booting' | 'on' | 'asleep' | 'off';

export interface SystemOptions {
  storage: Storage;
  now?: () => number;
  rng?: Rng;
  host?: Host;
}

/** The machine. Everything that is not a screen hangs off this object. */
export class System {
  readonly version = __VERSION__;
  readonly events = new Emitter<SystemEvents>();
  readonly power: Store<Power> = createStore<Power>('booting');
  readonly storage: Storage;
  readonly host: Host;
  readonly fs: FileSystem;
  readonly commands: CommandRegistry;
  readonly now: () => number;
  readonly rng: Rng;
  /** Process id of the shells of this boot, shown as `$$`. */
  bootId = 0;
  bootedAt = 0;
  /** Why the machine is starting. Opening the page is not worth the whole show every time. */
  bootReason: 'visit' | 'reboot' | 'power' = 'visit';

  settings!: PersistedStore<Settings>;
  history!: History;
  stats!: Stats;
  lives!: Lives;
  notices!: Notices;
  timers!: Timers;
  achievements!: Achievements;
  macan!: Macan;
  #disk!: DiskSync;

  private constructor(options: SystemOptions) {
    this.storage = options.storage;
    this.host = options.host ?? TEST_HOST;
    this.now = options.now ?? Date.now;
    this.rng = options.rng ?? Math.random;
    this.fs = new FileSystem({ now: this.now });
    this.commands = loadCommands();
  }

  static async create(options: SystemOptions): Promise<System> {
    const system = new System(options);
    const { storage, events, fs } = system;
    [system.settings, system.history, system.stats, system.lives, system.notices] =
      await Promise.all([
        loadSettings(storage),
        History.load(storage),
        Stats.load(storage, events),
        Lives.load(storage, events),
        Notices.load(system),
        loadDisk(fs, storage),
      ]);
    system.timers = await Timers.load(system);
    // From here on every change to the disk is saved, the first files included.
    system.#disk = syncDisk(fs, storage);
    await applySeed(fs, storage);
    system.#keepBooks();
    system.achievements = await Achievements.load(system);
    system.macan = await loadMacan(system);
    system.#powerUp();
    return system;
  }

  /** Seconds since the machine was switched on. */
  get uptime(): number {
    return Math.max(0, (this.now() - this.bootedAt) / 1000);
  }

  get reducedMotion(): boolean {
    const { motion } = this.settings.get();
    if (motion !== 'auto') return motion === 'reduced';
    return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  /** The boot sequence is over and somebody can type. */
  ready(): void {
    if (this.power.get() !== 'booting') return;
    this.power.set('on');
    const first = this.stats.get('boots') === 0;
    const away = this.macan.greet();
    this.stats.bump('boots');
    this.events.emit('boot', { first, away: first ? 0 : away });
    this.timers.powerOn();
  }

  async reboot(): Promise<void> {
    this.events.emit('reboot', {});
    this.timers.powerOff();
    await this.flush();
    if (this.host.update()) return;
    this.bootReason = 'reboot';
    this.#powerUp();
  }

  async shutdown(): Promise<void> {
    this.events.emit('shutdown', {});
    this.timers.powerOff();
    await this.flush();
    this.power.set('off');
  }

  sleep(): void {
    if (this.power.get() !== 'on') return;
    this.macan.sleep();
    this.power.set('asleep');
    this.events.emit('sleep', {});
  }

  /** Also switches the machine back on after a shutdown. */
  wake(): void {
    if (this.power.get() === 'off') {
      this.bootReason = 'power';
      this.#powerUp();
    }
    if (this.power.get() !== 'asleep') return;
    this.power.set('on');
    this.macan.wake();
    this.events.emit('wake', {});
  }

  /** Writes everything that is still in memory. Called when the page goes away. */
  async flush(): Promise<void> {
    await Promise.all([
      this.#disk.flush(),
      this.settings.flush(),
      this.history.flush(),
      this.stats.flush(),
      this.lives.flush(),
      this.notices.flush(),
      this.timers.flush(),
      this.achievements.flush(),
      this.macan.flush(),
    ]);
  }

  /** Removes everything Macanux has ever stored. The page must be reloaded afterwards. */
  async wipe(): Promise<void> {
    this.#disk.stop();
    await Promise.all([this.storage.clear('kv'), this.storage.clear('inodes')]);
  }

  #powerUp(): void {
    this.bootedAt = this.now();
    this.bootId = 100 + Math.floor(this.rng() * 800);
    mountSystem(this);
    this.power.set('booting');
  }

  /** Turns events into the counters that achievements and `sysinfo` read. */
  #keepBooks(): void {
    const { events, stats } = this;
    events.on('exec', ({ name }) => {
      stats.bump('commands');
      stats.bump(`command.${name}`);
    });
    events.on('unknown', () => stats.bump('commands.unknown'));
    events.on('manual', ({ name }) => {
      // Only a page about something new counts, and only the first time.
      if (stats.get(`command.${name}`) > 0 || stats.get(`manual.page.${name}`) > 0) return;
      stats.bump(`manual.page.${name}`);
      stats.bump('manual.unused');
    });
    events.on('attention', ({ kind }) => stats.bump(`macan.${kind}`));
    events.on('life', () => stats.raise('lives', this.lives.found.length));
    events.on('game', ({ id, score }) => {
      stats.bump('games.played');
      stats.bump(`game.${id}.played`);
      stats.raise(`game.${id}.best`, score);
    });
  }
}
