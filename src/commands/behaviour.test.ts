import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stripAnsi } from '../terminal/ansi.ts';
import { createMachine, type Machine } from '../testing/machine.ts';
import { parseChangelog } from './system/changelog.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const out = async (line: string) => (await machine.run(line)).out;
const err = async (line: string) => (await machine.run(line)).err;

describe('files', () => {
  it('ls hides dotfiles, sorts, and shows details', async () => {
    expect(await out('ls ~')).toBe(
      'Desktop\nDocuments\nDownloads\nGames\nPictures\nProjects\nwelcome.txt\n',
    );
    expect(await out('ls -a ~ | head -4')).toBe('.\n..\n.bashrc\n.macan\n');
    expect(await out('ls -l /etc/shadow')).toMatch(
      /^-rw-------\s+macan\s+\d+\s+Jan\s+9 12:00\s+\/etc\/shadow$/m,
    );
    expect(await out('ls -ld /root')).toMatch(/^drwx------/);
    expect(await err('ls /root')).toBe('ls: /root: Permission denied\n');
  });

  it('ls lines names up in columns for people', async () => {
    const { out: text } = await machine.run('ls ~', { tty: { columns: 40 } });
    const lines = stripAnsi(text).trimEnd().split('\n');
    expect(lines.length).toBeLessThan(7);
    expect(lines[0]).toMatch(/^Desktop\/\s+\S+/);
  });

  it('cp and mv work like people expect them to', async () => {
    await machine.run('echo one > a; mkdir d; cp a d; cp a b; mv b c');
    expect(await out('cat d/a c; ls')).toMatch(/^one\none\n/);
    expect(await err('cp d e')).toMatch(/Use -r/);
    expect(await err('mv d d/inside')).toMatch(/Invalid argument/);
    expect(await err('cp a')).toMatch(/needs a source and a target/);
    await machine.run('echo two > x; cp -n x a');
    expect(await out('cat a')).toBe('one\n');
  });

  it('rm is careful', async () => {
    expect(await err('rm Documents')).toMatch(/Use -r/);
    expect(await err('rm -rf /')).toMatch(/I live here/);
    expect(await err('cd Documents; rm -r ~/Documents')).toMatch(/standing on it/);
    expect(await err('cd; rm -f nothing')).toBe('');
    await machine.run('rm welcome.txt');
    expect(await out('trash')).toMatch(/^1\s+09 Jan 12:00\s+~\/welcome\.txt$/m);
    expect(await out('trash restore 1')).toBe('welcome.txt is back at ~/welcome.txt\n');
    await machine.run('rm --forever welcome.txt');
    expect(await out('trash')).toBe('The trash is empty.\n');
  });

  it('find combines tests', async () => {
    expect(await out('find . -name "*.sh"')).toBe('./Projects/hello/hello.sh\n');
    expect(await out('find Projects -type d')).toBe('Projects\nProjects/hello\n');
    expect(await out('touch empty; find . -empty -type f')).toBe('./empty\n');
    expect(await err('find . -nmae x')).toMatch(/unknown test -nmae/);
  });

  it('tree draws branches', async () => {
    expect(await out('tree Projects')).toBe(
      'Projects\n└── hello/\n    ├── hello.sh\n    └── README.md\n\n1 directory, 2 files\n',
    );
  });

  it('chmod understands digits and letters', async () => {
    await machine.run('touch f; chmod 640 f; chmod u+x,o=r f');
    expect(await out('ls -l f')).toMatch(/^-rwxr--r--/);
    expect(await err('chmod 777 /etc/motd')).toMatch(/Operation not permitted/);
  });

  it('download and upload go through the browser', async () => {
    const save = vi.fn();
    const data = new TextEncoder().encode('from outside');
    machine = await createMachine({ host: { save, pick: async () => [{ name: 'x.txt', data }] } });
    await machine.run('download welcome.txt');
    expect(save).toHaveBeenCalledWith('welcome.txt', expect.any(Uint8Array));
    expect(await out('upload Downloads && cat Downloads/x.txt')).toContain('from outside');
  });

  it('backup and restore bring a disk back, and refuse nonsense', async () => {
    await machine.run(
      'echo precious > gold; backup b.json; rm --forever gold; echo changed > welcome.txt',
    );
    expect((await machine.run('restore b.json')).status).toBe(1);
    expect(await out('restore -y b.json; cat gold')).toMatch(/restored\.\nprecious\n/);
    expect(await out('cat welcome.txt')).toMatch(/^Welcome to Macanux/);
    await machine.run(
      `echo '{"format":"macanux-backup","version":1,"entries":[{"path":"/../x"}]}' > bad`,
    );
    expect(await err('restore -y bad')).toBe('restore: this backup is damaged\n');
    expect(await err('restore -y welcome.txt')).toBe('restore: this is not a Macanux backup\n');
  });
});

describe('text', () => {
  it('grep finds, counts, inverts and has a status', async () => {
    expect(await out('grep -n macan Documents/ideas.txt')).toBe(
      '4:rename everything to macan and see who notices\n',
    );
    expect(await out('grep -c , Documents/groceries.csv')).toBe('8\n');
    expect(await out('grep -rl sandwich /var/spool')).toBe('/var/spool/tape/strip.3\n');
    expect((await machine.run('grep dog welcome.txt')).status).toBe(1);
    expect(await err('grep "(" welcome.txt')).toMatch(/not a valid pattern/);
    expect(await out('echo "a.b axb" | grep -Fo a.b')).toBe('a.b\n');
  });

  it('sort and uniq handle columns, numbers and repetitions', async () => {
    expect(await out('echo -e "10\\n9\\n9" | sort -n | uniq -c')).toBe('      2 9\n      1 10\n');
    expect(await out('sort -t , -k 2 -nr Documents/groceries.csv | head -1')).toBe(
      'fish,6.50,macan\n',
    );
    expect(await out('echo -e "b\\nB\\na" | sort -fu')).toBe('a\nb\n');
  });

  it('wc, head and tail count correctly', async () => {
    expect(await out('echo -e "one two\\nthree" | wc')).toBe('2  3  14\n');
    expect(await out('echo -e "1\\n2\\n3" | tail -2 | head -1')).toBe('2\n');
  });

  it('head lets go of an endless source', async () => {
    machine.system.commands.add({
      name: 'forever',
      summary: 'never stop',
      since: '0.1.0',
      category: 'fun',
      examples: [],
      async run({ print, stdout }) {
        for (;;) {
          print('again');
          await stdout.drain();
        }
      },
    });
    expect(await out('forever | head -2')).toBe('again\nagain\n');
  });
});

describe('the machine', () => {
  it('date formats, cal draws a month', async () => {
    expect(await out('date "+%F %T %a %V %j"')).toBe('2026-01-09 12:00:00 Fri 02 009\n');
    expect(await out('cal 2 2027')).toBe(
      '   February 2027\nMo Tu We Th Fr Sa Su\n 1  2  3  4  5  6  7\n 8  9 10 11 12 13 14\n15 16 17 18 19 20 21\n22 23 24 25 26 27 28\n',
    );
  });

  it('history repeats, and refuses what is not there', async () => {
    const { history } = machine.system;
    for (const line of ['ls', 'echo hi', ' secret', 'echo hi']) history.add(line);
    expect(history.lines).toEqual(['ls', 'echo hi']);
    expect(history.expand('!! && !l')).toBe('echo hi && ls');
    expect(history.expand("echo 'wow!!' a!b")).toBe("echo 'wow!!' a!b");
    expect(() => history.expand('!nope')).toThrow(/no such line/);
    expect(history.suggest('ec')).toBe('echo hi');
  });

  it('settings and themes can be changed by name', async () => {
    expect(await out('settings scanlines off')).toBe('scanlines is off\n');
    expect(machine.system.settings.get().scanlines).toBe(false);
    expect(await err('settings scanlines maybe')).toMatch(/scanlines can be: on, off/);
    expect(await err('settings scnlines')).toMatch(/Did you mean scanlines/);
    expect(await out('theme moss')).toMatch(/^Moss/);
    expect(await err('theme moos')).toMatch(/Did you mean moss/);
  });

  it('sudo refuses eight times and then does it, once', async () => {
    for (let i = 0; i < 8; i++) {
      expect((await machine.run('sudo cat /etc/shadow')).status).toBe(1);
    }
    expect(await out('sudo cat /etc/shadow')).toMatch(/never set/);
    expect((await machine.run('sudo cat /etc/shadow')).status).toBe(1);
    expect(machine.system.achievements.has('root-access')).toBe(true);
    expect(machine.said).toContain('Permission denied. I am the administrator.');
  });

  it('parses its own changelog', () => {
    const [latest] = parseChangelog(
      '# C\n\n## [1.0.0] Name\n\n### Added\n\n- One\n  more\n\n[1.0.0]: https://x\n',
    );
    expect(latest?.title).toBe('1.0.0 Name');
    expect(latest?.body.join('\n')).toContain('- One\n  more');
  });
});

describe('Macan', () => {
  it('answers his name, and more so when repeated', async () => {
    const call = () => machine.run('cat', { tty: {} });
    await call();
    await call();
    expect(machine.said).toEqual(['Yes?', 'You called?']);
  });

  it('eats fish with dignity', async () => {
    expect(await out('feed fish')).toMatch(
      /^Macan has received a fish\.\nHappiness \+10\nFriendship \+5\nMacan: ".+"\n$/,
    );
    expect((await machine.run('feed stone')).status).toBe(1);
  });

  it('puts up with six pets', async () => {
    for (let i = 0; i < 6; i++) expect((await machine.run('pet')).status).toBe(0);
    expect(await out('pet')).toMatch(/had enough/);
    machine.advance(60);
    expect((await machine.run('pet')).status).toBe(0);
  });

  it('keeps his friendship while you are away', async () => {
    await machine.run('feed fish; nap');
    const { friendship } = machine.system.macan.memory;
    machine.advance(90 * 86_400);
    const later = machine.system.macan.memory;
    expect(later.friendship).toBe(friendship);
    expect(later.hunger).toBeLessThanOrEqual(65);
    expect(later.energy).toBe(100);
  });

  it('comments on commands that do not exist, a little sharper each time', async () => {
    await machine.run('nonsense');
    expect(machine.said).toHaveLength(1);
    machine.advance(10);
    await machine.run('nonsense');
    machine.advance(10);
    await machine.run('nonsense');
    expect(machine.said.at(-1)).toMatch(/manual|help/);
  });

  it('says nothing when he was asked to be silent', async () => {
    await machine.run('settings voice silent; nonsense; clear');
    expect(machine.said).toEqual([]);
  });
});

describe('the first life', () => {
  it('can be found from inside', async () => {
    expect(await out('ls -a ~/.macan')).toContain('do-not-read.txt');
    const night = await out('cat /var/spool/tape/strip.* | sort | grep N1');
    const edge = night
      .trimEnd()
      .split('\n')
      .map((line) => line.split(' ')[2]![0])
      .join('');
    expect((await machine.run('whisper anna')).status).toBe(1);
    expect(await out(`whisper ${edge}`)).toMatch(/The Warm Drive/);
    expect(await out('lives')).toMatch(/● Life 1 {2}The Warm Drive/);
    expect(machine.system.achievements.has('first-life')).toBe(true);
    expect(await out('help')).not.toContain('whisper');
  });
});
