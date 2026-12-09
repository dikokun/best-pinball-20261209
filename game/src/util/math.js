// Small numeric helpers the whole game shares. Nothing here knows about pinball.

export const TAU = Math.PI * 2;

/** `value` held inside [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** A number written with thin thousands separators, for the score display. */
export function formatScore(value) {
  const n = Math.max(0, Math.floor(value));
  return n.toLocaleString('en-US');
}
