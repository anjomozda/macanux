import { spawnSync } from 'node:child_process';

export class GitError extends Error {
  override name = 'GitError';
}

export interface GitOptions {
  env?: Record<string, string>;
  input?: string;
}

/** Runs git in one directory. */
export class Git {
  readonly cwd: string;

  constructor(cwd: string) {
    this.cwd = cwd;
  }

  /** Returns what git printed, or throws. */
  run(args: readonly string[], options: GitOptions = {}): string {
    const { ok, out, err } = this.try(args, options);
    if (!ok) throw new GitError(`git ${args.join(' ')}: ${err || out}`);
    return out;
  }

  /** For commands that are allowed to fail. */
  try(args: readonly string[], { env, input }: GitOptions = {}) {
    const result = spawnSync('git', args, {
      cwd: this.cwd,
      encoding: 'utf8',
      env: { ...process.env, LC_ALL: 'C', ...env },
      maxBuffer: 256 * 1024 * 1024,
      ...(input === undefined ? {} : { input }),
    });
    if (result.error) throw result.error;
    return {
      ok: result.status === 0,
      out: result.stdout.replace(/\n$/, ''),
      err: result.stderr.trim(),
    };
  }

  /** The commit a name points at, or nothing. */
  resolve(name: string): string | undefined {
    const { ok, out } = this.try(['rev-parse', '--verify', '--quiet', `${name}^{commit}`]);
    return ok ? out : undefined;
  }

  lines(args: readonly string[]): string[] {
    return this.run(args).split('\n').filter(Boolean);
  }
}
