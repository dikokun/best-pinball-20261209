// The toys a playfield holds: decals, lit inserts, posts, drop and standup targets, pop bumpers,
// ramps, art can never claim a target is somewhere the ball will not bounce off.

import { FONT } from '../config.js';
import { capsule, darken, glow, lighten, mix, plate, roundRect, trackedText, withAlpha } from './brush.js';

/** The decals a machine file placed: painted shapes under the toys. */
export function paintDecals(ctx, table, theme) {
  for (const d of table.decals) {
    ctx.save();
    ctx.globalAlpha = d.alpha ?? 1;
    ctx.strokeStyle = d.fill;
    ctx.fillStyle = d.fill;
    if (d.kind === 'channel' || d.kind === 'path') {
      ctx.lineWidth = d.width ?? 40;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.points[0].x, d.points[0].y);
      for (let i = 1; i < d.points.length; i += 1) ctx.lineTo(d.points[i].x, d.points[i].y);
      ctx.stroke();
    } else if (d.kind === 'heap' || d.kind === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(d.points[0].x, d.points[0].y, d.rx, d.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'ring') {
      ctx.lineWidth = d.width ?? 4;
      ctx.beginPath();
      ctx.arc(d.points[0].x, d.points[0].y, d.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** The lit inserts: the largest lamp glows, the rest are small rings that light when lit. */
export function paintInserts(ctx, table, theme, time) {
  for (const lamp of table.inserts) {
    const on = lamp.lit;
    const pulse = lamp.flash > 0 ? 0.55 + 0.45 * Math.sin(time * 14 + lamp.x) : 0;
    const strength = on ? Math.max(0.55, pulse) : 0.12;
    const colour = lamp.colour === 'hot' ? theme.hot : lamp.colour === 'cool' ? theme.cool : theme.accent;
    glow(ctx, lamp.x, lamp.y, lamp.r * (on ? 5.2 : 2.6), colour, strength * (on ? 0.9 : 0.5));
    ctx.save();
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, lamp.r, 0, Math.PI * 2);
    ctx.fillStyle = on ? lighten(colour, 0.32) : mix(theme.lampOff, theme.edge, 0.4);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = on ? lighten(colour, 0.6) : withAlpha(theme.metal, 0.35);
    ctx.stroke();
    // The lamp's name, on a dark plaque under it, so each target is legible over any art.
    if (lamp.r >= 11) {
      const label = lamp.label;
      ctx.font = `700 9px ${FONT.body}`;
      const textW = ctx.measureText(label).width + 12;
      const plaqueY = lamp.y + lamp.r + 6;
      roundRect(ctx, lamp.x - textW / 2, plaqueY - 7, textW, 14, 3);
      ctx.fillStyle = withAlpha('#000000', on ? 0.72 : 0.5);
      ctx.fill();
      trackedText(ctx, label, lamp.x, plaqueY, {
        font: `700 9px ${FONT.body}`,
        colour: on ? lighten(colour, 0.35) : withAlpha(theme.dim, 0.7),
        align: 'center',
        tracking: 1.1,
      });
    }
    ctx.restore();
  }
}

/** Rubber posts: dark rubber with a bright ring, the thing a bank shot bounces off. */
export function paintPosts(ctx, table, theme) {
  for (const p of table.posts) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y + 3, p.r, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha('#000000', 0.45);
    ctx.fill();
    const grad = ctx.createRadialGradient(p.x - p.r * 0.4, p.y - p.r * 0.4, 1, p.x, p.y, p.r);
    grad.addColorStop(0, mix(theme.metal, '#ffffff', 0.25));
    grad.addColorStop(1, darken(theme.edge, 0.1));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.35);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
}

/** Drop targets: flat steel faces that stand up until they are hit, then lie down. */
export function paintTargets(ctx, table, theme) {
  for (const t of table.targets) {
    const down = t.down;
    const cx = (t.ax + t.bx) / 2;
    const cy = (t.ay + t.by) / 2;
    const angle = Math.atan2(t.by - t.ay, t.bx - t.ax);
    const length = Math.hypot(t.bx - t.ax, t.by - t.ay);
    const lift = 1 - down;
    ctx.save();
    ctx.translate(cx, cy);
    // The housing is drawn upright whatever the face's own angle: it is a bracket set into the
    // playfield, and a bracket rotated to the face's angle read as a row of loose blocks.
    ctx.rotate(Math.PI / 2);
    plate(ctx, -t.r - 5, -length / 2 - 6, t.r * 2 + 10, length + 12, 4, withAlpha(theme.edge, 0.85), withAlpha(theme.metal, 0.3), 1.5);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    // The face lifts toward the player as it stands up.
    ctx.translate(0, down * 3);
    const faceGrad = ctx.createLinearGradient(0, -t.r * lift, 0, t.r * lift);
    faceGrad.addColorStop(0, t.flash > 0 ? lighten(theme.accent, 0.5) : lighten(theme.metalLight, 0.1));
    faceGrad.addColorStop(1, t.flash > 0 ? theme.accent : mix(theme.metal, theme.edge, 0.5));
    ctx.fillStyle = faceGrad;
    roundRect(ctx, -length / 2, -t.r * lift, length, t.r * 2 * lift, 3);
    ctx.fill();
    if (lift > 0.4) {
      ctx.fillStyle = withAlpha(theme.accent, 0.9);
      ctx.fillRect(-length / 2 + 4, -2, length - 8, 3);
    }
    ctx.restore();
  }
}

/** Standup targets: round faces carrying one letter of the table's word. */
export function paintStandups(ctx, table, theme) {
  for (const s of table.standups) {
    const lit = s.lit;
    const flash = s.flash > 0 ? 0.6 : 0;
    glow(ctx, s.x, s.y, s.r * (lit ? 3.4 : 2), lit ? theme.accent : theme.metal, lit ? 0.8 : 0.2);
    ctx.save();
    const grad = ctx.createRadialGradient(s.x - s.r * 0.35, s.y - s.r * 0.4, 2, s.x, s.y, s.r);
    grad.addColorStop(0, lit ? lighten(theme.accent, 0.55) : lighten(theme.metal, 0.2));
    grad.addColorStop(1, lit ? theme.accentDeep : darken(theme.metal, 0.45));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = lit ? lighten(theme.accent, 0.6) : withAlpha(theme.metalLight, 0.4);
    ctx.stroke();
    trackedText(ctx, s.label, s.x, s.y + 1, {
      font: `800 15px ${FONT.display}`,
      colour: lit ? '#ffffff' : withAlpha(theme.text, 0.75),
      align: 'center',
      tracking: 0,
      alpha: 1 - flash * 0.3,
    });
    ctx.restore();
  }
}

/** Pop bumpers: a lit skirt, a chrome cap, and a flash when they fire. */
export function paintBumpers(ctx, table, theme, time) {
  for (const b of table.bumpers) {
    const heat = Math.min(1, b.glow + (b.flash > 0 ? 1 : 0));
    const pulse = 0.5 + 0.5 * Math.sin(time * 8 + b.x * 0.1);
    ctx.save();
    // The shadow the bumper casts, so it stands off the floor.
    ctx.beginPath();
    ctx.ellipse(b.x + 3, b.y + 7, b.r * 1.18, b.r * 1.05, 0, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha('#000000', 0.5);
    ctx.fill();
    // The skirt: the ring of light a pop bumper fires from.
    const skirt = ctx.createRadialGradient(b.x, b.y, b.r * 0.5, b.x, b.y, b.r * 1.45);
    skirt.addColorStop(0, withAlpha(theme.hot, 0.55 + heat * 0.45));
    skirt.addColorStop(0.55, withAlpha(theme.accent, 0.35 + heat * 0.5));
    skirt.addColorStop(1, withAlpha(theme.accentDeep, 0.05));
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 1.45, 0, Math.PI * 2);
    ctx.fillStyle = skirt;
    ctx.fill();
    glow(ctx, b.x, b.y, b.r * 3.2, theme.hot, 0.2 + heat * 0.6 + pulse * 0.05);

    // The body: a white plastic ring with a dark lip, as a real bumper's skirt is.
    const ring = ctx.createRadialGradient(b.x - b.r * 0.25, b.y - b.r * 0.3, b.r * 0.5, b.x, b.y, b.r);
    ring.addColorStop(0, lighten(theme.metalLight, 0.35));
    ring.addColorStop(0.62, mix(theme.metal, theme.metalLight, 0.35));
    ring.addColorStop(0.9, darken(theme.metal, 0.55));
    ring.addColorStop(1, theme.edge);
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = ring;
    ctx.fill();
    // The lit skirt lamps around the ring.
    for (let i = 0; i < 10; i += 1) {
      const a = (Math.PI * 2 * i) / 10 + time * 0.3;
      const lx = b.x + Math.cos(a) * b.r * 0.82;
      const ly = b.y + Math.sin(a) * b.r * 0.82;
      ctx.beginPath();
      ctx.arc(lx, ly, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(heat > 0.1 ? theme.hot : theme.lampOff, heat > 0.1 ? 0.95 : 0.75);
      ctx.fill();
    }
    // The cap, which is what the ball actually strikes.
    const capR = b.r * 0.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y - b.r * 0.08, capR, 0, Math.PI * 2);
    const cap = ctx.createRadialGradient(b.x - capR * 0.35, b.y - b.r * 0.08 - capR * 0.45, 2, b.x, b.y - b.r * 0.08, capR);
    cap.addColorStop(0, '#ffffff');
    cap.addColorStop(0.5, mix(theme.hot, '#ffffff', 0.45));
    cap.addColorStop(0.85, theme.accent);
    cap.addColorStop(1, theme.accentDeep);
    ctx.fillStyle = cap;
    ctx.fill();
    // A last white rim when it fires.
    if (b.flash > 0) {
      ctx.globalAlpha = b.flash * 0.9;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 1.16, 0, Math.PI * 2);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

/** A ramp: its painted path, and the lit guide rails on either side of it. */
export function paintRamps(ctx, table, theme, time) {
  for (const ramp of table.ramps) {
    if (ramp.id === 'orbit') {
      // The orbit is a wire lane up the right side; paint it as a chrome channel.
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const draw = (width, colour) => {
        ctx.beginPath();
        ctx.moveTo(ramp.path[0].x, ramp.path[0].y);
        for (const p of ramp.path) ctx.lineTo(p.x, p.y);
        ctx.lineWidth = width;
        ctx.strokeStyle = colour;
        ctx.stroke();
      };
      draw(26, withAlpha('#000000', 0.35));
      ctx.setLineDash([5, 9]);
      draw(2, withAlpha(theme.metalLight, 0.42));
      ctx.setLineDash([]);
      draw(1.4, withAlpha(theme.metal, 0.55));
      ctx.restore();
      continue;
    }
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(ramp.path[0].x, ramp.path[0].y);
      for (const p of ramp.path) ctx.lineTo(p.x, p.y);
    };
    // A wire rail, drawn as the pair of guides a ball rides between, plus the shadow they cast.
    const width = ramp.width;
    const inset = width / 2;
    // The two guide wires, offset either side of the centreline.
    for (const side of [-1, 1]) {
      const offsetPath = ramp.path.map((p, index) => {
        const nxt = ramp.path[Math.min(ramp.path.length - 1, index + 1)];
        const prv = ramp.path[Math.max(0, index - 1)];
        const dx = nxt.x - prv.x;
        const dy = nxt.y - prv.y;
        const len = Math.hypot(dx, dy) || 1;
        return { x: p.x + (-dy / len) * inset * side, y: p.y + (dx / len) * inset * side };
      });
      const drawOffset = (lineWidth, colour, dy = 0) => {
        ctx.beginPath();
        ctx.moveTo(offsetPath[0].x, offsetPath[0].y + dy);
        for (const p of offsetPath) ctx.lineTo(p.x, p.y + dy);
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = colour;
        ctx.stroke();
      };
      drawOffset(5, withAlpha('#000000', 0.45), 4);
      drawOffset(4.5, mix(theme.metal, theme.edge, 0.35));
      drawOffset(1.6, withAlpha(theme.metalLight, 0.45 + ramp.glow * 0.45));
    }
    // The bed between the wires, lit only when the ramp is the shot.
    if (ramp.glow > 0.02) {
      trace();
      ctx.lineWidth = width;
      ctx.strokeStyle = withAlpha(theme.accent, 0.1 + ramp.glow * 0.22);
      ctx.stroke();
    }
    // The mouth: a hoop the ball enters through.
    const m = ramp.mouth;
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, m.r * 0.9, m.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(theme.edge, 0.9);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = withAlpha(theme.accent, 0.5 + ramp.glow * 0.5);
    ctx.stroke();
    ctx.restore();
  }
}

/** Saucers: a chrome well with a lit ring, the thing that starts a mode. */
export function paintSaucers(ctx, table, theme, time) {
  for (const s of table.sensors) {
    if (!s.holds) continue;
    const lit = !s.held;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
    ctx.save();
    const well = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r * 1.5);
    well.addColorStop(0, '#000000');
    well.addColorStop(0.7, darken(theme.edge, 0.2));
    well.addColorStop(1, withAlpha(theme.metal, 0.2));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = well;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = lit ? withAlpha(theme.accent, 0.55 + pulse * 0.45) : withAlpha(theme.metal, 0.4);
    ctx.stroke();
    if (lit) glow(ctx, s.x, s.y, s.r * 3.4, theme.accent, 0.2 + pulse * 0.3);
    // A ring of small lamps around the cup.
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI * 2 * i) / 8 + time * 0.4;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * (s.r + 9), s.y + Math.sin(a) * (s.r + 9), 2.4, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(lit ? theme.hot : theme.lampOff, lit ? 0.85 : 0.6);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Slingshots: a triangle of rubber between two posts, which flashes when it kicks. */
export function paintSlings(ctx, table, theme) {
  for (const s of table.slings) {
    const kick = s.glow;
    const mx = (s.ax + s.bx) / 2;
    const my = (s.ay + s.by) / 2;
    // The apex of the triangle: away from the face, toward the centre of the table.
    const nx = -s.nx * 30;
    const ny = -s.ny * 30;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(s.ax, s.ay);
    ctx.lineTo(s.bx, s.by);
    ctx.lineTo(mx + nx, my + ny);
    ctx.closePath();
    ctx.fillStyle = withAlpha('#000000', 0.45);
    ctx.save();
    ctx.translate(3, 5);
    ctx.fill();
    ctx.restore();
    // The body plate.
    const plate2 = ctx.createLinearGradient(s.ax, s.ay, s.bx, s.by);
    plate2.addColorStop(0, darken(theme.metal, 0.4));
    plate2.addColorStop(1, darken(theme.metal, 0.15));
    ctx.fillStyle = plate2;
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.metalLight, 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();
    // The rubber face, along the striking edge.
    ctx.beginPath();
    ctx.moveTo(s.ax, s.ay);
    ctx.lineTo(s.bx, s.by);
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.strokeStyle = kick > 0.1 ? lighten(theme.accent, 0.45) : mix(theme.accentDeep, theme.edge, 0.15);
    ctx.stroke();
    if (kick > 0.1) glow(ctx, mx, my, 70, theme.accent, kick * 0.65);
    // The posts at either end of the rubber.
    for (const [px, py] of [[s.ax, s.ay], [s.bx, s.by]]) {
      ctx.beginPath();
      ctx.arc(px, py, s.r + 1.5, 0, Math.PI * 2);
      const pg = ctx.createRadialGradient(px - 2, py - 3, 1, px, py, s.r + 1.5);
      pg.addColorStop(0, lighten(theme.metalLight, 0.15));
      pg.addColorStop(1, darken(theme.metal, 0.55));
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.strokeStyle = withAlpha(theme.metalLight, 0.4);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }
}

