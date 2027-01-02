/** How Macan is doing. Plain data and pure functions, so that time can be tested. */
export interface MacanMemory {
  metAt: number;
  seenAt: number;
  updatedAt: number;
  /** 0 to 100. */
  energy: number;
  /** 0 to 100, where 100 is very hungry. */
  hunger: number;
  /** 0 to 100. */
  happiness: number;
  /** Only ever grows. He keeps count. */
  friendship: number;
  /** When he had his latest portion of catnip, and the one before. 0 is never. */
  catnipAt: number;
  catnipBefore: number;
  /** When he made it official. 0 is never. */
  adoptedAt: number;
}

export type Mood =
  'napping' | 'wild' | 'annoyed' | 'hungry' | 'sleepy' | 'purring' | 'content' | 'bored';

const HOUR = 3_600_000;
const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));

export const newMemory = (now: number): MacanMemory => ({
  metAt: now,
  seenAt: now,
  updatedAt: now,
  energy: 70,
  hunger: 30,
  happiness: 55,
  friendship: 0,
  catnipAt: 0,
  catnipBefore: 0,
  adoptedAt: 0,
});

/**
 * Moves his needs forward to `now`. Being away for long is never punished: he sleeps, he
 * finds something to eat in /tmp, and his friendship does not go down.
 */
export function passTime(memory: MacanMemory, now: number, asleep: boolean): MacanMemory {
  const hours = Math.max(0, now - memory.updatedAt) / HOUR;
  if (hours === 0) return memory;
  const calm = 50;
  const drift = Math.min(1, hours / 24);
  return {
    ...memory,
    updatedAt: now,
    energy: clamp(memory.energy + hours * (asleep ? 30 : hours > 1 ? 10 : -5)),
    hunger: Math.max(memory.hunger, clamp(memory.hunger + hours * 6, 0, 65)),
    happiness: clamp(memory.happiness + (calm - memory.happiness) * drift),
  };
}

export interface Effect {
  energy?: number;
  hunger?: number;
  happiness?: number;
  friendship?: number;
}

export const applyEffect = (memory: MacanMemory, effect: Effect): MacanMemory => ({
  ...memory,
  energy: clamp(memory.energy + (effect.energy ?? 0)),
  hunger: clamp(memory.hunger + (effect.hunger ?? 0)),
  happiness: clamp(memory.happiness + (effect.happiness ?? 0)),
  friendship: Math.max(0, memory.friendship + (effect.friendship ?? 0)),
});

export function moodOf(
  memory: MacanMemory,
  state: { asleep: boolean; wild: boolean; annoyed: boolean },
): Mood {
  if (state.asleep) return 'napping';
  if (state.wild) return 'wild';
  if (state.annoyed) return 'annoyed';
  if (memory.hunger >= 60) return 'hungry';
  if (memory.energy <= 25) return 'sleepy';
  if (memory.happiness >= 80) return 'purring';
  if (memory.happiness <= 30) return 'bored';
  return 'content';
}

const LEVELS: readonly [points: number, title: string][] = [
  [0, 'Stranger'],
  [10, 'Tolerated human'],
  [40, 'Can opener'],
  [100, 'Warm lap'],
  [250, 'Trusted staff'],
  [600, 'Almost a cat'],
  [1500, 'Family'],
];

export function friendshipLevel(points: number): {
  level: number;
  title: string;
  next: number | undefined;
} {
  const index = LEVELS.findLastIndex(([needed]) => points >= needed);
  return {
    level: Math.max(0, index) + 1,
    title: LEVELS[Math.max(0, index)]![1],
    next: LEVELS[index + 1]?.[0],
  };
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export function reviveMemory(saved: unknown, now: number): MacanMemory {
  const fresh = newMemory(now);
  if (typeof saved !== 'object' || saved === null) return fresh;
  const source = saved as Partial<Record<keyof MacanMemory, unknown>>;
  for (const key of Object.keys(fresh) as (keyof MacanMemory)[]) {
    const value = source[key];
    if (isNumber(value)) fresh[key] = value;
  }
  return fresh;
}
