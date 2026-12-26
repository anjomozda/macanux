import { beforeEach, describe, expect, it } from 'vitest';
import { applySeed, seedFiles } from '../filesystem/seed/index.ts';
import { FileSystem } from '../filesystem/vfs.ts';
import { MemoryStorage } from '../storage/index.ts';
import { complete } from '../terminal/complete.ts';
import { createMachine, type Machine } from '../testing/machine.ts';
import { chapters } from './index.ts';

// Spoiler ahead, like in the chapter itself.
const third = chapters.find(({ life }) => life === 3)!;
const PLACE = '/var/spool/clock';
const CLOCK = '/dev/clock';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string, on = machine) => (await on.run(line)).out;

/** Stays on the line for a minute, from the full one, and reads what is heard with the card. */
async function listen(on: Machine): Promise<string> {
  const written = await out(`cat ${PLACE}/card.txt`, on);
  const card = new Map(
    [...written.matchAll(/ ([A-Z]) ([.-]+)/g)].map(([, letter, strokes]) => [strokes!, letter!]),
  );
  expect(card.size, 'the card has the whole alphabet').toBe(26);
  const heard = new Map<string, string>();
  for (let i = 0; i < 6; i++) {
    const [time = '', strokes = ''] = (await out(`cat ${CLOCK}`, on)).trimEnd().split('\n');
    const [, seconds = ''] = / (\d\d) seconds/.exec(time) ?? [];
    const written = strokes.split(' ').map((stroke) => ({ pip: '.', peep: '-' })[stroke] ?? '?');
    heard.set(seconds, card.get(written.join('')) ?? '?');
    on.advance(10);
  }
  expect(heard.size).toBe(6);
  return ['10', '20', '30', '40', '50', ''].map((seconds) => heard.get(seconds)).join('');
}

describe('the way to the third life', () => {
  it('starts with one hint, after the second life was found', async () => {
    await machine.run('whisper vera');
    expect(await out('lives')).not.toContain(third.hint);
    await machine.run('whisper jonas');
    const { out: text } = await machine.run('lives', { tty: { columns: 200 } });
    expect(text.split(third.hint!)).toHaveLength(2);
    expect(await out('ls /var/spool')).toBe('board\nclock\ntape\n');
  });

  it('leads from the note to the clock', async () => {
    const note = await out(`cat ${PLACE}/note.txt`);
    expect(note).toContain(CLOCK);
    expect(note).toMatch(/minute/);
    expect(note).toMatch(/card/);
    expect(await out('ls /dev')).toContain('clock');
  });

  it.each([
    ['at noon', new Date(2026, 0, 9, 12, 0, 0)],
    ['in the middle of a minute', new Date(2026, 5, 9, 17, 42, 38, 500)],
    ['just before midnight on the last day of the year', new Date(2026, 11, 31, 23, 59, 57)],
    ['at half past three in the morning', new Date(2027, 2, 28, 3, 30, 1)],
  ])('can be walked %s', async (_, start) => {
    const on = await createMachine({ now: start.getTime() });
    const name = await listen(on);
    expect(await out(`whisper ${name.toLowerCase()}`, on)).toContain(third.title);
    expect(await out('lives', on)).toContain(`● Life 3  ${third.title}`);
    expect(await out('lives 3', on)).toContain(third.setting);
    expect(await out('lives', on)).not.toContain(third.hint);
  });

  it('is not given away by one look, and by nothing else', async () => {
    const { keeper } = third;
    for (const line of [
      `grep -ri ${keeper} /etc /home /usr /var /bin /proc /dev`,
      `find / -name "*${keeper}*"`,
      `cat ${PLACE}/*`,
      `cat ${CLOCK}`,
      'help',
      'man lives',
      'lives',
    ]) {
      expect((await out(line)).toLowerCase(), line).not.toContain(keeper);
    }
    for (const line of ['whisper ', `whisper ${keeper[0]}`]) {
      expect(complete(machine.shell, line, line.length).candidates, line).toEqual([]);
    }
    await machine.run('whisper vera; whisper jonas');
    expect((await out('lives')).toLowerCase()).not.toContain(keeper);
  });
});

describe('the clock', () => {
  it('announces the next ten seconds, and stays the same until then', async () => {
    const on = await createMachine({ now: new Date(2026, 0, 9, 14, 5, 20).getTime() });
    const first = await out(`cat ${CLOCK}`, on);
    expect(first).toMatch(/^At the last stroke it will be 14:05 and 30 seconds\.\n/);
    on.advance(9);
    expect(await out(`cat ${CLOCK}`, on)).toBe(first);
    on.advance(1);
    expect(await out(`cat ${CLOCK}`, on)).toMatch(/14:05 and 40 seconds/);
    on.advance(20);
    expect(await out(`cat ${CLOCK}`, on)).toMatch(/14:06 exactly\./);
  });

  it('starts a new day', async () => {
    const on = await createMachine({ now: new Date(2026, 11, 31, 23, 59, 55).getTime() });
    expect(await out(`cat ${CLOCK}`, on)).toMatch(/00:00 exactly\./);
  });
});

it('puts the new files on an old disk and leaves the rest alone', async () => {
  const storage = new MemoryStorage();
  const fs = new FileSystem({ now: () => 0 });
  const older = new Map([...seedFiles].filter(([path]) => !path.startsWith(PLACE)));
  await applySeed(fs, storage, older);
  fs.asRoot(() => fs.writeFile('/home/anjo/welcome.txt', 'mine now\n'));
  fs.asRoot(() => fs.remove('/var/spool/board/rules.cat'));

  await applySeed(fs, storage);
  for (const file of ['note.txt', 'card.txt']) {
    expect(fs.readText(`${PLACE}/${file}`)).toBe(seedFiles.get(`${PLACE}/${file}`));
  }
  expect(fs.readText('/home/anjo/welcome.txt')).toBe('mine now\n');
  expect(fs.exists('/var/spool/board/rules.cat')).toBe(false);
});

it('fits on a phone', () => {
  for (const [path, text] of seedFiles) {
    if (!path.startsWith(`${PLACE}/card`)) continue;
    for (const line of text.split('\n')) expect(line.length, line).toBeLessThanOrEqual(36);
  }
});
