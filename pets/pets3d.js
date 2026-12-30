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

/* ---------- the golden coat ----------
   Each point's own colour decides how deep or pale its gold is, so the markings still show. */
const GOLDS = [[0, rgb(0x4a2a05)], [0.3, rgb(0x7d4f0a)], [0.62, rgb(0xbd851c)], [1, rgb(0xeac35a)]];
function gilded(color, keep) {
  const out = color.slice();
  for (let i = 0; i < color.length; i += 3) {
    if (keep.has(i / 3)) continue;
    const t = 0.3 + 0.7 * clamp((Math.pow(0.21 * color[i] + 0.72 * color[i + 1] + 0.07 * color[i + 2], 0.42) - 0.48) * 1.2 + 0.52, 0, 1), k = GOLDS.findIndex(g => g[0] >= t) || 1, a = GOLDS[k - 1], b = GOLDS[k];
    const c = blend(a[1], b[1], (t - a[0]) / (b[0] - a[0])); out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2];
  }
  return out;
}
/* Teaches a coat's material to turn to gold. There is nothing for metal to reflect here, so the shine is made up:
   a bright band where it would catch the ceiling, a pale rim, and now and then a slow glint.
   Returns { gold (0 to 1, sweeping from nose to tail), time (s, or below 0 for no glint), light (how lit the room is) }. */
export function goldSkin(material) {
  const u = { gold: { value: 0 }, time: { value: -1 }, light: { value: 1 } };
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uGold: u.gold, uTime: u.time, uLight: u.light });
    sh.vertexShader = "attribute vec3 gild;\nvarying vec3 vGild;\nvarying vec3 vRest;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvGild = gild; vRest = position;");
    sh.fragmentShader = "varying vec3 vGild;\nvarying vec3 vRest;\nuniform float uGold;\nuniform float uTime;\nuniform float uLight;\n" + sh.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        float front = mix(1.25, -1.7, uGold), gold = uGold <= 0.0 ? 0.0 : smoothstep(front - 0.12, front + 0.12, vRest.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vGild, gold);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, gold);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.72, gold);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        if (gold > 0.0) {
          vec3 eyeward = normalize(vViewPosition), mirror = reflect(-eyeward, normal);
          float high = smoothstep(-0.25, 0.85, mirror.y), band = pow(max(0.0, 1.0 - abs(mirror.y - 0.42) * 2.6), 2.0), low = max(0.0, 1.0 - abs(mirror.y + 0.45) * 3.0), side = pow(max(0.0, 1.0 - abs(mirror.x + 0.55) * 2.2), 2.0), rim = pow(1.0 - clamp(dot(normal, eyeward), 0.0, 1.0), 3.0);
          float along = vRest.x + vRest.y * 0.6, at = uTime < 0.0 ? 9.0 : fract(uTime / 7.0) * 8.0 - 2.0;
          // what a gold thing would mirror: a dim floor, a warm glow off the rug, a bright window to one side
          vec3 shine = vGild * (0.02 + 0.16 * high * high + 0.55 * band + 0.22 * low + 0.35 * side) + vec3(1.0, 0.78, 0.38) * (0.22 * rim + 0.14 * band * side) * (0.2 + vGild.r);
          shine += vec3(1.0, 0.9, 0.6) * 0.55 * exp(-pow((along - at) * 7.0, 2.0));
          float edge = uGold < 1.0 ? exp(-pow((vRest.x - front) * 6.0, 2.0)) : 0.0;
          totalEmissiveRadiance += (shine * gold + vec3(1.0, 0.75, 0.25) * edge * 0.8) * uLight;
        }`);
  };
  return u;
}

/* ---------- measurements ---------- */
export const PETS = {
  jack: {
    pads: 0x2a2526, size: 0.9, girth: [0.165, 0.15, 0.19], wide: 0.95, leg: 0.8, neck: 0.115, head: 0.2, headWide: 1, muzzle: { long: 0.21, from: 0.105, to: 0.068, wide: 0.9, low: 0.05 }, cheeks: 0,
    tail: { r: [0.045, 0.028], up: [-0.35, -0.3, -0.35, -0.35, -0.3] },
    ears: { long: 0.37, wide: 0.135, tilt: 0.95, turn: 0.35, at: [-0.12, 0.62, 0.62], big: true, back: 0x29272b, inside: 0x6e4d4a },
    // He has one eye, his right. The other is closed.
    eyes: { r: 0.048, at: [0.72, 0.16, 0.5], iris: 0x3a2418, pupil: 0x0c0a0c, slit: 1.6, gleam: 0xbfd8f2, only: 1, lid: 0x77706f }, nose: { color: 0x0f0e10, r: 0.042 }, coat: jackCoat
  },
  albert: {
    pads: 0xe0a19a, size: 1, girth: [0.2, 0.205, 0.2], wide: 1, leg: 1, neck: 0.15, head: 0.215, headWide: 1.1, muzzle: { long: 0.085, from: 0.1, to: 0.072, wide: 1.35, low: 0.07 }, cheeks: 0.09,
    tail: { r: [0.055, 0.045], up: [-0.75, -0.45, -0.2, 0.15, 0.35] },
    ears: { long: 0.2, wide: 0.105, tilt: 0.42, turn: 0.35, at: [-0.05, 0.7, 0.55], back: 0xce8a50, inside: 0xe9b3a4 },
    eyes: { r: 0.056, at: [0.74, 0.1, 0.46], iris: 0x9a9c6c, pupil: 0x14120f, slit: 0.95, gleam: 0xffffff }, nose: { color: 0xe39a92, r: 0.026 }, coat: albertCoat
  },
  elda: {
    pads: 0x5e463e, size: 0.96, girth: [0.17, 0.155, 0.17], wide: 0.88, leg: 0.86, neck: 0.12, head: 0.19, headWide: 1.04, muzzle: { long: 0.075, from: 0.085, to: 0.062, wide: 1.25, low: 0.055 }, cheeks: 0.055,
    tail: { r: [0.045, 0.035], up: [-0.6, -0.5, -0.25, 0.1, 0.4] },
    ears: { long: 0.21, wide: 0.1, tilt: 0.36, turn: 0.35, at: [-0.05, 0.72, 0.52], back: 0x6e6252, inside: 0xc9a99a },
    eyes: { r: 0.056, at: [0.74, 0.1, 0.46], iris: 0x9f977f, pupil: 0x14120f, slit: 0.95, gleam: 0xffffff }, nose: { color: 0x9a5c4c, r: 0.024 },   // eye colour not known: kept neutral
    coat: tabby({ base: 0x7f7260, warm: 0x937050, dark: 0x332b25, pale: 0xcabca6, warmth: 0.35, bands: 56, strength: 0.8 })
  },
  svetlana: {
    pads: 0x7a5146, size: 1.03, girth: [0.255, 0.27, 0.225], wide: 1.12, leg: 1.12, neck: 0.18, head: 0.225, headWide: 1.16, muzzle: { long: 0.07, from: 0.1, to: 0.078, wide: 1.35, low: 0.065 }, cheeks: 0.105,
    tail: { r: [0.065, 0.05], up: [-0.55, -0.45, -0.25, 0.1, 0.35] },
    ears: { long: 0.2, wide: 0.11, tilt: 0.42, turn: 0.3, at: [-0.05, 0.7, 0.6], back: 0x6f5435, inside: 0xd3ab9a },
    eyes: { r: 0.056, at: [0.75, 0.08, 0.46], iris: 0x9db083, pupil: 0x14120f, slit: 0.95, gleam: 0xffffff }, nose: { color: 0xa85f43, r: 0.026 },
    coat: tabby({ base: 0x7d6241, warm: 0x966c3c, dark: 0x382818, pale: 0xd6c3a0, warmth: 0.7, bands: 46, strength: 0.42 })
  }
};

/* ---------- skeleton of the standing pet: name, parent, x, y, z ---------- */
const TAIL = 6, HEAD = [0.6, 0.97];
const BONES = [["pelvis", null, -0.36, 0.56, 0], ["spine", "pelvis", 0, 0.6, 0], ["chest", "spine", 0.28, 0.57, 0], ["neck", "chest", 0.38, 0.66, 0], ["head", "neck", 0.54, 0.88, 0], ["jaw", "head", 0, 0, 0], ["tongue", "jaw", 0, 0, 0]];
for (const s of ["-", "+"]) for (const n of ["ear", "lid", "low"]) BONES.push([n + s, "head", 0, 0, 0]);     // placed by buildPet
for (let i = 0; i < TAIL; i++) BONES.push(["tail" + i, i ? "tail" + (i - 1) : "pelvis", -0.52 - i * 0.125, 0.63, 0]);
for (const s of ["-", "+"]) {
  const z = s === "+" ? 1 : -1;
  BONES.push(["arm" + s, "chest", 0.3, 0.5, z * 0.115], ["fore" + s, "arm" + s, 0.255, 0.33, z * 0.115], ["hand" + s, "fore" + s, 0.29, 0.085, z * 0.115]);
  BONES.push(["thigh" + s, "pelvis", -0.37, 0.5, z * 0.13], ["shin" + s, "thigh" + s, -0.27, 0.31, z * 0.13], ["foot" + s, "shin" + s, -0.42, 0.085, z * 0.13]);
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
    out.push(["arm" + k, "chest", [0.3, 0.52, z * 0.9], [0.255, 0.33, z], 0.115 * L, 0.07 * L, 1, 0.06], ["fore" + k, "leg", [0.255, 0.33, z], [0.29, 0.085, z], 0.066 * L, 0.05 * L, 1, 0.03], ["hand" + k, "paw", [0.295, 0.058 * L, z], [0.365, 0.055 * L, z], 0.058 * L, 0.055 * L, 1.1, 0.03]);
    out.push(["thigh" + k, "thigh", [-0.37, 0.5, h * 0.85], [-0.28, 0.33, h], 0.155 * L, 0.095 * L, 1, 0.06], ["shin" + k, "leg", [-0.275, 0.31, h], [-0.42, 0.19, h], 0.08 * L, 0.05 * L, 1, 0.04], ["shin" + k, "leg", [-0.42, 0.19, h], [-0.42, 0.085, h], 0.05 * L, 0.047 * L, 1, 0.03], ["foot" + k, "paw", [-0.41, 0.056 * L, h], [-0.325, 0.054 * L, h], 0.056 * L, 0.054 * L, 1.1, 0.03]);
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
    let [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    let a = field(x + h, y, z) - field(x - h, y, z), b = field(x, y + h, z) - field(x, y - h, z), c = field(x, y, z + h) - field(x, y, z - h);
    const l = Math.hypot(a, b, c) || 1, off = clamp(field(x, y, z), -0.01, 0.01); a /= l; b /= l; c /= l; normal.push(a, b, c);
    pos[i] = x -= a * off; pos[i + 1] = y -= b * off; pos[i + 2] = z -= c * off;                                // onto the exact surface: no facets up close
    const pull = new Map(); let near = 9, part = "";
    for (const s of list) { const e = Math.max(reach(s, x, y, z), 0); if (reach(s, x, y, z) < near) { near = reach(s, x, y, z); part = s.part; } const w = (0.02 / (e + 0.02)) ** 3; if (w > (pull.get(s.bone) || 0)) pull.set(s.bone, w); }
    const top = [...pull].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((t, w) => t + w[1], 0);
    for (let k = 0; k < 4; k++) { bones.push(top[k] ? top[k][0] : 0); weights.push(top[k] ? top[k][1] / sum : 0); }
    color.push(...d.coat({ x, y, z }, b, part, { x: (x - HEAD[0]) / d.head, y: (y - HEAD[1]) / d.head, z: z / d.head }));
  }
  return { pos, normal, color, bones, weights, idx, field };
}

/* Cuts the mouth into the finished skin, so the jaw can open. `lip(x, z)` is the height of the mouth line and `corner`
   how far back it runs. Points under the line follow the jaw; both cut edges are closed off inside with a dark lining. */
function cutMouth(g, lip, corner, end) {
  const { pos, normal, color, bones, weights } = g, over = i => pos[i * 3 + 1] - lip(pos[i * 3], pos[i * 3 + 2]), idx = [], made = new Map(), rims = [[], []];
  const count = pos.length / 3, high = Array.from({ length: count }, (_, i) => over(i));
  const jawed = i => {                                                 // hand a point's share of the head over to the jaw
    const w = smooth(corner - 0.005, corner + 0.05, pos[i * 3]); if (!w) return;
    const k = bones.indexOf(INDEX.head, i * 4), own = weights[k] + weights[i * 4 + 3]; if (k < 0 || k > i * 4 + 2) return;     // the fourth, weakest pull makes way
    weights[k] = own * (1 - w); weights[i * 4 + 3] = own * w; bones[i * 4 + 3] = INDEX.jaw;
  };
  const copy = (a, b, t) => {
    const n = pos.length / 3;
    for (const [list, size] of [[pos, 3], [normal, 3], [color, 3]]) for (let k = 0; k < size; k++) list.push(mix(list[a * size + k], list[b * size + k], t));
    const from = t < 0.5 ? a : b; for (let k = 0; k < 4; k++) { bones.push(bones[from * 4 + k]); weights.push(weights[from * 4 + k]); } return n;
  };
  const split = (a, b) => {                                            // the two points, upper and lower, where an edge meets the line
    if (a > b) [a, b] = [b, a]; const key = a * 1e6 + b; if (made.has(key)) return made.get(key);
    const t = high[a] / (high[a] - high[b]), ok = mix(pos[a * 3], pos[b * 3], t) > corner, pair = ok ? [copy(a, b, t), copy(a, b, t)] : null; made.set(key, pair); return pair;
  };
  for (let i = 0; i < g.idx.length; i += 3) {
    const t = [g.idx[i], g.idx[i + 1], g.idx[i + 2]], up = t.map(v => high[v] >= 0), n = up[0] + up[1] + up[2];
    if (n === 0 || n === 3 || t.every(v => pos[v * 3] < corner)) { idx.push(...t); continue; }
    const one = up.indexOf(n === 1), a = t[one], b = t[(one + 1) % 3], c = t[(one + 2) % 3], p = split(a, b), q = split(c, a), A = n === 1 ? 0 : 1, B = 1 - A;
    if (p && q) { idx.push(a, p[A], q[A], p[B], b, c, p[B], c, q[B]); rims[A].push([q[A], p[A]]); rims[B].push([p[B], q[B]]); }
    else if (p) idx.push(a, p[0], c, p[0], b, c); else if (q) idx.push(a, b, q[0], b, c, q[0]); else idx.push(...t);
  }
  const lower = new Set(rims[1].flat());
  for (let i = 0; i < count; i++) if (high[i] < 0 && pos[i * 3] > corner - 0.01) jawed(i);
  lower.forEach(jawed);
  // The lining: a dark cone behind each lip, joined across the back.
  const dark = rgb(0x6b2f33), deep = rgb(0x2c1013), y = lip(corner, 0);
  const point = (from, c, x, py, z) => { const n = pos.length / 3; g.keep.add(n); if (from >= 0) { copy(from, from, 0); color.splice(n * 3, 3, ...c); } else { pos.push(x, py, z); normal.push(1, 0, 0); color.push(...c); bones.push(INDEX.head, 0, 0, 0); weights.push(1, 0, 0, 0); } return n; };
  rims.forEach((list, k) => {
    const tip = point(-1, deep, corner - 0.02, y + (k ? -0.035 : 0.04), 0), twin = new Map(), v = i => { if (!twin.has(i)) { const n = point(i, dark); normal.splice(n * 3, 3, 0.3, k ? 0.95 : -0.95, 0); twin.set(i, n); } return twin.get(i); };
    let l = -1, r = -1; for (const e of list) for (const i of e) { if (l < 0 || pos[i * 3 + 2] < pos[l * 3 + 2]) l = i; if (r < 0 || pos[i * 3 + 2] > pos[r * 3 + 2]) r = i; }
    for (const [a, b] of list) idx.push(v(a), v(b), tip);
    if (l >= 0) { const a = v(l), b = v(r); if (k) idx.push(b, a, tip); else idx.push(a, b, tip); }
  });
  { // a dark curtain down the middle, so that one can't see in at one side and out at the other
    const far = end - 0.012, q = [[corner - 0.02, y + 0.03], [far, y + 0.012], [corner - 0.02, y - 0.03], [far, y - 0.02]].map(([x, h], i) => { const n = point(-1, deep, x, h, 0); if (i > 1) bones[n * 4] = i === 3 ? INDEX.jaw : INDEX.head; return n; });
    idx.push(q[0], q[1], q[2], q[1], q[3], q[2], q[0], q[2], q[1], q[1], q[2], q[3]);
  }
  g.idx = idx;
}

export function buildPet(T, id, step = 0.026) {
  const d = PETS[id], g = skin(d, step), R = d.head, m = d.muzzle, cat = !d.eyes.only, TAU = Math.PI * 2;
  const headAt = ([x, y, z], s = 1) => new T.Vector3(HEAD[0] + x * R, HEAD[1] + y * R, z * R * s * d.headWide);
  const tint = (x, y, z, part, n = 0) => d.coat({ x, y, z }, n, part, { x: (x - HEAD[0]) / R, y: (y - HEAD[1]) / R, z: z / R });
  const plain = (geo, c) => Array.from({ length: geo.attributes.position.count }, () => c).flat();
  const at = {};                                                                          // where the small bones sit
  // The mouth: a line round the muzzle, dipping either side of the middle on the cats.
  const tip = HEAD[0] + R * 0.62 + m.long, corner = cat ? tip - m.from * 0.32 : tip - m.long * 0.62, low = HEAD[1] - m.low - m.to * (cat ? 0.17 : 0.2);
  const lip = (x, z) => low + (cat ? 0.012 * Math.max(0, 1 - Math.abs(z) / 0.02) + 0.16 * Math.max(0, Math.abs(z) - 0.03) : 0.1 * (tip - x));
  g.keep = new Set();
  cutMouth(g, lip, corner, tip + m.to); at.jaw = new T.Vector3(cat ? HEAD[0] + R * 0.45 : HEAD[0] + R * 0.6, low + 0.005, 0); at.tongue = new T.Vector3(corner, low - 0.01, 0);
  // Out from inside the muzzle to its surface, in direction a, at the height of the mouth line.
  const onLip = a => { let l = 0, h = 0.4; const c = Math.cos(a), s = Math.sin(a), x = corner - 0.02; for (let i = 0; i < 16; i++) { const v = (l + h) / 2; if (g.field(x + c * v, lip(x + c * v, s * v), s * v) < 0) l = v; else h = v; } return new T.Vector3(x + c * l, lip(x + c * l, s * l), s * l); };
  const line = (points, r, c) => { const t = new T.TubeGeometry(new T.CatmullRomCurve3(points), points.length * 2, r, 5); append(t, plain(t, rgb(c)), INDEX.head, true); };
  if (cat) line([-0.46, -0.36, -0.26, -0.17, -0.09, 0, 0.09, 0.17, 0.26, 0.36, 0.46].map(onLip), 0.0038, 0x5a3a30);
  else line([-0.42, -0.34, -0.25, -0.15, 0, 0.15, 0.25, 0.34, 0.42].map(onLip), 0.004, 0x0f0e10);
  { // tongue, and two small teeth
    const long = tip + m.to - corner - 0.03, ball = new T.SphereGeometry(1, 14, 10), p = ball.attributes.position, wide = cat ? 0.026 : 0.03;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, corner + (x + 1) / 2 * long, low + 0.004 + y * 0.009 - (y > 0 ? 0.005 * Math.exp(-z * z * 30) : 0), z * wide * (0.75 + 0.25 * x)); }
    ball.computeVertexNormals(); append(ball, plain(ball, rgb(0xd97b7e)), INDEX.tongue, true);
    for (const s of [-1, 1]) { const t = new T.CylinderGeometry(0.0065, 0.001, 0.03, 7); t.translate(tip + m.to * 0.52, low - 0.006, s * m.to * (cat ? 0.42 : 0.5)); append(t, plain(t, rgb(0xf4ecdc)), INDEX.head, true); }
  }
  // Ears: a squashed ball pulled into shape, cupped forward, pink or dark inside, thin at the rim.
  for (const [k, s] of [["-", -1], ["+", 1]]) {
    const e = d.ears, ball = new T.SphereGeometry(1, 24, 18), p = ball.attributes.position, base = headAt(e.at, s), paint = [], back = rgb(e.back), inner = rgb(e.inside);
    at["ear" + k] = base;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 1) / 2, a = Math.atan2(p.getX(i), p.getZ(i)), cs = Math.cos(a), sn = Math.sin(a), round = Math.sqrt(Math.min(1, (1 - t) * 14));
      const w = e.wide * (e.big ? (t < 0.4 ? mix(0.62, 1, smooth(0, 0.4, t)) : Math.max(0, Math.cos((t - 0.4) / 0.6 * 1.5708)) ** 0.7) : ((1 - t) ** 0.85 * (1 + 0.16 * t) + 0.1) * round) * (t < 0.001 ? 0 : 1);
      const thick = mix(0.034, 0.009, smooth(0, 0.8, t)) * (sn > 0 ? 1 - 0.9 * cs * cs : 1), cup = e.big ? 0.42 : 0.5;
      p.setXYZ(i, sn * thick + cs * cs * w * cup - 0.02 - t * t * e.long * 0.1, (t - 0.12) * e.long, cs * w);
      const pink = smooth(0.12, 0.42, sn) * smooth(0.95, 0.78, t); paint.push(...blend(blend(back, inner, pink), rgb(0x1c1110), pink * 0.45 * smooth(0.5, 0.05, t)));
    }
    ball.computeVertexNormals(); ball.rotateY(-s * e.turn); ball.rotateX(s * e.tilt); ball.translate(base.x, base.y, base.z);
    append(ball, paint, INDEX["ear" + k]);
  }
  { // nose: wide at the top, narrow below
    const ball = new T.SphereGeometry(d.nose.r, 18, 14), p = ball.attributes.position, c = rgb(d.nose.color), r = d.nose.r;
    if (cat) for (let i = 0; i < p.count; i++) { const y = p.getY(i) / r; p.setXYZ(i, p.getX(i) * 0.55, y * r * 0.72, p.getZ(i) * (0.78 + 0.42 * y)); } else ball.scale(0.8, 0.8, 1.15);
    ball.computeVertexNormals(); ball.rotateZ(cat ? 0.35 : 0);
    ball.translate(tip + m.to * (cat ? 0.86 : 0.82), HEAD[1] - m.low + m.to * 0.42, 0); append(ball, plain(ball, c), INDEX.head, true);
    if (cat) { const y = HEAD[1] - m.low + m.to * 0.42 - r * 0.5; line([0, 0.5, 1].map(t => { const q = mix(y, lip(9, 0), t); let l = tip, h = tip + 0.3; for (let i = 0; i < 14; i++) { const v = (l + h) / 2; if (g.field(v, q, 0) < 0) l = v; else h = v; } return new T.Vector3(l, q, 0); }), 0.0034, 0x5a3a30); }
    // whiskers: too fine to see across the room, there up close
    if (cat) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const from = onLip(s * 0.5), y = from.y + 0.022 + (i % 2) * 0.014, z = from.z - s * 0.012, out = 0.17 + (i % 3) * 0.02, a = 0.1 + i * 0.16, pts = [0, 0.5, 1].map(t => new T.Vector3(from.x + 0.0 - i * 0.007 + Math.sin(0.55 - a) * out * t * 0.5, y + (i - 1.2) * 0.022 * t - t * t * 0.022, z + s * out * t));
      const t = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 6, 0.0017, 4); append(t, plain(t, rgb(0xf3ece0)), INDEX.head);
    }
  }
  // Toes on the front of each paw, and pads underneath.
  for (const [end, x, z, r] of [["hand-", 0.365, -0.115, 0.055], ["hand+", 0.365, 0.115, 0.055], ["foot-", -0.325, -0.13, 0.054], ["foot+", -0.325, 0.13, 0.054]]) {
    const L = d.leg, pad = rgb(d.pads);
    for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * 0.5, fore = Math.cos(a) * r * L * 0.42, side = Math.sin(a) * r * L * 0.98, toe = new T.SphereGeometry(r * L * 0.52, 11, 8), under = new T.SphereGeometry(r * L * 0.2, 6, 4);
      toe.scale(1.2, 0.95, 0.74); toe.rotateY(-a * 0.5); toe.translate(x + fore, r * L * 0.5, z + side); append(toe, plain(toe, tint(x + fore, r * L * 0.5, z + side, "paw")), INDEX[end]);
      under.scale(1.2, 0.5, 0.9); under.translate(x + fore * 0.95, r * L * 0.04, z + side); append(under, plain(under, pad), INDEX[end], true);
    }
    const palm = new T.SphereGeometry(r * L * 0.42, 9, 6); palm.scale(0.95, 0.35, 1.2); palm.translate(x - r * L * 0.15, r * L * 0.1, z); append(palm, plain(palm, pad), INDEX[end], true);
  }
  // Eyelids: half-balls that turn over the eye from above and below. Jack's left pair is always shut.
  for (const [k, s] of [["-", -1], ["+", 1]]) {
    const e = d.eyes, gone = e.only && e.only !== s, c = headAt(e.at, s); at["lid" + k] = at["low" + k] = c;
    for (const n of ["lid", "low"]) {
      const r = e.r * (gone ? 0.98 : n === "lid" ? 1.09 : 1.06), dome = new T.SphereGeometry(r, 20, 10, 0, TAU, 0, Math.PI / 2 + 0.06), p = dome.attributes.position, paint = [], a = n === "lid" ? 1.1 : -2.05, rim = rgb(e.lid || 0x3b2a22);
      for (let i = 0; i < p.count; i++) {                          // coloured like the fur it lies over when shut
        const u = p.getY(i), v = -p.getX(i), x = Math.cos(a) * u - Math.sin(a) * v, y = Math.sin(a) * u + Math.cos(a) * v, z = p.getZ(i) + s * 0.5 * x;
        paint.push(...blend(tint(c.x + x * 0.88, c.y + y, c.z + z, "head", 0.3), rim, smooth(r * 0.22, r * 0.1, u)));
      }
      dome.rotateZ(-Math.PI / 2); dome.translate(c.x, c.y, c.z); append(dome, paint, INDEX[n + k]);
    }
    const lash = new T.TubeGeometry(new T.CatmullRomCurve3([-1.15, -0.8, -0.4, 0, 0.4, 0.8, 1.15].map(a => new T.Vector3(c.x, c.y - Math.cos(a) * e.r * 1.08, c.z + Math.sin(a) * e.r * 1.08))), 14, 0.0055, 5);
    append(lash, plain(lash, rgb(cat ? 0x33231c : 0x0d0c0d)), INDEX["lid" + k], true);
  }
  function append(geo, paint, bone, keep) {
    const from = g.pos.length / 3, p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) { if (keep) g.keep.add(from + i); g.pos.push(p.getX(i), p.getY(i), p.getZ(i)); g.normal.push(n.getX(i), n.getY(i), n.getZ(i)); g.bones.push(bone, 0, 0, 0); g.weights.push(1, 0, 0, 0); }
    g.color.push(...paint); for (const i of geo.index.array) g.idx.push(from + i); geo.dispose();
  }

  const geo = new T.BufferGeometry(), f32 = (a, n) => new T.Float32BufferAttribute(a, n);
  geo.setAttribute("position", f32(g.pos, 3)); geo.setAttribute("normal", f32(g.normal, 3)); geo.setAttribute("color", f32(g.color, 3)); geo.setAttribute("gild", f32(gilded(g.color, g.keep), 3));
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(g.bones, 4)); geo.setAttribute("skinWeight", f32(g.weights, 4)); geo.setIndex(g.idx);
  const mesh = new T.SkinnedMesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;

  const rest = {}, bone = {};
  const list = BONES.map(([name, parent, x, y, z]) => {
    const b = new T.Bone(), spot = at[name] || new T.Vector3(x, y, z); rest[name] = spot; bone[name] = b; b.rotation.order = "YZX";
    b.position.copy(spot); if (parent) { b.position.sub(rest[parent]); bone[parent].add(b); } return b;
  });
  const root = new T.Group(), body = new T.Group(); root.add(body); body.scale.setScalar(d.size); body.add(bone.pelvis, mesh);
  root.updateMatrixWorld(true); mesh.bind(new T.Skeleton(list));

  // Eyes sit on the head bone. The pupil is drawn by the graphics chip, so it stays crisp and can widen (`pupil`: half width, half height).
  const e = d.eyes, eyes = [], pupil = new T.Vector2(0.4, 0.5), look = { pupil: { value: pupil }, iris: { value: new T.Color(e.iris) }, dark: { value: new T.Color(e.pupil) } };
  const wet = new T.MeshStandardMaterial({ roughness: 0.12 }), gleam = new T.MeshBasicMaterial({ color: e.gleam });
  wet.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, look);
    sh.vertexShader = "varying vec3 vAt;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = normal;");
    sh.fragmentShader = "varying vec3 vAt;\nuniform vec2 pupil;\nuniform vec3 iris;\nuniform vec3 dark;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      vec3 q = normalize(vAt); float rim = length(q.yz), hole = length(q.zy / pupil), soft = fwidth(rim) * 1.5 + 0.02;
      vec3 tone = iris * (0.78 + 0.5 * smoothstep(0.35, -0.6, q.y)) * mix(1.25, 0.8, smoothstep(0.35, 0.8, rim));
      tone = mix(dark, tone, smoothstep(1.0 - soft / pupil.x, 1.0 + soft / pupil.x, hole));
      diffuseColor.rgb = q.x < 0.0 ? dark : mix(tone, dark, smoothstep(0.8, 0.9, rim));`);
  };
  for (const s of [-1, 1]) {
    if (e.only && e.only !== s) continue;
    const hold = new T.Group(), eye = new T.Mesh(new T.SphereGeometry(e.r, 24, 18), wet), dot = new T.Mesh(new T.SphereGeometry(e.r * 0.2, 10, 8), gleam);
    hold.position.copy(at["lid" + (s < 0 ? "-" : "+")]).sub(rest.head); hold.rotation.set(0, -s * 0.5, 0.05); bone.head.add(hold); hold.add(eye, dot);
    dot.position.set(e.r * 0.86, e.r * 0.42, e.r * 0.3); eyes.push({ hold, eye, dot, lid: s < 0 ? "lid-" : "lid+" });
  }
  return { id, def: d, root, body, mesh, bone, rest, eyes, pupil, mouth: new T.Vector3(tip + m.to + 0.07, low - 0.05, 0).sub(rest.head), now: null, step: 0 };
}

/* ---------- moving ----------
   A pose says where the hips are, how the back bends, and where the paws go; the legs then bend to fit.
   Angles are in radians. hips, back, chest, neck, head: nose-up; curl: sideways bend, for sleeping in a ring;
   hand and foot: how far along the body the paws stand, and how far out to the side; tilt: head to one shoulder.
   Mood adds to it: ears back and out, how far the lids are down, how wide the pupils are, tail up. */
const LYING = { hand: [0.5, 0], foot: [-0.17, 0.01] }, UP = { hand: [0.29, 0], foot: [-0.42, 0] };
const POSES = {
  stand: { x: -0.36, y: 0.56, tail: 1, wrap: 0.05, ...UP },
  sit: { x: -0.2, y: 0.235, hips: 0.72, back: 0.12, chest: 0.02, neck: -0.42, head: -0.4, hand: [0.22, 0], foot: [0, 0], wrap: 0.5, drop: -0.6 },
  lie: { x: -0.33, y: 0.225, hips: 0.02, back: 0.03, chest: 0.08, neck: 0.05, head: -0.08, ...LYING, wrap: 0.42, drop: 0.16 },
  sleep: { x: -0.2, y: 0.2, back: -0.02, chest: -0.05, neck: -0.75, head: 0.15, curl: 0.72, hand: [0.33, 0], foot: [-0.12, 0], wrap: -0.62, drop: 0.12 },
  happy: { x: -0.36, y: 0.56, hips: 0.04, back: 0.04, chest: 0.05, neck: 0.12, head: 0.12, tail: 1.15, ...UP },
  eat: { x: -0.33, y: 0.54, hips: -0.06, back: -0.08, chest: -0.1, neck: -0.95, head: 0.0, hand: [0.27, 0.01], foot: [-0.42, 0], tail: 0.5, wrap: 0.1 },
  stretch: { x: -0.36, y: 0.6, hips: -0.36, back: 0.02, chest: 0.12, neck: 0.55, head: 0.25, hand: [0.6, 0], foot: [-0.42, 0], tail: 1.2 },
  leap: { x: -0.36, y: 0.56, hips: 0.08, chest: 0.05, neck: -0.05, head: -0.1, hand: [0.55, 0], foot: [-0.62, 0], tail: 0.4 },
  arch: { x: -0.36, y: 0.63, hips: -0.17, back: 0.02, chest: 0.12, neck: 0.12, head: 0.1, tail: 1.25, ...UP },
  roll: { x: -0.33, y: 0.23, back: 0.05, chest: 0.02, neck: -1.05, head: 0.3, curl: 0.12, hand: [0.36, 0], foot: [-0.12, 0], wrap: 0.3, drop: 0.1, roll: 1 },
  stalk: { x: -0.36, y: 0.43, hips: -0.13, chest: 0.04, neck: -0.12, head: 0.12, hand: [0.36, 0], foot: [-0.36, 0], tail: 0.35, wrap: 0.1 },
  reach: { x: -0.2, y: 0.27, hips: 0.98, back: 0.12, chest: 0.04, neck: -0.5, head: -0.35, hand: [0.46, 0], foot: [0.02, 0.01], wrap: 0.5, drop: -0.85 },
  groom: { x: -0.2, y: 0.235, hips: 0.78, back: 0.02, chest: -0.1, neck: -0.95, head: -0.62, hand: [0.2, 0], foot: [0, 0.015], wrap: 0.5, drop: -0.6 },
  yawn: { x: -0.2, y: 0.235, hips: 0.72, back: 0.14, chest: 0.06, neck: -0.36, head: -0.4, hand: [0.23, 0.01], foot: [0, 0], wrap: 0.5, drop: -0.6 },
  scratch: { x: -0.18, y: 0.24, hips: 0.7, back: -0.04, chest: -0.2, neck: -0.85, head: -0.2, curl: -0.16, hand: [0.27, 0.03], foot: [0, 0.02], wrap: 0.3, drop: -0.4 },
  shake: { x: -0.36, y: 0.545, neck: -0.25, head: 0.05, tail: 0.8, hand: [0.31, 0.035], foot: [-0.43, 0.035] },
  beg: { x: -0.16, y: 0.25, hips: 1.18, back: 0.1, chest: 0, neck: -0.6, head: -0.5, hand: [0.4, 0], foot: [0.04, 0.02], wrap: 0.35, drop: -1.05 },
  knead: { x: -0.33, y: 0.4, hips: 0.06, back: -0.06, chest: -0.02, neck: -0.12, head: -0.2, hand: [0.34, 0], foot: [-0.26, 0.01], tail: 0.55, wrap: 0.12 }
};
const KEYS = ["x", "y", "hips", "back", "chest", "neck", "head", "curl", "tail", "wrap", "drop", "roll"];
for (const p of Object.values(POSES)) for (const k of KEYS) p[k] = p[k] || 0;
// ear: back (+) or forward (-); out: flat to the side; lid and low: upper and lower lids; wide: pupils; tail: how much higher.
const MOODS = {
  calm: { ear: 0.05, out: 0, lid: 0.1, low: 0, wide: 0, tail: 0 }, curious: { ear: -0.16, out: -0.1, lid: 0, low: 0, wide: 0.2, tail: 0.1 },
  happy: { ear: 0.16, out: 0.12, lid: 0.3, low: 0.35, wide: 0.05, tail: 0.2 }, playful: { ear: -0.12, out: 0, lid: 0, low: 0, wide: 0.75, tail: 0 },
  sleepy: { ear: 0.12, out: 0.24, lid: 0.5, low: 0.1, wide: 0, tail: -0.15 }
};
const KEYS_TO = KEYS.map(k => k + "To"), HOLD = { beg: 1, stretch: 0.8, groom: 0.5, yawn: 1.2, scratch: 1, shake: 3, knead: 0.4 };      // HOLD: the moment shown when nothing may move
const TAU = Math.PI * 2, LEGS = ["thigh-", "thigh+", "arm-", "arm+"], LOWER = ["shin-", "shin+", "fore-", "fore+"], ENDS = ["foot-", "foot+", "hand-", "hand+"], LIDS = ["lid-", "lid+"], LOWS = ["low-", "low+"], TAILS = Array.from({ length: TAIL }, (_, i) => "tail" + i);
const near = (from, to, k) => from + (to - from) * k, hump = (a, b, c, d, v) => smooth(a, b, v) * (1 - smooth(c, d, v));

// Turns as [x, y, z, w] and points as [x, y, z], written into arrays made once, so nothing is thrown away while moving.
const V = n => new Float64Array(n), qP = V(4), qS = V(4), qC = V(4), qN = V(4), qH = V(4), qU = V(4), qL = V(4), qE = V(4), qT = V(4), chestAt = V(3), headAt = V(3), jointAt = V(3), goal = V(3), aim = V(3), side3 = V(3), long = V(3), short = V(3), hold = V(3);
const own = (o, b) => { const q = b.quaternion; o[0] = q.x; o[1] = q.y; o[2] = q.z; o[3] = q.w; };
function times(o, a, b) {
  const x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2];
  o[0] = x; o[1] = y; o[2] = z; o[3] = w;
}
function within(bone, parent, world) { qT[0] = -parent[0]; qT[1] = -parent[1]; qT[2] = -parent[2]; qT[3] = parent[3]; times(qT, qT, world); bone.quaternion.set(qT[0], qT[1], qT[2], qT[3]); }
function carry(o, base, q, x, y, z) {                              // o = base + the point turned by q
  const tx = 2 * (q[1] * z - q[2] * y), ty = 2 * (q[2] * x - q[0] * z), tz = 2 * (q[0] * y - q[1] * x);
  o[0] = base[0] + x + q[3] * tx + q[1] * tz - q[2] * ty; o[1] = base[1] + y + q[3] * ty + q[2] * tx - q[0] * tz; o[2] = base[2] + z + q[3] * tz + q[0] * ty - q[1] * tx;
}
// The turn that takes a leg bone resting along (ux, uy) in the side view to direction u, keeping its hinge along n.
function swing(o, ux, uy, u, n) {
  const l = Math.hypot(ux, uy); ux /= l; uy /= l;
  const vx = n[1] * u[2] - n[2] * u[1], vy = n[2] * u[0] - n[0] * u[2], vz = n[0] * u[1] - n[1] * u[0];
  const a = u[0] * ux - vx * uy, b = u[0] * uy + vx * ux, c = n[0], d = u[1] * ux - vy * uy, e = u[1] * uy + vy * ux, f = n[1], g = u[2] * ux - vz * uy, h = u[2] * uy + vz * ux, i = n[2], t = a + e + i;
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); o[3] = 0.25 / s; o[0] = (h - f) * s; o[1] = (c - g) * s; o[2] = (d - b) * s; }
  else if (a > e && a > i) { const s = 2 * Math.sqrt(1 + a - e - i); o[3] = (h - f) / s; o[0] = 0.25 * s; o[1] = (b + d) / s; o[2] = (c + g) / s; }
  else if (e > i) { const s = 2 * Math.sqrt(1 + e - a - i); o[3] = (c - g) / s; o[0] = (b + d) / s; o[1] = 0.25 * s; o[2] = (f + h) / s; }
  else { const s = 2 * Math.sqrt(1 + i - a - e); o[3] = (d - b) / s; o[0] = (c + g) / s; o[1] = (f + h) / s; o[2] = 0.25 * s; }
}

function awake(m, what) {                                          // everything that is remembered from one frame to the next
  const P = POSES[what.pose] || POSES.sit, c = { side: what.side || 1, around: what.side || 1, py: m.root.position.y, pose: "", since: 0, base: P, walk: 0, speed: 0, look: 0, lift: 0, lean: 0, tilt: 0, bend: 0, ear: 0, out: 0, lid: 0, low: 0, wide: 0, shut: 0, jaw: 0, tongue: 0, perky: 0, stroke: 0, wag: 0, wagAt: 0, breathAt: what.seed * 3, heat: 0, front: 0.25, pair: 0.5, duty: 0.64, dip: 0, arc: 0, dipV: 0,
    px: m.root.position.x, pz: m.root.position.z, yaw: m.root.rotation.y, spin: 0, gazeAt: 0, gazeX: 0, gazeY: 0, eyeX: 0, eyeY: 0, blinkAt: 1 + Math.random() * 4, blink: 9, slow: false, earAt: 2 + Math.random() * 5, earL: 0, earR: 0, turnL: 0, turnR: 0, clock: 0, legs: [] };
  for (const k of KEYS) { c[k + "To"] = P[k]; c[k] = P[k]; }
  for (let i = 0; i < 4; i++) c.legs.push({ x: 0, z: 0, fx: 0, fz: 0, k: 1, quick: 0.2, set: false, free: 0, splay: 0, ax: 0, ay: 0, az: 0, toe: 0, at: V(3), pitch: 0 });
  return c;
}

/* what: { pose, dt, time (s), look (sideways) and lift (up) for the head, or free: true to look around as it likes, mood (see MOODS),
   wag (0-1), shut (eyes closed), touch ("head", "chin", "back" or "" where a hand is stroking), side (1 or -1: which way to curl up, and which
   paw to use), calm (no movement at all), seed, drowsy (0-1, being brushed), lean (how far to tip toward the hand, either way), turn (how far it still has to turn), dark (0-1), carry (the ball is in its mouth), lapping (drinking),
   crouch (0-1, before a jump), land (true on the frame it lands) }. The root must already be in its new place: the paws stay where they stood
   and step after it, so they never slide. */
export function movePet(m, what) {
  const name = POSES[what.pose] ? what.pose : "sit", d = m.def, calm = what.calm, alive = calm ? 0 : 1, dt = calm ? 1 : Math.max(what.dt, 0.001), cat = !d.eyes.only, r = m.rest, b = m.bone;
  if (!m.now) m.now = awake(m, what);
  const c = m.now, S = d.size; let P = POSES[name];
  if (c.pose !== name) {
    c.side = what.side || 1;
    // A yawn happens in whatever position the pet was already in.
    c.base = name !== "yawn" ? P : c.pose === "lie" || c.pose === "sleep" ? POSES.lie : c.pose === "stand" || c.pose === "happy" ? POSES.stand : P;
    c.pose = name; c.since = 0;
  } else c.since += what.dt;
  if (name === "roll" || name === "sleep") c.side = what.side || 1;
  P = c.base; c.clock += dt; const side = c.side;
  const t = what.time + what.seed * 10, u = calm ? HOLD[name] || 0 : c.since;
  const k = calm ? 1 : 1 - Math.exp(-dt * (name === "leap" ? 24 : 13)), soft = calm ? 1 : 1 - Math.exp(-dt * 6), quick = calm ? 1 : 1 - Math.exp(-dt * 14);
  for (let i = 0; i < KEYS.length; i++) { const key = KEYS[i], to = KEYS_TO[i], q = key === "roll" ? k * 0.55 : k; c[to] = near(c[to], P[key], q); c[key] = near(c[key], c[to], q); }     // twice over, so it starts and stops gently

  /* ---- how fast, and which gait ---- */
  const px = m.root.position.x, pz = m.root.position.z, yaw = m.root.rotation.y; let gx = px - c.px, gz = pz - c.pz, gone = Math.hypot(gx, gz);
  const jumped = gone > 0.6 || calm; if (jumped) gx = gz = gone = 0;
  const turned = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)); c.spin = near(c.spin, turned / dt, soft); c.px = px; c.pz = pz; c.yaw = yaw;
  c.speed = near(c.speed, gone / dt / S, quick); const going = !calm && c.speed > 0.22 && name !== "leap", v = c.speed;
  c.walk = near(c.walk, going ? 1 : 0, soft);
  // Walk: four beats, each hind paw followed by the front one on its side. Trot: opposite paws together. Run: hind pair, then front pair.
  const run = smooth(2.5, 3.4, v), trot = Math.max(cat ? smooth(1.95, 2.3, v) : smooth(0.95, 1.25, v), run);
  c.front = near(c.front, mix(0.25, 0.5, trot), soft); c.pair = near(c.pair, mix(0.5, 0.14, run), soft); c.duty = near(c.duty, clamp(0.74 - 0.13 * v, 0.34, 0.68), soft);
  const step = 0.36 + 0.09 * run, stride = step / c.duty;
  if (going) m.step = (m.step + gone / S / stride) % 1;
  const beat = m.step * TAU, w = c.walk;

  /* ---- mood, breath and small idle things ---- */
  const M = MOODS[what.mood] || MOODS.calm, effort = c.heat = clamp(c.heat + (going && v > 1.9 ? dt * 0.5 : -dt * 0.14), 0, 1), pant = cat || name === "sleep" || name === "eat" ? 0 : Math.max(smooth(0.15, 0.5, effort), what.mood === "happy" && !what.touch ? 0.75 : 0) * alive;
  c.breathAt += dt * (name === "sleep" ? 1.5 : what.mood === "playful" ? 3.4 : 2.2) + dt * pant * 15; const breath = Math.sin(c.breathAt) * alive;
  c.around = near(c.around, side, soft); let ear = M.ear, out = M.out, lid = M.lid, low = M.low, jaw = 0, tongue = 0, tilt = 0, shut = what.shut ? 1 : 0, look = what.look || 0, lift = what.lift || 0, nod = 0, rear = 0, wring = 0, wringHead = 0, sideways = 0, bob = 0, noTail = 0;
  if (what.free && !calm) {                                        // looks about in small jumps, as animals do, each at its own times
    if (c.clock > c.gazeAt) { c.gazeAt = c.clock + 1.2 + Math.random() * 4.5; const far = Math.random() < 0.35 ? 0 : 1; c.gazeX = (Math.random() - 0.5) * 1.7 * far; c.gazeY = (Math.random() - 0.4) * 0.4 * far; }
    look = c.gazeX; lift = c.gazeY;
  }
  if (pant > 0.05) { jaw = 0.3 * pant + breath * 0.035; tongue = 0.55 * pant; low = Math.max(low, 0.25); }
  if (what.mood === "curious" && !calm && !what.touch) tilt = (cat ? 0.1 : 0.26) * Math.sign(Math.sin(t * 0.7)) * smooth(0.25, 0.6, Math.abs(Math.sin(t * 0.7)));

  /* ---- paws that leave the floor: each leg's `free` is 0 on the floor, 1 in the air at (ax, ay, az) ---- */
  let up0 = 0, up1 = 0, up2 = 0, up3 = 0, wipe = 0, dab = 0, paddle = 0;
  if (name === "groom") {                                          // licks a front paw, then wipes the ear with it
    const g = (u % 4.6) / 4.6, lick = Math.sin(u * 9.5) * alive; wipe = hump(0.5, 0.58, 0.94, 1, g); const pass = g < 0.52 ? 0 : (g - 0.52) / 0.44 * 2 % 1;
    dab = wipe * hump(0, 0.35, 0.36, 1, pass) ; const on = smooth(0.1, 0.45, u); if (side > 0) up3 = on; else up2 = on;
    jaw = (1 - wipe) * (0.09 + lick * 0.05) * on; tongue = (1 - wipe) * (0.6 + lick * 0.4) * on; lift = (1 - wipe) * lick * 0.07 - wipe * 0.05; look = side * (mix(-0.12, -0.3, wipe) - 0.05 * dab); tilt = -side * (0.12 + 0.3 * wipe); lid = 0.3; low = 0.3; shut = Math.max(shut, on * hump(0.03, 0.08, 0.97, 1, g)); ear = 0.05;
  } else if (name === "yawn") {                                    // one long yawn, and another only after a good while
    const g = u % 9, open = hump(0.25, 1.05, 1.5, 2.15, g); jaw = open * (cat ? 0.78 : 0.62); tongue = open * 0.28; shut = Math.max(shut, hump(0.3, 0.75, 1.9, 2.4, g)); lift = open * 0.34 + hump(0, 0.2, 0.3, 0.6, g) * -0.08; look = 0; ear = 0.35 * open; out = 0.35 * open; nod = -0.05 * open; tilt = 0.1 * side * open; lid = 0.4; noTail = open;
  } else if (name === "scratch") {                                 // a hind leg to the ear, in bursts
    const on = smooth(0.05, 0.4, u), g = u % 2.6, busy = hump(0.35, 0.5, 1.9, 2.1, g) * alive; paddle = Math.sin(u * 44) * busy; if (side > 0) up1 = on; else up0 = on;
    tilt = side * 0.55 * on; look = -side * 0.2 * on; shut = Math.max(shut, busy > 0.4 || calm ? 1 : 0); lid = 0.5; low = 0.3; bob = paddle * 0.004; wringHead = paddle * 0.03; out = 0.15; rear = -side * 0.3 * on; if (!cat) jaw = 0.12 * busy;
  } else if (name === "shake") {                                   // from the head down to the tail, then done
    const g = u, a = hump(0.12, 0.35, 0.75, 1.35, g) * alive, z = u * 34; wringHead = Math.sin(z) * 0.62 * a; wring = Math.sin(z - 1.1) * 0.26 * hump(0.2, 0.45, 0.9, 1.5, g) * alive; rear = Math.sin(z - 2.4) * 0.2 * hump(0.3, 0.55, 1, 1.6, g) * alive; out = Math.sin(z - 0.9) * 0.7 * a; shut = a > 0.15 ? 1 : 0; look = 0; lift = -0.1 * a; noTail = a;
  } else if (name === "beg") {                                     // up on its haunches, paws tucked, now and then a little pat
    up2 = up3 = smooth(0, 0.3, u); sideways = Math.sin(t * 1.7) * 0.03 * alive; paddle = hump(0.3, 0.45, 0.8, 0.95, t * 0.42 % 1) * Math.sin(t * 13) * alive; ear = Math.min(ear, -0.1); lift = Math.max(lift, 0.12);
  } else if (name === "knead") {                                   // front paws press in turn
    ear = 0.12; out = 0.1; lid = 0.3; low = 0.35; shut = Math.max(shut, smooth(0.4, 1, u) * (1 - hump(0.86, 0.9, 0.96, 1, u * 0.17 % 1))); const g = u * 4.2; lift = -0.12 + Math.sin(g * 2) * 0.02 * alive; wring = Math.sin(g) * 0.05 * alive; bob = Math.sin(g * 2) * 0.006 * alive;
  } else if (name === "reach") { up2 = up3 = 1; paddle = Math.sin(t * 9) * alive; }
  else if (name === "leap") { up0 = up1 = up2 = up3 = 1; ear = 0.12; }
  else if (name === "roll") { up0 = up1 = up2 = up3 = 1; paddle = Math.sin(t * 2.4) * alive; low = 0.35; lid = Math.max(lid, 0.35); }
  else if (name === "eat") { nod = Math.sin(t * 12) * 0.04 * alive + d.muzzle.long * 1.1; jaw = (cat ? 0.12 : 0.18) * (0.5 + 0.5 * Math.sin(t * 12 + 1) * alive); lid = Math.max(lid, 0.35); look = 0; lift = 0; tilt = Math.sin(t * 2.1) * 0.07 * alive; if (what.lapping) { tongue = 0.5 + 0.5 * Math.sin(t * 16) * alive; jaw = 0.16; } else tongue = 0; }
  else if (name === "sleep") { look = lift = tilt = 0; shut = 1; ear = 0.1; out = 0.15; jaw = tongue = 0; }
  else if (name === "stalk") { const ready = what.mood === "playful" ? 1 : 0.4; sideways = Math.sin(t * 15) * 0.012 * alive * ready * (going ? 0 : 1) * hump(0.2, 0.4, 0.8, 1, t * 0.45 % 1); }
  if (name === "stretch") { shut = hump(0.2, 0.5, 1.2, 1.6, u); jaw = cat ? 0 : 0.35 * shut; ear = 0.3 * shut; look = lift = 0; }
  if (what.touch && name !== "sleep" && name !== "roll") {         // pushes up into the hand, slowly, eyes closing
    const s = Math.sin(t * 2.6) * alive; shut = Math.max(shut, smooth(0.15, 0.5, c.stroke = near(c.stroke, 1, soft)) * (what.drowsy ? smooth(0.15, 0.75, what.drowsy) * 0.96 : 0.96)); if (what.drowsy) lid = Math.max(lid, what.drowsy * 0.6); jaw = 0; tongue = 0;
    if (what.touch === "chin") { lift = 0.46 + s * 0.05; tilt = look * 0.35; ear = 0.22; out = 0.1; nod = 0.12; }
    else if (what.touch === "head") { lift = 0.2 + s * 0.09; tilt = clamp(look, -0.7, 0.7) * -0.5; ear = 0.34; out = 0.42; nod = 0.1; }
    else { lift = 0.1 + s * 0.04; ear = 0.18; out = 0.12; look *= 0.4; if (name === "stand" || name === "arch") { rear = s * 0.03; bob += 0.012 * s; } else shut = Math.max(shut, 0.7); }
  } else c.stroke = 0;

  if (what.carry) { jaw = cat ? 0.42 : 0.5; tongue = 0; lift = Math.max(lift, 0.08); }
  // Blinks: cats close their eyes slowly now and then, dogs blink quickly.
  c.blink += dt; if (!calm && c.clock > c.blinkAt) { c.blink = 0; c.slow = cat && !going && what.mood !== "playful" && Math.random() < 0.45; c.blinkAt = c.clock + (Math.random() < 0.15 && !c.slow ? 0.35 : 2 + Math.random() * 5.5); }
  if (!calm) shut = Math.max(shut, c.slow ? hump(0, 0.35, 0.75, 1.35, c.blink) : hump(0, 0.06, 0.09, 0.17, c.blink));
  if (!calm && c.clock > c.earAt) { c.earAt = c.clock + 1.5 + Math.random() * 6; const n = Math.random(); if (n < 0.6) c.turnL = Math.random() < 0.5 ? 0 : (Math.random() - 0.3) * 0.7; if (n > 0.4) c.turnR = Math.random() < 0.5 ? 0 : (Math.random() - 0.3) * 0.7; }
  c.shut = near(c.shut, shut, calm ? 1 : c.blink < 0.2 && !c.slow ? 0.8 : 0.3); c.lid = near(c.lid, lid, soft); c.low = near(c.low, low, soft); c.ear = near(c.ear, ear, quick); c.out = near(c.out, out, name === "shake" ? 0.8 : quick); c.jaw = near(c.jaw, jaw, quick); c.tongue = near(c.tongue, tongue, quick);
  c.wide = near(c.wide, clamp(0.16 + (what.dark || 0) * 0.5 + M.wide * 0.8, 0, 1), soft); c.perky = near(c.perky, P.tail > 0.3 ? M.tail : 0, soft); c.wag = near(c.wag, (what.wag || 0) * alive, soft); c.wagAt += dt * (c.wag > 0.1 ? 7 + c.wag * 7 : name === "stalk" ? 5 : 1.1 + what.seed * 0.06);

  /* ---- head: the eyes go first, the neck follows ---- */
  const turning = clamp(what.turn || 0, -1.3, 1.3) * alive; look = clamp(look + turning * 0.7, -1.15, 1.15); lift = clamp(lift, -0.6, 0.65);
  const follow = calm ? 1 : 1 - Math.exp(-dt * (what.free ? 4.5 : 8)); c.look = near(c.look, look, follow); c.lift = near(c.lift, lift, name === "groom" || name === "eat" ? quick : follow); c.tilt = near(c.tilt, tilt, soft); c.bend = near(c.bend, clamp(turning, -1, 1) * 0.24, soft); c.lean = near(c.lean, (what.lean || 0) + clamp(c.spin * v * -0.012, -0.12, 0.12), soft);
  c.eyeX = near(c.eyeX, clamp(look - c.look, -0.5, 0.5) * alive, 0.6); c.eyeY = near(c.eyeY, clamp(lift - c.lift, -0.3, 0.3) * alive, 0.6);

  /* ---- trunk ---- */
  // A spring takes up landings; `crouch` winds up before a jump.
  c.arc = near(c.arc, name === "leap" && !jumped ? clamp((m.root.position.y - c.py) / dt * 0.16, -0.5, 0.6) : 0, quick); c.py = m.root.position.y;
  if (what.land && !calm) c.dipV = -1.7; if (calm) c.dip = c.dipV = 0;
  for (let n = 0; n < 2; n++) { c.dipV += (-c.dip * 190 - c.dipV * 15) * dt / 2; c.dip += c.dipV * dt / 2; }
  const wind = what.crouch || 0, sink = c.dip - wind * 0.13, up = Math.sin(beat * 2 + 0.6);
  // Two small rises a stride walking, bigger ones trotting; at a run the back opens and closes instead.
  bob += w * (up * mix(0.007, 0.018, trot) * (1 - run) + run * Math.sin(beat - 0.6) * 0.03 - 0.012);
  const pitch = w * (Math.sin(beat * 2 + 1.4) * 0.014 * (1 - run) + run * Math.sin(beat + 0.7) * 0.13) + c.arc - wind * 0.06, flex = w * run * Math.sin(beat + 2.4) * 0.2, sway = w * Math.sin(beat - 0.5) * mix(0.085, 0.03, trot), hipRoll = w * Math.cos(beat - 0.2) * mix(0.06, 0.02, trot);
  const shift = !going && name === "stand" && !calm ? Math.sin(t * 0.43 + what.seed) * Math.sin(t * 0.19) : 0, curl = c.curl * c.around + c.bend;
  const hy = Math.max(c.y + bob + sink, 0.15), over = -2.45 * c.roll * c.around + c.lean + (name === "roll" ? Math.sin(t * 1.9) * 0.13 * alive : 0), mid = 0.25 * S * c.roll;
  m.body.rotation.x = over; m.body.position.set(0, mid * (1 - Math.cos(over)) + clamp(d.girth[1] - 0.155, 0, 1) * 0.5 * S * c.roll, -mid * Math.sin(over));       // rolling over turns the whole body about its middle, belly toward us
  b.pelvis.position.set(c.x + (name === "knead" ? Math.sin(u * 8.4) * 0.006 * alive : 0), hy, shift * 0.018 + sideways);
  const hips = c.hips + pitch, back = c.back + breath * 0.008 + flex, chest = c.chest - flex * 0.4 - pitch * 0.5;
  b.pelvis.rotation.set(hipRoll + rear + shift * 0.03, sway - curl * 0.5, hips); b.spine.rotation.set(wring * 0.5 - hipRoll * 0.8 - rear * 0.5, -sway * 1.1 + curl, back); b.chest.rotation.set(wring * 0.5 - hipRoll * 0.6 - rear * 0.5, -sway * 0.8 + curl, chest);
  const deep = breath * (pant > 0.1 ? 0.008 : name === "sleep" ? 0.026 : 0.014); b.spine.scale.set(1, 1 + deep, 1 + deep * 1.3); b.chest.scale.set(1, 1 / (1 + deep), 1 / (1 + deep * 1.3));
  // The head stays level while the body moves under it.
  const steady = -(pitch - c.arc * 0.3 + flex * 0.6) * 0.9, bobs = w * Math.sin(beat * 2 + 2.2) * mix(0.035, 0.015, trot);
  // On its back it still holds its head the right way up, more or less.
  const right = c.roll * c.around;
  b.neck.rotation.set(wringHead * 0.3 + c.tilt * 0.3 + right * 0.9, sway * 0.7 + curl * 0.9 + c.look * 0.45, c.neck + c.lift * 0.45 + steady * 0.5 + bobs + nod);
  b.head.rotation.set(wringHead * 0.7 + c.tilt * 0.8 + right * 0.9, curl * 0.3 + c.look * 0.6, c.head + c.lift * 0.6 + steady * 0.5 - bobs * 0.8 + nod * 0.6);

  // Where the chest and head have ended up, for the legs.
  own(qP, b.pelvis); own(qT, b.spine); times(qS, qP, qT); own(qT, b.chest); times(qC, qS, qT); own(qT, b.neck); times(qN, qC, qT); own(qT, b.head); times(qH, qN, qT);
  hold[0] = b.pelvis.position.x; hold[1] = hy; hold[2] = b.pelvis.position.z;
  carry(chestAt, hold, qP, r.spine.x - r.pelvis.x, r.spine.y - r.pelvis.y, 0); carry(chestAt, chestAt, qS, r.chest.x - r.spine.x, r.chest.y - r.spine.y, 0);
  carry(headAt, chestAt, qC, r.neck.x - r.chest.x, r.neck.y - r.chest.y, 0); carry(headAt, headAt, qN, r.head.x - r.neck.x, r.head.y - r.neck.y, 0);

  /* ---- legs ---- */
  const cy = Math.cos(yaw), sy = Math.sin(yaw), co = Math.cos(over), si = Math.sin(over), dirX = gone > 1e-5 ? gx / gone : cy, dirZ = gone > 1e-5 ? gz / gone : -sy, R = d.head, nose = HEAD[0] + R * 0.62 + d.muzzle.long + d.muzzle.to - r.head.x;
  let stepping = 0; for (let i = 0; i < 4; i++) if (c.legs[i].k < 1) stepping++;
  for (let i = 0; i < 4; i++) {
    const L = c.legs[i], fore = i > 1, s = i & 1 ? 1 : -1, mark = fore ? P.hand : P.foot, upper = LEGS[i], lower = LOWER[i], end = ENDS[i], girdle = fore ? r.chest : r.pelvis, rz = r[upper].z;
    // On the floor, in the room: stand still, or swing to the next spot.
    const hx = mark[0] * S, hz = (rz + s * mark[1]) * S, homeX = px + hx * cy + hz * sy, homeZ = pz - hx * sy + hz * cy;
    const free = i === 0 ? up0 : i === 1 ? up1 : i === 2 ? up2 : up3, off = Math.hypot(L.x - homeX, L.z - homeZ); let high = 0, bent = 0;
    if (!L.set || jumped || off > 1.3 || L.free > 0.6) { L.x = homeX; L.z = homeZ; L.k = 1; L.set = true; }
    if (going) {
      const ph = (m.step + (i === 0 ? 0 : i === 1 ? c.pair : i === 2 ? c.front : c.front + c.pair)) % 1, D = c.duty;
      if (ph >= D) {
        const q = clamp((ph - D) / (1 - D), 0, 1); if (L.k >= 1) { L.fx = L.x; L.fz = L.z; } L.k = Math.min(q, 0.999);
        const ahead = S * (step * 0.5 + (1 - q) * (1 - D) * stride), e = smooth(0, 1, q) * 0.7 + q * 0.3;
        L.x = mix(L.fx, homeX + dirX * ahead, e); L.z = mix(L.fz, homeZ + dirZ * ahead, e); high = Math.sin(q * Math.PI) * mix(0.055, 0.1, trot); bent = -Math.sin(Math.min(1, q * 1.25) * Math.PI) * mix(0.7, 1, trot) + smooth(0.7, 1, q) * 0.12;
      } else if (L.k < 1) { if (ph < 0.15) { const ahead = S * (step * 0.5 - ph * stride); L.x = homeX + dirX * ahead; L.z = homeZ + dirZ * ahead; } L.k = 1; }
    } else if (L.k < 1) {                                          // a single step, to catch up with the body
      if (L.k === 0) { L.fx = L.x; L.fz = L.z; } L.k = Math.min(1, L.k + dt / L.quick);
      const e = smooth(0, 1, L.k), rise = Math.sin(L.k * Math.PI); L.x = mix(L.fx, homeX, e); L.z = mix(L.fz, homeZ, e); high = rise * 0.05; bent = -rise * 0.5;
    } else if (off > (stepping ? 0.09 : 0.035) && stepping < 2 && c.legs[i ^ 1].k >= 1) { L.k = 0; L.quick = off > 0.25 ? 0.16 : 0.22; stepping++; }
    // Into the body's own space, upright again if the body leans.
    const wx = L.x - px, wz = L.z - pz, bx = (wx * cy - wz * sy) / S, bz = (wx * sy + wz * cy) / S - m.body.position.z / S, by = 0.085 + high - m.body.position.y / S;
    goal[0] = bx; goal[1] = by * co + bz * si; goal[2] = bz * co - by * si;
    L.free = calm ? free : near(L.free, free, name === "leap" ? 0.45 : 1 - Math.exp(-dt * 9)); let toe = bent, splay = 0;
    if (L.free > 0.002) {
      if (free > 0) {                                              // where the lifted paw wants to be
        let x = 0, y = 0, z = rz, a = 0;
        if (name === "groom") {
          const y1 = mix(-d.muzzle.low - 0.12, mix(0.13, -0.02, dab), wipe), x1 = mix(nose, mix(0.13, 0.235, dab), wipe), z1 = s * mix(0.015, mix(0.225, 0.15, dab), wipe); carry(aim, headAt, qH, x1, y1 + HEAD[1] - r.head.y, z1); x = aim[0]; y = aim[1]; z = aim[2]; a = mix(0.7, 1.35, wipe);
        } else if (name === "scratch") { carry(aim, headAt, qH, -0.02 + paddle * 0.045, HEAD[1] - r.head.y - 0.07 - paddle * 0.02, s * (R * d.headWide + 0.035)); x = aim[0]; y = aim[1]; z = aim[2]; a = 0.9 + paddle * 0.4; splay = 1.1; }
        else if (name === "beg") { const pat = paddle * (s === side ? 1 : 0.25); carry(aim, chestAt, qC, 0.09, -0.27, s * 0.075); x = aim[0]; y = aim[1] + pat * 0.05; z = aim[2]; a = -1.3 + pat * 0.35; }
        else if (name === "reach") { x = 0.46; y = 0.92 + Math.sin(t * 9 + s) * 0.1 * alive; a = 0.7; }
        else if (name === "leap") { x = fore ? mix(0.4, 0.58, smooth(0, 0.3, u)) : mix(-0.62, -0.3, smooth(0.25, 0.6, u)); y = fore ? 0.3 : 0.2; a = -0.6; }
        else if (name === "roll") { const q = Math.sin(t * 2.4 + i * 1.7) * alive; x = fore ? 0.3 + q * 0.03 : -0.2 + q * 0.03; y = fore ? 0.0 + q * 0.03 : 0.0 - q * 0.03; a = -0.9 + q * 0.2; z = rz * (fore ? 1 : 1.25); }
        const go = calm || L.free < 0.05 || c.since > 0.4 ? 1 : 1 - Math.exp(-dt * 9); L.ax = near(L.ax, x, go); L.ay = near(L.ay, y, go); L.az = near(L.az, z, go); L.toe = near(L.toe, a, go);      // from one lifted pose into another
      }
      goal[0] = mix(goal[0], L.ax, L.free); goal[1] = mix(goal[1], L.ay, L.free); goal[2] = mix(goal[2], L.az, L.free); toe = mix(toe, L.toe, L.free);
    } else if (name === "knead" && fore) { const q = Math.sin(u * 4.2 + (s > 0 ? Math.PI : 0)) * alive, l = Math.max(q, 0) * smooth(0, 0.4, u); goal[1] += l * 0.085; goal[0] -= l * 0.045; toe = -l * 0.9; }

    // Bend the two bones so the paw lands on its goal, in the plane that keeps the leg under the shoulder.
    const q = fore ? qC : qP; carry(jointAt, fore ? chestAt : hold, q, r[upper].x - girdle.x, r[upper].y - girdle.y, rz);
    const ux = r[lower].x - r[upper].x, uy = r[lower].y - r[upper].y, lx = r[end].x - r[lower].x, ly = r[end].y - r[lower].y, A = Math.hypot(ux, uy), B = Math.hypot(lx, ly);
    let ex = goal[0] - jointAt[0], ey = goal[1] - jointAt[1], ez = goal[2] - jointAt[2]; const far = Math.hypot(ex, ey, ez) || 1e-4; ex /= far; ey /= far; ez /= far;
    const grow = clamp(far / (A + B) / 0.99, 1, 1.22), a1 = A * grow, b1 = B * grow, D1 = clamp(far, Math.abs(a1 - b1) + 0.02, (a1 + b1) * 0.998), cosA = clamp((a1 * a1 + D1 * D1 - b1 * b1) / (2 * a1 * D1), -1, 1), sinA = Math.sqrt(1 - cosA * cosA) * (fore ? -1 : 1);
    let nx = -ex * ez, ny = -ey * ez, nz = 1 - ez * ez; { const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; } side3[0] = nx; side3[1] = ny; side3[2] = nz;
    let ox = ny * ez - nz * ey, oy = nz * ex - nx * ez, oz = nx * ey - ny * ex;
    splay = L.splay = near(L.splay, splay, calm ? 1 : 1 - Math.exp(-dt * 7));
    if (splay > 0.01) { const g = Math.cos(splay), h = Math.sin(splay) * s, x = nx, y = ny, z = nz; nx = x * g - ox * h; ny = y * g - oy * h; nz = z * g - oz * h; ox = ox * g + x * h; oy = oy * g + y * h; oz = oz * g + z * h; side3[0] = nx; side3[1] = ny; side3[2] = nz; }
    long[0] = ex * cosA + ox * sinA; long[1] = ey * cosA + oy * sinA; long[2] = ez * cosA + oz * sinA;
    for (let n = 0; n < 3; n++) short[n] = (n === 0 ? ex : n === 1 ? ey : ez) * D1 - long[n] * a1; { const l = Math.hypot(short[0], short[1], short[2]) || 1; short[0] /= l; short[1] /= l; short[2] /= l; }
    swing(qU, ux, uy, long, side3); swing(qL, lx, ly, short, side3); within(b[upper], q, qU); within(b[lower], qU, qL);
    // The paw itself stays flat on the floor (or at its own angle in the air).
    const hr = -over * (1 - L.free) / 2, tr = toe / 2; qE[0] = Math.sin(hr) * Math.cos(tr); qE[1] = -Math.sin(hr) * Math.sin(tr); qE[2] = Math.cos(hr) * Math.sin(tr); qE[3] = Math.cos(hr) * Math.cos(tr);
    within(b[end], qL, qE); b[lower].position.set(ux * grow, uy * grow, b[lower].position.z); b[end].position.set(lx * grow, ly * grow, b[end].position.z);
  }

  // Tail: carried up when standing, laid along the floor and round the body otherwise. The tip has a mind of its own.
  const lazy = name === "sleep" ? 0.02 : name === "stalk" ? 0.05 : 0.07, wagging = c.wag * (cat ? 0.12 : 0.3), drag = clamp(c.spin * -0.035, -0.12, 0.12);
  for (let i = 0; i < TAIL; i++) {
    const wave = Math.sin(c.wagAt - i * (c.wag > 0.1 ? 0.45 : 0.6)) * (wagging * (i ? 0.6 : 1.6) + lazy * alive * (1 - c.wag)), flickTip = name === "stalk" && i > 3 ? Math.sin(t * 9) * 0.3 * alive : 0;
    b[TAILS[i]].rotation.set(0, c.wrap * c.around * (i ? 1 : 0.5) + wave + flickTip + drag - sway * 0.8, (d.tail.up[i] ?? 0.2) * (c.tail + c.perky) + (i ? 0 : c.drop + noTail * 0.05) + (i === 1 && c.drop > 0 ? -0.7 * c.drop : 0));
  }
  /* ---- face ---- */
  c.earL = near(c.earL, c.turnL, quick * 0.6); c.earR = near(c.earR, c.turnR, quick * 0.6); const easyEars = name === "sleep" || what.touch ? 0.2 : 1;
  b["ear-"].rotation.set(name === "shake" ? c.out : -c.out, Math.abs(c.out) * 0.5 + c.earL * easyEars, c.ear); b["ear+"].rotation.set(c.out, Math.abs(c.out) * -0.5 - c.earR * easyEars, c.ear);
  const closed = Math.max(c.shut, c.lid * 0.62), under = Math.max(c.shut, c.low * 0.35);
  for (let i = 0; i < 2; i++) {                                    // a closing eye also sinks a little, so shut lids lie smooth
    const s = i * 2 - 1, gone = d.eyes.only && d.eyes.only !== s, down = gone ? 1 : closed, sunk = d.eyes.r * 0.2 * down * down, lidBone = b[LIDS[i]], lowBone = b[LOWS[i]], at = r[LIDS[i]];
    lidBone.rotation.set(0, -s * 0.5, mix(2.5, 1.1, down)); lowBone.rotation.set(0, -s * 0.5, mix(-2.75, -2.05, gone ? 1 : under));
    lidBone.position.set(at.x - r.head.x - sunk * 0.88, at.y - r.head.y, at.z - s * sunk * 0.48); lowBone.position.copy(lidBone.position);
  }
  for (const e of m.eyes) { e.hold.position.copy(b[e.lid].position); e.eye.rotation.set(0, c.eyeX, c.eyeY); e.eye.visible = closed < 0.97; e.dot.visible = closed < 0.42; }
  if (cat) m.pupil.set(mix(0.16, 0.62, c.wide), mix(0.6, 0.68, c.wide)); else m.pupil.setScalar(mix(0.36, 0.6, c.wide));
  b.jaw.rotation.z = -c.jaw; b.tongue.position.x = r.tongue.x - r.jaw.x + c.tongue * (cat ? 0.045 : 0.075); b.tongue.position.y = r.tongue.y - r.jaw.y + c.tongue * 0.012; b.tongue.rotation.z = name === "yawn" ? 0.25 * c.tongue : -0.35 * c.tongue * (pant > 0.1 ? 1 : 0.4);
}
