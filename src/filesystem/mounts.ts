import type { System } from '../core/system.ts';
import { speakingClock } from '../story/clock.ts';
import type { FileSystem } from './vfs.ts';

const TREES = ['/bin', '/dev', '/proc', '/tmp'];

/** Builds the directories that only exist while the machine is running. */
export function mountSystem(system: System): void {
  const { fs } = system;
  fs.asRoot(() => {
    for (const path of TREES) {
      if (fs.exists(path)) fs.remove(path, { recursive: true });
      fs.mkdir(path, { volatile: true, mode: path === '/tmp' ? 0o777 : 0o755 });
    }
  });
  mountCommands(system);
  mountDevices(fs, system);
  mountProc(fs, system);
}

/** `/bin` lists the commands that really exist. Reading one shows what it is. */
function mountCommands(system: System): void {
  for (const command of system.commands.list({ hidden: true })) {
    if (command.hidden) continue;
    system.fs.mountDevice(
      `/bin/${command.name}`,
      {
        read: () =>
          `#!/bin/msh\n# ${command.name} - ${command.summary}\n# Built into Macanux since ${command.since}. The manual: man ${command.name}\n`,
      },
      { mode: 0o755 },
    );
  }
  system.fs.mountDevice(
    '/bin/msh',
    { read: () => '#!\n# The Macan shell. It lands on its feet.\n' },
    { mode: 0o755 },
  );
}

function mountDevices(fs: FileSystem, system: System): void {
  fs.mountDevice('/dev/null', { read: () => '', write: () => {} }, { mode: 0o666 });
  fs.mountDevice('/dev/random', {
    read: () =>
      `${Array.from({ length: 64 }, () => Math.floor(system.rng() * 16).toString(16)).join('')}\n`,
  });
  fs.mountDevice('/dev/clock', { read: () => speakingClock(system.now()) });
  fs.mountDevice('/dev/cat0', { read: () => `${system.macan.mood}\n` });
}

function mountProc(fs: FileSystem, system: System): void {
  const { host } = system;
  fs.mountDevice('/proc/uptime', { read: () => `${system.uptime.toFixed(2)}\n` });
  fs.mountDevice('/proc/version', {
    read: () => `Macanux version ${system.version} (macan@macanux) build ${__BUILD_ID__}\n`,
  });
  fs.mountDevice('/proc/cpuinfo', {
    read: () =>
      `processors\t: ${host.cores ?? 'unknown'}\nmodel name\t: ${host.browser} on ${host.platform}\nbogomips\t: 9\nflags\t\t: fur claws nap\n`,
  });
  fs.mountDevice('/proc/diskinfo', {
    read: () =>
      `used\t: ${fs.used}\ncapacity: ${fs.capacity}\nsaved\t: ${system.storage.problem ? 'no' : 'yes'}\n`,
  });
  fs.asRoot(() => fs.mkdir('/proc/1', { volatile: true }));
  fs.mountDevice('/proc/1/cmdline', { read: () => 'macan --lives=9 --do-not-disturb\n' });
  fs.mountDevice('/proc/1/status', {
    read: () =>
      `Name:\tmacan\nState:\t${system.macan.body.get().asleep ? 'S (sleeping)' : 'R (running the place)'}\nPid:\t1\nPPid:\t0\nUid:\t0\nStarted: 1987\n`,
  });
}
