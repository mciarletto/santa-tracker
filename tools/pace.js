// Evens out Santa's schedule so he never sits in one place. Run after tools/route.js: node tools/pace.js
// Time zones make him wait for midnight further west. This turns some towns into extra stops to fill
// those waits, then shares what's left between the stops before them.
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '../data/route.json');
const MIN = 60000, MIN_STAY = 3, MAX_STAY = 15;
// Towns that become stops, in visiting order, after the stop named first.
const EXTRA = [
  ['Suva', 'Funafuti', 'Majuro', 'Tarawa'],
  ['Christchurch', 'Invercargill'],
  ['Adelaide', 'Hobart', 'Nouméa', 'Luganville', 'Honiara', 'Arawa', 'Kavieng', 'Jayapura', 'Townsville', 'Mount Isa', 'Alice Springs', 'Darwin', 'Cable Beach'],
  ['Reykjavik', 'Ponta Delgada'],
  ['Denver', 'Salt Lake City', 'Albuquerque'],
  ['Phoenix', 'Las Vegas', 'San Diego'],
  ['San Francisco', 'Portland'],
  ['Vancouver', 'Prince George', 'Juneau'],
  ['Anchorage', 'Nome'],
];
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
const before = route.stops.slice(), stops = route.stops, towns = route.towns;
for (const [after, ...names] of EXTRA) {
  let i = stops.findIndex(s => s.name === after);
  if (i < 0) throw new Error('no stop ' + after);
  for (const n of names) {
    if (stops[i + 1] && stops[i + 1].name === n) { i++; continue; } // already added
    const k = towns.findIndex(w => w.name === n);
    if (k < 0) throw new Error('no town ' + n);
    const { via, ...town } = towns.splice(k, 1)[0];
    stops.splice(++i, 0, { ...town, tier: 2 });
  }
}
for (const w of towns) w.via = stops.indexOf(before[w.via]);

/* Arrive between 12:15 (1:00 in North America) and 4 AM local. Find the shortest longest-stay that works. */
const lo = stops.map(s => midnight(s.tz) + (NA.has(s.cc) ? 60 : 15) * MIN), hi = stops.map(s => midnight(s.tz) + 240 * MIN);
const fly = stops.map((s, i) => i + 1 < stops.length ? travel(s, stops[i + 1]) : 0);
const T = [];
stops.forEach((s, i) => { T[i] = i ? Math.max(lo[i], T[i - 1] + MIN_STAY * MIN + fly[i - 1]) : lo[0]; });
function pace(cap) {
  const t = T.slice();
  for (let i = t.length - 2; i >= 0; i--) {
    t[i] = Math.max(t[i], t[i + 1] - fly[i] - cap * MIN);
    if (t[i] > hi[i]) return null;
  }
  return t;
}
let cap = MIN_STAY, t = null;
while (!(t = pace(cap))) if ((cap += 0.25) > MAX_STAY) throw new Error('some stays would be over ' + MAX_STAY + ' minutes: add more stops');
const iso = ms => new Date(Math.round(ms / 1000) * 1000).toISOString().replace('.000', '');
stops.forEach((s, i) => { s.utc = iso(t[i]); s.leave = iso(i + 1 < t.length ? t[i + 1] - fly[i] : t[i] + MIN_STAY * MIN); });

const lines = a => a.map(x => JSON.stringify(x)).join(',\n');
fs.writeFileSync(FILE, `{"stops":[\n${lines(stops)}\n],"towns":[\n${lines(towns)}\n]}\n`);
console.log(`${stops.length} stops, ${towns.length} towns, longest stay ${cap} min`);
