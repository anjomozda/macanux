import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const has = (id: string) => machine.system.achievements.has(id);
const progress = async () => (await machine.run('achievements --all')).out;

describe('Fine Print', () => {
  it('is for five pages about commands never used, and shows how far you are', async () => {
    for (const name of ['ls', 'cat', 'tac', 'rev']) await machine.run(`man ${name}`);
    expect(await progress()).toMatch(/Fine Print\n.*never used\.\n.* 4\/5\n/);
    expect(has('fine-print')).toBe(false);
    await machine.run('man nl');
    expect(has('fine-print')).toBe(true);
  });

  it('does not count the same page twice, by whatever name', async () => {
    for (let i = 0; i < 5; i++) await machine.run('man ls');
    await machine.run('man magic8ball; man 8ball');
    expect(machine.system.stats.get('manual.unused')).toBe(2);
    expect(has('fine-print')).toBe(false);
  });

  it('does not count what you have used, searches, help or pages that are not there', async () => {
    await machine.run('pwd; whoami');
    await machine.run('man pwd; man whoami; man man; man -k file; man nothing; man ls --help');
    expect(machine.system.stats.get('manual.unused')).toBe(0);
  });
});

describe('X-Ray Eyes', () => {
  it('is for a file that is something else than its name says', async () => {
    await machine.run(`echo '{"a": 1}' > ~/picture.png; file ~/picture.png`);
    expect(has('x-ray-eyes')).toBe(true);
  });

  it('is not for files that are what they say, or that say nothing', async () => {
    await machine.run(`echo '{"a": 1}' > data.json; echo 'a,b' > list.csv; echo 'c,d' >> list.csv`);
    await machine.run('cp list.csv table.txt; echo "echo hi" > run.sh; touch empty.png');
    await machine.run('echo hello > plain; mkdir folder.zip');
    await machine.run('file welcome.txt data.json list.csv table.txt run.sh empty.png plain');
    await machine.run('file folder.zip /dev/null Projects/hello/*');
    expect(has('x-ray-eyes')).toBe(false);
  });

  it('is not for looking at it in any other way', async () => {
    await machine.run('echo hello > picture.png; cat picture.png; ls; stat picture.png');
    expect(has('x-ray-eyes')).toBe(false);
  });
});
