import { expect, test as base, type Locator, type Page } from '@playwright/test';
import { REMARKS } from '../../src/mascot/reactions/late.ts';

/** At night he adds a remark after a command. It is not part of what the command has printed. */
const UNASKED = new Set(REMARKS.map((line) => `macan> ${line}`));

/** Macanux, as somebody in front of the screen would use it. */
export class Machine {
  readonly page: Page;
  readonly output: Locator;
  readonly line: Locator;
  readonly problems: string[] = [];

  constructor(page: Page) {
    this.page = page;
    const session = page.locator('[data-session=active]');
    this.output = session.getByRole('log');
    this.line = session.locator('[data-field]');
    page.on('pageerror', (error) => this.problems.push(String(error)));
    page.on('console', (message) => {
      // Safari ignores this one, and complains about it.
      if (message.type() !== 'error' || message.text().includes('interactive-widget')) return;
      this.problems.push(message.text());
    });
  }

  /** Switches it on and skips the show. */
  async start(): Promise<void> {
    await this.page.goto('./');
    await this.skip();
  }

  async skip(): Promise<void> {
    // The short version may be over before anybody can skip it.
    await expect(
      this.page.getByRole('status', { name: 'Starting' }).or(this.line).first(),
    ).toBeVisible();
    if (!(await this.line.isVisible())) await this.page.keyboard.press('Escape');
    await this.prompt();
  }

  /** Waits until it is ready for the next command. */
  async prompt(): Promise<void> {
    await expect(this.line).toHaveAccessibleName('Command line');
  }

  async type(text: string): Promise<void> {
    await this.line.focus();
    await this.page.keyboard.type(text);
  }

  /** Runs a command that opens an app or never ends. */
  async open(command: string): Promise<void> {
    await this.type(command);
    await this.page.keyboard.press('Enter');
  }

  /** Runs a command and returns what it has printed, without empty lines at the end. */
  async run(command: string): Promise<string> {
    const echoes = this.output.locator('[data-kind=prompt]');
    const before = await echoes.count();
    await this.open(command);
    await expect.poll(() => echoes.count()).toBeGreaterThan(before);
    await this.prompt();
    // Output is drawn with the next frame.
    await this.page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    const lines = await this.output.locator('[data-kind]').evaluateAll((rows) =>
      rows.map((row) => ({
        kind: (row as HTMLElement).dataset['kind'],
        text: row.textContent.replaceAll('\u200b', ''),
      })),
    );
    return lines
      .slice(lines.findLastIndex(({ kind }) => kind === 'prompt') + 1)
      .map(({ text }) => text)
      .filter((text) => !UNASKED.has(text))
      .join('\n')
      .trimEnd();
  }

  /** What is on the prompt, without the part that is only suggested. */
  async typed(): Promise<string> {
    return this.line.inputValue();
  }
}

export const test = base.extend<{ machine: Machine }>({
  machine: async ({ page }, use) => {
    const machine = new Machine(page);
    await use(machine);
    // Nothing may break behind the scenes, whatever a test is about.
    expect(machine.problems).toEqual([]);
  },
});

export { expect };
