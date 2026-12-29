/* The pets' living room: what the pets do, and what visitors can do with them. Plain JavaScript, no backend.
   Visitors' data lives only in their own browser (localStorage).

   To change a pet's photo: replace /assets/pets/photos/<name>.jpg (square, no location data) or set `photo` below.
   To change a pet's pixel art, edit/replace /assets/pets/<name>.svg (8 frames of 32x24, two rows: right, left). */
(function () {
  "use strict";
  // The ?v= number on this file in index.html, passed on so the 3D files are never an old copy.
  var VERSION = document.currentScript ? new URL(document.currentScript.src).search : "";

  var PETS = [
    { id: "jack",     name: "Jack",     kind: "Chihuahua", species: "dog", photo: "/assets/pets/photos/jack.jpg" },
    { id: "albert",   name: "Albert",   kind: "Cat",       species: "cat", photo: "/assets/pets/photos/albert.jpg" },
    { id: "elda",     name: "Elda",     kind: "Cat",       species: "cat", photo: "/assets/pets/photos/elda.jpg" },
    { id: "svetlana", name: "Svetlana", kind: "Cat",       species: "cat", photo: "/assets/pets/photos/svetlana.jpg" }
  ];
  var SISTERS = ["elda", "svetlana"];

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
    dog: { pet: ["{n} wags and wags.", "{n} leans into your hand."], feed: ["Crunch.", "{n} finished that in no time."], drink: ["Lap, lap, lap.", "{n} had a good long drink."], play: ["{n} catches up with the ball.", "{n} pounces on it."] },
    cat: { pet: ["{n} leans in.", "{n} starts purring."], feed: ["Crunch.", "{n} finished that in no time."], drink: ["Lap, lap, lap.", "{n} had a good long drink."], play: ["{n} creeps up on the ball.", "{n} lines up a pounce."] }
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
    treeHigh: { fx: 0.93, ft: 0.2,  x: 4.75,  y: 1.85,  z: -1.85, face: -1.2,  text: "{n} climbed to the top of the cat tree." }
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
    var out = { pets: {}, found: [], last: 0, sel: "", visits: 0 };
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (!s || typeof s !== "object" || Array.isArray(s)) return out;
      var saved = (s.pets && typeof s.pets === "object" && !Array.isArray(s.pets)) ? s.pets : {};
      Object.keys(saved).forEach(function (k) {
        var id = RENAMED[k] || k;
        if (PETS.some(function (p) { return p.id === id; })) out.pets[id] = Math.max(out.pets[id] || 0, clamp(saved[k], 0, MAX_HEARTS));
      });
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
    room.dataset.focus = mode; out.hidden = mode === "room";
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
    U = Math.max(2, Math.round(W / 128));
    floorTop = H * 0.52; floorH = H * 0.48;
    stage.style.setProperty("--u", U);
  }
  function footY(p) { return floorTop + p.ft * floorH; }
  function place(p) {
    var x = Math.max(0, Math.min(W - 32 * U, p.fx * W - 16 * U));
    var y = footY(p) - 22 * U;
    p.el.style.transform = "translate3d(" + Math.round(x) + "px," + Math.round(y) + "px,0)";
  }
  function setZ(p) { p.el.style.zIndex = 10 + Math.round(footY(p)); }
  function jump(p) { p.el.style.transitionDuration = "0s"; place(p); setZ(p); }

  /* ---------- pets ---------- */
  // Poses only the 3D pets have, and the nearest pixel one for the flat room.
  var FLAT = { arch: "happy", reach: "happy", pounce: "happy", stalk: "lie", roll: "lie", groom: "sit", yawn: "sit", scratch: "sit", shake: "stand", beg: "happy", knead: "sit" };
  function setPose(p, pose) {
    p.pose = pose;
    p.px.dataset.pose = FLAT[pose] || pose;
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
                moving: false, busy: false, nextAt: Date.now() + rand(3000, 12000), timer: 0, token: 0, taps: [] };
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
    clearTimeout(p.timer);
    if (p.moving && p.walk) { var at = posNow(p); p.fx = at.fx; p.ft = at.ft; jump(p); }
    p.moving = false;
  }

  // how: { speed: times walking pace, ms: exact time to take, pose: what it looks like on the way, place: the name of the spot it is claiming }
  function walkTo(p, fx, ft, done, how) {
    how = how || {};
    clearTimeout(p.timer); p.place = how.place || "";
    if (p.perch) {                          // jump down first
      p.perch = ""; p.walk = null; p.moving = true;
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
    var dur = how.ms ? how.ms / 1000 : Math.max(0.5 / (how.speed || 1), dist / (1.25 * (how.speed || 1)));
    p.walk = { fx: from.fx, ft: from.ft, at: performance.now(), ms: dur * 1000 };
    p.moving = true; setPose(p, how.pose || "walk");
    p.el.style.transitionDuration = dur.toFixed(2) + "s";
    var now = p.el.getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
    p.el.style.zIndex = 10 + Math.round(Math.max(footY(p), now));
    place(p);
    p.timer = setTimeout(function () { p.moving = false; setZ(p); if (done) done(); }, dur * 1000 + 40);
  }

  // A clear bit of floor in the open middle of the room.
  function freeSpot(p) {
    var best = null;
    for (var i = 0; i < 12; i++) {
      best = { fx: rand(0.36, 0.66), ft: rand(0.42, 0.8) };
      if (pets.every(function (o) { return o === p || o.perch || unitsApart(best, o) > 1.7; })) break;
    }
    return best;
  }
  function perchNames(p) { return p.def.species !== "cat" ? [] : view ? Object.keys(PERCHES) : ["treeLow", "treeHigh"]; }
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
    var clear = free.filter(function (n) { return !inTheWay(p, where(n)); }), name = pick(clear.length ? clear : free);
    if (name) goPlace(p, name);
  }
  function goPlace(p, name, then) {
    var s = where(name), up = !!PERCHES[name];
    walkTo(p, s.fx, s.ft, function () {
      settle(p, up ? "sit" : s.pose, up ? 1 : s.dir);
      if (up) {
        p.perch = name; place(p); p.nextAt = Date.now() + rand(20000, 45000);
        var pals = name.indexOf("tree") === 0 && SISTERS.indexOf(p.def.id) >= 0 && pets.some(function (o) { return o !== p && o.perch.indexOf("tree") === 0 && SISTERS.indexOf(o.def.id) >= 0; });
        note(pals ? "Elda and Svetlana are sharing the cat tree." : s.text.replace("{n}", p.def.name));
      }
      if (then) then();
    }, { place: name });
  }
  // Leaves the middle to the chosen pet.
  function retire(p) {
    if (p === sel || p.busy || p.moving || p.place && p.place !== "front") return;
    if (p.asleep) act(p, "yawn", 1300, function () { goEdge(p); }); else goEdge(p);
  }
  // The chosen pet comes to the front of the rug.
  function comeForward(p) {
    var s = SPOTS.front;
    if (p.busy || p.asleep || (!p.perch && unitsApart(p, s) < 0.9)) return;
    makeRoom(p, s.fx, s.ft); p.nextAt = Date.now() + rand(9000, 15000);
    walkTo(p, s.fx, s.ft, function () { settle(p, "sit"); }, { place: "front", speed: 1.4 });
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
    p.nextAt = now + (Math.random() < 0.3 ? rand(20000, 40000) : rand(7000, 18000));
    if (p.asleep) { act(p, "yawn", 1500); return; }          // wake up on their own schedule
    var night = periodNow() === "night", cat = p.def.species === "cat", mine = p === sel && focus.mode !== "room";
    var still = now > roamAt && !pets.some(function (o) { return o.moving; });     // one pet on the move at a time
    if (p !== sel && (!p.place || p.place === "front")) { if (still) { roamAt = now + 6000; retire(p); } else p.nextAt = now + 2000; return; }
    var roams = still && !mine && !tool, open = roams && focus.mode === "room";
    var table = [["nothing", 3], ["sit", 2], ["lie", night ? 3 : 2], ["look", p.perch ? 0 : 1.5],
                 ["groom", cat ? 2.5 : 0], ["knead", cat && !p.perch ? 0.8 : 0], ["scratch", p.perch ? 0 : cat ? 0.5 : 1.5], ["yawn", night ? 2 : 1], ["shake", p.perch ? 0 : cat ? 0.2 : 0.7],
                 ["sleep", mine ? 0 : night ? 5 : 1.2], ["move", roams ? (night ? 1.5 : 3) : 0],
                 ["snack", open && helpings() > 0 && seatFree("food", 0) ? 2 : 0], ["drink", open && seatFree("water", 0) ? 0.5 : 0]];
    var total = table.reduce(function (a, r) { return a + r[1]; }, 0), roll = Math.random() * total, what = "nothing";
    for (var i = 0; i < table.length; i++) { roll -= table[i][1]; if (roll <= 0) { what = table[i][0]; break; } }

    if (what === "sit" || what === "lie") setPose(p, what);
    else if (what === "look") setDir(p, -p.dir);
    else if (IDLE[what]) act(p, what, IDLE[what]);
    else if (what === "sleep") {
      p.nextAt = now + rand(40000, 90000);
      if (p !== sel && still && !tool && !taken(p, "bed") && !inTheWay(p, SPOTS.bed) && Math.random() < 0.5) { roamAt = now + 6000; goPlace(p, "bed", function () { sleep(p); }); }
      else sleep(p);
    } else if (what === "move") {
      roamAt = now + 6000;
      if (p !== sel) goEdge(p);
      else { var s = freeSpot(p); walkTo(p, s.fx, s.ft, function () { settle(p); }, { place: "front" }); }
    } else if (what === "snack") meal(p, "food", 0);
    else if (what === "drink") meal(p, "water", 0);
  }
  var IDLE = { groom: 5200, knead: 4200, scratch: 2400, yawn: 1600, shake: 1100 };

  function tick() {
    if (paused || reduce) return;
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
      b.innerHTML = '<span class="px ' + def.id + '" data-pose="stand" aria-hidden="true"></span><span></span>';
      b.lastChild.textContent = def.name;
      b.addEventListener("click", function () { choose(def.id); });
      box.appendChild(b);
    });
  }
  function renderHearts() {
    var a = state.pets[sel.def.id] || 0, html = "";
    for (var i = 0; i < MAX_HEARTS; i++) html += HEART.replace("HC", i < a ? "heart on" : "heart");
    $("hearts").innerHTML = html;
    $("hearts").setAttribute("aria-label", sel.def.name + " happiness: " + a + " of " + MAX_HEARTS);
  }
  // Chosen by the visitor: the camera goes to the pet, unless something is in hand.
  function choose(id) {
    var old = sel;
    select(id);
    if (tool) return;
    lookAt("pet", sel);
    if (old !== sel) retire(old);
    if (sel.asleep) $("say").textContent = sel.def.name + " is asleep."; else comeForward(sel);
  }
  function select(id) {
    sel = byId(id);
    pets.forEach(function (p) { p.el.classList.toggle("sel", p === sel); });
    Array.prototype.forEach.call($("chips").children, function (b) { b.setAttribute("aria-pressed", b.dataset.id === sel.def.id ? "true" : "false"); });
    var n = sel.def.name;
    $("who").textContent = n; $("kind").textContent = sel.def.kind;
    var labels = { pet: "Pet " + n, food: "Food: pour a scoop for " + n, water: "Water: top up the bowl for " + n, ball: "Ball: throw it for " + n };
    Array.prototype.forEach.call($("actions").children, function (b) { if (labels[b.dataset.act]) b.setAttribute("aria-label", labels[b.dataset.act]); });
    setButtons();
    $("say").textContent = "";
    var ph = $("photo");
    if (sel.def.photo) { ph.src = sel.def.photo; ph.alt = "Photo of " + n; ph.hidden = false; } else { ph.hidden = true; ph.removeAttribute("src"); }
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
        svg.style.left = Math.round(p.fx * W - 10 + (i - 1) * 16) + "px";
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
    if (ballUser === p) { ballUser = null; if (ballAt.carry) rollBall(null, posNow(p), 0); restBall(); }
    p.meal = ""; p.hunt = null; p.stroked = false; p.hand = null;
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
    $("say").textContent = (line || pick(LINES[p.def.species][kind])).replace("{n}", n) + maybeFind(p);
    if (Math.random() < 0.08) { var ev = pick(EVENTS); note(ev.text); if (ev.find) addFind(ev.find); }
  }
  // Answers a button press right away; the hearts and the rest follow once the pet arrives.
  function respond(p, kind) {
    $("say").textContent = ON_THE_WAY[kind].replace("{n}", p.def.name);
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
  var HOME = { scoop: "bin", jug: "jug", ball: "basket", wand: "basket" };
  var GOES = { scoop: "food", jug: "water" };
  var bowl = { food: 0, water: 0.55 };      // helpings of food (a scoop is two), and how full the water is (0-1)
  var queue = [];                           // pets waiting for a place at the food bowl
  var tool = null, toolTimer = 0, autoTimers = [];
  // The ball belongs to the pet chasing it, and only that pet puts it down. ballAt is where it is, for the 3D room.
  var ballUser = null, ballTimer = 0;
  var ballAt = { shown: false, from: null, to: null, at: 0, ms: 1000, carry: null };

  function unitsApart(a, b) { return Math.sqrt(Math.pow((a.fx - b.fx) * SIZE.wide, 2) + Math.pow((a.ft - b.ft) * SIZE.deep, 2)); }
  // The held thing's position this instant, part way through a move included.
  function toolNow() {
    if (!tool) return null;
    var k = tool.ms ? Math.max(0, Math.min(1, (performance.now() - tool.at) / tool.ms)) : 1, f = tool.from, e = k * k * (3 - 2 * k);
    var mid = function (a, b) { return a + (b - a) * e; };
    return { kind: tool.kind, fx: mid(f.fx, tool.fx), ft: mid(f.ft, tool.ft), h: mid(f.h, tool.h) + Math.sin(e * Math.PI) * (tool.arc || 0),
             pour: tool.pourAt ? Math.min(1, (performance.now() - tool.pourAt) / POUR) : -1, spent: tool.spent };
  }
  function moveTool(fx, ft, h, ms, arc) {
    var n = toolNow();
    tool.from = { fx: n.fx, ft: n.ft, h: n.h }; tool.fx = fx; tool.ft = ft; tool.h = h; tool.ms = reduce ? 0 : ms || 0; tool.arc = arc || 0; tool.at = performance.now();
    drawHeld();
  }
  // The flat room's held thing. The 3D room draws its own.
  function drawHeld() {
    var el = $("held"); el.hidden = !tool;
    ["scoop", "jug", "ball", "wand"].forEach(function (k) { stage.classList.toggle("holds-" + k, !!tool && tool.kind === k); });
    $("toyball").hidden = ballAt.shown || (!!tool && tool.kind === "ball");
    if (!tool) return;
    el.dataset.kind = tool.kind; el.classList.toggle("pouring", !!tool.pourAt);
    el.style.transitionDuration = tool.ms + "ms";
    el.style.transform = "translate3d(" + Math.round(tool.fx * W) + "px," + Math.round(floorTop + tool.ft * floorH - tool.h * 16 * U) + "px,0)";
  }
  var POUR = 1100;
  var HINTS = { scoop: "Tap the food bowl to pour.", jug: "Tap the water bowl to pour.", ball: "Tap where to throw it.", wand: "Wave it about. Tap the basket to put it back." };

  function take(kind, mode, chosen) {
    if (tool && tool.pourAt) return false;
    dropTool();
    if (kind === "ball") freeBall();
    var home = kind === "ball" && ballAt.shown && ballAt.to ? ballAt.to : PLACES[HOME[kind]], low = kind === "ball" ? 0.25 : 0.4;
    tool = { kind: kind, mode: mode, fx: home.fx, ft: home.ft, h: low, from: { fx: home.fx, ft: home.ft, h: low }, at: 0, ms: 0 };
    if (kind === "ball") { clearTimeout(ballTimer); ballAt.shown = false; $("ball").hidden = true; }
    moveTool(home.fx, home.ft, kind === "ball" ? 0.55 : 0.85, 220);
    if (kind === "wand") startHunt(chosen);
    else pets.forEach(function (p) { if (!p.busy && !p.asleep && (kind === "scoop" || kind === "ball")) perk(p); });
    restTool();
    lookAt(GOES[kind] ? "food" : "play", chosen);
    return true;
  }
  // Anything left hanging in the air goes home by itself after a while.
  function restTool() { clearTimeout(toolTimer); if (tool && tool.mode !== "auto") toolTimer = setTimeout(goHome, 25000); }
  function dropTool() {
    autoTimers.forEach(clearTimeout); autoTimers = []; clearTimeout(toolTimer);
    if (tool && tool.kind === "wand") endHunt();
    tool = null; drawHeld(); setButtons();
  }
  function goHome() {
    if (!tool || tool.leaving || tool.pourAt) return;
    autoTimers.forEach(clearTimeout); autoTimers = [];
    var t = tool, home = PLACES[HOME[t.kind]];
    if (t.kind === "wand") endHunt();
    t.leaving = true; clearTimeout(toolTimer);
    moveTool(home.fx, home.ft, 0.4, 380);
    setTimeout(function () { if (tool === t) dropTool(); }, reduce ? 0 : 380);
  }
  function setButtons() {
    var b = document.querySelector('#actions [data-act="wand"]'); if (!b) return;
    var out = !!tool && tool.kind === "wand";
    b.textContent = out ? "Put away" : "Feather"; b.setAttribute("aria-label", out ? "Put the feather wand away" : "Wave the feather wand for " + sel.def.name);
  }
  function auto(fn, ms) { autoTimers.push(setTimeout(fn, ms)); }

  /* ---- food and water ---- */
  function pour(done) {
    var t = tool, to = PLACES[GOES[t.kind]], food = t.kind === "scoop";
    if (t.pouring || t.leaving) return;
    t.pouring = true;                       // from here on nothing but Escape can change its mind, and only until it tips
    clearTimeout(toolTimer);
    moveTool(to.fx + (food ? 0.02 : 0.085), to.ft, food ? 0.16 : 0.4, 200);
    setTimeout(function () {
      if (tool !== t || t.leaving) return;
      t.pourAt = performance.now(); drawHeld();
      setTimeout(function () {
        if (tool !== t) return;
        if (food) bowl.food = Math.min(4, bowl.food + 2); else bowl.water = 1;
        showBowls();
      }, reduce ? 0 : POUR * 0.5);
      setTimeout(function () {
        if (tool !== t) return;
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
    var list = (chosen ? [chosen].concat(free) : free).slice(0, kind === "food" && helpings() > 1 && Math.random() < 0.25 ? 2 : 1);
    if (!list.length) { $("say").textContent = "The bowl is ready for whenever someone wants it."; return; }
    if (kind === "water") { sip(list[0]); return; }
    var first = list[0].def.name;
    queue = list; serve();
    $("say").textContent = first + " heads for the bowl.";
  }
  function moveOn(p) { if (p === sel) comeForward(p); else retire(p); }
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
  function sip(p) { if (seatFree("water", 0)) { $("say").textContent = p.def.name + " comes over for a drink."; meal(p, "water", 0, true); } }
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
        moveOn(p);                           // leave the bowl free
        serve();
      }, reduce ? 800 : 2600);
    });
  }

  /* ---- the ball ---- */
  function showBall(ms) {
    var ball = $("ball"), t = ballAt.to; ball.hidden = false;
    ball.style.zIndex = 9 + Math.round(floorTop + t.ft * floorH);
    ball.style.transitionDuration = (reduce ? 0 : ms) + "ms";
    ball.style.transform = "translate3d(" + Math.round(t.fx * W - 2.5 * U) + "px," + Math.round(floorTop + t.ft * floorH - 4 * U) + "px,0)";
  }
  function rollBall(from, to, ms, carry) {
    clearTimeout(ballTimer);
    var start = !ballAt.shown && from;
    if (start) { ballAt.to = from; showBall(0); void $("ball").offsetWidth; }
    ballAt = { shown: true, from: from, to: to, at: performance.now(), ms: ms, carry: carry || null };
    showBall(ms); drawHeld();
  }
  function restBall() {                     // left alone, it goes back in the basket
    clearTimeout(ballTimer);
    ballTimer = setTimeout(function () { if (ballUser) return; ballAt.shown = false; $("ball").hidden = true; drawHeld(); }, 25000);
  }
  function freeBall() {                     // whoever has the ball gives it up
    var p = ballUser; if (!p) return;
    if (ballAt.carry) { ballAt.to = posNow(p); ballAt.carry = null; }
    ballUser = null; stop(p); release(p, ++p.token);
  }
  function throwBall(to, chosen) {
    var n = toolNow();
    dropTool();
    to = { fx: Math.max(0.08, Math.min(0.92, to.fx)), ft: Math.max(0.14, Math.min(0.92, to.ft)) };
    ["basket", "bin", "jug", "food", "water"].forEach(function (n) { if (unitsApart(to, PLACES[n]) < 0.7) to.ft = PLACES[n].ft + 0.24; });      // not on top of things
    var ms = 700 + Math.min(700, unitsApart(n, to) * 170);
    rollBall({ fx: n.fx, ft: n.ft, h: n.h }, to, ms);
    var free = pets.filter(function (p) { return !p.busy && !p.asleep && !p.perch; }).sort(function (a, b) { return unitsApart(a, to) - unitsApart(b, to); });
    var p = chosen || (free.indexOf(sel) >= 0 ? sel : free[0]);
    if (!p) { restBall(); return; }
    chase(p, to);
    var watcher = free.filter(function (o) { return o !== p && !o.moving; })[0];
    if (watcher) {
      setDir(watcher, to.fx > watcher.fx ? 1 : -1);
      if (watcher.pose !== "lie") setPose(watcher, "sit");
      watcher.nextAt = Math.max(watcher.nextAt, Date.now() + 9000);
      note(watcher.def.name + " watches " + p.def.name + " play.");
    }
  }
  function beside(p, s) { return s.fx + (p.fx > s.fx ? 1 : -1) * 0.7 / SIZE.wide; }
  function chase(p, to) {
    var tk = engage(p); ballUser = p; perk(p);
    $("say").textContent = p.def.name + " runs after the ball.";
    var fast = { speed: 2 }, done = function () {
      if (p.token !== tk) return;
      setDir(p, ballAt.to.fx > p.fx ? 1 : -1); hop(p, 1100); restBall(); ballUser = null;
      setTimeout(function () { release(p, tk); }, 2200);
    };
    walkTo(p, beside(p, to), to.ft, function () {
      if (p.token !== tk) return;
      if (p.def.species === "dog") {        // brings it back to the front of the room
        var back = { fx: rand(0.34, 0.46), ft: 0.88 };
        cheer(p, "play"); rollBall(to, back, Math.max(500, unitsApart(to, back) * 420), p);
        makeRoom(p, back.fx, back.ft);
        walkTo(p, beside(p, back), back.ft, function () {
          if (p.token !== tk) return;
          rollBall({ fx: back.fx, ft: back.ft, h: 0.3 }, back, 400); done();
        }, { speed: 1.3 });
        return;
      }
      cheer(p, "play"); setPose(p, "stalk");       // cats creep, then pounce and bat it along
      setTimeout(function () {
        if (p.token !== tk) return;
        walkTo(p, to.fx, to.ft, function () {
          if (p.token !== tk) return;
          var next = { fx: Math.max(0.1, Math.min(0.9, to.fx + rand(0.1, 0.2) * p.dir)), ft: Math.max(0.2, Math.min(0.72, to.ft + rand(-0.15, 0.15))) };
          setPose(p, "stand"); rollBall(to, next, 800);
          walkTo(p, beside(p, next), next.ft, done, fast);
        }, { ms: 360, pose: "pounce" });
      }, reduce ? 0 : 900);
    }, fast);
  }

  /* ---- the feather wand ---- */
  var hunters = [], huntTimer = 0;
  function startHunt(chosen) {
    var near = pets.filter(function (p) { return p !== chosen && !p.busy && !p.asleep && (p === sel || !p.perch); }).sort(function (a, b) { return (a === sel ? -9 : 0) - (b === sel ? -9 : 0) || (a.def.species === "cat" ? 0 : 1) - (b.def.species === "cat" ? 0 : 1); });
    hunters = (chosen ? [chosen] : []).concat(near).slice(0, Math.random() < 0.3 ? 2 : 1);      // a second one joins now and then
    hunters.forEach(function (p) { join(p); });
    clearInterval(huntTimer); huntTimer = setInterval(hunt, 160);
    if (hunters.length) $("say").textContent = hunters.map(function (p) { return p.def.name; }).join(" and ") + (hunters.length > 1 ? " have" : " has") + " spotted the feather.";
  }
  function join(p) { engage(p); p.hunt = { at: Date.now() + rand(900, 1600), goal: null, won: false }; perk(p); }
  function hunt() {
    if (paused || !tool || tool.kind !== "wand") return;
    var f = toolNow(), now = Date.now();
    hunters.forEach(function (p, i) {
      var h = p.hunt; if (!h || p.pose === "pounce") return;
      if (p.moving && !p.walk) return;                           // still jumping down
      var here = posNow(p), d = unitsApart(here, f), side = here.fx > f.fx ? 1 : -1;
      if (hunters.length > 1) side = i ? 1 : -1;                 // one on each side
      var goal = { fx: Math.max(0.09, Math.min(0.91, f.fx + side * 0.125)), ft: Math.max(0.12, Math.min(0.92, f.ft)) };
      if (h.back && now > h.back && !p.moving) {                 // after a pounce, back off to its own side
        h.back = 0; h.goal = goal;
        walkTo(p, goal.fx, goal.ft, function () { if (p.hunt) { setPose(p, "stalk"); setDir(p, -side); } });
        return;
      }
      if (d > 1.5 || (h.goal && unitsApart(h.goal, goal) > 0.9)) {
        if (p.moving && h.goal && unitsApart(h.goal, goal) < 0.5) return;
        if (reduce && h.goal) return;
        h.goal = goal; h.at = Math.max(h.at, now + 500);
        walkTo(p, goal.fx, goal.ft, function () { if (p.hunt) setPose(p, "stalk"); }, { speed: 1.9 });
        return;
      }
      if (p.moving) return;
      setDir(p, f.fx > p.fx ? 1 : -1);
      var pose = f.h > 1.05 ? "reach" : "stalk"; if (p.pose !== pose) setPose(p, pose);
      if (now < h.at || hunters.some(function (o) { return o !== p && o.pose === "pounce"; })) return;
      h.at = now + rand(2200, 3800);
      if (pose === "reach") { if (!h.won) { h.won = true; cheer(p, "play", "{n} reaches up for the feather."); } return; }
      if (reduce) { if (!h.won) { h.won = true; cheer(p, "play", "{n} bats at the feather."); } return; }
      walkTo(p, f.fx + side * 0.05, f.ft, function () {
        if (!p.hunt) return;
        setPose(p, "stalk"); setDir(p, -side); h.back = Date.now() + 700;
        var g = toolNow();
        if (g && unitsApart(p, g) < 0.6 && !h.won) { h.won = true; heartFx(p, 1); cheer(p, "play", "{n} pounces, and gets it."); }
        else if (g && unitsApart(p, g) >= 0.6) $("say").textContent = p.def.name + " pounces, and just misses.";
      }, { ms: 380, pose: "pounce" });
    });
  }
  function endHunt() {
    clearInterval(huntTimer);
    hunters.forEach(function (p) { if (p.hunt) { stop(p); release(p, p.token); } });
    if (hunters.length > 1 && !hunters[1].busy && unitsApart(hunters[0], hunters[1]) < 1.5) moveOn(hunters[1]);
    hunters = [];
  }

  /* ---- stroking ---- */
  var stroke = null;
  var STROKES = {
    head: "{n} leans into your hand.", chin: "{n} tips up for a chin scratch.",
    back: { cat: "{n} arches up to meet your hand.", dog: "{n} wags and wags." },
    rest: "{n} settles under your hand.", roll: "{n} rolls right over.", asleep: "{n} sleeps on, breathing slowly."
  };
  function strokeSay(p, what) { var t = STROKES[what]; $("say").textContent = (t[p.def.species] || t).replace("{n}", p.def.name); }
  function startStroke(p) {
    if (p !== sel) select(p.def.id);
    var pose = p.pose, asleep = p.asleep;
    putAway(p); p.token++; p.busy = true; p.stroked = true; stop(p);
    p.el.classList.remove("hop", "munch");
    if (!asleep) setPose(p, p.perch && pose !== "lie" ? "sit" : pose === "sit" || pose === "lie" || pose === "roll" ? pose : "stand");
    stroke = { p: p, tk: p.token, sum: 0, hearts: 2, part: "", happy: false };
  }
  // far: how far the hand has moved since last time, in room units.
  function strokeOn(hit, far) {
    var s = stroke, p = s.p;
    if (hit.pet !== p) { p.hand = null; return; }
    p.hand = hit.at || null; p.part = hit.part; s.sum += Math.min(far, 0.5);
    if (p.asleep) { if (!s.part) { s.part = "asleep"; strokeSay(p, "asleep"); } }
    else {
      if (hit.part !== s.part && (!s.part || s.sum > 1.2)) { s.part = hit.part; if (p.pose !== "roll") strokeSay(p, hit.part === "back" && (p.pose === "lie" || p.pose === "sit") ? "rest" : hit.part); }
      if (p.pose === "stand" && hit.part === "back" && p.def.species === "cat") setPose(p, "arch");
      else if (p.pose === "arch" && hit.part !== "back") setPose(p, "stand");
      else if (p.pose === "sit" && hit.part === "back" && s.sum > 5 && !p.perch) { setPose(p, "lie"); s.sum = 2; }
      else if (p.pose === "lie" && s.sum > 5 && !p.perch) { setPose(p, "roll"); strokeSay(p, "roll"); }
    }
    if (s.sum > 1.5 && !s.happy) { s.happy = true; cheer(p, "pet", $("say").textContent); }
    if (s.sum > s.hearts) { s.hearts = s.sum + 2.6; heartFx(p, 1); }
  }
  function endStroke() {
    var s = stroke, p = s && s.p; stroke = null;
    if (!p) return;
    p.hand = null;
    if (!tool) lookAt("pet", p);            // not before: the pet must stay under the hand
    if (p.token !== s.tk) return;
    if (p.asleep) { p.busy = p.stroked = false; p.nextAt = Date.now() + rand(20000, 50000); return; }
    setTimeout(function () { release(p, s.tk, p.pose === "roll" || p.pose === "lie" ? "lie" : "sit"); }, 1500);
  }

  /* ---- the buttons: the same things, without dragging ---- */
  function actPet(p) {
    var s = SPOTS.front, near = !p.perch && !p.moving && unitsApart(p, s) < 1.2, tk = engage(p), spot = near ? p : s;
    respond(p, "pet"); if (!tool) lookAt("pet", p);
    makeRoom(p, spot.fx, spot.ft);
    walkTo(p, spot.fx, spot.ft, function () {
      if (p.token !== tk) return;
      strokeFor(p, tk, pick([["head", "chin", "back"], ["back", "head"], ["chin", "rest", "roll"], ["rest", "roll"]]));
    });
  }
  // Strokes a pet without a pointer, so the buttons get the same reactions as a hand does.
  function strokeFor(p, tk, parts) {
    parts.forEach(function (part, i) {
      setTimeout(function () {
        if (p.token !== tk) return;
        var on = part === "rest" || part === "roll" ? "back" : part;
        p.stroked = true; p.part = on;
        setPose(p, part === "rest" ? "lie" : part === "roll" ? "roll" : part === "back" && p.def.species === "cat" ? "arch" : "stand");
        p.hand = view ? view.touch(p, on) : null;
        strokeSay(p, part); heartFx(p, 1);
        if (!i) cheer(p, "pet", $("say").textContent);
      }, i * 1500);
    });
    setTimeout(function () { if (p.token === tk) p.hand = null; }, parts.length * 1500);
    setTimeout(function () { release(p, tk, p.pose === "roll" ? "lie" : "sit"); }, parts.length * 1500 + 900);
  }
  function actPour(kind) {
    return function (p) {
      if (!take(kind, "auto")) return;
      var to = PLACES[GOES[kind]];
      $("say").textContent = kind === "scoop" ? "A scoop of food for the bowl." : "Fresh water for the bowl.";
      auto(function () { moveTool(to.fx + 0.03, to.ft, 0.6, 650, 0.3); }, reduce ? 0 : 350);
      auto(function () { pour(p); }, reduce ? 0 : 1020);
    };
  }
  function actBall(p) {
    if (!take("ball", "auto")) return;
    var to = { fx: rand(0.24, 0.84), ft: rand(0.25, 0.68) };
    auto(function () { throwBall(to, p); }, reduce ? 0 : 450);
  }
  function actWand(p) {
    if (tool && tool.kind === "wand") { goHome(); return; }
    if (!take("wand", "auto", p)) return;
    setButtons();
    [[0.45, 0.6, 0.4], [0.6, 0.5, 0.4], [0.36, 0.66, 0.4], [0.4, 0.62, 1.35], [0.55, 0.6, 0.4]].forEach(function (s, i) {
      auto(function () { moveTool(s[0], s[1], s[2], 900); }, 300 + i * 2300);
    });
    auto(goHome, 12500);
  }
  var ACTS = { pet: actPet, food: actPour("scoop"), water: actPour("jug"), ball: actBall, wand: actWand };

  /* ---------- hands: dragging, tapping and stroking in the room ----------
     Every item works two ways: drag it where it goes, or tap it and then tap where it goes. */
  var PICK = { scoop: "scoop", jug: "jug", ball: "ball", loose: "ball", wand: "wand" };
  var grab = null;
  // The flat room's answer to the 3D room's probe(): what is under the pointer, and where in the room that is.
  function flatProbe(e) {
    var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / W, y = e.clientY - r.top, el = document.elementFromPoint(e.clientX, e.clientY);
    var hit = { fx: x, ft: Math.max(0.05, Math.min(1, (y + 6 * U - floorTop) / floorH)), h: Math.max(0.35, (floorTop - y) / (16 * U)) };
    if (!el || !stage.contains(el)) return hit;
    var pet = el.closest(".pet"), thing = el.closest("[data-thing]");
    if (pet) {
      hit.pet = byId(pet.dataset.id); var b = pet.getBoundingClientRect(), along = (e.clientX - b.left) / b.width;
      hit.part = (hit.pet.dir > 0 ? along > 0.62 : along < 0.38) ? "head" : "back";
    } else if (thing) hit.thing = thing.dataset.thing;
    return hit;
  }
  function probe(e) { return view ? view.probe(e) : flatProbe(e); }
  function aimTool(hit) { if (!tool || tool.leaving || tool.pouring || tool.mode === "auto") return; moveTool(hit.fx, hit.ft, hit.h, 0); restTool(); }
  function useTool(hit, dragged) {
    if (!tool || tool.leaving || tool.pouring || tool.mode === "auto") return;
    var kind = tool.kind, goal = GOES[kind];
    if (goal) {
      if (hit.thing === goal || unitsApart(hit, PLACES[goal]) < 0.5) pour();
      else goHome();
    } else if (kind === "ball") {
      if (dragged && grab.trail.length) {                          // thrown the way it was flicked
        var a = grab.trail[0], dt = Math.max(16, performance.now() - a.t);
        var vx = (hit.fx - a.fx) / dt, vz = (hit.ft - a.ft) / dt, vy = (hit.h - a.h) / dt;
        throwBall({ fx: hit.fx + vx * 380, ft: hit.ft + vz * 380 - Math.max(0, vy) * 90 });
      } else if ((hit.thing === "ball" || hit.thing === "wand")) goHome();
      else throwBall(hit);
    } else if (dragged || hit.thing === "ball" || hit.thing === "wand") goHome();
    else { moveTool(hit.fx, hit.ft, hit.h, 350); restTool(); }
  }
  function handDown(e) {
    if (!e.isPrimary || e.button > 0) return;
    var hit = probe(e), busy = tool && (tool.mode === "auto" || tool.leaving || tool.pouring);
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, hit: hit, trail: [], kind: "look" };
    if (tool && !busy) grab.kind = "held";
    else if (PICK[hit.thing] && !(tool && tool.pouring)) { if (take(PICK[hit.thing], "tap")) { grab.kind = "take"; setButtons(); } }
    else if (hit.pet) grab.kind = "pet";
    else if (view) view.look();
  }
  function handMove(e) {
    if (!grab) {                                                   // an item picked up with a tap follows the mouse
      if (tool && tool.mode === "tap" && e.pointerType === "mouse" && stage.contains(e.target)) aimTool(probe(e));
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
    aimTool(hit);
    grab.trail.push({ t: now, fx: hit.fx, ft: hit.ft, h: hit.h });
    while (grab.trail.length > 1 && now - grab.trail[0].t > 110) grab.trail.shift();
  }
  function handUp(e) {
    if (!grab || e.pointerId !== grab.id) return;
    var g = grab, hit = probe(e);
    if (g.kind === "pet") { if (g.moved) endStroke(); else TAPS.pet(g.hit.pet); }
    else if (g.kind === "take") {
      if (g.moved) useTool(hit, true);
      else if (tool) $("say").textContent = HINTS[tool.kind];
    } else if (g.kind === "held") useTool(hit, g.moved);
    else if (!g.moved && TAPS[g.hit.thing]) TAPS[g.hit.thing]();
    else if (!g.moved && !g.hit.thing) lookAt("room");
    grab = null;
  }
  function handOff(e) {
    if (!grab || (e && e.pointerId !== grab.id)) return;
    if (grab.kind === "pet") endStroke(); else if (grab.kind !== "look") goHome();
    grab = null;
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
  function open3d() {
    var data = navigator.connection && navigator.connection.saveData;
    if (data || !window.WebGL2RenderingContext) return;
    room.classList.add("opening");
    var show = function () { room.classList.remove("opening"); };
    var late = setTimeout(show, 6000);
    import("/pets/room3d.js" + VERSION).then(function (m) {
      return m.start({
        stage: stage, room: room, pets: pets, taps: TAPS, sunTimes: sunTimes,
        selected: function () { return sel; }, ball: function () { return ballAt; }, tool: toolNow, bowl: bowl, places: PLACES, size: SIZE, perches: PERCHES, focus: function () { return focus; },
        paused: function () { return paused; }, reduce: function () { return reduce; },
        found: function () { return state.found; },
        portrait: function (id, picture) {  // buttons show the 3D pets too
          var old = document.querySelector('#chips [data-id="' + id + '"] .px');
          if (old) { picture.className = "face"; picture.setAttribute("aria-hidden", "true"); old.replaceWith(picture); }
        },
        lost: function () { view = null; pets.forEach(function (p) { if (p.perch && perchNames(p).indexOf(p.perch) < 0) { p.perch = p.place = ""; } }); room.classList.remove("is-3d"); }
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
      if (tool) { if (!tool.pourAt) goHome(); } else lookAt("room");
    });
    stage.addEventListener("pointermove", function () { touchedAt = Date.now(); });
    $("whole").addEventListener("click", function () { if (tool) goHome(); lookAt("room"); });
    $("actions").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (b && ACTS[b.dataset.act]) ACTS[b.dataset.act](sel);
    });
    $("reset").addEventListener("click", function () {
      if (!window.confirm("Reset saved pet data? Hearts and scrapbook finds will be cleared.")) return;
      try { localStorage.removeItem(KEY); } catch (e) {}
      state = load(); renderScrapbook(); select("jack");
    });

    if (typeof ResizeObserver === "function") new ResizeObserver(function () { measure(); pets.forEach(jump); drawHeld(); if (ballAt.shown) showBall(0); }).observe(stage);
    else window.addEventListener("resize", function () { measure(); pets.forEach(jump); });
    if (typeof IntersectionObserver === "function") new IntersectionObserver(function (en) { onScreen = en[en.length - 1].isIntersecting; updatePaused(); }).observe(stage);
    document.addEventListener("visibilitychange", updatePaused);
    if (mq.addEventListener) mq.addEventListener("change", function () {
      reduce = mq.matches;
      if (reduce) { dropTool(); pets.forEach(function (p) { if (p.moving) { stop(p); putAway(p); p.token++; p.busy = false; setPose(p, "sit"); } }); }
    });

    setInterval(tick, 1500); setInterval(calmDown, 500);
    setInterval(applyRoom, 60000);
    loadWeather();
    open3d();
    setInterval(function () { if (!paused) loadWeather(); }, TTL);
    window.addEventListener("online", loadWeather);
  }
  init();
})();
