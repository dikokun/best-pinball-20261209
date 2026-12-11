// Orbital Nine: the ring station. Its toys sit in the band y 90..460, above the inlane rails.

export default {
  theme: 'orbital',
  build(table, g) {
    const { bumper, post, ramp, dropTarget, sensor, bezier, wall, insert, decal } = g;

    // The reactor: four pop bumpers in a diamond, the station's power core.
    table.bumpers.push(
      bumper('bump-0', 288, 124, 27, 'reactor'),
      bumper('bump-1', 200, 196, 28, 'reactor'),
      bumper('bump-2', 376, 196, 28, 'reactor'),
      bumper('bump-3', 288, 268, 27, 'reactor'),
    );

    // STAR: one letter at each corner of the upper field.
    table.zipLetters([
      [86, 272],
      [232, 262],
      [344, 262],
      [490, 272],
    ]);

    // The clamp plates: a bank down the left, standing against a full-height backplate and hit from
    // the right. Collinear faces, as on the other machines, so no notch is left beside the wall.
    table.targets.push(
      dropTarget('drop-0', 139, 358, 139, 380, 'clamp'),
      dropTarget('drop-1', 139, 402, 139, 424, 'clamp'),
      dropTarget('drop-2', 139, 446, 139, 468, 'clamp'),
    );

    // The airlock: the saucer a ball docks in, dead centre under the reactor.
    table.sensors.push(sensor('saucer', 288, 360, 27, 'dock', { holds: true }));

    // The docking arm: mouth in the right inlane, path climbing the right wall and over the top.
    table.ramps.push(
      ramp('ramp-main', {
        label: 'docking arm',
        mouth: { x: 448, y: 444, r: 24 },
        path: bezier({ x: 432, y: 452 }, { x: 520, y: 340 }, { x: 446, y: 148 }, { x: 250, y: 94 }),
        exit: { x: 250, y: 94, dx: -1, dy: 0.1 },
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

    table.posts.push(post(214, 304, 9), post(374, 304, 9), post(288, 452, 9), post(180, 540, 8), post(400, 540, 8));

    table.walls.push(wall(240, 336, 250, 376, 6, 0.4), wall(336, 336, 326, 376, 6, 0.4));
    // The clamp bank's backing plate, stopped well above the inlane rail so a ball that falls into
    // the channel beside it rolls out through the gap instead of resting on the rail for good.
    table.walls.push(wall(126, 350, 126, 436, 6, 0.45));

    table.decals.push(
      decal('ring', [{ x: 288, y: 196 }], table.theme.accentDeep, 0.34, { radius: 104, width: 6 }),
      decal('heap', [{ x: 92, y: 646 }], table.theme.surface, 0.5, { rx: 76, ry: 36 }),
      decal('heap', [{ x: 484, y: 646 }], table.theme.surface, 0.5, { rx: 76, ry: 36 }),
    );

    table.inserts.push(
      insert('lamp-ramp', 470, 500, 13, 'DOCKING', 'accent'),
      insert('lamp-saucer', 288, 418, 13, 'AIRLOCK', 'accent'),
      insert('lamp-drops', 96, 412, 13, 'CLAMP', 'accent'),
      insert('lamp-jackpot', 288, 314, 14, 'JACKPOT', 'hot'),
      insert('lamp-mode', 400, 108, 12, 'MODE', 'cool'),
      insert('lamp-multiball', 288, 590, 12, 'MULTI', 'cool'),
    );

    table.zones = {
      reactor: { x: 288, y: 196, r: 118 },
      spill: { x: 288, y: 566, r: 78 },
    };
  },
};
