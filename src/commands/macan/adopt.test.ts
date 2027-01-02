import { beforeEach, describe, expect, it } from 'vitest';
import { stripAnsi } from '../../terminal/ansi.ts';
import { createMachine, type Machine } from '../../testing/machine.ts';

const FILE = '~/Documents/adoption.txt';
let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const know = () => machine.system.macan.change({ friendship: 40 });

describe('adopt', () => {
  it('asks for patience when he does not know you yet', async () => {
    machine.system.macan.change({ friendship: 39 });
    const result = await machine.run('adopt');
    expect(result.status).toBe(1);
    expect(result.out).toContain('Patience.');
    expect((await machine.run(`cat ${FILE}`)).status).toBe(1);
    expect(machine.system.macan.memory.adoptedAt).toBe(0);
  });

  it('writes a certificate with the date and a paw', async () => {
    know();
    const { out, status } = await machine.run('adopt');
    expect(status).toBe(0);
    const { out: paper } = await machine.run(`cat ${FILE}`);
    expect(out).toContain(paper.trimEnd());
    expect(paper).toContain('CERTIFICATE OF ADOPTION');
    expect(paper).toContain('has adopted');
    expect(paper).toContain('Date: 9 January 2026');
    expect(paper).toContain('(_)  __  (_)');
  });

  it('says the second time when it was', async () => {
    know();
    await machine.run('adopt');
    machine.advance(10 * 86_400);
    const again = await machine.run('adopt');
    expect(again.status).toBe(0);
    expect(again.out.replaceAll('\n', ' ')).toContain('already, on 9 January 2026.');
    expect(again.out).not.toContain('CERTIFICATE');
  });

  it('makes a copy with the old date when the paper is gone', async () => {
    know();
    await machine.run('adopt');
    await machine.run('rm -r ~/Documents');
    machine.advance(86_400);
    expect((await machine.run('adopt')).out).toContain('A copy is in');
    expect((await machine.run(`cat ${FILE}`)).out).toContain('Date: 9 January 2026');
  });

  it('fits on a phone', async () => {
    for (const ready of [false, true, true]) {
      if (ready) know();
      const { out } = await machine.run('adopt', { tty: { columns: 38 } });
      for (const line of stripAnsi(out).split('\n')) expect(line.length).toBeLessThanOrEqual(38);
    }
  });
});
