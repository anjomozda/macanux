import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { complete } from '../../terminal/complete.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

const PLACE = '/home/anjo/Documents/notes';

describe('notes', () => {
  let machine: Machine;
  beforeEach(async () => {
    machine = await createMachine();
  });
  const out = async (line: string) => (await machine.run(line)).out;
  const write = (name: string, text: string) => {
    machine.system.fs.mkdir(PLACE, { parents: true });
    machine.system.fs.writeFile(`${PLACE}/${name}`, text);
    machine.advance(60);
  };
  /** The file that the editor was asked to open. */
  const opened = async (line: string) => {
    const files: string[] = [];
    const open = async (app: string, params: unknown) => {
      files.push(`${app} ${(params as { file: string }).file}`);
      return undefined;
    };
    const { status, err } = await machine.run(line, { tty: { open } });
    return files[0] ?? { status, err };
  };

  it('opens a note in the editor, in a place that did not exist before', async () => {
    expect(machine.system.fs.exists(PLACE)).toBe(false);
    expect(await out('notes')).toMatch(/^No notes yet/);
    expect(machine.system.fs.exists(PLACE), 'looking does not create anything').toBe(false);
    expect(await opened('notes fish recipes')).toBe(`nano ${PLACE}/fish-recipes.txt`);
    expect(machine.system.fs.isDir(PLACE)).toBe(true);
  });

  it.each([
    ['notes Fish Recipes', 'fish-recipes.txt'],
    ['notes "a/b: c?"', 'a-b-c.txt'],
    ['notes ../../etc/passwd', 'etc-passwd.txt'],
    ['notes .hidden', 'hidden.txt'],
    ['notes šta kupiti 2', 'šta-kupiti-2.txt'],
    ['notes 猫', '猫.txt'],
    ['notes plan.txt', 'plan.txt'],
    ['notes v1.2', 'v1.2.txt'],
  ])('%s becomes %s', async (line, file) => {
    expect(await opened(line)).toBe(`nano ${PLACE}/${file}`);
  });

  it('refuses names without a single letter', async () => {
    expect(await opened('notes "???"')).toMatchObject({ status: 2 });
    expect(await opened(`notes ${'long '.repeat(60)}`)).toMatch(/long\.txt$/);
    expect(((await opened(`notes ${'long '.repeat(60)}`)) as string).length).toBeLessThan(120);
  });

  it('opens files that came from somewhere else under their own name', async () => {
    write('Import.md', '# hello\n');
    expect(await opened('notes Import.md')).toBe(`nano ${PLACE}/Import.md`);
  });

  it('lists the newest first, with the first line that says something', async () => {
    write('old.txt', '\n\n  first words  \nmore\n');
    write('new.txt', 'tuna\n');
    write('empty.txt', '');
    write('Import.md', '# hello\n');
    write('.secret', 'x');
    machine.system.fs.mkdir(`${PLACE}/directory`);
    expect(await out('notes')).toBe(
      ['Import.md  # hello', 'empty', 'new        tuna', 'old        first words', ''].join('\n'),
    );
    await machine.run(`echo again >> ${PLACE}/old.txt`);
    expect((await out('notes')).split('\n')[0]).toMatch(/^old/);
  });

  it('searches in all of them, in names as well', async () => {
    write('fish-recipes.txt', 'Tuna, 200 g\nsalt\nmore tuna\n');
    write('shopping.txt', 'bread\n');
    write('tuna.txt', 'he likes it\n');
    expect(await out('notes --find tuna')).toBe(
      'tuna          he likes it\nfish-recipes  Tuna, 200 g\nfish-recipes  more tuna\n',
    );
    expect(await out('notes --find 200 g')).toBe('fish-recipes  Tuna, 200 g\n');
    expect(await out('notes --find "a.*"'), 'words, not patterns').toBe('');
    expect(await machine.run('notes --find dog')).toEqual({
      out: '',
      err: 'notes: nothing mentions dog\n',
      status: 1,
    });
    expect(await machine.run('notes --find ""')).toMatchObject({ status: 2 });
  });

  it('prints a note when nobody is watching', async () => {
    write('fish-recipes.txt', 'tuna\n');
    expect(await out('notes fish recipes | wc -l')).toBe('1\n');
    expect(await machine.run('notes nothing')).toMatchObject({
      status: 1,
      err: 'notes: there is no note called nothing\n',
    });
  });

  it('fits on a phone and completes names', async () => {
    write('fish-recipes.txt', `${'very long '.repeat(20)}\n`);
    write('a-name-that-is-longer-than-the-screen-of-a-phone.txt', `${'word '.repeat(20)}\n`);
    for (const line of ['notes', 'notes --find word']) {
      const text = stripAnsi((await machine.run(line, { tty: { columns: 36 } })).out);
      const wide = text.split('\n').filter((row) => row.length > 36 && !row.startsWith('a-name'));
      expect(wide).toEqual([]);
    }
    const { candidates } = complete(machine.shell, 'notes fi', 8);
    expect(candidates.map(({ value }) => value)).toEqual(['fish-recipes']);
  });
});
