// The words a shot is announced with: short, in the table's own voice, so a pop-up reads at a glance,
// and the score formatting the panel and the pop-ups share.

/** What a shot is called in the pop-up that rises off it. */
export function lastShot(rules) {
  const label = rules.lastShot || '';
  if (!label) return rules.mode ? 'MODE' : 'SHOT';
  return label.toUpperCase();
}

