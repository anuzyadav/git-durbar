// Developed by Anuz Yadav, https://www.instagram.com/anuzz_yadu/
//
// Builds the architecture. Everything is made of coloured quads that are merged into two
// meshes, one for solid things and one for things that glow, so a whole city needs two draw calls.

import { BufferAttribute, BufferGeometry, Color } from '../vendor/three.js';

const colours = new Map();
const rgb = hex => {
  if (!colours.has(hex)) colours.set(hex, new Color(hex));
  return colours.get(hex);
};

export class Mason {
  constructor() {
    this.position = [];
    this.colour = [];
    this.x = this.y = this.z = 0;
  }

  at(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }

  /** Corners run anticlockwise when seen from outside. `low` tints the first two corners. */
  quad(a, b, c, d, hex, shade = 1, low = shade) {
    const k = rgb(hex);
    for (const [p, s] of [[a, low], [b, low], [c, shade], [a, low], [c, shade], [d, shade]]) {
      this.position.push(p[0] + this.x, p[1] + this.y, p[2] + this.z);
      this.colour.push(k.r * s, k.g * s, k.b * s);
    }
  }

  /** A box standing on y. `taper` narrows the top; `top` darkens the walls towards the top. */
  box(cx, y, cz, w, h, d, hex, { taper = 1, top = 1, low = 1 } = {}) {
    const [a, b] = [w / 2, d / 2], [e, f] = [a * taper, b * taper], t = y + h;
    const p = (x, yy, z) => [cx + x, yy, cz + z];
    this.quad(p(-a, y, b), p(a, y, b), p(e, t, f), p(-e, t, f), hex, top, low);
    this.quad(p(a, y, b), p(a, y, -b), p(e, t, -f), p(e, t, f), hex, top, low);
    this.quad(p(a, y, -b), p(-a, y, -b), p(-e, t, -f), p(e, t, -f), hex, top, low);
    this.quad(p(-a, y, -b), p(-a, y, b), p(-e, t, f), p(-e, t, -f), hex, top, low);
    this.quad(p(-e, t, f), p(e, t, f), p(e, t, -f), p(-e, t, -f), hex);
  }

  /** Calls `draw` once for each of the four sides, turning every quad to face that way. */
  sides(draw) {
    const quad = this.quad;
    for (let i = 0; i < 4; i++) {
      const c = [1, 0, -1, 0][i], s = [0, 1, 0, -1][i];
      const turn = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
      this.quad = (a, b, cc, d, ...rest) => quad.call(this, turn(a), turn(b), turn(cc), turn(d), ...rest);
      draw(i);
    }
    this.quad = quad;
  }

  /** A pagoda roof: shallow at the eaves, steep at the top, with corners that turn up. */
  roof(y, wide, narrow, h, hex, trim) {
    const COLUMNS = 14, ROWS = 5;
    const point = (u, v) => {
      const half = wide + (narrow - wide) * v;
      const corner = Math.abs(u) ** 5 * (1 - v) ** 3;
      const out = half * (1 + corner * 0.05);
      return [u * out, y + h * v ** 1.55 + corner * wide * 0.13, out];
    };
    this.sides(() => {
      for (let i = 0; i < COLUMNS; i++) {
        const u0 = (i / COLUMNS) * 2 - 1, u1 = ((i + 1) / COLUMNS) * 2 - 1;
        const tile = i % 2 ? 1.08 : 0.86;
        for (let j = 0; j < ROWS; j++) {
          const v0 = j / ROWS, v1 = (j + 1) / ROWS;
          this.quad(point(u0, v0), point(u1, v0), point(u1, v1), point(u0, v1), hex, tile * (0.84 + 0.2 * v1), tile * (0.84 + 0.2 * v0));
        }
        const [a, b] = [point(u0, 0), point(u1, 0)];
        const drop = ([px, py, pz], n) => [px, py - n, pz];
        this.quad(drop(a, wide * 0.035), drop(b, wide * 0.035), b, a, trim);
        const inner = [narrow * 1.35 * u1, y - wide * 0.1, narrow * 1.35], inner0 = [narrow * 1.35 * u0, inner[1], inner[2]];
        this.quad(inner0, inner, drop(b, wide * 0.035), drop(a, wide * 0.035), '#4a2716', 0.75, 0.5);
      }
    });
  }

  mesh() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.colour), 3));
    g.computeVertexNormals();
    return g;
  }
}

const BRICK = '#a5482f', WOOD = '#54301c', CARVED = '#7a4a28', STONE = '#b4a693', GOLD = '#e2a93b';
const TILE = '#8a4a36', LIT = '#ffb45a';

/** Raises one temple and returns the heights that other things need. */
export function buildTemple(solid, glow, lamps, t) {
  solid.at(t.x, 0, t.z);
  glow.at(t.x, 0, t.z);
  const base = 1.15 + t.roofs * 0.28;       // half the width of the ground floor
  let y = 0;

  // Stepped plinth: more stars, more steps.
  for (let i = 0; i < t.steps; i++) {
    const half = base + 0.75 + (t.steps - 1 - i) * 0.55;
    solid.box(0, y, 0, half * 2, 0.4, half * 2, i % 2 ? '#a8573c' : '#9a4b34', { low: 0.7 });
    solid.box(0, y + 0.4, 0, half * 2 + 0.12, 0.09, half * 2 + 0.12, STONE);
    // A stone stairway climbs the front.
    for (let s = 0; s < 3; s++) solid.box(0, y, half + 0.36 - s * 0.13, 1.1, 0.16 * (s + 1), 0.14, STONE, { low: 0.8 });
    y += 0.49;
  }
  const edge = base + 0.62, floor = y;

  // Butter lamps burn along the top step of temples that were worked on lately.
  for (let i = 0; i < t.lamps; i++) {
    const side = i % 4, along = ((Math.floor(i / 4) + 0.5) / (t.lamps / 4)) * 2 - 1;
    const p = [[along * edge * 0.8, edge], [edge, along * edge * 0.8], [along * edge * 0.8, -edge], [-edge, along * edge * 0.8]][side];
    solid.box(p[0], floor, p[1], 0.13, 0.08, 0.13, GOLD, { taper: 1.25 });
    lamps.push(t.x + p[0], floor + 0.17, t.z + p[1]);
  }

  const lit = t.days < 730;
  let half = base;
  for (let i = 0; i < t.roofs; i++) {
    const h = (i ? 0.82 : 1.5) * (1 - i * 0.05);
    solid.box(0, y, 0, half * 2, h, half * 2, BRICK, { top: 0.62, low: 1.05 });
    solid.box(0, y, 0, half * 2 + 0.08, 0.1, half * 2 + 0.08, STONE);
    solid.box(0, y + h - 0.16, 0, half * 2 + 0.12, 0.16, half * 2 + 0.12, CARVED);
    const top = y + h, eave = half * 1.86 + 0.12;
    solid.sides(side => {
      const f = half + 0.02;
      const panel = (m, cx, cy, w, hh, out, hex, s = 1) =>
        m.quad([cx - w, cy, f + out], [cx + w, cy, f + out], [cx + w, cy + hh, f + out], [cx - w, cy + hh, f + out], hex, s);
      if (i === 0) {
        // Doorway in front, with a carved frame, and a window on each side of it.
        panel(solid, 0, y + 0.02, 0.44, 1.14, 0.03, CARVED);
        panel(solid, 0, y + 0.06, 0.29, 0.98, 0.05, '#26140c');
      }
      const windows = i === 0 ? [-half * 0.68, half * 0.68] : [-half * 0.5, 0, half * 0.5];
      for (const cx of windows) {
        const w = i === 0 ? 0.2 : 0.15, hh = i === 0 ? 0.5 : 0.36, wy = y + (i === 0 ? 0.52 : 0.22);
        panel(solid, cx, wy - 0.07, w + 0.09, hh + 0.14, 0.03, WOOD);
        if (!lit) panel(solid, cx, wy, w, hh, 0.05, '#20120b');
        for (const bar of [-0.34, 0.34]) panel(solid, cx + bar * w, wy, 0.018, hh, 0.07, WOOD);
      }
      // Struts lean out from the wall and carry the eaves.
      for (const at of [-0.86, -0.3, 0.3, 0.86]) {
        const sx = at * half, ex = at * eave * 0.72, s = 0.05;
        solid.quad([sx - s, top - 0.52, f], [sx + s, top - 0.52, f], [ex + s, top + 0.02, eave * 0.74], [ex - s, top + 0.02, eave * 0.74], GOLD, 0.75, 0.55);
      }
    });
    if (lit) {
      glow.sides(side => {
        const f = half + 0.02;
        const pane = (cx, cy, w, hh, out, hex) => glow.quad([cx - w, cy, f + out], [cx + w, cy, f + out], [cx + w, cy + hh, f + out], [cx - w, cy + hh, f + out], hex, 0.75, 1.1);
        if (i === 0 && side === 0) pane(0, y + 0.06, 0.25, 0.94, 0.06, LIT);
        for (const cx of i === 0 ? [-half * 0.68, half * 0.68] : [-half * 0.5, 0, half * 0.5]) {
          const w = i === 0 ? 0.2 : 0.15;
          pane(cx, y + (i === 0 ? 0.52 : 0.22), w, i === 0 ? 0.5 : 0.36, 0.05, LIT);
        }
      });
    }
    const next = half * 0.72, last = i === t.roofs - 1, rise = 0.62 + half * (last ? 0.62 : 0.34);
    solid.roof(top, eave, last ? 0.12 : next * 0.98, rise, t.golden ? '#d79a2b' : TILE, t.golden ? '#ffd977' : GOLD);
    if (i === 0) {
      // A cloth in the colour of the main language hangs from the first roof.
      const z = eave * 0.9, w = 0.3;
      {
        solid.quad([-w, top - 1.02, z], [w, top - 1.02, z], [w, top - 0.05, z], [-w, top - 0.05, z], t.colour, 1, 0.86);
        solid.quad([w, top - 1.02, z], [-w, top - 1.02, z], [-w, top - 0.05, z], [w, top - 0.05, z], t.colour, 0.7);
      }
    }
    y = top + (last ? rise : rise * 0.8);
    half = next;
  }
  // The gajur, a golden finial.
  solid.box(0, y - 0.1, 0, 0.34, 0.14, 0.34, GOLD);
  solid.box(0, y + 0.04, 0, 0.16, 0.26, 0.16, GOLD, { taper: 1.7 });
  solid.box(0, y + 0.3, 0, 0.27, 0.42, 0.27, '#ffd36b', { taper: 0.08 });
  return { height: y + 0.7, floor };
}

/** Brick houses close the square, as they do in the old towns of the valley. */
export function buildHouses(solid, glow, radius, dice) {
  const ring = radius + 8, count = Math.round((2 * Math.PI * ring) / 5.2);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    if (Math.abs(Math.sin(angle / 2 - Math.PI / 4)) < 0.06) continue; // The street that leads in.
    const far = ring + dice() * 2.4, w = 4.2 + dice() * 1.2, floors = 2 + Math.floor(dice() * 3);
    const c = Math.cos(angle), s = Math.sin(angle);
    const face = ([x, y, z]) => [-z * c - x * s, y, -z * s + x * c];
    const wrap = m => {
      const quad = Mason.prototype.quad;
      m.at(c * far, 0, s * far);
      m.quad = (a, b, cc, d, ...rest) => quad.call(m, face(a), face(b), face(cc), face(d), ...rest);
    };
    wrap(solid); wrap(glow);
    const h = floors * 1.75, tone = ['#93432d', '#a3543a', '#8b4a38', '#b0694a', '#9c5a44'][Math.floor(dice() * 5)];
    solid.box(0, 0, 0, w, h, 4, tone, { low: 0.72 });
    solid.box(0, h, 0, w + 0.9, 0.12, 5, WOOD);
    solid.quad([-w / 2 - 0.45, h + 0.12, 2.5], [w / 2 + 0.45, h + 0.12, 2.5], [w / 2 + 0.45, h + 1.35, 0], [-w / 2 - 0.45, h + 1.35, 0], TILE);
    solid.quad([w / 2 + 0.45, h + 0.12, -2.5], [-w / 2 - 0.45, h + 0.12, -2.5], [-w / 2 - 0.45, h + 1.35, 0], [w / 2 + 0.45, h + 1.35, 0], TILE, 0.8);
    for (let f = 0; f < floors; f++) {
      for (let n = -1; n <= 1; n++) {
        const x = n * w * 0.3, y = f * 1.75 + 0.55, on = dice() < 0.42;
        solid.quad([x - 0.38, y - 0.1, 2.02], [x + 0.38, y - 0.1, 2.02], [x + 0.38, y + 1, 2.02], [x - 0.38, y + 1, 2.02], WOOD);
        (on ? glow : solid).quad([x - 0.27, y, 2.04], [x + 0.27, y, 2.04], [x + 0.27, y + 0.88, 2.04], [x - 0.27, y + 0.88, 2.04], on ? '#ffa94d' : '#22140d', on ? 0.4 + dice() * 0.5 : 1);
      }
    }
    delete solid.quad; delete glow.quad;
  }
}

/** The pillar in the middle carries the owner's portrait, where a king would kneel. */
export function buildPillar(solid) {
  solid.at(0, 0, 0);
  for (let i = 0; i < 3; i++) solid.box(0, i * 0.3, 0, 3 - i * 0.7, 0.3, 3 - i * 0.7, i % 2 ? '#a89a88' : STONE, { low: 0.8 });
  solid.box(0, 0.9, 0, 0.72, 5, 0.72, '#a99b88', { taper: 0.8, low: 0.85 });
  solid.box(0, 5.9, 0, 0.7, 0.35, 0.7, STONE, { taper: 1.9 });
  solid.box(0, 6.25, 0, 1.5, 0.18, 1.5, GOLD);
}
