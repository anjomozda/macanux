import type { System } from '../core/system.ts';
import { toBlocks } from '../mascot/blocks.ts';
import { WORDMARK, WORDMARK_WIDTH } from '../mascot/logo.ts';
import { ansi } from '../terminal/ansi.ts';

export const SLOGAN = 'Nine lives. Infinite commands.';

const MOTD = '/etc/motd';

/** The first lines in a fresh terminal. */
export function greeting(system: System, columns: number): string {
  const { fs, storage, version } = system;
  const name =
    columns >= WORDMARK_WIDTH
      ? toBlocks(WORDMARK, ansi, { o: 'green', G: 'bright' })
      : [ansi.bright('MACANUX')];
  const motd = fs.isFile(MOTD) ? fs.readText(MOTD).trimEnd() : '';
  return [
    ...name,
    '',
    // Phones have no room for both on one line.
    ...(columns < 45 ? [SLOGAN] : [`${ansi.muted(`v${version}`)}  ${SLOGAN}`]),
    '',
    // The word is a link, so that it can also be tapped.
    motd.replace("'help'", ansi.command('help', ansi.bright("'help'"))),
    ...(storage.problem ? [ansi.warning(storage.problem)] : []),
    '',
    '',
  ].join('\n');
}
