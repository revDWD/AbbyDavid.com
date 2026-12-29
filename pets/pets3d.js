/* The four pets as smooth 3D models, for room3d.js. Nothing is downloaded: each body is worked out here from the
   measurements in PETS below. Rounded shapes are blended into one skin, painted from `coat`, and hung on bones.

   To change how a pet looks, edit its entry in PETS. Models face +x, y is up, +z is the pet's right-hand side,
   and all numbers are in room units (a pet is about 1.4 long). */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const rgb = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// Soft random bumps, so markings aren't ruler-straight.
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = v => v * v * (3 - 2 * v), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const row = (j, k) => mix(hash(X, Y + j, Z + k), hash(X + 1, Y + j, Z + k), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}

/* ---------- coats: the colour of a point on the standing pet ----------
   q = { x, y, z } on the body, n = how far the skin there faces up (-1 to 1), part = the nearest body part,
   h = the same point measured from the middle of the head, in head sizes. */
function jackCoat(q, n, part, h) {
  const black = rgb(0x29272b), white = rgb(0xe9e4dc), grey = rgb(0x99938f), r = noise(q.x * 14, q.y * 14, q.z * 14);
  let c = blend(black, rgb(0x3a3330), r * 0.45);
  if (part === "head" || part === "muzzle") {
    c = blend(c, grey, smooth(0.62, 1.15, h.x + r * 0.35) * smooth(0.25, -0.15, h.y) * 0.9);                  // greying muzzle
    c = blend(c, grey, 0.35 * smooth(0.3, 0.1, Math.hypot(h.y - 0.42, Math.abs(h.z) - 0.42)));                // and brows
  }
  if (part === "chest" || part === "neck") c = blend(c, white, smooth(0.13, 0.08, Math.abs(q.z) + r * 0.03) * smooth(0.36, 0.44, q.x) * smooth(0.8, 0.72, q.y) * smooth(0.42, 0.48, q.y));
  if (part === "paw") c = blend(c, grey, 0.25 * r);
  return c;
}
function albertCoat(q, n, part, h) {
  const orange = rgb(0xce8a50), deep = rgb(0xb06a34), white = rgb(0xf6f0e6), r = noise(q.x * 9, q.y * 9, q.z * 9);
  const ginger = blend(orange, deep, smooth(0.45, 0.8, 0.5 + 0.5 * Math.sin(q.x * 26 + r * 5)) * 0.45 + r * 0.2);
  if (part === "tail") return ginger;
  if (part === "head" || part === "muzzle") {                                            // ginger cap, white blaze and muzzle
    const cap = smooth(-0.12, 0.1, h.y + 0.5 * Math.max(0, Math.abs(h.z) - 0.45) - 0.55 * Math.max(0, h.x - 0.55) + (r - 0.5) * 0.25);
    const blaze = smooth(0.1, 0.2, Math.abs(h.z + 0.03) + Math.max(0, h.y - 0.35) * 0.45 - 0.02);
    return blend(white, ginger, cap * Math.max(blaze, smooth(0.35, 0.05, h.x)));
  }
  if (part === "neck") return blend(white, ginger, smooth(0.0, 0.35, n + (r - 0.5) * 0.4) * smooth(0.56, 0.46, q.x));
  if (part === "chest" || part === "body" || part === "hips") {
    const edge = mix(0.5, 0.62, smooth(0.0, 0.42, q.x)) + (r - 0.5) * 0.12;
    return blend(white, ginger, smooth(edge - 0.02, edge + 0.03, q.y));
  }
  if (part === "thigh") return blend(white, ginger, smooth(0.4, 0.47, q.y + (r - 0.5) * 0.1));
  return white;
}
// Tabby: dark bands around the body, legs and tail, an "M" on the forehead, a pale chin.
const tabby = ({ base, warm, dark, pale, warmth, bands, strength }) => {
  [base, warm, dark, pale] = [base, warm, dark, pale].map(rgb);
  return (q, n, part, h) => {
    const r = noise(q.x * 8, q.y * 8, q.z * 8), tick = noise(q.x * 38, q.y * 38, q.z * 38), wave = v => smooth(0.55, 0.85, 0.5 + 0.5 * Math.sin(v));
    let c = blend(base, warm, clamp(warmth * (0.4 + r), 0, 1)), s = 0;
    if (part === "head" || part === "muzzle") {
      s = wave(h.z * 21 + Math.PI / 2) * smooth(0.15, 0.45, h.y) * smooth(0.95, 0.6, h.x) * 0.9;                 // forehead lines
      s = Math.max(s, wave(h.y * 14 + h.x * 5) * smooth(0.5, 0.75, Math.abs(h.z)) * smooth(0.3, 0, h.y) * 0.65);  // cheek lines
      c = blend(c, pale, 0.55 * smooth(0.24, 0.12, Math.hypot(h.y - 0.1, (Math.abs(h.z) - 0.43) * 0.8)) * smooth(0.3, 0.6, h.x));
      c = blend(c, warm, 0.7 * smooth(0.2, 0.08, Math.abs(h.z)) * smooth(0.7, 0.95, h.x) * smooth(-0.2, 0, h.y));
      c = blend(c, pale, smooth(-0.12, -0.32, h.y) * smooth(0.45, 0.75, h.x));
    } else if (part === "tail") s = wave(q.x * 42);
    else if (part === "leg" || part === "paw") s = wave(q.y * 48 + r * 2) * 0.85;
    else {
      s = wave(q.x * bands + (q.y - 0.55) * 5 * Math.sign(q.x - 0.05) + r * 3.4) * smooth(0.36, 0.52, q.y);
      s = Math.max(s, smooth(0.07, 0.03, Math.abs(q.z)) * smooth(0.4, 0.8, n));                                   // line along the spine
      c = blend(c, pale, 0.45 * smooth(-0.35, -0.8, n));
    }
    return blend(blend(c, dark, s * strength), dark, tick * 0.22);
  };
};

/* ---------- measurements ---------- */
export const PETS = {
  jack: {
    size: 0.9, girth: [0.165, 0.15, 0.19], wide: 0.95, leg: 0.8, neck: 0.115, head: 0.2, headWide: 1, muzzle: { long: 0.21, from: 0.105, to: 0.068, wide: 0.9, low: 0.05 }, cheeks: 0,
    tail: { r: [0.045, 0.028], up: [-0.35, -0.3, -0.35, -0.35, -0.3] },
    ears: { long: 0.37, wide: 0.135, tilt: 0.95, turn: 0.35, at: [-0.12, 0.62, 0.62], big: true, back: 0x29272b, inside: 0x6e4d4a },
    // He has one eye, his right. The other is closed.
    eyes: { r: 0.048, at: [0.72, 0.16, 0.5], iris: 0x3a2418, pupil: 0x0c0a0c, slit: 1.6, gleam: 0xbfd8f2, only: 1, lid: 0x77706f }, nose: { color: 0x0f0e10, r: 0.042 }, coat: jackCoat
  },
  albert: {
    size: 1, girth: [0.2, 0.205, 0.2], wide: 1, leg: 1, neck: 0.15, head: 0.215, headWide: 1.1, muzzle: { long: 0.085, from: 0.1, to: 0.072, wide: 1.35, low: 0.07 }, cheeks: 0.09,
    tail: { r: [0.055, 0.045], up: [-0.75, -0.45, -0.2, 0.15, 0.35] },
    ears: { long: 0.2, wide: 0.105, tilt: 0.42, turn: 0.35, at: [-0.05, 0.7, 0.55], back: 0xce8a50, inside: 0xe9b3a4 },
    eyes: { r: 0.056, at: [0.74, 0.1, 0.46], iris: 0x9a9c6c, pupil: 0x14120f, slit: 0.95, gleam: 0xffffff }, nose: { color: 0xe39a92, r: 0.026 }, coat: albertCoat
  },
  elda: {
    size: 0.96, girth: [0.17, 0.155, 0.17], wide: 0.88, leg: 0.86, neck: 0.12, head: 0.19, headWide: 1.04, muzzle: { long: 0.075, from: 0.085, to: 0.062, wide: 1.25, low: 0.055 }, cheeks: 0.055,
    tail: { r: [0.045, 0.035], up: [-0.6, -0.5, -0.25, 0.1, 0.4] },
    ears: { long: 0.21, wide: 0.1, tilt: 0.36, turn: 0.35, at: [-0.05, 0.72, 0.52], back: 0x6e6252, inside: 0xc9a99a },
    eyes: { r: 0.056, at: [0.74, 0.1, 0.46], iris: 0x9f977f, pupil: 0x14120f, slit: 0.95, gleam: 0xffffff }, nose: { color: 0x9a5c4c, r: 0.024 },   // eye colour not known: kept neutral
    coat: tabby({ base: 0x7f7260, warm: 0x937050, dark: 0x332b25, pale: 0xcabca6, warmth: 0.35, bands: 56, strength: 0.8 })
  },
  svetlana: {
    size: 1.03, girth: [0.255, 0.27, 0.225], wide: 1.12, leg: 1.12, neck: 0.18, head: 0.225, headWide: 1.16, muzzle: { long: 0.07, from: 0.1, to: 0.078, wide: 1.35, low: 0.065 }, cheeks: 0.105,
    tail: { r: [0.065, 0.05], up: [-0.55, -0.45, -0.25, 0.1, 0.35] },
    ears: { long: 0.2, wide: 0.11, tilt: 0.42, turn: 0.3, at: [-0.05, 0.7, 0.6], back: 0x6f5435, inside: 0xd3ab9a },
    eyes: { r: 0.056, at: [0.75, 0.08, 0.46], iris: 0x9db083, pupil: 0x14120f, slit: 0.95, gleam: 0xffffff }, nose: { color: 0xa85f43, r: 0.026 },
    coat: tabby({ base: 0x7d6241, warm: 0x966c3c, dark: 0x382818, pale: 0xd6c3a0, warmth: 0.7, bands: 46, strength: 0.42 })
  }
};

/* ---------- skeleton of the standing pet: name, parent, x, y, z ---------- */
const TAIL = 6, HEAD = [0.6, 0.97];
const BONES = [["pelvis", null, -0.36, 0.56, 0], ["spine", "pelvis", 0, 0.6, 0], ["chest", "spine", 0.28, 0.57, 0], ["neck", "chest", 0.38, 0.66, 0], ["head", "neck", 0.54, 0.88, 0], ["ear-", "head", 0, 0, 0], ["ear+", "head", 0, 0, 0]];
for (let i = 0; i < TAIL; i++) BONES.push(["tail" + i, i ? "tail" + (i - 1) : "pelvis", -0.52 - i * 0.125, 0.63, 0]);
for (const s of ["-", "+"]) {
  const z = s === "+" ? 1 : -1;
  BONES.push(["arm" + s, "chest", 0.3, 0.5, z * 0.115], ["fore" + s, "arm" + s, 0.255, 0.33, z * 0.115], ["hand" + s, "fore" + s, 0.29, 0.085, z * 0.115]);
  BONES.push(["thigh" + s, "pelvis", -0.37, 0.5, z * 0.12], ["shin" + s, "thigh" + s, -0.27, 0.31, z * 0.13], ["foot" + s, "shin" + s, -0.42, 0.085, z * 0.13]);
}
const INDEX = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

// The body as tapered capsules: [bone, part, from, to, radius from, radius to, width, how softly it joins].
function shapes(d) {
  const [hip, belly, chest] = d.girth, L = d.leg, R = d.head, m = d.muzzle, out = [
    ["pelvis", "hips", [-0.4, 0.57, 0], [-0.2, 0.57, 0], hip * 0.92, hip, d.wide, 0.1], ["spine", "body", [-0.2, 0.57, 0], [0.12, 0.56, 0], hip, belly, d.wide, 0.1],
    ["chest", "chest", [0.12, 0.56, 0], [0.33, 0.58, 0], belly * 0.98, chest, d.wide, 0.1], ["neck", "neck", [0.38, 0.65, 0], [0.54, 0.88, 0], d.neck * 1.12, d.neck, 1, 0.1],
    ["head", "head", [HEAD[0] - 0.02, HEAD[1] + 0.01, 0], [HEAD[0] + 0.03, HEAD[1], 0], R, R * 0.95, d.headWide, 0.05],
    ["head", "muzzle", [HEAD[0] + R * 0.55, HEAD[1] - m.low, 0], [HEAD[0] + R * 0.62 + m.long, HEAD[1] - m.low - 0.012, 0], m.from, m.to, m.wide, 0.05]
  ];
  if (d.cheeks) for (const s of [-1, 1]) out.push(["head", "head", [HEAD[0] + 0.04, HEAD[1] - 0.075, s * R * 0.62], [HEAD[0] + 0.07, HEAD[1] - 0.085, s * R * 0.5], d.cheeks, d.cheeks * 0.9, 1, 0.07]);
  for (let i = 0; i < TAIL; i++) { const r = k => mix(d.tail.r[0], d.tail.r[1], k / TAIL); out.push(["tail" + i, "tail", [-0.52 - i * 0.125, 0.63, 0], [-0.52 - (i + 1) * 0.125, 0.63, 0], r(i), r(i + 1), 1, i ? 0.02 : 0.06]); }
  for (const [k, s] of [["-", -1], ["+", 1]]) {
    const z = s * 0.115, h = s * 0.13;
    out.push(["arm" + k, "chest", [0.3, 0.52, z * 0.9], [0.255, 0.33, z], 0.115 * L, 0.07 * L, 1, 0.06], ["fore" + k, "leg", [0.255, 0.33, z], [0.29, 0.085, z], 0.066 * L, 0.05 * L, 1, 0.03], ["hand" + k, "paw", [0.295, 0.058, z], [0.365, 0.05, z], 0.058 * L, 0.055 * L, 1.1, 0.03]);
    out.push(["thigh" + k, "thigh", [-0.37, 0.5, h * 0.85], [-0.28, 0.33, h], 0.155 * L, 0.095 * L, 1, 0.06], ["shin" + k, "leg", [-0.275, 0.31, h], [-0.42, 0.19, h], 0.08 * L, 0.05 * L, 1, 0.04], ["shin" + k, "leg", [-0.42, 0.19, h], [-0.42, 0.085, h], 0.05 * L, 0.047 * L, 1, 0.03], ["foot" + k, "paw", [-0.41, 0.056, h], [-0.325, 0.05, h], 0.056 * L, 0.054 * L, 1.1, 0.03]);
  }
  return out.map(([bone, part, a, b, ra, rb, wide, soft]) => { const v = [b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / wide]; return { bone: INDEX[bone], part, a, v, vv: v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1, ra, rb, wide, soft }; });
}
function reach(s, x, y, z) {                                       // distance from a point to one capsule
  x -= s.a[0]; y -= s.a[1]; z = (z - s.a[2]) / s.wide;
  const t = clamp((x * s.v[0] + y * s.v[1] + z * s.v[2]) / s.vv, 0, 1);
  return (Math.hypot(x - s.v[0] * t, y - s.v[1] * t, z - s.v[2] * t) - s.ra - (s.rb - s.ra) * t) * Math.min(1, s.wide);
}

// Wraps one skin around all the shapes ("surface nets": a point in every small cube the surface passes through).
function skin(d, step) {
  const list = shapes(d), field = (x, y, z) => {
    let v = 9;
    for (const s of list) { const e = reach(s, x, y, z), k = Math.max(s.soft - Math.abs(v - e), 0) / s.soft; v = Math.min(v, e) - k * k * s.soft * 0.25; }
    return v;
  };
  const lo = [-1.38, -0.05, -0.42], n = [Math.ceil(2.42 / step), Math.ceil(1.32 / step), Math.ceil(0.84 / step)].map(v => Math.ceil(v / 4) * 4 + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k), val = new Float32Array(n[0] * n[1] * n[2]).fill(1);
  for (let k = 0; k < n[2]; k += 4) for (let j = 0; j < n[1]; j += 4) for (let i = 0; i < n[0]; i += 4) {      // skip blocks nowhere near the skin
    if (Math.abs(field(lo[0] + (i + 1.5) * step, lo[1] + (j + 1.5) * step, lo[2] + (k + 1.5) * step)) > step * 4.2) { continue; }
    for (let c = k; c < Math.min(k + 4, n[2]); c++) for (let b = j; b < Math.min(j + 4, n[1]); b++) for (let a = i; a < Math.min(i + 4, n[0]); a++) val[at(a, b, c)] = field(lo[0] + a * step, lo[1] + b * step, lo[2] + c * step);
  }
  const pos = [], idx = [], cell = new Int32Array(val.length).fill(-1), D = [1, n[0], n[0] * n[1]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const o = at(i, j, k); let inside = 0;
    for (let c = 0; c < 8; c++) if (val[o + (c & 1) + (c >> 1 & 1) * D[1] + (c >> 2) * D[2]] < 0) inside++;
    if (!inside || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let c = 0; c < 8; c++) for (let e = 0; e < 3; e++) {
      if (c >> e & 1) continue;
      const p = o + (c & 1) + (c >> 1 & 1) * D[1] + (c >> 2) * D[2], u = val[p], w = val[p + D[e]];
      if (u < 0 === w < 0) continue;
      const t = u / (u - w); sx += (c & 1) + (e === 0 ? t : 0); sy += (c >> 1 & 1) + (e === 1 ? t : 0); sz += (c >> 2) + (e === 2 ? t : 0); m++;
    }
    cell[o] = pos.length / 3; pos.push(lo[0] + (i + sx / m) * step, lo[1] + (j + sy / m) * step, lo[2] + (k + sz / m) * step);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const o = at(i, j, k);
    for (let e = 0; e < 3; e++) {
      const inA = val[o] < 0, inB = val[o + D[e]] < 0; if (inA === inB) continue;
      const u = D[(e + 1) % 3], w = D[(e + 2) % 3], q = [cell[o], cell[o - u], cell[o - u - w], cell[o - w]];
      if (q.some(v => v < 0)) continue;
      if (inA) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const normal = [], color = [], bones = [], weights = [], h = 0.006;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    let a = field(x + h, y, z) - field(x - h, y, z), b = field(x, y + h, z) - field(x, y - h, z), c = field(x, y, z + h) - field(x, y, z - h);
    const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; normal.push(a, b, c);
    const pull = new Map(); let near = 9, part = "";
    for (const s of list) { const e = Math.max(reach(s, x, y, z), 0); if (reach(s, x, y, z) < near) { near = reach(s, x, y, z); part = s.part; } const w = (0.02 / (e + 0.02)) ** 3; if (w > (pull.get(s.bone) || 0)) pull.set(s.bone, w); }
    const top = [...pull].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((t, w) => t + w[1], 0);
    for (let k = 0; k < 4; k++) { bones.push(top[k] ? top[k][0] : 0); weights.push(top[k] ? top[k][1] / sum : 0); }
    color.push(...d.coat({ x, y, z }, b, part, { x: (x - HEAD[0]) / d.head, y: (y - HEAD[1]) / d.head, z: z / d.head }));
  }
  return { pos, normal, color, bones, weights, idx };
}

export function buildPet(T, id, step = 0.026) {
  const d = PETS[id], g = skin(d, step), R = d.head;
  const headAt = ([x, y, z], s = 1) => new T.Vector3(HEAD[0] + x * R, HEAD[1] + y * R, z * R * s * d.headWide);
  // Ears: a squashed ball pulled into shape, cupped forward, pink or dark inside.
  const earAt = {};
  for (const [k, s] of [["-", -1], ["+", 1]]) {
    const e = d.ears, ball = new T.SphereGeometry(1, 20, 14), p = ball.attributes.position, base = headAt(e.at, s), paint = [], back = rgb(e.back), inner = rgb(e.inside);
    earAt["ear" + k] = base;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 1) / 2, a = Math.atan2(p.getX(i), p.getZ(i)), cs = Math.cos(a), sn = Math.sin(a);
      const w = e.wide * (t > 0.999 || t < 0.001 ? 0 : e.big ? (t < 0.4 ? mix(0.62, 1, smooth(0, 0.4, t)) : Math.cos((t - 0.4) / 0.6 * 1.5) ** 0.75) : (1 - t) ** 0.8 * (1 - 0.18 * t) + 0.07);
      p.setXYZ(i, sn * 0.022 + cs * cs * w * (e.big ? 0.35 : 0.45) - 0.02, (t - 0.12) * e.long, cs * w);
      const pink = smooth(0.25, 0.5, sn) * smooth(0.93, 0.8, t); paint.push(...blend(back, inner, pink));
    }
    ball.computeVertexNormals(); ball.rotateY(-s * e.turn); ball.rotateX(s * e.tilt); ball.translate(base.x, base.y, base.z);
    append(ball, paint, INDEX["ear" + k]);
  }
  { // nose
    const m = d.muzzle, ball = new T.SphereGeometry(d.nose.r, 10, 8), c = rgb(d.nose.color); ball.scale(0.8, 0.8, 1.15);
    ball.translate(HEAD[0] + R * 0.62 + m.long + m.to * 0.82, HEAD[1] - m.low + m.to * 0.42, 0); append(ball, Array.from({ length: ball.attributes.position.count }, () => c).flat(), INDEX.head);
  }
  if (!d.eyes.only) for (const s of [-1, 1]) {   // the cats' small curved mouths
    const m = d.muzzle, arc = new T.TorusGeometry(0.02, 0.0045, 5, 8, 2.4), c = rgb(0x5a3a30); arc.rotateZ(Math.PI + 0.37); arc.rotateY(Math.PI / 2 - s * 0.35);
    arc.translate(HEAD[0] + R * 0.62 + m.long + m.to * 0.9, HEAD[1] - m.low - m.to * 0.12, s * 0.019); append(arc, Array.from({ length: arc.attributes.position.count }, () => c).flat(), INDEX.head);
  }
  function append(geo, paint, bone) {
    const from = g.pos.length / 3, p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) { g.pos.push(p.getX(i), p.getY(i), p.getZ(i)); g.normal.push(n.getX(i), n.getY(i), n.getZ(i)); g.bones.push(bone, 0, 0, 0); g.weights.push(1, 0, 0, 0); }
    g.color.push(...paint); for (const i of geo.index.array) g.idx.push(from + i); geo.dispose();
  }

  const geo = new T.BufferGeometry(), f32 = (a, n) => new T.Float32BufferAttribute(a, n);
  geo.setAttribute("position", f32(g.pos, 3)); geo.setAttribute("normal", f32(g.normal, 3)); geo.setAttribute("color", f32(g.color, 3));
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(g.bones, 4)); geo.setAttribute("skinWeight", f32(g.weights, 4)); geo.setIndex(g.idx);
  const mesh = new T.SkinnedMesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;

  const rest = {}, bone = {};
  const list = BONES.map(([name, parent, x, y, z]) => {
    const b = new T.Bone(), at = earAt[name] || new T.Vector3(x, y, z); rest[name] = at; bone[name] = b; b.rotation.order = "YZX";
    b.position.copy(at); if (parent) { b.position.sub(rest[parent]); bone[parent].add(b); } return b;
  });
  const root = new T.Group(), body = new T.Group(); root.add(body); body.scale.setScalar(d.size); body.add(bone.pelvis, mesh);
  root.updateMatrixWorld(true); mesh.bind(new T.Skeleton(list));

  // Eyes sit on the head bone. Closing one flattens it to a line.
  const eyes = [], e = d.eyes, shine = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 }), gleam = new T.MeshBasicMaterial({ color: e.gleam });
  for (const s of [-1, 1]) {
    const p = headAt(e.at, s).sub(rest.head), hold = new T.Group(); hold.position.copy(p); hold.rotation.set(0, -s * 0.5, 0.05); bone.head.add(hold);
    const lid = new T.Mesh(new T.TorusGeometry(e.r * 0.75, 0.008, 6, 12, 2.2), new T.MeshStandardMaterial({ color: e.lid || 0x3b2a22, roughness: 0.9 }));
    lid.rotation.set(0, Math.PI / 2, 0); lid.rotateZ(Math.PI + 0.47); lid.position.set(0.034, 0.02, 0); hold.add(lid);
    if (e.only && e.only !== s) continue;
    lid.visible = false;
    const ball = new T.SphereGeometry(e.r, 24, 18), q = ball.attributes.position, c = [], iris = rgb(e.iris), dark = rgb(e.pupil);
    for (let i = 0; i < q.count; i++) { const y = q.getY(i) / e.r, z = q.getZ(i) / e.r, a = Math.hypot(y, z); c.push(...blend(blend(dark, iris, smooth(0.4, 0.5, Math.hypot(y * 0.85, z / e.slit))), dark, q.getX(i) < 0 ? 1 : smooth(0.82, 0.94, a))); }
    ball.setAttribute("color", f32(c, 3)); const eye = new T.Mesh(ball, shine); hold.add(eye); eyes.push({ eye, lid });
    const dot = new T.Mesh(new T.SphereGeometry(e.r * 0.2, 8, 6), gleam); dot.position.set(e.r * 0.86, e.r * 0.42, e.r * 0.3); eye.add(dot);
  }
  return { id, def: d, root, body, mesh, bone, rest, eyes, now: null, step: 0, stretch: 0 };
}

/* ---------- moving ----------
   A pose says where the hips are, how the back bends, and where the paws go; the legs then bend to fit.
   Angles are in radians. tilt: nose-up; curl: sideways bend, for sleeping in a ring. */
const POSES = {
  stand: { x: -0.36, y: 0.56, hips: 0, back: 0, chest: 0, neck: 0, head: 0, curl: 0, hand: [0.29, 0.085], foot: [-0.42, 0.085], tail: 1, wrap: 0.05 },
  sit: { x: -0.2, y: 0.235, hips: 0.72, back: 0.12, chest: 0.02, neck: -0.42, head: -0.4, curl: 0, hand: [0.22, 0.085], foot: [0.0, 0.08], tail: 0, wrap: 0.5, drop: -0.6 },
  lie: { x: -0.33, y: 0.225, hips: 0.02, back: 0.03, chest: 0.08, neck: 0.05, head: -0.08, curl: 0, hand: [0.5, 0.06], foot: [-0.17, 0.06], tail: 0, wrap: 0.42, drop: 0.16 },
  sleep: { x: -0.2, y: 0.2, hips: 0, back: -0.02, chest: -0.05, neck: -0.75, head: 0.15, curl: 0.72, hand: [0.33, 0.06], foot: [-0.12, 0.06], tail: 0, wrap: -0.62, drop: 0.12 },
  happy: { x: -0.36, y: 0.56, hips: 0.04, back: 0.04, chest: 0.05, neck: 0.12, head: 0.12, curl: 0, hand: [0.29, 0.085], foot: [-0.42, 0.085], tail: 1.15, wrap: 0 },
  eat: { x: -0.36, y: 0.54, hips: -0.06, back: -0.08, chest: -0.1, neck: -1.15, head: 0.2, curl: 0, hand: [0.27, 0.085], foot: [-0.42, 0.085], tail: 0.5, wrap: 0.1 },
  stretch: { x: -0.36, y: 0.6, hips: -0.36, back: 0.02, chest: 0.12, neck: 0.55, head: 0.25, curl: 0, hand: [0.6, 0.06], foot: [-0.42, 0.085], tail: 1.2, wrap: 0 },
  leap: { x: -0.36, y: 0.56, hips: 0.3, back: 0, chest: 0.05, neck: -0.05, head: -0.1, curl: 0, hand: [0.55, 0.3], foot: [-0.62, 0.2], tail: 0.4, wrap: 0 },
  arch: { x: -0.36, y: 0.63, hips: -0.17, back: 0.02, chest: 0.12, neck: 0.12, head: 0.1, curl: 0, hand: [0.29, 0.085], foot: [-0.42, 0.085], tail: 1.25, wrap: 0 },
  roll: { x: -0.33, y: 0.23, hips: 0, back: 0.05, chest: 0.02, neck: -0.12, head: -0.1, curl: 0.12, hand: [0.36, 0.05], foot: [-0.12, 0.02], tail: 0, wrap: 0.3, drop: 0.1, roll: 1 },
  stalk: { x: -0.36, y: 0.43, hips: -0.13, back: 0, chest: 0.04, neck: -0.12, head: 0.12, curl: 0, hand: [0.38, 0.075], foot: [-0.34, 0.08], tail: 0.35, wrap: 0.1 },
  reach: { x: -0.2, y: 0.27, hips: 0.98, back: 0.12, chest: 0.04, neck: -0.5, head: -0.35, curl: 0, hand: [0.46, 0.92], foot: [0.02, 0.08], tail: 0, wrap: 0.5, drop: -0.85 }
};
const turned = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/* what: { pose, dt, time (s), moved (distance walked since last frame), look (sideways) and lift (up) for the head,
   wag (0-1), blink, side (1 or -1: which way to curl up), calm (no idle movement), seed, lean (how far to tip toward the hand stroking it, either way) } */
export function movePet(m, what) {
  const P = POSES[what.pose] || POSES.stand, d = m.def, t = what.time + what.seed * 10, k = m.now && !what.calm ? 1 - Math.exp(-what.dt * (what.pose === "leap" ? 14 : 7)) : 1;
  if (!m.now) m.now = { hand: [0, 0], foot: [0, 0], look: 0, lift: 0, walk: 0, shut: 0 };
  const c = m.now, ease = (key, v, q = k) => { c[key] = c[key] === undefined ? v : c[key] + (v - c[key]) * q; };
  for (const key of ["x", "y", "hips", "back", "chest", "neck", "head", "curl", "tail", "wrap"]) ease(key, P[key]);
  ease("drop", P.drop || 0); ease("roll", P.roll || 0, k * 0.7); ease("lean", what.lean || 0); ease("look", what.look, k * 0.8); ease("lift", what.lift, k * 0.8); ease("walk", what.moved > 0 ? 1 : 0);
  for (const key of ["hand", "foot"]) for (const i of [0, 1]) c[key][i] += (P[key][i] - c[key][i]) * k;
  ease("shut", what.blink ? 1 : 0, what.calm ? 1 : 0.6);
  const side = what.side || 1, curl = c.curl * side;
  const alive = what.calm ? 0 : 1, breath = Math.sin(t * (what.pose === "sleep" ? 1.5 : 2.3)) * alive;
  m.step = (m.step + what.moved / d.size / 0.62) % 1;

  const b = m.bone, r = m.rest, bob = c.walk * Math.sin(m.step * Math.PI * 4) * 0.012;
  b.pelvis.position.set(c.x, c.y + bob, 0);
  const hips = c.hips + c.walk * Math.sin(m.step * Math.PI * 4 + 1) * 0.02, back = c.back + breath * 0.008, chest = c.chest;
  // Rolling over turns the whole body about its middle, belly toward us.
  const over = -2.45 * c.roll * side + c.lean + (what.pose === "roll" ? Math.sin(t * 2.2) * 0.09 * alive : 0), mid = 0.25 * d.size * c.roll;
  m.body.rotation.x = over; m.body.position.set(0, mid * (1 - Math.cos(over)), -mid * Math.sin(over));
  const sway = c.walk * Math.sin(m.step * Math.PI * 2) * 0.06 + (what.pose === "stalk" ? Math.sin(t * 15) * 0.055 * alive : 0);
  b.pelvis.rotation.set(0, sway - curl * 0.5, hips); b.spine.rotation.set(0, -sway + curl, back); b.chest.rotation.set(0, -sway + curl, chest);
  b.spine.scale.set(1, 1 + breath * 0.012, 1 + breath * 0.016); b.chest.scale.set(1, 1 / (1 + breath * 0.012), 1 / (1 + breath * 0.016));
  b.neck.rotation.set(0, sway * 0.5 + curl * 0.9 + c.look * 0.45, c.neck + c.lift * 0.4); b.head.rotation.set(0, curl * 0.3 + c.look * 0.55, c.head + c.lift * 0.6 - bob * 2);

  // Legs: find where each joint is, then bend the two bones so the paw lands on its mark.
  const S = turned(r.spine.x - r.pelvis.x, r.spine.y - r.pelvis.y, hips), C = turned(r.chest.x - r.spine.x, r.chest.y - r.spine.y, hips + back);
  const joint = { arm: [c.x + S[0] + C[0], c.y + bob + S[1] + C[1], hips + back + chest, "chest"], thigh: [c.x, c.y + bob, hips, "pelvis"] };
  for (const [upper, lower, end, mark, bend, late] of [["arm", "fore", "hand", c.hand, -1, 0.25], ["thigh", "shin", "foot", c.foot, 1, 0]]) for (const [s, half] of [["-", 0], ["+", 0.5]]) {
    const [jx, jy, tilt, parent] = joint[upper], o = turned(r[upper + s].x - r[parent].x, r[upper + s].y - r[parent].y, tilt), hx = jx + o[0], hy = jy + o[1];
    const ph = (m.step + half + late) % 1, down = ph < 0.6, sw = down ? 0.5 - ph / 0.6 : -0.5 + smooth(0, 1, (ph - 0.6) / 0.4);
    const air = down ? 0 : Math.sin((ph - 0.6) / 0.4 * Math.PI), tx = mark[0] + c.walk * sw * 0.34, ty = mark[1] + c.walk * air * 0.09 + (what.pose === "reach" && mark === c.hand ? Math.sin(t * 9 + half * 6) * 0.1 * alive : 0);
    const ux = r[lower + s].x - r[upper + s].x, uy = r[lower + s].y - r[upper + s].y, lx = r[end + s].x - r[lower + s].x, ly = r[end + s].y - r[lower + s].y;
    const A = Math.hypot(ux, uy), B = Math.hypot(lx, ly), far = Math.hypot(tx - hx, ty - hy), grow = clamp(far / (A + B) / 0.995, 1, 1.35), a = A * grow, q = B * grow, D = clamp(far, Math.abs(a - q) + 0.02, (a + q) * 0.998);
    const aim = Math.atan2(ty - hy, tx - hx), open = Math.acos(clamp((a * a + D * D - q * q) / (2 * a * D), -1, 1)), ua = aim + bend * open;
    const kx = hx + Math.cos(ua) * a, ky = hy + Math.sin(ua) * a, la = Math.atan2(ty - ky, tx - kx), ur = ua - Math.atan2(uy, ux), lr = la - Math.atan2(ly, lx);
    b[upper + s].rotation.z = ur - tilt; b[lower + s].rotation.z = lr - ur; b[end + s].rotation.z = -lr - c.walk * air * 0.7 - (what.pose === "leap" ? 0.8 : 0);
    b[lower + s].position.set(ux * grow, uy * grow, b[lower + s].position.z); b[end + s].position.set(lx * grow, ly * grow, b[end + s].position.z);
  }
  // Tail: carried up when standing, laid along the floor and round the body otherwise.
  for (let i = 0; i < TAIL; i++) {
    const swing = Math.sin(t * (what.wag ? 13 : 1.1) - i * 0.6) * (what.wag ? 0.22 * what.wag : 0.07) * alive * (what.pose === "sleep" ? 0.15 : 1);
    b["tail" + i].rotation.set(0, c.wrap * side * (i ? 1 : 0.5) + swing, (d.tail.up[i] ?? 0.2) * c.tail + (i ? 0 : c.drop) + (i === 1 ? -0.7 * c.drop * (c.drop > 0 ? 1 : 0) : 0));
  }
  const flick = alive && (t * 0.37 % 1) > 0.965 ? Math.sin(t * 40) * 0.18 : 0;
  b["ear-"].rotation.set(flick, 0, 0); b["ear+"].rotation.set((t * 0.29 % 1) > 0.97 ? flick : 0, 0, 0);
  for (const { eye, lid } of m.eyes) { eye.scale.y = mix(1, 0.15, c.shut); eye.visible = c.shut < 0.8; lid.visible = !eye.visible; }
}
