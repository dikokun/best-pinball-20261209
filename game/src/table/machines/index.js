// The three machines, by theme id.

import foundry from './foundry.js';
import reef from './reef.js';
import orbital from './orbital.js';

/** The machine spec for a theme id, or the first machine for an unknown id. */
export function machineFor(themeId) {
  switch (themeId) {
    case 'tidewater':
      return reef;
    case 'orbital':
      return orbital;
    case 'foundry':
    default:
      return foundry;
  }
}

/** Every machine spec, in the order the select screen shows them. */
export const MACHINES = [foundry, reef, orbital];
