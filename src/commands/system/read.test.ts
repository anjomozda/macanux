import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../terminal/session.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const value = (name: string) => machine.shell.vars.get(name);

describe('read', () => {
  it('reads one line into one variable', async () => {
    const result = await machine.run('read name', { input: '  Macan the cat  \nmore\n' });
    expect(result).toEqual({ out: '', err: '', status: 0 });
    expect(value('name')).toBe('Macan the cat');
  });

  it('splits the line, and the last name gets the rest', async () => {
    await machine.run('read a b c', { input: 'one  two three  four\n' });
    expect([value('a'), value('b'), value('c')]).toEqual(['one', 'two', 'three  four']);
    await machine.run('read a b c', { input: 'only\n' });
    expect([value('a'), value('b'), value('c')]).toEqual(['only', '', '']);
  });

  it('uses REPLY without a name', async () => {
    await machine.run('read', { input: 'yes\n' });
    expect(value('REPLY')).toBe('yes');
  });

  it('takes one line after another from standard input in a script', async () => {
    await machine.run(`echo 'read a; read b; echo "$b $a"; cat' > s.sh; chmod 755 s.sh`);
    await machine.run(`echo -e 'first\\nsecond\\nthird' > lines`);
    for (const line of ['./s.sh < lines', 'cat lines | ./s.sh']) {
      expect((await machine.run(line)).out, line).toBe('second first\nthird\n');
    }
  });

  it('ends with status 1 when there is nothing left', async () => {
    machine.shell.setVariable('x', 'old');
    expect((await machine.run('read x')).status).toBe(1);
    expect(value('x')).toBe('');
    await machine.run(`echo 'read a; read b && echo more || echo done' > s.sh; chmod 755 s.sh`);
    expect((await machine.run('./s.sh', { input: 'last line' })).out).toBe('done\n');
  });

  it('asks the person at the keyboard, but not a pipe', async () => {
    const ask = vi.fn(async () => 'Anjo');
    await machine.run('read -p "Name? " name', { tty: { ask } });
    expect(ask).toHaveBeenCalledWith('Name? ', expect.any(AbortSignal));
    expect(value('name')).toBe('Anjo');
    const piped = await machine.run('echo x | read -p "Name? " name', { tty: { ask } });
    expect(ask).toHaveBeenCalledTimes(1);
    expect(piped.out).toBe('');
  });

  it('refuses a name that cannot be a variable', async () => {
    const { status, err } = await machine.run('read 2fast', { input: 'x\n' });
    expect(status).toBe(2);
    expect(err).toContain('not a valid name');
  });
});

describe('read at a terminal', () => {
  const open = async () => {
    const session = new Session(machine.system, 1, { schedule: (work) => work(), onExit() {} });
    await session.start();
    const type = async (text: string) => {
      session.editor.fill(text);
      await session.submit();
    };
    const asked = () => vi.waitFor(() => expect(session.state.get().mode).toBe('reading'));
    return { session, type, asked };
  };

  it('shows what is typed, unless it is silent', async () => {
    const { session, type, asked } = await open();
    for (const [line, secret] of [
      ['read -p "Open? " open', false],
      ['read -s -p "Secret: " hidden', true],
    ] as const) {
      const running = session.run(line);
      await asked();
      expect(session.state.get().secret).toBe(secret);
      await type(secret ? 'tuna' : 'door');
      await running;
      expect(session.state.get().secret).toBe(false);
    }
    expect(session.shell.vars.get('open')).toBe('door');
    expect(session.shell.vars.get('hidden')).toBe('tuna');
    expect(session.screen.text()).toContain('Open? door');
    expect(session.screen.text()).toContain('Secret: ');
    expect(session.screen.text()).not.toContain('tuna');
  });

  it('keeps the secret on Ctrl+C and Ctrl+D, and asks with its output redirected', async () => {
    const { session, asked } = await open();
    for (const stop of ['interrupt', 'endOfFile'] as const) {
      const running = session.run('read -s -p "Secret: " hidden > log');
      await asked();
      session.editor.fill('tuna');
      session[stop]();
      await running;
    }
    expect(session.screen.text()).not.toContain('tuna');
  });
});
