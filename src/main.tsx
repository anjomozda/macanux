// First, so that every component can overrule it.
import './ui/base.css';
import { createRoot } from 'react-dom/client';
import { browserHost } from './core/host.ts';
import { System } from './core/system.ts';
import { registerServiceWorker } from './pwa.ts';
import { openStorage, type Storage } from './storage/index.ts';
import { ReadOnlyStorage } from './storage/readonly.ts';
import { Sessions } from './terminal/sessions.ts';
import { App } from './ui/App.tsx';
import { Panic } from './ui/power/Panic.tsx';

/** Only one browser tab may write to the disk. The lock is free again when that tab closes. */
async function claimDisk(storage: Storage): Promise<Storage> {
  if (!storage.durable || !('locks' in navigator)) return storage;
  const claimed = await new Promise<boolean>((resolve) => {
    void navigator.locks.request('macanux-disk', { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      return lock ? new Promise(() => {}) : undefined;
    });
  });
  return claimed ? storage : new ReadOnlyStorage(storage);
}

async function start(root: ReturnType<typeof createRoot>): Promise<void> {
  const events: { update?: () => void } = {};
  const update = registerServiceWorker(() => events.update?.());
  const storage = await claimDisk(await openStorage());
  const system = await System.create({ storage, host: browserHost(update) });
  events.update = () => system.events.emit('update', {});

  const save = () => {
    if (document.visibilityState === 'hidden') void system.flush();
  };
  document.addEventListener('visibilitychange', save);
  window.addEventListener('pagehide', () => void system.flush());

  // Drawing in the wrong font first would measure the wrong width.
  await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1500))]);
  root.render(<App machine={{ system, sessions: new Sessions(system) }} />);
}

const root = createRoot(document.getElementById('root')!);
start(root).catch((error: unknown) => root.render(<Panic error={error} />));
