/* One corner button + panel, replacing the old three (help/mute/pause).

   Those were independent modules each mounting an always-visible button on
   top of the board, which meant three overlapping hit targets a thumb could
   catch instead of the game underneath. This folds all three into one menu:
   opening it pauses the run (the same contract shared/pause.js used to
   provide — shells still gate their frame loop on `paused`/`pause()`/
   `resume()`/`toggle()`), and the panel holds the mute toggle, the controls
   reference (what shared/help.js used to show behind its own button), and
   — only where a game passes `onLevels` — a way into level-select. */

import { BUILD_LABEL } from './version.js';
import { prefs, set as setPref, hasHaptics } from './prefs.js';

/* The effects block, built here rather than passed in as `extra`: a switch
   means the same thing in every game, and a per-shell copy would drift.

   Each shell names the effects it really has, and only those are shown. Until
   v75 every game got all three, so four games offered switches that did
   nothing. `shared/menu.test.js` checks each list against the shell's source.
   Vibration is left out too where the device has no motor (all of iOS Safari),
   and a game left with nothing gets no block at all.

   `prefers-reduced-motion` already suppresses motion wholesale — this is for
   the player who wants the game to move and just doesn't want the screen
   thrown around. */
function effectsSettings(effects) {
  const el = document.createElement('div');
  el.className = 'menuSettings';
  el.innerHTML = '<h3>Effects</h3>';

  const toggle = (id, key, label) => {
    const row = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.id = id;
    box.checked = prefs[key];
    box.addEventListener('change', () => setPref(key, box.checked));
    row.append(box, Object.assign(document.createElement('span'), { textContent: label }));
    el.append(row);
  };

  if (effects.includes('shake')) {
    const row = document.createElement('label');
    row.innerHTML = '<span>Screen shake</span>';
    const sel = document.createElement('select');
    sel.id = 'prefShake';
    for (const [value, label] of [[1, 'Full'], [0.5, 'Reduced'], [0, 'Off']]) {
      const opt = document.createElement('option');
      opt.value = String(value);
      opt.textContent = label;
      opt.selected = prefs.shake === value;
      sel.append(opt);
    }
    sel.addEventListener('change', () => setPref('shake', Number(sel.value)));
    row.append(sel);
    el.append(row);
  }
  if (effects.includes('numbers')) toggle('prefNumbers', 'numbers', 'Damage numbers');
  if (effects.includes('haptics') && hasHaptics) toggle('prefHaptics', 'haptics', 'Vibration');

  return el.querySelector('label') ? el : null;
}

/**
 * @param stage    the positioned element the button and panel are placed in
 * @param audio    the object returned by shared/audio.js's makeAudio()
 * @param title    heading for the panel
 * @param rows     [[term, description], …] — the controls table
 * @param notes    array of short strings shown under the table
 * @param lore     one line of setting, shown under the title (see help.js's
 *                 old doc comment — still one sentence, still skippable)
 * @param onLevels optional — if passed, a "Levels" button appears and calls
 *                 this instead of resuming when tapped (Hull Breach only)
 * @param extra    optional — an HTMLElement of game-specific settings
 *                 (Feedline's sensitivity slider and input-mode choice),
 *                 shown last, under the instructions and the effects
 * @param effects  which of 'shake', 'numbers', 'haptics' this game has
 * @param host     where the *button* is mounted; defaults to `stage`. The
 *                 panel always stays in `stage` regardless — it is
 *                 `position:absolute; inset:0` and needs the stage's
 *                 positioning context to cover the board. Every shell passes
 *                 the header, so the button stops floating over the playfield
 *                 and eating taps meant for the game.
 */
export function makeMenu({ stage, audio, title, rows = [], notes = [], lore = '', onLevels, extra, effects = [], host }) {
  const btn = document.createElement('button');
  btn.id = 'menuBtn';
  btn.type = 'button';
  btn.textContent = '☰';
  btn.setAttribute('aria-label', 'Menu');
  btn.setAttribute('aria-expanded', 'false');

  const panel = document.createElement('div');
  panel.id = 'menuPanel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Menu');

  const resumeBtn = document.createElement('button');
  resumeBtn.type = 'button';
  resumeBtn.id = 'menuResume';
  resumeBtn.textContent = 'Resume';

  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.id = 'menuMute';
  const syncMute = () => {
    muteBtn.textContent = audio.muted ? 'Unmute' : 'Mute';
    muteBtn.classList.toggle('off', audio.muted);
  };
  syncMute();
  muteBtn.addEventListener('click', () => { audio.toggle(); syncMute(); });

  const actions = document.createElement('div');
  actions.className = 'menuActions';
  actions.append(resumeBtn, muteBtn);

  if (onLevels) {
    const levelsBtn = document.createElement('button');
    levelsBtn.type = 'button';
    levelsBtn.id = 'menuLevels';
    levelsBtn.textContent = 'Levels';
    levelsBtn.addEventListener('click', () => { set(false); onLevels(); });
    actions.append(levelsBtn);
  }

  panel.innerHTML =
    `<h2>${title}</h2>` +
    (lore ? `<p class="lore">${lore}</p>` : '');
  panel.appendChild(actions);
  // how to play comes before the settings: it is what a new player opens this for
  panel.insertAdjacentHTML('beforeend',
    `<dl>${rows.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>` +
    (notes.length ? `<ul>${notes.map(n => `<li>${n}</li>`).join('')}</ul>` : ''));
  const fx = effectsSettings(effects);
  if (fx) panel.appendChild(fx);
  if (extra) panel.appendChild(extra);
  // which build this is — a diagnostic, not something a player needs while playing
  panel.insertAdjacentHTML('beforeend', `<p class="build">${BUILD_LABEL}</p>`);

  (host || stage).append(btn);
  stage.append(panel);

  let paused = false;
  const set = (open) => {
    paused = open;
    panel.classList.toggle('on', open);
    btn.classList.toggle('on', open);
    btn.setAttribute('aria-expanded', String(open));
  };
  const toggle = () => set(!paused);

  btn.addEventListener('click', toggle);
  resumeBtn.addEventListener('click', () => set(false));
  // tapping the backdrop dismisses, but taps on the panel's own content must not
  panel.addEventListener('click', e => { if (e.target === panel) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && paused) set(false); });

  /* Audio can't play until the user has interacted with the page at all, so
     resume it on a gesture — but *every* gesture, not just the first.

     This used to be `{ once: true }`, on the reasoning that one resume is all
     an AudioContext needs. That is true right up until something suspends it
     again, and on iOS plenty does: backgrounding the tab, an incoming call,
     locking the phone, or re-entering the installed PWA. After any of those
     the context comes back suspended and, with a one-shot listener, nothing
     was left to wake it — the game played on in silence for the rest of the
     session with no way back short of a reload. Resuming is a no-op when the
     context is already running, so there is no cost to doing it often. */
  const wake = () => audio.resume();
  addEventListener('pointerdown', wake);
  addEventListener('keydown', wake);
  // and the moment the page becomes visible again, which is the exact point
  // an interruption ended and before the player has touched anything
  addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  return { get paused() { return paused; }, pause: () => set(true), resume: () => set(false), toggle };
}
