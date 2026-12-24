import { readFile, writeFile } from 'node:fs/promises';
import { expect, test } from './machine.ts';

test.beforeEach(({ machine }) => machine.start());

test('files, history and settings are still there after a reload', async ({ machine, page }) => {
  await machine.run('echo "do not feed after midnight" > note.txt');
  await machine.run('theme moss');
  await machine.run('alias ll="ls -l"');
  await page.reload();
  await machine.skip();
  expect(await machine.run('cat note.txt')).toBe('do not feed after midnight');
  expect(await machine.run('theme')).toMatch(/moss.*\*|\*.*moss|moss.*current/i);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  expect(await machine.typed()).toBe('alias ll="ls -l"');
});

test('a second browser tab may look, but not write', async ({ machine, page, context }) => {
  await machine.run('echo mine > first.txt');
  await page.waitForTimeout(600);
  const { Machine } = await import('./machine.ts');
  const second = new Machine(await context.newPage());
  await second.start();
  await expect(second.output).toContainText('already open');
  expect(await second.run('cat first.txt')).toBe('mine');
  await second.run('echo theirs > first.txt');
  await second.page.close();
  await page.reload();
  await machine.skip();
  expect(await machine.run('cat first.txt')).toBe('mine');
});

test('files can leave and come in', async ({ machine, page }, info) => {
  await machine.run('echo "for the road" > out.txt');
  const leaving = page.waitForEvent('download');
  await machine.open('download out.txt');
  const file = await leaving;
  expect(file.suggestedFilename()).toBe('out.txt');
  expect(await readFile(await file.path(), 'utf8')).toBe('for the road\n');

  const source = info.outputPath('in.txt');
  await writeFile(source, 'from outside\n');
  await machine.prompt();
  const choosing = page.waitForEvent('filechooser');
  await machine.open('upload');
  await (await choosing).setFiles(source);
  await machine.prompt();
  expect(await machine.run('cat in.txt')).toBe('from outside');
});
