/* The pets' living room in 3D, drawn with three.js over the flat room in index.html.
   pets.js still runs everything: where the pets are, what they do, taps, weather, seasons. This file only
   draws it. If it can't start, or the graphics context is lost, the flat room shows instead.

   The furniture is built from simple shapes below. Pet sprites are the same /assets/pets/<name>.svg sheets as
   everywhere else; wallpaper, panelling, floor, rug and the framed specimen are small PNGs in /assets/pets/room/,
   which can be edited in any pixel editor. */
import * as T from "/assets/vendor/three-room.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const MIN = 60000;

// Where a spot in pets.js (fx across, ft deep, both 0-1) is in the 3D room.
const place = (fx, ft) => [(fx - 0.5) * 7.6, mix(-1.75, 1.7, ft)];

const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const pixels = source => {
  const t = new T.Texture(source);
  t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
  return t;
};
// A pet's sheet, drawn at 4x on a canvas. The size is written into the SVG because Firefox won't draw one without it.
async function petSheet(id) {
  const r = await fetch(`/assets/pets/${id}.svg`);
  if (!r.ok) throw new Error("sheet");
  const url = URL.createObjectURL(new Blob([(await r.text()).replace("<svg ", '<svg width="1024" height="192" ')], { type: "image/svg+xml" }));
  const c = document.createElement("canvas"); c.width = 1024; c.height = 192;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(await image(url), 0, 0, 1024, 192); URL.revokeObjectURL(url);
  return { canvas: c, ctx };
}
// Tiny pixel pictures for the "!" and "z" over a pet.
function glyph(rows, color) {
  const c = document.createElement("canvas"); c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext("2d"); x.fillStyle = color;
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "#") x.fillRect(i, j, 1, 1); }));
  return new T.Mesh(new T.PlaneGeometry(c.width / 16, c.height / 16), new T.MeshBasicMaterial({ map: pixels(c), transparent: true, alphaTest: 0.1 }));
}

export async function start(api) {
  const art = {};
  const names = ["wall", "panel", "floor", "rug", "specimen"], ids = api.pets.map(p => p.def.id);
  await Promise.all([...names.map(async n => { art[n] = await image(`/assets/pets/room/${n}.png`); }), ...ids.map(async id => { art[id] = await petSheet(id); })]);

  /* ---------- renderer and camera ---------- */
  const canvas = document.createElement("canvas"); canvas.className = "view3d";
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });   // throws without WebGL; pets.js then keeps the flat room
  renderer.shadowMap.enabled = true;
  const scene = new T.Scene(); scene.background = new T.Color(0x33261d);
  const camera = new T.PerspectiveCamera(27, 1.6, 0.1, 60);
  let yaw = 0, yawTo = 0, pitch = 0, pitchTo = 0;
  function aim() {
    const tall = camera.aspect < 1.45, far = tall ? 12.1 : 11.3;
    camera.position.set(Math.sin(yaw) * far, (tall ? 4.4 : 3.15) + pitch, Math.cos(yaw) * far - 0.4);
    camera.lookAt(0, tall ? 1.35 : 1.52, -0.5);
  }

  /* ---------- materials and helpers ---------- */
  const load = k => pixels(art[k]);
  const tile = (k, x, y) => { const t = load(k); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(x, y); return t; };
  const mat = (color, more) => new T.MeshStandardMaterial({ color, roughness: 0.9, ...more });
  const flat = (color, more) => mat(color, { flatShading: true, ...more });
  const WOOD = mat(0x8a5a38), WOOD_LIGHT = mat(0xa9744a), WOOD_DARK = mat(0x5e3a24), PAPER = mat(0xf3e9d2), CORAL = mat(0xc2492f), TEAL = mat(0x2f7f7b), GOLD = mat(0xe3a82b), INK = mat(0x2a2622), MOSS = flat(0x5b7d3a), MOSS_LIGHT = flat(0x7c9f50);
  const still = new T.Group(); scene.add(still);                  // everything that never moves
  function add(geo, material, x, y, z, parent = still, cast = true) {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
    parent.add(m); return m;
  }
  const box = (w, h, d, material, x, y, z, parent, cast) => add(new T.BoxGeometry(w, h, d), material, x, y, z, parent, cast);
  // Joins a group's meshes into one per material, so the graphics chip has far fewer things to draw.
  function merge(group) {
    group.updateMatrixWorld(true);
    const inverse = group.matrixWorld.clone().invert(), sets = new Map(), done = [];
    group.traverse(m => {
      if (!m.isMesh || Array.isArray(m.material)) return;
      if (!sets.has(m.material)) sets.set(m.material, [null, null]);
      const pair = sets.get(m.material), n = m.castShadow ? 1 : 0;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      (pair[n] = pair[n] || []).push(g.applyMatrix4(m.matrixWorld).applyMatrix4(inverse)); done.push(m);
    });
    done.forEach(m => { m.removeFromParent(); m.geometry.dispose(); });
    sets.forEach((pair, material) => pair.forEach((parts, n) => { if (!parts) return; const m = new T.Mesh(T.mergeGeometries(parts), material); m.castShadow = n === 1; m.receiveShadow = true; group.add(m); }));
  }

  /* ---------- the room: 1 unit = 16 pet pixels ---------- */
  const HALF = 4.6, BACK = -2.4, FRONT = 2.1, TALL = 5.6;
  const WIN = { x: -2.55, y: 2.2, w: 1.75, h: 1.5 };
  const lampAt = new T.Vector3(3.62, 1.98, BACK + 0.42);
  const PLANT = { x: 1.84, y: 1.19, z: BACK + 0.42 }, BED = [place(0.8, 0)[0], place(0, 0.76)[1] - 0.03], FOOD = [-2.58, 1.25];

  { // floor and walls
    const deep = FRONT - BACK;
    box(HALF * 2 + 6, 0.25, deep + 2.6, [WOOD_DARK, WOOD_DARK, mat(0xffffff, { map: tile("floor", (HALF * 2 + 6) / 4, (deep + 2.6) / 1.5) }), WOOD_DARK, WOOD_DARK, WOOD_DARK], 0, -0.125, (BACK + FRONT) / 2 + 1.2);
    const paper = (w, h) => mat(0xffffff, { map: tile("wall", w / 0.75, h / 0.875) });
    const L = WIN.x - WIN.w / 2, R = WIN.x + WIN.w / 2, B = WIN.y - WIN.h / 2, U = WIN.y + WIN.h / 2;
    const back = new T.Shape([[-HALF, 0], [HALF, 0], [HALF, TALL], [-HALF, TALL]].map(q => new T.Vector2(...q)));
    back.holes.push(new T.Path([[L, B], [L, U], [R, U], [R, B]].map(q => new T.Vector2(...q))));
    add(new T.ShapeGeometry(back), mat(0xffffff, { map: tile("wall", 1 / 0.75, 1 / 0.875) }), 0, 0, BACK);   // one piece, with the window cut out
    for (const s of [-1, 1]) box(0.2, TALL, deep + 0.2, paper(deep, TALL), s * (HALF + 0.1), TALL / 2, (BACK + FRONT) / 2 - 0.1);
    // wainscot, chair rail and baseboard on three sides
    const rail = (w, x, z, turn) => {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = turn; still.add(g);
      box(w, 0.95, 0.04, mat(0xffffff, { map: tile("panel", w, 1) }), 0, 0.5, 0.02, g, false);
      box(w, 0.08, 0.1, WOOD_LIGHT, 0, 1.0, 0.05, g); box(w, 0.2, 0.08, WOOD, 0, 0.1, 0.05, g);
    };
    rail(HALF * 2, 0, BACK, 0); rail(deep, -HALF, (BACK + FRONT) / 2, Math.PI / 2); rail(deep, HALF, (BACK + FRONT) / 2, -Math.PI / 2);
    // unseen screens, so daylight only gets in through the window
    const shade = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    box(24, 12, 0.1, shade, 0, U + 6, BACK - 0.22); box(24, 4, 0.1, shade, 0, B - 2, BACK - 0.22);
    box(12, 12, 0.1, shade, L - 6, 2, BACK - 0.22); box(12, 12, 0.1, shade, R + 6, 2, BACK - 0.22);
  }

  { // window frame, sill, curtains
    const { x, y, w, h } = WIN, z = BACK + 0.02;
    for (const s of [-1, 1]) { box(0.13, h + 0.26, 0.2, WOOD, x + s * (w / 2 + 0.03), y, z); box(w + 0.2, 0.13, 0.2, WOOD, x, y + s * (h / 2 + 0.03), z); }
    box(0.07, h, 0.08, WOOD_LIGHT, x, y, BACK - 0.08); box(w, 0.07, 0.08, WOOD_LIGHT, x, y, BACK - 0.08);
    box(w + 0.5, 0.09, 0.42, WOOD_LIGHT, x, y - h / 2 - 0.1, BACK + 0.16);
    const rodY = y + h / 2 + 0.3;
    const rod = add(new T.CylinderGeometry(0.035, 0.035, w + 1.3, 8), GOLD, x, rodY, BACK + 0.24); rod.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) add(new T.SphereGeometry(0.08, 10, 8), GOLD, x + s * (w / 2 + 0.68), rodY, BACK + 0.24);
    const cloth = mat(0xb8472f, { side: T.DoubleSide });
    for (const s of [-1, 1]) {
      const g = new T.PlaneGeometry(0.62, h + 0.62, 30, 16), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / 0.62 + 0.5, v = 0.5 - p.getY(i) / (h + 0.62);
        const tie = 1 - 0.45 * Math.exp(-(((v - 0.62) / 0.13) ** 2));                  // gathered at the tie-back
        p.setX(i, s * ((u * tie) * -0.62 + 0.31)); p.setZ(i, Math.sin(u * 19) * 0.05 * (0.6 + v * 0.7));
      }
      g.computeVertexNormals();
      add(g, cloth, x + s * (w / 2 + 0.24), rodY - (h + 0.62) / 2, BACK + 0.25);
      box(0.36, 0.07, 0.17, GOLD, x + s * (w / 2 + 0.38), rodY - (h + 0.62) * 0.62, BACK + 0.25);
    }
  }

  { // framed specimen, rug
    box(1.0, 1.25, 0.07, [WOOD, WOOD, WOOD, WOOD, mat(0xffffff, { map: load("specimen") }), WOOD], -0.35, 2.55, BACK + 0.04);
    const t = load("rug");
    const rug = add(new T.PlaneGeometry(4.6, 1.75), mat(0xffffff, { map: t, alphaTest: 0.5 }), 0.15, 0.012, 0.35, still, false);
    rug.rotation.x = -Math.PI / 2;
  }

  const lampShade = mat(0xf3c862, { emissive: 0xffb545, emissiveIntensity: 0, side: T.DoubleSide });
  { // low cabinet with books, and the things on top
    const g = new T.Group(); g.position.set(2.72, 0, BACK + 0.42); still.add(g);
    box(2.7, 0.1, 0.72, WOOD_LIGHT, 0, 1.14, 0, g); box(2.6, 0.08, 0.66, WOOD, 0, 0.18, 0, g); box(2.6, 0.95, 0.06, WOOD_DARK, 0, 0.65, -0.3, g);
    for (const x of [-1.27, 0, 1.27]) box(0.07, 0.95, 0.66, WOOD, x, 0.65, 0, g);
    for (const x of [-1.15, 1.15]) for (const z of [-0.24, 0.24]) box(0.1, 0.15, 0.1, WOOD_DARK, x, 0.07, z, g);
    const spines = [CORAL, TEAL, PAPER, GOLD, MOSS, CORAL, PAPER, TEAL];
    let x = -1.17;
    spines.forEach((m, i) => { const w = [0.12, 0.1, 0.14, 0.11, 0.1, 0.13, 0.09, 0.12][i], h = [0.62, 0.7, 0.55, 0.68, 0.6, 0.72, 0.56, 0.66][i]; box(w, h, 0.42, m, x + w / 2, 0.22 + h / 2, 0.02, g); x += w + 0.008; });
    [[TEAL, 0.62], [CORAL, 0.56], [GOLD, 0.5]].forEach(([m, w], i) => box(w, 0.1, 0.42, m, 0.4, 0.27 + i * 0.105, 0.02, g));
    box(0.42, 0.42, 0.4, WOOD_LIGHT, 0.97, 0.43, 0.02, g);
    // plant
    const plant = new T.Group(); plant.position.set(-0.88, 1.19, 0); g.add(plant);
    add(new T.CylinderGeometry(0.21, 0.15, 0.36, 12), flat(0xc2603f), 0, 0.18, 0, plant); add(new T.CylinderGeometry(0.24, 0.24, 0.08, 12), flat(0xcf7452), 0, 0.36, 0, plant);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, r = 0.12 + (i % 5) * 0.055, leaf = add(new T.IcosahedronGeometry(0.17, 0), i % 3 ? MOSS : MOSS_LIGHT, Math.cos(a) * r, 0.55 + (i % 4) * 0.13, Math.sin(a) * r * 0.8, plant);
      leaf.scale.set(0.75, 1.25, 0.5); leaf.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.7);
    }
    // covered wagon
    const w = new T.Group(); w.position.set(0.02, 1.19, 0.02); w.rotation.y = -0.18; g.add(w);
    box(0.74, 0.14, 0.36, WOOD, 0, 0.24, 0, w);
    const cover = add(new T.CylinderGeometry(0.24, 0.24, 0.72, 14, 1, false, 0, Math.PI), PAPER, 0, 0.31, 0, w); cover.rotation.set(0, 0, Math.PI / 2); cover.scale.y = 1;
    for (const s of [-1, 1]) for (const z of [-0.21, 0.21]) { const k = add(new T.TorusGeometry(0.1, 0.025, 6, 12), GOLD, s * 0.23, 0.13, z, w); for (let n = 0; n < 3; n++) { const b = box(0.2, 0.018, 0.018, GOLD, 0, 0, 0, k); b.rotation.z = n * Math.PI / 3; } }
    // lamp
    const lx = lampAt.x - 2.72;
    const base = add(new T.SphereGeometry(0.19, 14, 10), TEAL, lx, 1.36, 0, g); base.scale.y = 1.05;
    add(new T.CylinderGeometry(0.025, 0.025, 0.3, 8), INK, lx, 1.62, 0, g);
    add(new T.CylinderGeometry(0.19, 0.36, 0.44, 20, 1, true), lampShade, lx, 1.9, 0, g, false);
  }

  { // pet bed, bowls
    const g = new T.Group(); g.position.set(BED[0], 0, BED[1]); still.add(g);
    const rim = add(new T.TorusGeometry(0.92, 0.16, 10, 28), CORAL, 0, 0.15, 0, g); rim.rotation.x = Math.PI / 2; rim.scale.set(1, 0.62, 1);
    const pad = add(new T.CylinderGeometry(0.95, 0.95, 0.14, 26), mat(0xf0dfb6), 0, 0.07, 0, g, false); pad.scale.z = 0.62;
    [[TEAL, 0x8fd0e0, -3.25], [CORAL, 0x7e5233, FOOD[0]]].forEach(([m, inside, x]) => {
      add(new T.CylinderGeometry(0.24, 0.29, 0.18, 16), m, x, 0.09, 1.25);
      add(new T.CylinderGeometry(0.2, 0.2, 0.02, 16), mat(inside, { roughness: 0.35 }), x, 0.185, 1.25, still, false);
    });
  }


  /* ---------- seasonal things, shown by data-event on the room ---------- */
  const seasonal = { lights: new T.Group(), flowers: new T.Group(), leaves: new T.Group(), halloween: new T.Group() };
  const bulbs = [0xcf5d42, 0xf3c862, 0x4c9b95].map(c => mat(c, { emissive: c }));
  {
    const pts = [];
    for (let i = 0; i <= 60; i++) pts.push(new T.Vector3(mix(-HALF, HALF, i / 60), 3.72 - 0.22 * Math.abs(Math.sin(i / 60 * Math.PI * 4)), BACK + 0.1));
    add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, 0.014, 5), INK, 0, 0, 0, seasonal.lights, false);
    for (let i = 2; i < 60; i += 3) add(new T.SphereGeometry(0.055, 8, 6), bulbs[(i - 2) / 3 % 3], pts[i].x, pts[i].y - 0.08, pts[i].z, seasonal.lights, false).scale.y = 1.35;
    const petals = [flat(0xf3c862), flat(0xf6c7b8), flat(0xc9b3e6)];
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.5; add(new T.IcosahedronGeometry(0.075, 0), petals[i % 3], PLANT.x + Math.cos(a) * 0.32, PLANT.y + 0.62 + (i % 4) * 0.13, PLANT.z + 0.12 + Math.abs(Math.sin(a)) * 0.22, seasonal.flowers); }
    const fall = [0xc2492f, 0xe3a82b, 0xd27a2e].map(c => flat(c, { side: T.DoubleSide }));
    [[-3.6, -0.6], [-2.9, 0.2], [-1.5, 1.55], [-3.9, 0.7], [0.9, 1.75], [3.7, -0.9], [-0.6, -1.7]].forEach(([x, z], i) => { const l = add(new T.CircleGeometry(0.13, 5), fall[i % 3], x, 0.03, z, seasonal.leaves); l.rotation.set(-Math.PI / 2 + 0.15, 0, i * 1.3); l.scale.y = 1.5; });
    const orange = flat(0xe8842c), px = 1.05, pz = -1.95;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, s = add(new T.SphereGeometry(0.2, 8, 8), orange, px + Math.cos(a) * 0.13, 0.22, pz + Math.sin(a) * 0.13, seasonal.halloween); s.scale.y = 1.1; }
    box(0.07, 0.16, 0.07, MOSS, px, 0.5, pz, seasonal.halloween);
  }
  merge(still); Object.values(seasonal).forEach(g => { merge(g); g.visible = false; scene.add(g); });

  /* ---------- lights ---------- */
  const sky = new T.HemisphereLight(0xffffff, 0xb08060, 1); scene.add(sky);
  const sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; scene.add(sun, sun.target);
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  const fill = new T.DirectionalLight(0xfff1dc, 1); fill.castShadow = true; fill.position.set(-3.5, 7, 8); scene.add(fill);
  fill.shadow.mapSize.set(1024, 1024); Object.assign(fill.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 22 }); fill.shadow.bias = -0.0008; fill.shadow.normalBias = 0.02; fill.shadow.radius = 4;
  const lamp = new T.PointLight(0xffc489, 0, 18, 1.15); lamp.position.copy(lampAt); lamp.position.z += 0.1; lamp.castShadow = true; scene.add(lamp);
  lamp.shadow.mapSize.set(512, 512); lamp.shadow.bias = -0.004; lamp.shadow.normalBias = 0.03; lamp.shadow.radius = 3;


  /* ---------- outside the window ---------- */
  const outside = document.createElement("canvas"); outside.width = 96; outside.height = 72;
  const outsideTex = pixels(outside);
  { const m = new T.Mesh(new T.PlaneGeometry(6, 4.5), new T.MeshBasicMaterial({ map: outsideTex })); m.position.set(-2.75, 2.1, BACK - 1.6); scene.add(m); }
  const ca = new T.Color(), cb = new T.Color();
  const blend = (x, y, t) => "#" + ca.set(x).lerp(cb.set(y), clamp(t, 0, 1)).getHexString();
  const LAND = { spring: ["#a9c97a", "#6ea04a", "#98c46a"], summer: ["#87a55e", "#5b7d3a", "#6f9a47"], autumn: ["#b99a55", "#8d7a3a", "#d27a2e"], winter: ["#d5dee6", "#f1f4f5", ""] };
  const GREY = { clear: 0, partly: 0.15, cloudy: 0.75, fog: 0.85, rain: 0.9, storm: 1, snow: 0.8 };   // how overcast
  let light = { day: 1, low: 0, along: 0.5 }, birdAt = -1e9;
  function drawOutside(now) {
    const c = outside.getContext("2d"), { day, low, along } = light, wx = api.room.dataset.wx, grey = GREY[wx] || 0;
    const top = blend(blend(blend("#18214a", "#7cc0dc", day), "#7a6a9c", low * 0.75), blend("#2c3350", wx === "rain" || wx === "storm" ? "#8496a3" : "#b4c3cc", day), grey);
    const base = blend(blend(blend("#34406f", "#c4e6ee", day), "#f2a56f", low), blend("#3d4562", "#cdd8dd", day), grey * 0.85);
    for (let i = 0; i < 12; i++) { c.fillStyle = blend(top, base, i / 10); c.fillRect(0, i * 6, 96, 6); }
    const disc = (x, y, r, f) => { c.fillStyle = f; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r + r * 0.6 - j * j)); c.fillRect(Math.round(x - w), Math.round(y + j), w * 2 + 1, 1); } };
    if (grey < 0.5) {
      if (day < 0.35) { c.fillStyle = "#e9ecff"; for (let i = 0; i < 40; i++) c.fillRect((i * 37 + 11) % 96, (i * 23) % 44, 1, 1); }
      if (along >= 0 && along <= 1) disc(mix(32, 66, along), 46 - Math.sin(along * Math.PI) * 28, 4, blend("#f6cf5a", "#ef6f45", low)); else disc(52, 30, 3, "#f3ecc4");
    }
    c.fillStyle = blend(blend("#4a5480", "#ffffff", day * 0.9 + low * 0.3), blend("#4b5370", wx === "rain" || wx === "storm" ? "#6f7f8b" : "#e8eef0", day), grey);
    const drift = api.reduce() ? 0 : now / 9000 % 96;
    for (const [x, y] of grey < 0.1 ? [[30, 20]] : grey < 0.5 ? [[30, 20], [56, 30], [74, 15]] : [[22, 16], [34, 24], [48, 14], [58, 25], [70, 18], [84, 27], [6, 22]]) { const cx = Math.round((x + drift) % 108) - 12; c.fillRect(cx, y, 14, 3); c.fillRect(cx + 3, y - 2, 7, 2); }
    const dark = clamp(day + low * 0.5, 0.25, 1) * (1 - grey * 0.15), tone = f => blend("#1a2038", f, dark);
    const [far, near, tree] = wx === "snow" ? LAND.winter : LAND[api.room.dataset.season] || LAND.summer;
    const hill = (f, y0, amp, k, p) => { c.fillStyle = f; for (let x = 0; x < 96; x++) { const y = Math.round(y0 + Math.sin(x / k + p) * amp); c.fillRect(x, y, 1, 72 - y); } };
    hill(tone(far), 45, 2, 9, 1); hill(tone(near), 50, 2, 13, 4);
    c.fillStyle = tone("#5e3a24"); c.fillRect(40, 36, 2, 16); c.fillRect(37, 38, 3, 1); c.fillRect(42, 40, 4, 1); c.fillRect(36, 35, 1, 3); c.fillRect(46, 37, 1, 3); c.fillRect(38, 41, 2, 1); c.fillRect(41, 32, 1, 4);
    if (tree) { disc(41, 34, 6, tone(tree)); }
    if (wx === "fog") { c.fillStyle = "rgba(225,232,236,.45)"; c.fillRect(0, 0, 96, 72); }
    if (wx === "rain" || wx === "storm") { c.fillStyle = "rgba(235,243,250,.6)"; for (let i = 0; i < 60; i++) { const y = (i * 29 + now / 9) % 78 - 4; c.fillRect((i * 41 + 7 - (y >> 2) + 96) % 96, y | 0, 1, 3); } }
    if (wx === "snow") { c.fillStyle = "#fff"; for (let i = 0; i < 55; i++) { const y = (i * 31 + now / 90) % 74 - 1; c.fillRect(((i * 47 + Math.sin(now / 1400 + i) * 2) | 0) % 96, y | 0, 1 + (i % 3 === 0), 1 + (i % 3 === 0)); } }
    const b = (now - birdAt) / 2600;
    if (b >= 0 && b < 1) { const x = Math.round(mix(12, 80, b)), y = Math.round(mix(36, 18, b)), up = now / 160 & 1; c.fillStyle = "#2a2622"; c.fillRect(x, y, 3, 2); c.fillRect(x - 3, y - (up ? 2 : 0), 3, 1); c.fillRect(x + 3, y - (up ? 2 : 0), 3, 1); }
    outsideTex.needsUpdate = true;
  }

  /* ---------- daylight, weather and lamp ---------- */
  const petTint = new T.Color(), lampTint = new T.Color(0xffc98a);
  let lampLevel = 0;
  function refresh() {
    const now = Date.now(), sunAt = api.sunTimes(now), m = v => v * MIN, d = api.room.dataset, grey = GREY[d.wx] || 0;
    const along = (now - sunAt.rise) / (sunAt.set - sunAt.rise), up = along > 0 && along < 1, height = Math.sin(clamp(along, 0, 1) * Math.PI);
    const day = smooth(sunAt.rise - m(35), sunAt.rise + m(45), now) * (1 - smooth(sunAt.set - m(45), sunAt.set + m(35), now));
    const low = (1 - grey) * Math.max(smooth(sunAt.rise - m(35), sunAt.rise, now) * (1 - smooth(sunAt.rise + m(10), sunAt.rise + m(90), now)), smooth(sunAt.set - m(100), sunAt.set - m(15), now) * (1 - smooth(sunAt.set + m(5), sunAt.set + m(40), now)));
    light = { day, low, along };
    // Which way the window faces is made up: these angles are chosen so the light reaches the rug.
    const a = up ? mix(-0.15, 0.95, along) : 0.45, el = up ? mix(0.36, 0.62, height) : 0.6;
    sun.position.set(WIN.x - Math.sin(a) * Math.cos(el) * 14, WIN.y + Math.sin(el) * 14, BACK - Math.cos(a) * Math.cos(el) * 14); sun.target.position.set(WIN.x, WIN.y, BACK);
    sun.color.set(up ? blend("#fff0cf", "#ff9a55", low) : "#9db4ff");
    sun.intensity = (up ? mix(2.6, 4.6, smooth(0, 0.35, height)) : 1.5) * (1 - 0.95 * smooth(0.1, 0.75, grey));
    sky.color.set(blend(blend(blend("#7f8fd0", "#fff6e6", day), "#ffc79a", low * 0.6), blend("#7f8fd0", "#dfe8f0", day), grey * 0.7));
    sky.groundColor.set(blend("#56426a", "#dcb28c", day)); sky.intensity = mix(1.25, 2.1, day) * (1 - 0.12 * grey);
    fill.intensity = mix(0.35, 1.5, day) * (1 - 0.3 * grey); fill.color.set(blend("#8a93d8", "#fff1dc", day));
    lampLevel = d.lamp === "on" ? 1 : d.lamp === "off" ? 0 : Math.max(smooth(0.1, 0.8, 1 - day), d.wx === "rain" || d.wx === "storm" ? 0.75 : 0);
    lamp.intensity = 6.5 * lampLevel; lampShade.emissiveIntensity = mix(0.05, 1.0, lampLevel);
    lamp.shadow.autoUpdate = lampLevel > 0; lamp.shadow.needsUpdate = true;
    bulbs.forEach(b => { b.emissiveIntensity = mix(0.25, 1.6, 1 - day); });
    petTint.set(blend(blend("#9a9cc6", "#ffffff", day), "#ffdcbc", low * 0.6));
    for (const k in seasonal) seasonal[k].visible = d.event === k || (k === "leaves" && d.event === "halloween");
    drawOutside(performance.now());
  }

  /* ---------- pets, ball and the small things over them ---------- */
  const FRAME = { stand: 0, sit: 3, lie: 4, happy: 5 };
  const under = new T.MeshBasicMaterial({ color: 0x1a0f08, transparent: true, opacity: 0.22, depthWrite: false });
  const disc = new T.CircleGeometry(0.6, 24).rotateX(-Math.PI / 2);
  const actors = api.pets.map(p => {
    const sheet = art[p.def.id], map = pixels(sheet.canvas); map.repeat.set(1 / 8, 1 / 2);
    const material = new T.MeshBasicMaterial({ map, alphaTest: 0.5, side: T.DoubleSide });
    const body = new T.Mesh(new T.PlaneGeometry(2, 1.5).translate(0, 0.75 - 1 / 16, 0), material); body.castShadow = true;
    const shadow = new T.Mesh(disc, under), z = glyph(["#####", "...#.", "..#..", ".#...", "#####"], "#2f7f7b"), perk = glyph(["##", "##", "##", "##", "..", "..", "##", "##"], "#c2492f");
    z.scale.setScalar(0.65); scene.add(body, shadow, z, perk);
    const actor = { p, sheet, map, material, body, shadow, z, perk, hopAt: -1, seed: Math.random() * 7 };
    body.userData.actor = actor; return actor;
  });
  const ring = new T.Mesh(new T.RingGeometry(0.82, 0.9, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x2f7f7b, transparent: true, opacity: 0.75, depthWrite: false })); scene.add(ring);
  const ball = new T.Group(); ball.visible = false; scene.add(ball);
  add(new T.SphereGeometry(0.17, 16, 12), CORAL, 0, 0, 0, ball); add(new T.TorusGeometry(0.168, 0.02, 6, 20), PAPER, 0, 0, 0, ball, false);
  const kibble = new T.Group(); kibble.visible = false; scene.add(kibble);
  for (let i = 0; i < 9; i++) add(new T.IcosahedronGeometry(0.055, 0), i % 2 ? WOOD : WOOD_LIGHT, FOOD[0] + Math.cos(i * 2.4) * 0.1, 0.21 + (i < 3 ? 0.05 : 0), FOOD[1] + Math.sin(i * 2.4) * 0.1, kibble, false);
  merge(kibble);

  const drops = [];                                                // hearts and the falling leaf
  const heartShape = new T.Shape(), half = [[0, -3], [1, -3], [1, -2], [2, -2], [2, -1], [3, -1], [3, 0], [3.5, 0], [3.5, 2], [2.5, 2], [2.5, 3], [1, 3], [1, 2], [0, 2]];
  half.concat(half.slice().reverse().map(([x, y]) => [-x, y])).forEach(([x, y], i) => heartShape[i ? "lineTo" : "moveTo"](x / 16, y / 16));
  const heartGeo = new T.ShapeGeometry(heartShape), heartMat = new T.MeshBasicMaterial({ color: 0xd9482f, side: T.DoubleSide });
  const leafGeo = new T.CircleGeometry(0.12, 5), leafMat = new T.MeshBasicMaterial({ color: 0x5b7d3a, side: T.DoubleSide });
  function drop(kind, x, y, z, wait) {
    const m = new T.Mesh(kind === "heart" ? heartGeo : leafGeo, kind === "heart" ? heartMat : leafMat);
    m.position.set(x, y, z); if (kind === "heart") m.scale.setScalar(0.62); m.visible = false; scene.add(m); drops.push({ m, kind, x, y, at: performance.now() + wait });
  }

  // Where a pet is this instant, part way through a walk included.
  function spot(p, now) {
    if (!p.moving || !p.walk) return place(p.fx, p.ft);
    const k = clamp((now - p.walk.at) / p.walk.ms, 0, 1);
    return place(mix(p.walk.fx, p.fx, k), mix(p.walk.ft, p.ft, k));
  }
  function pose(now) {
    const calm = api.reduce(), turn = 0.18;
    for (const a of actors) {
      const p = a.p, [x, z] = spot(p, now), on = p.el.classList;
      const blink = !calm && (now / 1000 + a.seed) % 6 > 5.8;
      const f = p.pose === "walk" ? 1 + (now / 250 & 1) : blink && p.pose === "stand" ? 6 : blink && p.pose === "sit" ? 7 : FRAME[p.pose] || 0;
      a.map.offset.set(f / 8, p.dir > 0 ? 0.5 : 0);
      if (!on.contains("hop")) a.hopAt = -1; else if (a.hopAt < 0) a.hopAt = now;
      let y = 0;
      if (!calm && a.hopAt >= 0) y = Math.abs(Math.sin((now - a.hopAt) / 1000 * Math.PI * 2)) * 0.3;
      if (!calm && on.contains("munch")) y = (now / 150 & 1) * -0.05;
      a.body.position.set(x, y, z); a.body.rotation.y = yaw;
      const off = p.pose === "sit" ? -0.3 * p.dir : 0;
      a.shadow.position.set(x + off, 0.022, z + 0.03); a.shadow.scale.set(p.pose === "sit" ? 0.9 : 1.1, 1, 0.3);
      if (p === api.selected()) ring.position.set(x + off * 0.6, 0.026, z + 0.03);
      a.perk.visible = on.contains("perked"); a.perk.position.set(x + 0.3 * p.dir, 1.75, z + 0.05); a.perk.rotation.y = yaw;
      const zt = calm ? 0.5 : now / 3000 % 1;
      a.z.visible = p.asleep; a.z.position.set(x + 0.55 * p.dir + zt * 0.15, 0.85 + zt * 0.4, z + 0.05); a.z.rotation.y = yaw; a.z.material.opacity = Math.sin(zt * Math.PI);
      const near = clamp(1.35 - Math.hypot(x - lampAt.x, (z - lampAt.z) * 0.9) / 6.5, 0, 1) * lampLevel;
      a.material.color.copy(petTint).lerp(lampTint, near * 0.85 * (1 - light.day * 0.8));
    }
    ring.scale.set(1.15, 1, 0.36);
    const b = api.ball(); ball.visible = b.shown;
    if (b.shown) {
      const k = b.from ? 1 - (1 - clamp((now - b.at) / 1000, 0, 1)) ** 3 : 1, e = place(b.to.fx, b.to.ft), s = b.from ? place(b.from.fx, b.from.ft) : e;
      ball.position.set(mix(s[0], e[0], k), 0.17 + (calm ? 0 : Math.abs(Math.sin(k * Math.PI * 3)) * 0.3 * (1 - k)), mix(s[1], e[1], k) + 0.12); ball.rotation.z = -ball.position.x * 5;
    }
    kibble.visible = api.foodOut();
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], age = (now - d.at) / 1000, life = d.kind === "heart" ? 1.3 : 1.8;
      d.m.visible = age > 0; d.m.rotation.y = yaw;
      if (d.kind === "heart") d.m.position.y = d.y + (calm ? 0 : age * 0.7);
      else { d.m.position.y = Math.max(0.05, d.y - age * 1.2); d.m.position.x = d.x + Math.sin(age * 5) * 0.12; d.m.rotation.z = age * 3; }
      if (age > life) { scene.remove(d.m); drops.splice(i, 1); }
    }
    yaw += (yawTo - yaw) * turn; pitch += (pitchTo - pitch) * turn; aim();
  }

  /* ---------- size ---------- */
  let sharp = Math.min(window.devicePixelRatio || 1, 2);
  function resize() {
    const w = api.stage.clientWidth, h = api.stage.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(sharp); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = camera.aspect < 1.45 ? 26.8 : 27; camera.updateProjectionMatrix();
  }

  /* ---------- taps and looking around ---------- */
  const targets = [];
  const target = (name, w, h, d, x, y, z) => { const m = box(w, h, d, INK, x, y, z, scene, false); m.visible = false; m.userData.tap = name; targets.push(m); };
  target("window", WIN.w + 1.2, WIN.h + 0.5, 0.3, WIN.x, WIN.y, BACK); target("plant", 0.9, 1.2, 0.7, PLANT.x, PLANT.y + 0.55, PLANT.z);
  target("lamp", 0.8, 1.1, 0.6, lampAt.x, 1.7, lampAt.z); target("bed", 2.2, 0.35, 1.4, BED[0], 0.17, BED[1]);
  const ray = new T.Raycaster(), at = new T.Vector2();
  // True where the pet is drawn, or within a few of its pixels, so small pets are still easy to tap.
  function touchesPet(hit) {
    const a = hit.object.userData.actor, u = hit.uv.x / 8 + a.map.offset.x, v = 1 - (hit.uv.y / 2 + a.map.offset.y);
    const d = a.sheet.ctx.getImageData(clamp(Math.round(u * 1024) - 8, 0, 1008), clamp(Math.round(v * 192) - 8, 0, 176), 16, 16).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 128) return true;
    return false;
  }
  function find(e) {
    const r = canvas.getBoundingClientRect();
    at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(at, camera);
    const pet = ray.intersectObjects(actors.map(a => a.body), false).find(touchesPet);
    if (pet) return { pet: pet.object.userData.actor.p };
    const thing = ray.intersectObjects(targets, false)[0];
    return thing ? { tap: thing.object.userData.tap } : null;
  }
  let grab = null;
  canvas.addEventListener("pointerdown", e => { if (e.isPrimary) grab = { x: e.clientX, y: e.clientY, yaw: yawTo, pitch: pitchTo, moved: false }; });
  window.addEventListener("pointermove", e => {
    if (!grab) { if (e.target === canvas && e.pointerType === "mouse") canvas.classList.toggle("over", !!find(e)); return; }
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (Math.hypot(dx, dy) > 8) grab.moved = true;
    if (!grab.moved) return;
    yawTo = clamp(grab.yaw - dx * 0.0022, -0.42, 0.42);
    if (e.pointerType === "mouse") pitchTo = clamp(grab.pitch + dy * 0.008, -1.1, 1.6);
  });
  window.addEventListener("pointerup", e => {
    if (grab && !grab.moved && e.target === canvas) { const hit = find(e); if (hit) { if (hit.pet) api.taps.pet(hit.pet); else api.taps[hit.tap](); } }
    grab = null;
  });
  window.addEventListener("pointercancel", () => { grab = null; });

  /* ---------- go ---------- */
  let last = -1e9, before = 0, slow = 0, ticks = 0, drawn = 0;
  function frame(now) {
    // If this device can't keep up, draw fewer pixels, then drop the lamp's shadows.
    const gap = now - before; before = now;
    if (!api.paused() && gap < 400) {
      ticks++; slow += gap;
      if (ticks >= 90) {
        if (slow / ticks > 40) { if (sharp > 1) { sharp = Math.max(1, sharp - 0.5); resize(); } else lamp.castShadow = false; }
        ticks = slow = 0;
      }
    }
    if (api.paused() || now - last < (api.reduce() ? 200 : 30)) return;   // 30 frames a second is plenty, and kinder to batteries
    last = now;
    if (!api.reduce() && now - drawn > (now - birdAt < 2700 ? 60 : /rain|storm|snow/.test(api.room.dataset.wx) ? 110 : 2000)) { drawn = now; drawOutside(now); }
    pose(now); renderer.render(scene, camera);
  }
  canvas.addEventListener("webglcontextlost", () => { renderer.setAnimationLoop(null); canvas.remove(); api.lost(); });
  api.stage.appendChild(canvas); resize(); refresh(); pose(performance.now()); renderer.render(scene, camera);
  new ResizeObserver(() => { resize(); pose(performance.now()); renderer.render(scene, camera); }).observe(api.stage);
  renderer.setAnimationLoop(frame);

  return {
    refresh,
    lampLit: () => lampLevel > 0.5,
    bird: () => { birdAt = performance.now(); if (api.reduce()) { birdAt -= 1200; drawOutside(performance.now()); setTimeout(() => { birdAt = -1e9; drawOutside(performance.now()); }, 1400); } },
    leaf: () => drop("leaf", PLANT.x - 0.1, PLANT.y + 0.7, PLANT.z + 0.55, 0),
    hearts: (p, count) => { const [x, z] = place(p.fx, p.ft); for (let i = 0; i < count; i++) drop("heart", x + (i - 1) * 0.35, 1.5, z + 0.1, i * 220); }
  };
}
