/**
 * Turns `main` into a release.
 *
 *   npm run release -- 0.2.0             changes the version, commits and tags. Pushes nothing
 *   npm run release -- 0.2.0 --publish   also pushes, and creates the release on GitHub
 *
 * The files of the release are built and attached by .github/workflows/release.yml.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { Milestone } from '../automation/engine/types.ts';

const REPOSITORY = 'https://github.com/anjomozda/macanux';
const UNRELEASED = '## [Unreleased]';

/** Gives the unreleased part of the changelog a name, a date and a link. */
export function releaseChangelog(
  changelog: string,
  { version, name, date }: { version: string; name: string; date: string },
): string {
  if (!changelog.includes(`${UNRELEASED}\n`)) throw new Error('There is nothing to release');
  const link = `[${version}]: ${REPOSITORY}/releases/tag/v${version}`;
  return changelog
    .replace(UNRELEASED, `## [${version}] ${name}, ${date}`)
    .replace(/^\[/m, `${link}\n[`);
}

/** What the changelog says about one version. */
export function notesFor(changelog: string, version: string): string {
  const [, rest] = changelog.split(`## [${version}]`);
  if (rest === undefined) throw new Error(`The changelog does not know ${version}`);
  return rest
    .slice(rest.indexOf('\n'))
    .split(/^(?:## |\[)/m)[0]!
    .trim();
}

export const isNewer = (version: string, than: string): boolean => {
  const [a, b] = [version, than].map((text) => text.split('.').map(Number)) as [number[], number[]];
  const at = a.findIndex((part, i) => part !== b[i]);
  return at !== -1 && a[at]! > b[at]!;
};

const read = (file: string) => readFileSync(file, 'utf8');

function run(command: string, args: readonly string[], input?: string): string {
  const { status, stdout, stderr, error } = spawnSync(command, args, {
    encoding: 'utf8',
    ...(input === undefined ? {} : { input }),
  });
  if (error || status !== 0) throw new Error(`${command} ${args.join(' ')}\n${stderr || error}`);
  return stdout.trim();
}

const git = (...args: string[]) => run('git', args);

function release(version: string, publish: boolean): void {
  const pkg = JSON.parse(read('package.json')) as { version: string };
  const milestones = JSON.parse(read('roadmap/milestones.json')) as Milestone[];
  const milestone = milestones.find((each) => each.version === version);
  if (!milestone) throw new Error(`roadmap/milestones.json does not know ${version}`);
  if (!isNewer(version, pkg.version))
    throw new Error(`${pkg.version} is not older than ${version}`);
  if (git('status', '--porcelain') !== '')
    throw new Error('There are changes nobody has committed');
  if (git('rev-parse', '--abbrev-ref', 'HEAD') !== 'main') throw new Error('This is not main');
  git('fetch', '--quiet', 'origin', 'main');
  if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) {
    throw new Error('Your main and the one on GitHub are not the same');
  }

  const date = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short' }).format(new Date());
  const changelog = releaseChangelog(read('CHANGELOG.md'), { version, name: milestone.name, date });
  writeFileSync('CHANGELOG.md', changelog);
  for (const file of ['package.json', 'package-lock.json']) {
    // The first two mentions are the ones of the project itself.
    let left = file === 'package.json' ? 1 : 2;
    const text = read(file).replace(/"version": "[^"]+"/g, (old) =>
      left-- > 0 ? `"version": "${version}"` : old,
    );
    writeFileSync(file, text);
  }
  const { status } = spawnSync(process.execPath, ['scripts/check.ts'], { stdio: 'inherit' });
  if (status !== 0) throw new Error('Not everything has passed. Nothing was committed');

  git('add', 'CHANGELOG.md', 'package.json', 'package-lock.json');
  git('commit', '--quiet', '-m', `chore(release): ${version} ${milestone.name}`);
  git('tag', '--annotate', `v${version}`, '-m', `Macanux ${version} ${milestone.name}`);
  const title = `${version} ${milestone.name}`;
  if (!publish) {
    console.log(`Made ${title}. To publish it:\n`);
    console.log(`  git push --atomic origin main v${version}`);
    console.log(`  gh release create v${version} --verify-tag --title "${title}" --notes "..."`);
    return;
  }
  git('push', '--atomic', 'origin', 'main', `v${version}`);
  const url = run(
    'gh',
    ['release', 'create', `v${version}`, '--verify-tag', '--title', title, '--notes-file', '-'],
    notesFor(changelog, version),
  );
  console.log(`Published ${title}: ${url}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [version, ...options] = process.argv.slice(2);
  try {
    if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
      throw new Error('Usage: npm run release -- 0.2.0 [--publish]');
    }
    release(version, options.includes('--publish'));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
