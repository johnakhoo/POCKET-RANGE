import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { serviceWorkerSource } from '../build/pwa.js';
import { registerOffline } from '../src/pwa/register.js';

function worker({ base = '/', failInstall = false } = {}) {
  const listeners = {}, stores = new Map(), deleted = [];
  let fetches = 0, claims = 0;
  const caches = {
    async keys() { return [...stores.keys()]; },
    async delete(name) { deleted.push(name); return stores.delete(name); },
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async addAll(paths) {
          if (failInstall) throw new Error('Quota or network failure');
          paths.forEach((key) => store.set(key, `saved:${key}`));
        },
        async match(key) { return store.has(key) ? new Response(store.get(key)) : undefined; },
      };
    },
  };
  const self = { location: { origin: 'https://range.test' }, clients: { async claim() { claims++; } },
    addEventListener(name, fn) { listeners[name] = fn; } };
  const files = ['assets/main-hash.js', 'assets/KitPage-hash.js', 'assets/KitPage-hash.css', 'manifest.webmanifest', 'icons/icon-192.png'];
  const source = serviceWorkerSource({ base, version: 'current', files });
  vm.runInNewContext(source, { self, caches, URL, fetch() { fetches++; throw new Error('offline'); } });
  return {
    source, stores, deleted, get fetches() { return fetches; }, get claims() { return claims; },
    run(name) { let promise; listeners[name]({ waitUntil(p) { promise = p; } }); return promise; },
    fetch(path, mode = 'navigate', method = 'GET') {
      let response;
      listeners.fetch({ request: { url: `https://range.test${path}`, method, mode },
        respondWith(p) { response = p; } });
      return response;
    },
  };
}

test('offline shell, direct /kit navigation and code-split assets are cached together', async () => {
  const sw = worker();
  await sw.run('install');
  for (const route of ['/', '/kit', '/kit/', '/kit?check=offline', '/index.html']) {
    assert.equal(await (await sw.fetch(route)).text(), 'saved:/index.html');
  }
  assert.equal(await (await sw.fetch('/assets/KitPage-hash.js', 'cors')).text(), 'saved:/assets/KitPage-hash.js');
  assert.equal(await (await sw.fetch('/assets/KitPage-hash.css', 'cors')).text(), 'saved:/assets/KitPage-hash.css');
  assert.equal(sw.fetches, 0);
});

test('worker activation removes only old caches belonging to this app and base path', async () => {
  const sw = worker({ base: '/practice/' });
  const prefix = 'pocket-range:%2Fpractice%2F:';
  sw.stores.set(`${prefix}old`, new Map());
  sw.stores.set('pocket-range:%2F:another-app', new Map());
  sw.stores.set('unrelated-cache', new Map());
  await sw.run('install'); await sw.run('activate');
  assert.deepEqual(sw.deleted, [`${prefix}old`]);
  assert.equal(sw.claims, 1);
  assert.equal(await (await sw.fetch('/practice/kit')).text(), 'saved:/practice/index.html');
  assert.equal(sw.fetch('/kit'), undefined);
  assert.ok(!sw.source.includes('skipWaiting('));
});

test('worker never intercepts APIs, unrelated routes, unlisted assets, or writes', async () => {
  const sw = worker();
  await sw.run('install');
  for (const path of ['/api/shots', '/__mockup', '/other-app/', '/assets/not-listed.js']) assert.equal(sw.fetch(path), undefined);
  assert.equal(sw.fetch('/', 'navigate', 'POST'), undefined);
  assert.ok(!sw.source.includes('localStorage'));
});

test('failed precaching rejects installation instead of activating an incomplete offline app', async () => {
  const sw = worker({ failInstall: true });
  await assert.rejects(sw.run('install'), /Quota or network/);
  assert.equal(sw.claims, 0);
});

test('registration is scoped and unsupported or denied workers fail quietly', async () => {
  const calls = [];
  assert.equal(await registerOffline({ base: '/range/', nav: { serviceWorker: { async register(...args) { calls.push(args); } } }, secure: true }), true);
  assert.deepEqual(calls, [['/range/sw.js', { scope: '/range/', updateViaCache: 'none' }]]);
  assert.equal(await registerOffline({ nav: {}, secure: true }), false);
  assert.equal(await registerOffline({ nav: { serviceWorker: { register() { throw new Error('denied'); } } }, secure: true }), false);
  assert.equal(await registerOffline({ nav: { serviceWorker: { register() { throw new Error('must not run'); } } }, secure: false }), false);
});

test('manifest is relative-path safe and each install icon is a correctly sized local PNG', () => {
  const publicURL = new URL('../public/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', publicURL)));
  assert.equal(manifest.start_url, './'); assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    assert.ok(icon.purpose.includes('maskable'));
    const bytes = readFileSync(new URL(icon.src, publicURL));
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, icon.sizes);
  }
});
