import { beforeEach, describe, expect, it } from 'vitest';
import { applySeed, seedFiles } from '../filesystem/seed/index.ts';
import { FileSystem } from '../filesystem/vfs.ts';
import { MemoryStorage } from '../storage/index.ts';
import { complete } from '../terminal/complete.ts';
import { createMachine, type Machine } from '../testing/machine.ts';
import { chapters } from './index.ts';

// Spoiler ahead, like in the chapter itself.
const second = chapters.find(({ life }) => life === 2)!;
const PLACE = '/var/spool/board';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string) => (await machine.run(line)).out;

describe('the way to the second life', () => {
  it('starts with one hint, after the first life was found', async () => {
    expect(await out('lives')).not.toContain(second.hint);
    await machine.run('whisper vera');
    const lines = (await out('lives')).trimEnd().split('\n');
    expect(lines.filter((line) => line.includes(second.hint!))).toHaveLength(1);
    expect(second.hint).toMatch(/tape/);
    expect(await out('ls /var/spool')).toMatch(/^board\n.*tape\n$/s);
  });

  it('can be walked with commands from the manual', async () => {
    expect(await out(`cat ${PLACE}/note.txt`)).toMatch(/next to each other/);
    const { out: changes, status } = await machine.run(
      `diff -U 0 ${PLACE}/rules.txt ${PLACE}/rules.cat`,
    );
    expect(status).toBe(1);
    const right = changes.split('\n').filter((line) => /^-(?!--)/.test(line));
    const wrong = changes.split('\n').filter((line) => /^\+(?!\+\+)/.test(line));
    const letters = wrong.map((line, i) => {
      const different = [...line].filter((char, at) => at > 0 && char !== right[i]![at]);
      expect(different, `one mistake in "${line}"`).toHaveLength(1);
      return different[0];
    });
    const name = letters.join('');
    expect(await out(`whisper ${name}`)).toMatch(/The Night Line/);
    expect(await out('lives')).toMatch(/● Life 2 {2}The Night Line/);
    expect(await out('lives')).not.toContain(second.hint);
    expect(await out('lives 2')).toMatch(/one telephone line/);
  });

  it('is not given away by help, Tab, find or grep', async () => {
    const { keeper } = second;
    for (const line of [
      `grep -ri ${keeper} /etc /home /usr /var /bin /proc`,
      `find / -name "*${keeper}*"`,
      'help',
      'man whisper',
      'man lives',
      'lives',
    ]) {
      expect((await out(line)).toLowerCase(), line).not.toContain(keeper);
    }
    for (const line of ['whis', 'whisper ', `whisper ${keeper[0]}`]) {
      expect(complete(machine.shell, line, line.length).candidates, line).toEqual([]);
    }
    await machine.run('whisper vera');
    expect((await out('lives')).toLowerCase()).not.toContain(keeper);
  });
});

it('puts the new files on an old disk and leaves the rest alone', async () => {
  const storage = new MemoryStorage();
  const fs = new FileSystem({ now: () => 0 });
  const older = new Map([...seedFiles].filter(([path]) => !path.startsWith(PLACE)));
  await applySeed(fs, storage, older);
  fs.asRoot(() => fs.writeFile('/home/anjo/welcome.txt', 'mine now\n'));
  fs.asRoot(() => fs.remove('/home/anjo/Games/README'));

  await applySeed(fs, storage);
  expect(fs.readText(`${PLACE}/note.txt`)).toBe(seedFiles.get(`${PLACE}/note.txt`));
  expect(fs.readText('/home/anjo/welcome.txt')).toBe('mine now\n');
  expect(fs.exists('/home/anjo/Games/README')).toBe(false);
});
