/**
 * A tiny isometric drawing kit.
 *
 * Everything the seeded catalogue renders is built from four primitives —
 * box, upright cylinder, lying cylinder and sphere — projected into a true
 * 2:1 isometric view and shaded per face. Composing from primitives rather
 * than hand-drawing each product is what keeps 28 different objects looking
 * like they were lit by the same lamp.
 *
 * Axes: x goes down-right, y goes down-left, z goes straight up.
 */

export type P = readonly [number, number, number];

/** Project a 3D point to 2D. 0.866 = cos30, the standard isometric ratio. */
export function pt([x, y, z]: P): [number, number] {
  return [(x - y) * 0.866, (x + y) * 0.5 - z];
}

const d = (pts: P[]) => pts.map(pt).map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

/** Shade a hex colour by a factor: >1 lightens toward white, <1 darkens. */
export function shade(hex: string, factor: number): string {
  const n = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    const out = factor >= 1 ? v + (255 - v) * (factor - 1) : v * factor;
    return Math.max(0, Math.min(255, Math.round(out)));
  };
  return `#${[0, 1, 2].map((i) => n(i).toString(16).padStart(2, "0")).join("")}`;
}

/* One light source, up and to the left, for every object: the top face is
   brightest, the left face mid, the right face darkest. Consistency here is
   most of what makes a grid of these look like one set. */
export const TOP = 1.3;
export const LEFT = 0.82;
export const RIGHT = 0.6;

/**
 * An axis-aligned box with its base centred on the origin.
 * Only the three visible faces are drawn — the hidden three would just be
 * overdraw.
 */
export function box(
  w: number,
  dp: number,
  h: number,
  colour: string,
  o: { x?: number; y?: number; z?: number; top?: string } = {},
): string {
  const ox = o.x ?? 0, oy = o.y ?? 0, oz = o.z ?? 0;
  const X = w / 2, Y = dp / 2;
  const c = (x: number, y: number, z: number): P => [x + ox, y + oy, z + oz];

  const top: P[] = [c(-X, -Y, h), c(X, -Y, h), c(X, Y, h), c(-X, Y, h)];
  const left: P[] = [c(-X, Y, h), c(X, Y, h), c(X, Y, 0), c(-X, Y, 0)];
  const right: P[] = [c(X, -Y, h), c(X, Y, h), c(X, Y, 0), c(X, -Y, 0)];

  return (
    `<polygon points="${d(left)}" fill="${shade(colour, LEFT)}"/>` +
    `<polygon points="${d(right)}" fill="${shade(colour, RIGHT)}"/>` +
    `<polygon points="${d(top)}" fill="${o.top ?? shade(colour, TOP)}"/>`
  );
}

/** An upright cylinder: an ellipse lid over a shaded body. */
export function cylinder(
  r: number,
  h: number,
  colour: string,
  o: { x?: number; y?: number; z?: number; taper?: number } = {},
): string {
  const ox = o.x ?? 0, oy = o.y ?? 0, oz = o.z ?? 0;
  const taper = o.taper ?? 1;
  const [bx, by] = pt([ox, oy, oz]);
  const [tx, ty] = pt([ox, oy, oz + h]);
  const rx = r * 0.866 * 2, ry = r;
  const trx = rx * taper, tryy = ry * taper;

  return (
    `<path d="M${bx - rx} ${by} A${rx} ${ry} 0 0 0 ${bx + rx} ${by}
       L${tx + trx} ${ty} A${trx} ${tryy} 0 0 0 ${tx - trx} ${ty} Z"
       fill="${shade(colour, 0.72)}"/>` +
    `<path d="M${bx - rx} ${by} A${rx} ${ry} 0 0 1 ${bx + rx} ${by}
       L${tx + trx} ${ty} A${trx} ${tryy} 0 0 1 ${tx - trx} ${ty} Z"
       fill="${shade(colour, 0.72)}"/>` +
    `<ellipse cx="${tx}" cy="${ty}" rx="${trx}" ry="${tryy}" fill="${shade(colour, TOP)}"/>`
  );
}

/** A cylinder lying along the x axis — speakers, rolled mats, bottles. */
export function lying(
  r: number,
  len: number,
  colour: string,
  o: { x?: number; y?: number; z?: number } = {},
): string {
  const ox = o.x ?? 0, oy = o.y ?? 0, oz = o.z ?? 0;
  const [ax, ay] = pt([ox - len / 2, oy, oz + r]);
  const [bx, by] = pt([ox + len / 2, oy, oz + r]);
  const rx = r * 0.7, ry = r * 1.1;
  return (
    `<path d="M${ax} ${ay - ry} L${bx} ${by - ry} A${rx} ${ry} 0 0 1 ${bx} ${by + ry}
       L${ax} ${ay + ry} A${rx} ${ry} 0 0 1 ${ax} ${ay - ry} Z" fill="${shade(colour, 0.78)}"/>` +
    `<ellipse cx="${bx}" cy="${by}" rx="${rx}" ry="${ry}" fill="${shade(colour, TOP)}"/>`
  );
}

/** A sphere. The highlight sits up-left to match the box lighting. */
export function sphere(r: number, colour: string, o: { x?: number; y?: number; z?: number } = {}): string {
  const [cx, cy] = pt([o.x ?? 0, o.y ?? 0, (o.z ?? 0) + r]);
  const id = `s${Math.abs(Math.round(cx * 31 + cy * 17 + r))}`;
  return (
    `<defs><radialGradient id="${id}" cx="33%" cy="28%" r="78%">
       <stop offset="0%" stop-color="${shade(colour, 1.45)}"/>
       <stop offset="62%" stop-color="${colour}"/>
       <stop offset="100%" stop-color="${shade(colour, 0.6)}"/>
     </radialGradient></defs>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`
  );
}

/** The soft contact shadow every object sits on. */
export function groundShadow(rx: number, ry = rx * 0.42): string {
  return `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#0b1b16" opacity="0.13"/>`;
}
