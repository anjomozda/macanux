import type { System } from '../core/system.ts';
import { persistedStore } from '../storage/persisted.ts';
import { Macan } from './macan.ts';
import { reviveMemory } from './needs.ts';
import type { ReactionSet } from './types.ts';

export { Macan } from './macan.ts';

const sets = import.meta.glob<ReactionSet>(['./reactions/*.ts', '!./reactions/*.test.ts'], {
  eager: true,
  import: 'default',
});

export const loadMacan = async (system: System): Promise<Macan> =>
  new Macan(
    system,
    await persistedStore(system.storage, 'macan', (saved) => reviveMemory(saved, system.now())),
    Object.values(sets),
  );
