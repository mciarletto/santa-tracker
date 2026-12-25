'use strict';
/* Retro Santa Tracker
 * Map: Web-Mercator world, rasterized at low resolution and scaled up for a chunky pixel look.
 * World coordinates: x,y in [0,1] (x wraps). cam.s = world width in device pixels.
 * URL options: ?demo        play the whole night in about 4 minutes (loops)
 *              ?time=ISO    pretend it's this moment, e.g. ?time=2026-12-25T06:30:00Z
 *              ?speed=N     run the clock N times faster (with ?time)
 */

const NORTH_POLE = { lat: 79, lon: 15 }; // up above Europe, on the ice
const ICE_LAT = 74; // the Arctic Ocean is frozen north of about here
const LAT_TOP = 86, LAT_BOT = -64;
const DEPART_LEAD = 45 * 60e3;   // leaves the pole 45 min before the first stop
const RETURN_TIME = 60 * 60e3;   // flight home after the last stop
const TIER_ZOOM = { 1: 0, 2: 2.2, 3: 4 };     // how far you must zoom in before a city appears
const LABEL_ZOOM = { 1: 2.5, 2: 5, 3: 7 };    // ...and before its name appears
let shown = [];

const $ = id => document.getElementById(id);
const canvas = $('map'), ctx = canvas.getContext('2d');
const base = document.createElement('canvas'), bctx = base.getContext('2d');
const mask = document.createElement('canvas'), mctx = mask.getContext('2d', { willReadFrequently: true });
const bord = document.createElement('canvas'), dctx = bord.getContext('2d', { willReadFrequently: true });

let W = 0, H = 0, B = 4, DPR = 1;
const cam = { x: 0.5, y: 0.4, s: 1000 };
let view = { k: 1, ox: 0, oy: 0 }, baseKey = '';
let world = null, stops = [], towns = [], places = [], legs = [];
let follow = false, anim = null;
let home = null;
let fontPx = 8;

const merc = (lat, lon) => {
  lat = Math.max(-85, Math.min(85, lat));
  return [(lon + 180) / 360, 0.5 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI)];
};
const Y_TOP = merc(LAT_TOP, 0)[1], Y_BOT = merc(LAT_BOT, 0)[1], Y_POLEVIEW = merc(86, 0)[1];

/* ---------------- clock ---------------- */
const params = new URLSearchParams(location.search);
// The clock: real time, unless test mode or demo mode changes it.
const clk = { base: Date.now(), real: Date.now(), speed: 1, paused: false };
let demo = false, demoSpan = 0, demoFrom = 0;
function simNow() {
  if (clk.paused) return clk.base;
  const t = clk.base + (Date.now() - clk.real) * clk.speed;
  if (demo) return demoFrom + (((t - demoFrom) % demoSpan) + demoSpan) % demoSpan;
  return t;
}
function setSim(t) { clk.base = t; clk.real = Date.now(); }
function setSpeed(sp) { setSim(simNow()); clk.speed = sp; }
function setPaused(p) { setSim(simNow()); clk.paused = p; }

/* ---------------- data ---------------- */
function decodeRings(list, Q) {
  return list.map(rings => {
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    const rs = rings.map(d => {
      const a = new Float64Array(d.length); let x = 0, y = 0;
      for (let i = 0; i < d.length; i += 2) {
        x += d[i]; y += d[i + 1]; a[i] = x / Q; a[i + 1] = y / Q;
        if (a[i] < bx0) bx0 = a[i]; if (a[i] > bx1) bx1 = a[i];
        if (a[i + 1] < by0) by0 = a[i + 1]; if (a[i + 1] > by1) by1 = a[i + 1];
      }
      return a;
    });
    // Keep every polygon's left edge inside [0,1) so the wrap-around loop finds it.
    const sh = -Math.floor(bx0);
    if (sh) { for (const a of rs) for (let i = 0; i < a.length; i += 2) a[i] += sh; bx0 += sh; bx1 += sh; }
    return { rings: rs, bx0, by0, bx1, by1 };
  });
}
const decodeLines = (list, Q) => decodeRings(list.map(l => [l]), Q);

function seasonOffset(now) {
  // Route times are stored for 2026. Shift them to this season's Christmas.
  const d = new Date(now);
  let y = d.getUTCFullYear();
  if (d.getUTCMonth() < 6) y -= 1;
  return Date.UTC(y, 11, 25) - Date.UTC(2026, 11, 25);
}

function buildLegs(route, now) {
  const off = seasonOffset(now);
  const prep = c => { const [x, y] = merc(c.lat, c.lon); return { ...c, x, y, sprite: c.landmark ? LANDMARK_SPRITE[c.landmark] : null }; };
  stops = route.stops.map(c => ({ ...prep(c), T: Date.parse(c.utc) + off, L: Date.parse(c.leave) + off }));
  towns = route.towns.map(c => ({ ...prep(c), T: stops[c.via].T }));
  places = stops.concat(towns);
  // Presents for each stop cover the stop and the towns it delivers to. Scaled to about 1.9 billion in all.
  const raw = stops.map(s => s.pop + 150000);
  for (const w of route.towns) raw[w.via] += w.pop + 50000;
  const k = 1.9e9 / raw.reduce((a, b) => a + b, 0);
  let total = 0;
  stops.forEach((s, i) => { total += Math.round(raw[i] * k + (hash(i, 99) % 5000) * 13); s.presents = total; });
  const [px, py] = merc(NORTH_POLE.lat, NORTH_POLE.lon);
  const pole = { lat: NORTH_POLE.lat, lon: NORTH_POLE.lon, x: px, y: py };
  legs = { depart: stops[0].T - DEPART_LEAD, back: stops[stops.length - 1].L + RETURN_TIME, pole };
}

/* Where Santa is at time t. */
function santa(t) {
  const P = legs.pole, N = stops.length;
  const fly = (A, Bp, f, from, to) => {
    let dl = ((Bp.lon - A.lon + 540) % 360) - 180;
    const lon = A.lon + dl * f, lat = A.lat + (Bp.lat - A.lat) * f;
    return { lat, lon, dir: dl < -0.01 ? -1 : dl > 0.01 ? 1 : 0, from, to };
  };
  if (t < legs.depart) return { mode: 'pole', lat: P.lat, lon: P.lon, dir: -1, visited: 0 };
  if (t < stops[0].T) {
    const s = fly(P, stops[0], (t - legs.depart) / DEPART_LEAD, null, 0);
    return { ...s, mode: 'takeoff', visited: 0 };
  }
  for (let i = 0; i < N; i++) {
    const S = stops[i];
    if (t < S.L) return { mode: 'deliver', lat: S.lat, lon: S.lon, dir: -1, at: i, visited: i + 1 };
    if (i + 1 < N && t < stops[i + 1].T) {
      const s = fly(S, stops[i + 1], (t - S.L) / (stops[i + 1].T - S.L), i, i + 1);
      return { ...s, mode: 'fly', visited: i + 1 };
    }
  }
  const last = stops[N - 1];
  if (t < legs.back) {
    const s = fly(last, P, (t - last.L) / RETURN_TIME, N - 1, null);
    return { ...s, mode: 'return', visited: N };
  }
  return { mode: 'done', lat: P.lat, lon: P.lon, dir: -1, visited: N };
}

/* ---------------- camera ---------------- */
const sMin = () => W * 0.35;
const sMax = () => 120000 * DPR;
function clampCam() {
  cam.s = Math.max(sMin(), Math.min(sMax(), cam.s));
  cam.x = ((cam.x % 1) + 1) % 1;
  const hh = H / 2 / cam.s;
  // Up top, allow room to center the North Pole even when zoomed in.
  const top = Math.min(Y_TOP + hh, Y_POLEVIEW);
  if (Y_BOT - top <= hh * 2) cam.y = Math.max(Y_BOT - hh, Math.min(Y_TOP + hh, cam.y)); // whole map fits: keep it all on screen
  else cam.y = Math.max(top, Math.min(Y_BOT - hh, cam.y));
}
const defaultZoom = () => (H > W ? W * 4 : W * 2.5);
// Center of the part of the screen that no panel covers, in device pixels.
let focusCache = null, focusAt = 0;
function focusPoint() {
  if (focusCache && performance.now() - focusAt < 300) return focusCache;
  const fr = freeRect();
  focusCache = { x: (fr.l + fr.r) / 2 * DPR, y: (fr.t + fr.b) / 2 * DPR }; focusAt = performance.now();
  return focusCache;
}
// Your house: zoomed in, centered in the open part of the screen.
const homeZoom = () => 12800 * DPR; // about a few hundred miles across on any screen
function homeCam(s) {
  const [x, y] = merc(home.lat, home.lon), f = focusPoint();
  const up = 6 * B; // the house is drawn above its map point
  return { x: x - (f.x - W / 2) / s, y: y - (f.y + up - H / 2) / s, s };
}
// Camera position that puts Santa (and his team) in the middle of the open screen at zoom s.
function santaCam(s) {
  const [x, y] = merc(lastSt.lat, lastSt.lon), f = focusPoint();
  return { x: x - (f.x - santaOff.x - W / 2) / s, y: y - (f.y - santaOff.y - H / 2) / s, s };
}
const WV_TOP = merc(82, 0)[1], WV_BOT = merc(-56, 0)[1], MAP_ASPECT = WV_BOT - WV_TOP;
function freeRect() {
  // The part of the screen that no panel covers, in CSS pixels.
  let t = 0, b = innerHeight, l = 0, r = innerWidth;
  if (document.body.classList.contains('side')) {
    for (const id of ['status', 'clockPanel', 'news', 'cityPop', 'testPanel']) {
      const el = $(id); if (el.hidden || el.closest('[hidden]')) continue;
      const rc = el.getBoundingClientRect(); if (!rc.width) continue;
      if (rc.left + rc.width / 2 < innerWidth / 2) l = Math.max(l, rc.right); else r = Math.min(r, rc.left);
    }
    r = Math.min(r, $('controls').getBoundingClientRect().left);
    return { l, t, r, b };
  }
  t = $('status').getBoundingClientRect().bottom;
  b = $('controls').getBoundingClientRect().top;
  for (const id of ['news', 'cityPop', 'testPanel']) {
    const el = $(id); if (el.hidden) continue;
    const rc = el.getBoundingClientRect(); if (!rc.width) continue;
    if (rc.top > t + 20 && rc.width > innerWidth * 0.6) b = Math.min(b, rc.top);
    else if (rc.left > innerWidth * 0.5) r = Math.min(r, rc.left);
    else if (rc.right < innerWidth * 0.5) l = Math.max(l, rc.right);
  }
  if (b - t < 80) { t = 0; b = innerHeight; }
  if (r - l < 120) { l = 0; r = innerWidth; }
  return { l, t, r, b };
}
function worldView() {
  // The whole world fits the open space between the panels, centered on Santa (or the North Pole).
  const fr = freeRect(), f = focusPoint();
  const s = Math.max(sMin(), (fr.r - fr.l - 8) * DPR);
  const room = (fr.b - fr.t) * DPR, mapH = MAP_ASPECT * s;
  // Phones held upright: tuck the map right under the status box rather than floating in the Arctic.
  const tall = document.body.classList.contains('tall');
  const y = mapH <= room && !tall ? (WV_TOP + WV_BOT) / 2 - (f.y - H / 2) / s : WV_TOP + (H / 2 - fr.t * DPR - (tall ? 22 : 6) * DPR) / s;
  const sx = lastSt ? merc(lastSt.lat, lastSt.lon)[0] : merc(0, NORTH_POLE.lon)[0];
  return { x: sx - (f.x - W / 2) / s, y, s };
}
function flyTo(target, dur = 1200) {
  const dx = ((target.x - cam.x + 1.5) % 1) - 0.5;
  anim = { x0: cam.x, y0: cam.y, l0: Math.log(cam.s), dx, y1: target.y, l1: Math.log(target.s), t0: performance.now(), dur };
}
function stepAnim(now) {
  if (!anim) return;
  let f = Math.min(1, (now - anim.t0) / anim.dur);
  const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
  cam.x = anim.x0 + anim.dx * e;
  cam.y = anim.y0 + (anim.y1 - anim.y0) * e;
  cam.s = Math.exp(anim.l0 + (anim.l1 - anim.l0) * e);
  if (f >= 1) { const then = anim.then; anim = null; if (then) then(); }
}
function zoomAt(factor, sx, sy) {
  anim = null;
  const wx = cam.x + (sx - W / 2) / cam.s, wy = cam.y + (sy - H / 2) / cam.s;
  const s0 = cam.s;
  cam.s = Math.max(sMin(), Math.min(sMax(), cam.s * factor));
  if (follow) { clampCam(); return; }
  cam.x = wx - (sx - W / 2) / cam.s;
  cam.y = wy - (sy - H / 2) / cam.s;
  if (cam.s === s0) return;
  clampCam();
}

/* ---------------- base map ---------------- */
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, hex(v)]));
const BIOME = {
  grass:  { base: C.e, tex: C.l, edge: C.t, border: C.t },
  taiga:  { base: C.t, tex: C.e, edge: C.D, border: C.D },
  snow:   { base: C.w, tex: C.g, edge: C.g, border: C.G },
  desert: { base: C.y, tex: C.o, edge: C.o, border: C.m },
};
const DESERTS = [
  [15, 32, -16, 33], [13, 32, 33, 60], [25, 36, 50, 70], [37, 46, 88, 112], [36, 42, 76, 90],
  [-31, -19, 117, 142], [31, 37.5, -117, -108], [-27, -17, -71, -68], [-27, -20, 15, 24], [39, 46, 52, 66],
];
function hash(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}
function biomeAt(lat, lon) {
  const j = (hash(Math.floor(lon * 1.3) + 9999, Math.floor(lat * 1.3) + 9999) % 1000) / 1000 * 2 - 1
    + (hash(Math.floor(lon * 5) + 7777, Math.floor(lat * 5) + 7777) % 1000) / 1000 * 1.4 - 0.7;
  const la = lat + j, lo = lon + j;
  if (la > 69 || la < -58) return BIOME.snow;
  if (lat > 59 && lon > -74 && lon < -11 && !(lat < 67 && lon > -25)) return BIOME.snow; // Greenland
  if (la > 55) return BIOME.taiga;
  for (const d of DESERTS) if (la > d[0] && la < d[1] && lo > d[2] && lo < d[3]) return BIOME.desert;
  return BIOME.grass;
}

function tracePolys(c, polys, k, ox, oy, bw, bh, fill) {
  const x0 = ox / k, x1 = (ox + bw) / k, y0 = oy / k, y1 = (oy + bh) / k;
  for (let wrap = Math.floor(x0) - 1; wrap <= Math.floor(x1); wrap++) {
    for (const P of polys) {
      if (P.bx1 + wrap < x0 || P.bx0 + wrap > x1 || P.by1 < y0 || P.by0 > y1) continue;
      c.beginPath();
      for (const r of P.rings) {
        for (let i = 0; i < r.length; i += 2) {
          const X = (r[i] + wrap) * k - ox, Y = r[i + 1] * k - oy;
          if (i) c.lineTo(X, Y); else c.moveTo(X, Y);
        }
        if (fill) c.closePath();
      }
      if (fill) c.fill('evenodd'); else c.stroke();
    }
  }
}

function renderBase() {
  const bw = base.width, bh = base.height, k = cam.s / B;
  const ox = Math.round(cam.x * k - bw / 2), oy = Math.round(cam.y * k - bh / 2);
  const key = `${bw},${bh},${k.toFixed(4)},${ox},${oy}`;
  if (key === baseKey) return;
  baseKey = key; view = { k, ox, oy };

  mctx.fillStyle = '#000'; mctx.fillRect(0, 0, bw, bh);
  mctx.fillStyle = '#fff';
  tracePolys(mctx, cam.s > 7000 * DPR ? world.land50 : world.land110, k, ox, oy, bw, bh, true);

  dctx.clearRect(0, 0, bw, bh);
  dctx.strokeStyle = '#fff'; dctx.lineWidth = 1;
  if (cam.s > 1400 * DPR) tracePolys(dctx, world.borders, k, ox, oy, bw, bh, false);
  if (cam.s > 3500 * DPR) tracePolys(dctx, world.states, k, ox, oy, bw, bh, false);

  const L = mctx.getImageData(0, 0, bw, bh).data, Bd = dctx.getImageData(0, 0, bw, bh).data;
  const out = bctx.createImageData(bw, bh), o = out.data;
  const land = new Uint8Array(bw * bh);
  for (let i = 0; i < land.length; i++) land[i] = L[i * 4] > 127 ? 1 : 0;
  const lat = new Float32Array(bh), lon = new Float32Array(bw);
  for (let y = 0; y < bh; y++) { const yw = (y + oy + 0.5) / k; lat[y] = Math.atan(Math.sinh(Math.PI * (1 - 2 * yw))) * 180 / Math.PI; }
  for (let x = 0; x < bw; x++) { const xw = (x + ox + 0.5) / k; lon[x] = (((xw % 1) + 1) % 1) * 360 - 180; }
  // Arctic sea ice: a ragged frozen cap, treated as land so it gets a coastline
  if (lat[0] > ICE_LAT - 3) {
    for (let x = 0; x < bw; x++) {
      const lo = lon[x];
      const edge = ICE_LAT + Math.sin(lo * 0.11) * 1.6 + Math.sin(lo * 0.37 + 1) * 0.8 + (hash(Math.floor(lo * 2) + 5000, 17) % 100) / 100 * 0.9;
      for (let y = 0; y < bh && lat[y] > edge - 0.01; y++) if (lat[y] > edge) land[y * bw + x] = 1;
    }
  }
  const deep = C.d, shallow = C.b, wave = C.b, foam = C.c;
  for (let y = 0; y < bh; y++) {
    const gy = y + oy;
    for (let x = 0; x < bw; x++) {
      const i = y * bw + x, gx = x + ox;
      const L0 = land[i];
      const up = y > 0 ? land[i - bw] : L0, dn = y < bh - 1 ? land[i + bw] : L0;
      const lf = x > 0 ? land[i - 1] : L0, rt = x < bw - 1 ? land[i + 1] : L0;
      let col;
      if (L0) {
        const bio = biomeAt(lat[y], lon[x]);
        if (!(up && dn && lf && rt)) col = bio.edge;
        else if (Bd[i * 4 + 3] > 90) col = bio.border;
        else col = (hash(gx, gy) % 23 === 0) ? bio.tex : bio.base;
      } else {
        if (up || dn || lf || rt) col = foam;
        else {
          const near = (y > 1 && land[i - 2 * bw]) || (y < bh - 2 && land[i + 2 * bw]) || (x > 1 && land[i - 2]) || (x < bw - 2 && land[i + 2]);
          if (near) col = shallow;
          else {
            const row = Math.floor(gy / 7), m = (gx + row * 11) % 19;
            col = (gy % 7 === 0 && (m === 0 || m === 1 || m === 2) && hash(Math.floor(gx / 19), row) % 3 === 0) ? wave : deep;
          }
        }
      }
      const q = i * 4; o[q] = col[0]; o[q + 1] = col[1]; o[q + 2] = col[2]; o[q + 3] = 255;
    }
  }
  bctx.putImageData(out, 0, 0);
}

/* ---------------- overlays ---------------- */
const spr = {}, sprFlip = {};
function sprite(name, rows, flip) {
  const cache = flip ? sprFlip : spr;
  if (!cache[name]) cache[name] = buildSprite(rows, flip);
  return cache[name];
}
// World point -> screen device pixels, snapped to the block grid, nearest wrapped copy.
function scr(x, y) {
  x += Math.round(cam.x - x);
  return [Math.round(x * view.k - view.ox) * B, Math.round(y * view.k - view.oy) * B];
}
function drawSpr(cv, sx, sy, sc, anchor = 'bottom') {
  const w = cv.width * B * sc, h = cv.height * B * sc;
  let x = sx - Math.round(cv.width * sc / 2) * B, y = anchor === 'bottom' ? sy - h + B * sc : sy - Math.round(cv.height * sc / 2) * B;
  ctx.drawImage(cv, x, y, w, h);
  return [x, y, w, h];
}
const boxes = [];
const hits = (b) => boxes.some(a => b[0] < a[0] + a[2] && b[0] + b[2] > a[0] && b[1] < a[1] + a[3] && b[1] + b[3] > a[1]);
function label(text, sx, sy, color = '#f4f4f4', force = false) {
  ctx.font = `${fontPx}px PressStart, monospace`;
  const w = Math.ceil(ctx.measureText(text).width), h = fontPx;
  const x = Math.round(sx - w / 2), y = Math.round(sy);
  const box = [x - 4, y - 4, w + 8, h + 8];
  if (!force && hits(box)) return false;
  boxes.push(box);
  ctx.fillStyle = 'rgba(26,28,44,0.85)';
  ctx.fillRect(box[0], box[1], box[2], box[3]);
  ctx.fillStyle = color; ctx.textBaseline = 'top';
  ctx.fillText(text, x, y);
  return true;
}

function dotted(ax, ay, bx, by, color, step) {
  // Clip the segment to the screen, then draw a block every `step` blocks.
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay, m = 40;
  const clip = (p, q) => { if (p === 0) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
  if (!(clip(-dx, ax + m) && clip(dx, W + m - ax) && clip(-dy, ay + m) && clip(dy, H + m - ay))) return;
  const len = Math.hypot(dx, dy); if (len < 1) return;
  const spacing = B * step;
  ctx.fillStyle = color;
  const start = Math.ceil(t0 * len / spacing), end = Math.floor(t1 * len / spacing);
  for (let n = start; n <= end; n++) {
    const f = n * spacing / len;
    const px = Math.floor((ax + dx * f) / B) * B, py = Math.floor((ay + dy * f) / B) * B;
    ctx.fillRect(px, py, B, B);
  }
}
function legScreen(A, Bp) {
  // Screen endpoints for a flight from A to Bp, unwrapping across the date line.
  const dl = ((Bp.lon - A.lon + 540) % 360) - 180;
  const a = scr(A.x, A.y);
  const bx = a[0] + (dl / 360) * cam.s, b = scr(Bp.x, Bp.y);
  return [a[0], a[1], Math.round(bx / B) * B, b[1]];
}

const flakes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), v: 0.02 + Math.random() * 0.04, d: Math.random() * 6 }));

function drawOverlays(t, now) {
  boxes.length = 0;
  const st = santa(t);
  const zoomed = cam.s / (1280 * DPR); // zoom level measured the same way on phones and desktops
  // On a zoomed-out phone map, draw sprites with half-size pixels so they fit the small map.
  const half = zoomed < 0.6 && B % 2 === 0 ? 0.5 : 1;
  const sc = zoomed > 6 ? 2 : half;

  // Trail behind Santa
  const trail = '#ffcd75', tstep = zoomed < 2 ? 7 : 3;
  if (st.mode !== 'pole') {
    const pts = [legs.pole, ...stops.slice(0, st.visited)];
    for (let i = 0; i + 1 < pts.length; i++) { const s = legScreen(pts[i], pts[i + 1]); dotted(s[0], s[1], s[2], s[3], trail, tstep); }
    const lastP = st.mode === 'done' ? null : pts[pts.length - 1];
    if (lastP && st.mode !== 'deliver') {
      const [x, y] = merc(st.lat, st.lon);
      const s = legScreen(lastP, { ...st, x, y }); dotted(s[0], s[1], s[2], s[3], trail, tstep);
    }
    if (st.mode === 'done') { const s = legScreen(stops[stops.length - 1], legs.pole); dotted(s[0], s[1], s[2], s[3], trail, tstep); }
  }

  // Reserve space for the pole, the house and Santa so nothing covers them
  const [npx, npy] = scr(legs.pole.x, legs.pole.y);
  const santaSc = zoomed > 3 ? 2 : half;
  const psc = santaSc; // the workshop is drawn at the same size as the sleigh
  const poleCv = sprite('pole', POLE), shopCv = sprite('workshop', WORKSHOP);
  const shopX = npx + 22 * B * psc, shopY = npy + B * psc;
  const shopBox = [shopX, shopY - shopCv.height * B * psc, shopCv.width * B * psc, shopCv.height * B * psc];
  const poleX = shopX + (shopCv.width + 4) * B * psc;
  boxes.push(shopBox, [poleX - poleCv.width * B * psc / 2, npy - poleCv.height * B * psc, poleCv.width * B * psc, poleCv.height * B * psc]);
  let homeScr = null, houseCv = sprite('house', HOUSE);
  if (home) {
    const [hx, hy] = merc(home.lat, home.lon);
    homeScr = scr(hx, hy);
    boxes.push([homeScr[0] - houseCv.width * B * sc / 2, homeScr[1] - houseCv.height * B * sc, houseCv.width * B * sc, houseCv.height * B * sc]);
  }
  const [sxw, syw] = merc(st.lat, st.lon);
  const [ssx, ssy] = scr(sxw, syw);
  const fr = Math.floor(now / 250) % 2;
  const flip = st.dir > 0;
  const scv = sprite((flip ? 'santaF' : 'santa') + fr, SANTA_FRAMES[fr], flip);
  const bob = st.mode === 'pole' || st.mode === 'done' ? 0 : Math.round(Math.sin(now / 280)) * B;
  // Santa himself sits over the map point; the reindeer stretch out ahead of him.
  const col = flip ? scv.width - 1 - SANTA_COL : SANTA_COL;
  const sbox = [Math.round((ssx - col * B * santaSc) / B) * B, ssy - scv.height * B * santaSc - 2 * B + bob, scv.width * B * santaSc, scv.height * B * santaSc];
  boxes.push(sbox);
  // The part of the picture the camera should center: Santa's team, plus the workshop while he's home.
  let vx0 = sbox[0], vx1 = sbox[0] + sbox[2], vy0 = sbox[1], vy1 = sbox[1] + sbox[3];
  if (st.mode === 'pole' || st.mode === 'done') { vx1 = Math.max(vx1, poleX + 4 * B * psc); vy0 = Math.min(vy0, shopBox[1]); }
  // Leave the idle bob out, or the whole map bobs with him while the camera follows.
  santaOff = { x: (vx0 + vx1) / 2 - ssx, y: (vy0 + vy1) / 2 - bob - ssy };

  // Landmarks, then city markers
  const vis = [];
  for (const S of places) {
    const [x, y] = scr(S.x, S.y);
    if (x < -200 || y < -200 || x > W + 200 || y > H + 200) continue;
    if (zoomed < TIER_ZOOM[S.tier]) continue;
    vis.push([S, x, y, t >= S.T]);
  }
  for (const [S, x, y] of vis) {
    if (!S.sprite) continue;
    const cv = sprite(S.sprite, SPRITES[S.sprite]);
    const b = [x - Math.round(cv.width * sc / 2) * B, y - cv.height * B * sc - B * 3, cv.width * B * sc, cv.height * B * sc];
    if (hits(b)) continue;
    boxes.push(b);
    ctx.drawImage(cv, b[0], b[1], b[2], b[3]);
  }
  for (const [S, x, y, done] of vis) {
    if (done) drawSpr(sprite('present', PRESENT), x, y, 1, 'center');
    else drawSpr(zoomed > 2 ? sprite('dot', CITY_DOT) : sprite('dot1', ['w']), x, y, 1, 'center');
  }
  ctx.drawImage(shopCv, shopBox[0], shopBox[1], shopBox[2], shopBox[3]);
  drawSpr(poleCv, poleX, npy, psc);
  if (st.mode === 'pole' || st.mode === 'done') {
    // elves bustling between the workshop and the sleigh
    for (let e = 0; e < 3; e++) {
      const span = 26 * B * psc, ph = ((now / (2600 + e * 700)) + e * 0.37) % 2;
      const f = ph < 1 ? ph : 2 - ph, dirE = ph < 1;
      const ex = Math.round((npx + 14 * B * psc + f * span) / B) * B;
      const ecv = sprite('elf' + (Math.floor(now / 200 + e) % 2) + (dirE ? 'r' : 'l'), ELF[Math.floor(now / 200 + e) % 2], !dirE);
      drawSpr(ecv, ex, npy + (e === 1 ? 2 : 0) * B * psc, psc);
    }
  }
  if (homeScr) drawSpr(houseCv, homeScr[0], homeScr[1], sc);
  label('NORTH POLE', shopX + shopBox[2] / 2, npy + 3 * B, '#ffcd75', true);
  if (homeScr) label('HOME', homeScr[0], homeScr[1] + 2 * B, '#73eff7', true);
  if (st.mode === 'deliver') {
    const S = stops[st.at], [x, y] = scr(S.x, S.y);
    label(S.name.toUpperCase(), x, y + 3 * B, '#ffcd75', true);
  }
  for (const [S, x, y] of vis) if (zoomed > LABEL_ZOOM[S.tier]) label(S.name, x, y + 3 * B);
  shown = vis;

  // Santa on top
  ctx.drawImage(scv, sbox[0], sbox[1], sbox[2], sbox[3]);
  if (st.mode !== 'pole' && st.mode !== 'done') {
    // sparkles
    ctx.fillStyle = '#ffcd75';
    for (let i = 0; i < 4; i++) {
      if (hash(i, Math.floor(now / 120)) % 3) continue;
      const ex = flip ? sbox[0] - (i + 1) * 3 * B : sbox[0] + sbox[2] + i * 3 * B;
      ctx.fillRect(Math.round(ex / B) * B, Math.round((sbox[1] + sbox[3] * 0.6 + ((i % 2) ? B * 2 : -B)) / B) * B, B, B);
    }
  }

  // Snow
  ctx.fillStyle = 'rgba(244,244,244,0.7)';
  for (const f of flakes) {
    f.y += f.v / 60; if (f.y > 1) { f.y = 0; f.x = Math.random(); }
    const x = Math.round((f.x * W + Math.sin(now / 900 + f.d) * 12) / B) * B, y = Math.round(f.y * H / B) * B;
    ctx.fillRect(x, y, B, B);
  }
  return st;
}

/* ---------------- HUD ---------------- */
// Skip the state when the name already ends with it (Washington DC).
const placeName = S => [S.name, S.name.endsWith(' ' + S.admin) ? '' : S.admin, S.country].filter(Boolean).join(', ');
let lastHud = '';
function setHud(st, t) {
  let a, b = '', next = '';
  const place = i => placeName(stops[i]);
  switch (st.mode) {
    case 'pole': a = 'SANTA IS AT THE NORTH POLE'; b = sleepsText(t); break;
    case 'takeoff': a = 'SANTA HAS TAKEN OFF!'; next = place(0); break;
    case 'deliver': a = 'DELIVERING PRESENTS IN'; b = place(st.at); next = st.at + 1 < stops.length ? place(st.at + 1) : 'the North Pole'; break;
    case 'fly': a = 'SANTA IS FLYING'; next = place(st.to); break;
    case 'return': a = 'ALL DONE! HEADING HOME'; next = 'the North Pole'; break;
    default: a = 'SANTA IS BACK HOME'; b = 'Merry Christmas!';
  }
  const clock = new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const delivered = st.visited ? stops[st.visited - 1].presents : 0;
  const key = a + b + next + clock + delivered;
  if (key === lastHud) return;
  lastHud = key;
  $('statusLine').textContent = a; $('subLine').textContent = b; $('nextLine').textContent = next && `Next stop: ${next}`; $('clock').textContent = clock;
  $('presents').textContent = delivered.toLocaleString('en-US');
  $('presentLine').hidden = st.mode === 'pole' || st.mode === 'takeoff';
}

/* ---------------- North Pole news ---------------- */
function sleepsText(t) {
  const d = new Date(t), y = new Date(legs.depart).getFullYear();
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const n = Math.round((new Date(y, 11, 24) - today) / 864e5);
  if (n <= 0) return 'Takeoff is today!';
  return n === 1 ? '1 sleep until Christmas Eve!' : `${n} sleeps until Christmas Eve`;
}
let newsKey = '', newsOpen = true;
function miniSprite(rows, x0, y0, w, h) { return rows.slice(y0, y0 + h).map(r => r.slice(x0, x0 + w).padEnd(w, '.')); }
function iconFor(kind) {
  const c = document.createElement('canvas');
  const rows = kind === 'elves' ? ELF[0] : kind === 'santa' ? miniSprite(SANTA_FRAMES[0], 37, 0, 12, 9) : miniSprite(SANTA_FRAMES[0], 0, 6, 6, 7);
  const cv = buildSprite(rows); c.width = cv.width * 3; c.height = cv.height * 3;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(cv, 0, 0, c.width, c.height);
  return c;
}
function updateNews(st, t) {
  const show = st.mode === 'pole' || st.mode === 'done';
  if ($('news').hidden === show) { $('news').hidden = !show; layoutPanels(); focusCache = null; }
  if (!show) return;
  const d = new Date(t), y = new Date(legs.depart).getFullYear();
  const day = st.mode === 'done' ? 25 : d.getFullYear() < y || d.getMonth() < 11 ? 1 : Math.min(24, d.getDate());
  const minute = Math.floor(t / 60e3);
  const key = st.mode + day + ':' + minute;
  if (key === newsKey) return;
  newsKey = key;
  $('newsDate').textContent = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  // progress bars
  const dec = (minute * 60e3 - new Date(y, 11, 1)) / 864e5 + 1; // fractional day of December
  const total = stops.length ? stops[stops.length - 1].presents : 0;
  const bars = $('newsBars'); bars.textContent = '';
  bars.hidden = st.mode === 'done';
  for (const j of JOBS) {
    const f = Math.max(0, Math.min(1, (dec - j.from) / (j.to - j.from)));
    let val;
    if (j.key === 'list') val = f >= 1 ? 'Checked twice!' : f >= 0.5 ? 'Checked once!' : Math.floor(f * 200) + '%';
    else if (j.key === 'loaded') val = Math.floor(f * 100) + '%';
    else val = (Math.floor(total * f / 1000) * 1000).toLocaleString('en-US');
    const row = document.createElement('div'); row.className = 'bar';
    const lab = document.createElement('span'); lab.textContent = j.label;
    const v = document.createElement('b'); v.textContent = val;
    const track = document.createElement('i'); const fill = document.createElement('u'); fill.style.width = (f * 100).toFixed(1) + '%';
    track.append(fill); row.append(lab, v, track); bars.append(row);
  }
  // what everyone is up to today
  const items = $('newsItems'); items.textContent = '';
  const lines = NEWS[day];
  ['elves', 'santa', 'reindeer'].forEach((kind, i) => {
    const row = document.createElement('div'); row.className = 'item';
    const txt = document.createElement('div');
    const h = document.createElement('b'); h.textContent = kind === 'elves' ? 'THE ELVES' : kind === 'santa' ? 'SANTA' : 'THE REINDEER';
    const p = document.createElement('span'); p.textContent = lines[i];
    txt.append(h, p); row.append(iconFor(kind), txt); items.append(row);
  });
}
$('newsHide').onclick = () => { newsOpen = !newsOpen; $('newsBody').hidden = !newsOpen; $('newsHide').textContent = newsOpen ? 'HIDE' : 'SHOW'; focusCache = null; };

/* ---------------- loop ---------------- */
let lastSt = null, lastPop = 0, santaOff = { x: 0, y: 0 };
function frame(now) {
  stepAnim(now);
  const t = simNow();
  if (follow && lastSt && !anim) {
    const g = santaCam(cam.s);
    const dx = ((g.x - cam.x + 1.5) % 1) - 0.5;
    cam.x += dx * 0.12; cam.y += (g.y - cam.y) * 0.12;
  }
  clampCam();
  renderBase();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0, base.width * B, base.height * B);
  const first = !lastSt;
  lastSt = drawOverlays(t, now);
  setHud(lastSt, t);
  updateNews(lastSt, t);
  if (first) {
    // Open on Santa while he's out; otherwise on your house, or the whole world.
    layoutPanels(); focusCache = null;
    const out = lastSt.mode !== 'pole' && lastSt.mode !== 'done';
    if (out) setFollow(true);
    Object.assign(cam, out ? santaCam(defaultZoom()) : home ? homeCam(homeZoom()) : worldView());
    clampCam(); baseKey = '';
  }
  syncTest(t);
  if (popCity && now - lastPop > 500) { lastPop = now; fillCity(t); }
  requestAnimationFrame(frame);
}

function resize() {
  DPR = window.devicePixelRatio || 1;
  const cssW = innerWidth, cssH = innerHeight;
  const wasWorld = !W || Math.abs(cam.s - W) < 2;
  W = Math.round(cssW * DPR); H = Math.round(cssH * DPR);
  canvas.width = W; canvas.height = H;
  const phoneLand = cssH < 500 && cssW > cssH;
  document.body.classList.toggle('side', phoneLand);
  document.body.classList.toggle('tall', cssW < 700 && cssH > cssW);
  B = Math.max(2, Math.round((cssW > 1400 ? 4 : cssW < 700 || phoneLand ? 2 : 3) * DPR));
  fontPx = 8 * Math.max(1, Math.round(DPR * (cssW > 1400 ? 2 : 1)));
  for (const c of [base, mask, bord]) { c.width = Math.ceil(W / B); c.height = Math.ceil(H / B); }
  baseKey = '';
  layoutPanels();
  if (wasWorld) Object.assign(cam, worldView());
  clampCam();
}
// Phone portrait: the news panel goes in the space under the full-width world map.
function layoutPanels() {
  const n = $('news');
  n.style.top = n.style.bottom = n.style.maxHeight = '';
  if (document.body.classList.contains('side')) {
    n.style.top = ($('hud').getBoundingClientRect().bottom + 10) + 'px'; focusCache = null; return;
  }
  if (!document.body.classList.contains('tall')) return;
  const top = $("status").getBoundingClientRect().bottom + 22 + innerWidth * MAP_ASPECT + 6;
  const bottom = $('controls').getBoundingClientRect().top - 10;
  if (bottom - top < 110) return;
  n.style.top = top + 'px'; n.style.bottom = 'auto'; n.style.maxHeight = (bottom - top) + 'px';
  focusCache = null;
}

/* ---------------- input ---------------- */
function setFollow(on) { follow = on; $('btnSanta').classList.toggle('on', on); }
const pointers = new Map();
let pinch = null, moved = false;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX * DPR, y: e.clientY * DPR });
  canvas.classList.add('drag'); moved = false;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
  }
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId); if (!p) return;
  const nx = e.clientX * DPR, ny = e.clientY * DPR;
  if (pointers.size === 1) {
    const dx = nx - p.x, dy = ny - p.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) { moved = true; anim = null; setFollow(false); }
    cam.x -= dx / cam.s; cam.y -= dy / cam.s; clampCam();
  }
  p.x = nx; p.y = ny;
  if (pointers.size === 2 && pinch) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch.d = d; moved = true;
  }
});
const up = e => {
  if (e.type === 'pointerup' && !moved && pointers.size === 1) pickCity(e.clientX * DPR, e.clientY * DPR);
  pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; if (!pointers.size) canvas.classList.remove('drag'); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX * DPR, e.clientY * DPR); }, { passive: false });
canvas.addEventListener('dblclick', e => zoomAt(2, e.clientX * DPR, e.clientY * DPR));
addEventListener('keydown', e => {
  if (!$('modal').hidden) return;
  const step = 80 * DPR / cam.s;
  const k = e.key;
  if (k === '+' || k === '=') zoomAt(1.5, W / 2, H / 2);
  else if (k === '-' || k === '_') zoomAt(1 / 1.5, W / 2, H / 2);
  else if (k === 'ArrowLeft' && document.activeElement === document.body) { cam.x -= step; setFollow(false); }
  else if (k === 'ArrowRight' && document.activeElement === document.body) { cam.x += step; setFollow(false); }
  else if (k === 'ArrowUp' && document.activeElement === document.body) { cam.y -= step; setFollow(false); }
  else if (k === 'ArrowDown' && document.activeElement === document.body) { cam.y += step; setFollow(false); }
});

$('btnSanta').onclick = () => {
  setFollow(true);
  flyTo(santaCam(Math.max(cam.s, defaultZoom())));
};
$('btnHome').onclick = () => {
  if (!home) { openModal(); return; }
  setFollow(false);
  flyTo(homeCam(homeZoom()));
};
$('btnWorld').onclick = () => { setFollow(false); flyTo(worldView()); };
$('btnIn').onclick = () => zoomAt(1.6, W / 2, H / 2);
$('btnOut').onclick = () => zoomAt(1 / 1.6, W / 2, H / 2);
$('btnSetHome').onclick = () => openModal();

/* ---------------- home location ---------------- */
function openModal() {
  $('modal').hidden = false; $('homeMsg').textContent = '';
  $('homeInput').value = home ? home.query || '' : '';
  setTimeout(() => $('homeInput').focus(), 50);
}
$('homeSkip').onclick = () => { $('modal').hidden = true; localStorage.setItem('santaHomeSkipped', '1'); };
$('homeForm').onsubmit = async e => {
  e.preventDefault();
  let q = $('homeInput').value.trim();
  if (!q) return;
  const msg = $('homeMsg');
  const ll = q.match(/^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/);
  let found = null;
  if (ll) found = { lat: +ll[1], lon: +ll[3], name: q };
  else {
    msg.textContent = 'LOOKING...';
    const query = /^\d{5}(-\d{4})?$/.test(q) ? `${q}, USA` : q;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`, { headers: { 'Accept-Language': 'en' } });
      const j = await r.json();
      if (j.length) found = { lat: +j[0].lat, lon: +j[0].lon, name: j[0].display_name };
    } catch (err) { /* handled below */ }
  }
  if (!found) { msg.textContent = "Couldn't find that. Try a zip code or a city name, or type latitude, longitude."; return; }
  // Keep only about 1 km of precision: plenty for a world map.
  home = { lat: Math.round(found.lat * 100) / 100, lon: Math.round(found.lon * 100) / 100, query: q };
  localStorage.setItem('santaHome', JSON.stringify(home));
  $('modal').hidden = true;
  setFollow(false);
  flyTo(homeCam(homeZoom()), 1600);
};

/* ---------------- city details ---------------- */
let popCity = null;
function pickCity(px, py) {
  let best = null, bd = 16 * B;
  for (const [S, x, y] of shown) { const d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = S; } }
  if (best) showCity(best); else closeCity();
}
const roundPop = n => { if (n < 1000) return n.toLocaleString('en-US'); const p = Math.pow(10, Math.floor(Math.log10(n)) - 1); return 'about ' + (Math.round(n / p) * p).toLocaleString('en-US'); };
function season(S) {
  if (Math.abs(S.lat) < 23.4) return 'Warm all year round';
  if (S.lat < 0) return "It's summer here!";
  if (S.lat > 55) return 'Winter, with very long nights';
  return "It's winter here";
}
function showCity(S) { popCity = S; $('cityPop').hidden = false; fillCity(simNow()); }
function closeCity() { popCity = null; $('cityPop').hidden = true; }
function fillCity(t) {
  const S = popCity; if (!S) return;
  const lang = LANG[S.cc] || ['', ''];
  let time = '';
  try { time = new Date(t).toLocaleTimeString('en-US', { timeZone: S.tz, hour: 'numeric', minute: '2-digit' }); } catch (e) { /* unknown zone */ }
  const rows = [
    ['Where', [S.admin, S.country].filter(Boolean).join(', ')],
    ['People', S.pop ? roundPop(S.pop) : ''],
    ['Local time', time],
    ['Language', lang[0]],
    ['Merry Christmas', lang[1] ? `"${lang[1]}"` : ''],
    ['Famous for', S.landmark],
    ['Weather', season(S)],
    ['Santa', t >= S.T ? 'Presents delivered!' : "Hasn't been here yet"],
  ].filter(r => r[1]);
  $('popName').textContent = S.name.toUpperCase();
  const body = $('popBody'); body.textContent = '';
  for (const [k, v] of rows) {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    body.append(dt, dd);
  }
}
$('popClose').onclick = closeCity;

/* ---------------- test mode ---------------- */
const toLocalInput = t => { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16); };
function openTest() {
  $('testPanel').hidden = false; $('demoTag').hidden = false;
  const y = new Date(legs.depart).getFullYear();
  const jumps = [['Dec 24 noon', 24, 12], ['6 PM', 24, 18], ['9 PM', 24, 21], ['Midnight', 25, 0], ['1 AM', 25, 1], ['3 AM', 25, 3]];
  $('tJumps').textContent = '';
  for (const [name, d, h] of jumps) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.className = 'small';
    b.onclick = () => { demo = false; setSim(new Date(y, 11, d, h).getTime()); };
    $('tJumps').append(b);
  }
  const sc = $('tScrub'); sc.min = legs.depart - 30 * 60e3; sc.max = legs.back + 30 * 60e3; sc.step = 60e3;
  $('tSpeeds').textContent = '';
  for (const sp of [0, 1, 10, 60, 300, 1000]) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'small'; b.dataset.sp = sp;
    b.textContent = sp ? sp + 'x' : 'PAUSE';
    b.onclick = () => { if (sp) { setPaused(false); setSpeed(sp); } else setPaused(true); markSpeed(); };
    $('tSpeeds').append(b);
  }
  markSpeed();
}
function markSpeed() {
  for (const b of $('tSpeeds').children) b.classList.toggle('on', clk.paused ? b.dataset.sp === '0' : +b.dataset.sp === clk.speed);
}
$('tTime').onchange = e => { const t = new Date(e.target.value).getTime(); if (!isNaN(t)) { demo = false; setSim(t); } };
$('tScrub').oninput = e => { demo = false; setSim(+e.target.value); };
$('tHide').onclick = () => $('testBody').hidden = !$('testBody').hidden;
let lastTestSync = 0;
function syncTest(t) {
  if ($('testPanel').hidden || Date.now() - lastTestSync < 250) return;
  lastTestSync = Date.now();
  if (document.activeElement !== $('tTime')) $('tTime').value = toLocalInput(t);
  if (document.activeElement !== $('tScrub')) $('tScrub').value = t;
}

/* ---------------- start ---------------- */
async function start() {
  const [w, route] = await Promise.all([fetch('data/world.json').then(r => r.json()), fetch('data/route.json').then(r => r.json())]);
  world = {
    land110: decodeRings(w.land110, w.Q), land50: decodeRings(w.land50, w.Q),
    borders: decodeLines(w.borders50, w.Q), states: decodeLines(w.states, w.Q),
  };
  let initial = Date.now();
  if (params.get('time')) { const p = Date.parse(params.get('time')); if (!isNaN(p)) initial = p; }
  buildLegs(route, initial);
  if (params.has('demo') || location.hash === '#demo') {
    demo = true; demoFrom = legs.depart - 10 * 60e3; demoSpan = legs.back + 20 * 60e3 - demoFrom;
    setSim(demoFrom); clk.speed = demoSpan / (4 * 60e3);
    $('demoTag').hidden = false;
  } else {
    setSim(initial);
    clk.speed = Math.max(1, +params.get('speed') || 1);
    if (params.get('time')) $('demoTag').hidden = false;
  }
  if (params.has('test') || location.hash === '#test') openTest();
  try { home = JSON.parse(localStorage.getItem('santaHome')); } catch (e) { home = null; }
  await document.fonts.load('8px PressStart').catch(() => {});
  resize();
  addEventListener('resize', resize);
  if (!home && !localStorage.getItem('santaHomeSkipped')) openModal();
  requestAnimationFrame(frame);
}
start();
