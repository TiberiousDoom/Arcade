/* Static scenery behind a board: painted once onto its own canvas and stamped
   each frame, so detail costs one drawImage.

   Where there is no second canvas (the render harness shares one context) the
   painter runs live instead, which keeps the draw path under test. That is why
   a painter must be deterministic: use `seeded`, never Math.random, or the
   scenery would flicker on that path and change on every repaint. */

/** A small repeatable random source in [0, 1). */
export function seeded(seed) {
  let s = (seed | 0) || 1;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x80000000;
  };
}

/** Feather a painting's left and right edges, for scenery that would otherwise
 *  stop dead where the board does. Call last in a painter. */
export function fadeSides(g, W, H, width = 70) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (const [edge, inner] of [[0, width], [W, W - width]]) {
    const fade = g.createLinearGradient(edge, 0, inner, 0);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(Math.min(edge, inner), 0, width, H);
  }
  g.restore();
}

/** @param scale backing pixels per unit, for a board drawn above 1x. `ctx` is
 *  expected to carry the same scale; the painter always works in units.
 *  @returns (key, paint) => void. Repaints only when `key` changes. */
export function makeBackdrop(ctx, W, H, scale = 1) {
  let cache = null, cachedKey;
  const usable = (() => {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 2;
      const g = c.getContext('2d');
      return !!g && g !== ctx;
    } catch { return false; }
  })();

  return (key, paint) => {
    if (!usable) { ctx.save(); paint(ctx); ctx.restore(); return; }
    if (!cache || cachedKey !== key) {
      cache = cache || document.createElement('canvas');
      cache.width = W * scale; cache.height = H * scale;
      const g = cache.getContext('2d');
      if (scale !== 1) g.scale(scale, scale);       // resizing reset the transform
      g.clearRect(0, 0, W, H);
      paint(g);
      cachedKey = key;
    }
    ctx.drawImage(cache, 0, 0, W, H);
  };
}

/* Machines never change shape, so each is painted once to a small canvas and
   blitted. A crowded board is then a few hundred `drawImage`s; what does change
   (aim, damage, distance) is a transform, a scale or a different key.

   Whether that works is decided once, by asking. The render harness hands every
   canvas the *same* context, so an offscreen copy there would draw onto the
   board; it falls back to drawing live, which keeps the art under test. */

/** @param scale backing pixels per unit, matching the board's.
 *  @returns blit(key, half, x, y, paint, k = 1): draw `paint` centred at (x, y),
 *  from a cached copy where that works. `half` is half the sprite's size in
 *  units, `k` a draw scale. */
export function makeSprites(ctx, scale = 1) {
  const sprites = new Map();
  const usable = (() => {
    try {
      const a = document.createElement('canvas');
      a.width = a.height = 2;
      const g = a.getContext('2d');
      if (!g || g === ctx) return false;          // shared context: not a real surface
      ctx.drawImage(a, -4, -4);                   // and it has to be blittable
      return true;
    } catch { return false; }
  })();

  return (key, half, x, y, paint, k = 1) => {
    if (!usable) { ctx.save(); ctx.translate(x, y); if (k !== 1) ctx.scale(k, k); paint(ctx); ctx.restore(); return; }
    let s = sprites.get(key);
    if (!s) {
      s = document.createElement('canvas');
      s.width = s.height = Math.ceil(half * 2 * scale);
      const g = s.getContext('2d');
      g.setTransform(scale, 0, 0, scale, s.width / 2, s.height / 2);
      paint(g);
      sprites.set(key, s);
    }
    const w = s.width / scale * k;
    ctx.drawImage(s, x - w / 2, y - w / 2, w, w);
  };
}
