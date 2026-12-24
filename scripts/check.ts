/**
 * Runs everything a change has to pass, side by side.
 *
 *   npm run check                 every step
 *   npm run check -- lint test    only these
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface Step {
  name: string;
  /** A script and its arguments, for the node that runs this file. */
  run: readonly [script: string, ...args: string[]];
}

export interface Outcome {
  name: string;
  ok: boolean;
  seconds: number;
  output: string;
}

const ROOT = path.resolve(import.meta.dirname, '..');

/** Tools come from here, also when another directory is being checked. */
export const tool = (file: string): string => path.join(ROOT, 'node_modules', file);

export const STEPS: readonly Step[] = [
  { name: 'types', run: [tool('typescript/bin/tsc'), '--noEmit'] },
  { name: 'lint', run: [tool('eslint/bin/eslint.js'), '.', '--max-warnings', '0'] },
  { name: 'format', run: [tool('prettier/bin/prettier.cjs'), '--check', '.'] },
  { name: 'test', run: [tool('vitest/vitest.mjs'), 'run'] },
  { name: 'docs', run: ['scripts/docs.ts', '--check'] },
  { name: 'backlog', run: ['automation/train.ts', 'validate'] },
  { name: 'build', run: [tool('vite/bin/vite.js'), 'build'] },
];

function run(step: Step, cwd: string): Promise<Outcome> {
  const start = Date.now();
  return new Promise((resolve) => {
    let output = '';
    const child = spawn(process.execPath, step.run, {
      cwd,
      env: { ...process.env, NO_COLOR: '1' },
    });
    const collect = (chunk: Buffer) => (output += chunk.toString());
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    const done = (ok: boolean) =>
      resolve({ name: step.name, ok, seconds: (Date.now() - start) / 1000, output: output.trim() });
    child.on('error', (error) => {
      output += String(error);
      done(false);
    });
    child.on('close', (code) => done(code === 0));
  });
}

/** Runs the steps in `cwd`, several at a time, and reports each one when it ends. */
export async function runSteps(
  steps: readonly Step[],
  cwd: string,
  report: (outcome: Outcome) => void = () => {},
): Promise<Outcome[]> {
  const waiting = [...steps];
  const outcomes: Outcome[] = [];
  const worker = async () => {
    for (let step = waiting.shift(); step; step = waiting.shift()) {
      const outcome = await run(step, cwd);
      outcomes.push(outcome);
      report(outcome);
    }
  };
  const workers = Math.min(4, Math.max(2, availableParallelism() >> 1));
  await Promise.all(Array.from({ length: workers }, worker));
  return outcomes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const wanted = process.argv.slice(2);
  const unknown = wanted.filter((name) => !STEPS.some((step) => step.name === name));
  if (unknown.length > 0) {
    console.error(
      `No such step: ${unknown.join(', ')}. There are ${STEPS.map(({ name }) => name).join(', ')}.`,
    );
    process.exit(2);
  }
  const steps = STEPS.filter(({ name }) => wanted.length === 0 || wanted.includes(name));
  const outcomes = await runSteps(steps, process.cwd(), ({ name, ok, seconds, output }) => {
    console.log(`${ok ? ' ok ' : 'FAIL'}  ${name.padEnd(8)} ${seconds.toFixed(1)}s`);
    if (!ok) console.log(`\n${output}\n`);
  });
  process.exit(outcomes.every(({ ok }) => ok) ? 0 : 1);
}
