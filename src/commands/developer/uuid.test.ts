import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';
import { describeUuid, uuid4 } from './uuid.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});
const lines = async (line: string) => (await machine.run(line)).out.trimEnd().split('\n');

describe('uuid', () => {
  it('has the right form, and is different every time', async () => {
    const all = await lines('uuid 500');
    expect(new Set(all).size).toBe(500);
    for (const uuid of all) {
      expect(uuid).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
    }
  });

  it('can be sorted by time', async () => {
    const early = await lines('uuid 1000 --v7');
    machine.advance(1);
    const late = await lines('uuid 1000 --v7');
    const all = [...early, ...late];
    expect([...all].sort()).toEqual(all);
    expect(new Set(all).size).toBe(2000);
    const time = Number.parseInt(early[0]!.replaceAll('-', '').slice(0, 12), 16);
    expect(time).toBe(machine.system.now() - 1000);
  });

  it('recognises what it sees', async () => {
    expect(describeUuid(uuid4())).toBe('version 4, random');
    expect(describeUuid('C232AB00-9414-11EC-B3C8-9F6BDECED846')).toMatch(/^version 1/);
    expect(describeUuid('017F22E2-79B0-7CC3-98C4-DC0C0C07398F')).toBe(
      'version 7, from 2022-02-22 19:22:22 UTC',
    );
    expect(describeUuid('ffffffff-ffff-ffff-ffff-ffffffffffff')).toMatch(/last one/);
    for (const wrong of ['', 'tuna', `${uuid4()}0`, uuid4().replace('-', '')]) {
      expect(describeUuid(wrong)).toBeUndefined();
    }
    const { err, status } = await machine.run('uuid --check tuna');
    expect(err).toBe('uuid: "tuna" is not a UUID\n');
    expect(status).toBe(1);
  });

  it.each(['0', '1001', 'three'])('does not make %s of them', async (count) => {
    expect((await machine.run(`uuid ${count}`)).status).toBe(2);
  });
});
