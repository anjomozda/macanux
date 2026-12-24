import { closest } from '../../core/text.ts';
import {
  DEFAULT_SETTINGS,
  formatSetting,
  parseSetting,
  SETTINGS,
  SETTING_KEYS,
  type SettingKey,
  type SettingSpec,
} from '../../core/settings.ts';
import { table } from '../../terminal/layout.ts';
import { UsageError } from '../../terminal/errors.ts';
import { defineCommand } from '../types.ts';

const allowed = (spec: SettingSpec): string =>
  spec.type === 'toggle'
    ? 'on, off'
    : spec.type === 'choice'
      ? spec.choices.join(', ')
      : `${spec.min} to ${spec.max}`;

export default defineCommand({
  name: 'settings',
  summary: 'change how the machine looks and behaves',
  since: '0.1.0',
  description:
    'Opens the settings. With a name it shows one of them, and with a name and a value it changes it without opening anything.',
  args: [
    { name: 'name', optional: true, complete: SETTING_KEYS },
    { name: 'value', optional: true },
  ],
  flags: {
    list: { short: 'l', summary: 'print all settings instead of opening them' },
    defaults: { summary: 'set everything back to how it was' },
  },
  examples: [
    { command: 'settings', note: 'open them', interactive: true },
    { command: 'settings scanlines off', note: 'change one' },
    { command: 'settings --list', note: 'print them all' },
  ],
  macan: 'Do not touch the one with my name on it.',
  seeAlso: ['theme'],
  async run({ args, flags, system, print, style, tty, signal }) {
    const { settings } = system;
    if (flags.defaults) {
      settings.set({ ...DEFAULT_SETTINGS });
      print('Everything is back to how it was.');
      return 0;
    }
    const [name, value] = args;
    if (name === undefined) {
      if (tty && !flags.list) {
        await tty.open('settings', {}, signal);
        return 0;
      }
      const rows = SETTING_KEYS.map((key) => [
        style.command(`settings ${key} `, style.green(key)),
        formatSetting(settings.get()[key]),
        style.muted(allowed(SETTINGS[key])),
      ]);
      for (const line of table(rows, { width: tty?.columns })) print(line);
      return 0;
    }
    const key = SETTING_KEYS.find((known) => known.toLowerCase() === name.toLowerCase());
    if (!key) {
      const suggestion = closest(name, SETTING_KEYS);
      throw new UsageError(
        `there is no setting called ${name}${suggestion ? `. Did you mean ${suggestion}?` : ''}`,
      );
    }
    if (value !== undefined) {
      const parsed = parseSetting(key, value);
      if (parsed === undefined) {
        throw new UsageError(`${key} can be: ${allowed(SETTINGS[key])}`);
      }
      settings.set((current) => ({ ...current, [key satisfies SettingKey]: parsed }));
    }
    print(`${key} is ${formatSetting(settings.get()[key])}`);
    return 0;
  },
});
