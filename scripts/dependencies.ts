/**
 * Looks for known vulnerabilities and newer versions of the installed packages.
 *
 *   node scripts/dependencies.ts [--out report.md]
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';

interface Audit {
  vulnerabilities?: Record<string, { name: string; severity: string; range: string }>;
}
type Outdated = Record<string, { current?: string; wanted: string; latest: string }>;

const npm = (command: 'audit' | 'outdated'): unknown => {
  // Both commands end with an error when they have found something.
  const { stdout } = spawnSync(`npm ${command} --json`, { encoding: 'utf8', shell: true });
  return JSON.parse(stdout || '{}');
};

const { vulnerabilities = {} } = npm('audit') as Audit;
const outdated = npm('outdated') as Outdated;
const vulnerable = Object.values(vulnerabilities);

const lines = ['## Known vulnerabilities', ''];
if (vulnerable.length === 0) lines.push('None.', '');
else {
  lines.push('| Package | Severity | Versions |', '| --- | --- | --- |');
  for (const { name, severity, range } of vulnerable) {
    lines.push(`| ${name} | ${severity} | \`${range}\` |`);
  }
  lines.push('', '`npm audit fix` updates what can be updated safely.', '');
}
lines.push('## Newer versions', '');
const newer = Object.entries(outdated);
if (newer.length === 0) lines.push('Everything is up to date.', '');
else {
  lines.push('| Package | Here | Allowed | Latest |', '| --- | --- | --- | --- |');
  for (const [name, { current = '-', wanted, latest }] of newer) {
    lines.push(`| ${name} | ${current} | ${wanted} | ${latest} |`);
  }
  lines.push('');
}

const report = lines.join('\n');
console.log(report);
const out = process.argv[process.argv.indexOf('--out') + 1];
if (process.argv.includes('--out') && out) writeFileSync(out, report);
const { GITHUB_STEP_SUMMARY: page, GITHUB_OUTPUT: outputs } = process.env;
if (page) appendFileSync(page, report);
if (outputs) appendFileSync(outputs, `vulnerable=${vulnerable.length > 0}\n`);
