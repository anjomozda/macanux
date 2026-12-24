/**
 * Checks commit messages.
 *
 *   node scripts/commit-lint.ts <file>            one message, used by the commit-msg hook
 *   node scripts/commit-lint.ts --range A..B      every commit in a range, used by CI
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const TYPES = [
  'feat',
  'fix',
  'perf',
  'refactor',
  'style',
  'test',
  'docs',
  'build',
  'ci',
  'chore',
  'revert',
] as const;

const TRAILERS = new Set([
  'task',
  'refs',
  'closes',
  'fixes',
  'reviewed-by',
  'signed-off-by',
  'co-authored-by',
  'breaking change',
]);

const HEADER = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9-]+\\))?!?: (.+)$`);
/** As in git: a key has no spaces. Otherwise every sentence with a colon would be one. */
const TRAILER = /^(BREAKING CHANGE|[A-Za-z][A-Za-z-]*[A-Za-z]): \S/;

/** Returns the problems found in one message. An empty list means it is fine. */
export function lintCommit(message: string): string[] {
  const lines = message
    .replace(/\r/g, '')
    .split('\n')
    .filter((line) => !line.startsWith('#'));
  const header = lines[0] ?? '';
  if (/^(Merge|Revert|fixup!|squash!) /.test(header)) return [];

  const problems: string[] = [];
  const subject = HEADER.exec(header)?.[3];
  if (!subject) {
    problems.push(
      `the header must read "type(scope): subject", with type one of ${TYPES.join(', ')}`,
    );
  } else {
    if (/^[A-Z][a-z]/.test(subject)) problems.push('the subject starts with a lower-case letter');
    if (subject.endsWith('.')) problems.push('the subject has no full stop at the end');
  }
  if (header.length > 100)
    problems.push(`the header has ${header.length} characters, the limit is 100`);
  if (lines.length > 1 && lines[1]?.trim()) problems.push('the second line must be empty');

  const body = lines.slice(1);
  const lastBlock =
    body
      .join('\n')
      .trim()
      .split(/\n{2,}/)
      .pop()
      ?.split('\n') ?? [];
  if (lastBlock.length > 0 && lastBlock.every((line) => TRAILER.test(line))) {
    for (const line of lastBlock) {
      const key = TRAILER.exec(line)?.[1]?.toLowerCase() ?? '';
      if (!TRAILERS.has(key)) problems.push(`unknown trailer "${line}"`);
    }
  }
  for (const line of body) {
    if (/^co-authored-by:.*<noreply@/i.test(line)) {
      problems.push('a co-author needs an address that belongs to a person on GitHub');
    }
    if (/^\W*generated (with|by)\b/i.test(line)) {
      problems.push('describe the change, not the tool that made it');
    }
  }
  return problems;
}

function main(args: string[]): number {
  const messages: { id: string; text: string }[] = [];
  if (args[0] === '--range' && args[1]) {
    const log = execFileSync('git', ['log', '--no-merges', '--format=%h%x00%B%x01', args[1]], {
      encoding: 'utf8',
    });
    for (const entry of log.split('\x01')) {
      const [id, text] = entry.trim().split('\x00');
      if (id && text) messages.push({ id, text });
    }
  } else if (args[0]) {
    messages.push({ id: 'message', text: readFileSync(args[0], 'utf8') });
  } else {
    console.error('usage: commit-lint <file> | --range A..B');
    return 2;
  }

  let failed = 0;
  for (const { id, text } of messages) {
    const problems = lintCommit(text);
    if (problems.length === 0) continue;
    failed++;
    console.error(`${id}: ${text.split('\n')[0]}`);
    for (const problem of problems) console.error(`  - ${problem}`);
  }
  if (!failed && messages.length > 1) console.log(`${messages.length} commit messages are fine`);
  return failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
