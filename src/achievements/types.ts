import type { SystemEvents } from '../core/events.ts';
import type { System } from '../core/system.ts';

export type Tier = 'common' | 'rare' | 'legendary';

interface Base {
  id: string;
  title: string;
  /** How to get it. Hidden achievements show it only afterwards. */
  description: string;
  tier: Tier;
  hidden?: boolean;
}

/** Unlocks when a counter from the statistics reaches a number. */
export interface CounterAchievement extends Base {
  counter: string;
  target: number;
}

type EventCondition = {
  [K in keyof SystemEvents]: {
    on: K;
    when?: (event: SystemEvents[K], system: System) => boolean;
  };
}[keyof SystemEvents];

/** Unlocks the first time something happens. */
export type EventAchievement = Base & EventCondition;

export type Achievement = CounterAchievement | EventAchievement;

export const defineAchievement = (achievement: Achievement): Achievement => achievement;
