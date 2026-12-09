// What the game keeps between visits: the best score per machine, the machine played last, the mods
// fitted. Storage can be off (a private window), so every read and write is guarded.

import { STORE_KEY, THEMES } from '../config.js';

/** The empty profile: no bests, no mods bought, no credits. */
function blank() {
  const best = {};
  for (const theme of THEMES) best[theme.id] = 0;
  return { best, last: THEMES[0].id, credits: 0, mods: {}, savedMods: {} };
}

/** Read the saved profile, or a blank one. */
export function loadProfile() {
  const base = blank();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    for (const theme of THEMES) {
      const value = parsed.best?.[theme.id];
      if (Number.isFinite(value) && value > 0) base.best[theme.id] = Math.floor(value);
    }
    if (typeof parsed.last === 'string' && base.best[parsed.last] !== undefined) base.last = parsed.last;
    if (Number.isFinite(parsed.credits) && parsed.credits > 0) base.credits = Math.floor(parsed.credits);
    if (parsed.savedMods && typeof parsed.savedMods === 'object') base.savedMods = { ...parsed.savedMods };
    return base;
  } catch {
    return base;
  }
}

/** Write the profile; a failure (storage off, or full) is not worth telling the player about. */
export function saveProfile(profile) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(profile));
  } catch {
    // The best score then lasts this visit only.
  }
}
