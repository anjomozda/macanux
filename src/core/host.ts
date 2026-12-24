/** What the browser tells us about the real computer below this one. */
export interface Host {
  browser: string;
  platform: string;
  language: string;
  timezone: string;
  cores: number | undefined;
  /** In GB, rounded by the browser for privacy. */
  memory: number | undefined;
  resolution(): string;
  online(): boolean;
  storage(): Promise<{ used: number; quota: number } | undefined>;
  /** Hands a file to the person, as a download. */
  save(name: string, data: Uint8Array): void;
  /** Lets the person choose files of their own. Nothing is read without that choice. */
  pick(options: { accept?: string; many?: boolean }, signal: AbortSignal): Promise<PickedFile[]>;
  /** Returns whether the page fills the screen afterwards. */
  toggleFullscreen(): Promise<boolean>;
  /** Loads the page again. */
  reload(): void;
  /** Installs a new version that has been downloaded. False when there is none. */
  update(): boolean;
}

export interface PickedFile {
  name: string;
  data: Uint8Array;
}

/** Used in tests and scripts, where there is no browser. */
export const TEST_HOST: Host = {
  browser: 'Test Runner',
  platform: 'Nowhere',
  language: 'en-US',
  timezone: 'UTC',
  cores: 9,
  memory: 9,
  resolution: () => '80x24',
  online: () => true,
  storage: async () => ({ used: 9_000, quota: 9_000_000 }),
  save: () => {},
  pick: async () => [],
  toggleFullscreen: async () => true,
  reload: () => {},
  update: () => false,
};

const BROWSERS: readonly [pattern: RegExp, name: string][] = [
  [/Edg\/(\d+)/, 'Edge'],
  [/OPR\/(\d+)/, 'Opera'],
  [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
  [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'],
  [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'],
  [/Version\/(\d+).*Safari/, 'Safari'],
];

export function browserName(userAgent: string): string {
  for (const [pattern, name] of BROWSERS) {
    const version = pattern.exec(userAgent)?.[1];
    if (version) return `${name} ${version}`;
  }
  return 'an unknown browser';
}

export function platformName(userAgent: string): string {
  if (/Android/.test(userAgent)) return 'Android';
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'iOS';
  if (/Windows/.test(userAgent)) return 'Windows';
  if (/Mac OS X/.test(userAgent)) return 'macOS';
  if (/CrOS/.test(userAgent)) return 'ChromeOS';
  if (/Linux/.test(userAgent)) return 'Linux';
  return 'something unusual';
}

export function browserHost(update: () => boolean = () => false): Host {
  const { userAgent, language, hardwareConcurrency } = navigator;
  return {
    browser: browserName(userAgent),
    platform: platformName(userAgent),
    language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    cores: hardwareConcurrency || undefined,
    memory: (navigator as { deviceMemory?: number }).deviceMemory,
    resolution: () =>
      `${window.innerWidth}x${window.innerHeight} @${Math.round(window.devicePixelRatio * 100) / 100}x`,
    online: () => navigator.onLine,
    async storage() {
      const estimate = await navigator.storage?.estimate?.();
      if (estimate?.quota === undefined || estimate.usage === undefined) return undefined;
      return { used: estimate.usage, quota: estimate.quota };
    },
    save(name, data) {
      const url = URL.createObjectURL(new Blob([data as BlobPart]));
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    },
    pick: pickFiles,
    async toggleFullscreen() {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return false;
      }
      await document.documentElement.requestFullscreen();
      return true;
    },
    reload: () => location.reload(),
    update,
  };
}

function pickFiles(
  options: { accept?: string; many?: boolean },
  signal: AbortSignal,
): Promise<PickedFile[]> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = options.many ?? false;
    if (options.accept) input.accept = options.accept;
    input.addEventListener('cancel', () => resolve([]));
    input.addEventListener('change', () => {
      const files = [...(input.files ?? [])].map(async (file) => ({
        name: file.name,
        data: new Uint8Array(await file.arrayBuffer()),
      }));
      Promise.all(files).then(resolve, reject);
    });
    signal.addEventListener('abort', () => resolve([]), { once: true });
    input.click();
  });
}
