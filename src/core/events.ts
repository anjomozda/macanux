import type { Pose } from '../mascot/types.ts';

type Nothing = Record<never, never>;

/** Everything that can happen on this machine. Reactions, achievements and the UI listen here. */
export interface SystemEvents {
  /** The machine is ready. `away` is the number of seconds since the last visit. */
  boot: { first: boolean; away: number };
  reboot: Nothing;
  shutdown: Nothing;
  sleep: Nothing;
  wake: Nothing;
  /** Nobody has touched the machine for a while. */
  idle: { seconds: number };

  /** A command that a person started has finished. */
  exec: { name: string; args: string[]; status: number; cwd: string; home: string };
  /** A whole line that a person typed has finished. */
  line: { text: string; status: number; commands: number };
  unknown: { name: string; suggestion?: string };
  clear: Nothing;
  /** A person has been shown the manual page of a command. */
  manual: { name: string };
  /** `file` has shown a person that a file is not what its name says. */
  disguise: { path: string };
  sudo: { command: string; granted: boolean };
  interrupt: Nothing;
  /** A new version has been downloaded and waits for a reboot. */
  update: Nothing;

  /** A counter in the statistics has changed. */
  stat: { name: string; value: number };
  /** One of the nine lives has been found. */
  life: { number: number };
  achievement: { id: string };
  /** A message for the person, from a timer or from themselves. */
  notice: { title: string; text: string };
  /** One came while nobody was looking, and the browser has not been asked whether it may call. */
  missed: Nothing;
  game: { id: string; score: number; record: boolean };
  theme: { id: string };

  /** Someone gave Macan attention. */
  attention: {
    kind: 'call' | 'pet' | 'feed' | 'play' | 'nap' | 'wake' | 'poke' | 'catnip';
    item?: string;
  };
  /** Macan says something, to whoever is looking. */
  say: { text: string; pose?: Pose };
}
