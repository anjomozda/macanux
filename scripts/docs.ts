/**
 * Writes the documentation that can be read from the code: docs/commands.md and the marked
 * parts of README.md and ROADMAP.md.
 *
 *   npm run docs                write them
 *   npm run docs -- --check     fail when they are out of date
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';
import type { usageOf } from '../src/commands/manual.ts';
import type { CommandRegistry } from '../src/commands/registry.ts';
import type { CATEGORIES, Command } from '../src/commands/types.ts';
import { renderProgress } from '../automation/engine/progress.ts';
import { loadTrain } from '../automation/engine/tasks.ts';

interface Source {
  registry: CommandRegistry;
  categories: typeof CATEGORIES;
  usage: typeof usageOf;
}

/** Commands find each other with `import.meta.glob`, so Vite has to load them. */
async function load(root: string): Promise<Source> {
  const server = await createServer({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    server: { middlewareMode: true, watch: null, ws: false },
    appType: 'custom',
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const [index, types, manual] = await Promise.all([
      server.ssrLoadModule('/src/commands/index.ts'),
      server.ssrLoadModule('/src/commands/types.ts'),
      server.ssrLoadModule('/src/commands/manual.ts'),
    ]);
    const { loadCommands } = index as { loadCommands: () => CommandRegistry };
    return {
      registry: loadCommands(),
      categories: (types as { CATEGORIES: typeof CATEGORIES }).CATEGORIES,
      usage: (manual as { usageOf: typeof usageOf }).usageOf,
    };
  } finally {
    await server.close();
  }
}

const cell = (text: string) => text.replaceAll('|', '\\|');
const code = (text: string) => `\`${cell(text)}\``;

export function commandsPage({ registry, categories, usage }: Source): string {
  const row = (command: Command) => {
    const example = command.examples[0];
    return `| ${code(usage(command))} | ${cell(command.summary)} | ${example ? code(example.command) : ''} | ${command.since} |`;
  };
  const sections = registry
    .categories()
    .map((category) =>
      [
        `## ${category}`,
        '',
        `${categories[category]}.`,
        '',
        '| Command | What it does | Try | Since |',
        '| --- | --- | --- | --- |',
        ...registry.list({ category }).map(row),
      ].join('\n'),
    );
  return [
    '# Commands',
    '',
    '<!-- Written by `npm run docs`. Change the commands, not this page. -->',
    '',
    `Macanux ${registry.list().length === 1 ? 'has 1 command' : `has ${registry.list().length} commands`}, not counting the ones nobody talks about.`,
    'Inside the terminal, `help` lists them, `man <command>` explains one of them completely, and',
    '`help --all` shows their aliases.',
    '',
    ...sections.flatMap((section) => [section, '']),
  ].join('\n');
}

export function commandsBlock({ registry, categories }: Source): string {
  return registry
    .categories()
    .map((category) => {
      const names = registry.list({ category }).map(({ name }) => `\`${name}\``);
      return `- **${categories[category]}:** ${names.join(' ')}`;
    })
    .join('\n');
}

/** Replaces what is between `<!-- name:start -->` and `<!-- name:end -->`. */
export function replaceBlock(page: string, name: string, content: string): string {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const from = page.indexOf(start);
  const to = page.indexOf(end);
  if (from === -1 || to < from) throw new Error(`There is no block called ${name}`);
  return `${page.slice(0, from + start.length)}\n\n${content}\n\n${page.slice(to)}`;
}

/** Every generated file with the content it should have. */
export async function generate(root: string): Promise<Map<string, string>> {
  const source = await load(root);
  const files = new Map([['docs/commands.md', commandsPage(source)]]);
  const blocks = [
    ['README.md', 'commands', commandsBlock(source)],
    ['ROADMAP.md', 'progress', renderProgress(loadTrain(root))],
  ] as const;
  for (const [file, name, content] of blocks) {
    const target = path.join(root, file);
    if (existsSync(target))
      files.set(file, replaceBlock(readFileSync(target, 'utf8'), name, content));
  }
  return files;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes('--check');
  const root = process.cwd();
  const stale: string[] = [];
  for (const [file, content] of await generate(root)) {
    const target = path.join(root, file);
    if (existsSync(target) && readFileSync(target, 'utf8') === content) continue;
    stale.push(file);
    if (!check) writeFileSync(target, content);
  }
  if (check && stale.length > 0) {
    console.error(`Out of date: ${stale.join(', ')}. Run "npm run docs".`);
    process.exit(1);
  }
  console.log(stale.length === 0 ? 'Documentation is up to date' : `Wrote ${stale.join(', ')}`);
  process.exit(0);
}
