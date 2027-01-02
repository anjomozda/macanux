import { plural } from '../core/text.ts';

export interface FileType {
  /** For people. */
  name: string;
  /** For programs. */
  mime: string;
}

interface Signature extends FileType {
  /** How such a file begins. A question mark stands for any byte. */
  start: string;
  /** Reads something else that is worth knowing. */
  detail?: (view: DataView) => string;
}

const SIGNATURES: readonly Signature[] = [
  {
    start: '\x89PNG\r\n\x1a\n',
    mime: 'image/png',
    name: 'PNG picture',
    detail: (view) => `${view.getUint32(16)} x ${view.getUint32(20)}`,
  },
  {
    start: 'GIF8?a',
    mime: 'image/gif',
    name: 'GIF picture',
    detail: (view) => `${view.getUint16(6, true)} x ${view.getUint16(8, true)}`,
  },
  { start: '\xff\xd8\xff', mime: 'image/jpeg', name: 'JPEG picture' },
  { start: 'RIFF????WEBP', mime: 'image/webp', name: 'WebP picture' },
  { start: 'RIFF????WAVE', mime: 'audio/wav', name: 'WAV sound' },
  { start: '%PDF-', mime: 'application/pdf', name: 'PDF document' },
  { start: 'PK\x03\x04', mime: 'application/zip', name: 'ZIP archive' },
  { start: 'PK\x05\x06', mime: 'application/zip', name: 'ZIP archive, empty' },
  { start: '\x1f\x8b', mime: 'application/gzip', name: 'gzip archive' },
];

const beginsWith = (data: Uint8Array, start: string): boolean =>
  data.length >= start.length &&
  [...start].every((char, index) => char === '?' || data[index] === char.charCodeAt(0));

/** Every line of the first ones has the same number of commas, and at least one. */
function looksLikeCsv(text: string): boolean {
  const lines = text.split(/\r?\n/).slice(0, 20);
  if (lines.at(-1) === '' || lines.length === 20) lines.pop();
  if (lines.length < 2) return false;
  // A comma inside of quotes does not separate anything.
  const commas = lines.map((line) => line.replace(/"(?:[^"]|"")*"/g, '').split(',').length - 1);
  return commas[0]! > 0 && commas.every((count) => count === commas[0]);
}

function parseJson(text: string): unknown {
  if (!/^\s*[[{]/.test(text)) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function identifyText(text: string): FileType {
  const [, interpreter] = /^#!\s*(?:\S*\/env\s+)?(?:\S*\/)?([\w.-]+)/.exec(text) ?? [];
  if (interpreter) {
    const shell = /^(?:ba|da|k|z)?sh$/.test(interpreter);
    return {
      name: `script for ${interpreter}`,
      mime: shell ? 'text/x-shellscript' : `text/x-script.${interpreter}`,
    };
  }
  const json = parseJson(text);
  if (json !== undefined) {
    const isBackup = (json as { format?: unknown }).format === 'macanux-backup';
    return { name: isBackup ? 'backup of a Macanux disk' : 'JSON', mime: 'application/json' };
  }
  const lines = text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
  if (looksLikeCsv(text)) return { name: `table, CSV, ${plural(lines, 'line')}`, mime: 'text/csv' };
  const encoding = /^[\0-\x7f]*$/.test(text) ? 'text' : 'text, UTF-8';
  return { name: `${encoding}, ${plural(lines, 'line')}`, mime: 'text/plain' };
}

/**
 * Finds out what something is by looking at it. The name of a file says what somebody would like
 * it to be. `text` is the content as text, when it can be read that way.
 */
export function identify(data: Uint8Array, text: string | undefined): FileType {
  if (data.length === 0) return { name: 'empty', mime: 'inode/x-empty' };
  const known = SIGNATURES.find(({ start }) => beginsWith(data, start));
  if (known) {
    const { name, mime, detail } = known;
    if (!detail) return { name, mime };
    try {
      const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
      return { name: `${name}, ${detail(view)}`, mime };
    } catch {
      return { name: `${name}, cut off`, mime };
    }
  }
  if (text === undefined || text.includes('\0')) {
    return { name: 'data', mime: 'application/octet-stream' };
  }
  return identifyText(text);
}

/** What the ending of a name promises. */
const PROMISES: Record<string, string> = {
  png: 'image/png',
  gif: 'image/gif',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  wav: 'audio/wav',
  pdf: 'application/pdf',
  zip: 'application/zip',
  gz: 'application/gzip',
  json: 'application/json',
  sh: 'text/x-shellscript',
  txt: 'text/',
  md: 'text/',
  csv: 'text/',
  log: 'text/',
};

/**
 * Whether the content is something else than the name says. Names without a known ending
 * promise nothing, and neither does an empty file.
 */
export function belies(name: string, mime: string): boolean {
  const ending = /\.([^./]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';
  const promised = Object.hasOwn(PROMISES, ending) ? PROMISES[ending]! : undefined;
  if (promised === undefined || mime === 'inode/x-empty') return false;
  // Text is text, whether it looks like a table or like data for programs.
  if (promised === 'text/') return !mime.startsWith('text/') && mime !== 'application/json';
  // A script does not need a first line that says so, and the shell of this machine is one too.
  if (ending === 'sh') return ![promised, 'text/x-script.msh', 'text/plain'].includes(mime);
  return mime !== promised;
}
