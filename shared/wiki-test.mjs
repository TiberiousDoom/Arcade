/* The field guide, booted for real: every machine in both engines has an entry
   and a picture, every number is the engine's, and the links between pages work.

   Needs `npm install --no-save jsdom`.
   Run: node --test shared/wiki-test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { inlineGame } from '../tools/inline.mjs';
import { GROUPS, POWERUP_TIPS, TRACKS } from '../wiki/entries.js';
import * as Flak from '../games/flak-battery/engine.js';
import * as Choke from '../games/choke-point/engine.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const items = id => GROUPS.find(g => g.id === id).items;
const ids = GROUPS.flatMap(g => Object.keys(g.items));
const html = inlineGame(join(root, 'wiki/index.html')).replace('<script type="module">', '<script>');

function boot(hash = '') {
  const errors = [];
  const w = new JSDOM(html, {
    url: `http://localhost/wiki/index.html${hash}`, runScripts: 'dangerously',
    beforeParse(win) { win.scrollTo = () => {}; win.addEventListener('error', e => errors.push(e.message)); },
  }).window;
  // the page's own listener was added first, so it has drawn by the time this resolves
  const go = (h) => new Promise(done => {
    if (w.location.hash === h) return done();
    w.addEventListener('hashchange', () => done(), { once: true });
    w.location.hash = h;
  });
  const text = id => w.document.getElementById(id).textContent.replace(/\s+/g, ' ');
  return { w, doc: w.document, errors, go, text };
}

test('every craft, gun, enemy and tower in the engines has an entry', () => {
  const same = (group, keys) => assert.deepEqual(Object.keys(items(group)).sort(), [...keys].sort(), group);
  same('fleet', Object.keys(Flak.KIND));
  same('battery', Flak.GUN_KEYS);
  same('force', Choke.ENEMY_KEYS);
  same('towers', Choke.TOWER_KEYS);
  assert.deepEqual(Object.keys(POWERUP_TIPS).sort(), [...Flak.POWERUP_KEYS].sort());
  assert.deepEqual(Object.keys(TRACKS), Choke.CLASS_TRACKS);
  assert.equal(new Set(ids).size, ids.length, 'an address names one machine');
});

test('every picture exists and is precached, and none is left over', () => {
  const want = [...ids, ...Flak.GUN_KEYS.flatMap(k => [`${k}-2`, `${k}-3`])].map(n => `${n}.webp`).sort();
  assert.equal(Flak.MAX_BARRELS, 3, 'the guide shows three barrel counts');
  assert.deepEqual(readdirSync(join(root, 'wiki/img')).sort(), want);
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const { PRECACHE } = new Function('self', 'caches', `${sw}\nreturn { PRECACHE };`)({ addEventListener() {} }, {});
  assert.deepEqual(PRECACHE.filter(u => u.startsWith('./wiki/img/')).map(u => u.slice('./wiki/img/'.length)).sort(), want);
});

test('each game lists its own machines and nobody else\'s', async () => {
  const p = boot();
  const cards = () => [...p.doc.querySelectorAll('.grid a')].map(a => a.getAttribute('href').slice(1));
  assert.deepEqual(cards(), [...Object.keys(items('fleet')), ...Flak.GUN_KEYS, 'mothership']);
  await p.go('#choke-point');
  assert.deepEqual(cards(), [...Object.keys(items('force')), ...Choke.TOWER_KEYS, 'lander', 'town']);
  assert.deepEqual(p.errors, []);
});

test('every entry opens with a picture, engine numbers and working links', async () => {
  const p = boot();
  for (const id of ids) {
    await p.go(`#${id}`);
    assert.equal(p.doc.getElementById('entry').hidden, false, id);
    assert.equal(p.doc.getElementById('list').hidden, true, id);
    const img = p.doc.querySelector('#entry .shot');
    assert.ok(existsSync(join(root, 'wiki', img.getAttribute('src'))), `${id} has its picture`);
    assert.doesNotMatch(p.text('entry'), /undefined|NaN|null|\[object/, id);
    for (const a of p.doc.querySelectorAll('#entry a')) assert.ok(ids.includes(a.getAttribute('href').slice(1)), `${id} links to ${a.getAttribute('href')}`);
  }
  assert.deepEqual(p.errors, []);
});

test('the numbers are the engines\' own', async () => {
  const p = boot();
  const row = label => [...p.doc.querySelectorAll('#entry tbody tr')].find(r => r.cells[0].textContent === label)?.cells;
  for (const id of Flak.GUN_KEYS) {
    await p.go(`#${id}`);
    assert.ok(p.text('entry').includes(Flak.GUN_TYPES[id].name) && p.text('entry').includes(Flak.GUN_TYPES[id].blurb));
    assert.equal(parseFloat(row('Damage')[1].textContent), Flak.GUN_TYPES[id].dmg);
    if (Flak.GUN_RP[id]) assert.equal(row('Unlock')[1].textContent, `wave ${Flak.RESEARCH_UNLOCK[id]}, ${Flak.GUN_RP[id]} RP`);
  }
  for (const [id, K] of Object.entries(Flak.KIND)) {
    await p.go(`#${id}`);
    assert.equal(row('Pays')[1].textContent, `${K.scrap} scrap`);
    assert.equal(+row('Health at wave 30')[1].textContent, Math.round(K.hp * Flak.hpScale(30)));
  }
  for (const [id, T] of Object.entries(Choke.ENEMY_TYPES)) {
    await p.go(`#${id}`);
    assert.equal(+row('Health')[1].textContent, T.hp);
    assert.equal(row('First seen')[1].textContent, `wave ${Choke.ENEMY_UNLOCK[id]}`);
  }
  for (const id of Choke.TOWER_KEYS) {
    await p.go(`#${id}`);
    const at = level => Choke.stats(null, { type: id, level }).dmg;
    assert.ok(Math.abs(+row('Damage')[1].textContent - at(1)) < 0.01);
    assert.ok(Math.abs(+row('Damage')[2].textContent - at(Choke.MAX_LEVEL)) < 0.01);
  }
});

test('special waves, power-ups, difficulty and the armory are listed', async () => {
  const p = boot();
  for (const s of [...Flak.SET_PIECES, ...Flak.LINEUPS.filter(l => l.brief)]) assert.ok(p.text('waves').includes(s.name), s.name);
  const pus = p.text('powerups');
  assert.ok(pus.includes(`${Math.round(Flak.DROP_CHANCE * 100)}%`) && pus.includes(`${Flak.PICKUP_HITS} rounds`));
  for (const P of Object.values(Flak.POWERUPS)) {
    assert.ok(pus.includes(P.name) && pus.includes(P.blurb), P.name);
    if (P.dur) assert.ok(pus.includes(`Lasts ${P.dur}s`), P.name);
  }
  await p.go('#choke-point');
  for (const d of Choke.DIFFICULTY_KEYS) assert.ok(p.text('levels').includes(String(Choke.DIFFICULTIES[d].winWave)));
  assert.equal(p.doc.querySelectorAll('#armory .notes > div').length, Choke.CLASS_TRACKS.length);
});

test('a gun shows its extra barrels', async () => {
  const p = boot('#rail');
  const buttons = [...p.doc.querySelectorAll('.barrels button')], src = () => p.doc.querySelector('#entry .shot').getAttribute('src');
  assert.equal(src(), 'img/rail.webp');
  buttons[2].click();
  assert.equal(src(), 'img/rail-3.webp');
  assert.deepEqual(buttons.map(b => b.getAttribute('aria-pressed')), ['false', 'false', 'true']);
  buttons[0].click();
  assert.equal(src(), 'img/rail.webp');
});

test('there is always a way out: to the list, the game and the arcade', async () => {
  const p = boot('#sever');
  const link = id => p.doc.getElementById(id).getAttribute('href');
  assert.equal(link('back'), '#choke-point');
  assert.equal(link('play'), '../games/choke-point/choke-point.html');
  await p.go('#choke-point');
  assert.equal(link('back'), '../index.html');
  await p.go('#no-such-machine');
  assert.equal(p.doc.getElementById('list').hidden, false, 'an unknown address shows the list');
  assert.deepEqual(p.errors, []);
});

test('both pause menus and the cabinet link here', () => {
  const read = f => readFileSync(join(root, f), 'utf8');
  for (const g of ['flak-battery', 'choke-point']) assert.ok(read(`games/${g}/${g}.html`).includes(`href="../../wiki/index.html#${g}"`), g);
  assert.ok(read('index.html').includes('href="wiki/index.html"'));
});

test('every gun and tower lists both its kits in the engine\'s words', async () => {
  const p = boot();
  for (const [E, level] of [[Flak, `wave ${Flak.KIT_WAVE}`], [Choke, `level ${Choke.KIT_LEVEL}`]]) {
    for (const [id, kits] of Object.entries(E.KITS)) {
      await p.go(`#${id}`);
      const text = p.text('entry');
      for (const K of Object.values(kits)) assert.ok(text.includes(K.name) && text.includes(K.blurb), `${id}: ${K.name}`);
      assert.ok(text.includes(level), id);
    }
  }
});
