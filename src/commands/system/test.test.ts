import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
  await machine.run('mkdir d; touch empty; echo text > full; echo hi > run; chmod 755 run');
  await machine.run('echo no > locked; chmod 000 locked');
});

const QUESTIONS: [question: string, yes: boolean][] = [
  ['-e full', true],
  ['-e d', true],
  ['-e nothing', false],
  ['-e ""', false],
  ['-e full/inside', false],
  ['-e /root/inventory.txt', false],
  ['-f full', true],
  ['-f d', false],
  ['-f /dev/null', false],
  ['-d d', true],
  ['-d full', false],
  ['-s full', true],
  ['-s empty', false],
  ['-r full', true],
  ['-r locked', false],
  ['-w full', true],
  ['-w /etc/motd', false],
  ['-x run', true],
  ['-x full', false],
  ['-x d', true],
  ['a = a', true],
  ['a = b', false],
  ['a != b', true],
  ['-z ""', true],
  ['-z a', false],
  ['-n a', true],
  ['-n ""', false],
  ['word', true],
  ['""', false],
  ['-f', true],
  ['!', true],
  ['! = !', true],
  ['-n = -n', true],
  ['7 -eq 007', true],
  ['1 -ne 2', true],
  ['-3 -lt 2', true],
  ['10 -lt 9', false],
  ['2 -le 2', true],
  ['10 -gt 9', true],
  ['2 -ge 3', false],
  ['99999999999999999999 -gt 99999999999999999998', true],
  ['! -e nothing', true],
  ['! a = a', false],
  ['! ! a', true],
  ['a -a b', true],
  ['a -a ""', false],
  ['"" -o b', true],
  ['"" -o ""', false],
  ['a -o "" -a ""', true],
  ['! "" -a a', true],
];

describe('test', () => {
  it.each(QUESTIONS)('%s', async (question, yes) => {
    expect(await machine.run(`test ${question}`)).toEqual({
      out: '',
      err: '',
      status: yes ? 0 : 1,
    });
    expect((await machine.run(`[ ${question} ]`)).status).toBe(yes ? 0 : 1);
  });

  it('says no to nothing at all', async () => {
    expect((await machine.run('test')).status).toBe(1);
    expect((await machine.run('[ ]')).status).toBe(1);
  });

  it('insists on the closing bracket', async () => {
    const { err, status } = await machine.run('[ -f full');
    expect(status).toBe(2);
    expect(err).toContain('[: missing "]"');
  });

  it.each([
    ['a b', 'did not expect "b"'],
    ['a = b c', 'did not expect "c"'],
    ['one -eq 1', '-eq needs whole numbers'],
    ['1.5 -lt 2', '-lt needs whole numbers'],
    ['a -a', 'something is missing after "-a"'],
    ['"" -a x -eq 1', '-eq needs whole numbers'],
  ])('ends with status 2 for %s', async (question, reason) => {
    const { out, err, status } = await machine.run(`test ${question}`);
    expect({ out, status }).toEqual({ out: '', status: 2 });
    expect(err).toContain(reason);
  });

  it('decides what comes next in a script', async () => {
    await machine.run(`echo '[ -f "$1" ] && echo there || echo gone' > s.sh; chmod 755 s.sh`);
    expect((await machine.run('./s.sh full; ./s.sh nothing')).out).toBe('there\ngone\n');
  });
});
