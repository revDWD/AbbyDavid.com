/* The pets' living room: what the pets do, and what visitors can do with them. Plain JavaScript, no backend.
   Visitors' data lives only in their own browser (localStorage).

   To change a pet's photo: replace /assets/pets/photos/<name>.jpg (square, no location data) or set `photo` below; it is the picture on that pet's button.
   To change a pet's pixel art, edit/replace /assets/pets/<name>.svg (8 frames of 32x24, two rows: right, left). */
(function () {
  "use strict";
  // The ?v= number on this file in index.html, passed on so the 3D files are never an old copy.
  var VERSION = document.currentScript ? new URL(document.currentScript.src).search : "";

  var PETS = [
    { id: "jack",     name: "Jack",     kind: "Chihuahua", species: "dog", photo: "/assets/pets/photos/jack.jpg", fur: ["#29272b", "#e9e4dc", "#3a3330"] },
    { id: "albert",   name: "Albert",   kind: "Cat",       species: "cat", photo: "/assets/pets/photos/albert.jpg", fur: ["#ce8a50", "#b06a34", "#f6f0e6"] },
    { id: "elda",     name: "Elda",     kind: "Cat",       species: "cat", photo: "/assets/pets/photos/elda.jpg", fur: ["#7f7260", "#4a3f35", "#cabca6"] },
    { id: "svetlana", name: "Svetlana", kind: "Cat",       species: "cat", photo: "/assets/pets/photos/svetlana.jpg", fur: ["#7d6241", "#966c3c", "#d6c3a0"] }
  ];
  var SISTERS = ["elda", "svetlana"];
  // How each one is, as David described them (Dec 2026). The behaviour below reads only this table.
  // pace: walking speed. roam, sleep, lounge: how often. gap: time between doings. join: keenness to join a game (0 never).
  var TRAITS = {
    jack: { pace: 1, roam: 1, gap: 1, sleep: 1, lounge: 1, join: 1, greets: true, seeks: true, rolls: true,      // a lovable chihuahua
      called: "{n} trots right over.",
      lines: { brush: ["{n} enjoys every stroke of the brush."], pet: ["{n} wags and wags.", "{n} leans into your hand.", "{n} is very glad of you."], play: ["{n} brings it right to you.", "{n} pounces on it, tail going."] } },
    albert: { pace: 1, roam: 0.8, gap: 1, sleep: 1, lounge: 1, join: 0.6, shy: true,                              // very shy
      called: "{n} peeks over at you.",
      lines: { brush: ["{n} warms to the brush."], pet: ["{n} relaxes, little by little.", "{n} leans in, softly."], play: ["{n} gives it a careful tap.", "{n} has a go."] } },
    elda: { pace: 1.25, roam: 2.5, gap: 0.55, sleep: 0.5, lounge: 0.5, join: 2.4, climbs: true, dashes: true, leaps: true,   // very active
      called: "{n} is on the way, quick as anything.",
      lines: { brush: ["{n} holds still for the brush, for a moment."], pet: ["{n} leans in, only for a moment still.", "{n} starts purring."], play: ["{n} springs on it.", "{n} is all paws."] } },
    svetlana: { pace: 0.6, roam: 0.15, gap: 1.6, sleep: 2.5, lounge: 2.5, join: 0, lazy: true,                    // takes it easy
      called: "{n} ambles over, in no hurry.",
      lines: { brush: ["{n} loves lying right through it."], pet: ["{n} purrs, deeply comfortable.", "{n} settles in closer."], feed: ["Crunch. Unhurried.", "{n} enjoys every bite."], treat: ["{n} takes it, very politely."],
        drink: ["Lap, lap, lap.", "{n} has a long, slow drink."], play: ["{n} gives it one easy pat.", "{n} taps it, nice and cosy."] } }
  };

  var KEY = "abbydavid-pets-v1";
  var WKEY = "abbydavid-weather-v1";
  var MAX_HEARTS = 5, MAX_VISITS = 999;
  var RENAMED = { shetland: "svetlana" };   // saved under an old id? carry it over

  // Things the pets can turn up. Found by chance; nothing is ever required.
  var FINDS = ["a single sock", "a bottle cap", "a very small leaf", "a paper clip", "a rubber band", "a button", "a jingle bell", "a bit of yarn"];
  var WINDOW_FIND = "a feather from the windowsill";
  var EVENT_FINDS = ["a four-leaf clover", "a tiny acorn", "a smooth pebble"];
  var SCRAPBOOK = FINDS.concat([WINDOW_FIND], EVENT_FINDS);

  var LINES = {
    dog: { brush: ["{n} likes the brush."], pet: ["{n} wags and wags.", "{n} leans into your hand."], treat: ["{n} takes it gently.", "Gently, and then crunch."], feed: ["Crunch.", "{n} finished that in no time."], drink: ["Lap, lap, lap.", "{n} had a good long drink."], play: ["{n} catches up with the ball.", "{n} pounces on it."] },
    cat: { brush: ["{n} likes the brush."], pet: ["{n} leans in.", "{n} starts purring."], treat: ["{n} takes it gently.", "{n} takes it, crunch, crunch."], feed: ["Crunch.", "{n} finished that in no time."], drink: ["Lap, lap, lap.", "{n} had a good long drink."], play: ["{n} creeps up on the ball.", "{n} lines up a pounce."] }
  };
  // Said the moment a button is pressed, while the pet is still on its way over.
  var ON_THE_WAY = { pet: "{n} is on the way." };
  var EVENTS = [
    { text: "A leaf blew in through the window.", find: "a very small leaf" },
    { text: "Something tiny rolled out from under the bed.", find: "a smooth pebble" },
    { text: "A sunbeam landed right on the floor.", find: "" }
  ];

  /* ---- LAYOUT: where everything is, for both rooms ----
     fx = across the room (0-1), ft = depth on the floor (0 back wall, 1 front). SIZE turns those into 3D units:
     x = (fx - 0.5) * wide, z = back + ft * deep. A pet is about 1.4 units long. */
  var SIZE = { wide: 10.6, back: -1.75, deep: 4.25 };
  // Places round the edge where pets settle, one pet to each, and "front", where the chosen pet comes to.
  var SPOTS = {
    window: { fx: 0.226, ft: 0.12, pose: "sit", dir: 1 },
    plant:  { fx: 0.63,  ft: 0.14, pose: "sit", dir: 1 },
    side:   { fx: 0.8,   ft: 0.2,  pose: "lie", dir: -1 },
    bed:    { fx: 0.9,   ft: 0.6,  pose: "lie", dir: -1 },
    front:  { fx: 0.5,   ft: 0.72, pose: "sit" }
  };
  // Places cats can jump up to in the 3D room: where on the floor they jump from (fx, ft), and in 3D units
  // where they land (x, y, z) and which way they face there.
  var PERCHES = {
    sill:     { fx: 0.24, ft: 0.16, x: -2.85, y: 1.395, z: -2.16, face: -0.3,  text: "{n} hopped up on the windowsill." },
    cabinet:  { fx: 0.73, ft: 0.16, x: 2.43,  y: 1.19,  z: -2.04, face: -1.45, text: "{n} hopped up on the cabinet." },
    treeLow:  { fx: 0.93, ft: 0.2,  x: 5.35,  y: 0.95,  z: -1.55, face: -2.2,  text: "{n} climbed onto the cat tree." },
    treeHigh: { fx: 0.93, ft: 0.2,  x: 4.75,  y: 2.25,  z: -1.85, face: -1.2,  text: "{n} climbed to the top of the cat tree." }
  };
  var HOMES = ["front", "side", "treeHigh", "bed"];      // where each pet starts, in the order of PETS
  // Things to pick up or fill, and where pets stand to eat and drink.
  var PLACES = {
    bin: { fx: 0.03, ft: 0.1 }, jug: { fx: 0.095, ft: 0.07 }, water: { fx: 0.03, ft: 0.45 }, food: { fx: 0.105, ft: 0.45 },
    basket: { fx: 0.42, ft: 0.04 }
  };
  var SEATS = { food: [{ fx: 0.195, ft: 0.44 }, { fx: 0.15, ft: 0.66 }], water: [{ fx: 0.05, ft: 0.68 }] };

  var HEART = '<svg viewBox="0 0 7 6" shape-rendering="crispEdges" class="HC"><path d="M1 0h2v1h-2zM4 0h2v1h-2zM0 1h7v2h-7zM1 3h5v1h-5zM2 4h3v1h-3zM3 5h1v1h-1z"/></svg>';

  var $ = function (id) { return document.getElementById(id); };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (list) { return list[Math.floor(Math.random() * list.length)]; };
  var clamp = function (n, lo, hi) { n = Math.floor(Number(n)); return isNaN(n) ? lo : Math.max(lo, Math.min(hi, n)); };

  /* ---------- saved data ---------- */
  var state = load();

  // Reads saved data defensively: anything missing, malformed or out of range falls back to defaults.
  function load() {
    var out = { pets: {}, gold: {}, found: [], last: 0, sel: "", visits: 0 };
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (!s || typeof s !== "object" || Array.isArray(s)) return out;
      var saved = (s.pets && typeof s.pets === "object" && !Array.isArray(s.pets)) ? s.pets : {};
      Object.keys(saved).forEach(function (k) {
        var id = RENAMED[k] || k;
        if (PETS.some(function (p) { return p.id === id; })) out.pets[id] = Math.max(out.pets[id] || 0, clamp(saved[k], 0, MAX_HEARTS));
      });
      var gold = s.gold && typeof s.gold === "object" && !Array.isArray(s.gold) ? s.gold : {};
      PETS.forEach(function (p) { if (gold[p.id] === "gold" || gold[p.id] === "natural") out.gold[p.id] = gold[p.id]; });
      if (Array.isArray(s.found)) s.found.forEach(function (f) { if (SCRAPBOOK.indexOf(f) >= 0 && out.found.indexOf(f) < 0) out.found.push(f); });
      out.last = clamp(s.last, 0, 8.64e15);
      out.visits = clamp(s.visits, 0, MAX_VISITS);
      out.sel = typeof s.sel === "string" ? (RENAMED[s.sel] || s.sel) : "";
    } catch (e) {}
    return out;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  /* ---------- elements and layout ---------- */
  var room = $("room"), stage = $("stage"), app = $("app");
  if (!room || !stage || !app) return;
  var W = 0, H = 0, U = 4, floorTop = 0, floorH = 0;
  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var reduce = mq.matches;
  var paused = false;
  var view = null;                          // the 3D room, once it has loaded (see room3d.js)
  var pets = [], sel = null;
  // What the 3D camera should show: mode "room" (all of it), "pet" (close on focus.pet), "play" (the open rug) or "food" (the bowls).
  var focus = { mode: "room", pet: null };
  var touchedAt = 0, CALM = 14000;          // when the visitor last did something, and how long until the camera steps back
  function lookAt(mode, p) {
    focus.mode = mode; focus.pet = mode === "room" ? null : p || sel; touchedAt = Date.now();
    var out = $("whole"), had = document.activeElement === out;
    room.dataset.focus = mode; out.hidden = mode === "room"; showHint();
    if (had && out.hidden) { var chip = document.querySelector('#chips [aria-pressed="true"]'); if (chip) chip.focus({ preventScroll: true }); }
  }
  // Steps back by itself once nothing has happened for a while.
  function calmDown() {
    var now = Date.now();
    if (paused || focus.mode === "room") return;
    if (tool || grab || stroke || ballUser || (focus.pet && focus.pet.busy) || pets.some(function (p) { return p.busy && p.meal; })) touchedAt = Math.max(touchedAt, now - CALM + 6000);
    else if (now - touchedAt > CALM) lookAt("room");
  }

  function measure() {
    W = stage.clientWidth; H = stage.clientHeight;
    U = Math.max(2, Math.round(W / 160));
    floorTop = H * 0.52; floorH = H * 0.48;
    stage.style.setProperty("--u", U);
  }
  // The flat room is a little wider than fx 0 to 1, so that what stands at the sides fits in: these go from fx to pixels and back.
  function across(fx) { return (fx + 0.06) / 1.12 * W; }
  function backAcross(x) { return x / W * 1.12 - 0.06; }
  // Heights in PERCHES are for the 3D room; the flat one is lower, so 11 (also in .cattree) keeps the top cat's ears in the picture.
  function footY(p) { var up = PERCHES[p.perch]; return up ? floorTop + (up.z - SIZE.back) / SIZE.deep * floorH - up.y * 11 * U : floorTop + p.ft * floorH; }
  function place(p) {
    var up = PERCHES[p.perch], x = Math.max(-6 * U, Math.min(W - 26 * U, across(up ? up.x / SIZE.wide + 0.5 : p.fx) - 16 * U));
    var y = footY(p) - 22 * U;
    p.el.style.transform = "translate3d(" + Math.round(x) + "px," + Math.round(y) + "px,0)";
  }
  function setZ(p) { p.el.style.zIndex = 10 + Math.round(footY(p)); }
  function jump(p) { p.el.style.transitionDuration = "0s"; place(p); setZ(p); }

  /* ---------- pets ---------- */
  // Poses only the 3D pets have, and the nearest pixel one for the flat room.
  var FLAT = { arch: "happy", reach: "happy", pounce: "happy", stalk: "lie", roll: "lie", groom: "sit", yawn: "sit", scratch: "sit", shake: "stand", beg: "sit", knead: "sit" };
  function trait(p) { return TRAITS[p.def.id]; }
  // A shy pet keeps a little distance until the visit has warmed them up. Kept in memory only, never shown.
  function wary(p) { return !!trait(p).shy && p.warm < 1; }
  function warmer(p, by) { if (by) p.warm = Math.min(1, p.warm + by); }
  function setPose(p, pose) {
    p.pose = pose;
    p.px.dataset.pose = FLAT[pose] || pose; p.px.dataset.act = pose;
    p.asleep = false; p.el.classList.remove("asleep");
  }
  function setDir(p, d) { p.dir = d; p.px.style.setProperty("--r", d > 0 ? 0 : 1); }
  function sleep(p) { setPose(p, "lie"); p.asleep = true; p.el.classList.add("asleep"); }

  function buildPets() {
    PETS.forEach(function (def, i) {
      var el = document.createElement("div");
      el.className = "pet"; el.dataset.id = def.id;
      el.innerHTML = '<span class="shadow"></span><span class="px ' + def.id + '" data-pose="stand"></span><span class="zzz">z</span><span class="perk">!</span>';
      stage.insertBefore(el, $("ball"));
      var h = SPOTS[HOMES[i]] || PERCHES[HOMES[i]];
      var p = { def: def, el: el, px: el.querySelector(".px"), fx: h.fx, ft: h.ft, dir: 1, pose: "stand", asleep: false, place: HOMES[i], perch: PERCHES[HOMES[i]] ? HOMES[i] : "",
                moving: false, busy: false, warm: 0, hesitate: 0, nextAt: Date.now() + rand(3000, 12000), timer: 0, token: 0, taps: [] };
      p.px.style.setProperty("--d", (-rand(0, 5)).toFixed(1) + "s");
      setPose(p, h.pose || "sit"); setDir(p, h.dir || 1);
      if (periodNow() === "night" && HOMES[i] !== "front" && !reduce && Math.random() < 0.5) sleep(p);
      pets.push(p);
    });
  }
  function byId(id) { for (var i = 0; i < pets.length; i++) if (pets[i].def.id === id) return pets[i]; return pets[0]; }

  // Where a pet is right now, mid-walk included.
  function posNow(p) {
    if (!p.moving || !p.walk) return { fx: p.fx, ft: p.ft };
    var k = Math.max(0, Math.min(1, (performance.now() - p.walk.at) / p.walk.ms));
    return { fx: p.walk.fx + (p.fx - p.walk.fx) * k, ft: p.walk.ft + (p.ft - p.walk.ft) * k };
  }
  function stop(p) {                        // halt right here
    clearTimeout(p.timer); p.hesitate = 0;
    if (p.moving && p.walk) { var at = posNow(p); p.fx = at.fx; p.ft = at.ft; jump(p); }
    p.moving = false;
  }

  function hopOver(p) { p.el.style.transitionDuration = reduce ? "0s" : "0.4s"; place(p); setZ(p); }       // up or down, in the flat room
  // how: { speed: times walking pace, ms: exact time to take, pose: what it looks like on the way, place: the name of the spot it is claiming }
  function walkTo(p, fx, ft, done, how) {
    how = how || {};
    clearTimeout(p.timer); p.place = how.place || "";
    if (p.perch) {                          // jump down first
      p.perch = ""; p.walk = null; p.moving = true; hopOver(p);
      p.timer = setTimeout(function () { p.moving = false; walkTo(p, fx, ft, done, how); }, reduce ? 0 : 750);
      return;
    }
    fx = Math.max(0.03, Math.min(0.97, fx));
    ft = Math.max(0.1, Math.min(0.95, ft));
    var from = posNow(p), dist = unitsApart(from, { fx: fx, ft: ft }), dx = fx - from.fx;
    if (p.moving) { p.fx = from.fx; p.ft = from.ft; jump(p); void p.el.offsetWidth; }
    if (Math.abs(dx) > 0.015) setDir(p, dx > 0 ? 1 : -1);
    p.fx = fx; p.ft = ft;
    if (reduce || dist < 0.08) {
      jump(p); p.moving = false;
      p.timer = setTimeout(function () { if (done) done(); }, 0);
      return;
    }
    var speed = (trait(p).lazy ? Math.min(how.speed || 1, 1) : how.speed || 1) * trait(p).pace;      // the easygoing one never runs
    var dur = how.ms ? how.ms / 1000 : Math.max(0.5 / speed, dist / (1.25 * speed));
    p.walk = { fx: from.fx, ft: from.ft, at: performance.now(), ms: dur * 1000 };
    p.moving = true; setPose(p, how.pose || "walk");
    p.el.style.transitionDuration = dur.toFixed(2) + "s";
    var now = p.el.getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
    p.el.style.zIndex = 10 + Math.round(Math.max(footY(p), now));
    place(p);
    p.timer = setTimeout(function () { p.moving = false; setZ(p); if (done) done(); }, dur * 1000 + 40);
  }

  // Walks there; a wary pet does it in two goes, stopping partway to look.
  function approach(p, fx, ft, done, how) {
    var from = posNow(p);
    if (!wary(p) || unitsApart(from, { fx: fx, ft: ft }) < 1.2) { walkTo(p, fx, ft, done, how); return; }
    p.hesitate = Date.now() + 8000;
    walkTo(p, from.fx + (fx - from.fx) * 0.55, from.ft + (ft - from.ft) * 0.55, function () {
      setPose(p, "stand"); setDir(p, fx > p.fx ? 1 : -1); say("{n} stops partway and looks.", p);
      p.timer = setTimeout(function () { p.hesitate = 0; walkTo(p, fx, ft, done, how); }, reduce ? 0 : 1500);
    }, how);
  }
  // A clear bit of floor in the open middle of the room.
  function freeSpot(p) {
    var best = null;
    for (var i = 0; i < 12; i++) {
      best = wary(p) ? { fx: Math.random() < 0.5 ? rand(0.2, 0.3) : rand(0.7, 0.8), ft: rand(0.35, 0.6) } : { fx: rand(0.36, 0.66), ft: rand(0.42, 0.8) };
      if (pets.every(function (o) { return o === p || o.perch || unitsApart(best, o) > 1.7; })) break;
    }
    return best;
  }
  function perchNames(p) { return p.def.species !== "cat" || trait(p).lazy ? [] : view ? Object.keys(PERCHES) : ["treeLow", "treeHigh"]; }
  function where(name) { return SPOTS[name] || PERCHES[name]; }
  // Two pets never share a spot: it counts as taken as soon as someone sets off for it.
  function taken(p, name) {
    return pets.some(function (o) { return o !== p && (o.place === name || (SPOTS[name] && !o.perch && unitsApart(o, SPOTS[name]) < 1.2)); });
  }
  // Would going there put p between the visitor and the pet they are with?
  function inTheWay(p, to) {
    if (p === sel || focus.mode !== "pet") return false;
    var from = posNow(p);
    for (var i = 0; i <= 8; i++) {
      var fx = from.fx + (to.fx - from.fx) * i / 8, ft = from.ft + (to.ft - from.ft) * i / 8;
      if (Math.abs(fx - sel.fx) < 0.14 && ft > sel.ft - 0.05) return true;
    }
    return false;
  }
  // Off to a free place at the edge of the room.
  function goEdge(p) {
    var free = ["window", "plant", "side", "bed"].concat(perchNames(p)).filter(function (n) { return n !== p.place && !taken(p, n); });
    var clear = free.filter(function (n) { return !inTheWay(p, where(n)); }), from = clear.length ? clear : free;
    if (trait(p).climbs) from = from.concat(from.filter(function (n) { return PERCHES[n]; }), from.filter(function (n) { return PERCHES[n]; }));
    var name = trait(p).lazy && from.indexOf("bed") >= 0 ? "bed" : pick(from);
    if (name) goPlace(p, name);
  }
  function goPlace(p, name, then) {
    var s = where(name), up = !!PERCHES[name];
    walkTo(p, s.fx, s.ft, function () {
      settle(p, up ? "sit" : s.pose, up ? 1 : s.dir);
      if (up) {
        p.perch = name; hopOver(p); p.nextAt = Date.now() + rand(20000, 45000);
        var pals = name.indexOf("tree") === 0 && SISTERS.indexOf(p.def.id) >= 0 && pets.some(function (o) { return o !== p && o.perch.indexOf("tree") === 0 && SISTERS.indexOf(o.def.id) >= 0; });
        note(pals ? "Elda and Svetlana are sharing the cat tree." : s.text.replace("{n}", p.def.name));
      }
      if (then) then();
    }, { place: name, speed: 0.85 });
  }
  // Leaves the middle to the chosen pet.
  function retire(p) {
    if (p === sel || p.busy || p.moving || p.place && p.place !== "front") return;
    if (p.asleep) act(p, "yawn", 2000, function () { goEdge(p); }); else goEdge(p);
  }
  // The chosen pet comes to the front of the rug.
  function comeForward(p, then) {
    var s = SPOTS.front, shy = wary(p);
    if (shy) s = { fx: s.fx + (p.fx > s.fx ? 0.11 : -0.11), ft: 0.58 };      // near, but not too near
    if (p.busy || p.asleep || (!p.perch && unitsApart(p, s) < 0.9)) return;
    makeRoom(p, s.fx, s.ft); p.nextAt = Date.now() + rand(9000, 15000);
    // Someone who can't move yet, such as a pet still being stroked, keeps the spot: sit beside them.
    var there = pets.filter(function (o) { return o !== p && o.busy && !o.perch && unitsApart(o, s) < 1.6; })[0];
    if (there) s = { fx: there.fx + (p.fx > there.fx ? 0.18 : -0.18), ft: s.ft };
    (then ? walkTo : approach)(p, s.fx, s.ft, function () {
      settle(p, "sit");
      if (then) then();
      else if (shy) say("{n} comes a little closer.", p);
      else if (trait(p).shy) { say("{n} comes straight over and leans in.", p); act(p, "arch", 1800, function () { settle(p, "sit"); }); }
    }, { place: there ? "" : "front", speed: 1.4 });
  }
  function settle(p, pose, dir) {
    if (dir) setDir(p, dir);
    setPose(p, pose || (periodNow() === "night" && Math.random() < 0.5 ? "lie" : Math.random() < 0.7 ? "sit" : "stand"));
  }
  // Idle pets near a spot step aside when someone is heading there.
  function makeRoom(p, fx, ft) {
    pets.forEach(function (o) { if (o !== p && !o.busy && !o.perch && unitsApart(o, { fx: fx, ft: ft }) < 1.3) goEdge(o); });
  }
  // One small thing a pet does on the spot, then it sits (or lies) again.
  function act(p, pose, ms, then) {
    clearTimeout(p.timer); setPose(p, pose);
    p.timer = setTimeout(then || function () { settle(p, Math.random() < 0.3 ? "lie" : "sit"); }, ms);
  }

  // Runs steps one after another, for as long as the pet is still on the same errand (see engage).
  function script(p, tk, steps) { var i = 0; (function next() { var s = steps[i++]; if (s && p.token === tk) s(next); })(); }
  function hold(p, pose, ms, line) {
    return function (next) { if (line) say(line, p); clearTimeout(p.timer); setPose(p, pose); p.timer = setTimeout(next, reduce ? Math.min(ms, 500) : ms); };
  }
  // For a moment after a pet turns golden nothing else takes over the line, so that it is heard.
  var goldUntil = 0;
  function tell(text) { if (Date.now() >= goldUntil) $("say").textContent = text; }
  function say(line, p) { tell(p ? line.replace(/\{n\}/g, p.def.name) : line); }
  // Done with something: a small contented habit, then back to resting.
  function unwind(p) {
    if (p.busy || p.moving) return;
    var cat = p.def.species === "cat", what = pick(cat ? ["groom", "groom", "yawn"] : ["shake", "shake", "yawn"]);
    if (p !== sel) { act(p, what, IDLE[what], function () { settle(p, "sit"); retire(p); }); return; }
    var there = function () { act(p, what, IDLE[what], function () { settle(p, "sit"); }); };
    if (!trait(p).lazy && unitsApart(p, SPOTS.front) > 1.9) comeForward(p, there); else there();
  }

  /* ---------- calm autonomous behavior ---------- */
  var noteTimer = 0, lastNote = "";
  function note(text) {
    var el = $("note");
    if (!text || text === lastNote) return;
    lastNote = text; el.textContent = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { el.textContent = ""; lastNote = ""; }, 9000);
  }

  var roamAt = 0;                           // no one else sets off before this
  function think(p) {
    var now = Date.now();
    if (p.busy || p.moving || now < p.nextAt) return;
    var t = trait(p);
    p.nextAt = now + (Math.random() < 0.3 ? rand(20000, 40000) : rand(7000, 18000)) * t.gap;
    if (p.asleep) { act(p, "yawn", 2500); return; }          // wake up on their own schedule
    var night = periodNow() === "night", cat = p.def.species === "cat", mine = p === sel && focus.mode !== "room";
    var still = now > roamAt && !pets.some(function (o) { return o.moving; });     // one pet on the move at a time
    if (p !== sel && (!p.place || p.place === "front")) { if (still) { roamAt = now + 6000; retire(p); } else p.nextAt = now + 2000; return; }
    if (t.lazy && p !== sel && p.place !== "bed" && still && !tool && !taken(p, "bed") && !inTheWay(p, SPOTS.bed) && Math.random() < 0.6) { roamAt = now + 6000; goPlace(p, "bed"); return; }
    var roams = still && !mine && !tool, open = roams && focus.mode === "room";
    var table = [["nothing", 3], ["sit", 2], ["lie", (night ? 3 : 2) * t.lounge], ["look", p.perch ? 0 : 1.5],
                 ["groom", cat ? 2.5 : 0], ["knead", cat && !p.perch ? 0.8 : 0], ["scratch", p.perch ? 0 : cat ? 0.5 : 1.5], ["yawn", night ? 2 : 1], ["shake", p.perch ? 0 : cat ? 0.2 : 0.7],
                 ["sleep", mine ? 0 : (night ? 5 : 1.2) * t.sleep], ["move", roams ? (night ? 1.5 : 3) * t.roam : 0],
                 ["dash", t.dashes && open && !p.perch ? 1.5 : 0], ["visit", t.seeks && open && p.place !== "front" && !taken(p, "front") ? 1.2 : 0],
                 ["snack", open && helpings() > 0 && seatFree("food", 0) ? 2 : 0], ["drink", open && seatFree("water", 0) ? 0.5 : 0]];
    var total = table.reduce(function (a, r) { return a + r[1]; }, 0), roll = Math.random() * total, what = "nothing";
    for (var i = 0; i < table.length; i++) { roll -= table[i][1]; if (roll <= 0) { what = table[i][0]; break; } }

    if (what === "sit" || what === "lie") setPose(p, what);
    else if (what === "look") setDir(p, -p.dir);
    else if (IDLE[what]) act(p, what, IDLE[what]);
    else if (what === "sleep") {
      p.nextAt = now + rand(40000, 90000);
      if (p !== sel && still && !tool && !taken(p, "bed") && !inTheWay(p, SPOTS.bed) && Math.random() < (t.lazy ? 0.9 : 0.5)) { roamAt = now + 6000; goPlace(p, "bed", function () { sleep(p); }); }
      else sleep(p);
    } else if (what === "move") {
      roamAt = now + 6000;
      if (p !== sel) goEdge(p);
      else { var s = freeSpot(p); walkTo(p, s.fx, s.ft, function () { settle(p); }, { place: "front", speed: 0.85 }); }
    } else if (what === "dash") {
      roamAt = now + 6000; note(p.def.name + " dashes across the rug.");
      walkTo(p, p.fx < 0.5 ? 0.72 : 0.28, rand(0.55, 0.75), function () { goEdge(p); }, { speed: 2.4 });
    } else if (what === "visit") {
      roamAt = now + 6000; note(p.def.name + " comes over to see you.");
      walkTo(p, SPOTS.front.fx, SPOTS.front.ft, function () { settle(p, "sit"); perk(p); p.nextAt = Date.now() + rand(15000, 25000); }, { place: "front" });
    } else if (what === "snack") meal(p, "food", 0);
    else if (what === "drink") meal(p, "water", 0);
  }
  var IDLE = { groom: 4600, knead: 4200, scratch: 2600, yawn: 2500, shake: 1600 };

  function tick() {
    if (paused || reduce) return;
    if (!tool && Date.now() - touchedAt > 6000) pets.forEach(function (p) { if (!p.busy) warmer(p, 0.012); });      // quiet company helps
    pets.slice().sort(function () { return Math.random() - 0.5; }).forEach(think);
  }

  /* ---------- selection and interactions ---------- */
  function renderChips() {
    var box = $("chips"); box.innerHTML = "";
    PETS.forEach(function (def) {
      var b = document.createElement("button");
      b.type = "button"; b.dataset.id = def.id;
      b.setAttribute("aria-label", "Select " + def.name);
      b.setAttribute("aria-pressed", "false");
      b.innerHTML = '<img class="mug" alt="" width="84" height="84"><span></span>';
      b.lastChild.textContent = def.name;
      var img = b.firstChild, drawn = function () {       // no photo: the pet's drawing instead
        var s = document.createElement("span"); s.className = "px " + def.id; s.dataset.pose = "stand"; s.setAttribute("aria-hidden", "true");
        if (img.parentNode) img.replaceWith(s);
      };
      if (def.photo) { img.onerror = drawn; img.src = def.photo; } else drawn();
      b.addEventListener("click", function () { choose(def.id); });
      var word = document.createElement("span"); word.className = "sr-only"; word.textContent = "golden"; word.hidden = true; b.insertBefore(word, b.lastChild);
      box.appendChild(b);
    });
  }
  function renderHearts() {
    var a = state.pets[sel.def.id] || 0, html = "";
    for (var i = 0; i < MAX_HEARTS; i++) html += HEART.replace("HC", i < a ? "heart on" : "heart");
    $("hearts").innerHTML = html;
    renderGold();
    $("hearts").setAttribute("aria-label", sel.def.name + " happiness: " + a + " of " + MAX_HEARTS);
  }
  /* ---- golden: a pet whose hearts are full ----
     state.gold[id] is "gold" or, if the visitor prefers for now, "natural". Nothing about it shows until it happens. */
  var GOLD_MS = 2400;
  function renderGold() {
    var mine = state.gold[sel.def.id];
    $("hearts").classList.toggle("golden", !!mine);
    var b = $("coat"); b.hidden = !mine;
    b.textContent = mine === "gold" ? "Natural coat" : "Golden coat";
    b.setAttribute("aria-label", b.textContent + " for " + sel.def.name);
    Array.prototype.forEach.call($("chips").children, function (c) {
      var on = !!state.gold[c.dataset.id];
      c.classList.toggle("golden", on); c.querySelector(".sr-only").hidden = !on;
      c.setAttribute("aria-label", "Select " + byId(c.dataset.id).def.name + (on ? ", golden" : ""));
    });
    pets.forEach(function (p) { p.el.classList.toggle("is-gold", state.gold[p.def.id] === "gold"); });
  }
  // How golden the 3D pet is just now, 0 to 1: it sweeps over the coat the first time.
  function goldOf(p) {
    if (state.gold[p.def.id] !== "gold") return 0;
    return p.goldAt ? Math.min(1, (performance.now() - p.goldAt) / GOLD_MS) : 1;
  }
  function turnGold(p) {
    var id = p.def.id;
    state.gold[id] = "gold"; save();
    p.goldAt = reduce ? 0 : performance.now();
    if (p !== sel && !tool) select(id);
    renderGold();
    goldUntil = 0; say("{n} is golden.", p); goldUntil = Date.now() + 3000;
    lookAt("pet", p);
    if (reduce) return;
    if (!p.moving && !p.asleep && !p.stroked && !p.busy) { act(p, trait(p).lazy ? "sit" : "happy", GOLD_MS, function () { settle(p, "sit"); }); }
    p.nextAt = Math.max(p.nextAt, Date.now() + 9000);
    [300, 800, 1300, 1800, 2300].forEach(function (ms) { setTimeout(function () { if (state.gold[id] === "gold") sparkle(p); }, ms); });
  }
  // Little things that drift from a pet in the flat room; the 3D room has its own.
  function mote(p, cls, color) {
    var el = document.createElement("span"); el.className = cls;
    el.style.left = Math.round(across(p.fx) + rand(-9, 9) * U) + "px"; el.style.top = Math.round(footY(p) - rand(6, 17) * U) + "px";
    if (color) el.style.background = color;
    $("fx").appendChild(el); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1800);
  }
  function sparkle(p) { if (view) view.sparkle(p); else mote(p, "spark"); }
  function tuft(p) {
    if (reduce) return;
    var color = state.gold[p.def.id] === "gold" ? pick(["#d9aa36", "#f4d67a", "#a8761c"]) : pick(p.def.fur);
    if (view) view.tuft(p, color); else mote(p, "tuft", color);
  }
  // Chosen by the visitor: the camera goes to the pet, unless something is in hand.
  function choose(id) {
    var old = sel;
    select(id);
    if (tool && tool.kind === "brush" && !tool.leaving) {
      brushLift();
      if (tool.mode !== "auto") { tool.who = sel; if (old !== sel) retire(old); lookAt("pet", sel); showHint(); comeForward(sel); return; }
      goHome();
    }
    if (tool && !tool.leaving && !tool.eaten) {       // the wand and the treat turn to the new one
      if (tool.kind === "wand") { endHunt(); startHunt(sel); }
      if (tool.kind === "treat") { endCoax(); startCoax(sel); lookAt("pet", sel); }
      return;
    }
    topic = "pet"; setButtons(); lookAt("pet", sel);
    if (old !== sel) retire(old);
    if (sel.asleep) tell(sel.def.name + " is asleep.");
    else { if (!sel.busy && (sel.perch || unitsApart(sel, SPOTS.front) >= 0.9)) say(trait(sel).called, sel); comeForward(sel); }
  }
  function select(id) {
    sel = byId(id);
    pets.forEach(function (p) { p.el.classList.toggle("sel", p === sel); });
    Array.prototype.forEach.call($("chips").children, function (b) { b.setAttribute("aria-pressed", b.dataset.id === sel.def.id ? "true" : "false"); });
    var n = sel.def.name;
    $("who").textContent = n; $("kind").textContent = sel.def.kind;
    var labels = { head: "Head: stroke " + n + " there", chin: "Chin: scratch " + n + " there", back: "Back: stroke " + n + " there", treat: "Treat by hand: hold out a piece of food to " + n,
      soft: "Gentle roll: roll the ball to " + n, far: "Long throw: throw the ball far for " + n, low: "Keep it low: trail the feather along the floor for " + n, high: "Hold it high: let " + n + " leap for the feather",
      brush: "Brush " + n + " slowly", pet: "Pet " + n, food: "Food: pour a scoop for " + n, water: "Water: top up the bowl for " + n, ball: "Ball: throw it for " + n };
    Array.prototype.forEach.call(document.querySelectorAll("#actions button, #more button"), function (b) { if (labels[b.dataset.act]) b.setAttribute("aria-label", labels[b.dataset.act]); });
    setButtons();
    tell("");
    renderHearts();
    state.sel = sel.def.id; save();
  }

  function heartFx(p, count) {
    if (view) { view.hearts(p, count); return; }
    var fx = $("fx");
    for (var i = 0; i < count; i++) (function (i) {
      setTimeout(function () {
        var h = document.createElement("span");
        h.innerHTML = HEART.replace("HC", "float-heart");
        var svg = h.firstChild;
        svg.style.left = Math.round(across(p.fx) - 10 + (i - 1) * 16) + "px";
        svg.style.top = Math.round(footY(p) - 22 * U - 4) + "px";
        fx.appendChild(svg);
        setTimeout(function () { if (svg.parentNode) svg.parentNode.removeChild(svg); }, 1400);
      }, i * 220);
    })(i);
  }
  function addFind(item) {
    if (!item || state.found.indexOf(item) >= 0) return false;
    state.found.push(item); save(); renderScrapbook(); return true;
  }
  function maybeFind(p) {
    var left = FINDS.filter(function (f) { return state.found.indexOf(f) < 0; });
    if (left.length && Math.random() < 0.16) { var f = pick(left); addFind(f); return " " + p.def.name + " turned up " + f + "."; }
    return "";
  }
  // A pet that is called away leaves the ball, the bowl or the feather behind.
  function putAway(p) {
    if (ballUser === p) { ballUser = null; if (ballAt.carry) putBall(posNow(p)); restBall(); }
    p.meal = ""; p.hunt = null; p.coax = null; p.stroked = false; p.hand = null; p.drowsy = 0;
  }
  function engage(p) {
    putAway(p);
    p.token++; p.busy = true; stop(p);
    p.el.classList.remove("hop", "munch");
    setPose(p, "stand");
    return p.token;
  }
  function release(p, tk, pose) {
    if (p.token !== tk) return;
    putAway(p);
    p.busy = false; p.nextAt = Date.now() + rand(10000, 25000);
    setPose(p, pose || "sit");
    if (p !== sel) setTimeout(function () { if (p.token === tk && !p.busy && !p.place) retire(p); }, 1200);
  }
  function cheer(p, kind, line) {
    var n = p.def.name, a = state.pets[p.def.id] || 0;
    if (a < MAX_HEARTS) state.pets[p.def.id] = a + 1;
    state.last = Date.now(); save();
    if (p === sel) renderHearts();
    warmer(p, { pet: 0.5, brush: 0.5, treat: 0.5, feed: 0.25, drink: 0.1, play: 0.2 }[kind]);
    tell((line || pick(trait(p).lines[kind] || LINES[p.def.species][kind])).replace(/\{n\}/g, n) + maybeFind(p));
    if (Math.random() < 0.08) { var ev = pick(EVENTS); note(ev.text); if (ev.find) addFind(ev.find); }
    if (state.pets[p.def.id] >= MAX_HEARTS && !state.gold[p.def.id]) turnGold(p);
  }
  // Answers a button press right away; the hearts and the rest follow once the pet arrives.
  function respond(p, kind) {
    tell(ON_THE_WAY[kind].replace("{n}", p.def.name));
    perk(p);
  }
  function perk(p) {                        // the "!" over its head
    p.el.classList.remove("perked"); void p.el.offsetWidth; p.el.classList.add("perked");
    clearTimeout(p.perkTimer);
    p.perkTimer = setTimeout(function () { p.el.classList.remove("perked"); }, 900);
  }
  function hop(p, ms) {
    setPose(p, "happy"); p.el.classList.add("hop");
    setTimeout(function () { p.el.classList.remove("hop"); }, ms || 1100);
  }

  /* ---------- things to pick up: the scoop, the water jug, the ball and the feather wand ----------
     `tool` is what the visitor is holding. It is picked up by dragging or tapping (see "hands" below) or by the
     buttons, which play the same thing out on their own (mode "auto"). fx and ft are where it is in the room, h how high. */
  var HOME = { scoop: "bin", treat: "bin", jug: "jug", ball: "basket", wand: "basket", brush: "basket" };
  var GOES = { scoop: "food", jug: "water" };
  var bowl = { food: 0, water: 0.55 };      // helpings of food (a scoop is two), and how full the water is (0-1)
  var queue = [];                           // pets waiting for a place at the food bowl
  var tool = null, toolTimer = 0, autoTimers = [];
  // The ball belongs to the pet chasing it, and only that pet puts it down. ballAt is where it is, for the 3D room.
  var ballUser = null, ballTimer = 0;
  // `to` is where it ends up, `path` its way there: a point every STEP ms, bounces included.
  var ballAt = { shown: false, from: null, to: null, at: 0, ms: 0, carry: null, path: null, where: ballWhere }, STEP = 50;

  function unitsApart(a, b) { return Math.sqrt(Math.pow((a.fx - b.fx) * SIZE.wide, 2) + Math.pow((a.ft - b.ft) * SIZE.deep, 2)); }
  // The held thing's position this instant, part way through a move included.
  function toolNow() {
    if (!tool) return null;
    if (tool.pin) return { kind: tool.kind, fx: tool.pin.fx, ft: tool.pin.ft, h: tool.pin.h, pour: -1 };       // a paw is on it
    var k = tool.ms ? Math.max(0, Math.min(1, (performance.now() - tool.at) / tool.ms)) : 1, f = tool.from, e = k * k * (3 - 2 * k);
    var mid = function (a, b) { return a + (b - a) * e; };
    return { kind: tool.kind, fx: mid(f.fx, tool.fx), ft: mid(f.ft, tool.ft), h: mid(f.h, tool.h) + Math.sin(e * Math.PI) * (tool.arc || 0),
             pour: tool.pourAt ? Math.min(1, (performance.now() - tool.pourAt) / POUR) : -1, spent: tool.spent,
             aim: tool.aim ? { x: (tool.aim.fx - 0.5) * SIZE.wide, z: SIZE.back + tool.aim.ft * SIZE.deep } : null };
  }
  function moveTool(fx, ft, h, ms, arc) {
    if (tool.pin) { tool.next = [fx, ft, h]; return; }
    var n = toolNow();
    tool.from = { fx: n.fx, ft: n.ft, h: n.h }; tool.fx = fx; tool.ft = ft; tool.h = h; tool.ms = reduce ? 0 : ms || 0; tool.arc = arc || 0; tool.at = performance.now();
    drawHeld();
  }
  // The flat room's held thing. The 3D room draws its own.
  function drawHeld() {
    var el = $("held"); el.hidden = !tool;
    ["scoop", "jug", "ball", "wand", "treat", "brush"].forEach(function (k) { stage.classList.toggle("holds-" + k, !!tool && tool.kind === k); });
    $("toyball").hidden = ballAt.shown || (!!tool && tool.kind === "ball");
    $("aim").hidden = !tool || !tool.aim;
    if (!tool) return;
    var now = tool.pin || tool;
    el.dataset.kind = tool.kind; el.classList.toggle("pouring", !!tool.pourAt);
    el.style.transitionDuration = tool.ms + "ms";
    el.style.transform = "translate3d(" + Math.round(across(now.fx)) + "px," + Math.round(floorTop + now.ft * floorH - now.h * 16 * U) + "px,0)";
    if (tool.aim) { var a = $("aim"); a.style.left = Math.round(across(tool.aim.fx)) + "px"; a.style.top = Math.round(floorTop + tool.aim.ft * floorH) + "px"; }
  }
  var POUR = 1100;
  // One short line over the room about what can be done next. Without anything in hand it fades after a while.
  var HINTS = { scoop: "Pour it in the food bowl, or hold it out to a pet.", jug: "Pour it in the water bowl.", ball: "Flick it, or tap where it should go.", wand: "Wave it low, or hold it high for a leap.", treat: "Hold it still for {n}.", brush: "Brush slowly along {n}'s back." };
  var hintTimer = 0;
  function showHint() {
    var el = $("hint"), mine = tool && !tool.leaving && tool.mode !== "auto", text = "";
    if (mine) text = HINTS[tool.kind].replace("{n}", tool.who ? tool.who.def.name : "");
    else if (!tool) text = focus.mode === "pet" ? "Stroke " + focus.pet.def.name + (view ? "'s head, chin or back." : "'s head or back.") : focus.mode === "room" ? "Tap a pet, or pick up the scoop, jug, ball, feather or brush." : "";
    if (el.dataset.text === text) return;
    el.dataset.text = text; clearTimeout(hintTimer);
    if (text) el.textContent = text;
    el.classList.toggle("off", !text);
    if (text && !mine) hintTimer = setTimeout(function () { el.classList.add("off"); }, 7000);
  }

  function take(kind, mode, chosen) {
    dropTool();
    if (kind === "ball") freeBall();
    var home = kind === "ball" && ballAt.shown ? ballNow() : PLACES[HOME[kind]], low = kind === "ball" ? 0.25 : 0.4;
    tool = { kind: kind, mode: mode, fx: home.fx, ft: home.ft, h: low, from: { fx: home.fx, ft: home.ft, h: low }, at: 0, ms: 0 };
    if (kind === "ball") { clearTimeout(ballTimer); ballAt.shown = false; drawBall(); }
    moveTool(home.fx, home.ft, kind === "ball" ? 0.55 : 0.85, 220);
    if (kind === "wand") startHunt(chosen);
    else if (kind === "treat") startCoax(chosen);
    else if (kind === "brush") { tool.who = chosen || sel; if (mode !== "auto") comeForward(tool.who); }
    else if (kind !== "jug" && !sel.busy && !sel.asleep) perk(sel);
    if (GOES[kind]) waitBy(sel);
    restTool(); setButtons();
    // A drag from the bin to the bowl has to land where it was aimed, so then the view waits until the hand lifts (handUp).
    var held = tool, view3 = GOES[kind] ? "food" : kind === "treat" || kind === "brush" ? "pet" : "play";
    if (!grab) lookAt(view3, chosen);
    else if (!GOES[kind] || focus.mode !== "room") setTimeout(function () { if (tool === held) lookAt(view3, chosen); }, 500);
    return true;
  }
  // While the scoop or the jug is out, the chosen pet sits near the bowls, where it can be offered something.
  function waitBy(p) {
    if (p.busy || p.asleep) return;
    p.nextAt = Date.now() + 9000;
    walkTo(p, 0.225, 0.4, function () { settle(p, "sit", -1); }, { speed: 1.6 });
  }
  // Anything left hanging in the air goes home by itself after a while.
  function restTool() { clearTimeout(toolTimer); if (tool && tool.mode !== "auto") toolTimer = setTimeout(goHome, 25000); }
  function dropTool() {
    autoTimers.forEach(clearTimeout); autoTimers = []; clearTimeout(toolTimer);
    if (tool && tool.kind === "wand") endHunt();
    if (tool && tool.kind === "treat") endCoax();
    if (tool && tool.kind === "brush") brushLift();
    tool = null; hand = null; drawHeld(); setButtons();
  }
  // Back where it lives. This is also how anything is called off, at any point.
  function goHome() {
    if (!tool || tool.leaving || tool.eaten) return;
    autoTimers.forEach(clearTimeout); autoTimers = [];
    var t = tool, home = PLACES[HOME[t.kind]];
    if (t.kind === "wand") endHunt();
    if (t.kind === "treat") endCoax();
    if (t.kind === "brush") brushLift();
    if (GOES[t.kind] && !t.spent) comeForward(sel);
    t.leaving = true; showHint(); t.aim = null; t.pourAt = 0; clearTimeout(toolTimer);
    moveTool(home.fx, home.ft, 0.4, 380);
    setTimeout(function () { if (tool === t) dropTool(); }, reduce ? 0 : 380);
  }
  var topic = "pet";                        // which main button the smaller ones go with
  function setButtons() {
    if (tool) topic = { scoop: "food", jug: "food", treat: "food", ball: "ball", wand: "wand", brush: "pet" }[tool.kind];
    showHint();
    Array.prototype.forEach.call($("more").children, function (b) { b.hidden = b.dataset.for.split(" ").indexOf(topic) < 0; });
    var b = document.querySelector('#actions [data-act="wand"]'); if (!b) return;
    var out = !!tool && tool.kind === "wand";
    b.textContent = out ? "Put away" : "Feather"; b.setAttribute("aria-label", out ? "Put the feather wand away" : "Wave the feather wand for " + sel.def.name);
  }
  function auto(fn, ms) { autoTimers.push(setTimeout(fn, ms)); }

  /* ---- food and water ---- */
  function pour(done) {
    var t = tool, to = PLACES[GOES[t.kind]], food = t.kind === "scoop";
    if (t.pouring || t.leaving) return;
    t.pouring = true;                       // from here on only Escape or another button can change its mind
    clearTimeout(toolTimer);
    moveTool(to.fx + (food ? 0.02 : 0.085), to.ft, food ? 0.16 : 0.4, 200);
    setTimeout(function () {
      if (tool !== t || t.leaving) return;
      t.pourAt = performance.now(); drawHeld();
      setTimeout(function () {
        if (tool !== t || t.leaving) return;
        if (food) bowl.food = Math.min(4, bowl.food + 2); else bowl.water = 1;
        showBowls();
      }, reduce ? 0 : POUR * 0.5);
      setTimeout(function () {
        if (tool !== t || t.leaving) return;
        t.pourAt = 0; t.spent = true; goHome();
        call(food ? "food" : "water", done);
      }, reduce ? 50 : POUR);
    }, reduce ? 0 : 210);
  }
  function showBowls() { $("food").classList.toggle("full", bowl.food > 0); $("water").style.setProperty("--level", bowl.water.toFixed(2)); }
  // Who comes: the chosen pet, or if it is asleep, whoever is awake and closest. Now and then a second one follows.
  function call(kind, chosen) {
    var at = PLACES[kind];
    var free = pets.filter(function (p) { return p !== chosen && !p.busy && !p.asleep; }).sort(function (a, b) {
      return (a === sel ? -9 : 0) - (b === sel ? -9 : 0) || unitsApart(a, at) - unitsApart(b, at);
    });
    var list = (chosen && !chosen.asleep ? [chosen].concat(free) : free).slice(0, kind === "food" && helpings() > 1 && Math.random() < 0.25 ? 2 : 1);
    if (!list.length) { tell("The bowl is ready for whenever someone wants it."); return; }
    if (kind === "water") { sip(list[0]); return; }
    var first = list[0].def.name;
    queue = list; serve();
    tell(first + " heads for the bowl.");
  }
  function seatFree(kind, i) { return !pets.some(function (p) { return p.meal === kind && p.seat === i; }); }
  // Food in the bowl that isn't already some pet's.
  function helpings() { return bowl.food - pets.filter(function (p) { return p.meal === "food"; }).length; }
  function serve() {
    for (var i = 0; i < SEATS.food.length; i++) {
      while (queue.length && (queue[0].meal || queue[0].stroked || queue[0].hunt || queue[0].asleep)) queue.shift();
      if (!queue.length || helpings() <= 0) return;
      if (seatFree("food", i)) meal(queue.shift(), "food", i, true);
    }
  }
  function sip(p) { if (seatFree("water", 0)) { tell(p.def.name + " comes over for a drink."); meal(p, "water", 0, true); } }
  function meal(p, kind, seat, happy) {
    var tk = engage(p), s = SEATS[kind][seat];
    p.meal = kind; p.seat = seat; perk(p);
    makeRoom(p, s.fx, s.ft);
    walkTo(p, s.fx, s.ft, function () {
      if (p.token !== tk) return;
      setDir(p, -1); setPose(p, "stand"); p.el.classList.add("munch");
      setTimeout(function () {
        if (p.token !== tk) return;
        if (kind === "food") bowl.food = Math.max(0, bowl.food - 1); else bowl.water = Math.max(0.3, bowl.water - 0.2);
        showBowls();
        if (happy) cheer(p, kind === "food" ? "feed" : "drink");
        p.el.classList.remove("munch"); release(p, tk);
        if (p === sel && focus.mode === "food" && !tool) lookAt("pet", p);
        unwind(p);                           // and leave the bowl free
        serve();
      }, reduce ? 800 : 2600);
    });
  }

  /* ---- a treat from the hand ----
     The pet comes over, sits up and asks. Once the hand has been still for a moment it takes the piece. */
  var coaxTimer = 0;
  function startCoax(p) {
    p = p || sel; tool.who = p; engage(p); perk(p);
    p.coax = { asked: 0, still: Date.now(), last: null };
    clearInterval(coaxTimer); coaxTimer = setInterval(coax, 160);
    say("{n} has noticed.", p);
  }
  function endCoax() {
    clearInterval(coaxTimer);
    var p = tool.who; if (p && p.coax) { stop(p); release(p, p.token); }
  }
  // The scoop, held out to a pet instead of the bowl, becomes one piece in the hand.
  function offer(p) {
    if (p.asleep) { say("{n} is asleep. Maybe later.", p); return false; }
    var n = toolNow(), t = tool; clearTimeout(toolTimer);
    tool = { kind: "treat", mode: t.mode, fx: n.fx, ft: n.ft, h: n.h, from: n, at: 0, ms: 0 };
    if (p !== sel) select(p.def.id);
    startCoax(p); restTool(); drawHeld(); setButtons(); lookAt("pet", p);
    return true;
  }
  function coax() {
    if (paused || !tool || tool.kind !== "treat" || tool.eaten || tool.leaving) return;
    var p = tool.who, c = p.coax, f = toolNow(), now = Date.now();
    if (!c) { goHome(); return; }           // called away
    if (tool.wait || p.hesitate > now) return;      // the hand isn't out yet, or the pet is still making up its mind
    if (p.moving && !p.walk) return;        // still jumping down
    var here = posNow(p), d = unitsApart(here, f), side = here.fx > f.fx ? 1 : -1;
    if (p.perch || d > 1.45) {
      var goal = { fx: Math.max(0.06, Math.min(0.94, f.fx + side * 0.088)), ft: Math.max(0.12, Math.min(0.9, f.ft - 0.05)) };
      if (p.moving && c.goal && unitsApart(c.goal, goal) < 0.4) return;
      c.goal = goal; c.asked = 0;
      makeRoom(p, goal.fx, goal.ft); approach(p, goal.fx, goal.ft, null, { speed: 1.6 });
      return;
    }
    if (p.moving) return;
    if (Math.abs(f.fx - p.fx) > 0.02) setDir(p, f.fx > p.fx ? 1 : -1);
    if (!c.last || unitsApart(c.last, f) > 0.15 || Math.abs(c.last.h - f.h) > 0.2) { c.last = f; c.still = now; }
    if (!c.asked) { c.asked = now; setPose(p, "beg"); say("{n} sits up and asks.", p); }
    if (now - c.asked > 1500 && (now - c.still > 700 || now - c.asked > 6000)) giveTreat(p);
  }
  function giveTreat(p) {
    var t = tool, tk = p.token; t.eaten = true; clearInterval(coaxTimer); clearTimeout(toolTimer); p.coax = null;
    moveTool(p.fx + p.dir * 0.05, p.ft + 0.06, 1, 320);
    setTimeout(function () {
      if (tool === t) dropTool();
      script(p, tk, [
        function (next) { cheer(p, "treat"); heartFx(p, 2); next(); },
        hold(p, "sit", 1300),
        Math.random() < 0.35 ? hold(p, "beg", 1800, "{n} wonders if there is another one.") : hold(p, "happy", 700),
        function () { release(p, tk); unwind(p); }
      ]);
    }, reduce ? 0 : 320);
  }

  /* ---- the ball ---- */
  // Where it is this instant.
  function ballNow() {
    var b = ballAt, t = (performance.now() - b.at) / STEP, i = Math.floor(t), a, z;
    if (b.carry) { a = posNow(b.carry); return { fx: a.fx + b.carry.dir * 0.05, ft: a.ft + 0.02, h: 0.35 }; }
    if (!b.path || reduce || i >= b.path.length - 1) return { fx: b.to.fx, ft: b.to.ft, h: 0 };
    a = b.path[Math.max(0, i)]; z = b.path[Math.max(0, i) + 1]; t = Math.max(0, t - i);
    return { fx: a[0] + (z[0] - a[0]) * t, ft: a[1] + (z[1] - a[1]) * t, h: a[2] + (z[2] - a[2]) * t };
  }
  function ballWhere() { var b = ballNow(); return { x: (b.fx - 0.5) * SIZE.wide, y: b.h, z: SIZE.back + b.ft * SIZE.deep }; }
  function ballLeft() { return Math.max(0, ballAt.at + ballAt.ms - performance.now()); }        // ms until it lies still
  var ballLoop = 0;
  function drawBall() {                     // for the flat room; the 3D room asks where()
    var el = $("ball"); el.hidden = !ballAt.shown; cancelAnimationFrame(ballLoop);
    if (!ballAt.shown) return;
    var b = ballNow();
    el.style.zIndex = 9 + Math.round(floorTop + b.ft * floorH);
    el.style.transform = "translate3d(" + Math.round(across(b.fx) - 2.5 * U) + "px," + Math.round(floorTop + (b.ft * floorH) - 4 * U - b.h * 16 * U) + "px,0)";
    if (!view && (ballAt.carry || ballLeft())) ballLoop = requestAnimationFrame(drawBall);
  }
  // Its whole way, worked out when it leaves the hand: over, bounces, off the walls and round the furniture, then a roll.
  // reach: how much of the way it flies before it first lands. Returns a point for every STEP.
  var SOLID = [["bin", 0.55], ["jug", 0.45], ["water", 0.5], ["food", 0.5], ["basket", 0.55]].map(function (s) { return { fx: PLACES[s[0]].fx, ft: PLACES[s[0]].ft, r: s[1] }; })
    .concat([{ fx: SPOTS.bed.fx, ft: SPOTS.bed.ft, r: 1.1 }, { fx: 0.98, ft: 0.02, r: 1 }]);        // the last one is the cat tree
  function flight(from, to, reach, open) {
    var w = SIZE.wide, d = SIZE.deep, x = from.fx * w, z = from.ft * d, y = from.h || 0, dt = STEP / 4000, G = 13, path = [];
    var gx = to.fx * w - x, gz = to.ft * d - z, far = Math.sqrt(gx * gx + gz * gz), air = 0.38 + far * 0.055;
    var vx = gx * reach / air, vz = gz * reach / air, vy = y > 0.1 ? (0.5 * G * air * air - y) / air : 0, left = {};
    for (var i = 0; i < 480; i++) {
      if (i % 4 === 0) path.push([x / w, z / d, y]);
      x += vx * dt; z += vz * dt;
      if (y > 0 || vy > 0) {
        vy -= G * dt; y += vy * dt;
        if (y <= 0) { y = 0; vy = vy < -1.1 ? -vy * 0.55 : 0; vx *= 0.68; vz *= 0.68; }
      } else {
        var v = Math.sqrt(vx * vx + vz * vz), slow = v ? Math.max(0, v - 2.4 * dt) / v : 0; vx *= slow; vz *= slow;
        if (v < 0.06) break;
      }
      if (open) continue;                                          // only working out how far it would go
      if (x < 0.06 * w || x > 0.94 * w) { x = x < w / 2 ? 0.06 * w : 0.94 * w; vx *= -0.55; }
      if (z < 0.1 * d || z > 0.92 * d) { z = z < d / 2 ? 0.1 * d : 0.92 * d; vz *= -0.55; }
      SOLID.forEach(function (s, n) {
        var ox = x - s.fx * w, oz = z - s.ft * d, l = Math.sqrt(ox * ox + oz * oz);
        if (l > s.r) { left[n] = true; return; }
        if (!left[n] || y > 0.7 || !l) return;                     // it may start out among them, or fly over
        var into = (vx * ox + vz * oz) / l; x += ox / l * (s.r - l); z += oz / l * (s.r - l);
        if (into < 0) { vx -= 1.6 * into * ox / l; vz -= 1.6 * into * oz / l; }
      });
    }
    path.push([x / w, z / d, 0]); return path;
  }
  // power: how hard (0 to 1). Left out, it is thrown so that it comes to rest at `to`.
  function sendBall(from, to, power, open) {      // open: a gentle roll that nothing turns aside
    var reach = 0.6, path;
    if (power === undefined) for (var i = 0; i < 3; i++) {
      path = flight(from, to, reach, true); var end = path[path.length - 1], want = unitsApart(from, to), got = unitsApart(from, { fx: end[0], ft: end[1] });
      if (got > 0.05) reach = Math.max(0.1, Math.min(1.6, reach * want / got));
    } else reach = 0.85 + power * 0.3;
    path = flight(from, to, reach, open);
    var stop = path[path.length - 1];
    clearTimeout(ballTimer);
    ballAt.shown = true; ballAt.carry = null; ballAt.path = path; ballAt.from = { fx: from.fx, ft: from.ft, h: from.h || 0 }; ballAt.to = { fx: stop[0], ft: stop[1] };
    ballAt.at = performance.now(); ballAt.ms = reduce ? 0 : (path.length - 1) * STEP;
    drawBall(); drawHeld();
  }
  function putBall(at) { clearTimeout(ballTimer); ballAt.shown = true; ballAt.carry = ballAt.path = ballAt.from = null; ballAt.to = { fx: at.fx, ft: at.ft }; ballAt.ms = 0; drawBall(); drawHeld(); }
  function carryBall(p) { putBall(posNow(p)); ballAt.carry = p; drawBall(); }
  function restBall() {                     // left alone, it goes back in the basket
    clearTimeout(ballTimer);
    ballTimer = setTimeout(function () { if (ballUser) return; ballAt.shown = false; drawBall(); drawHeld(); }, 25000);
  }
  function freeBall() {                     // whoever has the ball gives it up
    var p = ballUser; if (!p) return;
    if (ballAt.carry) putBall(posNow(p));
    ballUser = null; stop(p); release(p, ++p.token);
  }
  function inRoom(s) { return { fx: Math.max(0.1, Math.min(0.88, s.fx)), ft: Math.max(0.16, Math.min(0.88, s.ft)) }; }
  function throwBall(to, chosen, power) {
    var n = toolNow();
    dropTool();
    to = inRoom(to);
    var open = !!chosen && trait(chosen).lazy;      // rolled over to the easygoing one
    if (power === undefined && !open) SOLID.forEach(function (s) { if (unitsApart(to, s) < s.r + 0.3) to.ft = s.ft + (s.r + 0.35) / SIZE.deep; });      // not on top of things
    sendBall(n, to, power, open); lookAt("play");
    var free = pets.filter(function (p) { return !p.busy && !p.asleep && (p === sel || !p.perch); }).sort(function (a, b) { return unitsApart(a, to) - unitsApart(b, to); });
    var p = chosen || (free.indexOf(sel) >= 0 ? sel : free.filter(function (o) { return !trait(o).lazy; })[0] || free[0]);
    if (!p) { restBall(); return; }
    var others = free.filter(function (o) { return o !== p && !o.moving; });
    var keen = others.map(function (o) { return { o: o, n: trait(o).join * Math.random() }; }).sort(function (a, b) { return b.n - a.n; })[0];
    var joins = !!keen && !trait(p).lazy && Math.random() < 0.25 * trait(keen.o).join, other = joins ? keen.o : others[0];
    chase(p, joins ? other : null);
    if (other && !joins) {                  // the nearest of the others looks on from where it is
      setDir(other, ballAt.to.fx > other.fx ? 1 : -1); other.nextAt = Math.max(other.nextAt, Date.now() + 9000);
      if (Math.random() < 0.4) note(other.def.name + " watches " + p.def.name + " play.");
    }
  }
  function beside(p, s) { return s.fx + (p.fx > s.fx ? 1 : -1) * 0.7 / SIZE.wide; }
  // Plays from where it is: watches the ball, and pats it if it has come within reach.
  function lazyBall(p) {
    var rest = p.pose === "lie" ? "lie" : "sit", tk = engage(p); ballUser = p; perk(p); setPose(p, rest);
    say("{n} watches the ball roll over.", p);
    var face = function () { setDir(p, ballAt.to.fx > p.fx ? 1 : -1); };
    script(p, tk, [
      function (next) { face(); p.timer = setTimeout(next, ballLeft() + 250); },
      function (next) {
        face();
        if (unitsApart(p, ballAt.to) > 1.9) { cheer(p, "play", "{n} keeps an eye on it from right here."); hold(p, rest, 1800)(next); return; }
        setPose(p, rest === "lie" ? "roll" : "beg");
        p.timer = setTimeout(function () {
          sendBall(ballAt.to, inRoom({ fx: ballAt.to.fx + p.dir * 0.05, ft: ballAt.to.ft + 0.03 }), 0, true);
          cheer(p, "play"); heartFx(p, 1); p.timer = setTimeout(next, 900);
        }, reduce ? 300 : 800);
      },
      hold(p, rest, 1200), function () { release(p, tk, rest); unwind(p); }
    ]);
  }
  function chase(p, guest) {
    if (trait(p).lazy) { lazyBall(p); return; }
    var tk = engage(p), dog = p.def.species === "dog", gk = 0; ballUser = p; perk(p);
    say(pick(["{n} runs after the ball.", "{n} is off after it."]), p);
    var run = function (next) { walkTo(p, beside(p, ballAt.to), ballAt.to.ft, next, { speed: 2.4 }); };
    var face = function () { setDir(p, ballAt.to.fx > p.fx ? 1 : -1); };
    var watch = function (pose) { return function (next) { face(); hold(p, pose, ballLeft() + 150)(next); }; };       // until it lies still
    var pounce = function (next) { face(); walkTo(p, ballAt.to.fx - p.dir * 0.035, ballAt.to.ft, next, { ms: 380, pose: "pounce" }); };
    var won = function (next) { cheer(p, "play"); next(); };
    var bat = function (next) {
      var to = guest && guest.token === gk ? guest : { fx: p.fx + p.dir * rand(0.14, 0.26), ft: p.ft + rand(-0.2, 0.2) };
      if (to.fx < 0.16 || to.fx > 0.8) to = { fx: p.fx - p.dir * 0.2, ft: to.ft };
      sendBall(ballAt.to, inRoom({ fx: to.fx, ft: to.ft })); hold(p, "stand", 260)(next);
    };
    var steps;
    if (dog) {
      var back = { fx: rand(0.42, 0.58), ft: 0.76 }, how = pick(["fetch", "shake", "lap"]);
      steps = [run, watch("stalk"), pounce, won, function (next) { carryBall(p); next(); }];
      if (how === "shake") steps.push(hold(p, "shake", 1000, "{n} gives the ball a good shake."));
      if (how === "lap") steps.push(function (next) { say("{n} takes the ball for a lap first.", p); walkTo(p, p.fx > 0.5 ? 0.3 : 0.72, 0.36, next, { speed: 1.9 }); });
      steps.push(function (next) { makeRoom(p, back.fx, back.ft); walkTo(p, back.fx, back.ft, next, { speed: 1.5 }); },
        function (next) { putBall({ fx: p.fx + p.dir * 0.09, ft: p.ft + 0.06 }); next(); },
        hold(p, pick(["stretch", "beg", "sit"]), 1500, "{n} drops the ball in front of you."));
    } else {
      var way = pick(["bat", "bat", "hug", "watch"]);
      steps = [way === "watch" ? hold(p, "sit", 1100, "{n} watches it roll.") : run, watch("stalk")];
      if (way === "watch") steps.push(run, hold(p, "stalk", 700));
      steps.push(hold(p, "stalk", 700), pounce, won);
      if (way === "hug") steps.push(hold(p, "roll", 2400, "{n} rolls over with the ball."));
      steps.push(bat, run, watch("stalk"), pounce);
      if (way !== "hug") steps.push(bat, run);
    }
    if (wary(p) && !p.perch) {              // a step back first, then a look, then a try
      steps.unshift(function (next) { walkTo(p, p.fx + (p.fx > ballAt.to.fx ? 0.08 : -0.08), p.ft - 0.04, next, { speed: 1.3 }); },
        function (next) { face(); say("{n} steps back, and watches.", p); hold(p, "sit", ballLeft() + 700)(next); });
    }
    if (guest) {                            // the second one crouches on the far side, and has a go when the ball comes by
      gk = engage(guest); perk(guest); note(guest.def.name + " wants to join in.");
      var far = inRoom({ fx: ballAt.to.fx + (p.fx > ballAt.to.fx ? -0.2 : 0.2), ft: ballAt.to.ft });
      script(guest, gk, [
        function (next) { walkTo(guest, far.fx, far.ft, next, { speed: 1.7 }); }, function (next) { setDir(guest, ballAt.to.fx > guest.fx ? 1 : -1); hold(guest, "stalk", 2600)(next); },
        function (next) { hop(guest, 900); guest.timer = setTimeout(next, 900); }, function () { release(guest, gk); retire(guest); }
      ]);
    }
    steps.push(function (next) { face(); hop(p, 1000); p.timer = setTimeout(next, 1100); }, function () { release(p, tk); unwind(p); });
    script(p, tk, steps);
  }

  /* ---- the feather wand ---- */
  var hunters = [], huntTimer = 0;
  function startHunt(chosen) {
    var near = pets.filter(function (p) { return p !== chosen && !p.busy && !p.asleep && (p === sel || !p.perch && trait(p).join > 0); }).sort(function (a, b) { return (a === sel ? -9 : 0) - (b === sel ? -9 : 0) || (a.def.species === "cat" ? 0 : 1) - (b.def.species === "cat" ? 0 : 1); });
    hunters = (chosen ? [chosen] : []).concat(near).slice(0, Math.random() < 0.25 ? 2 : 1);      // a second one joins now and then
    hunters.forEach(function (p) {
      var rest = trait(p).lazy && p.pose === "lie" ? "lie" : "sit";
      engage(p); p.hunt = { at: Date.now() + rand(1500, 2400), goal: null, won: false, rest: 0, down: rest, swat: 0, startle: 0 }; setPose(p, rest); perk(p);
      if (wary(p) && !p.perch) { p.hunt.startle = Date.now() + 2600; p.hunt.at += 1800; walkTo(p, p.fx + (p.fx > 0.5 ? 0.07 : -0.07), p.ft - 0.04, function () { if (p.hunt) setPose(p, "sit"); }); }
    });
    clearInterval(huntTimer); huntTimer = setInterval(hunt, 160);
    if (hunters.length) say(hunters.map(function (p) { return p.def.name; }).join(" and ") + (hunters.length > 1 ? " have" : " has") + " spotted the feather.");
    if (hunters.length === 1 && hunters[0].hunt.startle) say("{n} steps back, and watches the feather.", hunters[0]);
  }
  function hunt() {
    if (paused || !tool || tool.kind !== "wand" || tool.pin || tool.leaving) return;
    var f = toolNow(), now = Date.now(), high = f.h > 1.05;
    hunters.forEach(function (p, i) {
      var h = p.hunt; if (!h || p.pose === "pounce" || h.rest > now || h.startle > now) return;
      if (p.moving && !p.walk) return;                           // still jumping down
      if (trait(p).lazy) { dab(p, h, f, high, now); return; }
      var here = posNow(p), d = unitsApart(here, f), side = here.fx > f.fx ? 1 : -1;
      if (hunters.length > 1) side = i ? 1 : -1;                 // one on each side
      var goal = { fx: Math.max(0.09, Math.min(0.91, f.fx + side * 0.125)), ft: Math.max(0.12, Math.min(0.92, f.ft)) };
      if (h.back && now > h.back && !p.moving) {                 // after a pounce, back off to its own side
        h.back = 0; h.goal = goal;
        walkTo(p, goal.fx, goal.ft, function () { if (p.hunt) { setPose(p, "stalk"); setDir(p, -side); } });
        return;
      }
      if (p.perch || d > 1.6 || (h.goal && unitsApart(h.goal, goal) > 0.9)) {
        if (p.moving && h.goal && unitsApart(h.goal, goal) < 0.5) return;
        if (reduce && h.goal && now < h.at) return;             // without motion, not at every wave
        h.goal = goal; h.at = Math.max(h.at, now + (reduce ? 2500 : 700));
        walkTo(p, goal.fx, goal.ft, function () { if (p.hunt) setPose(p, "stalk"); }, { speed: 1.9 });
        return;
      }
      if (p.moving) return;
      setDir(p, f.fx > p.fx ? 1 : -1);
      var pose = high ? "reach" : now < h.at - 1200 ? "sit" : "stalk"; if (p.pose !== pose) setPose(p, pose);      // watches, then creeps low
      if (now < h.at || hunters.some(function (o) { return o !== p && o.pose === "pounce"; })) return;
      h.at = now + rand(2600, 4200) * (trait(p).leaps ? 0.65 : 1);
      if (reduce) { if (!h.won) { h.won = true; cheer(p, "play", high ? "{n} reaches up for the feather." : "{n} bats at the feather."); } return; }
      var up = high || trait(p).leaps && Math.random() < 0.5;
      if (up) hop(p, 500);                                       // up on the way over
      walkTo(p, f.fx + side * 0.05, f.ft, function () { landed(p, h, side, high); }, { ms: up ? 520 : 380, pose: "pounce" });
    });
  }
  // Bats at the feather without getting up.
  function dab(p, h, f, high, now) {
    if (p.moving) return;
    setDir(p, f.fx > p.fx ? 1 : -1);
    if (h.swat && now > h.swat) { h.swat = 0; setPose(p, h.down); }
    if (now < h.at) return;
    h.at = now + rand(3200, 4800);
    if (unitsApart(p, f) > 2.1) { say("{n} watches the feather go by.", p); return; }
    setPose(p, h.down === "lie" && !high ? "roll" : "beg"); h.swat = now + 1100;
    var line = high ? "{n} stretches a paw up, still comfy." : "{n} bats at the feather, very much at ease.";
    if (h.won) say(line, p); else { h.won = true; cheer(p, "play", line); heartFx(p, 1); }
  }
  // How a leap at the feather turned out: caught and held for a moment, touched, or missed.
  function landed(p, h, side, high) {
    if (p.hunt !== h || !tool || tool.leaving) return;
    var f = toolNow(), near = unitsApart(p, f) < 0.65 && f.h < 1.9; setDir(p, -side); setPose(p, "stalk"); h.back = Date.now() + 700;
    if (!near) { say("{n} leaps, and just misses.", p); return; }
    var caught = !tool.pin && Math.random() < (high ? 0.3 : 0.5), line = caught ? "{n} caught it, and holds on." : high ? "{n} leaps and gets a paw to it." : "{n} pounces, and gets it.";
    if (h.won) say(line, p); else { h.won = true; cheer(p, "play", line); }
    heartFx(p, 1);
    if (!caught) return;
    var t = tool; h.rest = Date.now() + 1700; h.back = h.rest; t.next = [t.fx, t.ft, t.h];
    t.pin = { fx: p.fx - side * 0.055, ft: p.ft + 0.05, h: 0.14 }; setPose(p, hunters.length > 1 ? "lie" : pick(["lie", "roll"])); drawHeld();
    setTimeout(function () { if (tool === t && t.pin) letGo(); }, 1600);
  }
  function letGo() {                        // the feather slips free and goes back to the hand
    var t = tool, to = t.next; t.fx = t.pin.fx; t.ft = t.pin.ft; t.h = t.pin.h; t.pin = null; t.ms = 0; moveTool(to[0], to[1], to[2], 260);
  }
  function endHunt() {
    clearInterval(huntTimer);
    if (tool && tool.pin) { tool.next = [tool.pin.fx, tool.pin.ft, 0.3]; letGo(); }
    var list = hunters; hunters = [];
    list.forEach(function (p) { if (p.hunt) { stop(p); release(p, p.token); unwind(p); } });
  }

  /* ---- stroking ---- */
  var stroke = null;
  var STROKES = {
    head: "{n} leans into your hand.", chin: "{n} tips up for a chin scratch.",
    back: { cat: "{n} arches up to meet your hand.", dog: "{n} wags and wags." },
    rest: "{n} settles under your hand.", look: "{n} looks round at you.", roll: "{n} rolls right over.", knead: "{n} starts to knead.", asleep: "{n} sleeps on, breathing slowly."
  };
  // How it ends depends on how long it went on.
  var ENDINGS = {
    brief: { cat: [["sit", "{n} looks up at you."]], dog: [["beg", "{n} looks up for more."]] },
    good: { cat: [["knead", "{n} keeps kneading for a while."], ["groom", "{n} tidies up where your hand was."]], dog: [["shake", "{n} shakes, all over."], ["happy", "{n} bounces."]] },
    long: { cat: [["yawn", "{n} yawns, quite undone."], ["roll", "{n} stays belly up."]], dog: [["roll", "{n} stays belly up."], ["yawn", "{n} yawns, quite undone."]] }
  };
  function strokeSay(p, what) { var t = STROKES[what]; say(t[p.def.species] || t, p); }
  function startStroke(p, brush) {
    if (p !== sel) { var old = sel; select(p.def.id); if (!tool || brush) retire(old); }
    var pose = p.pose, asleep = p.asleep, at = posNow(p);
    putAway(p); p.token++; p.busy = true; p.stroked = true; stop(p);
    if (!p.perch) p.place = p.place && !p.moving && unitsApart(at, where(p.place)) < 0.6 ? p.place : "";
    p.el.classList.remove("hop", "munch");
    if (!asleep) setPose(p, p.perch && pose !== "lie" ? "sit" : pose === "sit" || pose === "lie" || pose === "roll" ? pose : "stand");
    stroke = { p: p, tk: p.token, sum: 0, all: 0, hearts: 2, part: "", happy: false, brush: !!brush, stage: 0, tufts: 0.3, nag: 0, away: false, fled: false };
    if (brush && !asleep && !p.perch) setPose(p, trait(p).lazy && pose === "lie" ? "lie" : "stand");
  }
  // far: how far the hand has moved since last time, in room units. ms: over how long (the brush minds).
  function strokeOn(hit, far, ms) {
    var s = stroke, p = s.p, cat = p.def.species === "cat";
    if (s.brush) { brushOn(hit, far, ms); return; }
    if (hit.pet !== p) { p.hand = null; return; }
    far = Math.min(far, 0.5); p.hand = hit.at || null; p.part = hit.part; s.sum += far; s.all += far;
    if (p.asleep) { if (!s.part) { s.part = "asleep"; strokeSay(p, "asleep"); } }
    else {
      if (hit.part !== s.part && (!s.part || s.sum > 1.2)) { s.part = hit.part; if (p.pose !== "roll" && p.pose !== "knead") strokeSay(p, hit.part === "back" && (p.pose === "lie" || p.pose === "sit") ? "rest" : hit.part); }
      if (trait(p).rolls && s.sum > 2.5 && !p.perch && (p.pose === "stand" || p.pose === "sit" || p.pose === "lie")) { setPose(p, "roll"); strokeSay(p, "roll"); s.sum = s.hearts = 0; }
      else if (p.pose === "stand" && hit.part === "back" && cat) setPose(p, "arch");
      else if (p.pose === "arch" && hit.part !== "back") setPose(p, "stand");
      else if (cat && !p.perch && s.sum > 4 && (p.pose === "sit" || p.pose === "arch" || p.pose === "stand")) { setPose(p, "knead"); strokeSay(p, "knead"); s.sum = 0; s.hearts = 0; }
      else if (s.sum > 5 && !p.perch && (p.pose === "knead" || p.pose === "sit" && hit.part === "back")) { setPose(p, "lie"); s.sum = s.hearts = 0; }
      else if (p.pose === "lie" && s.sum > 5 && !p.perch) { setPose(p, "roll"); strokeSay(p, "roll"); s.sum = s.hearts = 0; }
    }
    if (s.all > 1.5 && !s.happy) { s.happy = true; cheer(p, "pet", $("say").textContent); }
    if (s.sum > s.hearts) { s.hearts = s.sum + (s.all > 10 ? 1.7 : 2.6); heartFx(p, 1); }
  }
  function endStroke() {
    var s = stroke, p = s && s.p; stroke = null;
    if (!p) return;
    p.hand = null;
    if (!tool) lookAt("pet", sel);          // not before: the pet must stay under the hand
    if (p.token !== s.tk) return;
    if (s.brush && !p.asleep) { brushDone(s); return; }
    if (p.asleep) { p.busy = p.stroked = false; p.nextAt = Date.now() + rand(20000, 50000); return; }
    farewell(p, s.tk, s.all > 11 ? "long" : s.all > 1.5 ? "good" : "brief");
  }
  function farewell(p, tk, how) {
    var end = pick(ENDINGS[how][p.def.species]), pose = p.perch && end[0] !== "yawn" ? "groom" : end[0];
    script(p, tk, [hold(p, p.pose, 500), function (next) { p.stroked = false; if (how === "long") heartFx(p, 3); next(); },
      hold(p, pose, IDLE[pose] ? Math.min(IDLE[pose], 3000) : 1800, p.perch && end[0] !== "yawn" ? "" : end[1]), function () { release(p, tk, pose === "roll" || pose === "yawn" ? "lie" : "sit"); }]);
  }

  /* ---- the brush: a slower kind of stroking ----
     The pet settles by stages: stands, leans in, closes its eyes, lies down. Hurrying only makes it look round. */
  var brushTimer = 0, brushLast = null, FAST = 14;      // FAST: room units a second
  function brushOn(hit, far, ms) {
    var s = stroke, p = s.p, t = trait(p), now = Date.now(), cat = p.def.species === "cat";
    if (p.token !== s.tk) { stroke = null; return; }       // called away
    if (s.away) return;
    if (hit.pet !== p) { p.hand = null; return; }
    p.hand = hit.at || null; p.part = hit.part;
    if (p.asleep) { if (!s.part) { s.part = "asleep"; strokeSay(p, "asleep"); } return; }
    if (far / Math.max(16, ms || 100) * 1000 > FAST) {
      if (now > s.nag) {
        s.nag = now + 3500; strokeSay(p, "look");
        if (!t.lazy && !p.perch && p.pose === "stand" && !reduce) { setPose(p, "shake"); p.timer = setTimeout(function () { if (stroke === s) setPose(p, "stand"); }, 900); }
      }
      return;
    }
    var gain = Math.min(far, 0.5) * (hit.part === "back" ? 1.4 : 1);
    s.all += gain; s.sum += gain; if (t.shy) warmer(p, gain * 0.06);
    p.drowsy = Math.min(1, s.all / 8);
    if (s.all > s.tufts) { s.tufts = s.all + 1.1; tuft(p); tuft(p); }
    if (s.stage === 0 && s.all > 0.3) {
      s.stage = 1;
      if (t.lazy && !p.perch) { setPose(p, "lie"); say("{n} lies down right under the brush.", p); }
      else { if (cat && hit.part === "back" && p.pose === "stand") setPose(p, "arch"); say(t.shy ? "{n} isn't sure about the brush yet." : "{n} leans into the brush.", p); }
    } else if (s.stage === 1 && s.all > 3) { s.stage = 2; say("{n} is getting dozy.", p); }
    else if (s.stage === 2 && s.all > 6.5 && !p.perch) {
      s.stage = 3;
      setPose(p, t.rolls ? "roll" : "lie"); say(t.rolls ? "{n} wags and rolls over." : "{n} lies down, content.", p);
    }
    if (t.dashes && !s.fled && s.all > 2.5 && !p.perch && !reduce) { flit(s); return; }
    if (s.all > 2 && !s.happy) { s.happy = true; cheer(p, "brush", t.lines.brush[0]); heartFx(p, 1); }
    if (s.sum > s.hearts) { s.hearts = s.sum + 3; heartFx(p, 1); }
  }
  // Holding still only goes so far: off for a moment, and back again.
  function flit(s) {
    var p = s.p, at = posNow(p), side = at.fx > 0.5 ? -1 : 1;
    s.fled = s.away = true; p.hand = null; p.drowsy = 0; say("{n} trots off for a moment.", p);
    walkTo(p, at.fx + side * 0.17, at.ft - 0.08, function () {
      p.timer = setTimeout(function () {
        if (p.token !== s.tk) return;
        walkTo(p, at.fx, at.ft, function () {
          if (p.token !== s.tk) return;
          if (stroke !== s) { p.stroked = false; release(p, s.tk); return; }       // the brush was put down meanwhile
          s.away = false; setPose(p, "stand"); say("{n} comes back for more.", p);
        }, { speed: 1.6 });
      }, 500);
    }, { speed: 1.8 });
  }
  function brushDone(s) {
    var p = s.p;
    if (s.away) return;                    // it lets itself go once it is back
    var down = p.pose === "lie" || p.pose === "roll";
    script(p, s.tk, [hold(p, p.pose, 900), function (next) { p.stroked = false; p.drowsy = 0; if (s.all > 6) heartFx(p, 2); next(); },
      hold(p, down ? "lie" : "sit", 1800), function () { release(p, s.tk, down ? "lie" : "sit"); }]);
  }
  function brushLift() { clearTimeout(brushTimer); brushLast = null; if (stroke && stroke.brush) endStroke(); }
  // The brush under a hand: wherever it passes over a pet, that pet is being brushed.
  function brushMove(hit, e) {
    var now = performance.now(), last = brushLast;
    brushLast = { x: e.clientX, y: e.clientY, t: now };
    if (!mine() || tool.kind !== "brush") return;
    if (!hit.pet || hit.thing) { if (stroke && stroke.brush) stroke.p.hand = null; return; }
    if (stroke && stroke.p !== hit.pet) { if (stroke.away) return; endStroke(); }
    if (!stroke) { startStroke(hit.pet, true); tool.who = hit.pet; lookAt("pet", hit.pet); last = null; }
    var near = last && now - last.t < 300;
    strokeOn(hit, near ? Math.sqrt(Math.pow(e.clientX - last.x, 2) + Math.pow(e.clientY - last.y, 2)) / (16 * U) : 0.05, near ? now - last.t : 100);
    clearTimeout(brushTimer); brushTimer = setTimeout(brushLift, 4000);
  }
  // Slow strokes from head to tail, played out without a hand: `n` of them, then `then`.
  function brushRun(p, n, then) {
    var i = 0;
    (function next() {
      if (!tool || tool.kind !== "brush" || tool.leaving || !stroke || stroke.p !== p) return;
      if (i >= n) { then(); return; }
      var k = (i % 10) / 9, low = p.pose === "lie" || p.pose === "roll";
      if (!stroke.away && (!reduce || !i)) moveTool(p.fx + p.dir * (0.045 - 0.1 * k), p.ft + 0.05, low ? 0.6 : 0.95, k ? 170 : 300, k ? 0 : 0.25);
      strokeOn({ pet: p, part: "back", at: view ? view.touch(p, "back") : null }, 0.24, 180);
      i++; auto(next, 180);
    })();
  }
  function actBrush(p) {
    take("brush", "auto", p);
    var t = tool, s = SPOTS.front, near = !p.perch && !p.moving && unitsApart(p, s) < 1.2, tk = engage(p), spot = near ? p : s;
    say("{n} sees the brush.", p); perk(p);
    makeRoom(p, spot.fx, spot.ft);
    approach(p, spot.fx, spot.ft, function () {
      if (p.token !== tk) return;
      if (tool !== t || t.leaving) { release(p, tk); return; }
      startStroke(p, true); brushRun(p, 50, goHome);
    }, { place: "front", speed: 1.4 });
    auto(goHome, 30000);
  }

  /* ---- the buttons: the same things, without dragging ---- */
  function actPet(p) { strokeHere(p, pick(trait(p).rolls ? [["head", "chin", "roll"], ["back", "roll"], ["rest", "roll"]] : [["head", "chin", "back"], ["back", "head"], ["chin", "rest", "roll"], p.def.species === "cat" ? ["head", "knead"] : ["rest", "roll"]])); }
  function strokeHere(p, parts) {
    if (tool && tool.kind === "brush") dropTool();
    if (!tool) { topic = "pet"; setButtons(); }
    var s = SPOTS.front, near = !p.perch && !p.moving && unitsApart(p, s) < 1.2, tk = engage(p), spot = near ? p : s;
    respond(p, "pet"); if (!tool) lookAt("pet", p);
    makeRoom(p, spot.fx, spot.ft);
    approach(p, spot.fx, spot.ft, function () {
      if (p.token !== tk) return;
      strokeFor(p, tk, parts);
    }, { place: "front", speed: 1.4 });
  }
  // Strokes a pet without a pointer, so the buttons get the same reactions as a hand does.
  function strokeFor(p, tk, parts) {
    script(p, tk, parts.map(function (part, i) {
      return function (next) {
        var on = part === "head" || part === "chin" ? part : "back";
        p.stroked = true; p.part = on;
        setPose(p, part === "rest" ? "lie" : part === "roll" || part === "knead" ? part : part === "back" && p.def.species === "cat" ? "arch" : part === "back" ? "happy" : "stand");
        p.hand = view ? view.touch(p, on) : null;
        strokeSay(p, part); heartFx(p, 1);
        if (!i) cheer(p, "pet", $("say").textContent);
        clearTimeout(p.timer); p.timer = setTimeout(next, 1700);
      };
    }).concat(function () { p.hand = null; farewell(p, tk, parts.length > 2 ? "long" : "good"); }));
  }
  function actPour(kind) {
    return function (p) {
      if (trait(p).lazy && p.asleep) setPose(p, "sit");      // supper is worth waking for
      if (!take(kind, "auto")) return;
      var to = PLACES[GOES[kind]];
      tell(kind === "scoop" ? "A scoop of food for the bowl." : "Fresh water for the bowl.");
      auto(function () { moveTool(to.fx + 0.03, to.ft, 0.6, 650, 0.3); }, reduce ? 0 : 350);
      auto(function () { pour(p); }, reduce ? 0 : 1020);
    };
  }
  // how: nothing, "soft" (rolled along the floor) or "far"
  function actBall(how) {
    return function (p) {
      take("ball", "auto", p);
      var lazy = trait(p).lazy, left = Math.random() < 0.5, to = how === "far" ? { fx: left ? 0.2 : 0.78, ft: 0.2 } : how === "soft" ? { fx: rand(0.4, 0.6), ft: rand(0.55, 0.7) } : { fx: rand(0.28, 0.74), ft: rand(0.3, 0.66) };
      if (lazy) {                             // to the easygoing one it rolls, to within reach
        var at = posNow(p), dx = (0.5 - at.fx) * SIZE.wide, dz = (0.7 - at.ft) * SIZE.deep, len = Math.sqrt(dx * dx + dz * dz) || 1;
        to = { fx: at.fx + dx / len * 1.4 / SIZE.wide, ft: at.ft + dz / len * 1.4 / SIZE.deep }; how = "soft";
        var start = { fx: at.fx + dx / len * 2.6 / SIZE.wide, ft: at.ft + dz / len * 2.6 / SIZE.deep };
      }
      if (how === "soft") auto(function () { var from = lazy ? inRoom(start) : { fx: left ? 0.34 : 0.68, ft: 0.6 }; moveTool(from.fx, from.ft, 0.12, 400); }, 250);
      auto(function () { throwBall(to, p, how === "far" ? 0.7 : undefined); }, reduce ? 0 : how === "soft" ? 720 : 450);
    };
  }
  // how: nothing, "low" or "high"
  function actWand(how) {
    return function (p) {
      if (tool && tool.kind === "wand" && !how) { goHome(); return; }
      if (tool && tool.kind === "wand" && !tool.leaving) { autoTimers.forEach(clearTimeout); autoTimers = []; clearTimeout(toolTimer); tool.mode = "auto"; hand = null; }
      else take("wand", "auto", p);
      var low = 0.4, high = 1.35, hs = how === "low" ? [low, low, low, low, low] : how === "high" ? [high, high, 1.5, high, high] : [low, low, low, high, low];
      var spots = [[0.45, 0.6], [0.6, 0.54], [0.4, 0.66], [0.42, 0.62], [0.55, 0.6]];
      if (trait(p).lazy) {                    // waved close by, where a paw can reach
        var at = posNow(p), x = at.fx + (at.fx > 0.5 ? -0.12 : 0.12), y = Math.min(0.9, at.ft + 0.04);
        spots = [[x, y], [x + 0.03, y - 0.04], [x - 0.02, y + 0.03], [x, y], [x + 0.02, y]];
      }
      spots.forEach(function (s, i) {
        auto(function () { moveTool(s[0], s[1], hs[i], 900); }, reduce && !i ? 0 : 300 + i * 2900);
      });
      auto(goHome, 15500);
    };
  }
  function actTreat(p) {
    take("treat", "auto", p);
    var s = !p.perch && unitsApart(p, SPOTS.front) < 1.2 ? p : SPOTS.front, side = s === p ? p.dir : p.fx > s.fx ? -1 : 1;
    tool.wait = true;
    if (s !== p) { makeRoom(p, s.fx, s.ft); approach(p, s.fx, s.ft, function () { if (p.coax) { setPose(p, "sit"); setDir(p, side); } }, { speed: 1.6 }); }
    auto(function () { moveTool(s.fx + side * 0.078, s.ft + 0.09, 1.02, 700, 0.25); }, reduce ? 0 : 250);
    auto(function () { tool.wait = false; }, reduce ? 0 : 1000);
  }
  function actPart(part) { return function (p) { strokeHere(p, [part]); }; }
  var ACTS = {
    pet: actPet, food: actPour("scoop"), water: actPour("jug"), ball: actBall(), wand: actWand(),
    brush: actBrush, treat: actTreat, head: actPart("head"), chin: actPart("chin"), back: actPart("back"), soft: actBall("soft"), far: actBall("far"), low: actWand("low"), high: actWand("high")
  };

  /* ---------- hands: dragging, tapping and stroking in the room ----------
     Every item works two ways: drag it where it goes, or tap it and then tap where it goes. */
  var PICK = { scoop: "scoop", jug: "jug", ball: "ball", loose: "ball", wand: "wand", brush: "brush" };
  var grab = null;
  // The flat room's answer to the 3D room's probe(): what is under the pointer, and where in the room that is.
  function flatProbe(e) {
    var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / W, y = e.clientY - r.top, el = document.elementFromPoint(e.clientX, e.clientY);
    var hit = { fx: Math.max(0, Math.min(1, backAcross(x * W))), ft: Math.max(0.05, Math.min(1, (y + 6 * U - floorTop) / floorH)), h: Math.max(0.35, (floorTop - y) / (16 * U)) };
    if (!el || !stage.contains(el)) return hit;
    var pet = el.closest(".pet"), thing = el.closest("[data-thing]");
    if (pet) {                              // things to pick up win over a pet that happens to be in front of them
      var under = document.elementsFromPoint(e.clientX, e.clientY).map(function (x) { return x.closest(".bin, .jug, .bowl, .basket [data-thing], .ball"); }).filter(Boolean)[0];
      if (under && !(stroke || grab && grab.kind === "pet")) { pet = null; thing = under; }
    }
    if (pet) {
      hit.pet = byId(pet.dataset.id); var b = pet.getBoundingClientRect(), along = (e.clientX - b.left) / b.width;
      hit.part = (hit.pet.dir > 0 ? along > 0.62 : along < 0.38) ? "head" : "back";
    } else if (thing) hit.thing = thing.dataset.thing;
    return hit;
  }
  function probe(e) { return view ? view.probe(e) : flatProbe(e); }
  function mine() { return tool && !tool.leaving && !tool.pouring && !tool.eaten && tool.mode !== "auto"; }      // in the visitor's own hand
  function aimTool(hit) {
    if (!mine()) return;
    var t = tool, fx = hit.fx, ft = hit.ft, h = hit.h, now = performance.now();
    if (t.kind === "scoop") {               // held out to a pet for a moment instead of the bowl
      if (!hit.pet || hit.thing) t.near = null;
      else if (!t.near || t.near.p !== hit.pet) t.near = { p: hit.pet, at: now };
      else if (grab && now - t.near.at > 450) { if (offer(hit.pet)) return; t.near.at = 1e12; }
    }
    if (t.kind === "treat" && hit.pet && hit.pet === t.who && !t.who.moving) {       // over the pet itself: in front of its nose
      fx = t.who.fx + t.who.dir * 0.078; ft = t.who.ft + 0.09; h = hit.at ? Math.max(0.6, Math.min(1.35, hit.at.y)) : 0.9;
    }
    if (t.kind === "brush" && hit.pet && hit.at) {       // resting on the coat
      fx = hit.at.x / SIZE.wide + 0.5; ft = (hit.at.z - SIZE.back) / SIZE.deep + 0.04; h = hit.at.y + 0.1;
    }
    moveTool(fx, ft, h, 0);
    if (t.kind === "ball") { var f = grab && flick(); t.aim = f ? inRoom(f.to) : inRoom(hit); }
  }
  // Where a flick of the hand sends the ball, worked out on the screen so that a gliding camera makes no difference.
  function flick() {
    var a = grab.trail[0], b = grab.trail[grab.trail.length - 1];
    if (!a || performance.now() - b.t > 90) return null;
    var dt = Math.max(16, b.t - a.t), vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt, fast = Math.sqrt(vx * vx + vy * vy) * 1000 / W;       // in room widths a second
    if (fast < 0.3) return null;
    var r = stage.getBoundingClientRect(), x = Math.max(r.left + 4, Math.min(r.right - 4, b.x + vx * 260)), y = Math.max(r.top + 4, Math.min(r.bottom - 4, b.y + vy * 260));
    return { to: probe({ clientX: x, clientY: y, target: stage }), power: Math.min(1, fast / 3) };
  }
  // The camera may be moving while something is in hand, so the thing is kept under the pointer all the time.
  var hand = null;
  function keepHold() { if (hand && !paused && mine()) aimTool(probe(hand)); }
  function useTool(hit, dragged, fromHome) {
    if (!mine()) return;
    var kind = tool.kind, goal = GOES[kind], f;
    if (kind === "brush") {
      var onIt = hit.thing === "brush" || hit.thing === "ball" || hit.thing === "wand";
      if (dragged && fromHome || !dragged && onIt) goHome();
      else if (!dragged && hit.pet) {          // tapped: a few gentle strokes where it is
        var p = hit.pet; aimTool(hit);
        if (!stroke || stroke.p !== p) { brushLift(); startStroke(p, true); tool.who = p; lookAt("pet", p); }
        autoTimers.forEach(clearTimeout); autoTimers = []; brushRun(p, 14, brushLift); restTool();
      } else { if (!dragged) moveTool(hit.fx, hit.ft, hit.h, 350); restTool(); }
    } else if (goal) {
      if (hit.thing === goal || unitsApart(hit, PLACES[goal]) < 1) pour();
      else if (kind === "scoop" && hit.pet) { if (!offer(hit.pet) && dragged) goHome(); }
      else goHome();
    } else if (kind === "ball") {
      f = dragged && flick();
      if (f) throwBall(f.to, null, f.power);
      else if (hit.thing === "ball" || hit.thing === "wand") goHome();
      else throwBall(dragged ? { fx: hit.fx, ft: hit.ft + 0.08 } : hit);         // let go gently, it drops and rolls a little
    } else if (kind === "treat") {
      if (hit.thing === "scoop") goHome(); else { aimTool(hit); restTool(); }
    } else if (dragged || hit.thing === "ball" || hit.thing === "wand") goHome();
    else { moveTool(hit.fx, hit.ft, hit.h, 350); restTool(); }
  }
  function handDown(e) {
    if (!e.isPrimary || e.button > 0) return;
    var hit = probe(e), busy = tool && !mine();
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, hit: hit, trail: [], kind: "look" };
    if (tool && !busy) grab.kind = "held";
    else if (PICK[hit.thing] && !(tool && tool.pouring)) { if (take(PICK[hit.thing], "tap")) { grab.kind = "take"; } }
    else if (hit.pet) grab.kind = "pet";
    else if (view) view.look();
  }
  function handMove(e) {
    if (!grab) {                                                   // an item picked up with a tap follows the mouse
      if (tool && tool.mode === "tap" && e.pointerType === "mouse") {
        hand = stage.contains(e.target) ? { clientX: e.clientX, clientY: e.clientY, target: e.target } : null;
        if (hand) { var over = probe(e); aimTool(over); brushMove(over, e); restTool(); }
      }
      return;
    }
    if (e.pointerId !== grab.id) return;
    var dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!grab.moved && Math.sqrt(dx * dx + dy * dy) > 8) { grab.moved = true; if (grab.kind === "pet") startStroke(grab.hit.pet); }
    if (!grab.moved) return;
    if (grab.kind === "look") { if (view) view.look(dx, dy, e.pointerType === "mouse"); return; }
    var hit = probe(e), now = performance.now();
    if (grab.kind === "pet") {
      if (stroke) strokeOn(hit, Math.sqrt(Math.pow(e.clientX - grab.lx, 2) + Math.pow(e.clientY - grab.ly, 2)) / (16 * U));
      grab.lx = e.clientX; grab.ly = e.clientY; return;
    }
    grab.trail.push({ t: now, x: e.clientX, y: e.clientY });
    while (grab.trail.length > 1 && now - grab.trail[0].t > 110) grab.trail.shift();
    hand = { clientX: e.clientX, clientY: e.clientY, target: e.target };
    aimTool(hit); brushMove(hit, e); restTool();
  }
  function handUp(e) {
    if (!grab || e.pointerId !== grab.id) return;
    var g = grab, hit = probe(e);
    if (e.pointerType !== "mouse") hand = null;
    if (g.kind === "pet") { if (g.moved) endStroke(); else TAPS.pet(g.hit.pet); }
    else if (g.kind === "take") {
      if (g.moved) useTool(hit, true, true);
    } else if (g.kind === "held") useTool(hit, g.moved);
    else if (!g.moved && TAPS[g.hit.thing]) TAPS[g.hit.thing]();
    else if (!g.moved && !g.hit.thing) lookAt("room");
    if (tool && !tool.leaving && GOES[tool.kind]) lookAt("food");
    grab = null;
  }
  function handOff(e) {
    if (!grab || (e && e.pointerId !== grab.id)) return;
    if (grab.kind === "pet") endStroke(); else if (grab.kind !== "look") goHome();
    grab = hand = null;
  }

  /* ---------- scrapbook ---------- */
  function renderScrapbook() {
    var ul = $("scrap"); ul.innerHTML = "";
    SCRAPBOOK.forEach(function (name) {
      if (state.found.indexOf(name) < 0) return;
      var li = document.createElement("li"); li.textContent = name; ul.appendChild(li);
    });
    if (view) view.finds();
  }

  /* ---------- quiet secrets: nothing here is listed, counted or tracked ---------- */
  var windowTaps = [];
  var TAPS = {
    pet: function (p) {
      var now = Date.now();
      if (p !== sel || focus.mode === "room") choose(p.def.id);
      else if (!p.busy) ACTS.pet(p);
      p.taps = p.taps.filter(function (x) { return now - x < 3000; }); p.taps.push(now);
      if (p.taps.length >= 5 && !reduce) { p.taps = []; spin(p); }
    },
    window: function () {
      var n = Date.now();
      windowTaps = windowTaps.filter(function (x) { return n - x < 4000; }); windowTaps.push(n);
      if (windowTaps.length < 3) return;
      windowTaps = [];
      if (view) view.bird();
      else { var b = $("bird"); b.classList.remove("fly"); void b.offsetWidth; b.classList.add("fly"); }
      note(addFind(WINDOW_FIND) ? "A bird flew past and left a feather on the sill." : "A bird flew past the window.");
    },
    plant: function () {
      if (view) view.leaf();
      else {
        var lf = document.createElement("span"); lf.className = "float-leaf";
        lf.style.left = Math.round(W * 0.74) + "px"; lf.style.top = Math.round(H * 0.3) + "px";
        $("fx").appendChild(lf); setTimeout(function () { if (lf.parentNode) lf.parentNode.removeChild(lf); }, 1900);
      }
      if (addFind("a very small leaf")) note("A leaf drifted down from the plant.");
    },
    lamp: function () {
      var lit = view ? view.lampLit() : room.dataset.lamp === "on";
      room.dataset.lamp = lit ? "off" : "on";
      if (view) view.refresh();
    },
    bed: function () {
      var p = sel, other = pets.filter(function (o) { return o !== p && o.place === "bed"; })[0];
      if (other) { note(other.def.name + " has the bed just now."); return; }
      var tk = engage(p);
      goPlace(p, "bed", function () {
        if (p.token !== tk) return;
        sleep(p); p.busy = false; p.nextAt = Date.now() + rand(40000, 70000);
        note(p.def.name + " is having a nap.");
      });
    }
  };
  function spin(p) {
    var i = 0, iv = setInterval(function () { setDir(p, -p.dir); if (++i >= 6) clearInterval(iv); }, 160);
  }

  /* ---------- time of day (St. Louis), season ---------- */
  var MIN = 60 * 1000, DAY = 24 * 60 * MIN;
  // St. Louis sunrise and sunset (ms) for the solar day nearest `now`, from the standard sunrise equation.
  // Worked out here rather than fetched, so the window is right even when the weather is unavailable.
  function sunTimes(now) {
    var rad = Math.PI / 180, lat = 38.627 * rad, west = 90.199 / 360, J2000 = Date.UTC(2000, 0, 1, 12);
    var n = Math.round((now - J2000) / DAY - west) + west;              // days since J2000 at local solar noon
    var M = (357.5291 + 0.98560028 * n) * rad;                           // the sun's mean anomaly
    var L = M + (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M) + 282.9372) * rad;
    var noon = J2000 + (n + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L)) * DAY;
    var dec = Math.asin(Math.sin(L) * Math.sin(23.44 * rad));
    var half = Math.acos((Math.sin(-0.833 * rad) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec)));
    return { rise: noon - half / (2 * Math.PI) * DAY, set: noon + half / (2 * Math.PI) * DAY };
  }
  // The view outside: low orange sun around sunrise and sunset, dark after that.
  function skyNow() {
    var now = Date.now(), sun = sunTimes(now);
    if (now < sun.rise - 20 * MIN || now > sun.set + 20 * MIN) return "night";
    return now < sun.rise + 30 * MIN || now > sun.set - 45 * MIN ? "dusk" : "day";
  }
  // The room indoors: evening starts an hour before sunset and lasts until at least 8 PM.
  function periodNow() {
    var h;
    try { h = parseInt(new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", hourCycle: "h23" }).format(new Date()), 10) % 24; } catch (e) { h = new Date().getHours(); }
    if (isNaN(h)) h = new Date().getHours();
    if (h < 6) return "night";
    if (h < 10) return "morning";
    var now = Date.now(), set = sunTimes(now).set;
    if (now < set - 60 * MIN) return "day";
    return h < 20 || now < set + 20 * MIN ? "evening" : "night";
  }
  var weather = null;
  function applyRoom() {
    room.dataset.period = periodNow();
    room.dataset.sky = skyNow();
    if (view) view.refresh();
  }
  // Tiny seasonal details from the visitor's own calendar date.
  function applySeason() {
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    room.dataset.season = m >= 3 && m <= 5 ? "spring" : m >= 6 && m <= 8 ? "summer" : m >= 9 && m <= 11 ? "autumn" : "winter";
    var ev = "";
    if (m === 10 && day >= 24) ev = "halloween";
    else if (m === 12 || (m === 1 && day <= 6)) ev = "lights";
    else if (m === 4 || m === 5) ev = "flowers";
    else if ((m === 9 && day >= 22) || m === 10 || m === 11) ev = "leaves";
    room.dataset.event = ev;
    if (view) view.refresh();
  }

  /* ---------- St. Louis weather (Open-Meteo, no key, no geolocation) ---------- */
  var URL_WX = "https://api.open-meteo.com/v1/forecast?latitude=38.627&longitude=-90.199&current=temperature_2m,weather_code,cloud_cover&temperature_unit=fahrenheit&timezone=America%2FChicago";
  var TTL = 30 * 60 * 1000, STALE = 12 * 60 * 60 * 1000;
  function validWx(w) {
    return !!w && typeof w === "object" && isFinite(w.code) && w.code >= 0 && w.code <= 99 && isFinite(w.temp) && w.temp > -60 && w.temp < 140 &&
      isFinite(w.cloud) && w.cloud >= 0 && w.cloud <= 100;
  }
  function readCache() {
    try { var w = JSON.parse(localStorage.getItem(WKEY)); return validWx(w) && isFinite(w.t) ? w : null; } catch (e) { return null; }
  }
  function classify(code) {
    if (code <= 1) return ["clear", code ? "Mostly clear" : "Clear"];
    if (code === 2) return ["partly", "Partly cloudy"];
    if (code === 3) return ["cloudy", "Cloudy"];
    if (code === 45 || code === 48) return ["fog", "Fog"];
    if (code >= 51 && code <= 57) return ["rain", "Drizzle"];
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return ["rain", "Rain"];
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ["snow", "Snow"];
    if (code >= 95) return ["storm", "Thunderstorms"];
    return ["cloudy", "Cloudy"];
  }
  function showWeather(w) {
    weather = w;
    var c = classify(w.code);
    room.dataset.wx = c[0];
    if (view) view.refresh();
    $("wx-line").textContent = "St. Louis · " + Math.round(w.temp) + "°F · " + c[1];
  }
  function weatherFailed() { if (!weather) $("wx-line").textContent = "Weather unavailable"; }
  function loadWeather() {
    var c = readCache(), now = Date.now();
    if (c && now - c.t >= 0 && now - c.t < TTL) { showWeather(c); return; }
    var fallback = function () { if (c && now - c.t >= 0 && now - c.t < STALE) showWeather(c); else weatherFailed(); };
    if (typeof fetch !== "function" || navigator.onLine === false) { fallback(); return; }
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
    fetch(URL_WX, { signal: ctl ? ctl.signal : undefined, referrerPolicy: "no-referrer" })
      .then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
      .then(function (j) {
        var k = j && j.current;
        var w = k && { t: Date.now(), code: Number(k.weather_code), temp: Number(k.temperature_2m), cloud: Number(k.cloud_cover) };
        if (!validWx(w)) throw new Error("bad");
        try { localStorage.setItem(WKEY, JSON.stringify(w)); } catch (e) {}
        showWeather(w);
      })
      .catch(fallback)
      .then(function () { clearTimeout(to); });
  }

  /* ---------- pause when not visible ---------- */
  var onScreen = true;
  function updatePaused() {
    paused = document.hidden || !onScreen;
    room.classList.toggle("paused", paused);
  }

  /* ---------- the 3D room ---------- */
  // room3d.js draws the same room in 3D over the flat one, which keeps running underneath and stays as the
  // fallback. If 3D can't start (no WebGL, blocked, data saver) the flat room is simply shown.
  // Whoever greets is pleased to see the visitor, once the room is showing.
  function greet() {
    pets.forEach(function (p) {
      if (!trait(p).greets || p.busy || p.moving || p.asleep || tool || focus.mode !== "room") return;
      perk(p); say("{n} is so happy you came.", p); p.nextAt = Date.now() + 20000;
      if (!reduce) { hop(p, 1000); p.timer = setTimeout(function () { settle(p, "sit"); }, 1400); }
    });
  }
  function open3d() {
    var data = navigator.connection && navigator.connection.saveData;
    if (data || !window.WebGL2RenderingContext) return Promise.resolve();
    room.classList.add("opening");
    var show = function () { room.classList.remove("opening"); };
    var late = setTimeout(show, 6000);
    return import("/pets/room3d.js" + VERSION).then(function (m) {
      return m.start({
        stage: stage, room: room, pets: pets, taps: TAPS, sunTimes: sunTimes,
        selected: function () { return sel; }, ball: function () { return ballAt; }, tool: toolNow, bowl: bowl, places: PLACES, size: SIZE, perches: PERCHES, focus: function () { return focus; },
        paused: function () { return paused; }, reduce: function () { return reduce; },
        found: function () { return state.found; }, gold: goldOf,
        portrait: function (id, picture) {  // buttons show the 3D pets too
          var old = document.querySelector('#chips [data-id="' + id + '"] .px');
          if (old) { picture.className = "face"; picture.setAttribute("aria-hidden", "true"); old.replaceWith(picture); }
        },
        lost: function () { view = null; pets.forEach(function (p) { if (p.perch && perchNames(p).indexOf(p.perch) < 0) { p.perch = p.place = ""; } }); drawBall(); room.classList.remove("is-3d"); }
      });
    }).then(function (v) { view = v; view.finds(); room.classList.add("is-3d"); }).catch(function () {}).then(function () { clearTimeout(late); show(); });
  }

  /* ---------- go ---------- */
  function init() {
    measure(); applySeason(); applyRoom();
    renderChips(); buildPets(); renderScrapbook();
    state.visits = Math.min(MAX_VISITS, state.visits + 1); state.last = Date.now();
    select(state.sel || "jack");
    app.hidden = false;
    measure(); pets.forEach(jump);

    showBowls(); drawHeld();
    stage.addEventListener("pointerdown", handDown);
    window.addEventListener("pointermove", handMove);
    window.addEventListener("pointerup", handUp);
    window.addEventListener("pointercancel", handOff);
    // On touch screens the page still scrolls from the room, except while a finger has hold of something.
    stage.addEventListener("touchstart", function (e) { if (grab && grab.kind !== "look" && e.cancelable) e.preventDefault(); }, { passive: false });
    document.addEventListener("keydown", function (e) {
      touchedAt = Date.now();
      if (e.key !== "Escape") return;
      if (grab) handOff(); else if (tool && !tool.leaving) goHome(); else lookAt("room");
    });
    stage.addEventListener("pointermove", function (e) {
      touchedAt = Date.now();
      if (view || reduce) return;             // the 3D pets watch the hand by themselves; in the flat room the keen one turns to it
      pets.forEach(function (p) {
        if (!trait(p).seeks || p.busy || p.moving || p.asleep) return;
        var b = p.el.getBoundingClientRect(); setDir(p, e.clientX > (b.left + b.right) / 2 ? 1 : -1);
      });
    });
    $("coat").addEventListener("click", function () {
      var id = sel.def.id; if (!state.gold[id]) return;
      state.gold[id] = state.gold[id] === "gold" ? "natural" : "gold"; sel.goldAt = 0; save(); renderGold();
      tell(sel.def.name + (state.gold[id] === "gold" ? " is golden." : " has the natural coat on."));
    });
    $("whole").addEventListener("click", function () { if (tool) goHome(); lookAt("room"); });
    $("actions").parentNode.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (b && ACTS[b.dataset.act]) ACTS[b.dataset.act](sel);
    });
    $("reset").addEventListener("click", function () {
      if (!window.confirm("Reset saved pet data? Hearts and scrapbook finds will be cleared.")) return;
      try { localStorage.removeItem(KEY); } catch (e) {}
      goldUntil = 0; dropTool(); state = load(); renderScrapbook(); select("jack");
    });

    if (typeof ResizeObserver === "function") new ResizeObserver(function () { measure(); pets.forEach(jump); drawHeld(); drawBall(); }).observe(stage);
    else window.addEventListener("resize", function () { measure(); pets.forEach(jump); });
    if (typeof IntersectionObserver === "function") new IntersectionObserver(function (en) { onScreen = en[en.length - 1].isIntersecting; updatePaused(); }).observe(stage);
    document.addEventListener("visibilitychange", function () { updatePaused(); if (document.hidden) { handOff(); goHome(); } });
    window.addEventListener("blur", function () { handOff(); });
    if (mq.addEventListener) mq.addEventListener("change", function () {
      reduce = mq.matches;
      if (reduce) { dropTool(); pets.forEach(function (p) { if (p.moving || p.busy) { stop(p); putAway(p); p.token++; p.busy = false; setPose(p, "sit"); } }); }
    });

    setInterval(tick, 1500); setInterval(calmDown, 500); setInterval(keepHold, 40);
    setInterval(applyRoom, 60000);
    loadWeather();
    open3d().then(greet);
    setInterval(function () { if (!paused) loadWeather(); }, TTL);
    window.addEventListener("online", loadWeather);
  }
  init();
})();
