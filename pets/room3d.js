/* The pets' living room in 3D, drawn with three.js over the flat room in index.html.
   pets.js still runs everything: where the pets are, what they do, taps, weather, seasons. This file only
   draws it. If it can't start, or the graphics context is lost, the flat room shows instead.

   The pets are modelled in pets3d.js. The furniture is built from simple shapes below; wallpaper, panelling,
   floor, rug and the framed specimen are small PNGs in /assets/pets/room/, which can be edited in any pixel editor.

   The ?v= numbers keep browsers from using an old copy. This file and pets3d.js follow the number in
   pets/index.html. Raise the one below when three-room.js is rebuilt. */
import * as T from "/assets/vendor/three-room.js?v=2";
const { buildPet, movePet } = await import("/pets/pets3d.js" + new URL(import.meta.url).search);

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
// Tiny pixel pictures for the "!" and "z" over a pet.
function glyph(rows, color) {
  const c = document.createElement("canvas"); c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext("2d"); x.fillStyle = color;
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "#") x.fillRect(i, j, 1, 1); }));
  return new T.Mesh(new T.PlaneGeometry(c.width / 16, c.height / 16), new T.MeshBasicMaterial({ map: pixels(c), transparent: true, alphaTest: 0.1 }));
}

export async function start(api) {
  const art = {};
  await Promise.all(["wall", "panel", "floor", "rug", "specimen"].map(async n => { art[n] = await image(`/assets/pets/room/${n}.png`); }));

  /* ---------- renderer and camera ---------- */
  const canvas = document.createElement("canvas"); canvas.className = "view3d";
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });   // throws without WebGL; pets.js then keeps the flat room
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
  const lampAt = new T.Vector3(3.76, 1.98, BACK + 0.42);
  const PLANT = { x: 1.72, y: 1.19, z: BACK + 0.42 }, BED = [place(0.8, 0)[0], place(0, 0.76)[1] - 0.03], FOOD = [-2.58, 1.25];
  // Where cats can jump up to, and which way they face there.
  const PERCH = { sill: { x: WIN.x + 0.05, y: WIN.y - WIN.h / 2 - 0.055, z: BACK + 0.24, face: -0.3 }, cabinet: { x: 2.43, y: 1.19, z: BACK + 0.36, face: -1.45 } };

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
    box(w + 0.5, 0.09, 0.56, WOOD_LIGHT, x, y - h / 2 - 0.1, BACK + 0.23);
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
    const plant = new T.Group(); plant.position.set(PLANT.x - 2.72, 1.19, 0); g.add(plant);
    add(new T.CylinderGeometry(0.21, 0.15, 0.36, 12), flat(0xc2603f), 0, 0.18, 0, plant); add(new T.CylinderGeometry(0.24, 0.24, 0.08, 12), flat(0xcf7452), 0, 0.36, 0, plant);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, r = 0.12 + (i % 5) * 0.055, leaf = add(new T.IcosahedronGeometry(0.17, 0), i % 3 ? MOSS : MOSS_LIGHT, Math.cos(a) * r, 0.55 + (i % 4) * 0.13, Math.sin(a) * r * 0.8, plant);
      leaf.scale.set(0.75, 1.25, 0.5); leaf.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.7);
    }
    // covered wagon
    const w = new T.Group(); w.position.set(0.31, 1.19, 0.02); w.rotation.y = -0.18; w.scale.setScalar(0.85); g.add(w);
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

  // Rain on the glass: drops gather, then run down and leave a trail.
  const glass = document.createElement("canvas"); glass.width = 224; glass.height = 192;
  const glassTex = new T.Texture(glass); glassTex.colorSpace = T.SRGBColorSpace; glassTex.generateMipmaps = false; glassTex.minFilter = T.LinearFilter;
  const pane = new T.Mesh(new T.PlaneGeometry(WIN.w, WIN.h), new T.MeshBasicMaterial({ map: glassTex, transparent: true, depthWrite: false })); pane.position.set(WIN.x, WIN.y, BACK - 0.09); pane.visible = false; scene.add(pane);
  const beads = [], g2 = glass.getContext("2d"), fresh = b => Object.assign(b, { x: Math.random() * 224, y: Math.random() * 180 - 8, r: 1 + Math.random() ** 2 * 3.4, wait: Math.random() * 9, v: 0, trail: [] });
  for (let i = 0; i < 95; i++) beads.push(fresh({}));
  let wetAt = 0;
  function drawRain(now) {
    const wx = api.room.dataset.wx, wet = wx === "rain" || wx === "storm"; pane.visible = wet; if (!wet) return;
    const dt = api.reduce() ? 0 : clamp((now - wetAt) / 1000, 0, 0.1); wetAt = now; g2.clearRect(0, 0, 224, 192); g2.lineCap = "round";
    for (const b of beads) {
      if (b.r > 2.1 && (b.wait -= dt) < 0) { b.v = Math.min(b.v + dt * 90, 40 + b.r * 22); b.y += b.v * dt; b.x += Math.sin(b.y / 9 + b.r * 9) * dt * 9; b.trail.push([b.x, b.y]); if (b.trail.length > 26) b.trail.shift(); }
      if (b.y > 200) { fresh(b); b.y = Math.random() * 60; }
      if (b.trail.length > 1) { g2.strokeStyle = "rgba(240,247,252,.28)"; g2.lineWidth = b.r * 0.9; g2.beginPath(); b.trail.forEach(([x, y], i) => i ? g2.lineTo(x, y) : g2.moveTo(x, y)); g2.stroke(); }
      const l = b.r * (1 + Math.min(b.v, 60) / 90);
      g2.fillStyle = "rgba(60,82,100,.35)"; g2.beginPath(); g2.ellipse(b.x, b.y, b.r, l * 1.15, 0, 0, 7); g2.fill();
      g2.fillStyle = "rgba(245,250,253,.62)"; g2.beginPath(); g2.ellipse(b.x + b.r * 0.12, b.y + l * 0.3, b.r * 0.74, l * 0.75, 0, 0, 7); g2.fill();
      g2.fillStyle = "#fff"; g2.fillRect(b.x - b.r * 0.4, b.y - l * 0.5, b.r * 0.45, b.r * 0.45);
    }
    glassTex.needsUpdate = true;
  }

  // Dust in the sunbeam: specks stay inside the light that comes through the window, down to the floor.
  const soft = document.createElement("canvas"); soft.width = soft.height = 32;
  { const c = soft.getContext("2d"), g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "#fff"); g.addColorStop(0.35, "rgba(255,255,255,.7)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }
  const DUST = 110, dustGeo = new T.BufferGeometry(), dustAt = new T.Float32BufferAttribute(new Float32Array(DUST * 3), 3); dustGeo.setAttribute("position", dustAt);
  const softTex = new T.Texture(soft); softTex.needsUpdate = true;
  const dust = new T.Points(dustGeo, new T.PointsMaterial({ map: softTex, color: 0xfff0cc, size: 0.075, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); dust.frustumCulled = false; scene.add(dust);
  const specks = Array.from({ length: DUST }, () => [Math.random(), Math.random(), Math.random(), Math.random() * 7]), beam = new T.Vector3();
  function floatDust(now) {
    dust.visible = dust.material.opacity > 0.03; if (!dust.visible) return;
    const t = api.reduce() ? 0 : now / 1000; beam.copy(sun.target.position).sub(sun.position).normalize();
    specks.forEach(([u, v, w, s], i) => {
      const x = WIN.x + (u - 0.5) * WIN.w * 0.92, y = WIN.y + (v - 0.5) * WIN.h * 0.92, far = y / -beam.y, k = ((w + t * 0.004) % 1) * far;
      dustAt.setXYZ(i, x + beam.x * k + Math.sin(t * 0.21 + s) * 0.09, y + beam.y * k + Math.sin(t * 0.17 + s * 2) * 0.1, BACK + 0.3 + beam.z * k + Math.cos(t * 0.19 + s) * 0.09);
    });
    dustAt.needsUpdate = true;
  }

  /* ---------- scrapbook finds, on a shelf that goes up with the first one ---------- */
  const SHELF = { x: 2.72, y: 2.74, z: BACK + 0.2 }, shelves = [0, 1].map(i => { const g = new T.Group(); g.position.set(SHELF.x, SHELF.y + i * 0.46, SHELF.z); box(2.5, 0.06, 0.36, WOOD_LIGHT, 0, -0.03, 0, g); for (const s of [-0.95, 0.95]) box(0.06, 0.14, 0.24, WOOD, s, -0.13, -0.04, g); g.visible = false; scene.add(g); return g; });
  const steel = mat(0xb9bec4, { roughness: 0.3, metalness: 0.5 }), brass = mat(0xe6b33c, { roughness: 0.28, metalness: 0.4 }), leafy = mat(0x5f8a3c, { side: T.DoubleSide });
  const ring3 = (g, r, thick, m, x, y, z) => add(new T.TorusGeometry(r, thick, 8, 28), m, x, y, z, g);
  const path = (g, pts, r, m) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => new T.Vector3(q[0], q[1], q[2] || 0))), 48, r, 7), m, 0, 0, 0, g);
  const FINDS = {
    "a single sock": g => { path(g, [[-0.03, 0.27], [-0.03, 0.14], [0, 0.075], [0.11, 0.06]], 0.055, TEAL); add(new T.SphereGeometry(0.056, 12, 10), PAPER, 0.115, 0.06, 0, g); add(new T.CylinderGeometry(0.064, 0.064, 0.06, 16), PAPER, -0.03, 0.27, 0, g); },
    "a bottle cap": g => { const c = add(new T.CylinderGeometry(0.095, 0.115, 0.05, 21), CORAL, 0, 0.11, 0, g); c.rotation.x = 1.25; const d = add(new T.CylinderGeometry(0.06, 0.06, 0.054, 20), PAPER, 0, 0.111, 0.002, g); d.rotation.x = 1.25; },
    "a very small leaf": g => { const s = new T.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.13, 0.05, 0.1, 0.19, 0, 0.27); s.bezierCurveTo(-0.1, 0.19, -0.13, 0.05, 0, 0); const l = add(new T.ShapeGeometry(s), leafy, 0, 0.02, 0.02, g); l.rotation.set(-0.2, 0.25, -0.3); },
    "a paper clip": g => { const p = path(g, [[0.045, 0.08], [0.045, 0.22], [0, 0.265], [-0.045, 0.22], [-0.045, 0.06], [-0.005, 0.02], [0.03, 0.06], [0.025, 0.19], [-0.005, 0.215], [-0.022, 0.18], [-0.022, 0.1]], 0.009, steel); p.rotation.set(-0.2, 0.3, -0.25); },
    "a rubber band": g => { const r = ring3(g, 0.1, 0.014, mat(0xd9825a), 0, 0.12, 0); r.scale.set(0.8, 1.05, 1); r.rotation.y = 0.5; },
    "a button": g => { const b = new T.Group(); b.position.set(0, 0.12, 0); b.rotation.x = -0.2; g.add(b); const d = add(new T.CylinderGeometry(0.1, 0.1, 0.03, 26), TEAL, 0, 0, 0, b); d.rotation.x = Math.PI / 2; ring3(b, 0.092, 0.016, TEAL, 0, 0, 0.014); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new T.SphereGeometry(0.014, 8, 6), INK, x * 0.026, y * 0.026, 0.014, b); },
    "a jingle bell": g => { add(new T.SphereGeometry(0.1, 20, 14), brass, 0, 0.1, 0, g); const s = box(0.13, 0.014, 0.014, INK, 0, 0.075, 0.094, g); s.rotation.x = 0.2; ring3(g, 0.026, 0.009, brass, 0, 0.215, 0); },
    "a bit of yarn": g => { const wool = mat(0xc96f86); add(new T.SphereGeometry(0.105, 18, 14), wool, 0, 0.11, 0, g); for (let i = 0; i < 7; i++) { const r = ring3(g, 0.104, 0.012, wool, 0, 0.11, 0); r.rotation.set(i * 0.9, i * 1.7, 0); } path(g, [[0.08, 0.05, 0.06], [0.13, 0.012, 0.08], [0.17, 0.012, 0.03], [0.2, 0.012, 0.08]], 0.01, wool); },
    "a feather from the windowsill": g => { const s = new T.Shape(); s.moveTo(0, 0.05); s.bezierCurveTo(0.075, 0.09, 0.07, 0.24, 0.01, 0.32); s.bezierCurveTo(-0.05, 0.26, -0.065, 0.12, 0, 0.05); const f = new T.Group(); f.rotation.set(-0.15, 0.2, -0.45); f.position.x = -0.06; g.add(f); add(new T.ShapeGeometry(s), mat(0x7c93a8, { side: T.DoubleSide }), 0, 0, 0, f); path(f, [[0, 0, 0.004], [0.004, 0.16, 0.006], [0.008, 0.3, 0.004]], 0.006, PAPER); },
    "a four-leaf clover": g => { path(g, [[0.03, 0], [0.012, 0.09], [0, 0.17]], 0.009, leafy); for (let i = 0; i < 4; i++) { const h = new T.Group(); h.position.set(0, 0.18, 0.01); h.rotation.z = i * Math.PI / 2 + 0.78; g.add(h); for (const s of [-1, 1]) add(new T.SphereGeometry(0.04, 12, 8), leafy, s * 0.024, 0.062, 0, h).scale.z = 0.25; add(new T.SphereGeometry(0.034, 12, 8), leafy, 0, 0.034, 0, h).scale.z = 0.25; } },
    "a tiny acorn": g => { const a = new T.Group(); a.rotation.z = -0.35; a.position.y = 0.1; g.add(a); add(new T.SphereGeometry(0.075, 16, 14), mat(0xb5793a, { roughness: 0.45 }), 0, 0, 0, a).scale.y = 1.25; add(new T.SphereGeometry(0.086, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), WOOD_DARK, 0, 0.026, 0, a); add(new T.CylinderGeometry(0.01, 0.013, 0.05, 6), WOOD_DARK, 0, 0.13, 0, a); },
    "a smooth pebble": g => { const s = add(new T.SphereGeometry(0.11, 20, 14), mat(0x8f9aa0, { roughness: 0.4 }), 0, 0.065, 0, g); s.scale.set(1.15, 0.6, 0.85); s.rotation.y = 0.4; }
  };
  const kept = new Map();                                           // find name -> { g, at }
  function showFinds() {
    const list = api.found().filter(n => FINDS[n]), now = performance.now();
    for (const [n, k] of kept) if (!list.includes(n)) { k.g.removeFromParent(); kept.delete(n); }
    list.forEach((n, i) => {
      if (!kept.has(n)) { const g = new T.Group(); FINDS[n](g); merge(g); g.scale.setScalar(1.15); kept.set(n, { g, at: before && !api.reduce() ? now : -1e9 }); }
      const g = kept.get(n).g; g.position.set((i % 6 - 2.5) * 0.4, 0, 0.03); shelves[i / 6 | 0].add(g);
    });
    shelves.forEach((s, i) => { s.visible = list.length > i * 6; });
  }
  function popFinds(now) {                                          // a new find grows into place
    for (const k of kept.values()) { const t = clamp((now - k.at) / 700, 0, 1); k.g.scale.setScalar(Math.max(0.01, 1.15 * (1 - (1 - t) ** 3 + Math.sin(t * Math.PI) * 0.25))); }
  }

  /* ---------- daylight, weather and lamp ---------- */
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
    for (const k in seasonal) seasonal[k].visible = d.event === k || (k === "leaves" && d.event === "halloween");
    dust.material.opacity = up ? 0.95 * (1 - smooth(0.05, 0.6, grey)) * smooth(0, 0.3, height) : 0;
    drawOutside(performance.now()); drawRain(performance.now());
  }

  /* ---------- pets, ball and the small things over them ---------- */
  const under = new T.MeshBasicMaterial({ color: 0x1a0f08, transparent: true, opacity: 0.16, depthWrite: false });
  const disc = new T.CircleGeometry(0.6, 24).rotateX(-Math.PI / 2), hidden = new T.MeshBasicMaterial(), breathe = new MessageChannel();
  const actors = [];
  for (const p of api.pets) {
    const m = buildPet(T, p.def.id);
    api.portrait(p.def.id, portrait(m));
    const shadow = new T.Mesh(disc, under), z = glyph(["#####", "...#.", "..#..", ".#...", "#####"], "#2f7f7b"), perk = glyph(["##", "##", "##", "##", "..", "..", "##", "##"], "#c2492f");
    z.scale.setScalar(0.65); scene.add(m.root, shadow, z, perk);
    const actor = { p, m, shadow, z, perk, hopAt: -1, seed: Math.random() * 7, at: new T.Vector3(), aside: { x: 0, z: 0 }, face: null, perch: "", leap: null, slept: false, stretchTo: 0, side: 1, touch: [] };
    // Unseen balls round the body and head, a little generous so small pets are easy to tap.
    for (const [r, x, y, long] of [[0.42, -0.05, 0.42, 1.6], [0.36, 0.6, 1, 1]]) { const t = new T.Mesh(new T.SphereGeometry(r, 10, 8), hidden); t.scale.x = long; t.position.set(x, y, 0); t.visible = false; t.userData.actor = actor; m.body.add(t); actor.touch.push(t); }
    actor.touch[1].position.set(0.05, 0.05, 0); m.bone.head.add(actor.touch[1]);
    actors.push(actor);
    await new Promise(ok => { breathe.port1.onmessage = ok; breathe.port2.postMessage(0); });   // let the page respond between pets
  }
  breathe.port1.close();
  // A small picture of a pet for its button.
  function portrait(m) {
    const w = 192, h = 144, set = new T.Scene(), eye = new T.PerspectiveCamera(20, w / h, 0.1, 20), key = new T.DirectionalLight(0xfff1dc, 2.4), c = document.createElement("canvas");
    key.position.set(-2, 4, 5); set.add(new T.HemisphereLight(0xffffff, 0xdcb28c, 2.2), key, m.root);
    m.root.rotation.y = -0.62; movePet(m, { pose: "stand", dt: 1, time: 0, moved: 0, look: -0.35, lift: 0, wag: 0, blink: false, calm: true, seed: 0 });
    eye.position.set(0, 1.25, 4.7); eye.lookAt(-0.02, 0.66, 0); renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(set, eye);
    c.width = w; c.height = h; c.getContext("2d").drawImage(canvas, 0, 0); m.now = null; return c;
  }
  const ring = new T.Mesh(new T.RingGeometry(0.84, 0.9, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x2f7f7b, transparent: true, opacity: 0.75, depthWrite: false })); scene.add(ring);
  const ball = new T.Group(); ball.visible = false; scene.add(ball);
  add(new T.SphereGeometry(0.17, 16, 12), CORAL, 0, 0, 0, ball); add(new T.TorusGeometry(0.168, 0.02, 6, 20), PAPER, 0, 0, 0, ball, false);
  const kibble = new T.Group(); kibble.visible = false; scene.add(kibble);
  for (let i = 0; i < 9; i++) add(new T.IcosahedronGeometry(0.055, 0), i % 2 ? WOOD : WOOD_LIGHT, FOOD[0] + Math.cos(i * 2.4) * 0.1, 0.21 + (i < 3 ? 0.05 : 0), FOOD[1] + Math.sin(i * 2.4) * 0.1, kibble, false);
  merge(kibble);

  let before = 0;                                                  // when the last frame was, 0 until the room has opened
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
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), eyeAt = new T.Vector3(), cursor = { at: new T.Vector3(), time: -1e9 };
  let posed = 0;
  function pose(now) {
    const calm = api.reduce(), turn = 0.18, dt = clamp((now - posed) / 1000, 0, 0.1), toy = api.ball(); posed = now;
    for (const a of actors) {
      const p = a.p, m = a.m, on = p.el.classList, time = now / 1000, up = PERCH[p.perch], old = a.at.clone();
      let [x, z] = up ? [up.x, up.z] : spot(p, now);
      const nest = up ? 9 : ((x - BED[0]) / 0.85) ** 2 + ((z - BED[1]) / 0.55) ** 2, floor = up ? up.y : 0.1 * smooth(1.3, 0.7, nest);
      if ((p.perch || "") !== a.perch) { a.perch = p.perch || ""; a.leap = calm || a.face === null ? null : { from: old, at: now, up: !!up }; }
      let face = up ? up.face : p.dir > 0 ? -0.5 - a.seed * 0.05 : -2.64 + a.seed * 0.05, moved = 0, what = p.pose === "walk" ? "stand" : p.pose;
      // Pets walking past each other go round instead of through.
      let sx = 0, sz = 0;
      if (!up && !p.asleep && nest > 1.2 && !on.contains("munch")) for (const o of actors) {
        if (o === a || o.perch || o.leap || !o.eye) continue;
        const dx = x + a.aside.x - o.at.x, dz = z + a.aside.z - o.at.z, near = 1 - Math.hypot(dx / 1.35, dz / 0.8);
        if (near <= 0) continue;
        const share = p.moving && !o.p.moving ? 1 : o.p.moving && !p.moving ? 0.1 : 0.6, l = Math.hypot(dx, dz) || 1;
        sx += (dx / l || 0) * near * 1.1 * share; sz += (Math.abs(dz) < 0.05 ? (a.seed > o.seed ? 1 : -1) : dz / l) * near * 0.9 * share;
      }
      const wet = 1 - Math.hypot((x + a.aside.x + 2.92) / 1.05, (z + a.aside.z - 1.25) / 0.75);        // and stay out of the bowls
      if (!up && !p.busy && wet > 0) sz -= wet * 1.6;
      const soon = calm ? 1 : 1 - Math.exp(-dt * 3); a.aside.x += (sx - a.aside.x) * soon; a.aside.z += (sz - a.aside.z) * soon;
      if (!up) { x = clamp(x + a.aside.x, -3.9, 3.9); z = clamp(z + a.aside.z, -1.6, 1.8); }
      a.at.set(x, floor, z);
      if (a.leap) {                                                // jumping up or down: rise first, or step off first
        const k = clamp((now - a.leap.at) / 700, 0, 1), f = a.leap.from, rise = a.leap.up ? smooth(0, 0.75, k) : smooth(0.25, 1, k), go = a.leap.up ? smooth(0.2, 1, k) : smooth(0, 0.7, k);
        a.at.set(mix(f.x, x, go), mix(f.y, floor, rise) + Math.sin(k * Math.PI) * 0.28, mix(f.z, z, go));
        if (k < 0.75) { face = Math.atan2(f.z - z, x - f.x); what = "leap"; }
        if (k >= 1) a.leap = null;
      } else if (p.moving && p.walk) {
        const [fx, fz] = place(p.walk.fx, p.walk.ft), [gx, gz] = place(p.fx, p.ft); moved = Math.hypot(a.at.x - old.x, a.at.z - old.z);
        if (Math.hypot(gx - fx, gz - fz) > 0.1) face = Math.atan2(fz - gz, gx - fx);
        if (moved > 0.5) moved = 0;
      }
      if (on.contains("munch")) { what = "eat"; face = Math.atan2(z - FOOD[1], FOOD[0] - x); }
      if (p.asleep) { what = "sleep"; if (!a.slept) a.side = Math.cos(face) > 0 ? -1 : 1; }        // curls up toward us
      else if (a.slept && !p.moving && !calm) a.stretchTo = now + 1900;                              // and stretches after a nap
      a.slept = p.asleep;
      if (!calm && what === "stand" && !p.busy && !moved && (time + a.seed * 9) % 47 < 1.9) a.stretchTo = Math.max(a.stretchTo, now + 100);
      if (now < a.stretchTo && !p.moving && !p.busy && !up) what = "stretch";
      a.face = a.face === null || calm ? face : a.face + wrap(face - a.face) * (1 - Math.exp(-dt * (a.leap ? 14 : 6)));

      // Looking around: at the ball, then at the pointer, otherwise wherever.
      let look = calm ? 0 : Math.sin(time * 0.31 + a.seed * 3) * Math.sin(time * 0.13 + a.seed) * 0.7, lift = 0, target = null;
      if (toy.shown && what !== "lie") target = ball.position; else if (!moved && now - cursor.time < 4000) target = cursor.at;
      m.bone.head.getWorldPosition(eyeAt);
      if (target && !calm) {
        const dx = target.x - eyeAt.x, dz = target.z - eyeAt.z, side = wrap(Math.atan2(-dz, dx) - a.face);
        if (Math.abs(side) < 2) { look = clamp(side, -1.1, 1.1); lift = clamp(Math.atan2(target.y - eyeAt.y, Math.hypot(dx, dz) + 0.3), -0.55, 0.5); }
      }
      if (what === "sleep" || what === "eat" || what === "stretch" || what === "leap") look = lift = 0;
      if (what === "eat" && !calm) lift = Math.sin(time * 14) * 0.08;

      if (!on.contains("hop")) a.hopAt = -1; else if (a.hopAt < 0) a.hopAt = now;
      const hop = !calm && a.hopAt >= 0 ? Math.abs(Math.sin((now - a.hopAt) / 1000 * Math.PI * 2)) * 0.26 : 0;
      m.root.position.copy(a.at); m.root.position.y += hop; m.root.rotation.y = a.face;
      movePet(m, { pose: what, dt, time, moved, look, lift, wag: p.def.species === "dog" && (what === "happy" || on.contains("perked")) ? 1 : 0, blink: p.asleep || (!calm && (time + a.seed) % 5 > 4.84), side: a.side, calm, seed: a.seed });
      m.root.updateMatrixWorld(true); m.bone.head.getWorldPosition(eyeAt); a.eye = [eyeAt.x, eyeAt.y, eyeAt.z];

      a.shadow.visible = !a.leap; a.shadow.position.set(a.at.x, floor + 0.022, a.at.z); a.shadow.rotation.y = a.face; a.shadow.scale.set(what === "sit" ? 0.75 : 1, 1, up ? 0.3 : 0.45);
      if (p === api.selected()) { ring.visible = !a.leap; ring.position.set(a.at.x, floor + 0.026, a.at.z); ring.rotation.y = up ? 0 : a.face; ring.scale.set(up ? 0.55 : 1, 1, up ? 0.3 : 0.56); }
      a.perk.visible = on.contains("perked"); a.perk.position.set(eyeAt.x, eyeAt.y + 0.68, eyeAt.z + 0.05); a.perk.rotation.y = yaw;
      const zt = calm ? 0.5 : now / 3000 % 1;
      a.z.visible = p.asleep; a.z.position.set(eyeAt.x + 0.1 + zt * 0.15, eyeAt.y + 0.38 + zt * 0.4, eyeAt.z + 0.1); a.z.rotation.y = yaw; a.z.material.opacity = Math.sin(zt * Math.PI);
    }
    floatDust(now); popFinds(now);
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
  target("window", WIN.w + 1.2, WIN.h + 0.5, 0.3, WIN.x, WIN.y, BACK); target("plant", 0.8, 1.2, 0.7, PLANT.x, PLANT.y + 0.55, PLANT.z);
  target("lamp", 0.8, 1.1, 0.6, lampAt.x, 1.7, lampAt.z); target("bed", 2.2, 0.35, 1.4, BED[0], 0.17, BED[1]);
  const ray = new T.Raycaster(), at = new T.Vector2();
  function find(e) {
    const r = canvas.getBoundingClientRect();
    at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(at, camera);
    const pet = ray.intersectObjects(actors.flatMap(a => a.touch), false)[0];
    if (pet) return { pet: pet.object.userData.actor.p };
    const thing = ray.intersectObjects(targets, false)[0];
    return thing ? { tap: thing.object.userData.tap } : null;
  }
  let grab = null;
  canvas.addEventListener("pointerdown", e => { if (e.isPrimary) grab = { x: e.clientX, y: e.clientY, yaw: yawTo, pitch: pitchTo, moved: false }; });
  window.addEventListener("pointermove", e => {
    if (e.target === canvas && e.pointerType === "mouse") {         // pets notice the pointer
      const r = canvas.getBoundingClientRect(); at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(at, camera);
      const { origin: o, direction: d } = ray.ray; cursor.at.copy(d).multiplyScalar((2.2 - o.z) / d.z).add(o); cursor.time = performance.now();
    }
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
  let last = -1e9, slow = 0, ticks = 0, drawn = 0;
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
    if (pane.visible && !api.reduce() && now - wetAt > 60) drawRain(now);
    pose(now); renderer.render(scene, camera);
  }
  canvas.addEventListener("webglcontextlost", () => { renderer.setAnimationLoop(null); canvas.remove(); api.lost(); });
  api.stage.appendChild(canvas); resize(); refresh(); showFinds(); pose(performance.now()); renderer.render(scene, camera);
  new ResizeObserver(() => { resize(); pose(performance.now()); renderer.render(scene, camera); }).observe(api.stage);
  renderer.setAnimationLoop(frame);

  return {
    refresh, finds: showFinds,
    lampLit: () => lampLevel > 0.5,
    bird: () => { birdAt = performance.now(); if (api.reduce()) { birdAt -= 1200; drawOutside(performance.now()); setTimeout(() => { birdAt = -1e9; drawOutside(performance.now()); }, 1400); } },
    leaf: () => drop("leaf", PLANT.x - 0.1, PLANT.y + 0.7, PLANT.z + 0.55, 0),
    hearts: (p, count) => { const [x, y, z] = actors.find(a => a.p === p).eye; for (let i = 0; i < count; i++) drop("heart", x + (i - 1) * 0.35, y + 0.55, z + 0.1, i * 220); }
  };
}
