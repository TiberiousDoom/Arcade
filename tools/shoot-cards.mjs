/* The pictures on the cabinet cards: shared/cards/<id>.webp, one scene per game.

     node tools/shoot-cards.mjs              # all seven, a few seconds
     node tools/shoot-cards.mjs airburst     # just this one

   Five come from the staged scene on that game's art bench, so rebuild the bench
   (tools/art-bench.mjs) after changing its art and before running this. Feedline
   and Hull Breach have no bench and are photographed mid-game. Needs Playwright. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'shared/cards');
const { chromium } = createRequire(import.meta.url)('playwright');
/* `top` is where the 2:1 crop starts, as a share of the board's height. */
const SCENES = {
  'flak-battery': { top: .578 }, 'choke-point': { top: .085 }, airburst: { top: .637 },
  'shield-wall': { top: .145 }, bulkhead: { top: .64 },
  feedline: { top: .36, live: 'world.grow = 40; start(); for (const [x, y, n] of [[1, 0, 7], [0, -1, 3], [-1, 0, 11]]) { E.turn(world, x, y); for (let i = 0; i < n; i++) E.tick(world); } world.running = false;' },
  'hull-breach': { top: .09, live: 'for (let i = 0; i < 4; i++) E.nextLevel(world); $("banner").classList.add("hide"); world.running = true; E.launch(world); const b = world.balls[0]; for (let i = 0; i < 900 && !(i > 200 && b.y > world.L.H * .27 && b.y < world.L.H * .31); i++) { E.setPaddle(world, b.x); E.step(world, 1 / 60); } world.running = false;' },
};
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => {
  const path = join(root, normalize(new URL(q.url, 'http://x').pathname));
  if (!path.startsWith(root) || !fs.existsSync(path) || !fs.statSync(path).isFile()) { s.statusCode = 404; return s.end(); }
  let body = fs.readFileSync(path);
  // a hook into the shell's module, so a live scene can be staged
  if (/games\/.*\.html$/.test(path)) {
    const t = String(body), i = t.lastIndexOf('</script>');
    body = `${t.slice(0, i)};window.__stage = (s) => eval(s);${t.slice(i)}`;
  }
  s.setHeader('content-type', TYPE[extname(path)] || 'application/octet-stream'); s.end(body);
}).listen(0);

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const only = process.argv[2]?.split(',');
await Promise.all(Object.entries(SCENES).filter(([id]) => !only || only.includes(id)).map(async ([id, scene]) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.on('pageerror', e => { console.error(id, e.message); process.exitCode = 1; });
  await page.goto(`http://localhost:${srv.address().port}/${scene.live ? `games/${id}/${id}.html` : `docs/art/${id}-bench.html`}`);
  await page.waitForTimeout(500);
  if (scene.live) await page.evaluate(s => window.__stage(s), scene.live);
  await page.waitForTimeout(500);
  const url = await page.evaluate(top => {
    const cv = document.getElementById('cv'), to = document.createElement('canvas');
    to.width = 760; to.height = 380;
    const g = to.getContext('2d'), h = cv.width / 2;
    g.fillStyle = '#0d171b'; g.fillRect(0, 0, 760, 380);
    g.imageSmoothingQuality = 'high';
    g.drawImage(cv, 0, Math.min(cv.height - h, top * cv.height), cv.width, h, 0, 0, 760, 380);
    return to.toDataURL('image/webp', .8);
  }, scene.top);
  fs.writeFileSync(join(out, `${id}.webp`), Buffer.from(url.split(',')[1], 'base64'));
}));
await browser.close(); srv.close();
for (const f of fs.readdirSync(out)) console.log(f, Math.round(fs.statSync(join(out, f)).size / 1024) + ' KB');
