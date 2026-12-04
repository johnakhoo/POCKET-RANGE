import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const PUBLIC_ASSETS = ['favicon.svg', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

/** Dependency-free worker source; the build supplies every code-split asset. */
export function serviceWorkerSource({ base = '/', version, files }) {
  const prefix = `pocket-range:${encodeURIComponent(base)}:`;
  const precache = [...new Set([`${base}index.html`, ...files.map((file) => `${base}${file}`)])];
  return `/* Generated from this build. Never cache APIs or browser storage. */
const PREFIX = ${JSON.stringify(prefix)};
const CACHE = PREFIX + ${JSON.stringify(version)};
const SHELL = ${JSON.stringify(`${base}index.html`)};
const PRECACHE = ${JSON.stringify(precache)};
const ROUTES = new Set(${JSON.stringify([base, base.replace(/\/$/, ''), `${base}index.html`, `${base}kit`, `${base}kit/`])});
const ASSETS = new Set(PRECACHE);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)));
  // Wait for existing tabs to close rather than replacing code mid-session.
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const navigation = request.mode === 'navigate' && ROUTES.has(url.pathname);
  if (!navigation && !ASSETS.has(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // A coherent shell and its hashed chunks stay together until activation.
    const saved = await cache.match(navigation ? SHELL : url.pathname);
    return saved || fetch(request);
  })());
});
`;
}

export function pocketRangePwa() {
  let config;
  return {
    name: 'pocket-range-static-offline',
    apply: 'build',
    enforce: 'post',
    configResolved(value) { config = value; },
    generateBundle(_options, bundle) {
      const files = [...Object.keys(bundle), ...PUBLIC_ASSETS];
      const hash = createHash('sha256');
      for (const name of Object.keys(bundle).sort()) {
        const output = bundle[name];
        hash.update(name).update(output.type === 'chunk' ? output.code : output.source);
      }
      for (const name of PUBLIC_ASSETS) {
        hash.update(name).update(readFileSync(path.join(config.publicDir, name)));
      }
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorkerSource({
        base: config.base, version: hash.digest('hex').slice(0, 16), files,
      }) });
    },
  };
}
