import { expect, test } from './machine.ts';

test.beforeEach(({ machine }) => machine.start());

test('runs commands and answers to the ones it does not know', async ({ machine }) => {
  expect(await machine.run('whoami')).toBe('anjo');
  expect(await machine.run('echo "nine lives" | wc -w')).toBe('2');
  const answer = await machine.run('cta welcome.txt');
  expect(answer).toContain('cta: command not found');
  expect(answer).toContain("Did you mean 'cat'?");
  expect(answer).toMatch(/^macan> .+/m);
});

test('pipes, files and globs work together', async ({ machine }) => {
  await machine.run('mkdir -p a/b && echo one > a/b/1.txt && echo two >> a/b/1.txt');
  expect(await machine.run('cat a/b/*.txt | sort -r | head -n 1')).toBe('two');
  expect(await machine.run('cat < a/b/1.txt | grep -c o')).toBe('2');
  expect(await machine.run('false || echo no && echo "$HOME"')).toBe('no\n/home/anjo');
});

test('Tab finishes words', async ({ machine, page }) => {
  await machine.type('cat wel');
  await page.keyboard.press('Tab');
  expect(await machine.typed()).toBe('cat welcome.txt ');
  await page.keyboard.press('Control+u');
  await machine.type('ec');
  await page.keyboard.press('Tab');
  expect(await machine.typed()).toBe('echo ');
});

test('the arrows bring back old commands, Ctrl+R finds them', async ({ machine, page }) => {
  await machine.run('echo first');
  await machine.run('echo second');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  expect(await machine.typed()).toBe('echo first');
  await page.keyboard.press('ArrowDown');
  expect(await machine.typed()).toBe('echo second');
  await page.keyboard.press('Control+u');
  await page.keyboard.press('Control+r');
  await machine.type('fir');
  await page.keyboard.press('Enter');
  await expect(machine.output).toContainText(/first[\s\S]*first/);
});

test('Ctrl+C stops what is running', async ({ machine, page }) => {
  await machine.open('sleep 60');
  await expect(machine.line).toHaveAccessibleName(/Ctrl\+C stops it/);
  await page.keyboard.press('Control+c');
  await machine.prompt();
  expect(await machine.run('echo $?')).toBe('130');
});

test('tabs keep to themselves', async ({ machine, page }) => {
  await machine.run('cd /etc');
  await page.keyboard.press('Alt+t');
  const tabs = page.getByRole('group', { name: 'Terminal tabs' }).getByTitle(/Alt\+\d/);
  await expect(tabs).toHaveCount(2);
  expect(await machine.run('pwd')).toBe('/home/anjo');
  await page.keyboard.press('Alt+1');
  expect(await machine.run('pwd')).toBe('/etc');
  await page.keyboard.press('Alt+w');
  await expect(tabs).toHaveCount(1);
});

test('a click on a command puts it on the prompt and does not run it', async ({
  machine,
  page,
}) => {
  await page.locator('[data-fill=help]').first().click();
  expect(await machine.typed()).toBe('help');
  await expect(machine.output).not.toContainText('SYSTEM');
});

test('Macan answers, and remembers that he was petted', async ({ machine }) => {
  expect(await machine.run('cat')).toContain('Yes?');
  expect(await machine.run('sudo reboot')).toContain('Permission denied. I am the administrator.');
  await machine.run('pet');
  expect(await machine.run('macan')).toMatch(/Petted\s+1 time/);
});

test('read -s does not show what is typed', async ({ machine, page }) => {
  await machine.open('read -s -p "Secret: " word');
  await expect(machine.line).toHaveAccessibleName('Text for the running command');
  await page.keyboard.type('tuna');
  await expect(page.locator('[data-mode=reading]')).not.toContainText('tuna');
  await page.keyboard.press('Enter');
  await machine.prompt();
  await expect(machine.output).not.toContainText('tuna');
  expect(await machine.run('echo "$word"')).toBe('tuna');
});
