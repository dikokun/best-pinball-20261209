// Molten Foundry: the pouring floor. Its toys sit in the band y 90..460, above the inlane rails.

export default {
  theme: 'foundry',
  build(table, g) {
    const { bumper, post, ramp, dropTarget, sensor, bezier, wall, insert, decal } = g;

    // The furnace mouth: three pop bumpers in a triangle, the loudest toy on the floor.
    table.bumpers.push(
      bumper('bump-0', 178, 194, 28, 'furnace'),
      bumper('bump-1', 288, 140, 29, 'furnace'),
      bumper('bump-2', 398, 194, 28, 'furnace'),
    );

    // FIRE, one letter at each corner of the upper field.
    table.zipLetters([
      [86, 272],
      [232, 262],
      [344, 262],
      [490, 272],
    ]);

    // The mould plates: a bank down the right, standing against a full-height backplate and hit from
    // the left. The faces are collinear with the backplate behind them and never leave a slot: an old
    // zigzag layout left a ball-sized notch between a face's end and the wall, where a ball came to
    // rest beyond the reach of any flip.
    table.targets.push(
      dropTarget('drop-0', 437, 358, 437, 380, 'mould'),
      dropTarget('drop-1', 437, 402, 437, 424, 'mould'),
      dropTarget('drop-2', 437, 446, 437, 468, 'mould'),
    );

    // The pouring cup: the saucer that starts a pour, dead centre under the letter bank.
    table.sensors.push(sensor('saucer', 288, 356, 27, 'cup', { holds: true }));

    // The ladle: mouth in the left inlane, path up the left wall and over the arch.
    table.ramps.push(
      ramp('ramp-main', {
        label: 'ladle',
        mouth: { x: 128, y: 444, r: 24 },
        path: bezier({ x: 144, y: 452 }, { x: 56, y: 344 }, { x: 130, y: 150 }, { x: 326, y: 96 }),
        exit: { x: 326, y: 96, dx: 1, dy: 0.1 },
        exitSpeed: 320,
        scores: 9000,
        enterSpeed: 250,
      }),
    );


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

    table.walls.push(wall(240, 332, 250, 372, 6, 0.4), wall(336, 332, 326, 372, 6, 0.4));
    // The bank's backing plate. It stops well above the inlane rail: a plate running down to the rail
    // left a dead-end channel between itself and the launch lane, with the rail as its floor, and a
    // ball that fell in rested there for good. Ending it here leaves a gap a ball rolls out through.
    table.walls.push(wall(450, 350, 450, 436, 6, 0.45));

    table.decals.push(
      decal('channel', [{ x: 288, y: 110 }, { x: 288, y: 320 }], table.theme.accentDeep, 0.3, { width: 70 }),
      decal('heap', [{ x: 92, y: 646 }], table.theme.surface, 0.55, { rx: 76, ry: 36 }),
      decal('heap', [{ x: 484, y: 646 }], table.theme.surface, 0.55, { rx: 76, ry: 36 }),
    );

    table.inserts.push(
      insert('lamp-ramp', 108, 500, 13, 'LADLE', 'accent'),
      insert('lamp-saucer', 288, 414, 13, 'CUP', 'accent'),
      insert('lamp-drops', 480, 412, 13, 'MOULD', 'accent'),
      insert('lamp-jackpot', 288, 300, 14, 'JACKPOT', 'hot'),
      insert('lamp-mode', 400, 108, 12, 'MODE', 'cool'),
      insert('lamp-multiball', 288, 590, 12, 'MULTI', 'cool'),
    );

    table.zones = {
      furnace: { x: 288, y: 192, r: 118 },
      spill: { x: 288, y: 566, r: 78 },
    };
  },
};
