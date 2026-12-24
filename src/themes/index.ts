import type { Theme } from './types.ts';

export type { Theme } from './types.ts';

const files = import.meta.glob<Theme>(['./*.ts', '!./index.ts', '!./types.ts', '!./*.test.ts'], {
  eager: true,
  import: 'default',
});

export const DEFAULT_THEME = 'phosphor';

/** All themes, the default one first. */
export const themes: readonly Theme[] = Object.values(files).sort(
  (a, b) =>
    Number(b.id === DEFAULT_THEME) - Number(a.id === DEFAULT_THEME) || a.id.localeCompare(b.id),
);

export const themeById = (id: string): Theme =>
  themes.find((theme) => theme.id === id) ?? themes[0]!;
