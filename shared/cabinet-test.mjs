/* The two front doors, booted for real: which cards are locked, what a locked
   card says, and that it does not navigate.

   Needs `npm install --no-save jsdom`.
   Run: node --test shared/cabinet-test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** jsdom runs no modules, so the page's script and its three imports are
 *  joined into one classic script. */
function boot(page, storage = {}) {
  const html = readFileSync(join(root, page), 'utf8');
  const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  const modules = ['scores', 'unlocks', 'version'].map(n => {
    const src = readFileSync(join(root, `shared/${n}.js`), 'utf8');
    const names = [...src.matchAll(/^export (?:const|function|let) (\w+)/gm)].map(m => m[1]);
    return `const { ${names.join(', ')} } = (() => {\n${src.replace(/^export /gm, '')}\nreturn { ${names.join(', ')} };\n})();`;
  });
  const body = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<link[^>]*>/g, '');
  const errors = [];
  const dom = new JSDOM(body, { url: 'http://localhost/', runScripts: 'outside-only' });
  for (const [k, v] of Object.entries(storage)) dom.window.localStorage.setItem(k, v);
  try { dom.window.eval(modules.join('\n') + '\n' + script.replace(/^import .*$/gm, '')); }
  catch (e) { errors.push(e.message); }
  const card = id => dom.window.document.querySelector(`.card.${id}`);
  const click = el => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
  return { dom, errors, card, click };
}

test('a new player finds one open game in each cabinet', () => {
  for (const [page, open] of [['index.html', 'flak-battery'], ['classics.html', 'feedline']]) {
    const c = boot(page);
    assert.deepEqual(c.errors, []);
    const cards = [...c.dom.window.document.querySelectorAll('.card')];
    assert.deepEqual(cards.filter(x => !x.classList.contains('locked')).map(x => x.classList[1]), [open], page);
  }
});

test('a locked card says what opens it, shows how far along, and does not navigate', () => {
  const c = boot('index.html', { 'arcade:progress:flak-battery': '7' });
  const card = c.card('choke-point');
  assert.match(card.querySelector('.lock').textContent, /wave 10/i);
  assert.equal(card.querySelector('.meter').textContent, 'wave 7 of 10');
  assert.equal(card.querySelector('.meter b').style.width, '70%');
  assert.equal(card.getAttribute('aria-disabled'), 'true');
  assert.equal(c.click(card), false, 'the click was cancelled');
});

test('an earned card is an ordinary link with no lock or meter', () => {
  const c = boot('index.html', { 'arcade:progress:flak-battery': '10' });
  const card = c.card('choke-point');
  assert.ok(!card.classList.contains('locked'));
  assert.equal(card.querySelector('.lock, .meter'), null);
  assert.equal(c.click(card), true);
});

test('every card names a game that exists, and links to it', () => {
  for (const page of ['index.html', 'classics.html']) {
    for (const card of boot(page).dom.window.document.querySelectorAll('.card')) {
      const id = card.classList[1];
      assert.equal(card.getAttribute('href'), `games/${id}/${id}.html`);
    }
  }
});
