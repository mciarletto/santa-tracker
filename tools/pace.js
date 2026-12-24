// Puts Santa's stops in order, one time zone at a time, and evens out the schedule so he never sits in one
// place. Run after tools/route.js: node tools/pace.js
// Within a zone he takes the shortest path through its stops, on the way from the last zone to the next one.
// KEEP_UNTIL=2026-12-24T15:30:00Z leaves everything up to that moment alone (for changes while he's out).
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '../data/route.json');
const MIN = 60000, MIN_STAY = 3, MAX_STAY = 15;
const KEEP = Date.parse(process.env.KEEP_UNTIL || '') || 0;
// Towns that become stops, so that thin time zones have enough to do.
const EXTRA = ['Funafuti', 'Majuro', 'Tarawa', 'Invercargill', 'Hobart', 'Nouméa', 'Luganville', 'Honiara', 'Arawa', 'Kavieng',
  'Jayapura', 'Townsville', 'Mount Isa', 'Alice Springs', 'Darwin', 'Cable Beach', 'Vladivostok', 'Khabarovsk', 'Baku', 'Muscat',
  'Ponta Delgada', 'Praia', 'Salt Lake City', 'Albuquerque', 'Las Vegas', 'San Diego', 'Portland', 'Prince George', 'Juneau', 'Nome'];
const rad = Math.PI / 180;
const dist = (a, b) => 6371 * Math.acos(Math.min(1, Math.sin(a.lat * rad) * Math.sin(b.lat * rad) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((a.lon - b.lon) * rad)));
const travel = (a, b) => Math.max(0.5, dist(a, b) / 1500) * MIN;
const NA = new Set(['US', 'CA', 'MX', 'GT', 'BZ', 'SV', 'HN', 'NI', 'CR', 'PA']);
function midnight(tz) { // UTC time of the start of December 25 there
  const d = Date.UTC(2026, 11, 25, 6);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map(x => [x.type, +x.value]));
  return Date.UTC(2026, 11, 25) - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - d);
}

const route = JSON.parse(fs.readFileSync(FILE));
const all = route.stops.map(s => ({ ...s })), before = all.slice();
let towns = route.towns;
for (const n of EXTRA) {
  if (all.some(s => s.name === n)) continue;
  const k = towns.findIndex(w => w.name === n);
  if (k < 0) throw new Error('no town ' + n);
  const { via, ...town } = towns.splice(k, 1)[0];
  all.push({ ...town, tier: 2 });
}

/* ---- order: zone by zone, shortest path through each ---- */
// Half-hour zones go with the whole hour after them, so it's past midnight in all of them.
for (const s of all) s.zone = Math.ceil((midnight(s.tz) - Date.UTC(2026, 11, 24)) / 36e5);
const kept = all.filter(s => s.utc && Date.parse(s.utc) <= KEEP);
const rest = all.filter(s => !kept.includes(s)).sort((a, b) => a.zone - b.zone);
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const last = kept[kept.length - 1];
const D = rest.map(a => rest.map(b => dist(a, b))), D0 = rest.map(b => last ? dist(last, b) : 0);
const d = (i, j) => i < 0 || j < 0 ? 0 : D[i][j];
const first = [], end = []; // where each stop's zone starts and ends in the list
rest.forEach((s, i) => { first[i] = i && rest[i - 1].zone === s.zone ? first[i - 1] : i; });
for (let i = rest.length - 1; i >= 0; i--) end[i] = i + 1 < rest.length && rest[i + 1].zone === rest[i].zone ? end[i + 1] : i;
const pre = (o, i) => i ? D[o[i - 1]] : D0;
let best = null, bestLen = 1e12;
for (let run = 0; run < 6; run++) { // simulated annealing: reverse or move a piece of one zone's path
  const o = rest.map((_, i) => i), n = o.length, N = 1.5e6;
  for (let it = 0; n && it < N; it++) {
    const temp = 1500 * Math.pow(0.002, it / N);
    const i = Math.floor(rnd() * n), j = i + Math.floor(rnd() * (end[i] - i + 1));
    if (i === j) continue;
    const after = j + 1 < n ? o[j + 1] : -1;
    if (rnd() < 0.5) {
      const dl = pre(o, i)[o[j]] + d(o[i], after) - pre(o, i)[o[i]] - d(o[j], after);
      if (dl < 0 || rnd() < Math.exp(-dl / temp)) for (let a = i, b = j; a < b; a++, b--) [o[a], o[b]] = [o[b], o[a]];
    } else if (rnd() < 0.5) { // first one goes last
      const dl = pre(o, i)[o[i + 1]] + d(o[j], o[i]) + d(o[i], after) - pre(o, i)[o[i]] - d(o[i], o[i + 1]) - d(o[j], after);
      if (dl < 0 || rnd() < Math.exp(-dl / temp)) o.splice(j, 0, o.splice(i, 1)[0]);
    } else { // last one goes first
      const dl = pre(o, i)[o[j]] + d(o[j], o[i]) + d(o[j - 1], after) - pre(o, i)[o[i]] - d(o[j - 1], o[j]) - d(o[j], after);
      if (dl < 0 || rnd() < Math.exp(-dl / temp)) o.splice(i, 0, o.splice(j, 1)[0]);
    }
  }
  const len = o.reduce((sum, x, i) => sum + pre(o, i)[x], 0);
  if (len < bestLen) { bestLen = len; best = o; }
}
const stops = kept.concat(best.map(i => rest[i]));

// Towns get their presents at the nearest stop in their own time zone. Ones already done stay done.
for (const w of towns) {
  const was = before[w.via];
  if (!kept.includes(was)) {
    const z = Math.ceil((midnight(w.tz) - Date.UTC(2026, 11, 24)) / 36e5);
    const later = stops.slice(kept.length);
    const near = later.filter(s => s.zone === z);
    w.via = stops.indexOf((near.length ? near : later).reduce((a, b) => dist(w, b) < dist(w, a) ? b : a));
  } else w.via = stops.indexOf(was);
}

/* ---- timing: arrive between 12:15 (1:00 in North America) and 4 AM local, with the shortest longest stay that works ---- */
const lo = stops.map((s, i) => i < kept.length ? Date.parse(s.utc) : midnight(s.tz) + (NA.has(s.cc) ? 60 : 15) * MIN);
const hi = stops.map((s, i) => i < kept.length ? lo[i] : midnight(s.tz) + 240 * MIN);
const fly = stops.map((s, i) => i + 1 < stops.length ? travel(s, stops[i + 1]) : 0);
const T = [];
stops.forEach((s, i) => { T[i] = i && i >= kept.length ? Math.max(lo[i], T[i - 1] + MIN_STAY * MIN + fly[i - 1]) : lo[i]; });
stops.forEach((s, i) => { if (T[i] > hi[i]) throw new Error('too late at ' + s.name); });
function pace(cap) {
  const t = T.slice();
  for (let i = t.length - 2; i >= 0; i--) {
    const need = t[i + 1] - fly[i] - cap * MIN;
    if (need > t[i] && need > hi[i]) { if (i < kept.length - 1) continue; return null; }
    t[i] = Math.max(t[i], need);
  }
  return t;
}
let cap = MIN_STAY, t = null;
while (!(t = pace(cap))) if ((cap += 0.25) > MAX_STAY) throw new Error('some stays would be over ' + MAX_STAY + ' minutes: add more stops');
const iso = ms => new Date(Math.round(ms / 1000) * 1000).toISOString().replace('.000', '');
stops.forEach((s, i) => {
  s.utc = iso(t[i]); s.leave = iso(i + 1 < t.length ? t[i + 1] - fly[i] : t[i] + MIN_STAY * MIN);
  delete s.zone;
});

// A town whose stop comes outside its own night goes to the nearest stop that doesn't.
for (const w of towns) {
  const m = midnight(w.tz), from = m + (NA.has(w.cc) ? 60 : 0) * MIN, to = m + 240 * MIN;
  const inTime = s => Date.parse(s.utc) >= from && Date.parse(s.utc) <= to;
  if (inTime(stops[w.via])) continue;
  const near = stops.filter(inTime);
  if (!near.length) throw new Error('no stop at the right time for ' + w.name);
  w.via = stops.indexOf(near.reduce((a, b) => dist(w, b) < dist(w, a) ? b : a));
}

const lines = a => a.map(x => JSON.stringify(x)).join(',\n');
fs.writeFileSync(FILE, `{"stops":[\n${lines(stops)}\n],"towns":[\n${lines(towns)}\n]}\n`);
console.log(`${stops.length} stops, ${towns.length} towns, longest stay ${cap} min`);
