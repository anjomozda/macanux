import { describe, expect, it } from 'vitest';
import { createMachine } from '../../testing/machine.ts';

async function said(...lines: string[]): Promise<string[]> {
  const machine = await createMachine();
  await machine.run('mkdir -p ~/.macan && touch a b c ~/.macan/toy');
  for (const line of lines) await machine.run(line);
  return machine.said;
}

describe('deleting', () => {
  it('is calm about one file', async () => {
    expect(await said('rm a')).toEqual([expect.stringMatching(/One less|not using/)]);
  });

  it('is curious about many', async () => {
    expect(await said('rm a b c')).toEqual([expect.stringMatching(/lot of things|cleaning/)]);
    expect(await said('rm ?')).toEqual([expect.stringMatching(/lot of things|cleaning/)]);
  });

  it.each(['rm ~/.macan/toy', 'cd ~/.macan && rm toy', 'rm -r ~/.macan'])(
    'takes it personally: %s',
    async (line) => {
      expect(await said(line)).toEqual([expect.stringMatching(/my directory|of mine/)]);
    },
  );

  it('comments once on a whole line', async () => {
    expect(await said('rm a; rm b; rm c; trash empty')).toHaveLength(1);
  });

  it('notices that the trash was emptied', async () => {
    expect(await said('trash empty')).toEqual([expect.stringMatching(/trash is empty|way back/)]);
  });

  it('says nothing when nothing was deleted', async () => {
    expect(await said('rm missing', 'rm --help', 'trash', 'trash empty --help')).toEqual([]);
  });
});
