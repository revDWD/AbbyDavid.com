/* The pets' living room in 3D, drawn with three.js over the flat room in index.html.
   pets.js still runs everything: where the pets are, what they do, taps, weather, seasons. This file only
   draws it. If it can't start, or the graphics context is lost, the flat room shows instead.

   The pets are modelled in pets3d.js; the furniture, fabrics and ornaments are in decor3d.js, and
   the things that can be picked up are in things3d.js.

   The ?v= numbers keep browsers from using an old copy. This file and the other 3D files follow the number in
   pets/index.html. Raise the one below when three-room.js is rebuilt. */
import * as T from "/assets/vendor/three-room.js?v=3";
const VERSION = new URL(import.meta.url).search;
const [{ buildPet, movePet, goldSkin }, { decorate }, { things }] = await Promise.all(["pets3d", "decor3d", "things3d"].map(n => import(`/pets/${n}.js${VERSION}`)));

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const MIN = 60000;

// Where a spot in pets.js (fx across, ft deep, both 0-1) is in the 3D room.
let SIZE = { wide: 10.6, back: -1.75, deep: 4.25 };               // from LAYOUT in pets.js
const place = (fx, ft) => [(fx - 0.5) * SIZE.wide, SIZE.back + ft * SIZE.deep];

const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// The "!" and "z" over a pet.
function glyph(T, text, color) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"); x.font = "italic 700 120px Newsreader, Georgia, serif"; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = color; x.fillText(text, 62, text === "z" ? 94 : 106);
  const t = new T.Texture(c); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
  return new T.Mesh(new T.PlaneGeometry(0.5, 0.5), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}

export async function start(api) {
  SIZE = api.size;
  const painting = await image("/assets/pets/room/portrait.jpg" + VERSION);

  /* ---------- renderer and camera ---------- */
  const canvas = document.createElement("canvas"); canvas.className = "view3d";
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });   // throws without WebGL; pets.js then keeps the flat room
  renderer.shadowMap.enabled = true; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.12;   // keeps bright spots from burning out
  const scene = new T.Scene(); scene.background = new T.Color(0x33261d);
  const camera = new T.PerspectiveCamera(30, 1.6, 0.1, 60);

  /* ---------- materials and helpers ---------- */
  const mat = (color, more) => new T.MeshStandardMaterial({ color, roughness: 0.9, ...more });
  const WOOD = mat(0x8f5a35), WOOD_LIGHT = mat(0xb8804f), PAPER = mat(0xf6ecd6), CORAL = mat(0xc2492f, { roughness: 0.5 }), INK = mat(0x2a2622);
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
  // The walls and floor run on past the camera (LONG), so they fill the view whatever its shape.
  const HALF = 6.1, BACK = -2.4, FRONT = 3.0, TALL = 6.2, LONG = 20;
  const WIN = { x: -2.9, y: 2.42, w: 2.3, h: 1.94 };
  const lampAt = new T.Vector3(3.76, 1.98, BACK + 0.42);
  const PLANT = { x: 1.64, y: 1.19, z: BACK + 0.42 }, BED = place(0.9, 0.6), where = n => place(api.places[n].fx, api.places[n].ft), FOOD = where("food"), WATER = where("water"), [RX, RZ] = [-0.05, 0.55];
  // Where cats can jump up to, and which way they face there.
  const PERCH = api.perches;

  /* ---------- camera ---------- */
  // Each view is a list of points that have to be in the picture. From its direction (yaw, tilt) the camera backs off
  // just far enough to show them all, whatever the shape of the stage. `aim` then glides from view to view.
  const [bedX, bedZ] = BED, binX = where("bin")[0];
  const VIEWS = {
    room: { yaw: 0, tilt: 0.2, points: [[binX - 0.45, 0, -1.3], [WATER[0] - 0.4, 0, WATER[1]], [bedX + 1.15, 0, bedZ], [PERCH.treeLow.x + 0.55, 1.6, PERCH.treeLow.z], [PERCH.treeHigh.x, PERCH.treeHigh.y + 1.35, PERCH.treeHigh.z], [WIN.x, WIN.y + WIN.h / 2 + 0.6, BACK], [-4.7, 0, 2.3], [4.7, 0, 2.3]] },
    play: { yaw: 0, tilt: 0.25, points: [[RX - 3.2, 0, RZ - 1], [RX + 3.2, 0, RZ - 1], [RX - 2.7, 0, RZ + 1.4], [RX + 2.7, 0, RZ + 1.4], [RX, 2, RZ - 1.2]] },
    food: { yaw: 0.3, tilt: 0.24, points: [[binX - 0.4, 0, -1.3], [binX, 1.7, -1.5], [-5.8, 0, WATER[1] + 1], [FOOD[0] + 1.9, 0, FOOD[1]], [FOOD[0] + 0.9, 0, FOOD[1] + 1.2]] }
  };
  function petView(p) {
    const a = actors.find(a => a.p === p); if (!a) return VIEWS.room;
    const { x, y, z } = a.at, high = p.pose === "lie" || p.pose === "sleep" ? 1.35 : 1.75;
    let hid = 0;                                                    // another pet in front: look over it
    if (y < 0.5) for (const o of actors) if (o !== a && o.at.y < 0.5) hid = Math.max(hid, smooth(1.9, 0.9, Math.abs(o.at.x - x)) * smooth(0.3, 0.8, o.at.z - z) * smooth(4.5, 3.5, o.at.z - z));
    return { yaw: -x * 0.055, tilt: 0.15 + 0.27 * hid, points: [[x - 1.05, y - 0.2, z], [x + 1.05, y - 0.2, z], [x, y + high, z]] };
  }
  const dir = new T.Vector3(), over = new T.Vector3(), up3 = new T.Vector3();
  const facing = (yaw, tilt) => { dir.set(-Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt), -Math.cos(yaw) * Math.cos(tilt)); over.set(Math.cos(yaw), 0, -Math.sin(yaw)); up3.crossVectors(over, dir); };
  function frameUp({ yaw, tilt, points }) {                         // where to look and how far to stand back
    facing(yaw, tilt); const tall = Math.tan(camera.fov * Math.PI / 360) * 0.97, wide = tall * camera.aspect, e = [-1e9, 1e9, -1e9, 1e9];
    for (const [x, y, z] of points) {
      const r = x * over.x + z * over.z, u = x * up3.x + y * up3.y + z * up3.z, d = x * dir.x + y * dir.y + z * dir.z;
      e[0] = Math.max(e[0], r - wide * d); e[1] = Math.min(e[1], r + wide * d); e[2] = Math.max(e[2], u - tall * d); e[3] = Math.min(e[3], u + tall * d);
    }
    const back = Math.max((e[0] - e[1]) / 2 / wide, (e[2] - e[3]) / 2 / tall), r = (e[0] + e[1]) / 2, u = (e[2] + e[3]) / 2;
    // the point looked at is on the view line, level with the middle of the listed points
    const mid = points.reduce((m, [x, y, z]) => m + (x * dir.x + y * dir.y + z * dir.z) / points.length, 0), at = i => over.getComponent(i) * r + up3.getComponent(i) * u + dir.getComponent(i) * mid;
    return [at(0), at(1), at(2), Math.max(4.4, back + mid), yaw, tilt];
  }
  let yaw = 0, yawTo = 0, pitch = 0, pitchTo = 0, cam = null, shown = "";      // yaw and pitch: how far the visitor has turned the view
  const drift = [0, 0, 0, 0, 0, 0];
  function aim(dt) {
    const f = api.focus() || {}, mode = f.mode === "pet" ? f.pet && f.pet.def.id : f.mode, calm = api.reduce(), next = mode !== shown;
    if (next) { shown = mode; yawTo = pitchTo = 0; }
    const goal = frameUp(f.mode === "pet" && f.pet ? petView(f.pet) : VIEWS[f.mode] || VIEWS.room);
    if (!cam || (calm && (next || Math.hypot(...goal.map((g, i) => g - cam[i])) > 0.7))) { cam = goal; drift.fill(0); yaw = yawTo; pitch = pitchTo; }
    else if (!calm) {
      // A spring that never overshoots: it starts and stops gently, can be turned round half way, and smooths out a walk.
      const W = 6.5, k = Math.exp(-W * dt);
      goal.forEach((g, i) => { const off = cam[i] - g, push = (drift[i] + W * off) * dt; cam[i] = g + (off + push) * k; drift[i] = (drift[i] - W * push) * k; });
    }
    const turn = calm ? 1 : 1 - Math.exp(-dt * 6); yaw += (yawTo - yaw) * turn; pitch += (pitchTo - pitch) * turn;
    const [x, y, z, far, yaw0, tilt] = cam; facing(yaw0 + yaw, clamp(tilt + pitch, 0.02, 0.6));
    camera.position.set(clamp(x - dir.x * far, 0.5 - HALF, HALF - 0.5), clamp(y - dir.y * far, 0.4, TALL - 0.4), Math.min(z - dir.z * far, LONG - 1)); camera.lookAt(x, y, z);
    swing = yaw0 + yaw;
  }
  let swing = 0;                                                    // which way small signs have to turn to face the camera

  { // unseen screens, so daylight only gets in through the window
    const L = WIN.x - WIN.w / 2, R = WIN.x + WIN.w / 2, B = WIN.y - WIN.h / 2, U = WIN.y + WIN.h / 2, shade = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    box(24, 12, 0.1, shade, 0, U + 6, BACK - 0.22); box(24, 4, 0.1, shade, 0, B - 2, BACK - 0.22);
    box(12, 12, 0.1, shade, L - 6, 2, BACK - 0.22); box(12, 12, 0.1, shade, R + 6, 2, BACK - 0.22);
  }
  const { lampShade, picture, ceiling, seasonal, bulbs, leaf, leafy, finds: FINDS } = decorate(T, { perches: PERCH, rug: [RX, RZ], stood: [[...where("bin"), 1.25, 1.1], [...where("jug"), 0.75, 0.65], [...where("basket"), 1.15, 0.95]], add, mat, still, HALF, BACK, FRONT, TALL, LONG, WIN, PLANT, BED, FOOD, WATER, lampAt, portrait: painting });
  merge(still); Object.values(seasonal).forEach(g => { merge(g); g.visible = false; scene.add(g); });

  /* ---------- lights ---------- */
  const sky = new T.HemisphereLight(0xffffff, 0xb08060, 1); scene.add(sky);
  const sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; scene.add(sun, sun.target);
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  const fill = new T.DirectionalLight(0xfff1dc, 1); fill.castShadow = true; fill.position.set(-3.5, 7, 8); scene.add(fill);
  fill.shadow.mapSize.set(1024, 1024); Object.assign(fill.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 22 }); fill.shadow.bias = -0.0008; fill.shadow.normalBias = 0.02; fill.shadow.radius = 4;
  const lamp = new T.PointLight(0xffc489, 0, 18, 1.15); lamp.position.copy(lampAt); lamp.position.z += 0.1; lamp.castShadow = true; scene.add(lamp);
  lamp.shadow.mapSize.set(512, 512); lamp.shadow.bias = -0.004; lamp.shadow.normalBias = 0.03; lamp.shadow.radius = 3;
  // Shadows are the costliest part to draw, so they are redone every few frames, in turn, and not at all when a light is off.
  const lights = [sun, fill, lamp]; lights.forEach(l => { l.shadow.autoUpdate = false; });


  /* ---------- outside the window ---------- */
  // Painted on a 96 x 72 grid at 5 dots a unit. The view itself changes slowly, so it is kept and only the weather is redrawn.
  const DOTS = 5, outside = document.createElement("canvas"), view = document.createElement("canvas"); outside.width = view.width = 96 * DOTS; outside.height = view.height = 72 * DOTS;
  const outsideTex = new T.Texture(outside); outsideTex.colorSpace = T.SRGBColorSpace; outsideTex.generateMipmaps = false; outsideTex.minFilter = T.LinearFilter;
  { const m = new T.Mesh(new T.PlaneGeometry(8, 6), new T.MeshBasicMaterial({ map: outsideTex, toneMapped: false })); m.position.set(-2.75, 2.3, BACK - 1.6); scene.add(m); }
  const ca = new T.Color(), cb = new T.Color();
  const blend = (x, y, t) => "#" + ca.set(x).lerp(cb.set(y), clamp(t, 0, 1)).getHexString();
  const LAND = { spring: ["#a9c97a", "#6ea04a", "#98c46a"], summer: ["#87a55e", "#5b7d3a", "#6f9a47"], autumn: ["#b99a55", "#8d7a3a", "#d27a2e"], winter: ["#d5dee6", "#f1f4f5", ""] };
  const GREY = { clear: 0, partly: 0.15, cloudy: 0.75, fog: 0.85, rain: 0.9, storm: 1, snow: 0.8 };   // how overcast
  let light = { day: 1, low: 0, along: 0.5 }, birdAt = -1e9;
  let viewAt = -1e9;
  function drawView(now) {
    const c = view.getContext("2d"), { day, low, along } = light, wx = api.room.dataset.wx, grey = GREY[wx] || 0, wet = wx === "rain" || wx === "storm"; viewAt = now;
    c.setTransform(DOTS, 0, 0, DOTS, 0, 0);
    const fade = (x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, f]) => g.addColorStop(t, f)); return g; };
    const puff = (x, y, r, f, rim = 0.25, squash = 1) => { c.save(); c.translate(x, y); c.scale(1, squash); const g = c.createRadialGradient(0, 0, r * rim, 0, 0, r), [q, w, e] = [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16)); g.addColorStop(0, `rgba(${q},${w},${e},1)`); g.addColorStop(1, `rgba(${q},${w},${e},0)`); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); };
    const top = blend(blend(blend("#141c44", "#5fb0d8", day), "#6f6299", low * 0.75), blend("#2a3150", wet ? "#7f92a0" : "#aebfca", day), grey);
    const base = blend(blend(blend("#3a4678", "#d3edf0", day), "#f6b07a", low), blend("#3d4562", "#d3dce0", day), grey * 0.85);
    c.fillStyle = fade(0, 0, 0, 56, [0, top], [1, base]); c.fillRect(0, 0, 96, 72);
    if (grey < 0.5) {
      if (day < 0.35) for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(236,239,255,${(0.35 + i % 5 * 0.15) * (1 - day * 2.8)})`; c.beginPath(); c.arc((i * 37.7 + 11) % 96, (i * 23.3) % 46, 0.16 + i % 3 * 0.1, 0, 7); c.fill(); }
      const sunny = along >= 0 && along <= 1, x = sunny ? mix(32, 66, along) : 52, y = sunny ? 46 - Math.sin(along * Math.PI) * 28 : 29, f = sunny ? blend("#fff3c4", "#ffb06a", low) : "#f5f0d8";
      c.globalAlpha = sunny ? 0.55 : 0.28; puff(x, y, sunny ? 20 : 11, f, 0.05); c.globalAlpha = 1; c.fillStyle = f; c.beginPath(); c.arc(x, y, sunny ? 3.6 : 2.8, 0, 7); c.fill();
      if (!sunny) { c.fillStyle = "rgba(170,170,190,.35)"; for (const [a, b, r] of [[-0.9, -0.6, 0.7], [0.8, 0.5, 0.9], [-0.2, 1.3, 0.45]]) { c.beginPath(); c.arc(x + a, y + b, r, 0, 7); c.fill(); } }
    }
    const light1 = blend(blend("#56608c", "#ffffff", day * 0.9 + low * 0.3), blend("#4b5370", wet ? "#77878f" : "#eef2f3", day), grey), under = blend(light1, blend(top, "#d98f74", low * 0.6), 0.4), drift = api.reduce() ? 0 : now / 9000 % 116;
    for (const [x, y, s] of grey < 0.1 ? [[30, 19, 0.8]] : grey < 0.5 ? [[30, 20, 1], [58, 29, 0.8], [80, 13, 1.1]] : [[20, 15, 1.5], [36, 25, 1.4], [50, 12, 1.6], [62, 26, 1.4], [76, 16, 1.5], [90, 27, 1.4], [6, 23, 1.5], [104, 14, 1.5]]) {
      const cx = (x + drift + 14) % 116 - 14; for (const [f, dy] of [[under, 1.1], [light1, 0]]) for (const [a, b, r] of [[-6, 0.6, 4], [-2.4, -1.4, 5], [2.2, -0.6, 4.6], [6, 0.8, 3.6]]) puff(cx + a * s, y + (b + dy) * s, r * s, f, 0.35, 0.72);
    }
    const dark = clamp(day + low * 0.5, 0.2, 1) * (1 - grey * 0.15), tone = f => blend(blend("#1a2140", f, dark), "#e88a55", low * 0.16), winter = wx === "snow", bare = winter || api.room.dataset.season === "winter";
    const [far, near, tree] = winter ? LAND.winter : LAND[api.room.dataset.season] || LAND.summer;
    const hill = (f, y0, amp, k, p, deep) => { c.fillStyle = fade(0, y0 - amp, 0, 72, [0, tone(blend(f, "#fff6cf", 0.16))], [1, tone(blend(f, "#1f3324", deep))]); c.beginPath(); c.moveTo(0, 72); for (let x = 0; x <= 96; x += 2) c.lineTo(x, y0 + Math.sin(x / k + p) * amp + Math.sin(x / k * 2.7 + p) * amp * 0.25); c.lineTo(96, 72); c.fill(); };
    hill(blend(far, base, 0.38), 41.5, 2.6, 11, 2.4, 0.05); hill(far, 45, 2.2, 9, 1, 0.12);
    for (let i = 0; i < 13; i++) { const x = i * 8.1 + Math.sin(i * 5) * 2, y = 45.5 + Math.sin(x / 9 + 1) * 2.2; puff(x, y, 2.6 + i % 3 * 0.6, tone(winter ? "#dfe7ec" : blend(far, "#34552c", 0.55)), 0.55); }
    hill(near, 51, 1.8, 14, 4, 0.3);
    // the tree by the window
    const bark = tone("#5e3f2a"); c.strokeStyle = bark; c.lineCap = "round";
    const limb = (x, y, a, l, w, n) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + 0.2) * l * 0.5, y + Math.sin(a + 0.2) * l * 0.5, x1, y1); c.stroke(); if (n) { limb(x1, y1, a - 0.48, l * 0.72, w * 0.64, n - 1); limb(x1, y1, a + 0.42, l * 0.76, w * 0.64, n - 1); } };
    limb(41, 55, -1.6, 9, 2, bare ? 5 : 3);
    if (winter) { c.strokeStyle = tone("#f4f8fa"); c.save(); c.translate(-0.25, -0.35); limb(41, 55, -1.6, 9, 0.7, 4); c.restore(); }
    if (tree && !bare) for (let q = 0; q < 3; q++) for (let i = 0; i < 26; i++) { const a = i * 2.4 + q, d = Math.sqrt(i / 26) * 9.5, x = 41 + Math.cos(a) * d * 1.05 - q * 0.7, y = 35 + Math.sin(a) * d * 0.8 - q * 1.1; puff(x, y, 3.1 - q * 0.7, tone(blend(tree, ["#23402a", tree, "#f4eaa0"][q], [0.42, 0, 0.22][q])), [0.5, 0.3, 0.05][q]); }
    for (const [x, r] of [[24, 3.6], [29, 2.8], [60, 3.2], [65, 4], [70, 3]]) { puff(x, 55, r, tone(winter ? "#e6edf1" : blend(near, "#24452a", 0.45)), 0.6, 0.8); puff(x - 0.6, 54.2, r * 0.7, tone(winter ? "#ffffff" : blend(near, "#e9efa0", 0.25)), 0.3, 0.8); }
    if (wx === "fog") { c.fillStyle = fade(0, 0, 0, 72, [0, "rgba(222,229,233,.35)"], [0.7, "rgba(222,229,233,.72)"], [1, "rgba(222,229,233,.4)"]); c.fillRect(0, 0, 96, 72); }
  }
  function drawOutside(now) {
    if (now - viewAt > 2000) drawView(now);
    const c = outside.getContext("2d"), wx = api.room.dataset.wx, still = api.reduce() ? 0 : now; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(view, 0, 0); c.setTransform(DOTS, 0, 0, DOTS, 0, 0);
    if (wx === "rain" || wx === "storm") { c.strokeStyle = "rgba(236,243,250,.42)"; c.lineWidth = 0.22; c.beginPath(); for (let i = 0; i < 90; i++) { const y = (i * 29.3 + still / 9) % 82 - 6, x = (i * 41.7 + 7 - y / 5 + 96) % 96; c.moveTo(x, y); c.lineTo(x - 0.7, y + 3.4); } c.stroke(); }
    if (wx === "snow") for (let i = 0; i < 80; i++) { const y = (i * 31.7 + still / 90) % 76 - 2; c.fillStyle = `rgba(255,255,255,${0.55 + i % 4 * 0.14})`; c.beginPath(); c.arc((i * 47.3 + Math.sin(still / 1400 + i) * 2 + 96) % 96, y, 0.3 + i % 3 * 0.2, 0, 7); c.fill(); }
    const b = (now - birdAt) / 2600;
    if (b >= 0 && b < 1) { const x = mix(12, 80, b), y = mix(36, 18, b), up = Math.sin(now / 75) * 2.4; c.strokeStyle = "#2a2622"; c.lineCap = "round"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x - 4.4, y - up); c.quadraticCurveTo(x - 1.6, y - 1.2 - up * 0.3, x, y); c.quadraticCurveTo(x + 1.6, y - 1.2 - up * 0.3, x + 4.4, y - up); c.stroke(); c.fillStyle = "#2a2622"; c.beginPath(); c.ellipse(x + 0.3, y + 0.1, 1.5, 0.6, -0.2, 0, 7); c.fill(); }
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
  const BRASS = mat(0xd9a441, { roughness: 0.3, metalness: 0.35 }), SHELF = { x: 2.72, y: 2.74, z: BACK + 0.2 }, shelves = [0, 1].map(i => { const g = new T.Group(); g.position.set(SHELF.x, SHELF.y + i * 0.46, SHELF.z); add(new T.RoundedBoxGeometry(2.5, 0.06, 0.36, 2, 0.025), WOOD_LIGHT, 0, -0.03, 0, g); for (const s of [-0.95, 0.95]) { const b = add(new T.TorusGeometry(0.13, 0.02, 8, 12, Math.PI / 2), BRASS, s, -0.19, -0.18, g); b.rotation.y = -Math.PI / 2; } g.visible = false; scene.add(g); return g; });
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
    // The shadow map has to cover all that can be seen: whatever is outside it would count as sunlit.
    { const c = sun.shadow.camera, z = beam.copy(sun.position).sub(sun.target.position).normalize(), x = over.set(z.z, 0, -z.x).normalize(), y = up3.crossVectors(z, x), b = [1e9, -1e9, 1e9, -1e9];
      for (const px of [-HALF, HALF]) for (const py of [0, TALL]) for (const pz of [BACK, 9]) { const q = dir.set(px, py, pz).sub(sun.target.position), u = q.dot(x), v = q.dot(y); b[0] = Math.min(b[0], u); b[1] = Math.max(b[1], u); b[2] = Math.min(b[2], v); b[3] = Math.max(b[3], v); }
      Object.assign(c, { left: b[0], right: b[1], bottom: b[2], top: b[3] }); c.updateProjectionMatrix(); }
    sun.color.set(up ? blend("#fff0cf", "#ff9a55", low) : "#9db4ff");
    sun.intensity = (up ? mix(2.6, 4.6, smooth(0, 0.35, height)) : 1.5) * (1 - 0.95 * smooth(0.1, 0.75, grey));
    sky.color.set(blend(blend(blend("#a8a2d6", "#fff4e0", day), "#ffc79a", low * 0.6), blend("#a8a2d6", "#e2e8ec", day), grey * 0.7));
    sky.groundColor.set(blend("#7d5a62", "#d9a67c", day)); sky.intensity = mix(2.1, 1.8, day) * (1 - 0.12 * grey); ceiling.emissiveIntensity = mix(0.1, 0.5, day);
    fill.intensity = mix(0.6, 1.85, day) * (1 - 0.3 * grey); fill.color.set(blend("#c3a6c4", "#fff0d8", day));
    lampLevel = d.lamp === "on" ? 1 : d.lamp === "off" ? 0 : Math.max(smooth(0.1, 0.8, 1 - day), d.wx === "rain" || d.wx === "storm" ? 0.75 : 0);
    lamp.intensity = 7.5 * lampLevel; lampShade.emissiveIntensity = mix(0.05, 1.0, lampLevel); picture.emissiveIntensity = mix(0, 0.55, Math.max(1 - day, lampLevel * 0.4));
    lights.forEach(l => { l.shadow.needsUpdate = true; });
    bulbs.forEach(b => { b.emissiveIntensity = mix(0.25, 1.6, 1 - day); });
    for (const k in seasonal) seasonal[k].visible = d.event === k || (k === "leaves" && d.event === "halloween");
    dust.material.opacity = up ? 0.95 * (1 - smooth(0.05, 0.6, grey)) * smooth(0, 0.3, height) : 0;
    viewAt = -1e9; drawOutside(performance.now()); drawRain(performance.now());
  }

  /* ---------- pets, ball and the small things over them ---------- */
  const under = new T.MeshBasicMaterial({ color: 0x1a0f08, transparent: true, opacity: 0.16, depthWrite: false });
  const disc = new T.CircleGeometry(0.6, 24).rotateX(-Math.PI / 2), hidden = new T.MeshBasicMaterial(), breathe = new MessageChannel();
  const actors = [];
  for (const p of api.pets) {
    const m = buildPet(T, p.def.id);
    api.portrait(p.def.id, portrait(m));
    const shadow = new T.Mesh(disc, under), z = glyph(T, "z", "#2f7f7b"), perk = glyph(T, "!", "#c2492f");
    scene.add(m.root, shadow, z, perk);
    const actor = { p, m, shadow, z, perk, hopAt: -1, seed: Math.random() * 7, at: new T.Vector3(), from: new T.Vector3(), eye: [0, 0, 0], aside: { x: 0, z: 0 }, face: null, perch: "", leap: 0, spin: 0, pounced: false, leapUp: false, landed: false, slept: false, stretchTo: 0, side: 1, touch: [], what: { seed: 0 } };
    actor.what.seed = actor.seed; actor.gold = goldSkin(m.mesh.material);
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
    m.root.rotation.y = -0.62; movePet(m, { pose: "stand", dt: 1, time: 0, look: -0.35, calm: true, seed: 0 });
    eye.position.set(0, 1.25, 4.7); eye.lookAt(-0.02, 0.66, 0); renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(set, eye);
    c.width = w; c.height = h; c.getContext("2d").drawImage(canvas, 0, 0); m.now = null; return c;
  }
  const ring = new T.Mesh(new T.RingGeometry(0.84, 0.9, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x2f7f7b, transparent: true, opacity: 0.75, depthWrite: false })); scene.add(ring);
  const toys = things(T, { add, mat, merge, scene, FOOD, WATER, at: { bin: where("bin"), jug: where("jug"), basket: where("basket") } }), ball = toys.ball;
  // Things on the floor that pets walk round: middle, and how far to keep off.
  const BLOCKS = [[...where("bin"), 0.95, 0.6], [...where("basket"), 0.95, 0.6], [5.15, -1.7, 1, 0.55]];

  let before = 0;                                                  // when the last frame was, 0 until the room has opened
  const drops = [];                                                // hearts and the falling leaf
  const heartShape = new T.Shape(); heartShape.moveTo(0, -0.2); heartShape.bezierCurveTo(-0.34, 0.02, -0.25, 0.24, -0.11, 0.24); heartShape.bezierCurveTo(-0.04, 0.24, 0, 0.19, 0, 0.14); heartShape.bezierCurveTo(0, 0.19, 0.04, 0.24, 0.11, 0.24); heartShape.bezierCurveTo(0.25, 0.24, 0.34, 0.02, 0, -0.2);
  const heartGeo = new T.ShapeGeometry(heartShape), heartMat = new T.MeshBasicMaterial({ color: 0xd9482f, side: T.DoubleSide });
  const leafGeo = leaf(0.3, 0.18, 0.9, 0x4d7f36, 0x7fae4e);
  // A four-pointed sparkle, and tufts of loose fur.
  const star = new T.Shape(); star.moveTo(0, 0.5); for (const [cx, cy, x, y] of [[0, 0, 0.5, 0], [0, 0, 0, -0.5], [0, 0, -0.5, 0], [0, 0, 0, 0.5]]) star.bezierCurveTo(cx, cy, cx, cy, x, y);
  const starGeo = new T.ShapeGeometry(star, 8), starMat = new T.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
  const fluff = new T.PlaneGeometry(1.5, 1.5), furs = new Map(), wisp = document.createElement("canvas"); wisp.width = wisp.height = 64;
  { const c = wisp.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 18); g.addColorStop(0, "rgba(255,255,255,.8)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64);   // a soft little clump, a few hairs straying
    c.strokeStyle = "rgba(255,255,255,.75)"; c.lineCap = "round"; c.lineWidth = 1.3;
    for (let i = 0; i < 26; i++) { const y = 32 + Math.sin(i * 2.4) * 10, x = 14 + i * 7 % 17; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 10, y - 7 + i % 3 * 5, x + 20, y + 8 - i % 5 * 3, x + 26 + i % 4 * 3, y + Math.cos(i) * 6); c.stroke(); } }
  const wispTex = new T.Texture(wisp); wispTex.needsUpdate = true;
  function fur(color) { if (!furs.has(color)) furs.set(color, new T.MeshBasicMaterial({ color: new T.Color(color).lerp(new T.Color(0xffffff), 0.12), transparent: true, opacity: 1, depthWrite: false, map: wispTex })); return furs.get(color); }
  function drop(kind, x, y, z, wait, color) {
    const m = new T.Mesh(kind === "heart" ? heartGeo : kind === "spark" ? starGeo : kind === "tuft" ? fluff : leafGeo, kind === "heart" ? heartMat : kind === "spark" ? starMat : kind === "tuft" ? fur(color).clone() : leafy);
    m.position.set(x, y, z); if (kind === "heart") m.scale.setScalar(0.62); m.visible = false; scene.add(m); drops.push({ m, kind, x, y, at: performance.now() + wait });
  }

  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), eyeAt = new T.Vector3(), cursor = { at: new T.Vector3(), time: -1e9 };
  let posed = 0;
  function pose(now) {
    const calm = api.reduce(), dt = clamp((now - posed) / 1000, 0, 0.1), toy = api.ball(), tool = api.tool(), hand = tool && place(tool.fx, tool.ft); posed = now;
    const holding = toys.update({ tool: tool && { ...tool, x: hand[0], y: tool.h, z: hand[1] }, bowl: api.bowl, drinking: api.pets.some(p => p.meal === "water" && p.el.classList.contains("munch")), ballOut: toy.shown, dt, now, calm });
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i], p = a.p, m = a.m, on = p.el.classList, time = now / 1000, up = PERCH[p.perch], oldX = a.at.x, oldY = a.at.y, oldZ = a.at.z, walk = p.moving && p.walk, along = walk ? clamp((now - walk.at) / walk.ms, 0, 1) : 1;
      // Where it is this instant, part way through a walk included, and which way that walk goes.
      const toX = (p.fx - 0.5) * SIZE.wide, toZ = SIZE.back + p.ft * SIZE.deep, fromX = walk ? (walk.fx - 0.5) * SIZE.wide : toX, fromZ = walk ? SIZE.back + walk.ft * SIZE.deep : toZ;
      let x = up ? up.x : mix(fromX, toX, along), z = up ? up.z : mix(fromZ, toZ, along);
      const nest = up ? 9 : ((x - BED[0]) / 0.85) ** 2 + ((z - BED[1]) / 0.55) ** 2, floor = up ? up.y : 0.13 * smooth(1.3, 0.7, nest);
      if ((p.perch || "") !== a.perch) { a.perch = p.perch || ""; a.leap = calm || a.face === null ? 0 : now; a.leapUp = !!up; a.from.copy(a.at); }
      let face = up ? up.face : p.dir > 0 ? -0.5 - a.seed * 0.05 : -2.64 + a.seed * 0.05, what = p.pose === "walk" ? "stand" : p.pose === "pounce" ? "leap" : p.pose, crouch = 0, land = false, busyLegs = false;
      // Pets walking past each other go round instead of through.
      let sx = 0, sz = 0;
      if (!up && !p.asleep && nest > 1.2 && !on.contains("munch")) for (let k = 0; k < actors.length; k++) {
        const o = actors[k]; if (o === a || o.perch || o.leap || o.face === null) continue;
        const dx = x + a.aside.x - o.at.x, dz = z + a.aside.z - o.at.z, near = 1 - Math.hypot(dx / 1.35, dz / 0.8);
        if (near <= 0) continue;
        const share = p.moving && !o.p.moving ? 1 : o.p.moving && !p.moving ? 0.1 : 0.6, l = Math.hypot(dx, dz) || 1;
        sx += (dx / l || 0) * near * 1.1 * share; sz += (Math.abs(dz) < 0.05 ? (a.seed > o.seed ? 1 : -1) : dz / l) * near * 0.9 * share;
      }
      const wet = 1 - Math.hypot((x + a.aside.x - (FOOD[0] + WATER[0]) / 2) / 1.05, (z + a.aside.z - FOOD[1]) / 0.75);        // and stay out of the bowls
      if (!up && !p.busy && wet > 0) sz -= wet * 1.6;
      if (!up && !p.hand) for (let k = 0; k < BLOCKS.length; k++) { const q = BLOCKS[k], dx = x + a.aside.x - q[0], dz = z + a.aside.z - q[1], near = 1 - Math.hypot(dx / q[2], dz / q[3]); if (near > 0) { sz += (dz > 0 && q[1] < 1 ? 1 : -1) * near * 0.9; sx += Math.sign(dx) * near * 0.5; } }
      const soon = calm ? 1 : 1 - Math.exp(-dt * 3); a.aside.x += (sx - a.aside.x) * soon; a.aside.z += (sz - a.aside.z) * soon;
      if (!up) { x = clamp(x + a.aside.x, -SIZE.wide / 2, SIZE.wide / 2); z = clamp(z + a.aside.z, SIZE.back + 0.15, SIZE.back + SIZE.deep - 0.1); }
      a.at.set(x, floor, z);
      if (a.leap) {                                              // jumping up or down: gather itself, spring, land and settle
        const wind = a.leapUp ? 260 : 170, k = clamp((now - a.leap - wind) / (a.leapUp ? 560 : 500), 0, 1), f = a.from, rise = a.leapUp ? smooth(0, 0.78, k) : smooth(0.25, 1, k), go = a.leapUp ? smooth(0.12, 1, k) : smooth(0, 0.8, k);
        a.at.set(mix(f.x, x, go), mix(f.y, floor, rise) + Math.sin(k * Math.PI) * 0.28, mix(f.z, z, go)); busyLegs = true;
        if (k < 0.85) face = Math.atan2(f.z - z, x - f.x);
        if (k === 0) { what = "stalk"; crouch = smooth(0, wind, now - a.leap); } else if (k < 0.92) what = "leap";
        if (k >= 1) { a.leap = 0; land = true; }
      } else if (walk) {
        if (Math.hypot(toX - fromX, toZ - fromZ) > 0.1) face = Math.atan2(fromZ - toZ, toX - fromX);
        // Going round something, or slowing beside it: point where it is really heading.
        const vx = a.at.x - oldX, vz = a.at.z - oldZ; if (!calm && a.face !== null && Math.hypot(vx, vz) > 0.012) face += clamp(wrap(Math.atan2(-vz, vx) - face), -0.7, 0.7);
        if (p.pose === "pounce" && !calm) { a.at.y += Math.sin(along * Math.PI) * 0.4; busyLegs = true; }
      }
      if (a.pounced && p.pose !== "pounce") land = true; a.pounced = p.pose === "pounce";
      const moving = walk && !busyLegs;
      if (on.contains("munch")) { const b = p.meal === "water" ? WATER : FOOD; what = "eat"; face = Math.atan2(z - b[1], b[0] - x); }
      if (what === "beg") face = p.dir > 0 ? -1.15 : -1.99;        // sits up facing us
      if (holding && !p.moving && (what === "stalk" || what === "reach" || what === "beg") && !busyLegs) face = Math.atan2(z - holding.z, holding.x - x);
      if (p.asleep) { what = "sleep"; if (!a.slept) a.side = Math.cos(face) > 0 ? -1 : 1; }        // curls up toward us
      else {
        a.side = Math.cos(face) > 0 ? 1 : -1;                      // the paw nearer us does the washing, and rolling over shows us the belly
        if (a.slept && !p.moving && !calm) a.stretchTo = now + 1900;                                 // and stretches after a nap
      }
      a.slept = p.asleep;
      if (!calm && what === "stand" && !p.busy && !moving && (time + a.seed * 9) % 47 < 1.9) a.stretchTo = Math.max(a.stretchTo, now + 100);
      if (now < a.stretchTo && !p.moving && !p.busy && !up) what = "stretch";
      // Turning: only so fast, so the paws can step round. The head is told how far there is still to go, and leads.
      const left = a.face === null || calm ? 0 : wrap(face - a.face);
      if (a.face === null || calm) a.face = face; else { const go = clamp(left * (1 - Math.exp(-dt * (a.leap ? 14 : 9))), -7 * dt, 7 * dt); a.spin += (go - a.spin) * (1 - Math.exp(-dt * 16)); a.face = wrap(a.face + (Math.abs(a.spin) > Math.abs(left) ? left : a.spin)); }

      // Looking around: at the hand, then at what it holds, the ball, the pointer, otherwise wherever it likes.
      let look = 0, lift = 0, target = null, seen = false; const chasing = p.hunt || (toy.shown && p.busy && !p.meal && !p.stroked), noticed = now - cursor.time < 4000;
      if (p.hand) target = p.hand; else if (holding && !(tool.kind === "ball" && what === "lie")) target = holding; else if (toy.shown && toy.carry !== p && what !== "lie") target = ball.position; else if (!moving && noticed) target = cursor.at;
      m.bone.head.getWorldPosition(eyeAt);
      if (target && !calm) {
        const dx = target.x - eyeAt.x, dy = target.y - eyeAt.y, dz = target.z - eyeAt.z, aside = wrap(Math.atan2(-dz, dx) - a.face);
        if (Math.abs(aside) < 2.2) { seen = true; look = clamp(aside, -1.1, 1.1); lift = clamp(Math.atan2(dy, Math.hypot(dx, dz) + 0.3), -0.55, 0.5); }
      }
      // Being stroked: lean over, and press up into the hand with whichever part it is on.
      let lean = 0; const loved = !!p.hand && what !== "sleep";
      if (loved) { const s = Math.sin(wrap(Math.atan2(a.at.z - p.hand.z, p.hand.x - a.at.x) - a.face)); look = clamp(s, -0.6, 0.6); if (what !== "roll" && !calm) lean = -s * 0.13; }

      if (!on.contains("hop")) a.hopAt = -1; else if (a.hopAt < 0) a.hopAt = now;
      const hop = !calm && a.hopAt >= 0 ? Math.abs(Math.sin((now - a.hopAt) / 1000 * Math.PI * 2)) * 0.26 : 0;
      m.root.position.copy(a.at); m.root.position.y += hop; m.root.rotation.y = a.face;
      const w = a.what; w.pose = what; w.dt = dt; w.time = time; w.look = look; w.lift = lift; w.lean = lean; w.side = a.side; w.calm = calm; w.turn = left; w.crouch = crouch; w.land = land;
      w.free = !seen && !loved && !moving; w.shut = p.asleep; w.touch = loved ? p.part || "back" : ""; w.carry = toy.carry === p; w.lapping = p.meal === "water"; w.dark = 1 - Math.max(light.day, lampLevel * 0.6);
      w.mood = p.asleep ? "sleepy" : loved || what === "happy" ? "happy" : chasing || what === "stalk" || what === "reach" || what === "leap" ? "playful" : seen || on.contains("perked") ? "curious" : what === "lie" && light.day < 0.3 ? "sleepy" : "calm";
      w.wag = p.def.species === "dog" && !p.asleep ? (w.mood === "happy" ? 1 : on.contains("perked") || chasing ? 0.8 : p.busy || seen ? 0.4 : 0) : 0;
      w.drowsy = p.drowsy || 0;
      movePet(m, w);
      a.gold.gold.value = api.gold(p); a.gold.time.value = calm ? -1 : time + a.seed; a.gold.light.value = mix(0.4, 1, Math.max(light.day, lampLevel * 0.6));
      m.root.updateMatrixWorld(true); m.bone.head.getWorldPosition(eyeAt); a.eye[0] = eyeAt.x; a.eye[1] = eyeAt.y; a.eye[2] = eyeAt.z;
      if (toy.carry === p) m.bone.head.localToWorld(ball.position.copy(m.mouth));                                              // carried in the mouth

      a.shadow.visible = !a.leap; a.shadow.position.set(a.at.x, floor + 0.022, a.at.z); a.shadow.rotation.y = a.face; a.shadow.scale.set(what === "sit" ? 0.75 : 1, 1, up ? 0.3 : 0.45);
      if (p === api.selected()) { ring.visible = !a.leap; ring.position.set(a.at.x, floor + 0.026, a.at.z); ring.rotation.y = up ? 0 : a.face; ring.scale.set(up ? 0.55 : 1, 1, up ? 0.3 : 0.56); }
      a.perk.visible = on.contains("perked"); a.perk.position.set(eyeAt.x, eyeAt.y + 0.68, eyeAt.z + 0.05); a.perk.rotation.y = swing;
      const zt = calm ? 0.5 : now / 3000 % 1;
      a.z.visible = p.asleep; a.z.position.set(eyeAt.x + 0.1 + zt * 0.15, eyeAt.y + 0.38 + zt * 0.4, eyeAt.z + 0.1); a.z.rotation.y = swing; a.z.material.opacity = Math.sin(zt * Math.PI);
    }
    floatDust(now); popFinds(now);
    ball.visible = toy.shown || (!!tool && tool.kind === "ball");
    if (toy.shown && !toy.carry) { const b = toy.where(); ball.position.set(b.x, 0.17 + b.y, b.z); ball.rotation.set(b.z * 5, 0, -b.x * 5); }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], age = (now - d.at) / 1000, life = d.kind === "heart" ? 1.3 : d.kind === "spark" ? 0.9 : 1.8;
      d.m.visible = age > 0; d.m.rotation.y = swing;
      if (d.kind === "heart") d.m.position.y = d.y + (calm ? 0 : age * 0.7);
      else if (d.kind === "spark") { const k = Math.max(0, Math.sin(Math.min(1, age / 0.9) * Math.PI)); d.m.scale.setScalar(0.04 + 0.24 * k); d.m.rotation.z = age; }
      else if (d.kind === "tuft") { d.m.position.y = Math.max(0.05, d.y - age * 0.4); d.m.position.x = d.x + Math.sin(age * 3 + d.x * 9) * 0.1 + age * 0.08; d.m.rotation.set(0, swing, age * 1.5 + d.x); d.m.scale.set(0.16, 0.085, 1); d.m.material.opacity = Math.min(1, 1.4 * (1 - age / 1.8)); }
      else { d.m.position.y = Math.max(0.05, d.y - age * 1.2); d.m.position.x = d.x + Math.sin(age * 5) * 0.12; d.m.rotation.z = age * 3; }
      if (age > life) { scene.remove(d.m); drops.splice(i, 1); }
    }
    aim(dt);
  }

  /* ---------- size ---------- */
  let sharp = Math.min(window.devicePixelRatio || 1, 2);
  function resize() {
    const w = api.stage.clientWidth, h = api.stage.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(sharp); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = clamp(Math.atan(0.42 / camera.aspect) * 360 / Math.PI, 24, 58); camera.updateProjectionMatrix(); cam = null;
  }

  /* ---------- taps and looking around ---------- */
  const targets = [];
  const target = (name, w, h, d, x, y, z) => { const m = box(w, h, d, INK, x, y, z, scene, false); m.visible = false; m.userData.tap = name; targets.push(m); };
  target("window", WIN.w + 1.2, WIN.h + 0.5, 0.3, WIN.x, WIN.y, BACK); target("plant", 0.8, 1.2, 0.7, PLANT.x, PLANT.y + 0.55, PLANT.z);
  target("lamp", 0.8, 1.1, 0.6, lampAt.x, 1.7, lampAt.z); target("bed", 2.3, 0.42, 1.6, BED[0], 0.21, BED[1]);
  // Things to pick up or fill, a little larger than they look so fingers can find them.
  { const [bx, bz] = where("bin"), [jx, jz] = where("jug"), [tx, tz] = where("basket");
    target("scoop", 0.8, 0.85, 0.85, bx, 0.42, bz); target("jug", 0.5, 0.7, 0.45, jx - 0.02, 0.33, jz); target("food", 0.66, 0.34, 0.66, FOOD[0], 0.17, FOOD[1]); target("water", 0.66, 0.34, 0.66, WATER[0], 0.17, WATER[1]);
    target("ball", 0.62, 0.62, 0.7, tx - 0.12, 0.3, tz); target("wand", 0.36, 1.15, 0.5, tx + 0.36, 0.62, tz); target("brush", 0.46, 1.0, 0.5, tx - 0.67, 0.48, tz + 0.16); target("loose", 0.55, 0.5, 0.5, 0, 0, 0); }
  const HANDY = ["scoop", "jug", "food", "water", "ball", "wand", "brush", "loose"], loose = targets[targets.length - 1];
  const ray = new T.Raycaster(), at = new T.Vector2(), close = new T.Vector3();
  function find(e) {
    const r = canvas.getBoundingClientRect();
    at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(at, camera);
    loose.position.copy(ball.position); if (!api.ball().shown) loose.position.y = -50; loose.updateMatrixWorld();
    const pet = ray.intersectObjects(actors.flatMap(a => a.touch), false)[0], hits = ray.intersectObjects(targets, false).map(h => ({ name: h.object.userData.tap, far: h.distance })), near = hits.find(h => HANDY.includes(h.name));
    if (near && (!pet || near.far < pet.distance)) return { thing: near.name };
    if (pet) {
      const actor = pet.object.userData.actor; let part = "back";
      if (pet.object === actor.touch[1]) part = pet.point.y < actor.eye[1] - 0.06 ? "chin" : "head";
      return { pet: actor.p, part, at: pet.point };
    }
    if (["lamp", "plant"].includes(hits[0]?.name) || api.tool()) return hits[0] ? { thing: hits[0].name } : {};
    // Nothing right under the pointer: take the pet or thing whose middle is nearest, within a fingertip.
    let best = null, reach = e.pointerType === "mouse" ? 8 : 26;
    const nearest = (m, hit) => { m.getWorldPosition(close); const v = eyeAt.copy(close).project(camera), d = Math.hypot((v.x - at.x) * r.width, (v.y - at.y) * r.height) / 2; if (d < reach) { reach = d; best = hit(); } };
    for (const a of actors) a.touch.forEach((t, i) => nearest(t, () => ({ pet: a.p, part: i ? "head" : "back", at: close.clone() })));
    for (const t of targets) if (HANDY.includes(t.userData.tap)) nearest(t, () => ({ thing: t.userData.tap }));
    return best || (hits[0] ? { thing: hits[0].name } : {});
  }
  // What is under the pointer, and the spot in the room that something held there would be over.
  const LOW = 0.35, DEEP = -1.5;
  function probe(e) {
    const hit = find(e), { origin: o, direction: d } = ray.ray; let t = d.y < -0.001 ? (LOW - o.y) / d.y : 1e9;
    if (o.z + d.z * t < DEEP) t = (DEEP - o.z) / d.z;               // past the floor: up in front of the back wall
    const x = o.x + d.x * t, z = clamp(o.z + d.z * t, DEEP, 2.5);
    return { ...hit, fx: x / SIZE.wide + 0.5, ft: (z - SIZE.back) / SIZE.deep, h: clamp(o.y + d.y * t, LOW, 3) };
  }
  window.addEventListener("pointermove", e => {                     // pets notice the pointer
    if (e.target !== canvas || e.pointerType !== "mouse") return;
    const hit = find(e), { origin: o, direction: d } = ray.ray; cursor.at.copy(d).multiplyScalar(Math.max((2.2 - o.z) / d.z, cam[3] * 0.7)).add(o); cursor.time = performance.now();
    canvas.classList.toggle("over", !!(hit.pet || hit.thing));
  });
  let from = { yaw: 0, pitch: 0 };
  function look(dx, dy, tilt) {                                     // drag to look around; no arguments: a new drag starts here
    if (dx === undefined) { from = { yaw: yawTo, pitch: pitchTo }; return; }
    yawTo = clamp(from.yaw - dx * 0.0022, -0.42, 0.42); if (tilt) pitchTo = clamp(from.pitch + dy * 0.0012, -0.14, 0.2);
  }

  /* ---------- go ---------- */
  let last = -1e9, turn = 0, slow = 0, ticks = 0, drawn = 0;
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
    turn = (turn + 1) % 4;
    if (turn & 1) { sun.shadow.needsUpdate = sun.intensity > 0.3; fill.shadow.needsUpdate = turn === 1; } else if (turn === 2) lamp.shadow.needsUpdate = lampLevel > 0;
    pose(now); renderer.render(scene, camera);
  }
  canvas.addEventListener("webglcontextlost", () => { renderer.setAnimationLoop(null); canvas.remove(); api.lost(); });
  api.stage.appendChild(canvas); resize(); refresh(); showFinds(); pose(performance.now()); renderer.render(scene, camera);
  new ResizeObserver(() => { resize(); pose(performance.now()); renderer.render(scene, camera); }).observe(api.stage);
  renderer.setAnimationLoop(frame);

  return {
    refresh, finds: showFinds, probe, look,
    touch: (p, part) => { const a = actors.find(a => a.p === p), v = new T.Vector3(); a.touch[part === "back" ? 0 : 1].getWorldPosition(v); v.y += part === "chin" ? -0.2 : 0.3; v.z += 0.2; return v; },   // where a hand on that part would be
    lampLit: () => lampLevel > 0.5,
    bird: () => { birdAt = performance.now(); if (api.reduce()) { birdAt -= 1200; drawOutside(performance.now()); setTimeout(() => { birdAt = -1e9; drawOutside(performance.now()); }, 1400); } },
    leaf: () => drop("leaf", PLANT.x - 0.1, PLANT.y + 0.7, PLANT.z + 0.55, 0),
    tuft: (p, color) => { const a = actors.find(a => a.p === p); drop("tuft", a.at.x + (Math.random() - 0.5) * 1.3, a.at.y + (p.pose === "lie" || p.pose === "roll" ? 0.75 : 1) + Math.random() * 0.3, a.at.z + 0.65, Math.random() * 300, color); },
    sparkle: p => { const [x, y, z] = actors.find(a => a.p === p).eye, a = actors.find(a => a.p === p); for (let i = 0; i < 2; i++) drop("spark", mix(x, a.at.x, Math.random() * 1.6) + (Math.random() - 0.5) * 0.4, a.at.y + 0.3 + Math.random() * (y - a.at.y), z + 0.3, i * 180); },
    hearts: (p, count) => { const [x, y, z] = actors.find(a => a.p === p).eye; for (let i = 0; i < count; i++) drop("heart", x + (i - 1) * 0.35, y + 0.55, z + 0.1, i * 220); }
  };
}
