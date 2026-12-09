// Drawing helpers the painter uses everywhere: capsules, rounded plates, glow halos, gradients and
// text with a chosen weight and tracking. Nothing here knows about pinball; it is the brush kit.

/** Fill a capsule (a line with round ends) from a to b. */
export function capsule(ctx, ax, ay, bx, by, r) {
  ctx.beginPath();
  ctx.lineCap = 'round';
  ctx.lineWidth = r * 2;
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

/** A rounded rectangle path. */
export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** Fill and stroke a rounded plate: the shape of every panel, lamp housing and button. */
export function plate(ctx, x, y, w, h, r, fill, stroke, lineWidth = 2) {
  roundRect(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

/** A soft circular glow at (x, y): `radius` out, `colour` at `strength`. */
export function glow(ctx, x, y, radius, colour, strength = 1) {
  if (strength <= 0.01 || radius <= 0) return;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, withAlpha(colour, 0.85 * strength));
  grad.addColorStop(0.45, withAlpha(colour, 0.34 * strength));
  grad.addColorStop(1, withAlpha(colour, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** Text with explicit tracking, which canvas does not offer natively. */
export function trackedText(ctx, text, x, y, { font, colour, align = 'left', tracking = 0, alpha = 1 }) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.globalAlpha = alpha;
  ctx.textBaseline = 'middle';
  if (tracking === 0) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.restore();
    return measure(ctx, text, font);
  }
  const chars = [...text];
  let total = 0;
  const widths = chars.map((ch) => {
    const width = ctx.measureText(ch).width + tracking;
    total += width;
    return width;
  });
  total -= tracking;
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i];
  }
  ctx.restore();
  return total;
}

/** How wide `text` is in `font`. */
export function measure(ctx, text, font) {
  ctx.save();
  ctx.font = font;
  const width = ctx.measureText(text).width;
  ctx.restore();
  return width;
}

/** `#rrggbb` at `alpha`. */
export function withAlpha(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

/** Blend two `#rrggbb` colours: `t` 0 gives a, 1 gives b. */
export function mix(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const r = Math.round(ca.r + (cb.r - ca.r) * t);
  const g = Math.round(ca.g + (cb.g - ca.g) * t);
  const bl = Math.round(ca.b + (cb.b - ca.b) * t);
  return `rgb(${r},${g},${bl})`;
}

/** Brighten a hex colour by `amount` (0..1). */
export function lighten(hex, amount) {
  return mix(hex, '#ffffff', amount);
}

/** Darken a hex colour by `amount` (0..1). */
export function darken(hex, amount) {
  return mix(hex, '#000000', amount);
}

function hexToRgb(hex) {
  if (hex.startsWith('rgb')) {
    const [r, g, b] = hex.replace(/[^0-9,]/g, '').split(',').map(Number);
    return { r, g, b };
  }
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0,
  };
}

/** A 1px-free hairline: a filled rect, so it stays crisp at any transform. */
export function hairline(ctx, x, y, w, h, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

/** The score, padded to a fixed width and set in tabular cells like a backglass display. */
export function digits(ctx, value, x, y, size, colour, align = 'right') {
  const text = Math.max(0, Math.floor(value)).toLocaleString('en-US');
  ctx.save();
  ctx.font = `700 ${size}px "Liberation Mono", "DejaVu Sans Mono", monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  ctx.restore();
}
