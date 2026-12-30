/* The things in the 3D pets room that can be picked up: the food bin and its scoop, the water jug, and the toy basket
   with a ball, a feather wand and a brush. For room3d.js. `k` is the set of helpers that room3d.js passes in, and `at` says
   where each thing stands, as [x, z] in room units. */
const TAU = Math.PI * 2;

export function things(T, { add, mat, merge, scene, at, FOOD, WATER }) {
  const V = (x, y, z = 0) => new T.Vector3(x, y, z);
  const turned = (points, m, x, y, z, parent, around = 40) => add(new T.LatheGeometry(new T.CatmullRomCurve3(points.map(q => V(q[0], q[1]))).getPoints(points.length * 5).map(q => new T.Vector2(Math.max(q.x, 0.0001), q.y)), around), m, x, y, z, parent);
  const hoop = (r, thick, m, x, y, z, parent) => { const h = add(new T.TorusGeometry(r, thick, 8, 40), m, x, y, z, parent); h.rotation.x = Math.PI / 2; return h; };
  const tube = (pts, r, m, parent, n = 20) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, r, 8), m, 0, 0, 0, parent);
  const group = (x = 0, y = 0, z = 0, parent = scene) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const enamel = c => mat(c, { roughness: 0.25, side: T.DoubleSide }), cream = enamel(0xf3e6cb), teal = enamel(0x2f7f7b), coral = enamel(0xc2492f);
  const wood = mat(0xa56b40, { roughness: 0.55 }), brass = mat(0xd9a441, { roughness: 0.3, metalness: 0.35 }), dark = mat(0x4a2c1b), bits = [mat(0x8f5a35), mat(0xb07a48)];
  const heap = (n, r, y, parent, rise = 0.05) => { for (let i = 0; i < n; i++) { const d = Math.sqrt(i / n) * r, m = add(new T.IcosahedronGeometry(0.036, 0), bits[i % 2], Math.cos(i * 2.4) * d, y + (1 - d / r) * rise, Math.sin(i * 2.4) * d, parent, false); m.rotation.set(i, i * 2, 0); } };

  /* ---------- food bin: an enamel tin with a hinged lid ---------- */
  const bin = group(at.bin[0], 0, at.bin[1]);
  const lid = new T.Group();
  {
    const g = group(0, 0, 0, bin);
    turned([[0, 0.01], [0.33, 0.01], [0.345, 0.03], [0.345, 0.3], [0.345, 0.58], [0.355, 0.6], [0.335, 0.605], [0.325, 0.56], [0.32, 0.5]], cream, 0, 0, 0, g);
    hoop(0.347, 0.014, teal, 0, 0.055, 0, g); hoop(0.35, 0.014, teal, 0, 0.59, 0, g);
    add(new T.CylinderGeometry(0.32, 0.32, 0.02, 32), dark, 0, 0.5, 0, g); heap(46, 0.3, 0.52, g, 0.04);
    const paw = (x, y, r, s = 1) => { const m = add(new T.SphereGeometry(r, 14, 10), teal, Math.sin(x) * 0.342, y, Math.cos(x) * 0.342, g, false); m.scale.set(1, s, 0.2); m.rotation.y = x; };   // a paw print on the front
    paw(-0.34, 0.3, 0.062, 0.85); paw(-0.6, 0.37, 0.028, 1.2); paw(-0.43, 0.41, 0.028, 1.2); paw(-0.25, 0.41, 0.028, 1.2); paw(-0.08, 0.37, 0.028, 1.2);
    tube([V(0.33, 0.52, 0.17), V(0.35, 0.53, 0.22), V(0.32, 0.5, 0.25)], 0.012, brass, g, 8);
    merge(g);
    lid.position.set(0, 0.605, -0.34); bin.add(lid); const l = group(0, 0, 0.34, lid);
    turned([[0, 0.075], [0.2, 0.062], [0.33, 0.03], [0.365, 0.0], [0.35, -0.015], [0, 0.0]], teal, 0, 0, 0, l); turned([[0, 0.15], [0.045, 0.14], [0.055, 0.115], [0.025, 0.085], [0.03, 0.065], [0, 0.06]], brass, 0, 0, 0, l, 18);
    merge(l);
  }
  // The scoop: a cup with its handle to the right. `full` is the food in it.
  function makeScoop() {
    const g = group(), cup = group(0, 0, 0, g), full = group(0, 0, 0, g);
    turned([[0, -0.1], [0.08, -0.098], [0.12, -0.07], [0.135, 0], [0.142, 0.05], [0.13, 0.05], [0.122, 0], [0.1, -0.07], [0, -0.085]], coral, 0, 0, 0, cup, 28);
    tube([V(0.13, 0.02), V(0.24, 0.045), V(0.4, 0.05), V(0.47, 0.045)], 0.022, wood, cup, 14); merge(cup); heap(20, 0.1, 0.02, full, 0.05); merge(full);
    g.traverse(m => { m.castShadow = m.isMesh; }); return { g, full };
  }
  const scoop = makeScoop(), scoopHome = makeScoop(); scoop.g.visible = false; scoopHome.full.visible = false;
  scoopHome.g.position.set(at.bin[0] + 0.3, 0.13, at.bin[1] + 0.32); scoopHome.g.rotation.set(0.12, -0.75, 1.45);        // hung on the hook, cup down

  /* ---------- water jug, spout to the left ---------- */
  function makeJug() {
    const g = group();
    const body = turned([[0, 0.01], [0.15, 0.01], [0.175, 0.04], [0.19, 0.16], [0.165, 0.3], [0.125, 0.42], [0.135, 0.52], [0.155, 0.56], [0.14, 0.555], [0.115, 0.44], [0.15, 0.3], [0, 0.26]], teal, 0, 0, 0, g), p = body.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), lip = Math.max(0, (y - 0.42) / 0.14) * Math.max(0, -x / 0.15) ** 5; p.setXYZ(i, x - lip * 0.1, y + lip * 0.04, z * (1 - lip * 0.5)); }
    body.geometry.computeVertexNormals(); hoop(0.189, 0.008, cream, 0, 0.17, 0, g); hoop(0.182, 0.008, cream, 0, 0.23, 0, g);
    tube([V(0.13, 0.5), V(0.24, 0.52), V(0.3, 0.4), V(0.26, 0.25), V(0.17, 0.18)], 0.02, teal, g);
    merge(g); return g;
  }
  const jug = makeJug(), jugHome = makeJug(); jug.visible = false; jugHome.position.set(at.jug[0], 0, at.jug[1]); jugHome.rotation.y = 0.35;

  /* ---------- bowls: what is in them ---------- */
  const piles = [0, 1, 2, 3].map(i => { const g = group(FOOD[0], 0, FOOD[1]); g.rotation.y = i * 1.3; heap([14, 12, 9, 6][i], [0.18, 0.155, 0.125, 0.09][i], 0.17 + i * 0.032, g, 0.012); merge(g); return g; });
  const water = add(new T.CylinderGeometry(0.212, 0.2, 0.008, 36), mat(0x7cc4d4, { roughness: 0.06 }), WATER[0], 0.15, WATER[1], scene, false);
  const ripple = [0, 1].map(() => { const r = hoop(0.1, 0.004, new T.MeshBasicMaterial({ color: 0xe9f7fa, transparent: true, opacity: 0.8, depthWrite: false }), WATER[0], 0.18, WATER[1], scene); r.castShadow = false; return r; });

  /* ---------- toy basket ---------- */
  const basket = group(at.basket[0], 0, at.basket[1]);
  {
    const rope = [mat(0xd8b783), mat(0xcaa56c)];
    for (let i = 0; i < 9; i++) hoop(0.27 + Math.sin(i / 8 * 2.2) * 0.07, 0.03, i === 5 || i === 6 ? teal : rope[i % 2], 0, 0.03 + i * 0.044, 0, basket);
    add(new T.CylinderGeometry(0.31, 0.26, 0.24, 28), dark, 0, 0.13, 0, basket);
    for (const s of [-1, 1]) tube([V(s * 0.32, 0.33, -0.1), V(s * 0.4, 0.4, -0.05), V(s * 0.4, 0.4, 0.05), V(s * 0.32, 0.33, 0.1)], 0.024, rope[1], basket, 14);
    const wool = [mat(0xe0b34e, { roughness: 1 }), mat(0xe9c46c, { roughness: 1 })]; add(new T.SphereGeometry(0.13, 20, 14), wool[0], 0.03, 0.33, -0.15, basket);
    for (let i = 0; i < 12; i++) { const r = hoop(0.13, 0.011, wool[i % 2], 0.03, 0.33, -0.15, basket); r.rotation.set(i * 0.8, i * 1.9, 0); }
    merge(basket);
  }
  function makeBall(parent) {
    const g = group(0, 0, 0, parent); add(new T.SphereGeometry(0.17, 24, 18), mat(0xc2492f, { roughness: 0.5 }), 0, 0, 0, g); add(new T.TorusGeometry(0.168, 0.02, 8, 32), cream, 0, 0, 0, g); return g;
  }
  const ball = makeBall(scene), ballHome = makeBall(basket); ball.visible = false; ballHome.position.set(-0.1, 0.39, 0.09); ballHome.rotation.set(0.5, 0.4, 0);

  // The wand: a stick with a tuft of feathers on a string. The feathers are at the group's middle.
  const quill = [mat(0x2f7f7b, { roughness: 0.8, side: T.DoubleSide }), mat(0xe3a82b, { roughness: 0.8, side: T.DoubleSide }), mat(0xd96b50, { roughness: 0.8, side: T.DoubleSide })];
  function tuft(parent) {
    const g = group(0, 0, 0, parent);
    for (let i = 0; i < 6; i++) {
      const s = new T.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.075, -0.1, 0.07, -0.26, 0, -0.36); s.bezierCurveTo(-0.07, -0.26, -0.075, -0.1, 0, 0);
      const f = group(0, 0.12, 0, g); add(new T.ShapeGeometry(s, 8), quill[i % 3], 0, 0, 0, f); f.rotation.set(0.28, i * TAU / 6, 0, "YXZ");
    }
    add(new T.SphereGeometry(0.035, 12, 8), brass, 0, 0.13, 0, g); return g;
  }
  const wand = group(), feather = tuft(wand), TIP = V(0.3, 1.05, 0.1); wand.visible = false; feather.scale.setScalar(1.25);
  tube([TIP, V(0.62, 0.86, 0.3), V(1.0, 0.6, 0.5)], 0.018, wood, wand); add(new T.SphereGeometry(0.03, 10, 8), brass, 1.0, 0.6, 0.5, wand);
  const string = add(new T.CylinderGeometry(0.005, 0.005, 1, 5), cream, 0, 0, 0, wand, false), up = V(0, 1), along = V(0, 0);
  const wandHome = group(0.14, 0.2, 0.02, basket); wandHome.rotation.z = -0.3;
  tube([V(0, 0), V(0, 0.45), V(0.02, 0.86)], 0.016, wood, wandHome); tube([V(0.02, 0.86), V(0.1, 0.84), V(0.13, 0.68)], 0.005, cream, wandHome); { const f = tuft(wandHome); f.position.set(0.13, 0.55, 0); f.scale.setScalar(0.8); f.rotation.z = 0.3; }

  /* A grooming brush: an oval wooden back with soft bristles underneath and a turned handle to the right. */
  const bristle = mat(0xf3e2bd, { roughness: 0.95 }), bristleTip = mat(0xd9bd86, { roughness: 0.95 }), polished = mat(0xb4743f, { roughness: 0.35 });
  function makeBrush(parent) {
    const g = group(0, 0, 0, parent), back = add(new T.SphereGeometry(1, 32, 18), polished, 0, 0.025, 0, g); back.scale.set(0.2, 0.052, 0.135);
    const rim = add(new T.TorusGeometry(1, 0.075, 8, 40), wood, 0, 0.012, 0, g); rim.rotation.x = Math.PI / 2; rim.scale.set(0.19, 0.127, 0.19);
    tube([V(0.16, 0.025), V(0.28, 0.038), V(0.42, 0.03)], 0.03, polished, g, 14); add(new T.SphereGeometry(0.043, 14, 10), polished, 0.43, 0.029, 0, g);
    const band = add(new T.CylinderGeometry(0.036, 0.036, 0.03, 16), brass, 0.2, 0.029, 0, g); band.rotation.z = Math.PI / 2;
    for (let i = -5; i <= 5; i++) for (let j = -3; j <= 3; j++) {
      const x = i * 0.032, z = j * 0.033; if ((x / 0.175) ** 2 + (z / 0.112) ** 2 > 1) continue;
      const h = add(new T.CylinderGeometry(0.011, 0.007, 0.085, 6), (i + j) % 3 ? bristle : bristleTip, x * 1.06, -0.052, z * 1.06, g, false); h.rotation.set(-z * 1.1, 0, x * 0.9);
    }
    merge(g); return g;
  }
  const brush = makeBrush(scene); brush.visible = false; brush.scale.setScalar(1.1);
  // At rest it leans on the basket: handle down, bristles toward us.
  const brushHome = group(-0.66, 0.6, 0.16, basket); brushHome.rotation.set(0, Math.PI / 2 - 0.45, 0);
  { const b = makeBrush(brushHome); b.rotation.z = -Math.PI / 2 - 0.2; b.position.set(0, 0, 0); b.scale.setScalar(1.3); }

  /* ---------- pouring ---------- */
  const crumbs = Array.from({ length: 14 }, (_, i) => { const m = add(new T.IcosahedronGeometry(0.034, 0), bits[i % 2], 0, 0, 0, scene); m.visible = false; return m; });
  const stream = add(new T.CylinderGeometry(0.018, 0.026, 1, 10), mat(0xa9dbe6, { roughness: 0.1, transparent: true, opacity: 0.85 }), 0, 0, 0, scene, false); stream.visible = false;

  /* ---------- a piece to offer by hand, and what shows where things go ---------- */
  const treat = group(); treat.visible = false;
  { const m = add(new T.SphereGeometry(0.085, 14, 10), bits[1], 0, 0, 0, treat); m.scale.set(1, 0.62, 1); for (let i = 0; i < 5; i++) add(new T.IcosahedronGeometry(0.014, 0), bits[0], Math.cos(i * 2.5) * 0.045, 0.045, Math.sin(i * 2.5) * 0.045, treat, false); }
  const light = new T.MeshBasicMaterial({ color: 0xfffcf5 }), ink = new T.MeshBasicMaterial({ color: 0x2a2622, side: 1 });      // 1: only the insides are drawn, which leaves an outline
  // A broken ring on the floor and, over a bowl, an arrow: a shape, so it doesn't depend on seeing the color.
  const dashes = (r, thick) => { const g = group(); for (const [m, t] of [[ink, thick * 1.7], [light, thick]]) for (let i = 0; i < 8; i++) { const a = add(new T.TorusGeometry(r, t, 6, 8, TAU / 8 * (m === ink ? 0.66 : 0.6)), m, 0, 0, 0, g, false); a.rotation.set(-Math.PI / 2, 0, i * TAU / 8 + (m === ink ? -0.024 : 0)); a.receiveShadow = false; } merge(g); g.children.forEach(m => { m.receiveShadow = false; }); g.visible = false; return g; };
  const goal = dashes(0.42, 0.018), aim = dashes(0.26, 0.018), arrow = group(); arrow.visible = false;
  for (const [m, r, h, y] of [[ink, 0.13, 0.25, -0.012], [light, 0.1, 0.18, 0]]) { const c = add(new T.LatheGeometry([new T.Vector2(0.0001, -h / 2), new T.Vector2(r, h / 2), new T.Vector2(0.0001, h / 2)], 20), m, 0, y, 0, arrow, false); c.receiveShadow = false; }

  const LIFT = { scoop: 0.42, jug: 0.2, ball: 0.1, wand: 0, treat: 0, brush: 0.04 }, held = { scoop: scoop.g, jug, ball, wand, treat, brush }, last = V(0, 0), swing = { x: 0, z: 0 };
  let open = 0, level = -1, shownKind = "";
  /* tool: what is in hand, { kind, x, y, z, pour (0 to 1 while pouring, else -1) }, or null.
     Returns where the held thing is, for the pets to look at. */
  function update({ tool, bowl, drinking, ballOut, dt, now, calm }) {
    const kind = tool ? tool.kind : "", ease = calm ? 1 : 1 - Math.exp(-dt * 9);
    open += ((kind === "scoop" || kind === "treat" ? 1 : 0) - open) * ease; lid.rotation.x = -1.75 * open;
    for (const n of ["scoop", "jug", "wand", "treat", "brush"]) held[n].visible = kind === n;
    scoopHome.g.visible = kind !== "scoop"; jugHome.visible = kind !== "jug"; wandHome.visible = kind !== "wand"; brushHome.visible = kind !== "brush"; ballHome.visible = !ballOut && kind !== "ball";
    piles.forEach((g, i) => { g.visible = bowl.food > i; });
    if (level < 0 || calm) level = bowl.water; level += (bowl.water - level) * ease * 0.35; water.position.y = 0.13 + level * 0.052; water.scale.set(0.93 + level * 0.07, 1, 0.93 + level * 0.07);
    const pour = tool ? tool.pour : -1, stirred = !calm && (drinking || (kind === "jug" && pour > 0.2 && pour < 1));
    ripple.forEach((r, i) => { const t = (now / 900 + i / 2) % 1; r.visible = stirred; r.position.y = water.position.y + 0.006; r.scale.set(0.3 + t * 1.6, 0.3 + t * 1.6, 1); r.material.opacity = 0.8 * (1 - t); });
    crumbs.forEach(c => { c.visible = false; }); stream.visible = false;
    const to = pour < 0 && tool && !tool.spent ? kind === "scoop" ? FOOD : kind === "jug" ? WATER : null : null;
    goal.visible = arrow.visible = !!to; aim.visible = kind === "ball" && !!tool.aim;
    if (to) { goal.position.set(to[0], 0.03, to[1]); goal.rotation.y = calm ? 0 : now / 2600; arrow.position.set(to[0], 0.62 + (calm ? 0 : Math.sin(now / 260) * 0.05), to[1]); }
    if (aim.visible) { aim.position.set(tool.aim.x, 0.03, tool.aim.z); aim.rotation.y = calm ? 0 : now / 1800; }
    if (!tool) { shownKind = ""; return null; }

    const g = held[kind]; g.visible = true; g.position.set(tool.x, tool.y + LIFT[kind], tool.z);
    const tip = pour < 0 ? 0 : Math.min(1, pour * 4) * Math.min(1, (1 - pour) * 6);
    if (kind === "scoop") { g.rotation.set(0, -0.25, tip * 1.9); scoop.full.visible = pour < 0.55 && !tool.spent; scoop.full.scale.setScalar(pour < 0.2 ? 1 : Math.max(0.01, 1 - (pour - 0.2) * 2.6)); }
    if (kind === "jug") g.rotation.set(0, -0.15, tip * 1.15);
    if (kind === "brush") g.rotation.set(0.12, -0.25, 0.06);
    if (kind === "wand") {                                            // the feathers trail behind as the wand moves
      if (shownKind !== kind) last.copy(g.position);
      const s = calm ? 0 : 1, vx = (g.position.x - last.x) / Math.max(dt, 0.016), vz = (g.position.z - last.z) / Math.max(dt, 0.016), slow = 1 - Math.exp(-dt * 8);
      swing.x += (Math.max(-1, Math.min(1, -vx * 0.3)) * s - swing.x) * slow; swing.z += (Math.max(-1, Math.min(1, -vz * 0.3)) * s - swing.z) * slow; last.copy(g.position);
      feather.position.set(swing.x * 0.3, Math.sin(now / 260) * 0.03 * s + 0.08, swing.z * 0.25); feather.rotation.set(-swing.z * 0.8 + Math.sin(now / 340) * 0.12 * s, now / 900 * s, swing.x * -0.9);
      along.copy(TIP).sub(feather.position); along.y -= 0.13; const l = along.length(); string.scale.y = l; string.position.copy(feather.position).addScaledVector(along, 0.5); string.position.y += 0.13; string.quaternion.setFromUnitVectors(up, along.normalize());
    }
    shownKind = kind;
    if (pour >= 0 && !calm) {
      if (kind === "scoop") crumbs.forEach((c, i) => { const t = (pour - 0.2 - i * 0.03) / 0.26; c.visible = t > 0 && t < 1; c.position.set(g.position.x - 0.13 - t * 0.05 + Math.sin(i * 5) * 0.05, g.position.y - t * t * (g.position.y - 0.2), g.position.z + Math.cos(i * 4) * 0.06); c.rotation.set(t * 5, i, 0); });
      if (kind === "jug" && pour > 0.22 && pour < 0.84) { const top = g.position.y + 0.04; stream.visible = true; stream.scale.y = top - 0.16; stream.position.set(g.position.x - 0.63, (top + 0.16) / 2, g.position.z + 0.08); }
    }
    return g.position;
  }
  return { update, ball };
}
