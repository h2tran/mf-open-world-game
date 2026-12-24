// Emberfall Vale — all drawing: terrain, towns, landmarks, people, maps.
// The ground is painted once into an offscreen canvas at half scale; each
// frame blits the visible crop and draws the living things sorted by depth.

import { WORLD, TOWNS, LANDMARKS, ROADS, RIVER, LAKE, REGION_NAMES } from "./data.js";
import { biomeAt, noise } from "./world.js";

const GROUND_SCALE = 0.4;
let groundCanvas = null;

function mix(c1, c2, t) {
  return [0, 1, 2].map((i) => Math.round(c1[i] + (c2[i] - c1[i]) * t));
}
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

const PALETTE = {
  meadow: [122, 176, 92], meadowDry: [168, 188, 96], pine: [74, 128, 84],
  desert: [232, 196, 128], desertDeep: [216, 164, 96], snow: [238, 243, 250],
  coast: [238, 220, 170], water: [62, 140, 184], waterDeep: [38, 102, 156],
};

export function paintGround() {
  const w = Math.ceil(WORLD.w * GROUND_SCALE), h = Math.ceil(WORLD.h * GROUND_SCALE);
  groundCanvas = document.createElement("canvas");
  groundCanvas.width = w; groundCanvas.height = h;
  const g = groundCanvas.getContext("2d");
  const cell = 14; // world units per painted cell
  for (let y = 0; y < WORLD.h; y += cell) {
    for (let x = 0; x < WORLD.w; x += cell) {
      const b = biomeAt(x, y);
      const mottle = noise(x, y, 260);
      let c = mix(PALETTE.meadow, PALETTE.meadowDry, mottle);
      c = mix(c, PALETTE.pine, b.pine * 0.85);
      c = mix(c, mix(PALETTE.desert, PALETTE.desertDeep, mottle), b.desert);
      c = mix(c, PALETTE.coast, b.coast);
      c = mix(c, PALETTE.snow, b.snow);
      g.fillStyle = rgb(c);
      g.fillRect(x * GROUND_SCALE - 1, y * GROUND_SCALE - 1,
        cell * GROUND_SCALE + 2, cell * GROUND_SCALE + 2);
    }
  }
  const S = (v) => v * GROUND_SCALE;
  // The sea along the west edge, with a foam line.
  g.fillStyle = rgb(PALETTE.waterDeep);
  g.beginPath(); g.moveTo(0, 0);
  for (let y = 0; y <= WORLD.h; y += 90) g.lineTo(S(90 + noise(0, y, 500) * 130), S(y));
  g.lineTo(0, S(WORLD.h)); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 3;
  g.beginPath();
  for (let y = 0; y <= WORLD.h; y += 90) {
    const x = S(96 + noise(0, y, 500) * 130);
    y === 0 ? g.moveTo(x, 0) : g.lineTo(x, S(y));
  }
  g.stroke();
  // Mirror Lake and the river, banked in sand then filled with water.
  const strokePath = (pts, width, style) => {
    g.strokeStyle = style; g.lineWidth = width * GROUND_SCALE;
    g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath();
    pts.forEach(([x, y], i) => i === 0 ? g.moveTo(S(x), S(y)) : g.lineTo(S(x), S(y)));
    g.stroke();
  };
  g.fillStyle = rgb(PALETTE.coast);
  g.beginPath(); g.ellipse(S(LAKE.x), S(LAKE.y), S(LAKE.rx + 26), S(LAKE.ry + 26), 0, 0, 6.29); g.fill();
  const waterGrad = g.createRadialGradient(S(LAKE.x - 120), S(LAKE.y - 80), 10,
    S(LAKE.x), S(LAKE.y), S(LAKE.rx));
  waterGrad.addColorStop(0, "#7fc4e8"); waterGrad.addColorStop(1, rgb(PALETTE.water));
  g.fillStyle = waterGrad;
  g.beginPath(); g.ellipse(S(LAKE.x), S(LAKE.y), S(LAKE.rx), S(LAKE.ry), 0, 0, 6.29); g.fill();
  strokePath(RIVER, 118, rgb(PALETTE.coast));
  strokePath(RIVER, 92, rgb(PALETTE.water));
  strokePath(RIVER, 40, "rgba(160,215,245,.55)");
  // Roads: dark edge, packed earth, pale centre worn by cart wheels.
  for (const road of ROADS) {
    strokePath(road, 64, "rgba(120,92,58,.55)");
    strokePath(road, 50, "#c9a86e");
    strokePath(road, 30, "#dcbf8a");
  }
  // Town greens: a worn-earth plaza at each town heart.
  for (const t of TOWNS) {
    g.fillStyle = "rgba(201,168,110,.5)";
    g.beginPath(); g.ellipse(S(t.x), S(t.y), S(t.r * 0.55), S(t.r * 0.46), 0, 0, 6.29); g.fill();
    g.fillStyle = "rgba(122,176,92,.55)";
    g.beginPath(); g.ellipse(S(t.x), S(t.y), S(t.r * 0.3), S(t.r * 0.25), 0, 0, 6.29); g.fill();
  }
  return groundCanvas;
}

export function drawGround(ctx, cam, vw, vh) {
  ctx.drawImage(groundCanvas,
    cam.x * GROUND_SCALE, cam.y * GROUND_SCALE, vw * GROUND_SCALE, vh * GROUND_SCALE,
    0, 0, vw, vh);
}

// --- small painters, one per kind of thing in the vale ---

export function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 0.001 + t.x * 0.01) * 2;
  ctx.fillStyle = "rgba(40,60,30,.28)";
  ctx.beginPath(); ctx.ellipse(t.x + 8, t.y + 10, 26 * t.s, 9 * t.s, 0, 0, 6.29); ctx.fill();
  if (t.kind === "pine" || t.kind === "frostpine") {
    ctx.fillStyle = "#6b4a2f";
    ctx.fillRect(t.x - 4 * t.s, t.y - 16 * t.s, 8 * t.s, 20 * t.s);
    const greens = t.kind === "pine" ? ["#2e6b46", "#357a4f", "#3f8a5a"] : ["#3a6b62", "#478276", "#5a968a"];
    greens.forEach((c, i) => {
      const wdt = (58 - i * 14) * t.s, top = t.y - (44 + i * 30) * t.s;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(t.x - wdt / 2 + sway * i * 0.4, top + 44 * t.s);
      ctx.lineTo(t.x + sway * (i + 1) * 0.4, top);
      ctx.lineTo(t.x + wdt / 2 + sway * i * 0.4, top + 44 * t.s);
      ctx.closePath(); ctx.fill();
      if (t.kind === "frostpine") {
        ctx.fillStyle = "rgba(255,255,255,.8)";
        ctx.beginPath();
        ctx.moveTo(t.x - wdt / 4, top + 22 * t.s); ctx.lineTo(t.x, top);
        ctx.lineTo(t.x + wdt / 4, top + 22 * t.s); ctx.closePath(); ctx.fill();
      }
    });
  } else if (t.kind === "palm") {
    ctx.strokeStyle = "#8a6a42"; ctx.lineWidth = 7 * t.s; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(t.x, t.y);
    ctx.quadraticCurveTo(t.x + 10 * t.s, t.y - 44 * t.s, t.x + 22 * t.s, t.y - 74 * t.s); ctx.stroke();
    ctx.strokeStyle = "#4e9a52"; ctx.lineWidth = 5 * t.s;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.28 + t.hue;
      ctx.beginPath(); ctx.moveTo(t.x + 22 * t.s, t.y - 74 * t.s);
      ctx.quadraticCurveTo(t.x + 22 * t.s + Math.cos(a) * 34 * t.s,
        t.y - 74 * t.s + Math.sin(a) * 16 * t.s - 12 * t.s,
        t.x + 22 * t.s + Math.cos(a) * 52 * t.s,
        t.y - 74 * t.s + Math.sin(a) * 30 * t.s + 10 * t.s);
      ctx.stroke();
    }
  } else { // oak
    ctx.fillStyle = "#6b4a2f";
    ctx.fillRect(t.x - 5 * t.s, t.y - 30 * t.s, 10 * t.s, 34 * t.s);
    const blobs = [[0, -66, 40], [-30, -48, 28], [30, -50, 30], [0, -40, 34]];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = ["#4d8f3f", "#5da34a", "#6cb456", "#579c46"][i];
      ctx.beginPath(); ctx.arc(t.x + dx * t.s + sway, t.y + dy * t.s, r * t.s, 0, 6.29); ctx.fill();
    });
    ctx.fillStyle = "rgba(255,240,180,.35)";
    ctx.beginPath(); ctx.arc(t.x - 14 * t.s + sway, t.y - 78 * t.s, 16 * t.s, 0, 6.29); ctx.fill();
  }
}

export function drawHouse(ctx, h, time) {
  const { x, y, w, h: ht } = h;
  ctx.fillStyle = "rgba(50,40,25,.3)";
  ctx.beginPath(); ctx.ellipse(x + 10, y + ht * 0.52, w * 0.58, 14, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = h.wall;
  ctx.fillRect(x - w / 2, y - ht / 2, w, ht);
  ctx.fillStyle = "rgba(0,0,0,.08)";
  ctx.fillRect(x - w / 2, y + ht / 2 - 10, w, 10);
  // Roof: two slabs meeting at a ridge, with a warm gable.
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12, y - ht / 2 + 6);
  ctx.lineTo(x, y - ht / 2 - ht * 0.62);
  ctx.lineTo(x + w / 2 + 12, y - ht / 2 + 6);
  ctx.lineTo(x + w / 2 - 4, y - ht / 2 + 16);
  ctx.lineTo(x - w / 2 + 4, y - ht / 2 + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12, y - ht / 2 + 6); ctx.lineTo(x, y - ht / 2 - ht * 0.62);
  ctx.lineTo(x, y - ht / 2 + 12); ctx.lineTo(x - w / 2 + 4, y - ht / 2 + 16);
  ctx.closePath(); ctx.fill();
  if (h.chimney) {
    ctx.fillStyle = "#9a8a7a";
    ctx.fillRect(x + w * 0.24, y - ht / 2 - ht * 0.52, 13, 30);
    for (let i = 0; i < 3; i++) {
      const ph = ((time * 0.00022 + i / 3 + x * 0.001) % 1);
      ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - ph)})`;
      ctx.beginPath();
      ctx.arc(x + w * 0.24 + 6 + ph * 26, y - ht / 2 - ht * 0.52 - ph * 52, 6 + ph * 13, 0, 6.29);
      ctx.fill();
    }
  }
  // Door and glowing windows.
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(x - 10, y + ht / 2 - 34, 20, 34);
  ctx.fillStyle = "#ffd98a";
  ctx.fillRect(x - w / 2 + 12, y - 8, 15, 15);
  ctx.fillRect(x + w / 2 - 27, y - 8, 15, 15);
  ctx.strokeStyle = "rgba(107,74,47,.8)"; ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2 + 12, y - 8, 15, 15);
  ctx.strokeRect(x + w / 2 - 27, y - 8, 15, 15);
}

export function drawLandmark(ctx, l, time, lit) {
  const { x, y } = l;
  ctx.fillStyle = "rgba(50,40,25,.28)";
  ctx.beginPath(); ctx.ellipse(x + 12, y + 16, 74, 18, 0, 0, 6.29); ctx.fill();
  const stone = "#b8b2a4", stoneDark = "#8f887a";
  if (l.kind === "tower" || l.kind === "lighthouse" || l.kind === "beacon") {
    const H = l.kind === "beacon" ? 210 : 240;
    const grad = ctx.createLinearGradient(x - 46, 0, x + 46, 0);
    grad.addColorStop(0, stoneDark); grad.addColorStop(0.45, "#e8e2d2"); grad.addColorStop(1, stone);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 48, y + 14); ctx.lineTo(x - 30, y - H); ctx.lineTo(x + 30, y - H);
    ctx.lineTo(x + 48, y + 14); ctx.closePath(); ctx.fill();
    if (l.kind === "lighthouse") {
      ctx.fillStyle = "#c94f43";
      ctx.fillRect(x - 39, y - H * 0.62, 78, 34);
      ctx.fillRect(x - 44, y - H * 0.3, 88, 34);
    }
    ctx.fillStyle = stoneDark;
    ctx.fillRect(x - 40, y - H - 16, 80, 18);
    for (let i = -3; i <= 3; i++) ctx.fillRect(x + i * 12 - 4, y - H - 30, 9, 16);
    // The fire bowl: lit beacons glow and throw sparks.
    const isLit = lit || l.kind === "lighthouse";
    if (isLit) {
      const flick = 1 + Math.sin(time * 0.012 + x) * 0.16;
      const glow = ctx.createRadialGradient(x, y - H - 44, 4, x, y - H - 44, 120 * flick);
      glow.addColorStop(0, "rgba(255,196,92,.85)");
      glow.addColorStop(0.4, "rgba(255,140,60,.35)");
      glow.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y - H - 44, 120 * flick, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#ffcf7a";
      ctx.beginPath();
      ctx.moveTo(x - 17, y - H - 30);
      ctx.quadraticCurveTo(x - 6, y - H - 74 * flick, x, y - H - 88 * flick);
      ctx.quadraticCurveTo(x + 8, y - H - 66 * flick, x + 17, y - H - 30);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ff8a3d";
      ctx.beginPath();
      ctx.moveTo(x - 9, y - H - 30);
      ctx.quadraticCurveTo(x, y - H - 58 * flick, x + 9, y - H - 30);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = "#4a4238";
      ctx.beginPath(); ctx.ellipse(x, y - H - 32, 22, 8, 0, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = "#5a4632";
    ctx.fillRect(x - 13, y - 36, 26, 50);
    ctx.fillStyle = "#ffd98a";
    ctx.fillRect(x - 7, y - H * 0.55, 14, 20);
  } else if (l.kind === "mill") {
    ctx.fillStyle = "#e6d7b8"; ctx.fillRect(x - 44, y - 96, 88, 110);
    ctx.fillStyle = "#8f5a3c";
    ctx.beginPath(); ctx.moveTo(x - 56, y - 92); ctx.lineTo(x, y - 150); ctx.lineTo(x + 56, y - 92);
    ctx.closePath(); ctx.fill();
    const a = time * 0.00035;
    ctx.strokeStyle = "#f3e9d2"; ctx.lineWidth = 7; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const ang = a + (i * Math.PI) / 2;
      ctx.beginPath(); ctx.moveTo(x, y - 118);
      ctx.lineTo(x + Math.cos(ang) * 92, y - 118 + Math.sin(ang) * 92); ctx.stroke();
      ctx.fillStyle = "rgba(243,233,210,.85)";
      const ex = x + Math.cos(ang) * 92, ey = y - 118 + Math.sin(ang) * 92;
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang + 0.5);
      ctx.fillRect(-4, -20, 30, 40); ctx.restore();
    }
    ctx.fillStyle = "#6b4a2f"; ctx.beginPath(); ctx.arc(x, y - 118, 11, 0, 6.29); ctx.fill();
    ctx.fillRect(x - 12, y - 34, 24, 48);
  } else if (l.kind === "falls") {
    ctx.fillStyle = "#7d8a96";
    ctx.beginPath();
    ctx.moveTo(x - 130, y + 30); ctx.lineTo(x - 70, y - 150); ctx.lineTo(x + 80, y - 165);
    ctx.lineTo(x + 135, y + 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#95a5b2";
    ctx.beginPath();
    ctx.moveTo(x - 70, y - 150); ctx.lineTo(x + 10, y - 158); ctx.lineTo(x - 10, y + 30);
    ctx.lineTo(x - 130, y + 30); ctx.closePath(); ctx.fill();
    const fall = ctx.createLinearGradient(0, y - 150, 0, y + 46);
    fall.addColorStop(0, "rgba(220,245,255,.95)"); fall.addColorStop(1, "rgba(120,190,235,.75)");
    ctx.fillStyle = fall;
    ctx.fillRect(x - 26, y - 152, 52, 198);
    ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const off = ((time * 0.14 + i * 47) % 198);
      ctx.beginPath(); ctx.moveTo(x - 18 + i * 9, y - 152 + off);
      ctx.lineTo(x - 18 + i * 9, y - 118 + off); ctx.stroke();
    }
    ctx.fillStyle = "rgba(200,235,255,.85)";
    ctx.beginPath(); ctx.ellipse(x, y + 52, 86, 20, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.beginPath(); ctx.ellipse(x, y + 46, 52, 12, 0, 0, 6.29); ctx.fill();
  } else if (l.kind === "arch") {
    ctx.strokeStyle = "#efe6d0"; ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const t = i / 5, bx = x - 150 + t * 300, bh = 190 - Math.abs(t - 0.5) * 150;
      ctx.lineWidth = 15 - Math.abs(t - 0.5) * 8;
      ctx.beginPath(); ctx.moveTo(bx, y + 26);
      ctx.quadraticCurveTo(bx + 8, y - bh * 0.7, bx + (t < 0.5 ? 66 : -66), y - bh);
      ctx.stroke();
    }
    ctx.fillStyle = "#e4d8bc";
    ctx.beginPath(); ctx.ellipse(x + 196, y + 6, 62, 34, -0.25, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#3a3428";
    ctx.beginPath(); ctx.arc(x + 214, y - 8, 10, 0, 6.29); ctx.fill();
    for (let i = 0; i < 5; i++) ctx.fillRect(x + 168 + i * 15, y + 24, 7, 22);
  } else if (l.kind === "stones") {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.28, sx = x + Math.cos(a) * 105, sy = y + Math.sin(a) * 58;
      const hh = 74 + (i % 3) * 26;
      ctx.fillStyle = i % 2 ? stone : stoneDark;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.sin(i * 2.4) * 0.09);
      ctx.beginPath();
      ctx.moveTo(-17, 12); ctx.lineTo(-13, -hh); ctx.lineTo(12, -hh - 8); ctx.lineTo(17, 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(-13, -hh, 9, hh + 8);
      ctx.restore();
    }
    const pulse = 0.5 + Math.sin(time * 0.002) * 0.5;
    ctx.fillStyle = `rgba(255,214,140,${0.14 + pulse * 0.16})`;
    ctx.beginPath(); ctx.ellipse(x, y + 4, 78, 38, 0, 0, 6.29); ctx.fill();
  } else if (l.kind === "bridge") {
    ctx.fillStyle = "#9a7a52";
    ctx.fillRect(x - 170, y - 26, 340, 52);
    ctx.fillStyle = "#b08d5e";
    for (let i = 0; i < 12; i++) ctx.fillRect(x - 166 + i * 28, y - 26, 24, 52);
    ctx.fillStyle = "#7d5f3c";
    ctx.fillRect(x - 170, y - 40, 340, 12); ctx.fillRect(x - 170, y + 28, 340, 12);
    for (let i = 0; i < 9; i++) {
      ctx.fillRect(x - 160 + i * 40, y - 56, 9, 26);
      ctx.fillRect(x - 160 + i * 40, y + 30, 9, 26);
    }
    ctx.fillStyle = stone;
    ctx.fillRect(x - 178, y - 58, 26, 116); ctx.fillRect(x + 152, y - 58, 26, 116);
  } else if (l.kind === "shrine") {
    ctx.fillStyle = stone; ctx.fillRect(x - 52, y - 8, 104, 20);
    ctx.fillRect(x - 44, y - 92, 14, 86); ctx.fillRect(x + 30, y - 92, 14, 86);
    ctx.fillStyle = "#a84a3c";
    ctx.beginPath(); ctx.moveTo(x - 68, y - 88); ctx.lineTo(x, y - 138); ctx.lineTo(x + 68, y - 88);
    ctx.closePath(); ctx.fill();
    const glow = ctx.createRadialGradient(x, y - 44, 2, x, y - 44, 56);
    glow.addColorStop(0, "rgba(255,214,140,.9)"); glow.addColorStop(1, "rgba(255,180,80,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 44, 56, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#ffcf7a";
    ctx.beginPath(); ctx.moveTo(x - 8, y - 26);
    ctx.quadraticCurveTo(x, y - 66 - Math.sin(time * 0.01) * 5, x + 8, y - 26);
    ctx.closePath(); ctx.fill();
  } else if (l.kind === "ruin") {
    ctx.fillStyle = stoneDark;
    ctx.fillRect(x - 120, y - 110, 240, 124);
    ctx.fillStyle = stone;
    ctx.fillRect(x - 120, y - 110, 240, 20);
    ctx.fillRect(x - 120, y - 160, 64, 174);
    ctx.beginPath();
    ctx.moveTo(x - 120, y - 160); ctx.lineTo(x - 88, y - 196); ctx.lineTo(x - 56, y - 160);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#3a3f4a";
    ctx.beginPath(); ctx.arc(x, y - 6, 34, Math.PI, 0); ctx.fillRect(x - 34, y - 6, 68, 22); ctx.fill();
    ctx.fillRect(x - 100, y - 140, 22, 34); ctx.fillRect(x + 60, y - 78, 26, 40);
    ctx.fillStyle = "#5da34a";
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(x - 105 + i * 34, y - 104 + Math.sin(i * 3.1) * 8, 15, 0, 6.29); ctx.fill();
    }
  }
  // Name plate under every landmark, like a signpost carved by the road.
  ctx.font = "600 17px Georgia, serif";
  ctx.textAlign = "center";
  const tw = ctx.measureText(l.name).width;
  ctx.fillStyle = "rgba(28,22,44,.72)";
  ctx.beginPath(); ctx.roundRect(x - tw / 2 - 12, y + 34, tw + 24, 27, 13); ctx.fill();
  ctx.fillStyle = "#ffe9b8";
  ctx.fillText(l.name, x, y + 53);
}

export function drawPerson(ctx, p, time, opts = {}) {
  const bob = p.moving ? Math.abs(Math.sin(time * 0.012 + (p.phase || 0))) * 4 : Math.sin(time * 0.002 + (p.phase || 0)) * 1.2;
  const legSwing = p.moving ? Math.sin(time * 0.012 + (p.phase || 0)) * 9 : 0;
  ctx.fillStyle = "rgba(40,40,30,.32)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 17, 6, 0, 0, 6.29); ctx.fill();
  // Legs and boots.
  ctx.strokeStyle = "#4a3b2c"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(p.x - 5, p.y - 16 - bob * 0.4);
  ctx.lineTo(p.x - 5 + legSwing * 0.7, p.y + 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 5, p.y - 16 - bob * 0.4);
  ctx.lineTo(p.x + 5 - legSwing * 0.7, p.y + 2); ctx.stroke();
  // Coat with a belt, swinging arms.
  ctx.fillStyle = p.coat;
  ctx.beginPath();
  ctx.moveTo(p.x - 13, p.y - 14 - bob);
  ctx.quadraticCurveTo(p.x - 15, p.y - 44 - bob, p.x, p.y - 46 - bob);
  ctx.quadraticCurveTo(p.x + 15, p.y - 44 - bob, p.x + 13, p.y - 14 - bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = p.coat; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(p.x - 12, p.y - 40 - bob);
  ctx.lineTo(p.x - 18, p.y - 18 - bob - legSwing * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 12, p.y - 40 - bob);
  ctx.lineTo(p.x + 18, p.y - 18 - bob + legSwing * 0.5); ctx.stroke();
  ctx.fillStyle = "#5a4632"; ctx.fillRect(p.x - 12, p.y - 24 - bob, 24, 5);
  if (opts.satchel) {
    ctx.fillStyle = "#a8743c"; ctx.fillRect(p.x + 8, p.y - 30 - bob, 15, 17);
    ctx.fillStyle = "#c98f4e"; ctx.fillRect(p.x + 8, p.y - 30 - bob, 15, 6);
  }
  // Head, hair, and for the courier a teal hood with a scarf.
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(p.x, p.y - 56 - bob, 12, 0, 6.29); ctx.fill();
  if (opts.hood) {
    ctx.fillStyle = "#1f7a72";
    ctx.beginPath(); ctx.arc(p.x, p.y - 58 - bob, 15, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x - 15, p.y - 58 - bob); ctx.lineTo(p.x - 10, p.y - 38 - bob);
    ctx.lineTo(p.x - 3, p.y - 48 - bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e8a13c";
    ctx.fillRect(p.x - 11, p.y - 47 - bob, 22, 6);
    const flutter = Math.sin(time * 0.008) * 4;
    ctx.beginPath();
    ctx.moveTo(p.x - 11, p.y - 44 - bob);
    ctx.quadraticCurveTo(p.x - 26, p.y - 40 - bob + flutter, p.x - 34, p.y - 30 - bob + flutter);
    ctx.lineTo(p.x - 20, p.y - 34 - bob); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = p.hair || "#5a4632";
    ctx.beginPath(); ctx.arc(p.x, p.y - 60 - bob, 12.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(p.x - 12.5, p.y - 60 - bob, 5, 15);
    ctx.fillRect(p.x + 7.5, p.y - 60 - bob, 5, 15);
  }
  ctx.fillStyle = "#3a2c20";
  const look = (p.face || 1) * 3;
  ctx.beginPath(); ctx.arc(p.x - 4 + look, p.y - 55 - bob, 1.7, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 4 + look, p.y - 55 - bob, 1.7, 0, 6.29); ctx.fill();
  if (opts.name) {
    ctx.font = "600 14.5px Georgia, serif"; ctx.textAlign = "center";
    const tw = ctx.measureText(opts.name).width;
    ctx.fillStyle = "rgba(28,22,44,.66)";
    ctx.beginPath(); ctx.roundRect(p.x - tw / 2 - 9, p.y - 102 - bob, tw + 18, 23, 11); ctx.fill();
    ctx.fillStyle = "#fff3d6"; ctx.fillText(opts.name, p.x, p.y - 86 - bob);
  }
  if (opts.marker) {
    const bounce = Math.sin(time * 0.006) * 5;
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 30px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("!", p.x, p.y - 108 + bounce);
  }
}

export function drawHorseCart(ctx, cart, time) {
  const { x, y, angle } = cart;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = "rgba(40,40,30,.3)";
  ctx.beginPath(); ctx.ellipse(4, 16, 86, 17, 0, 0, 6.29); ctx.fill();
  const trot = cart.moving ? Math.sin(time * 0.016) : 0;
  // Horse.
  ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 8; ctx.lineCap = "round";
  [[38, -10, trot], [38, 10, -trot], [74, -10, -trot], [74, 10, trot]].forEach(([lx, ly, sw]) => {
    ctx.beginPath(); ctx.moveTo(lx, ly);
    ctx.lineTo(lx + sw * 13, ly + (ly < 0 ? -4 : 14)); ctx.stroke();
  });
  ctx.fillStyle = "#96683c";
  ctx.beginPath(); ctx.ellipse(56, 0, 40, 19, 0, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(84, -12); ctx.quadraticCurveTo(112, -34, 126, -26);
  ctx.lineTo(132, -12); ctx.quadraticCurveTo(112, -2, 92, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5a3d22";
  ctx.beginPath();
  ctx.moveTo(88, -16); ctx.quadraticCurveTo(108, -40, 122, -30);
  ctx.quadraticCurveTo(104, -26, 94, -6); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -6); ctx.quadraticCurveTo(-4, 2 + trot * 6, -8, 22);
  ctx.lineTo(8, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2c1e12";
  ctx.beginPath(); ctx.arc(118, -20, 3, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#c94f43"; ctx.fillRect(40, -19, 30, 10); // saddle blanket
  // Shafts and cart.
  ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(30, -14); ctx.lineTo(-16, -20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, 14); ctx.lineTo(-16, 20); ctx.stroke();
  ctx.fillStyle = "#a8743c";
  ctx.beginPath(); ctx.roundRect(-84, -34, 72, 68, 8); ctx.fill();
  ctx.fillStyle = "#c98f4e";
  ctx.beginPath(); ctx.roundRect(-84, -34, 72, 20, 8); ctx.fill();
  ctx.fillStyle = "#e8d9b0"; // canvas cover
  ctx.beginPath();
  ctx.moveTo(-82, -30); ctx.quadraticCurveTo(-48, -62, -14, -30);
  ctx.lineTo(-14, -12); ctx.quadraticCurveTo(-48, -36, -82, -12);
  ctx.closePath(); ctx.fill();
  // Wheels with spokes, turning with travel.
  for (const wy of [-40, 40]) {
    ctx.save(); ctx.translate(-48, wy); ctx.rotate(cart.wheel || 0);
    ctx.strokeStyle = "#5a4632"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, 6.29); ctx.stroke();
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 20, -Math.sin(a) * 20);
      ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawCampfire(ctx, f, time) {
  ctx.fillStyle = "#6e6257";
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28;
    ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 24, f.y + Math.sin(a) * 13, 8, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(f.x - 20, f.y + 8); ctx.lineTo(f.x + 18, f.y - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(f.x + 20, f.y + 8); ctx.lineTo(f.x - 18, f.y - 4); ctx.stroke();
  const flick = 1 + Math.sin(time * 0.013 + f.x) * 0.18;
  const glow = ctx.createRadialGradient(f.x, f.y - 14, 2, f.x, f.y - 14, 92);
  glow.addColorStop(0, "rgba(255,190,90,.55)"); glow.addColorStop(1, "rgba(255,140,50,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(f.x, f.y - 14, 92, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#ff9a3d";
  ctx.beginPath(); ctx.moveTo(f.x - 15, f.y + 4);
  ctx.quadraticCurveTo(f.x - 4, f.y - 38 * flick, f.x + 2, f.y - 52 * flick);
  ctx.quadraticCurveTo(f.x + 12, f.y - 30 * flick, f.x + 15, f.y + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.moveTo(f.x - 8, f.y + 4);
  ctx.quadraticCurveTo(f.x, f.y - 28 * flick, f.x + 8, f.y + 4);
  ctx.closePath(); ctx.fill();
}

export function drawCollectible(ctx, item, kind, time) {
  if (item.taken) return;
  const bob = Math.sin(time * 0.004 + item.x * 0.02) * 5;
  if (kind === "shard") {
    const glow = ctx.createRadialGradient(item.x, item.y - 18 + bob, 2, item.x, item.y - 18 + bob, 44);
    glow.addColorStop(0, "rgba(255,220,120,.8)"); glow.addColorStop(1, "rgba(255,200,80,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(item.x, item.y - 18 + bob, 44, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.save(); ctx.translate(item.x, item.y - 18 + bob); ctx.rotate(Math.sin(time * 0.002 + item.id) * 0.4);
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(11, 0); ctx.lineTo(0, 20); ctx.lineTo(-11, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(11, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    ctx.strokeStyle = "#3f8f5a"; ctx.lineWidth = 3; ctx.lineCap = "round";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(item.x + i * 7, item.y + 6);
      ctx.quadraticCurveTo(item.x + i * 10, item.y - 12, item.x + i * 13, item.y - 22 + bob * 0.3);
      ctx.stroke();
      ctx.fillStyle = "#c9b8f0";
      ctx.beginPath(); ctx.arc(item.x + i * 13, item.y - 25 + bob * 0.3, 6.5, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#efe8ff";
      ctx.beginPath(); ctx.arc(item.x + i * 13 - 2, item.y - 27 + bob * 0.3, 2.6, 0, 6.29); ctx.fill();
    }
  }
}

// --- maps: the minimap in the corner and the full parchment map ---

function drawMapBase(ctx, w, h) {
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.fillStyle = "#e9dcba"; ctx.fillRect(0, 0, w, h);
  const cell = 26;
  for (let y = 0; y < WORLD.h; y += cell * 2.2) {
    for (let x = 0; x < WORLD.w; x += cell * 2.2) {
      const b = biomeAt(x, y);
      let c = mix([150, 186, 112], [196, 205, 130], noise(x, y, 300));
      c = mix(c, [104, 150, 104], b.pine * 0.8);
      c = mix(c, [236, 205, 146], b.desert);
      c = mix(c, [240, 230, 196], b.coast);
      c = mix(c, [246, 248, 252], b.snow);
      ctx.fillStyle = rgb(c);
      ctx.fillRect(x * sx - 1, y * sy - 1, cell * 2.2 * sx + 2, cell * 2.2 * sy + 2);
    }
  }
  ctx.fillStyle = "#6fa8c8";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let y = 0; y <= WORLD.h; y += 160) ctx.lineTo((90 + noise(0, y, 500) * 130) * sx, y * sy);
  ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(LAKE.x * sx, LAKE.y * sy, LAKE.rx * sx, LAKE.ry * sy, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#6fa8c8"; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(2, 60 * sx);
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x * sx, y * sy) : ctx.lineTo(x * sx, y * sy));
  ctx.stroke();
  ctx.strokeStyle = "#b08a52"; ctx.lineWidth = Math.max(1.6, 34 * sx);
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x * sx, y * sy) : ctx.lineTo(x * sx, y * sy));
    ctx.stroke();
  }
  return { sx, sy };
}

export function drawMinimap(ctx, state, time) {
  const w = 196, h = 147;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(0, 0, w, h, 12); ctx.clip();
  const { sx, sy } = drawMapBase(ctx, w, h);
  for (const t of TOWNS) {
    ctx.fillStyle = "#8a5a34";
    ctx.fillRect(t.x * sx - 3.5, t.y * sy - 3.5, 7, 7);
  }
  const target = state.questTarget;
  if (target) {
    const pulse = 5 + Math.sin(time * 0.006) * 2;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(target.x * sx, target.y * sy, pulse, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#a8741c"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(state.player.x * sx, state.player.y * sy, 4.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#1f7a72"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,214,140,.65)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(1, 1, w - 2, h - 2, 12); ctx.stroke();
  ctx.fillStyle = "#fff3d6"; ctx.font = "bold 13px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("N ↑", 8, 18);
}

export function drawFullMap(ctx, state, time) {
  const w = 980, h = 735, ox = (1280 - w) / 2, oy = (720 - h) / 2 + 6;
  ctx.fillStyle = "rgba(12,12,26,.72)"; ctx.fillRect(0, 0, 1280, 720);
  ctx.save(); ctx.translate(ox, oy);
  ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 40;
  ctx.fillStyle = "#e9dcba"; ctx.fillRect(0, 0, w, h);
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.beginPath(); ctx.rect(14, 14, w - 28, h - 28); ctx.clip();
  ctx.translate(14, 14);
  const { sx, sy } = drawMapBase(ctx, w - 28, h - 28);
  ctx.fillStyle = "rgba(90,70,45,.75)";
  ctx.font = "italic 19px Georgia, serif"; ctx.textAlign = "center";
  for (const r of REGION_NAMES) ctx.fillText(r.name, r.x * sx, r.y * sy);
  ctx.font = "italic 17px Georgia, serif";
  ctx.fillText("Mirror Lake", LAKE.x * sx, (LAKE.y + 40) * sy);
  ctx.fillText("the Sable Sea", 120 * sx + 30, 2400 * sy);
  // The courier's route so far, dotted in teal.
  ctx.strokeStyle = "rgba(31,122,114,.85)"; ctx.lineWidth = 3;
  ctx.setLineDash([2, 9]); ctx.lineCap = "round";
  ctx.beginPath();
  state.trail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x * sx, p.y * sy) : ctx.lineTo(p.x * sx, p.y * sy));
  ctx.stroke(); ctx.setLineDash([]);
  for (const l of LANDMARKS) {
    ctx.fillStyle = "#7a5a2e";
    ctx.beginPath(); ctx.arc(l.x * sx, l.y * sy, 5, 0, 6.29); ctx.fill();
    ctx.font = "600 15.5px Georgia, serif"; ctx.fillStyle = "#4a3a22";
    ctx.fillText(l.name, l.x * sx, l.y * sy - 11);
  }
  for (const t of TOWNS) {
    ctx.fillStyle = "#8a4a2e";
    ctx.fillRect(t.x * sx - 7, t.y * sy - 7, 14, 14);
    ctx.strokeStyle = "#fff3d6"; ctx.lineWidth = 2; ctx.strokeRect(t.x * sx - 7, t.y * sy - 7, 14, 14);
    ctx.font = "bold 21px Georgia, serif"; ctx.fillStyle = "#3a2a16";
    ctx.fillText(t.name, t.x * sx, t.y * sy - 16);
  }
  const target = state.questTarget;
  if (target) {
    const pulse = 13 + Math.sin(time * 0.006) * 4;
    ctx.strokeStyle = "#e8a13c"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(target.x * sx, target.y * sy, pulse, 0, 6.29); ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(target.x * sx, target.y * sy, 6, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = "#1f7a72";
  ctx.beginPath(); ctx.arc(state.player.x * sx, state.player.y * sy, 8, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = "bold 15px Georgia, serif"; ctx.fillStyle = "#14524c";
  ctx.fillText("you are here", state.player.x * sx, state.player.y * sy + 26);
  ctx.restore();
  ctx.strokeStyle = "#a8843e"; ctx.lineWidth = 3; ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.fillStyle = "#4a3a22"; ctx.font = "bold 30px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("✦  Emberfall Vale  ✦", w / 2, 44);
  ctx.font = "16px Georgia, serif"; ctx.fillStyle = "#7a6238";
  ctx.fillText("drawn by Sella's brother · roads in brown · your route dotted · M to close", w / 2, h - 20);
  // Compass rose.
  ctx.save(); ctx.translate(w - 74, 84);
  ctx.fillStyle = "#a8843e";
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(8, 0); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.font = "bold 19px Georgia, serif"; ctx.fillStyle = "#4a3a22";
  ctx.fillText("N", 0, -42);
  ctx.restore();
  ctx.restore();
}

export function drawCompass(ctx, heading, targetAngle) {
  const w = 420, h = 30;
  ctx.clearRect(0, 0, w, h);
  ctx.font = "bold 15px Georgia, serif"; ctx.textAlign = "center";
  const dirs = [[0, "N"], [Math.PI / 2, "E"], [Math.PI, "S"], [-Math.PI / 2, "W"]];
  for (const [ang, label] of dirs) {
    let d = ang - heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const x = w / 2 + (d / (Math.PI / 2)) * (w / 2 - 26);
    if (x < 14 || x > w - 14) continue;
    ctx.fillStyle = label === "N" ? "#ffd166" : "#efe6cf";
    ctx.fillText(label, x, 20);
  }
  if (targetAngle !== null) {
    let d = targetAngle - heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const x = Math.max(16, Math.min(w - 16, w / 2 + (d / (Math.PI / 2)) * (w / 2 - 26)));
    ctx.fillStyle = "#9fe8c0";
    ctx.beginPath(); ctx.moveTo(x, 6); ctx.lineTo(x - 6, 18); ctx.lineTo(x + 6, 18);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#fff3d6";
  ctx.fillRect(w / 2 - 1, 3, 2, 9);
}
