// Tidewater Reef: the wreck at forty fathoms. Its toys sit in the band y 90..460, above the rails.

export default {
  theme: 'tidewater',
  build(table, g) {
    const { bumper, post, ramp, dropTarget, sensor, bezier, wall, insert, decal } = g;

    // The reef heads: three pop bumpers across the top of the water.
    table.bumpers.push(
      bumper('bump-0', 178, 194, 28, 'reef'),
      bumper('bump-1', 288, 140, 29, 'reef'),
      bumper('bump-2', 398, 194, 28, 'reef'),
    );

    // TIDE: one letter at each corner of the upper field, so the bank is a lap of the table.
    table.zipLetters([
      [86, 272],
      [232, 262],
      [344, 262],
      [490, 272],
    ]);

    // The hatch plates: a bank down the left, standing against a full-height backplate and hit from
    // the right. The faces are collinear with the backplate behind them, so no ball-sized notch is
    // left between a face's end and the wall for a ball to rest in out of reach of the flippers.
    table.targets.push(
      dropTarget('drop-0', 139, 358, 139, 380, 'hatch'),
      dropTarget('drop-1', 139, 402, 139, 424, 'hatch'),
      dropTarget('drop-2', 139, 446, 139, 468, 'hatch'),
    );

    // The bell: the saucer that starts a mode, dead centre under the letter bank.
    table.sensors.push(sensor('saucer', 288, 356, 27, 'bell', { holds: true }));

    // The trench: mouth in the right inlane, path climbing the right wall and over the top.
    table.ramps.push(
      ramp('ramp-main', {
        label: 'trench',
        mouth: { x: 448, y: 444, r: 24 },
        path: bezier({ x: 432, y: 452 }, { x: 520, y: 344 }, { x: 446, y: 150 }, { x: 250, y: 96 }),
        exit: { x: 250, y: 96, dx: -1, dy: 0.1 },
        exitSpeed: 320,
        scores: 9000,
        enterSpeed: 250,
      }),
    );

    // Rubbers: two flank the bell, two guard the hatch bank.

    // Deluxe density: two more pop bumpers mid-field, a second ramp up the right,
    // a left drop bank and a spinner lane — real toys the ball hits, not paint.
    table.bumpers.push(
      bumper('bump-3', 128, 330, 24, 'side'),
      bumper('bump-4', 448, 330, 24, 'side'),
    );
    table.targets.push(
      dropTarget('drop-l0', 118, 420, 118, 442, 'side'),
      dropTarget('drop-l1', 118, 462, 118, 484, 'side'),
    );
    table.ramps.push(
      ramp('ramp-right', {
        label: 'return',
        mouth: { x: 452, y: 486, r: 24 },
        path: bezier({ x: 452, y: 486 }, { x: 520, y: 380 }, { x: 470, y: 170 }, { x: 330, y: 92 }),
        exit: { x: 330, y: 92, dx: -1, dy: 0.15 },
        exitSpeed: 340,
        scores: 160000,
        enterSpeed: 250,
      }),
    );
    table.sensors.push(sensor('spinner', 288, 500, 20, 'spinner', { holds: false }));

    table.posts.push(post(214, 300, 9), post(374, 300, 9), post(288, 448, 9), post(180, 540, 8), post(400, 540, 8));

    // Rails: the bell's cheeks, and the hatch bank's backing plate. The plate stops well above the
    // inlane rail, so a ball that drops into the channel beside it rolls out rather than resting on
    // the rail in a dead end.
    table.walls.push(wall(240, 332, 250, 372, 6, 0.4), wall(336, 332, 326, 372, 6, 0.4));
    table.walls.push(wall(126, 350, 126, 436, 6, 0.45));

    // Painted floor: a light shaft down the middle and weed along the apron.
    table.decals.push(
      decal('channel', [{ x: 288, y: 110 }, { x: 288, y: 320 }], table.theme.accentDeep, 0.26, { width: 70 }),
      decal('heap', [{ x: 92, y: 646 }], table.theme.surface, 0.5, { rx: 76, ry: 36 }),
      decal('heap', [{ x: 484, y: 646 }], table.theme.surface, 0.5, { rx: 76, ry: 36 }),
    );

    table.inserts.push(
      insert('lamp-ramp', 470, 500, 13, 'TRENCH', 'accent'),
      insert('lamp-saucer', 288, 414, 13, 'BELL', 'accent'),
      insert('lamp-drops', 96, 412, 13, 'HATCH', 'accent'),
      insert('lamp-jackpot', 288, 300, 14, 'JACKPOT', 'hot'),
      insert('lamp-mode', 400, 108, 12, 'MODE', 'cool'),
      insert('lamp-multiball', 288, 590, 12, 'MULTI', 'cool'),
    );

    table.zones = {
      reef: { x: 288, y: 192, r: 118 },
      spill: { x: 288, y: 566, r: 78 },
    };
  },
};
