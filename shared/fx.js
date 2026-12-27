/* Cosmetic particles and a screen flash — the junk that makes a hit feel like
   a hit. Deliberately outside the engines: none of this affects play, and
   keeping it here is what lets the engines stay deterministic (this module
   uses Math.random freely, which engine code must never do).

   Flak Battery does NOT use this: its bits and floaters live on the world
   object and are stepped inside its engine, which predates this module. Left
   alone rather than churned — see docs/DECISIONS.md. */

export function makeFx({ reduce = false, gravity = 220 } = {}) {
  const bits = [];
  const words = [];
  const rings = [];
  let arriving = 0;               // seconds left of a wave warping in
  const ARRIVE = 0.7;
  const MAX_RINGS = 24;           // a crowded board can kill dozens at once
  let flash = 0;

  return {
    bits,

    /** Current screen-flash intensity, 0..1. The shell decides what to paint
     *  with it — a red floor strip, a full-screen tint, whatever suits. */
    get flash() { return flash; },

    /** Spray particles from a point. A no-op under prefers-reduced-motion, so
     *  callers never need to check. */
    burst(x, y, col, n = 12, speed = 150) {
      if (reduce) return;
      // anything more than a chip also throws a shockwave
      if (n >= 8) this.ring(x, y, col, 14 + n * 1.8);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.25 + Math.random());
        bits.push({
          x, y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: .3 + Math.random() * .35,
          col,
        });
      }
    },

    /** A shockwave: a ring that opens out to `max` px and fades. */
    ring(x, y, col, max = 40, life = 0.35) {
      if (reduce) return;
      rings.push({ x, y, col, max, life, total: life });
      if (rings.length > MAX_RINGS) rings.shift();
    },

    /** Start a wave warping in. Cosmetic: the engine's positions are already
     *  final, and the shell only offsets what it draws. */
    arrive() { arriving = reduce ? 0 : ARRIVE; },

    /** 0..1: how far item `i` of `n` has arrived, the first ones first. */
    arrived(i = 0, n = 1) {
      if (arriving <= 0) return 1;
      const t = 1 - arriving / ARRIVE;
      return Math.max(0, Math.min(1, t * 2 - i / Math.max(1, n)));
    },

    /** A score floater: a few characters that hang where something paid out,
     *  then fade. Callers gate it on `prefs.numbers`. Under reduced motion it
     *  still shows — it is information, not motion — but does not drift. */
    text(x, y, str, col, life = 0.9) {
      words.push({ x, y, str, col, life, max: life });
    },

    /** Kick the screen flash, keeping any brighter flash already running. */
    hit(amount = .5) { flash = Math.max(flash, amount); },

    step(dt, decay = 1.6) {
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += gravity * dt;
        if (b.life <= 0) bits.splice(i, 1);
      }
      for (let i = words.length - 1; i >= 0; i--) {
        const w = words[i];
        w.life -= dt;
        if (!reduce) w.y -= 34 * dt;
        if (w.life <= 0) words.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        rings[i].life -= dt;
        if (rings[i].life <= 0) rings.splice(i, 1);
      }
      if (arriving > 0) arriving = Math.max(0, arriving - dt);
      if (flash > 0) flash = Math.max(0, flash - dt * decay);
    },

    draw(ctx) {
      if (rings.length || bits.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const r of rings) {
          const k = r.life / r.total;                 // 1 → 0
          ctx.strokeStyle = r.col;
          ctx.globalAlpha = k * .8;
          ctx.lineWidth = 1 + 4 * k;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.max * (1 - k * k) + 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        // debris: short streaks along the way each piece is travelling
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        for (const b of bits) {
          ctx.globalAlpha = Math.max(0, Math.min(1, b.life * 2.5));
          ctx.strokeStyle = b.col;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x - b.vx * .035, b.y - b.vy * .035);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (words.length) {
        ctx.save();
        ctx.font = "700 22px 'Chivo Mono', monospace";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const w of words) {
          ctx.globalAlpha = Math.max(0, Math.min(1, (w.life / w.max) * 2));
          ctx.fillStyle = w.col;
          ctx.fillText(w.str, w.x, w.y);
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },

    /** Wipe everything — call on restart so a death flash doesn't bleed into
     *  the fresh run. */
    clear() { bits.length = 0; words.length = 0; rings.length = 0; arriving = 0; flash = 0; },
  };
}
