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
