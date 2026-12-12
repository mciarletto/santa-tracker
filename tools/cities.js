// Pick a spread of cities, find their time zones, and build Santa's route.
const cities = require('/tmp/deps/node_modules/all-the-cities');
const { find } = require('/tmp/deps/node_modules/geo-tz');
const fs = require('fs');
const old = JSON.parse(fs.readFileSync('/tmp/site/data/route.json.orig'));
const R = 6371, rad = Math.PI / 180;
const dist = (a, b) => { const d = Math.sin(a.lat*rad)*Math.sin(b.lat*rad)+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.cos((a.lon-b.lon)*rad); return R*Math.acos(Math.min(1,d)); };
const all = cities.filter(c => c.population > 0 && /^PPL/.test(c.featureCode)).map(c => ({ name: c.name, cc: c.country, admin: c.adminCode, pop: c.population, lon: c.loc.coordinates[0], lat: c.loc.coordinates[1] }));
all.sort((a, b) => b.pop - a.pop);
const chosen = [];
// Tier 1: the original big-name stops (keep their names and landmarks)
for (const o of old) {
  let best = null;
  const key = o.name.split(/[ ,]/)[0].toLowerCase();
  for (const c of all) { const d = dist(c, o); if (d < 60 && c.name.toLowerCase().startsWith(key)) { best = c; break; } if (c.pop < 20000) break; }
  if (!best) for (const c of all) { const d = dist(c, o); if (d < 40) { best = c; break; } if (c.pop < 20000) break; }
  chosen.push({ ...(best || { cc: { Kiritimati: 'KI', Nuuk: 'GL' }[o.name] || '', pop: { Kiritimati: 7000, Nuuk: 18800 }[o.name] || 0, admin: '' }), name: o.name, lat: o.lat, lon: o.lon, landmark: o.landmark, tier: 1, tz: o.tz });
}
const far = (c, km) => chosen.every(x => dist(x, c) > km);
for (const c of all) { if (c.pop < 400000) break; if (far(c, 160)) chosen.push({ ...c, tier: 2 }); }
for (const c of all) { if (c.pop < 40000) break; if (Math.abs(c.lat) < 72 && far(c, 330)) chosen.push({ ...c, tier: 3 }); }
for (const c of all) { if (c.pop < 3000) break; if (Math.abs(c.lat) < 72 && far(c, 650)) chosen.push({ ...c, tier: 3 }); }
for (const c of chosen) if (!c.tz) c.tz = find(c.lat, c.lon)[0];
// Arrival: between 1:00 and 2:00 AM local on Dec 25
function offsetMin(tz) {
  const d = new Date(Date.UTC(2026, 11, 25, 6, 0));
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map(x => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - d) / 60000;
}
const bands = new Map();
for (const c of chosen) { const o = offsetMin(c.tz); if (!bands.has(o)) bands.set(o, []); bands.get(o).push(c); }
const stops = [];
let prev = { lat: 72, lon: -160 };
for (const [o, cs] of [...bands].sort((a, b) => b[0] - a[0])) {
  // Greedy path that prefers heading west, then untangled with 2-opt.
  const west = (a, b) => { const dl = ((b.lon - a.lon + 540) % 360) - 180; return dl > 0 ? dl * 111 * Math.cos(a.lat * rad) : 0; };
  const cost = (a, b) => dist(a, b) + 2.5 * west(a, b);
  const rem = cs.slice(); const path = [];
  let cur = prev;
  while (rem.length) { let bi = 0; for (let i = 1; i < rem.length; i++) if (cost(cur, rem[i]) < cost(cur, rem[bi])) bi = i; cur = rem.splice(bi, 1)[0]; path.push(cur); }
  for (let pass = 0, improved = true; improved && pass < 50; pass++) {
    improved = false;
    for (let i = 0; i < path.length - 1; i++) for (let j = i + 1; j < path.length; j++) {
      const a = i ? path[i - 1] : prev, b = path[i], c = path[j], d = path[j + 1];
      const before = cost(a, b) + (d ? cost(c, d) : 0), after = cost(a, c) + (d ? cost(b, d) : 0);
      // reversing b..c also flips the inner legs; include their westward penalty change
      let inner = 0; for (let k = i; k < j; k++) inner += cost(path[k + 1], path[k]) - cost(path[k], path[k + 1]);
      if (after + inner < before - 1e-6) { const seg = path.slice(i, j + 1).reverse(); path.splice(i, seg.length, ...seg); improved = true; }
    }
  }
  prev = path[path.length - 1];
  cs.splice(0, cs.length, ...path);
  cs.forEach((c, j) => {
    const mins = 60 + 60 * (j + 0.5) / cs.length;
    const utc = Math.round((Date.UTC(2026, 11, 25, 0, 0) + (mins - o) * 60000) / 1000) * 1000;
    stops.push({ ...c, utc });
  });
}
stops.sort((a, b) => a.utc - b.utc);
const ADM = { CA: { '01': 'AB', '02': 'BC', '03': 'MB', '04': 'NB', '05': 'NL', '07': 'NS', '08': 'ON', '09': 'PE', '10': 'QC', '11': 'SK', '12': 'YT', '13': 'NT', '14': 'NU' }, AU: { '01': 'ACT', '02': 'NSW', '03': 'NT', '04': 'QLD', '05': 'SA', '06': 'TAS', '07': 'VIC', '08': 'WA' } };
const country = new Intl.DisplayNames(['en'], { type: 'region' });
const out = stops.map(s => ({
  name: s.name, cc: s.cc, country: s.cc ? country.of(s.cc) : '', admin: s.cc === 'US' ? s.admin : ADM[s.cc] ? ADM[s.cc][s.admin] || '' : '',
  lat: +s.lat.toFixed(3), lon: +s.lon.toFixed(3), pop: s.pop, tz: s.tz, tier: s.tier, landmark: s.landmark || '',
  utc: new Date(s.utc).toISOString().replace('.000', ''),
}));
fs.writeFileSync('/tmp/site/data/route.json', '[\n' + out.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
console.log('stops', out.length, 'tiers', [1, 2, 3].map(t => out.filter(x => x.tier === t).length), 'bands', bands.size);
console.log('countries', [...new Set(out.map(x => x.cc))].sort().join(' '));
const fmt = s => new Date(Date.parse(s.utc) - 5 * 3600e3).toISOString().slice(11, 16);
console.log('first NA (US/CA/MX) arrival ET:', fmt(out.find(x => ['US', 'CA', 'MX'].includes(x.cc))), out.find(x => ['US', 'CA', 'MX'].includes(x.cc)).name);
console.log('first US-mainland:', (x => fmt(x) + ' ' + x.name)(out.find(x => x.cc === 'US' && x.lon > -130 && x.lat < 50)));
