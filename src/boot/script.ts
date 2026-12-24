import { pick } from '../core/random.ts';
import type { System } from '../core/system.ts';
import { humanSize, plural } from '../core/text.ts';
import { FOUND, WOKEN } from './remarks.ts';

export type BootMode = 'full' | 'fast' | 'off';

export interface BootStep {
  text: string;
  /** A fact about this machine, at the end of the line. */
  detail: string;
  /** Milliseconds until it is done. */
  wait: number;
  warning?: boolean;
  /** What can be seen of Macan as soon as the step is done. */
  shows?: 'eyes' | 'body';
}

/** Coming back is not worth the whole show every time. A first visit and a reboot are. */
export function bootMode(system: System): BootMode {
  const { boot } = system.settings.get();
  if (boot !== 'auto') return boot;
  return system.stats.get('boots') === 0 || system.bootReason === 'reboot' ? 'full' : 'fast';
}

/** Files somebody could open, not counting what the kernel makes up. */
export const countFiles = ({ fs }: System): number =>
  fs.asRoot(() => [...fs.walk('/')]).filter(({ kind, device }) => kind === 'file' && !device)
    .length;

/** What the machine does before it is ready. Every number in it is real. */
export function bootSteps(system: System, input: string): BootStep[] {
  const { host, fs, rng, commands, storage, version } = system;
  const size = `${plural(countFiles(system), 'file')}, ${humanSize(fs.used)}`;
  const memory = host.memory === undefined ? 'some' : `${host.memory} GB or more`;
  return [
    { text: 'Loading Macanux kernel', detail: `v${version}`, wait: 260 },
    { text: 'Checking virtual memory', detail: memory, wait: 220 },
    storage.durable
      ? { text: 'Mounting filesystem', detail: size, wait: 260 }
      : {
          text: 'Mounting filesystem',
          detail: 'in memory only, nothing will be saved',
          wait: 700,
          warning: true,
        },
    {
      text: 'Loading terminal environment',
      detail: plural(commands.list().length, 'command'),
      wait: 220,
    },
    { text: 'Initializing graphics', detail: host.resolution(), wait: 240 },
    { text: 'Connecting neural interface', detail: `${input}, close enough`, wait: 320 },
    { text: 'Locating black cat', detail: pick(rng, FOUND), wait: 760, shows: 'eyes' },
    { text: 'Waking up Macan', detail: pick(rng, WOKEN), wait: 640, shows: 'body' },
    { text: 'System ready', detail: '', wait: 620 },
  ];
}
