/* The furniture, fabrics and ornaments of the 3D pets room, for room3d.js. Everything is built from simple shapes and
   patterns painted here, apart from the portrait (/assets/pets/room/portrait.jpg). Sizes are in room units: a pet is
   about 1.4 long. `k` is the set of helpers and positions that room3d.js passes in. */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const some = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;      // the same "random" numbers every visit

export function decorate(T, k) {
  const { add, mat, still, HALF, BACK, FRONT, TALL, LONG, WIN, PLANT, BED, FOOD, WATER, lampAt } = k;
  const V = (x, y, z = 0) => new T.Vector3(x, y, z);

  /* ---------- helpers ---------- */
  const paint = (w, h, draw, rx, ry) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new T.Texture(c); t.colorSpace = T.SRGBColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true;
    if (rx) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); } return t;
  };
  const soft = (w, h, d, r, m, x, y, z, parent, cast) => add(new T.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z, parent, cast);
  const turned = (points, m, x, y, z, parent, cast, around = 32) => add(new T.LatheGeometry(new T.CatmullRomCurve3(points.map(q => V(q[0], q[1]))).getPoints(points.length * 5).map(q => new T.Vector2(Math.max(q.x, 0.0001), q.y)), around), m, x, y, z, parent, cast);
  const ring = (r, thick, m, x, y, z, parent, cast) => add(new T.TorusGeometry(r, thick, 8, 32), m, x, y, z, parent, cast);
  const tube = (pts, r, m, parent, cast, n = 24) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, r, 7), m, 0, 0, 0, parent, cast);

  const grain = (c, w, h, along) => {
    const R = some(77); c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); if (!along) { c.translate(w, 0); c.rotate(Math.PI / 2); [w, h] = [h, w]; }
    for (let i = 0; i < 90; i++) { const y = R() * h, b = (R() - 0.5) * 16; c.strokeStyle = `rgba(70,36,14,${0.04 + R() * 0.13})`; c.lineWidth = 0.5 + R() * 2.2; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + b, w * 0.6, y - b, w, y + b * 0.4); c.stroke(); }
  };
  const grainH = paint(256, 128, (c, w, h) => grain(c, w, h, true)), grainV = paint(128, 256, (c, w, h) => grain(c, w, h, false));
  const wood = color => [mat(color, { map: grainH, roughness: 0.55 }), mat(color, { map: grainV, roughness: 0.55 })];
  const [oakH, oakV] = wood(0xb8804f), [nutH, nutV] = wood(0x8f5a35), dark = mat(0x4a2c1b), brass = mat(0xd9a441, { roughness: 0.3, metalness: 0.35 });
  const cream = mat(0xf4e8d0, { roughness: 0.6 }), paper = mat(0xf6ecd6), ink = mat(0x2a2622), coral = mat(0xc2492f), teal = mat(0x2f7f7b), ceiling = mat(0xf6ead2, { emissive: 0xf6e2c0 }), glaze = { roughness: 0.22 };

  /* ---------- wallpaper, panelling, floor ---------- */
  function sprig(c, x, y, s, flip) {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.lineCap = "round";
    const leaf = (x, y, a, l, f) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * 0.3, -l * 0.34, l * 0.8, -l * 0.24, l, 0); c.bezierCurveTo(l * 0.75, l * 0.18, l * 0.3, l * 0.2, 0, 0); c.fill(); c.strokeStyle = "rgba(233,205,160,.9)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(l * 0.1, 0); c.lineTo(l * 0.85, -1); c.stroke(); c.restore(); };
    c.strokeStyle = "#a89a68"; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, 112); c.bezierCurveTo(22, 60, -26, 10, 4, -52); c.stroke();
    [[6, 78, -0.5, 52], [2, 62, -2.6, 50], [-4, 34, -0.65, 48], [-8, 20, -2.45, 46], [-6, -8, -0.75, 38], [-6, -18, -2.3, 36]].forEach(([x, y, a, l], i) => leaf(x, y, a, l, i % 2 ? "#b3a673" : "#a3995f"));
    for (let i = 0; i < 7; i++) { c.save(); c.translate(4, -66); c.rotate(i * TAU / 7); c.fillStyle = i % 2 ? "#cf8a6b" : "#d79a7b"; c.beginPath(); c.ellipse(0, -15, 9.5, 17, 0, 0, 7); c.fill(); c.restore(); }
    c.fillStyle = "#e6b765"; c.beginPath(); c.arc(4, -66, 7.5, 0, 7); c.fill();
    c.fillStyle = "#cf8a6b"; for (const [x, y] of [[44, 22], [-48, 2]]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
    c.restore();
  }
  const WP = [1.2, 1.35], wallpaper = (rx, ry) => paint(512, 576, (c, w, h) => {
    c.fillStyle = "#f2dcb6"; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) { c.fillStyle = "rgba(255,248,230,.24)"; c.fillRect(x, 0, 32, h); }
    c.globalAlpha = 0.46; for (const [x, y, f] of [[w * 0.25, h * 0.27, false], [w * 0.75, h * 0.77, true], [w * 0.75, h * -0.23, true], [w * 0.25, h * 1.27, false]]) sprig(c, x, y, 1.02, f);
  }, rx, ry);
  {
    const L = WIN.x - WIN.w / 2, R = WIN.x + WIN.w / 2, B = WIN.y - WIN.h / 2, U = WIN.y + WIN.h / 2, deep = LONG - BACK;
    const back = new T.Shape([[-HALF, 0], [HALF, 0], [HALF, TALL], [-HALF, TALL]].map(q => new T.Vector2(...q)));
    back.holes.push(new T.Path([[L, B], [L, U], [R, U], [R, B]].map(q => new T.Vector2(...q))));
    add(new T.ShapeGeometry(back), mat(0xffffff, { map: wallpaper(1 / WP[0], 1 / WP[1]) }), 0, 0, BACK);   // one piece, with the window cut out
    // Side walls. They cast no shadow, so the light over the visitor's shoulder still gets in.
    const sidePaper = mat(0xffffff, { map: wallpaper(1 / WP[0], 1 / WP[1]), side: T.DoubleSide });
    for (const s of [-1, 1]) {
      const w = add(new T.ShapeGeometry(new T.Shape([[BACK, 0], [LONG, 0], [LONG, TALL], [BACK, TALL]].map(q => new T.Vector2(...q)))), sidePaper, s * HALF, 0, 0, still, false); w.rotation.y = -Math.PI / 2;
    }
    add(new T.PlaneGeometry(HALF * 2, deep), ceiling, 0, TALL, (BACK + LONG) / 2, still, false).rotation.x = Math.PI / 2;

    const boards = paint(1024, 512, (c, w, h) => {
      const R = some(5), n = 8, t = h / n;
      for (let i = 0; i < n; i++) for (let from = R() * w, j = 0, cut = [0.36 + R() * 0.1, 0.7 + R() * 0.08, 1]; j < 3; j++) for (const wrap of [0, w]) {
        // three boards to a row, drawn twice so the pattern repeats without a seam
        const R = some(1 + i * 3 + j), x = from + (j ? cut[j - 1] : 0) * w - wrap, l = (cut[j] - (j ? cut[j - 1] : 0)) * w, tone = (R(), R(), R()), y = i * t; c.save(); c.beginPath(); c.rect(x, y, l, t); c.clip();
        c.fillStyle = `rgb(${mix(194, 211, tone)},${mix(134, 150, tone)},${mix(87, 100, tone)})`; c.fillRect(x, y, l, t);
        for (let j = 0; j < 15; j++) { const v = y + R() * t, b = (R() - 0.5) * 12; c.strokeStyle = `rgba(106,56,24,${0.05 + R() * 0.15})`; c.lineWidth = 0.6 + R() * 1.6; c.beginPath(); c.moveTo(x, v); c.bezierCurveTo(x + l * 0.3, v + b, x + l * 0.7, v - b, x + l, v + b / 2); c.stroke(); }
        if (R() < 0.3) { const kx = x + l * (0.2 + R() * 0.6), ky = y + t * (0.3 + R() * 0.4); for (let j = 4; j; j--) { c.strokeStyle = "rgba(98,50,22,.28)"; c.lineWidth = 1.2; c.beginPath(); c.ellipse(kx, ky, j * 5, j * 2.4, 0, 0, 7); c.stroke(); } }
        c.fillStyle = "rgba(255,232,196,.22)"; c.fillRect(x, y, l, 2); c.fillStyle = "rgba(84,42,18,.42)"; c.fillRect(x, y + t - 2, l, 2); c.fillRect(x + l - 2, y, 2, t); c.restore();
      }
    }, (HALF * 2 + 6) / 4, (deep + 2.6) / 2.1);
    add(new T.BoxGeometry(HALF * 2 + 6, 0.25, deep + 2.6), mat(0xffffff, { map: boards, roughness: 0.5 }), 0, -0.125, (BACK + LONG) / 2 + 1.2);

    const rail = (w, x, z, turn) => {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = turn; still.add(g);
      add(new T.BoxGeometry(w, 1, 0.04), cream, 0, 0.5, 0.02, g, false);
      soft(w, 0.1, 0.2, 0.03, cream, 0, TALL - 0.05, 0.1, g, false); soft(w, 0.12, 0.1, 0.04, cream, 0, TALL - 0.15, 0.05, g, false);        // cornice
      const n = Math.round(w / 0.84), each = w / n;
      for (let i = 0; i < n; i++) { const px = (i + 0.5 - n / 2) * each; soft(each - 0.14, 0.6, 0.05, 0.022, cream, px, 0.58, 0.045, g); soft(each - 0.27, 0.47, 0.05, 0.022, cream, px, 0.58, 0.066, g); }
      soft(w, 0.07, 0.13, 0.03, oakH, 0, 1.03, 0.06, g); soft(w, 0.035, 0.09, 0.015, oakH, 0, 0.978, 0.045, g); soft(w, 0.2, 0.09, 0.025, nutH, 0, 0.1, 0.045, g); soft(w, 0.05, 0.12, 0.022, nutH, 0, 0.025, 0.06, g);
    };
    rail(HALF * 2, 0, BACK, 0); for (const s of [-1, 1]) rail(11 - BACK, s * HALF, (BACK + 11) / 2, -s * Math.PI / 2);      // as far as anyone can turn to look
    // soft shade where surfaces meet
    const dim = new T.MeshBasicMaterial({ color: 0x3a1c0a, transparent: true, depthWrite: false, map: paint(4, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(255,255,255,.42)"); g.addColorStop(0.35, "rgba(255,255,255,.13)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); }) });
    const shade = (w, d, x, y, z, rx, rz = 0) => { const m = add(new T.PlaneGeometry(w, d), dim, x, y, z, still, false); m.rotation.set(rx, 0, rz); };
    shade(HALF * 2, 0.7, 0, 0.004, BACK + 0.44, -Math.PI / 2); shade(deep, 0.6, -HALF + 0.38, 0.005, (BACK + LONG) / 2, -Math.PI / 2, Math.PI / 2); shade(deep, 0.6, HALF - 0.38, 0.005, (BACK + LONG) / 2, -Math.PI / 2, -Math.PI / 2);
    shade(HALF * 2, 1.5, 0, TALL - 0.75, BACK + 0.005, 0);
    // and under everything that stands on the floor
    const pool = new T.MeshBasicMaterial({ color: 0x2e1407, transparent: true, depthWrite: false, map: paint(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, "rgba(255,255,255,.62)"); g.addColorStop(0.55, "rgba(255,255,255,.46)"); g.addColorStop(0.8, "rgba(255,255,255,.14)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, w); }) });
    for (const [x, z, w, d] of [...k.stood, [FOOD[0], FOOD[1], 0.86, 0.78], [WATER[0], WATER[1], 0.86, 0.78], [BED[0], BED[1] + 0.03, 2.75, 1.95], [2.72, BACK + 0.45, 3.5, 1.35], [5.08, -1.72, 2.3, 1.6], [...k.rug, 7, 2.85]]) add(new T.PlaneGeometry(w, d), pool, x, 0.008, z, still, false).rotation.x = -Math.PI / 2;
    shade(TALL, 0.5, -HALF + 0.25, TALL / 2, BACK + 0.004, 0, Math.PI / 2); shade(TALL, 0.5, HALF - 0.25, TALL / 2, BACK + 0.004, 0, -Math.PI / 2);
  }

  /* ---------- window and curtains ---------- */
  {
    const { x, y, w, h } = WIN, z = BACK + 0.02;
    for (const s of [-1, 1]) { soft(0.15, h + 0.3, 0.2, 0.03, cream, x + s * (w / 2 + 0.04), y, z); soft(w + 0.24, 0.15, 0.2, 0.03, cream, x, y + s * (h / 2 + 0.04), z); }
    soft(0.06, h, 0.08, 0.02, cream, x, y, BACK - 0.08); soft(w, 0.06, 0.08, 0.02, cream, x, y, BACK - 0.08);
    soft(w + 0.5, 0.08, 0.56, 0.03, oakH, x, y - h / 2 - 0.105, BACK + 0.23); soft(w + 0.3, 0.08, 0.1, 0.03, oakH, x, y - h / 2 - 0.18, BACK + 0.06);
    const rodY = y + h / 2 + 0.32, rod = add(new T.CylinderGeometry(0.032, 0.032, w + 1.3, 14), brass, x, rodY, BACK + 0.24); rod.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const f = turned([[0, 0.17], [0.03, 0.155], [0.075, 0.09], [0.06, 0.035], [0.03, 0.015], [0.045, 0], [0.03, -0.01]], brass, x + s * (w / 2 + 0.66), rodY, BACK + 0.24, still, true, 16); f.rotation.z = -s * Math.PI / 2; }
    const linen = paint(256, 256, (c, w, h) => { const R = some(9); c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { const q = R() * 256; c.fillStyle = `rgba(80,14,6,${R() * 0.09})`; i & 1 ? c.fillRect(q, 0, 1, h) : c.fillRect(0, q, w, 1); } c.fillStyle = "rgba(255,214,150,.55)"; c.fillRect(0, h * 0.945, w, 3); c.fillRect(0, h * 0.96, w, 1.5); }, 1, 1);
    const cloth = mat(0xb5402b, { side: T.DoubleSide, map: linen });
    for (const s of [-1, 1]) {
      const long = h + 0.74, g = new T.PlaneGeometry(0.72, long, 72, 30), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / 0.72 + 0.5, v = 0.5 - p.getY(i) / long, tie = 1 - 0.56 * Math.exp(-(((v - 0.62) / 0.15) ** 2)), fold = Math.sin(u * TAU * 4.5 + v * 0.7) * 0.05 + Math.sin(u * TAU * 9 + 1) * 0.012;
        p.setX(i, s * (u * tie * -0.72 + 0.36)); p.setZ(i, fold * (0.75 + v * 0.8) * (0.55 + tie * 0.45)); p.setY(i, p.getY(i) - Math.sin(u * TAU * 4.5) * 0.008);
      }
      g.computeVertexNormals(); const cx = x + s * (w / 2 + 0.24); add(g, cloth, cx, rodY - 0.05 - long / 2, BACK + 0.25);
      for (let i = 0; i < 6; i++) { const r = ring(0.05, 0.009, brass, cx + s * (0.33 - i * 0.13), rodY - 0.012, BACK + 0.24, still); r.rotation.y = Math.PI / 2 - 0.25; }
      const ty = rodY - 0.05 - long * 0.62, sash = ring(0.17, 0.028, brass, cx + s * 0.2, ty, BACK + 0.25, still); sash.rotation.x = Math.PI / 2 + 0.12; sash.scale.y = 0.6;
      turned([[0, 0.03], [0.026, 0.01], [0.022, -0.02], [0.036, -0.13], [0, -0.135]], brass, cx + s * 0.13, ty - 0.04, BACK + 0.36, still, true, 12);
    }
  }

  /* ---------- the portrait, in a carved gilt frame ---------- */
  let picture;
  {
    const g = new T.Group(); g.position.set(0.22, 2.78, BACK + 0.02); g.scale.setScalar(1.16); still.add(g);
    const w = 1.08, h = 1.35, art = new T.Texture(k.portrait); art.colorSpace = T.SRGBColorSpace; art.minFilter = T.LinearMipmapLinearFilter; art.anisotropy = 8; art.needsUpdate = true;
    picture = mat(0xffffff, { map: art, roughness: 0.6, emissive: 0xffe2bd, emissiveMap: art, emissiveIntensity: 0 }); add(new T.PlaneGeometry(w, h), picture, 0, 0, 0.03, g, false);
    tube([V(0, h / 2 + 0.13, 0.03), V(0, h / 2 + 0.26, 0.1), V(0, h / 2 + 0.25, 0.24)], 0.013, brass, g, true, 14); const hood = add(new T.CylinderGeometry(0.035, 0.035, 0.52, 16), brass, 0, h / 2 + 0.235, 0.26, g); hood.rotation.z = Math.PI / 2;   // a little brass picture light
    const edge = (out, inn, deep, bevel, m, z) => {
      const box = (e, S) => new S([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new T.Vector2(a * (w / 2 + e), b * (h / 2 + e)))), s = box(out, T.Shape); s.holes.push(box(inn, T.Path));
      add(new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 }), m, 0, 0, z, g);
    };
    const gilt = mat(0xb98534, { roughness: 0.38, metalness: 0.3 }); edge(0.13, 0.05, 0.05, 0.022, gilt, 0); edge(0.045, 0.012, 0.03, 0.012, dark, 0.005); edge(0.012, 0, 0.035, 0.008, brass, 0.005);
    const beads = [], step = 0.054; for (let x = -w / 2 - 0.09; x <= w / 2 + 0.091; x += (w + 0.18) / Math.round((w + 0.18) / step)) beads.push([x, h / 2 + 0.09], [x, -h / 2 - 0.09]); for (let y = -h / 2 - 0.09; y <= h / 2 + 0.091; y += (h + 0.18) / Math.round((h + 0.18) / step)) beads.push([w / 2 + 0.09, y], [-w / 2 - 0.09, y]);
    beads.forEach(([x, y]) => add(new T.SphereGeometry(0.018, 7, 5), brass, x, y, 0.075, g, false));
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 5; i++) { const t = (i - 2) * 0.42, l = add(new T.SphereGeometry(0.05, 10, 8), brass, a * (w / 2 + 0.09 - Math.cos(t + 0.785) * 0.055), b * (h / 2 + 0.09 - Math.sin(t + 0.785) * 0.055), 0.08, g); l.scale.set(1.25, 0.42, 0.4); l.rotation.z = a * b * (t + 0.785); }
  }

  /* ---------- rug ---------- */
  {
    const W = 1380, H = 525, rug = paint(W, H, c => {
      const R = some(21), C = { red: "#a9402c", deep: "#7e2a20", teal: "#22625f", cream: "#f0dfb9", gold: "#d99f38", ink: "#2b2a2c" }, f = 44;
      for (let y = 8; y < H - 6; y += 9) for (const s of [0, 1]) { c.strokeStyle = y % 2 ? "#efe0be" : "#dccaa2"; c.lineWidth = 4.5; c.beginPath(); c.moveTo(s ? W - f : f, y); c.lineTo(s ? W - 3 : 3, y + (R() - 0.5) * 8); c.stroke(); }
      const bar = (i, col) => { c.fillStyle = col; c.fillRect(f + i, i, W - 2 * (f + i), H - 2 * i); };
      bar(0, C.ink); bar(5, C.teal); bar(20, C.gold); bar(25, C.cream); bar(74, C.gold); bar(79, C.ink); bar(84, C.red);
      const star = (x, y, r, n, a, b) => { for (let i = 0; i < n; i++) { c.save(); c.translate(x, y); c.rotate(i * TAU / n); c.fillStyle = i % 2 ? a : b; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.42, -r * 0.55, 0, -r); c.quadraticCurveTo(-r * 0.42, -r * 0.55, 0, 0); c.fill(); c.restore(); } };
      const flower = (x, y, r) => { star(x, y, r, 8, C.red, C.deep); c.fillStyle = C.gold; c.beginPath(); c.arc(x, y, r * 0.3, 0, 7); c.fill(); };
      const vine = (x0, y0, x1, y1, n) => { const dx = (x1 - x0) / n, dy = (y1 - y0) / n; for (let i = 0; i < n; i++) { const x = x0 + dx * (i + 0.5), y = y0 + dy * (i + 0.5); if (i % 2) { c.save(); c.translate(x, y); c.rotate(Math.atan2(dy, dx)); for (const s of [-1, 1]) { c.fillStyle = C.teal; c.beginPath(); c.ellipse(s * 10, s * 5, 13, 5.5, s * 0.6, 0, 7); c.fill(); } c.fillStyle = C.gold; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); c.restore(); } else flower(x, y, 17); } };
      vine(f + 26, 50, W - f - 26, 50, 29); vine(f + 26, H - 50, W - f - 26, H - 50, 29); vine(f + 50, 84, f + 50, H - 84, 7); vine(W - f - 50, 84, W - f - 50, H - 84, 7);
      const cy = H / 2, lozenge = (x, a, b, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - a, cy); c.quadraticCurveTo(x - a * 0.45, cy - b * 0.55, x, cy - b); c.quadraticCurveTo(x + a * 0.45, cy - b * 0.55, x + a, cy); c.quadraticCurveTo(x + a * 0.45, cy + b * 0.55, x, cy + b); c.quadraticCurveTo(x - a * 0.45, cy + b * 0.55, x - a, cy); c.fill(); };
      for (let i = 0; i < 26; i++) for (let j = 0; j < 6; j++) { const x = 165 + i * 42 + (j % 2) * 21, y = 116 + j * 58; c.fillStyle = "rgba(240,208,150,.35)"; c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill(); }
      for (const x of [W / 2 - 330, W / 2 + 330]) { lozenge(x, 172, 142, C.gold); lozenge(x, 163, 133, C.teal); lozenge(x, 112, 90, C.cream); star(x, cy, 74, 12, C.red, C.gold); c.fillStyle = C.teal; c.beginPath(); c.arc(x, cy, 17, 0, 7); c.fill(); }
      lozenge(W / 2, 214, 168, C.gold); lozenge(W / 2, 204, 158, C.cream); lozenge(W / 2, 168, 128, C.deep); lozenge(W / 2, 126, 94, C.teal); star(W / 2, cy, 88, 16, C.cream, C.gold); star(W / 2, cy, 50, 8, C.red, C.deep); c.fillStyle = C.gold; c.beginPath(); c.arc(W / 2, cy, 12, 0, 7); c.fill();
      for (let i = 0; i < 9000; i++) { c.fillStyle = R() < 0.5 ? "rgba(255,240,210,.07)" : "rgba(30,10,4,.08)"; c.fillRect(f + R() * (W - 2 * f), R() * H, 1.5, 5); }
    });
    const m = add(new T.PlaneGeometry(6.2, 2.36), mat(0xffffff, { map: rug, alphaTest: 0.5, roughness: 1 }), k.rug[0], 0.014, k.rug[1], still, false); m.rotation.x = -Math.PI / 2;
  }

  /* ---------- cabinet and books ---------- */
  const lampShade = mat(0xf6d9a0, { emissive: 0xffa53d, emissiveIntensity: 0, side: T.DoubleSide });
  const top = new T.Group(); top.position.set(2.72, 0, BACK + 0.42); still.add(top);
  {
    const g = top;
    soft(2.76, 0.09, 0.76, 0.035, oakH, 0, 1.145, 0, g); soft(2.68, 0.05, 0.71, 0.02, nutH, 0, 1.085, 0, g); soft(2.62, 0.08, 0.66, 0.02, nutH, 0, 0.18, 0, g); soft(2.62, 0.95, 0.05, 0.01, dark, 0, 0.65, -0.3, g);
    for (const x of [-1.28, 0, 1.28]) soft(0.075, 0.95, 0.66, 0.02, nutV, x, 0.64, 0, g);
    for (const x of [-1.18, 1.18]) for (const z of [-0.24, 0.24]) turned([[0, 0.15], [0.06, 0.145], [0.055, 0.1], [0.03, 0.05], [0.042, 0.015], [0, 0]], brass, x, 0, z, g, true, 14);
    const gold = mat(0xe8bd62, { roughness: 0.35, metalness: 0.3 }), tones = [0x8e2f25, 0x1f5a58, 0xd9c08a, 0x31485f, 0x5f7a45, 0xb4532f, 0x4b2f45, 0x2f7f7b, 0xc98f2e].map(c => mat(c, { roughness: 0.6 }));
    // One upright book: cloth cover with a rounded spine, page block, gilt bands and title.
    const book = (w, h, m, x, style, lean = 0) => {
      const b = new T.Group(); b.position.set(x, 0.225, 0.03); b.rotation.z = lean; g.add(b); const d = 0.42;
      soft(w, h, d, 0.014, m, 0, h / 2, 0, b); soft(w * 0.72, 0.02, d - 0.05, 0.004, paper, 0, h + 0.002, -0.01, b, false);
      const spine = add(new T.CylinderGeometry(w / 2, w / 2, h - 0.006, 14, 1, false, -Math.PI / 2, Math.PI), m, 0, h / 2, d / 2 - 0.004, b); spine.scale.z = 0.42;
      const band = (y, t) => { const r = add(new T.CylinderGeometry(w / 2 + 0.003, w / 2 + 0.003, t, 14, 1, true, -Math.PI / 2, Math.PI), gold, 0, y, d / 2 - 0.003, b, false); r.scale.z = 0.45; };
      if (style !== 2) { band(h * 0.1, 0.01); band(h * 0.9, 0.01); } if (style === 1) { band(h * 0.14, 0.006); band(h * 0.86, 0.006); band(h * 0.62, 0.09); } else if (style === 0) { band(h * 0.72, 0.035); band(h * 0.3, 0.02); } else { band(h * 0.55, 0.14); band(h * 0.2, 0.012); }
    };
    let x = -1.225;
    [[0.13, 0.66, 0, 1], [0.1, 0.72, 3, 0], [0.15, 0.58, 2, 2], [0.11, 0.7, 1, 1], [0.12, 0.62, 5, 0], [0.09, 0.67, 4, 2], [0.14, 0.73, 6, 1], [0.1, 0.57, 8, 0]].forEach(([w, h, m, s]) => { book(w, h, tones[m], x + w / 2, s); x += w + 0.006; });
    book(0.1, 0.62, tones[7], x + 0.2, 1, 0.2);
    // three lying flat, spines out
    [[0.68, 0.11, 7, 0.04], [0.6, 0.09, 0, -0.05], [0.54, 0.1, 8, 0.08]].reduce((y, [w, h, m, turn]) => {
      const b = new T.Group(); b.position.set(0.6, y, 0.03); b.rotation.y = turn; g.add(b);
      soft(w, 0.016, 0.44, 0.006, tones[m], 0, 0.008, 0, b); soft(w, 0.016, 0.44, 0.006, tones[m], 0, h - 0.008, 0, b); soft(w - 0.03, h - 0.03, 0.4, 0.005, paper, 0, h / 2, -0.012, b);
      const s = add(new T.CylinderGeometry(h / 2, h / 2, w, 12, 1, false, -Math.PI / 2, Math.PI), tones[m], 0, h / 2, 0.215, b); s.rotation.z = Math.PI / 2; s.scale.z = 0.4; for (const q of [-0.36, 0.36]) { const r = add(new T.CylinderGeometry(h / 2 + 0.003, h / 2 + 0.003, 0.014, 12, 1, true, -Math.PI / 2, Math.PI), gold, w * q, h / 2, 0.216, b, false); r.rotation.z = Math.PI / 2; r.scale.z = 0.43; }
      return y + h + 0.002;
    }, 0.225);
  }

  /* ---------- plant: arching leaves in a glazed pot ---------- */
  const leafy = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.5 });
  const rgb = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
  function leaf(long, wide, arch, inner, outer) {                   // grows along +x from its stem, curving down
    const g = new T.PlaneGeometry(1, 1, 8, 6), p = g.attributes.position, c = [], a = rgb(inner), b = rgb(outer);
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) * 2, w = Math.sin(Math.min(1, u * 1.02) ** 0.72 * Math.PI) ** 0.8 * wide * 0.5, rib = Math.exp(-((v / 0.12) ** 2)), vein = 0.5 + 0.5 * Math.sin((u * 7 - Math.abs(v) * 1.6) * TAU);
      p.setXYZ(i, Math.sin(u * arch) / arch * long, (Math.cos(u * arch) - 1) / arch * long + Math.abs(v) * w * 0.32, v * w);
      const t = clamp(Math.abs(v) * 0.55 + vein * 0.18, 0, 1); for (let q = 0; q < 3; q++) c.push(mix(mix(a[q], b[q], t), b[q] * 1.5 + 0.05, rib * 0.6));
    }
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  }
  {
    const g = new T.Group(); g.position.set(PLANT.x - 2.72, 1.19, 0); top.add(g); const pot = mat(0xc8674a, glaze);
    turned([[0, 0], [0.14, 0.002], [0.165, 0.02], [0.2, 0.16], [0.225, 0.3], [0.235, 0.34], [0.215, 0.36], [0.2, 0.33]], pot, 0, 0.02, 0, g); turned([[0, 0], [0.22, 0.004], [0.235, 0.025], [0.2, 0.03]], pot, 0, 0, 0, g);
    const stripe = ring(0.208, 0.009, cream, 0, 0.2, 0, g, false); stripe.rotation.x = Math.PI / 2; add(new T.CylinderGeometry(0.2, 0.2, 0.02, 20), dark, 0, 0.34, 0, g, false);
    const R = some(41), stalk = mat(0x6d8a42);
    for (let i = 0; i < 30; i++) {
      const t = i / 30, a = i * 2.39996, tilt = mix(1.32, 0.12, t ** 0.8) + (R() - 0.5) * 0.2, l = mix(0.26, 0.5, t) * (0.9 + R() * 0.25), out = Math.cos(tilt) * l, up = Math.sin(tilt);
      const rise = mix(0.62, 0.1, t ** 0.9), end = V(Math.cos(a) * out * 0.62, 0.34 + rise * 0.8 + up * 0.06, Math.sin(a) * out * 0.5);
      tube([V(Math.cos(a) * 0.04, 0.34, Math.sin(a) * 0.04), V(end.x * 0.4, 0.34 + (end.y - 0.34) * 0.65, end.z * 0.4), end], 0.0085, stalk, g, true, 8);
      const m = add(leaf(0.3 + R() * 0.1, 0.17 + R() * 0.05, 1.1 + R() * 0.7, i % 4 ? 0x3f7034 : 0x55853c, i % 4 ? 0x5e9445 : 0x86ad55), leafy, end.x, end.y, end.z, g); m.rotation.order = "YZX"; m.rotation.set((R() - 0.5) * 0.5, -a, tilt * 0.72);
    }
  }

  /* ---------- covered wagon ---------- */
  {
    const w = new T.Group(); w.position.set(0.43, 1.19, 0.02); w.rotation.y = -0.22; w.scale.setScalar(0.84); top.add(w);
    soft(0.76, 0.03, 0.34, 0.01, oakH, 0, 0.2, 0, w);
    for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) soft(0.78, 0.052, 0.022, 0.008, i ? oakH : nutH, 0, 0.235 + i * 0.056, s * 0.17, w); soft(0.022, 0.11, 0.35, 0.008, nutH, s * 0.38, 0.262, 0, w); for (const x of [-0.25, 0, 0.25]) soft(0.022, 0.12, 0.014, 0.005, dark, x, 0.262, s * 0.186, w); }
    const g = new T.CylinderGeometry(1, 1, 0.86, 28, 36, true, 0, Math.PI), p = g.attributes.position;      // canvas, sagging between its hoops
    for (let i = 0; i < p.count; i++) { const x = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), r = 0.225 - 0.016 * Math.abs(Math.sin((x + 0.43) / 0.86 * Math.PI * 4)) + 0.018 * (Math.abs(x) / 0.43) ** 3; p.setXYZ(i, x, Math.sin(a) * r * 1.2, Math.cos(a) * r * 0.86); }
    g.computeVertexNormals(); add(g, mat(0xf4ead2, { side: T.DoubleSide }), 0, 0.3, 0, w);
    for (const x of [-0.43, 0.43]) tube(Array.from({ length: 9 }, (_, i) => V(x, 0.3 + Math.sin(i / 8 * Math.PI) * 0.292, Math.cos(i / 8 * Math.PI) * 0.209)), 0.01, cream, w);
    for (const x of [-0.24, 0.25]) {
      const r = x < 0 ? 0.135 : 0.115, axle = add(new T.CylinderGeometry(0.014, 0.014, 0.48, 8), dark, x, r + 0.012, 0, w); axle.rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) { ring(r, 0.015, nutH, x, r + 0.014, s * 0.225, w); ring(r + 0.01, 0.006, brass, x, r + 0.014, s * 0.225, w, false); for (let i = 0; i < 5; i++) { const b = add(new T.CylinderGeometry(0.0085, 0.0085, r * 2, 6), oakH, x, r + 0.014, s * 0.225, w); b.rotation.z = i * Math.PI / 5 + x; } const hub = add(new T.CylinderGeometry(0.03, 0.026, 0.05, 12), brass, x, r + 0.014, s * 0.23, w); hub.rotation.x = Math.PI / 2; }
    }
    const pole = add(new T.CylinderGeometry(0.012, 0.012, 0.3, 8), nutH, 0.5, 0.13, 0, w); pole.rotation.z = Math.PI / 2 - 0.35;
  }

  /* ---------- lamp ---------- */
  {
    const g = new T.Group(); g.position.set(lampAt.x - 2.72, 1.19, 0); top.add(g);
    turned([[0, 0], [0.15, 0.002], [0.155, 0.022], [0.12, 0.035], [0, 0.036]], brass, 0, 0, 0, g);
    turned([[0.07, 0.035], [0.1, 0.05], [0.175, 0.13], [0.19, 0.21], [0.15, 0.3], [0.075, 0.37], [0.05, 0.42], [0.06, 0.44], [0, 0.445]], mat(0x2c7a78, glaze), 0, 0, 0, g);
    const a = ring(0.186, 0.007, brass, 0, 0.18, 0, g, false); a.rotation.x = Math.PI / 2; add(new T.CylinderGeometry(0.014, 0.014, 0.18, 10), brass, 0, 0.51, 0, g);
    const s = new T.CylinderGeometry(0.2, 0.37, 0.44, 144, 1, true), p = s.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = 1 + 0.018 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 36); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
    s.computeVertexNormals(); add(s, lampShade, 0, 0.71, 0, g, false); for (const [r, y] of [[0.203, 0.93], [0.374, 0.49]]) { const t = ring(r, 0.011, mat(0xcf8a45), 0, y, 0, g, false); t.rotation.x = Math.PI / 2; }
    add(new T.SphereGeometry(0.025, 12, 8), brass, 0, 0.97, 0, g, false);
  }

  /* ---------- cat tree: the platforms are the treeLow and treeHigh perches in LAYOUT ---------- */
  {
    const { treeLow: low, treeHigh: high } = k.perches, g = new T.Group(); still.add(g);
    const plush = mat(0xefe0c2, { roughness: 1 }), cover = mat(0x3f8a83, { roughness: 1 });
    const coil = paint(64, 128, (c, w, h) => { c.fillStyle = "#d9b981"; c.fillRect(0, 0, w, h); for (let y = -16; y < h + 16; y += 16) { const f = c.createLinearGradient(0, y, 0, y + 16); f.addColorStop(0, "rgba(92,52,18,.75)"); f.addColorStop(0.35, "rgba(255,240,205,.35)"); f.addColorStop(0.7, "rgba(150,98,46,.1)"); f.addColorStop(1, "rgba(92,52,18,.75)"); c.fillStyle = f; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y - 4); c.lineTo(w, y + 12); c.lineTo(0, y + 16); c.fill(); for (let x = 2; x < w; x += 8) { c.strokeStyle = "rgba(112,68,28,.35)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y + 14); c.lineTo(x + 6, y + 1); c.stroke(); } } }, 1, 1), wrap = mat(0xffffff, { map: coil, roughness: 1 });
    // A post wrapped in rope, from one height to another.
    const post = (x, z, from, to, r = 0.095) => {
      const c = new T.CylinderGeometry(r, r, to - from, 24, 1, true), uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * (to - from) / 0.42);
      add(c, wrap, x, (from + to) / 2, z, g);
      for (const y of [from + 0.035, to - 0.035]) add(new T.CylinderGeometry(r + 0.018, r + 0.018, 0.07, 24), nutV, x, y, z, g);
    };
    // A platform: a board with a deep cushion whose top is exactly at y, and a low bolster along the back.
    const platform = (x, y, z, w, d) => {
      soft(w, 0.06, d, 0.028, nutH, x, y - 0.17, z, g); soft(w - 0.02, 0.15, d - 0.02, 0.07, cover, x, y - 0.075, z, g);
      const piping = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => [x + a * (w / 2 - 0.02), z + b * (d / 2 - 0.02)]);
      for (let i = 0; i < 4; i++) { const [a, b] = [piping[i], piping[i + 1]]; add(new T.CylinderGeometry(0.014, 0.014, Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.1, 6), cream, (a[0] + b[0]) / 2, y - 0.075, (a[1] + b[1]) / 2, g, false).rotation.set(i % 2 ? Math.PI / 2 : 0, 0, i % 2 ? 0 : Math.PI / 2); }
    };
    const top = [high.x - 0.02, high.z + 0.02], step = [low.x + 0.04, low.z + 0.02];
    soft(1.7, 0.09, 1.16, 0.04, nutH, 5.08, 0.05, -1.75, g); soft(1.62, 0.06, 1.08, 0.03, plush, 5.08, 0.105, -1.75, g);
    post(top[0] - 0.3, top[1] - 0.12, 0.12, high.y - 0.19, 0.11); post(top[0] + 0.02, top[1] - 0.3, 0.12, high.y - 0.19);
    post(step[0] + 0.24, step[1] + 0.02, 0.12, low.y - 0.19, 0.11); post(step[0] - 0.1, step[1] - 0.3, 0.12, low.y - 0.19);
    platform(step[0], low.y, step[1], 1.02, 0.96); platform(top[0], high.y, top[1], 1.08, 0.98);
  }

  /* ---------- pet bed and bowls ---------- */
  {
    const g = new T.Group(); g.position.set(BED[0], 0, BED[1]); still.add(g);
    // A plush ring, high at the back and low in front, round a buttoned cushion.
    const fleece = paint(256, 256, (c, w, h) => { const R = some(63); c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const x = R() * w, y = R() * h, q = 3 + R() * 5, a = R() * 6; c.strokeStyle = i % 3 ? `rgba(120,82,44,${0.05 + R() * 0.13})` : "rgba(255,252,240,.5)"; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, q, a, a + 3.4); c.stroke(); } }, 9, 2);
    const rim = new T.TorusGeometry(1, 0.2, 20, 96), p = rim.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), out = Math.hypot(x, y) - 1, back = 0.5 + 0.5 * Math.sin(a), size = mix(0.62, 1.12, back) * (1 - 0.05 * Math.exp(-((Math.sin(a * 4) / 0.12) ** 2))), r = 0.92 + out * size;
      p.setXYZ(i, Math.cos(a) * r, p.getZ(i) * size * 1.12 + 0.2 * size, -Math.sin(a) * (0.6 + out * size));
    }
    rim.computeVertexNormals(); add(rim, mat(0xe9d6b3, { map: fleece, roughness: 1 }), 0, 0, 0, g);
    const pad = new T.SphereGeometry(1, 48, 24), q = pad.attributes.position, dips = [[0, 0], [-0.42, 0.02], [0.42, 0.02], [-0.21, 0.25], [0.21, 0.25], [-0.21, -0.25], [0.21, -0.25]];
    for (let i = 0; i < q.count; i++) { const x = q.getX(i) * 0.86, z = q.getZ(i) * 0.55; q.setXYZ(i, x, 0.05 + q.getY(i) * 0.12 - (q.getY(i) > 0 ? dips.reduce((n, [a, b]) => n + 0.035 * Math.exp(-(((x - a) ** 2 + (z - b) ** 2) / 0.005)), 0) : 0), z); }
    pad.computeVertexNormals(); add(pad, mat(0xbf5540, { roughness: 1 }), 0, 0, 0, g, false);
    for (const [body, inside, x, water] of [[0x2f7f7b, 0x3f9794, WATER[0], true], [0xc2492f, 0xe9d3ad, FOOD[0], false]]) {
      const c = mat(body, glaze); turned([[0, 0.002], [0.27, 0.002], [0.295, 0.02], [0.275, 0.1], [0.25, 0.18], [0.235, 0.2], [0.215, 0.19], [0.19, 0.12], [0, 0.1]], c, x, 0, FOOD[1], still, true, 40);
      const s = ring(0.277, 0.009, cream, x, 0.1, FOOD[1], still, false); s.rotation.x = Math.PI / 2; add(new T.CylinderGeometry(water ? 0.195 : 0.212, water ? 0.18 : 0.2, 0.01, 32), mat(inside, { roughness: 0.6 }), x, water ? 0.118 : 0.15, FOOD[1], still, false);
    }
  }

  /* ---------- seasonal things ---------- */
  const seasonal = { lights: new T.Group(), flowers: new T.Group(), leaves: new T.Group(), halloween: new T.Group() };
  const bulbs = [0xcf5d42, 0xf3c862, 0x4c9b95].map(c => mat(c, { emissive: c, roughness: 0.3 }));
  {
    const pts = []; for (let i = 0; i <= 80; i++) pts.push(V(mix(-HALF, HALF, i / 80), 4.5 - 0.22 * Math.abs(Math.sin(i / 80 * Math.PI * 4)), BACK + 0.1));
    tube(pts, 0.011, ink, seasonal.lights, false, 120);
    for (let i = 2, n = 0; i < 80; i += 4, n++) { const { x, y, z } = pts[i]; add(new T.CylinderGeometry(0.022, 0.028, 0.05, 10), dark, x, y - 0.03, z, seasonal.lights, false); turned([[0, -0.15], [0.02, -0.135], [0.05, -0.07], [0.035, -0.01], [0, 0]], bulbs[n % 3], x, y - 0.045, z, seasonal.lights, false, 12); }
    const petals = [0xf6cf6a, 0xf3b9a8, 0xc6aee6].map(c => mat(c, { roughness: 0.7 })), heart = mat(0xe39a2c);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + 0.5, f = new T.Group(); f.position.set(PLANT.x + Math.cos(a) * 0.3, PLANT.y + 0.68 + (i % 4) * 0.13, PLANT.z + 0.16 + Math.abs(Math.sin(a)) * 0.22); f.rotation.set(-0.25, Math.cos(a) * 0.6, i); seasonal.flowers.add(f);
      for (let n = 0; n < 6; n++) { const q = add(new T.SphereGeometry(0.042, 10, 7), petals[i % 3], Math.cos(n * TAU / 6) * 0.05, Math.sin(n * TAU / 6) * 0.05, 0, f); q.scale.set(1.15, 0.72, 0.3); q.rotation.z = n * TAU / 6; } add(new T.SphereGeometry(0.024, 10, 8), heart, 0, 0, 0.014, f);
    }
    [[-3.6, -0.6], [-2.9, 0.2], [-1.5, 1.55], [-3.3, 1.35], [0.9, 1.75], [3.7, -0.9], [-0.6, -1.7]].forEach(([x, z], i) => { const c = [[0xb23c22, 0xd8622f], [0xd08a24, 0xefbf4a], [0xb8611f, 0xe08a35]][i % 3], l = add(leaf(0.32, 0.2, 0.9, ...c), leafy, x, 0.09, z, seasonal.leaves); l.rotation.set(0.1, i * 1.3, 0.12); });
    const px = 0.72, pz = -1.85, skin = mat(0xe07c28, { roughness: 0.55 }), g = new T.SphereGeometry(0.31, 64, 24), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = 1 - 0.1 * Math.abs(Math.cos(a * 5)) ** 3, dip = Math.exp(-((Math.hypot(x, z) / 0.1) ** 2)); p.setXYZ(i, x * r, y * 0.78 - Math.sign(y) * dip * 0.05, z * r); }
    g.computeVertexNormals(); add(g, skin, px, 0.23, pz, seasonal.halloween); tube([V(px, 0.42, pz), V(px + 0.01, 0.5, pz), V(px + 0.06, 0.57, pz)], 0.028, mat(0x6d7f3a), seasonal.halloween);
  }
  return { lampShade, picture, ceiling, seasonal, bulbs, leaf, leafy, finds: finds() };

  /* ---------- the scrapbook finds: each function builds one, standing on y = 0 and about 0.25 tall ---------- */
  function finds() {
    const steel = mat(0xc3c9cf, { roughness: 0.25, metalness: 0.5 }), group = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { const n = new T.Group(); n.position.set(x, y, z); n.rotation.set(rx, ry, rz); g.add(n); return n; }, line = (g, pts, r, m, n = 48) => tube(pts.map(q => V(...q)), r, m, g, true, n);
    return {
      "a single sock": g => {
        const pts = [[-0.035, 0.29], [-0.035, 0.2], [-0.03, 0.12], [0.005, 0.07], [0.07, 0.058], [0.13, 0.058]].map(q => V(...q)), curve = new T.CatmullRomCurve3(pts), stripes = [teal, cream, teal, cream, teal, teal, teal, teal, coral];
        stripes.forEach((m, i) => { const a = curve.getPointAt(i / 9), b = curve.getPointAt((i + 0.5) / 9), c = curve.getPointAt((i + 1) / 9); tube([a, b, c], i === 5 ? 0.062 : 0.056, m, g, true, 6); });
        add(new T.SphereGeometry(0.056, 16, 12), coral, 0.13, 0.058, 0, g); add(new T.CylinderGeometry(0.064, 0.062, 0.055, 22), cream, -0.035, 0.285, 0, g);
      },
      "a bottle cap": g => { const c = group(g, 0, 0.115, 0, 1.25), rim = new T.CylinderGeometry(0.092, 0.113, 0.05, 84), p = rim.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const f = 1 + 0.045 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 21); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } rim.computeVertexNormals(); add(rim, mat(0xc2492f, { roughness: 0.28, metalness: 0.2 }), 0, 0, 0, c); add(new T.CylinderGeometry(0.07, 0.07, 0.004, 32), cream, 0, 0.027, 0, c); for (let i = 0; i < 5; i++) { const s = add(new T.SphereGeometry(0.03, 10, 6), mat(0xe3a82b), Math.sin(i * TAU / 5) * 0.026, 0.03, Math.cos(i * TAU / 5) * 0.026, c, false); s.scale.set(0.45, 0.1, 1); s.rotation.y = i * TAU / 5; } },
      "a very small leaf": g => { const l = add(leaf(0.29, 0.17, 0.5, 0x4d7f36, 0x7fae4e), leafy, 0.03, 0.02, 0.02, g); l.rotation.order = "YZX"; l.rotation.set(1.15, 0.2, 1.85); line(g, [[0.055, 0, 0.03], [0.045, 0.01, 0.025], [0.03, 0.03, 0.02]], 0.006, mat(0x6d8a42), 6); },
      "a paper clip": g => { const p = line(g, [[0.05, 0.08], [0.05, 0.22], [0.035, 0.258], [0, 0.272], [-0.035, 0.258], [-0.05, 0.22], [-0.05, 0.06], [-0.035, 0.022], [-0.008, 0.012], [0.02, 0.022], [0.032, 0.06], [0.03, 0.19], [0.018, 0.215], [-0.004, 0.224], [-0.024, 0.212], [-0.032, 0.185], [-0.032, 0.09]], 0.0095, steel, 110); p.rotation.set(-0.2, 0.3, -0.25); },
      "a rubber band": g => { const pts = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU; return [Math.cos(a) * 0.085, 0.125 + Math.sin(a) * 0.112, Math.sin(a * 2) * 0.03]; }); const r = line(g, pts, 0.014, mat(0xd9825a, { roughness: 0.45 }), 90); r.rotation.y = 0.45; },
      "a button": g => { const b = group(g, 0, 0.12, 0, Math.PI / 2 - 0.2), m = mat(0x2f7f7b, glaze); turned([[0, 0.004], [0.06, 0.004], [0.075, 0.018], [0.095, 0.024], [0.112, 0.01], [0.112, -0.01], [0, -0.012]], m, 0, 0, 0, b, true, 44); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new T.CylinderGeometry(0.0125, 0.0125, 0.012, 12), ink, x * 0.024, 0.004, z * 0.024, b, false); for (const s of [-1, 1]) { const t = add(new T.CylinderGeometry(0.006, 0.006, 0.066, 6), cream, 0, 0.013, 0, b, false); t.rotation.set(Math.PI / 2, 0, s * 0.785); } },
      "a jingle bell": g => { const gold = mat(0xe6b33c, { roughness: 0.2, metalness: 0.45 }); add(new T.SphereGeometry(0.1, 28, 20), gold, 0, 0.1, 0, g); const eq = ring(0.1, 0.007, gold, 0, 0.1, 0, g); eq.rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const c = add(new T.SphereGeometry(0.02, 12, 8), ink, s * 0.046, 0.055, 0.086, g, false); c.scale.set(0.8, 0.8, 0.4); } soft(0.09, 0.011, 0.012, 0.004, ink, 0, 0.055, 0.088, g, false).rotation.x = 0.5; ring(0.026, 0.008, gold, 0, 0.218, 0, g); for (const s of [-1, 1]) { const l = ring(0.04, 0.014, coral, s * 0.045, 0.2, 0.03, g); l.scale.y = 0.62; l.rotation.z = s * 0.35; } add(new T.SphereGeometry(0.018, 10, 8), coral, 0, 0.196, 0.036, g); },
      "a bit of yarn": g => { const wool = [mat(0xc96f86, { roughness: 1 }), mat(0xd98499, { roughness: 1 })]; add(new T.SphereGeometry(0.103, 24, 16), wool[0], 0, 0.112, 0, g); for (let i = 0; i < 18; i++) { const r = ring(0.103 * Math.cos((i % 3 - 1) * 0.35), 0.009, wool[i % 2], 0, 0.112, 0, g); r.rotation.set((i / 3 | 0) * 1.05, (i / 3 | 0) * 1.9, 0); r.translateZ((i % 3 - 1) * 0.035); } line(g, [[0.07, 0.03, 0.07], [0.12, 0.011, 0.09], [0.17, 0.011, 0.04], [0.2, 0.011, 0.09], [0.16, 0.011, 0.12]], 0.009, wool[1]); },
      "a feather from the windowsill": g => {
        const f = group(g, -0.07, 0, 0, -0.12, 0.2, -0.5), n = 22, geo = new T.PlaneGeometry(1, 1, 8, n), p = geo.attributes.position, c = [], blue = rgb(0x5f7f9c), pale = rgb(0xe4ebee), tip = rgb(0x2f4152);
        for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5, u = p.getX(i) * 2, w = Math.sin(Math.min(1, v * 1.02) ** 0.8 * Math.PI) ** 0.6 * 0.055 * (u < 0 ? 0.75 : 1.1); p.setXYZ(i, u * w + Math.sin(v * 2) * 0.02, 0.06 + v * 0.29 - Math.abs(u) * 0.03, Math.abs(u) * 0.012); const barb = 0.5 + 0.5 * Math.sin((v * 13 - Math.abs(u) * 2) * TAU); for (let q = 0; q < 3; q++) c.push(mix(mix(pale[q], blue[q], clamp(v * 1.3 - 0.1, 0, 1)), tip[q], clamp((v - 0.72) * 3, 0, 0.85)) * (0.88 + barb * 0.16)); }
        geo.setAttribute("color", new T.Float32BufferAttribute(c, 3)); geo.computeVertexNormals(); add(geo, leafy, 0, 0, 0, f); line(f, [[0, 0, 0.003], [0.008, 0.12, 0.006], [0.018, 0.24, 0.005], [0.019, 0.33, 0.003]], 0.0055, cream, 16);
      },
      "a four-leaf clover": g => {
        const s = new T.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.05, 0.03, 0.085, 0.07, 0.062, 0.105); s.bezierCurveTo(0.045, 0.13, 0.01, 0.125, 0, 0.098); s.bezierCurveTo(-0.01, 0.125, -0.045, 0.13, -0.062, 0.105); s.bezierCurveTo(-0.085, 0.07, -0.05, 0.03, 0, 0);
        const lobe = new T.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10 }), green = mat(0x4f8a3d, { roughness: 0.6 }), pale = mat(0x93bd6b);
        line(g, [[0.04, 0, 0], [0.02, 0.08, 0], [0, 0.17, 0]], 0.009, pale, 12); for (let i = 0; i < 4; i++) { const h = group(g, 0, 0.175, 0.012, 0, 0, i * Math.PI / 2 + 0.6); add(lobe.clone(), green, 0, 0.006, 0, h).rotation.x = 0.22; const v = soft(0.006, 0.06, 0.006, 0.002, pale, 0, 0.05, 0.022, h, false); v.rotation.x = 0.22; }
      },
      "a tiny acorn": g => { const a = group(g, 0, 0.115, 0, 0.1, 0, -0.35), cap = mat(0x6b4526); turned([[0, -0.115], [0.012, -0.1], [0.05, -0.07], [0.074, -0.01], [0.07, 0.04], [0, 0.045]], mat(0xb9803f, { roughness: 0.3 }), 0, 0, 0, a, true, 28); turned([[0.086, 0.02], [0.09, 0.035], [0.07, 0.075], [0.03, 0.095], [0, 0.098]], cap, 0, 0, 0, a, true, 28); for (let r = 0; r < 3; r++) for (let i = 0; i < 16 - r * 4; i++) { const q = i / (16 - r * 4) * TAU + r * 0.3, w = [0.087, 0.075, 0.05][r]; add(new T.SphereGeometry(0.017, 7, 5), cap, Math.cos(q) * w, 0.038 + r * 0.022, Math.sin(q) * w, a, false).scale.y = 0.7; } line(a, [[0, 0.09, 0], [0.004, 0.12, 0], [0.018, 0.145, 0]], 0.009, cap, 8); },
      "a smooth pebble": g => { const s = new T.SphereGeometry(0.12, 32, 20), p = s.attributes.position, c = [], a = rgb(0x7f8b92), b = rgb(0xdfe3e2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = Math.exp(-(((x * 0.8 + y * 0.9 - 0.02 + Math.sin(z * 30) * 0.006) / 0.012) ** 2)); for (let q = 0; q < 3; q++) c.push(mix(a[q], b[q], v)); p.setXYZ(i, x * 1.15, y * 0.62 + 0.074, z * 0.85); } s.setAttribute("color", new T.Float32BufferAttribute(c, 3)); s.computeVertexNormals(); add(s, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }), 0, 0, 0, g).rotation.y = 0.4; }
    };
  }
}
