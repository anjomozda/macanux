/**
 * Points git at the hooks kept in `.githooks/`.
 *
 * Runs from the npm `prepare` script. It stays quiet and successful outside a git
 * checkout (a downloaded archive, a container build) so that `npm ci` never fails here.
 */
import { spawnSync } from 'node:child_process';

const git = (...args: string[]) => spawnSync('git', args, { encoding: 'utf8' });

if (!process.env.CI && git('rev-parse', '--is-inside-work-tree').status === 0) {
  git('config', 'core.hooksPath', '.githooks');
}
