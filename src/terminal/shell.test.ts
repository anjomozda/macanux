import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string) => (await machine.run(line)).out;

describe('running commands', () => {
  it('prints, and knows its status', async () => {
    expect(await machine.run('echo hello')).toEqual({ out: 'hello\n', err: '', status: 0 });
    expect(await out('false; echo $?; true; echo $?')).toBe('1\n0\n');
  });

  it('connects commands with && and ||', async () => {
    expect(await out('true && echo a || echo b')).toBe('a\n');
    expect(await out('false && echo a || echo b')).toBe('b\n');
    expect(await out('false && echo a; echo c')).toBe('c\n');
  });

  it('suggests a command after a typo and tells the system about it', async () => {
    const seen: unknown[] = [];
    machine.system.events.on('unknown', (event) => seen.push(event));
    const result = await machine.run('ehco hi');
    expect(result).toMatchObject({ out: '', status: 127 });
    expect(result.err).toBe("msh: ehco: command not found. Did you mean 'echo'?\n");
    expect(seen).toEqual([{ name: 'ehco', suggestion: 'echo' }]);
  });

  it('explains wrong options and points to the help', async () => {
    const result = await machine.run('ls --al');
    expect(result.status).toBe(2);
    expect(result.err).toMatch(/unknown option --al\. Did you mean --all\?/);
    expect(result.err).toMatch(/Try 'ls --help'/);
  });

  it('gives every command --help and --version', async () => {
    expect(await out('ls --help')).toMatch(/^Usage: ls \[options\] \[path\.\.\.\]/);
    expect(await out('pwd --version')).toMatch(/^pwd \(Macanux \d+\.\d+\.\d+\), since 0\.1\.0/);
  });
});

describe('variables', () => {
  it('assigns, exports nothing by accident and expands', async () => {
    expect(await out('NAME="big cat"; echo "$NAME" $NAME')).toBe('big cat big cat\n');
    expect(machine.shell.exported.has('NAME')).toBe(false);
  });

  it('limits a prefix assignment to one command', async () => {
    await machine.run('X=before');
    await machine.run('X=inside true');
    expect(await out('echo $X')).toBe('before\n');
  });

  it('takes the status of an assignment from what ran inside it', async () => {
    expect(await out('false; A=1; echo $?')).toBe('0\n');
    expect(await out('A=$(false); echo $?')).toBe('1\n');
  });
});

describe('pipes and redirections', () => {
  it('passes output along', async () => {
    expect(await out('echo "a b" | cat | cat -n')).toBe('     1  a b\n');
  });

  it('writes, appends and reads files', async () => {
    await machine.run('echo one > ~/t; echo two >> ~/t');
    expect(await out('cat < ~/t')).toBe('one\ntwo\n');
    await machine.run('echo gone > ~/t');
    expect(await out('cat ~/t')).toBe('gone\n');
  });

  it('separates errors from output, in the order they were asked for', async () => {
    const both = await machine.run('cat /nope > ~/both 2>&1');
    expect(both).toMatchObject({ out: '', err: '' });
    expect(await out('cat ~/both')).toBe('cat: /nope: No such file or directory\n');
    const swapped = await machine.run('cat /nope 2>&1 > /dev/null');
    expect(swapped.out).toBe('cat: /nope: No such file or directory\n');
  });

  it('does not run a command whose output file cannot be opened', async () => {
    const result = await machine.run('echo x > /etc/motd');
    expect(result).toMatchObject({ status: 1, out: '' });
    expect(result.err).toMatch(/\/etc\/motd: Permission denied/);
  });

  it('keeps changes of a pipeline inside the pipeline', async () => {
    await machine.run('cd /etc | cat');
    expect(await out('pwd')).toBe('/home/anjo\n');
    await machine.run('cd /etc');
    expect(await out('pwd; echo $OLDPWD')).toBe('/etc\n/home/anjo\n');
  });
});

describe('scripts and aliases', () => {
  it('runs a file that may be executed, with its arguments', async () => {
    machine.system.fs.writeFile('/home/anjo/hi.sh', '#!/bin/msh\n# comment\necho $0 $1 $# "$@"\n');
    expect(await machine.run('./hi.sh a b')).toMatchObject({ status: 126 });
    machine.system.fs.chmod('/home/anjo/hi.sh', 0o755);
    expect(await out('./hi.sh a b')).toBe('./hi.sh a 2 a b\n');
    expect(await machine.run('./missing.sh')).toMatchObject({ status: 1 });
    expect(await out('/bin/echo by path')).toBe('by path\n');
  });

  it('stops a script that keeps calling itself', async () => {
    machine.system.fs.writeFile('/home/anjo/loop', '~/loop\n', { mode: 0o755 });
    expect((await machine.run('./loop')).err).toMatch(/too many nested shells/);
  });

  it('reads aliases from .bashrc', async () => {
    const io = { stdin: { isTTY: false, read: async () => null } };
    const sink = { isTTY: false, write: () => {}, drain: async () => {} };
    await machine.shell.source(machine.system.fs.readText('/home/anjo/.bashrc'), {
      ...io,
      stdout: sink,
      stderr: sink,
      signal: new AbortController().signal,
    });
    expect(await out('la /etc')).toMatch(/^\.\n\.\.\n/);
  });
});

describe('interruption', () => {
  it('stops waiting at once and ignores what comes later', async () => {
    const controller = new AbortController();
    const reading = machine.shell.run('cat; echo never', {
      stdin: { isTTY: false, read: () => new Promise(() => {}) },
      stdout: { isTTY: false, write: () => {}, drain: async () => {} },
      stderr: { isTTY: false, write: () => {}, drain: async () => {} },
      signal: controller.signal,
    });
    controller.abort();
    expect(await reading).toBe(130);
  });
});
