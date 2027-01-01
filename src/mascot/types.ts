import type { SystemEvents } from '../core/events.ts';
import type { System } from '../core/system.ts';

export const POSES = [
  'idle',
  'sitting',
  'blinking',
  'looking',
  'walking',
  'sleeping',
  'happy',
  'angry',
  'confused',
  'typing',
  'playing',
  'running',
  'rolling',
  'loading',
  'error',
  'hiding',
] as const;

export type Pose = (typeof POSES)[number];

export type Trigger = keyof SystemEvents;

export interface ReactionContext<T extends Trigger> {
  event: SystemEvents[T];
  system: System;
  /** How often the same thing happened during the last `seconds`, this time included. */
  recent: (seconds: number) => number;
}

export interface Reaction<T extends Trigger = Trigger> {
  /** Reactions are tried from top to bottom. The first one that fits is used. */
  when?(context: ReactionContext<T>): boolean;
  /** One of these, never the same one twice in a row. Nothing means he only moves. */
  say?: readonly string[] | ((context: ReactionContext<T>) => string | undefined);
  pose?: Pose;
  /** Set when somebody is talking to him. He answers even when he is set to quiet. */
  direct?: boolean;
  /** Seconds that have to pass before he uses this one again. */
  cooldown?: number;
  /** 0 to 1. He does not always feel like it. */
  chance?: number;
}

export interface ReactionSet<T extends Trigger = Trigger> {
  on: T;
  reactions: readonly Reaction<T>[];
}

/** Declares how Macan reacts to one kind of event. Every file in `reactions/` holds one set. */
export const defineReactions = <T extends Trigger>(
  on: T,
  reactions: readonly Reaction<T>[],
): ReactionSet<T> => ({ on, reactions });
