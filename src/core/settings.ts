import { persistedStore, type PersistedStore } from '../storage/persisted.ts';
import type { Storage } from '../storage/types.ts';
import { DEFAULT_THEME, themes } from '../themes/index.ts';

interface SpecBase {
  title: string;
  summary: string;
  group: 'Screen' | 'Motion' | 'Terminal' | 'Calendar' | 'Macan';
}

export type SettingSpec = SpecBase &
  (
    | { type: 'toggle'; default: boolean }
    | { type: 'choice'; default: string; choices: readonly string[] }
    | { type: 'number'; default: number; min: number; max: number; step: number }
  );

/** The settings app, the `settings` command and the stored values all come from this list. */
export const SETTINGS = {
  theme: {
    type: 'choice',
    default: DEFAULT_THEME,
    choices: themes.map((theme) => theme.id),
    group: 'Screen',
    title: 'Theme',
    summary: 'The colour of the phosphor',
  },
  fontSize: {
    type: 'number',
    default: 15,
    min: 11,
    max: 26,
    step: 1,
    group: 'Screen',
    title: 'Text size',
    summary: 'In pixels',
  },
  glow: {
    type: 'toggle',
    default: true,
    group: 'Screen',
    title: 'Glow',
    summary: 'Light bleeding out of the letters',
  },
  scanlines: {
    type: 'toggle',
    default: true,
    group: 'Screen',
    title: 'Scanlines',
    summary: 'The dark lines between rows of phosphor',
  },
  curvature: {
    type: 'toggle',
    default: true,
    group: 'Screen',
    title: 'Curved glass',
    summary: 'Rounded tube and darker corners on large screens',
  },
  motion: {
    type: 'choice',
    default: 'auto',
    choices: ['auto', 'full', 'reduced'],
    group: 'Motion',
    title: 'Motion',
    summary: 'auto follows the setting of your device',
  },
  flicker: {
    type: 'toggle',
    default: true,
    group: 'Motion',
    title: 'Flicker',
    summary: 'The slow roll and shimmer of an old tube',
  },
  boot: {
    type: 'choice',
    default: 'auto',
    choices: ['auto', 'full', 'fast', 'off'],
    group: 'Motion',
    title: 'Boot sequence',
    summary: 'auto is short when you come back and complete after a reboot',
  },
  cursor: {
    type: 'choice',
    default: 'block',
    choices: ['block', 'bar', 'underline'],
    group: 'Terminal',
    title: 'Cursor',
    summary: 'Its shape',
  },
  suggestions: {
    type: 'toggle',
    default: true,
    group: 'Terminal',
    title: 'Suggestions',
    summary: 'Grey text that completes the line from your history',
  },
  weekStart: {
    type: 'choice',
    default: 'auto',
    choices: ['auto', 'monday', 'sunday', 'saturday'],
    group: 'Calendar',
    title: 'Week starts on',
    summary: 'auto follows the language of your browser',
  },
  macan: {
    type: 'toggle',
    default: true,
    group: 'Macan',
    title: 'Show Macan',
    summary: 'He is still there when you turn this off. You just cannot see him',
  },
  fishing: {
    type: 'choice',
    default: 'normal',
    choices: ['normal', 'long', 'endless'],
    group: 'Macan',
    title: 'Time to pull',
    summary: 'How long a fish waits on the hook',
  },
  voice: {
    type: 'choice',
    default: 'chatty',
    choices: ['chatty', 'quiet', 'silent'],
    group: 'Macan',
    title: 'Comments',
    summary: 'quiet answers only when spoken to',
  },
} as const satisfies Record<string, SettingSpec>;

export type SettingKey = keyof typeof SETTINGS;

type Widen<S> = S extends { choices: readonly (infer C)[] }
  ? C
  : S extends { type: 'toggle' }
    ? boolean
    : number;

export type Settings = { -readonly [K in SettingKey]: Widen<(typeof SETTINGS)[K]> };

export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

export const DEFAULT_SETTINGS = Object.fromEntries(
  SETTING_KEYS.map((key) => [key, SETTINGS[key].default]),
) as Settings;

/** Returns the value a text stands for, or undefined when it is not allowed. */
export function parseSetting(key: SettingKey, text: string): Settings[SettingKey] | undefined {
  const spec: SettingSpec = SETTINGS[key];
  const value = text.trim().toLowerCase();
  switch (spec.type) {
    case 'toggle':
      if (['on', 'true', 'yes', '1'].includes(value)) return true;
      if (['off', 'false', 'no', '0'].includes(value)) return false;
      return undefined;
    case 'choice':
      return spec.choices.includes(value) ? value : undefined;
    case 'number': {
      const number = Number(value);
      const valid = value !== '' && number >= spec.min && number <= spec.max;
      return valid ? Math.round(number / spec.step) * spec.step : undefined;
    }
  }
}

export const formatSetting = (value: Settings[SettingKey]): string =>
  typeof value === 'boolean' ? (value ? 'on' : 'off') : String(value);

const isValid = (key: SettingKey, value: unknown): boolean =>
  typeof value === typeof SETTINGS[key].default && parseSetting(key, String(value)) === value;

/** Keeps what is still valid from an older version and fills in the rest. */
export function reviveSettings(saved: unknown): Settings {
  const source = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Settings>;
  return Object.fromEntries(
    SETTING_KEYS.map((key) => [
      key,
      isValid(key, source[key]) ? source[key] : DEFAULT_SETTINGS[key],
    ]),
  ) as Settings;
}

export const loadSettings = (storage: Storage): Promise<PersistedStore<Settings>> =>
  persistedStore(storage, 'settings', reviveSettings);
