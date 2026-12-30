import { joinPath } from '../filesystem/path.ts';
import type { FileSystem } from '../filesystem/vfs.ts';
import type { Food } from './food.ts';

export interface Catch extends Food {
  /** How often it takes the hook, compared with the others. */
  weight: number;
}

const fish = (name: string, served: string, says: string, weight = 16): Catch => ({
  name,
  served,
  weight,
  says: [says],
  effect: { happiness: 11, friendship: 5, hunger: -40, energy: 5 },
});

const junk = (name: string, served: string, says: string): Catch => ({
  name,
  served,
  weight: 6,
  refused: true,
  says: [says],
  effect: { happiness: -2 },
});

/** Everything that can end up on the hook. The names are what `feed` understands. */
export const CATCHES: readonly Catch[] = [
  fish('sardine', 'a sardine', 'Small. I expect several.'),
  fish('herring', 'a herring', 'You caught that yourself. I am surprised.'),
  fish('mackerel', 'a mackerel', 'Stripes. We understand each other.'),
  fish('trout', 'a trout', 'Fresh. Do not let it go to your head.'),
  fish('carp', 'a carp', 'Large and slow. My favourite kind of opponent.'),
  junk('boot', 'an old boot', 'That is a boot. Take it away.'),
  junk('floppy', 'a floppy disk', 'I cannot eat 1.44 megabytes.'),
  junk('duck', 'a rubber duck', 'It listens better than you. It does not taste better.'),
  {
    ...fish('leviathan', 'the leviathan', 'I will tell everyone that I caught it.', 3),
    effect: { happiness: 30, friendship: 12, hunger: -80, energy: 10 },
  },
];

const fileIn = (home: string): string => joinPath(home, '.macan', 'fridge');

/** One name for every catch, in the order they came in. Other lines are left alone. */
function lines(fs: FileSystem, home: string): string[] {
  const file = fileIn(home);
  return fs.isFile(file) ? fs.readText(file).split('\n').filter(Boolean) : [];
}

function write(fs: FileSystem, home: string, names: readonly string[]): void {
  fs.mkdir(joinPath(home, '.macan'), { parents: true });
  fs.writeFile(fileIn(home), names.map((name) => `${name}\n`).join(''));
}

/** What is in the fridge and can be served, with how much there is of it. */
export function inFridge(fs: FileSystem, home: string): Map<string, number> {
  const found = new Map<string, number>();
  for (const name of lines(fs, home)) {
    if (!CATCHES.some((item) => item.name === name)) continue;
    found.set(name, (found.get(name) ?? 0) + 1);
  }
  return found;
}

export function putInFridge(fs: FileSystem, home: string, name: string): void {
  write(fs, home, [...lines(fs, home), name]);
}

export function takeFromFridge(fs: FileSystem, home: string, name: string): void {
  const names = lines(fs, home);
  const at = names.indexOf(name);
  if (at !== -1) write(fs, home, names.toSpliced(at, 1));
}
