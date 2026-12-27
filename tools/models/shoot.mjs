/* Photograph the 3D models for the wiki: wiki/img/<id>.webp, and <id>-2, <id>-3 for
   a gun with two and three barrels.

     npm install --no-save three@0.147.0     # the last release with a plain script build
     node tools/models/shoot.mjs             # all of them, about a minute
     node tools/models/shoot.mjs std,rail-2  # just these

   The models are three plain scripts: kit.js (materials and parts), machines.js
   (every machine) and stage.js (lights, floor, camera). They are only ever used
   here, so none of it, three.js included, reaches a player. Needs Playwright. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url)), root = join(dir, '../..'), out = join(root, 'wiki/img');
const { chromium } = createRequire(import.meta.url)('playwright');
const only = process.argv[2]?.split(',');
const scripts = { '/three.js': join(root, 'node_modules/three/build/three.min.js') };
for (const f of ['kit', 'machines', 'stage']) scripts[`/${f}.js`] = join(dir, `${f}.js`);
if (!fs.existsSync(scripts['/three.js'])) { console.error('three.js is missing: npm install --no-save three@0.147.0'); process.exit(1); }
const page = '<!DOCTYPE html><canvas id="c"></canvas>' + Object.keys(scripts).map(s => `<script src="${s}"></script>`).join('');
const srv = http.createServer((q, s) => {
  if (q.url === '/') { s.setHeader('content-type', 'text/html'); return s.end(page); }
  if (!scripts[q.url]) { s.statusCode = 404; return s.end(); }
  s.setHeader('content-type', 'text/javascript'); s.end(fs.readFileSync(scripts[q.url]));
}).listen(0);

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async () => {
  const p = await browser.newPage();
  p.on('pageerror', e => { console.error(e.message); process.exitCode = 1; });
  await p.goto(`http://localhost:${srv.address().port}/`);
  await p.evaluate(() => { window.S = Stage(document.getElementById('c'), { still: true }); });
  return p;
};
const first = await open();
let jobs = await first.evaluate(() => Object.keys(Machines.build).flatMap(id => [[id, id, 1], ...(Machines.barrels.includes(id) ? [2, 3].map(n => [id, `${id}-${n}`, n]) : [])]));
if (only) jobs = jobs.filter(j => only.includes(j[1]));
const work = async (p) => {
  for (let j; (j = jobs.shift());) {
    const [id, name, n] = j;
    const url = await p.evaluate(([id, n, gun]) => {
      // Dash is all about its boosters, so it is photographed from behind
      const build = Machines.build[id];
      S.show(id === 'dash' ? (g, k) => { const r = Kit.group(g); r.rotation.y = 2.75; build(r, k); } : build, n);
      S.size(720, 540, 1);
      Object.assign(S.view, { yaw: .72, tilt: .34, zoom: gun ? 1.12 : ['brick', 'dash'].includes(id) ? .92 : 1 });
      S.draw();
      return document.getElementById('c').toDataURL('image/webp', .5);
    }, [id, n, await p.evaluate(i => Machines.barrels.includes(i), id)]);
    fs.writeFileSync(join(out, `${name}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  }
};
await Promise.all([work(first), ...[1, 2].map(() => open().then(work))]);
await browser.close(); srv.close();
const files = fs.readdirSync(out);
console.log(`${files.length} pictures, ${Math.round(files.reduce((a, f) => a + fs.statSync(join(out, f)).size, 0) / 1024)} KB`);
