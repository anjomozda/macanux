import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

/** Files that nobody needs without a network. */
const ONLINE_ONLY = ['404.html', 'robots.txt', 'social.png'];

/** Writes `sw.js` with a list of every file of this build. */
export function serviceWorker(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'macanux:service-worker',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const hash = createHash('sha256');
        const files = new Map<string, string | Uint8Array>();
        for (const [name, file] of Object.entries(bundle)) {
          files.set(name, file.type === 'chunk' ? file.code : file.source);
        }
        for (const name of readdirSync(config.publicDir)) {
          if (ONLINE_ONLY.includes(name)) continue;
          files.set(name, readFileSync(path.join(config.publicDir, name)));
        }
        const names = [...files.keys()].sort();
        for (const name of names) hash.update(name).update(files.get(name)!);
        // The page is asked for by its directory, never by its name.
        const urls = names.map((name) => (name === 'index.html' ? './' : `./${name}`));
        const source = readFileSync(new URL('./worker.js', import.meta.url), 'utf8')
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('__FILES__', JSON.stringify(urls, null, 2));
        this.emitFile({ type: 'asset', fileName: 'sw.js', source });
      },
    },
  };
}

const POLICY = {
  'default-src': "'none'",
  'script-src': "'self'",
  'style-src': "'self'",
  'font-src': "'self'",
  'img-src': "'self' blob: data:",
  'connect-src': "'self'",
  'manifest-src': "'self'",
  'worker-src': "'self'",
  'base-uri': "'none'",
  'form-action': "'none'",
};

/**
 * Forbids everything the page does not need: code from other places, inline scripts, `eval`
 * and connections to other servers. Development is left out, because hot reloading needs them.
 */
export const contentSecurityPolicy = (): Plugin => ({
  name: 'macanux:csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: Object.entries(POLICY)
          .map(([name, value]) => `${name} ${value}`)
          .join('; '),
      },
      injectTo: 'head-prepend',
    },
  ],
});
