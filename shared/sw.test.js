/* The service worker's two promises: everything the app loads is precached (so
   it works offline on first run), and it deletes only its own old caches. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, posix } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');

function loadWorker(cacheNames = []) {
  const handlers = {}, deleted = [];
  const sandbox = {
    self: { addEventListener: (n, f) => { handlers[n] = f; }, clients: { claim() {} } },
    caches: { keys: async () => cacheNames, delete: async n => deleted.push(n) },
  };
  vm.runInNewContext(read('sw.js') + '\nglobalThis.out = { CACHE_VERSION, PRECACHE };', sandbox);
  return { handlers, deleted, ...sandbox.out };
}

const { PRECACHE, CACHE_VERSION } = loadWorker();
const listed = new Set(PRECACHE.map(u => u.replace(/^\.\//, '')));

/** Every local file a page or module refers to, followed recursively. */
function reachable(entry, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  if (!/\.(html|js|css|webmanifest)$/.test(entry)) return seen;
  const src = read(entry);
  const patterns = [
    /(?:src|href)="([^"#?]+)"/g,
    /^\s*(?:import|export)\s[^'"\n]*?from\s+['"]([^'"]+)['"]/gm,
    /^\s*import\s+['"]([^'"]+)['"]/gm,
    /url\(['"]?([^'")]+\.woff2)['"]?\)/g,
    /"src":\s*"([^"]+)"/g,
  ];
  for (const re of patterns) {
    for (const [, ref] of src.matchAll(re)) {
      if (/^(https?:|data:|mailto:)/.test(ref) || ref.includes('${')) continue;
      const path = posix.normalize(posix.join(posix.dirname(entry), ref));
      if (path === '.' || path.endsWith('/') || path.startsWith('..')) continue;
      if (existsSync(join(root, path))) reachable(path, seen);
      else assert.fail(`${entry} refers to ${ref}, which does not exist`);
    }
  }
  return seen;
}

test('everything the app can load is precached', () => {
  const seen = new Set();
  for (const page of ['index.html', 'classics.html']) reachable(page, seen);
  assert.ok([...seen].filter(f => f.endsWith('engine.js')).length === 6, 'the walk reached every game');
  const missing = [...seen].filter(f => !listed.has(f));
  assert.deepEqual(missing, []);
});

test('everything precached exists, since one 404 fails the whole install', () => {
  for (const f of listed) if (f) assert.ok(existsSync(join(root, f)), f);
});

test('activating deletes only this app\'s old caches', async () => {
  const w = loadWorker(['arcade-v1', CACHE_VERSION, 'another-app', 'my-arcade-v1']);
  let done;
  w.handlers.activate({ waitUntil: p => { done = p; } });
  await done;
  assert.deepEqual(w.deleted, ['arcade-v1']);
});
