import { describe, expect, it } from 'vitest';
import { isNewer, notesFor, releaseChangelog } from './release.ts';

const CHANGELOG = `# Changelog

## [Unreleased]

### Added

- Rain.

## [0.1.0] First Life, 2026-12-24

### Added

- A cat.

[0.1.0]: https://github.com/anjomozda/macanux/releases/tag/v0.1.0
`;

describe('release', () => {
  const released = releaseChangelog(CHANGELOG, {
    version: '0.2.0',
    name: 'Second Life',
    date: '2027-01-31',
  });

  it('names the unreleased changes and links to them', () => {
    expect(released).toContain('## [0.2.0] Second Life, 2027-01-31\n\n### Added\n\n- Rain.');
    expect(released).not.toContain('Unreleased');
    expect(released).toMatch(/\n\[0\.2\.0\]: .+\/v0\.2\.0\n\[0\.1\.0\]: /);
  });

  it('refuses a release without news', () => {
    expect(() =>
      releaseChangelog(released, { version: '0.3.0', name: 'Third Life', date: '2027-02-28' }),
    ).toThrow('nothing to release');
  });

  it('finds the notes of one version', () => {
    expect(notesFor(released, '0.2.0')).toBe('### Added\n\n- Rain.');
    expect(notesFor(released, '0.1.0')).toBe('### Added\n\n- A cat.');
  });

  it('only goes forward', () => {
    expect(isNewer('0.2.0', '0.1.0')).toBe(true);
    expect(isNewer('0.10.0', '0.9.3')).toBe(true);
    expect(isNewer('0.1.0', '0.1.0')).toBe(false);
    expect(isNewer('0.1.9', '0.2.0')).toBe(false);
  });
});
