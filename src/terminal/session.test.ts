import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine } from '../testing/machine.ts';
import { stripAnsi } from './ansi.ts';
import { complete } from './complete.ts';
import { Screen, type Scheduler } from './screen.ts';
import type { Session } from './session.ts';
import { Sessions } from './sessions.ts';

const now: Scheduler = (work) => work();
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

async function open(): Promise<{ sessions: Sessions; session: Session }> {
  const { system } = await createMachine();
  const sessions = new Sessions(system, { schedule: now });
  const session = sessions.open('hello\n')!;
  await settle();
  return { sessions, session };
}

describe('Screen', () => {
  const screen = () => new Screen(now);

  it('keeps a line open until its end arrives', () => {
    const s = screen();
    s.write('one ');
    s.write('two\nthree');
    expect(s.text()).toBe('one two\nthree');
    s.line('four');
    expect(s.text()).toBe('one two\nthree\nfour');
  });

  it('carries colours across writes and expands tabs', () => {
    const s = screen();
    s.write('\u001b[31mred\n');
    s.write('still\u001b[0m\tplain');
    const [first, second] = s.get().lines;
    expect(first?.segments[0]?.style.color).toBe('error');
    expect(second?.segments.map((segment) => [segment.text, segment.style.color])).toEqual([
      ['still', 'error'],
      ['   plain', undefined],
    ]);
  });

  it('rewrites live lines in place', () => {
    const s = screen();
    s.write('above\n');
    const live = s.live();
    live.update('1%');
    live.update('50%\n###');
    live.done();
    s.write('below\n');
    expect(s.text()).toBe('above\n50%\n###\nbelow');
  });

  it('forgets the oldest lines and never keeps unsafe links', () => {
    const s = screen();
    s.write('x\n'.repeat(3000));
    expect(s.get().lines).toHaveLength(2000);
    s.write('\u001b]8;;javascript:alert(1)\u001b\\click\u001b]8;;\u001b\\\n');
    expect(s.get().lines.at(-1)?.segments[0]).toEqual({ text: 'click', style: {} });
  });
});

describe('Session', () => {
  let session: Session;
  let sessions: Sessions;
  beforeEach(async () => {
    ({ session, sessions } = await open());
  });
  const type = async (line: string) => {
    session.editor.fill(line);
    await session.submit();
  };
  const last = () => session.screen.text().split('\n').at(-1);

  it('greets, reads .bashrc and shows the prompt', async () => {
    expect(session.screen.text()).toBe('hello');
    expect(stripAnsi(session.state.get().prompt)).toBe('anjo@macanux:~$ ');
    await type('cd /etc');
    expect(stripAnsi(session.state.get().prompt)).toBe('anjo@macanux:/etc$ ');
    expect(session.state.get().title).toBe('/etc');
    await type('..; pwd');
    expect(last()).toBe('/');
  });

  it('shows the line, runs it and remembers it', async () => {
    await type('echo hi');
    expect(session.screen.text()).toBe('hello\nanjo@macanux:~$ echo hi\nhi');
    await type('!!');
    expect(last()).toBe('hi');
    expect(session.system.history.lines).toEqual(['echo hi']);
  });

  it('honours a prompt of your own', async () => {
    await type("PS1='\\W \\$ '");
    expect(stripAnsi(session.state.get().prompt)).toBe('~ $ ');
  });

  it('lets a command read what is typed, until Ctrl+D', async () => {
    const done = type('cat > note.txt');
    await settle();
    expect(session.state.get().mode).toBe('reading');
    await type('first');
    await settle();
    session.editor.fill('second');
    session.endOfFile();
    await done;
    expect(session.shell.fs.readText('/home/anjo/note.txt')).toBe('first\nsecond');
    expect(session.state.get().mode).toBe('prompt');
  });

  it('stops a running command with Ctrl+C', async () => {
    const done = type('sleep 60; echo never');
    await settle();
    session.interrupt();
    await done;
    expect(last()).toBe('^C');
    expect(session.shell.status).toBe(130);
  });

  it('opens an app and waits for it', async () => {
    const done = type('matrix');
    await settle();
    expect(session.state.get().app).toMatchObject({ id: 'matrix', params: { speed: 5 } });
    session.state.get().app?.close();
    await done;
    expect(session.state.get()).toMatchObject({ app: undefined, mode: 'prompt' });
  });

  it('prints Macan where people are looking', async () => {
    const second = sessions.open()!;
    await settle();
    await second.run('nonsense');
    expect(second.screen.text()).toMatch(/macan> /);
    expect(session.screen.text()).not.toMatch(/macan> /);
  });

  it('closes tabs, and switches off with the last one', async () => {
    const second = sessions.open()!;
    await settle();
    await second.run('exit');
    expect(sessions.active).toBe(session);
    await type('exit');
    await settle();
    expect(session.system.power.get()).toBe('off');
  });
});

describe('LineEditor', () => {
  let session: Session;
  beforeEach(async () => {
    ({ session } = await open());
    for (const line of ['ls -la', 'echo one', 'echo two']) session.system.history.add(line);
  });
  const state = () => session.editor.state.get();

  it('walks through the history and returns to the draft', () => {
    const { editor } = session;
    editor.fill('dra');
    editor.history('older');
    editor.history('older');
    expect(editor.text).toBe('echo one');
    editor.history('newer');
    editor.history('newer');
    expect(editor.text).toBe('dra');
  });

  it('moves and erases by words, and brings words back', () => {
    const { editor } = session;
    editor.fill('grep -r cat .');
    editor.move('word-left');
    editor.erase('word');
    expect(state()).toMatchObject({ text: 'grep -r .', cursor: 8 });
    editor.yank();
    expect(editor.text).toBe('grep -r cat .');
    editor.move('start');
    editor.erase('to-end');
    expect(editor.text).toBe('');
  });

  it('suggests from the history', () => {
    const { editor } = session;
    editor.fill('echo');
    expect(editor.suggestion).toBe(' two');
    editor.move('right');
    expect(editor.text).toBe('echo two');
  });

  it('searches backwards', () => {
    const { editor } = session;
    editor.search();
    editor.input('echo', 4);
    expect(state().search?.match).toBe('echo two');
    editor.search();
    expect(state().search?.match).toBe('echo one');
    editor.accept();
    expect(state()).toMatchObject({ text: 'echo one', search: undefined });
  });

  it('completes as far as it is certain, then shows the choices', () => {
    const { editor } = session;
    editor.fill('cat wel');
    editor.tab();
    expect(editor.text).toBe('cat welcome.txt ');
    editor.fill('cd Do');
    editor.tab();
    expect(editor.text).toBe('cd Do');
    expect(state().completion?.candidates.map(({ label }) => label)).toEqual([
      'Documents/',
      'Downloads/',
    ]);
    editor.fill('achi');
    editor.tab();
    expect(editor.text).toBe('achievements ');
  });
});

describe('completion', () => {
  const values = async (line: string) => {
    const { session } = await open();
    session.shell.fs.writeFile('/home/anjo/my file.txt', '');
    return complete(session.shell, line, line.length).candidates.map(({ value }) => value);
  };

  it.each<[string, string[]]>([
    ['neo', ['neofetch']],
    ['ls | gre', ['grep']],
    ['cat my', ['my\\ file.txt']],
    ['cat "my', ['"my file.txt"']],
    ['ls ~/.b', ['~/.bashrc']],
    ['cat /etc/host', ['/etc/hostname']],
    ['cd Documents/', []],
    ['echo $HOSTN', ['$HOSTNAME']],
    ['echo hi > wel', ['welcome.txt']],
    ['grep --rec', ['--recursive']],
    ['settings scan', ['scanlines']],
    ['theme mo', ['moss']],
    ['sudo cat wel', ['welcome.txt']],
    ['man snak', ['snake']],
    ['ll wel', ['welcome.txt']],
    ['X=1 pw', ['pwd']],
    ['cat nothing', []],
  ])('%s', async (line, expected) => {
    expect(await values(line)).toEqual(expected);
  });
});
