import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionStore, SESSION_KEY } from '../src/session/SessionStore.js';

const memoryStorage = () => {
  const values = new Map();
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
};
const inputs = (power = 50) => ({ power, aimDeg: 0, shape: 0, club: 'driver' });

test('an empty session has honest empty carry statistics', () => {
  const s = createSessionStore({ storage: memoryStorage() }).getSnapshot();
  assert.equal(s.total, 0);
  assert.equal(s.best, null);
  assert.equal(s.average, null);
  assert.deepEqual(s.shots, []);
});

test('reload restores exact landing summaries and all-session statistics', () => {
  const storage = memoryStorage();
  const store = createSessionStore({ storage });
  store.record(inputs(40));
  store.record({ ...inputs(90), aimDeg: -5, shape: -0.3 });
  assert.deepEqual(createSessionStore({ storage }).getSnapshot(), store.getSnapshot());
  assert.equal(store.getSnapshot().average, (108 + 243) / 2);
  assert.equal(store.getSnapshot().best, 243);
});

test('retains exactly the latest 20 inputs but counts the whole session', () => {
  const storage = memoryStorage();
  const store = createSessionStore({ storage });
  for (let i = 0; i < 25; i++) store.record(inputs(i === 0 ? 100 : 50));
  const s = store.getSnapshot();
  assert.equal(s.total, 25);
  assert.equal(s.shots.length, 20);
  assert.equal(s.shots[0].number, 6);
  assert.equal(s.shots.at(-1).number, 25);
  assert.equal(s.best, 270);
  assert.equal(s.average, (270 + 24 * 135) / 25);
  const raw = JSON.parse(storage.getItem(SESSION_KEY));
  assert.equal(raw.shots.length, 20);
  assert.ok(!storage.getItem(SESSION_KEY).includes('"frames"'));
  assert.deepEqual(createSessionStore({ storage }).getSnapshot(), s);
});

test('reset persists an empty session and removes replayable shot inputs', () => {
  const storage = memoryStorage();
  const store = createSessionStore({ storage });
  store.record(inputs());
  store.reset();
  const reload = createSessionStore({ storage }).getSnapshot();
  assert.equal(reload.total, 0);
  assert.equal(reload.points, 0);
  assert.deepEqual(reload.shots, []);
});

test('blocked writes preserve in-tab play and explicitly warn of data loss', () => {
  const storage = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } };
  const store = createSessionStore({ storage });
  const s = store.record(inputs());
  assert.equal(s.total, 1);
  assert.match(s.storageMessage, /Could not save/);
  assert.match(store.reset().storageMessage, /Previously saved shots may return/);
});

test('absent storage gracefully keeps an in-memory session', () => {
  const store = createSessionStore({ storage: null });
  assert.match(store.getSnapshot().storageMessage, /unavailable/);
  assert.equal(store.record(inputs()).total, 1);
});

test('corrupt and unsupported saved data are not silently overwritten', () => {
  for (const raw of ['{bad json', JSON.stringify({ version: 999 }), 'null']) {
    const storage = memoryStorage();
    storage.setItem(SESSION_KEY, raw);
    const store = createSessionStore({ storage });
    assert.match(store.getSnapshot().storageMessage, /left untouched/);
    store.record(inputs());
    assert.equal(storage.getItem(SESSION_KEY), raw);
    store.reset();
    assert.equal(JSON.parse(storage.getItem(SESSION_KEY)).total, 0);
  }
});

test('snapshot callers cannot mutate the persisted input records', () => {
  const store = createSessionStore({ storage: memoryStorage() });
  const s = store.record(inputs());
  s.shots[0].inputs.power = 100;
  assert.equal(store.getSnapshot().shots[0].inputs.power, 50);
});

test('invalid saved shot inputs are rejected with a recovery warning', () => {
  const storage = memoryStorage();
  createSessionStore({ storage }).record(inputs());
  const data = JSON.parse(storage.getItem(SESSION_KEY));
  data.shots[0].inputs.power = 900;
  storage.setItem(SESSION_KEY, JSON.stringify(data));
  assert.match(createSessionStore({ storage }).getSnapshot().storageMessage, /could not be read/);
});
