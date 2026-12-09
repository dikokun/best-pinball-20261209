// The missions: what each machine asks the player to do, and in what order. Four per machine, then a
// wizard mode once all four are done.

/** The four modes each machine runs, in the order the scoop deals them out. */
const MODES_BY_THEME = {
  foundry: [
    { id: 'pour', name: 'Pour the Ladle', shot: 'ramp', goal: 3, step: 6000, hint: 'shoot the ladle' },
    { id: 'strike', name: 'Strike the Anvil', shot: 'bumper', goal: 9, step: 3000, hint: 'hit the furnace' },
    { id: 'crack', name: 'Crack the Mould', shot: 'drops', goal: 3, step: 7000, hint: 'drop the mould plates' },
    { id: 'bank', name: 'Spell FIRE', shot: 'letters', goal: 4, step: 5000, hint: 'light all four letters' },
  ],
  tidewater: [
    { id: 'trench', name: 'Chart the Trench', shot: 'ramp', goal: 3, step: 6000, hint: 'shoot the trench' },
    { id: 'bell', name: 'Ring the Bell', shot: 'saucer', goal: 3, step: 8000, hint: 'shoot the bell' },
    { id: 'hatch', name: 'Open the Hatches', shot: 'drops', goal: 3, step: 7000, hint: 'drop the hatch plates' },
    { id: 'drift', name: 'Drift the Current', shot: 'orbit', goal: 3, step: 6500, hint: 'shoot the orbit' },
  ],
  orbital: [
    { id: 'dock', name: 'Dock the Freighter', shot: 'ramp', goal: 3, step: 6000, hint: 'shoot the docking arm' },
    { id: 'align', name: 'Align the Ring', shot: 'bumper', goal: 10, step: 3000, hint: 'hit the reactor' },
    { id: 'clamp', name: 'Release the Clamps', shot: 'drops', goal: 3, step: 7000, hint: 'drop the clamp plates' },
    { id: 'spell', name: 'Spell STAR', shot: 'letters', goal: 4, step: 5000, hint: 'light all four letters' },
  ],
};

/** The wizard mode: the finale, open only when every mode of the machine is done. */
const WIZARD_BY_THEME = {
  foundry: { id: 'wizard', name: 'The Great Pour', shot: 'ramp', goal: 3, step: 60000, hint: 'shoot the ladle to pour' },
  tidewater: { id: 'wizard', name: 'The Spring Tide', shot: 'ramp', goal: 3, step: 60000, hint: 'shoot the trench to flood' },
  orbital: { id: 'wizard', name: 'Jump Drive', shot: 'ramp', goal: 3, step: 60000, hint: 'shoot the docking arm to jump' },
};

/** The modes for a theme id. */
export function modesFor(themeId) {
  return MODES_BY_THEME[themeId] ?? MODES_BY_THEME.foundry;
}

/** The wizard mode for a theme id. */
export function wizardFor(themeId) {
  const wizard = WIZARD_BY_THEME[themeId] ?? WIZARD_BY_THEME.foundry;
  return { ...wizard };
}

