import { appendFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Git } from '../engine/git.ts';
import { land, type LandOptions, type Report } from '../engine/land.ts';
import type { Config, Progress, Task } from '../engine/types.ts';

export const AUTHOR = { name: 'Anjo', email: 'anjo@example.com' };

const CONFIG: Config = {
  timezone: 'UTC',
  dailyTarget: 2,
  dailyMax: 3,
  maxAttempts: 3,
  lowStockDays: 3,
  branches: { main: 'main', next: 'next', parked: 'parked/' },
  author: AUTHOR,
  allowed: ['src/', 'docs/'],
  generated: ['roadmap/progress.json', 'CHANGELOG.md', 'docs/commands.md'],
};

export const task = (number: number, more: Partial<Task> = {}): Task => ({
  id: `MX-${String(number).padStart(4, '0')}`,
  title: `The command number ${number}`,
  description: 'A task that only exists to see whether the train can carry it.',
  category: 'utilities',
  priority: 3,
  dependencies: [],
  complexity: 'small',
  acceptance: ['It is there'],
  tests: ['It is still there'],
  version: '0.2.0',
  ...more,
});

/** A repository in a temporary directory, with a server next to it. */
export class Yard {
  readonly root: string;
  readonly git: Git;
  readonly #parent: string;

  constructor(tasks: readonly Task[], config: Partial<Config> = {}) {
    this.#parent = mkdtempSync(path.join(tmpdir(), 'macanux-yard-'));
    this.root = path.join(this.#parent, 'macanux');
    const server = path.join(this.#parent, 'server.git');
    mkdirSync(path.join(this.root, 'node_modules'), { recursive: true });
    this.git = new Git(this.root);
    this.git.run(['init', '--quiet', '--initial-branch=main']);
    // One file is much faster than one process for every setting.
    appendFileSync(
      path.join(this.root, '.git/config'),
      [
        `[user]\n\tname = ${AUTHOR.name}\n\temail = ${AUTHOR.email}`,
        '[core]\n\tautocrlf = false\n\thooksPath = none',
        '[commit]\n\tgpgsign = false',
        `[remote "origin"]\n\turl = ${server.replaceAll('\\', '/')}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n`,
      ].join('\n'),
    );
    this.write('.gitignore', 'node_modules/\n');
    this.write('automation/config.json', { ...CONFIG, ...config });
    this.write('roadmap/milestones.json', [
      { version: '0.2.0', name: 'Second Life', when: 'soon', theme: '', goals: [] },
    ]);
    this.write('roadmap/progress.json', { completed: {}, skipped: {} } satisfies Progress);
    this.write('roadmap/backlog/0.2.0.json', tasks);
    this.write('CHANGELOG.md', '# Changelog\n\n## [0.1.0] First Life\n\n### Added\n\n- A cat.\n');
    this.write('docs/commands.md', '');
    this.write('src/cat.txt', 'black\n');
    this.commit('build: lay the tracks');
  }

  /** Creates the server, with everything that is there so far. */
  push(...branches: string[]): void {
    const server = path.join(this.#parent, 'server.git');
    if (!existsSync(server)) {
      new Git(this.#parent).run(['init', '--quiet', '--bare', '--initial-branch=main', server]);
    }
    this.git.run(['push', '--quiet', 'origin', ...branches]);
  }

  write(file: string, content: unknown): void {
    const target = path.join(this.root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    const text = typeof content === 'string' ? content : `${JSON.stringify(content, null, 2)}\n`;
    writeFileSync(target, text);
  }

  commit(message: string, date?: Date): string {
    const env = date && {
      GIT_AUTHOR_DATE: date.toISOString(),
      GIT_COMMITTER_DATE: date.toISOString(),
    };
    this.git.run(['add', '--all']);
    this.git.run(['commit', '--quiet', '--no-verify', '--file=-'], {
      input: message,
      ...(env ? { env } : {}),
    });
    return this.git.run(['rev-parse', 'HEAD']);
  }

  /** Puts a finished task on the `next` branch. */
  finish(
    id: string,
    files: Record<string, string>,
    subject = `feat(utilities): add ${id}`,
  ): string {
    const branch = this.git.resolve('next') ? ['next'] : ['-c', 'next'];
    this.git.run(['switch', '--quiet', ...branch]);
    for (const [file, content] of Object.entries(files)) this.write(file, content);
    const sha = this.commit(`${subject}\n\nTask: ${id}`);
    this.git.run(['switch', '--quiet', 'main']);
    return sha;
  }

  /** What `file` says in a commit. */
  show(commit: string, file: string): string | undefined {
    const { ok, out } = this.git.try(['show', `${commit}:${file}`]);
    return ok ? out : undefined;
  }

  subjects(range: string): string[] {
    return this.git.lines(['log', '--reverse', '--format=%s', range]);
  }

  /** Runs the train. A task fails when it leaves a file called `src/broken.txt`. */
  async land(options: Partial<LandOptions> = {}): Promise<Report> {
    const has = (directory: string, file: string) =>
      new Git(directory).try(['ls-files', '--others', '--cached', file]).out !== '';
    return land({
      root: this.root,
      check: async (directory) => (has(directory, 'src/broken.txt') ? 'test: 1 failed' : undefined),
      checkAll: async (directory) => (has(directory, 'src/ugly.txt') ? 'e2e: 1 failed' : undefined),
      generate: async (directory) => {
        const files = new Git(directory).lines(['ls-files', 'src']);
        writeFileSync(path.join(directory, 'docs/commands.md'), `${files.join('\n')}\n`);
      },
      ...options,
    });
  }

  close(): void {
    rmSync(this.#parent, { recursive: true, force: true, maxRetries: 3 });
  }
}
