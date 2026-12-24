// Emberfall Vale — game state, input, quests, and the frame loop.
// You are Maud's courier: cross the vale on foot or by horse-cart, follow
// the five-errand chain town to town, and relight the Ember Beacon.

import { WORLD, TOWNS, LANDMARKS, PEOPLE, QUESTS } from "./data.js";
import { buildWorld, collide, isWater, distToRoad } from "./world.js";
import {
  paintGround, drawGround, drawTree, drawHouse, drawLandmark, drawPerson,
  drawHorseCart, drawCampfire, drawCollectible, drawMinimap, drawFullMap, drawCompass,
} from "./render.js";

const VW = 1280, VH = 720;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const minimapCtx = document.getElementById("minimap").getContext("2d");
const compassCtx = document.getElementById("compass").getContext("2d");
const el = (id) => document.getElementById(id);

const world = buildWorld();
paintGround();

const placeById = (id) =>
  TOWNS.find((t) => t.id === id) || LANDMARKS.find((l) => l.id === id);

const state = {
  mode: "title", // title | play | map | journal | won
  time: 0,
  dayT: 0.32, // 0 dawn .. 1 next dawn
  day: 1,
  player: { x: 1050, y: 2620, face: 1, moving: false, coat: "#1f7a72", phase: 0 },
  cart: { x: 1180, y: 2680, angle: -0.4, moving: false, wheel: 0 },
  riding: false,
  hp: 100, stamina: 100,
  shards: 0, herbs: 0, gold: 12,
  quest: 0, questDone: false,
  discovered: new Set(["brindleford"]),
  trail: [{ x: 1050, y: 2620 }],
  dialog: null,
  toastUntil: 0,
  placeShown: "brindleford",
  beaconsLit: new Set(["lighthouse"]),
  particles: [],
  heading: 0,
  get questTarget() {
    if (this.quest >= QUESTS.length) return null;
    const p = placeById(QUESTS[this.quest].target);
    return { x: p.x, y: p.y, name: p.name };
  },
};

const npcs = PEOPLE.map((person, i) => {
  const home = person.town ? placeById(person.town) : placeById(person.at);
  return {
    ...person, x: home.x + person.dx, y: home.y + person.dy,
    homeX: home.x + person.dx, homeY: home.y + person.dy,
    face: 1, moving: false, phase: i * 1.7, wanderT: i * 900, tx: 0, ty: 0,
    hair: ["#5a4632", "#2c2c34", "#8a8a92", "#b4563c"][i % 4],
  };
});

const keys = new Set();
let mouse = { x: VW / 2, y: VH / 2 };
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (state.mode === "title" && (k === "enter" || k === " ")) startGame();
  else if (k === "m") state.mode = state.mode === "map" ? "play" : "map";
  else if (k === "j") state.mode = state.mode === "journal" ? "play" : "journal";
  else if (k === "escape") state.mode = "play";
  else if (k === "e") interact();
  else if (k === "r") restAtFire();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("mousemove", (e) => {
  const r = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - r.left) * (VW / r.width), y: (e.clientY - r.top) * (VH / r.height) };
});
canvas.addEventListener("click", () => gatherAtMouse());
el("overlay-btn").addEventListener("click", () => {
  if (state.mode === "won") location.reload();
  else startGame();
});

function startGame() {
  state.mode = "play";
  el("overlay").style.display = "none";
  showPlace(TOWNS[0]);
  toast("Follow the gold marker north — or wander. The vale is open.");
  updateHud();
}

function toast(msg, ms = 4200) {
  el("toast").textContent = msg;
  el("toast").style.opacity = 1;
  state.toastUntil = performance.now() + ms;
}

function showPlace(place) {
  el("place-name").textContent = place.name;
  el("place-sub").textContent = place.sub || place.blurb || "";
  el("place-banner").style.opacity = 1;
  clearTimeout(showPlace.timer);
  showPlace.timer = setTimeout(() => { el("place-banner").style.opacity = 0; }, 3400);
}

function updateHud() {
  const q = QUESTS[state.quest];
  if (q) {
    el("quest-kicker").textContent = `Main quest · ${state.quest + 1} of ${QUESTS.length}`;
    el("quest-title").textContent = q.title;
    el("quest-body").textContent = q.body;
  } else {
    el("quest-kicker").textContent = "The vale is lit";
    el("quest-title").textContent = "Free to wander";
    el("quest-body").textContent =
      `Find the remaining sun shards (${state.shards}/24) and moonherbs (${state.herbs}/16), or simply cross the vale again.`;
  }
  el("hp-fill").style.width = `${state.hp}%`;
  el("st-fill").style.width = `${state.stamina}%`;
  el("inv").innerHTML =
    `✦ ${state.shards}/24 sun shards &nbsp;·&nbsp; ❀ ${state.herbs}/16 moonherbs &nbsp;·&nbsp; ◈ ${state.gold} gold`;
  const phase = state.dayT < 0.28 ? "☀ Morning" : state.dayT < 0.5 ? "☀ Midday"
    : state.dayT < 0.68 ? "🌇 Golden hour" : state.dayT < 0.82 ? "🌆 Dusk" : "🌙 Night";
  el("clock").textContent = `${phase} · Day ${state.day}`;
}

function nearestNpc() {
  let best = null, bestD = 120;
  for (const n of npcs) {
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

function interact() {
  if (state.mode !== "play") return;
  if (state.dialog) { advanceDialog(); return; }
  const cartD = Math.hypot(state.cart.x - state.player.x, state.cart.y - state.player.y);
  if (state.riding) {
    state.riding = false;
    state.player.x = state.cart.x + Math.sin(state.cart.angle) * 60;
    state.player.y = state.cart.y - Math.cos(state.cart.angle) * 60 + 30;
    toast("You hop down. The horse crops the grass, unbothered.");
    return;
  }
  const npc = nearestNpc();
  if (cartD < 95) { /* the cart wins when you are standing at its shafts */ }
  else if (npc) { openDialog(npc); return; }
  if (cartD < 130) {
    state.riding = true;
    toast("Aboard the horse-cart — W A S D to drive, E to climb down. Roads are fastest.");
  }
}

function openDialog(npc) {
  state.dialog = { npc, line: 0 };
  el("dialog").style.display = "block";
  el("dialog-name").textContent = npc.name;
  el("dialog-text").textContent = npc.lines[0];
}
function advanceDialog() {
  const d = state.dialog;
  d.line++;
  if (d.line < d.npc.lines.length) {
    el("dialog-text").textContent = d.npc.lines[d.line];
  } else {
    state.dialog = null;
    el("dialog").style.display = "none";
  }
}

function restAtFire() {
  const near = world.campfires.some(
    (f) => Math.hypot(f.x - state.player.x, f.y - state.player.y) < 110);
  if (!near) { toast("No campfire near. Towns and roadside camps have them."); return; }
  state.hp = 100; state.stamina = 100;
  state.dayT = 0.3; state.day++;
  toast(`You rest by the fire. Dawn of day ${state.day}, road-worn but whole.`);
  updateHud();
}

function gatherAtMouse() {
  if (state.mode !== "play" || state.riding) return;
  const cam = camera();
  const wx = cam.x + mouse.x, wy = cam.y + mouse.y;
  for (const [items, kind] of [[world.shards, "shard"], [world.herbs, "herb"]]) {
    for (const item of items) {
      if (item.taken) continue;
      if (Math.hypot(item.x - wx, item.y - wy) < 70 &&
          Math.hypot(item.x - state.player.x, item.y - state.player.y) < 150) {
        item.taken = true;
        if (kind === "shard") { state.shards++; state.gold += 5; toast(`✦ Sun shard ${state.shards} of 24 — warm as a held coin. +5 gold`); }
        else { state.herbs++; state.hp = Math.min(100, state.hp + 12); toast(`❀ Moonherb ${state.herbs} of 16 — you feel steadier. +12 HP`); }
        burst(item.x, item.y - 16, kind === "shard" ? "#ffd166" : "#c9b8f0");
        updateHud();
        return;
      }
    }
  }
}

function burst(x, y, color) {
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * 6.28, sp = 40 + Math.random() * 130;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0.9, color, r: 2 + Math.random() * 3 });
  }
}

function camera() {
  const focus = state.riding ? state.cart : state.player;
  return {
    x: Math.max(0, Math.min(WORLD.w - VW, focus.x - VW / 2)),
    y: Math.max(0, Math.min(WORLD.h - VH, focus.y - VH / 2)),
  };
}

function checkQuestArrival() {
  const q = QUESTS[state.quest];
  if (!q) return;
  const target = placeById(q.target);
  const radius = target.r ? target.r * 0.62 : 190;
  if (Math.hypot(state.player.x - target.x, state.player.y - target.y) < radius) {
    toast(`✓ ${q.title} — ${q.done}`, 6500);
    state.gold += 25;
    burst(state.player.x, state.player.y - 50, "#ffd166");
    if (q.target === "sunspire") state.beaconsLit.add("sunspire");
    if (q.target === "beacon") {
      state.beaconsLit.add("beacon");
      state.quest++;
      winGame();
      return;
    }
    state.quest++;
    updateHud();
  }
}

function winGame() {
  state.mode = "won";
  state.dayT = 0.62;
  el("overlay").style.display = "flex";
  el("overlay").querySelector("h1").textContent = "THE VALE IS LIT";
  el("overlay").querySelector(".sub").textContent = "every beacon answers";
  el("overlay-text").textContent =
    `From the Ember Beacon you watch the fires answer — Frostmere, the Sunspire, ` +
    `Gullwatch on the coast. You crossed the whole vale in ${state.day} day${state.day > 1 ? "s" : ""}, ` +
    `gathering ${state.shards} sun shards and ${state.herbs} moonherbs along the way. ` +
    `Elder Maud will want the story told properly, over tea.`;
  el("overlay-btn").textContent = "Cross the vale again";
  updateHud();
}

function update(dt) {
  state.time += dt * 1000;
  if (state.mode !== "play") return;
  state.dayT += dt / 300; // a full day in five minutes
  if (state.dayT >= 1) { state.dayT -= 1; state.day++; toast(`Day ${state.day} dawns over the vale.`); }

  const p = state.player;
  let dx = 0, dy = 0;
  if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
  if (keys.has("d") || keys.has("arrowright")) dx += 1;
  if (keys.has("w") || keys.has("arrowup")) dy -= 1;
  if (keys.has("s") || keys.has("arrowdown")) dy += 1;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  const sprinting = keys.has("shift") && state.stamina > 1 && (dx || dy);
  if (sprinting) state.stamina = Math.max(0, state.stamina - dt * 26);
  else state.stamina = Math.min(100, state.stamina + dt * 15);

  if (state.riding) {
    const cart = state.cart;
    const onRoad = distToRoad(cart.x, cart.y) < 60;
    const speed = (onRoad ? 560 : 380) * (sprinting ? 1.25 : 1);
    cart.moving = !!(dx || dy);
    if (cart.moving) {
      const want = Math.atan2(dy, dx);
      let turn = want - cart.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      cart.angle += turn * Math.min(1, dt * 5.5);
      const nx = cart.x + Math.cos(cart.angle) * speed * dt;
      const ny = cart.y + Math.sin(cart.angle) * speed * dt;
      if (!isWater(nx, ny)) { cart.x = nx; cart.y = ny; }
      cart.wheel += (speed * dt) / 21;
      if (Math.random() < dt * 14)
        state.particles.push({ x: cart.x - Math.cos(cart.angle) * 70, y: cart.y + 18,
          vx: -dx * 30, vy: -14, life: 0.8, color: "rgba(216,191,138,.8)", r: 5 });
    }
    collide(world, cart, 44);
    p.x = cart.x - Math.cos(cart.angle) * 46;
    p.y = cart.y - Math.sin(cart.angle) * 46 - 6;
    p.moving = false;
    state.heading = Math.atan2(Math.cos(cart.angle), -Math.sin(cart.angle));
  } else {
    const inShallows = isWater(p.x, p.y);
    const speed = (sprinting ? 355 : 238) * (inShallows ? 0.45 : 1);
    p.moving = !!(dx || dy) && !state.dialog;
    if (p.moving) {
      p.x += dx * speed * dt;
      p.y += dy * speed * dt;
      if (dx) p.face = dx > 0 ? 1 : -1;
      state.heading = Math.atan2(dx, -dy);
      collide(world, p, 17);
    }
  }

  // Trail for the parchment map.
  const last = state.trail[state.trail.length - 1];
  if (Math.hypot(p.x - last.x, p.y - last.y) > 90) state.trail.push({ x: p.x, y: p.y });

  // NPCs stroll their home ground and face the courier when close.
  for (const n of npcs) {
    n.wanderT -= dt * 1000;
    const nearPlayer = Math.hypot(n.x - p.x, n.y - p.y) < 150;
    if (nearPlayer || state.dialog?.npc === n) {
      n.moving = false;
      n.face = p.x >= n.x ? 1 : -1;
    } else if (n.wanderT <= 0) {
      n.wanderT = 2600 + Math.random() * 3400;
      n.tx = n.homeX + (Math.random() - 0.5) * 260;
      n.ty = n.homeY + (Math.random() - 0.5) * 180;
    } else {
      const ddx = n.tx - n.x, ddy = n.ty - n.y, d = Math.hypot(ddx, ddy);
      n.moving = d > 12;
      if (n.moving) {
        n.x += (ddx / d) * 62 * dt; n.y += (ddy / d) * 62 * dt;
        n.face = ddx >= 0 ? 1 : -1;
      }
    }
  }

  // Discovery banners for towns and landmarks.
  for (const place of [...TOWNS, ...LANDMARKS]) {
    const r = place.r || 260;
    if (Math.hypot(p.x - place.x, p.y - place.y) < r && state.placeShown !== place.id) {
      state.placeShown = place.id;
      showPlace(place);
      if (!state.discovered.has(place.id)) {
        state.discovered.add(place.id);
        state.gold += 8;
        toast(`Discovered ${place.name} — +8 gold. (${state.discovered.size}/14 places)`);
      }
      updateHud();
    }
  }

  // Walking into a shard or herb gathers it too.
  for (const item of world.shards) {
    if (!item.taken && Math.hypot(item.x - p.x, item.y - p.y) < 46) {
      item.taken = true; state.shards++; state.gold += 5;
      toast(`✦ Sun shard ${state.shards} of 24. +5 gold`);
      burst(item.x, item.y - 16, "#ffd166"); updateHud();
    }
  }
  for (const item of world.herbs) {
    if (!item.taken && Math.hypot(item.x - p.x, item.y - p.y) < 42) {
      item.taken = true; state.herbs++; state.hp = Math.min(100, state.hp + 12);
      toast(`❀ Moonherb ${state.herbs} of 16. +12 HP`);
      burst(item.x, item.y - 16, "#c9b8f0"); updateHud();
    }
  }

  checkQuestArrival();

  // Quest distance readout, in metres of vale.
  const target = state.questTarget;
  if (target) {
    const d = Math.round(Math.hypot(target.x - p.x, target.y - p.y) / 4);
    el("quest-dist").textContent = `◆ ${target.name} · ${d} m ${state.riding ? "· by horse-cart" : "· on foot"}`;
  } else el("quest-dist").textContent = "◆ no errand — the road is yours";

  if (performance.now() > state.toastUntil) el("toast").style.opacity = 0;
  updateHud();
}

function drawJournal() {
  ctx.fillStyle = "rgba(12,12,26,.72)"; ctx.fillRect(0, 0, VW, VH);
  const w = 640, h = 540, x = (VW - w) / 2, y = (VH - h) / 2;
  ctx.fillStyle = "#f3e6c4";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "#a8843e"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 10); ctx.stroke();
  ctx.fillStyle = "#4a3a22"; ctx.textAlign = "left";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("Courier's Journal", x + 44, y + 58);
  ctx.font = "16px Georgia, serif"; ctx.fillStyle = "#7a6238";
  ctx.fillText(`Day ${state.day} · ${state.discovered.size}/14 places discovered · ${state.gold} gold`, x + 44, y + 86);
  QUESTS.forEach((q, i) => {
    const yy = y + 140 + i * 66;
    const done = i < state.quest, current = i === state.quest;
    ctx.font = "22px Georgia, serif";
    ctx.fillStyle = done ? "#3f8f5a" : current ? "#a8741c" : "#9a8a6e";
    ctx.fillText(done ? "✓" : current ? "◆" : "○", x + 44, yy);
    ctx.font = "bold 20px Georgia, serif";
    ctx.fillStyle = done || current ? "#4a3a22" : "#9a8a6e";
    ctx.fillText(`${i + 1}. ${q.title}`, x + 80, yy);
    ctx.font = "15px Georgia, serif"; ctx.fillStyle = "#7a6238";
    ctx.fillText(done ? q.done : q.body, x + 80, yy + 24);
  });
  ctx.font = "16px Georgia, serif"; ctx.fillStyle = "#4a3a22";
  ctx.fillText(`✦ Sun shards ${state.shards}/24    ❀ Moonherbs ${state.herbs}/16`, x + 44, y + h - 64);
  ctx.fillStyle = "#7a6238";
  ctx.fillText("J to close · M for the map · rest at campfires with R", x + 44, y + h - 36);
}

function draw() {
  const cam = camera();
  const time = state.time;
  ctx.clearRect(0, 0, VW, VH);
  drawGround(ctx, cam, VW, VH);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Ground scatter first (flowers, tufts), then everything with height,
  // sorted by y so the vale overlaps like a real place.
  for (const f of world.flowers) {
    if (f.x < cam.x - 30 || f.x > cam.x + VW + 30 || f.y < cam.y - 30 || f.y > cam.y + VH + 30) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#fff7d6";
    ctx.beginPath(); ctx.arc(f.x, f.y, 1.4, 0, 6.29); ctx.fill();
  }
  for (const t of world.tufts) {
    if (t.x < cam.x - 30 || t.x > cam.x + VW + 30 || t.y < cam.y - 30 || t.y > cam.y + VH + 30) continue;
    ctx.strokeStyle = t.dry > 0.5 ? "#c9a86e" : "#5da34a";
    ctx.lineWidth = 2.4; ctx.lineCap = "round";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(t.x + i * 5, t.y);
      ctx.quadraticCurveTo(t.x + i * 7, t.y - 9 * t.s, t.x + i * 10, t.y - 15 * t.s);
      ctx.stroke();
    }
  }

  const drawables = [];
  const inView = (x, y, m = 220) =>
    x > cam.x - m && x < cam.x + VW + m && y > cam.y - m && y < cam.y + VH + m;
  for (const t of world.trees) if (inView(t.x, t.y)) drawables.push([t.y, () => drawTree(ctx, t, time)]);
  for (const r of world.rocks) if (inView(r.x, r.y)) drawables.push([r.y, () => {
    ctx.fillStyle = "rgba(50,45,40,.25)";
    ctx.beginPath(); ctx.ellipse(r.x + 6, r.y + 8, 26 * r.s, 8 * r.s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = r.snow > 0.5 ? "#c8d2de" : "#9a958a";
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot);
    ctx.beginPath();
    ctx.moveTo(-24 * r.s, 8 * r.s); ctx.lineTo(-12 * r.s, -16 * r.s);
    ctx.lineTo(10 * r.s, -20 * r.s); ctx.lineTo(24 * r.s, 6 * r.s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.beginPath();
    ctx.moveTo(-12 * r.s, -16 * r.s); ctx.lineTo(10 * r.s, -20 * r.s);
    ctx.lineTo(2 * r.s, -4 * r.s); ctx.closePath(); ctx.fill();
    ctx.restore();
  }]);
  for (const h of world.houses) if (inView(h.x, h.y)) drawables.push([h.y + 30, () => drawHouse(ctx, h, time)]);
  for (const l of LANDMARKS) if (inView(l.x, l.y, 340))
    drawables.push([l.y + 20, () => drawLandmark(ctx, l, time, state.beaconsLit.has(l.id))]);
  for (const f of world.campfires) if (inView(f.x, f.y)) drawables.push([f.y, () => drawCampfire(ctx, f, time)]);
  for (const lamp of world.lamps) if (inView(lamp.x, lamp.y)) drawables.push([lamp.y, () => {
    ctx.strokeStyle = "#4a3b2c"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y); ctx.lineTo(lamp.x, lamp.y - 56); ctx.stroke();
    const glow = ctx.createRadialGradient(lamp.x, lamp.y - 64, 2, lamp.x, lamp.y - 64, 52);
    glow.addColorStop(0, "rgba(255,214,140,.8)"); glow.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 64, 52, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#ffd98a"; ctx.fillRect(lamp.x - 7, lamp.y - 72, 14, 17);
    ctx.strokeStyle = "#4a3b2c"; ctx.lineWidth = 2.5; ctx.strokeRect(lamp.x - 7, lamp.y - 72, 14, 17);
  }]);
  for (const s of world.shards) if (inView(s.x, s.y)) drawables.push([s.y, () => drawCollectible(ctx, s, "shard", time)]);
  for (const hb of world.herbs) if (inView(hb.x, hb.y)) drawables.push([hb.y, () => drawCollectible(ctx, hb, "herb", time)]);
  drawables.push([state.cart.y + 10, () => drawHorseCart(ctx, state.cart, time)]);
  const quest = QUESTS[state.quest];
  for (const n of npcs) if (inView(n.x, n.y))
    drawables.push([n.y, () => drawPerson(ctx, n, time,
      { name: n.name, marker: quest && quest.giver === n.name })]);
  if (!state.riding)
    drawables.push([state.player.y, () => drawPerson(ctx, state.player, time, { hood: true, satchel: true })]);
  else
    drawables.push([state.cart.y + 26, () => {
      const p = { ...state.player, y: state.player.y - 26 };
      drawPerson(ctx, p, time, { hood: true, satchel: true });
    }]);
  drawables.sort((a, b) => a[0] - b[0]);
  for (const [, fn] of drawables) fn();

  // Quest beacon: a column of light over the current destination.
  const target = state.questTarget;
  if (target && inView(target.x, target.y, 500)) {
    const grad = ctx.createLinearGradient(0, target.y - 420, 0, target.y);
    grad.addColorStop(0, "rgba(255,209,102,0)");
    grad.addColorStop(1, "rgba(255,209,102,.4)");
    ctx.fillStyle = grad;
    ctx.fillRect(target.x - 26, target.y - 420, 52, 420);
    ctx.strokeStyle = "rgba(255,209,102,.85)"; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y + 8, 64 + Math.sin(time * 0.005) * 8, 22, 0, 0, 6.29);
    ctx.stroke();
  }

  // Particles: gather sparkles and cart dust.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Day-cycle wash and a soft vignette; lantern light around the courier.
  const t = state.dayT;
  const night = t > 0.78 || t < 0.12 ? 0.42 : t > 0.64 ? (t - 0.64) * 2.2 : t < 0.2 ? (0.2 - t) * 2.4 : 0;
  const golden = Math.max(0, 1 - Math.abs(t - 0.62) * 9) * 0.2;
  if (golden > 0.01) { ctx.fillStyle = `rgba(255,150,60,${golden})`; ctx.fillRect(0, 0, VW, VH); }
  if (night > 0.01) {
    ctx.fillStyle = `rgba(16,20,52,${night})`; ctx.fillRect(0, 0, VW, VH);
    const px = state.player.x - cam.x, py = state.player.y - cam.y - 40;
    const lamp = ctx.createRadialGradient(px, py, 30, px, py, 330);
    lamp.addColorStop(0, `rgba(255,205,120,${night * 0.75})`);
    lamp.addColorStop(1, "rgba(255,205,120,0)");
    ctx.fillStyle = lamp; ctx.fillRect(0, 0, VW, VH);
  }
  const vig = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.55, VW / 2, VH / 2, VH * 0.95);
  vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(10,10,24,.34)");
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VW, VH);

  drawMinimap(minimapCtx, state, time);
  const targetAngle = target
    ? Math.atan2(target.x - state.player.x, -(target.y - state.player.y)) : null;
  drawCompass(compassCtx, state.heading, targetAngle);

  if (state.mode === "map") drawFullMap(ctx, state, time);
  if (state.mode === "journal") drawJournal();
}

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 160 * dt; pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
updateHud();

// Staged scenes for screenshots (?shot=...): real renders, posed state.
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  const pose = (x, y, opts = {}) => {
    state.player.x = x; state.player.y = y;
    Object.assign(state, opts);
    state.mode = "play";
    el("overlay").style.display = "none";
    updateHud();
  };
  if (shot === "town") {
    pose(1050, 2620, { dayT: 0.34 });
    showPlace(TOWNS[0]);
    toast("Elder Maud waits by the green — press E to talk");
  } else if (shot === "map") {
    pose(1500, 1580, { dayT: 0.4, quest: 1, shards: 6, herbs: 3, gold: 87 });
    state.beaconsLit.add("sunspire");
    state.trail = [[1050, 2620], [1250, 2150], [1400, 1800], [1500, 1580]]
      .map(([x, y]) => ({ x, y }));
    state.mode = "map";
  } else if (shot === "desert") {
    pose(3220, 2160, { dayT: 0.6, quest: 2, shards: 11, herbs: 6, gold: 164, riding: true });
    state.cart.x = 3220; state.cart.y = 2160; state.cart.angle = 0.72; state.cart.moving = true;
    state.player.x = 3220 - Math.cos(0.72) * 46; state.player.y = 2160 - Math.sin(0.72) * 46 - 6;
    showPlace(TOWNS[2]);
    toast("By horse-cart across the Amber Desert — roads are fastest");
  } else if (shot === "beacon") {
    pose(4060, 470, { dayT: 0.7, quest: 4, shards: 19, herbs: 12, gold: 268 });
    state.beaconsLit.add("sunspire");
    showPlace(LANDMARKS.find((l) => l.id === "beacon"));
    toast("The last climb — light the Ember Beacon");
  }
}
// Exposed for the headless playtest driver.
window.__vale = { state, world, interact, startGame, QUESTS, placeById };
