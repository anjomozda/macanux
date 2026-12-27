import { beforeEach, describe, expect, it } from 'vitest';
import { createMachine, type Machine } from '../../testing/machine.ts';

let machine: Machine;
beforeEach(async () => {
  machine = await createMachine();
});

const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));
/** Always with the wrong ending, because the name must not matter. */
async function fileOf(content: string | Uint8Array): Promise<string[]> {
  machine.system.fs.writeFile('/home/anjo/thing.mp3', content);
  const { out } = await machine.run('file -b thing.mp3; file -bi thing.mp3');
  return out.trimEnd().split('\n');
}

describe('file', () => {
  it.each([
    [
      'PNG picture, 640 x 480',
      'image/png',
      '\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\x02\x80\0\0\x01\xe0',
    ],
    ['PNG picture, cut off', 'image/png', '\x89PNG\r\n\x1a\n\0'],
    ['GIF picture, 320 x 200', 'image/gif', 'GIF89a\x40\x01\xc8\0'],
    ['JPEG picture', 'image/jpeg', '\xff\xd8\xff\xe0\0'],
    ['WebP picture', 'image/webp', 'RIFF\x24\0\0\0WEBPVP8 '],
    ['WAV sound', 'audio/wav', 'RIFF\x24\0\0\0WAVEfmt '],
    ['PDF document', 'application/pdf', '%PDF-1.7\n'],
    ['ZIP archive', 'application/zip', 'PK\x03\x04\x14'],
    ['ZIP archive, empty', 'application/zip', 'PK\x05\x06\0'],
    ['gzip archive', 'application/gzip', '\x1f\x8b\x08\0'],
    ['data', 'application/octet-stream', '\x01\0\x02'],
    ['data', 'application/octet-stream', '\xc3('],
  ])('recognises %s', async (name, mime, content) => {
    expect(await fileOf(bytes(content))).toEqual([name, mime]);
  });

  it.each([
    ['script for sh', 'text/x-shellscript', '#!/bin/sh\necho hi\n'],
    ['script for node', 'text/x-script.node', '#!/usr/bin/env node\n'],
    ['JSON', 'application/json', ' {"a": [1, 2]}\n'],
    ['text, 1 line', 'text/plain', '{"a": [1, 2}\n'],
    ['table, CSV, 3 lines', 'text/csv', 'a,b\n1,"x, y"\n2,z\n'],
    ['text, 2 lines', 'text/plain', 'Hello, cat.\nHow are you?\n'],
    ['text, 1 line', 'text/plain', 'no newline'],
    ['text, UTF-8, 1 line', 'text/plain', 'mačka\n'],
    ['empty', 'inode/x-empty', ''],
  ])('recognises %s in text', async (name, mime, content) => {
    expect(await fileOf(content)).toEqual([name, mime]);
  });

  it('knows its own backups, directories and devices', async () => {
    const { out } = await machine.run('backup b > /dev/null; file b Documents /dev/null');
    expect(out).toBe(
      'b:          backup of a Macanux disk\nDocuments:  directory\n/dev/null:  device\n',
    );
  });

  it('reports what it cannot read, and goes on', async () => {
    const { out, err, status } = await machine.run('file nothing /etc/shadow welcome.txt');
    expect(out).toMatch(/^welcome\.txt: +text/);
    expect(err).toMatch(/nothing: No such file.*\n.*shadow: Permission denied/);
    expect(status).toBe(1);
  });

  it('is what cat recommends', async () => {
    machine.system.fs.writeFile('/home/anjo/picture', bytes('\x89PNG\0'));
    const { err } = await machine.run('cat picture', { tty: {} });
    expect(err).toBe("cat: picture: this is not text. Try 'file' or 'download'\n");
  });
});
