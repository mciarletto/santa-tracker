// Santa's route, region by region. Big cities are stops; smaller towns get presents with their nearest stop.
const cities = require('/tmp/deps/node_modules/all-the-cities');
const { find } = require('/tmp/deps/node_modules/geo-tz');
const fs = require('fs');
const old = JSON.parse(fs.readFileSync('/tmp/site/data/route.json.orig'));
const rad = Math.PI / 180;
const dist = (a, b) => { const d = Math.sin(a.lat*rad)*Math.sin(b.lat*rad)+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.cos((a.lon-b.lon)*rad); return 6371*Math.acos(Math.min(1,d)); };
const all = cities.filter(c => c.population > 0 && /^PPL/.test(c.featureCode)).map(c => ({ name: c.name, cc: c.country, admin: c.adminCode, pop: c.population, lon: c.loc.coordinates[0], lat: c.loc.coordinates[1] }));
all.sort((a, b) => b.pop - a.pop);
const STOP_SPACING = +process.env.SPACING || 520, STOP_POP = +process.env.STOPPOP || 700000;

/* ---- pick cities ---- */
const chosen = [];
for (const o of old) {
  const key = o.name.split(/[ ,]/)[0].toLowerCase(); let best = null;
  for (const c of all) { if (dist(c, o) < 60 && c.name.toLowerCase().startsWith(key)) { best = c; break; } if (c.pop < 20000) break; }
  if (!best) for (const c of all) { if (dist(c, o) < 40) { best = c; break; } if (c.pop < 20000) break; }
  chosen.push({ ...(best || { cc: { Kiritimati: 'KI', Nuuk: 'GL' }[o.name] || '', pop: { Kiritimati: 7000, Nuuk: 18800 }[o.name] || 0, admin: '' }), name: o.name, lat: o.lat, lon: o.lon, landmark: o.landmark, tier: 1, tz: o.tz, stop: 1 });
}
const far = (c, km, list = chosen) => list.every(x => dist(x, c) > km);
// extra stops: big cities far from other stops
for (const c of all) { if (c.pop < STOP_POP) break; if (far(c, STOP_SPACING, chosen.filter(x => x.stop))) chosen.push({ ...c, tier: 2, stop: 1 }); }
// towns that fill the map in as you zoom
for (const c of all) { if (c.pop < 400000) break; if (far(c, 160)) chosen.push({ ...c, tier: 2, stop: 0 }); }
for (const c of all) { if (c.pop < 40000) break; if (Math.abs(c.lat) < 72 && far(c, 330)) chosen.push({ ...c, tier: 3, stop: 0 }); }
for (const c of all) { if (c.pop < 3000) break; if (Math.abs(c.lat) < 72 && far(c, 650)) chosen.push({ ...c, tier: 3, stop: 0 }); }
for (const c of chosen) if (!c.tz) c.tz = find(c.lat, c.lon)[0];

function offsetMin(tz) {
  const d = new Date(Date.UTC(2026, 11, 25, 6, 0));
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map(x => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - d) / 60000;
}
for (const c of chosen) c.off = offsetMin(c.tz);

/* ---- regions, in the order Santa does them ---- */
const REGIONS = [
  ['Central Pacific', 'KI WS TO TV TK WF'],
  ['New Zealand & Fiji', 'NZ FJ MH NR'],
  ['Australia & the Pacific', 'AU PG SB VU NC FM PW MP GU NF'],
  ['Japan & Korea', 'JP KR KP'],
  ['Russian Far East', ''],
  ['China & Mongolia', 'CN TW HK MO MN'],
  ['Southeast Asia', 'PH VN LA KH TH MM MY SG ID BN TL'],
  ['South Asia', 'BD BT NP IN LK MV PK AF'],
  ['Siberia & Central Asia', 'KZ UZ KG TJ TM'],
  ['Middle East', 'IR AE OM QA BH KW SA YE IQ SY JO LB IL PS AZ AM GE CY'],
  ['East Africa', 'KE TZ UG RW BI ET ER DJ SO SS SD MG MU SC YT KM RE'],
  ['Southern Africa', 'ZA NA BW ZW ZM MW MZ AO LS SZ CD'],
  ['Eastern Europe', 'UA BY MD RO BG GR TR LT LV EE FI'],
  ['Central Europe & Scandinavia', 'PL CZ SK HU AT DE CH IT SI HR BA RS ME MK AL XK DK SE NO NL BE LU FR MC SM VA LI MT'],
  ['North Africa', 'EG LY TN DZ MA EH'],
  ['West & Central Africa', 'NG NE TD CM CF CG GA GQ BJ TG GH BF CI ML LR SL GN GW SN GM MR CV ST'],
  ['Britain, Ireland & Iberia', 'GB IE ES PT IS FO GI AD'],
  ['Greenland & Atlantic', 'GL PM'],
  ['Eastern South America', 'BR AR UY PY GF SR GY FK'],
  ['Western South America', 'CL BO PE EC CO VE TT'],
  ['Caribbean & Atlantic Canada', 'PR DO HT JM CU BB GP MQ BS KY TC VI VG AG KN LC VC GD DM AW CW BQ SX MF BL BM'],
  ['Eastern North America', ''],
  ['Central North America', 'BZ GT SV HN NI CR PA'],
  ['Mexico', 'MX'],
  ['Mountain West', ''],
  ['Pacific Coast', ''],
  ['Alaska', ''],
  ['Hawaii & Polynesia', 'PF CK NU AS'],
];
const regionOf = {};
REGIONS.forEach(([n, ccs], i) => ccs.split(' ').filter(Boolean).forEach(cc => regionOf[cc] = i));
const R = n => REGIONS.findIndex(r => r[0] === n);
function region(c) {
  const h = c.off / 60;
  if (c.cc === 'RU') return h >= 9 ? R('Russian Far East') : h >= 5 ? R('Siberia & Central Asia') : R('Eastern Europe');
  if (c.cc === 'US' || c.cc === 'CA') {
    if (h >= -4) return R('Caribbean & Atlantic Canada');
    if (h === -5) return R('Eastern North America');
    if (h === -6) return R('Central North America');
    if (h === -7) return c.lon < -120 ? R('Pacific Coast') : R('Mountain West');
    if (h === -8) return R('Pacific Coast');
    if (h === -9) return R('Alaska');
    return R('Hawaii & Polynesia');
  }
  if (c.cc === 'KI' && c.lon > 0) return R('New Zealand & Fiji');
  if (c.cc === 'ID' && c.lon > 135) return R('Australia & the Pacific');
  if (c.cc === 'CL' && c.lon < -100) return R('Hawaii & Polynesia');
  if (c.cc === 'EC' && c.lon < -85) return R('Western South America');
  if (c.cc === 'ES' && c.lon < -12) return R('West & Central Africa'); // Canary Islands
  if (c.cc === 'PT' && c.lon < -20) return R('Greenland & Atlantic'); // Azores
  const r = regionOf[c.cc];
  if (r === undefined) { console.error('no region', c.name, c.cc); return R('Central Pacific'); }
  return r;
}
for (const c of chosen) c.region = region(c);

/* ---- order stops within each region ---- */
const stops = chosen.filter(c => c.stop), towns = chosen.filter(c => !c.stop);
const west = (a, b) => { const dl = ((b.lon - a.lon + 540) % 360) - 180; return dl > 0 ? dl * 111 * Math.cos(a.lat * rad) : 0; };
const cost = (a, b) => dist(a, b) + 1.5 * west(a, b);
let prev = { lat: 72, lon: -160 };
const ordered = [];
for (let r = 0; r < REGIONS.length; r++) {
  const rem = stops.filter(s => s.region === r); const path = []; let cur = prev;
  while (rem.length) { let bi = 0; for (let i = 1; i < rem.length; i++) if (cost(cur, rem[i]) < cost(cur, rem[bi])) bi = i; cur = rem.splice(bi, 1)[0]; path.push(cur); }
  for (let pass = 0, imp = true; imp && pass < 60; pass++) {
    imp = false;
    for (let i = 0; i < path.length - 1; i++) for (let j = i + 1; j < path.length; j++) {
      const a = i ? path[i - 1] : prev, b = path[i], c = path[j], d = path[j + 1];
      let inner = 0; for (let k = i; k < j; k++) inner += cost(path[k + 1], path[k]) - cost(path[k], path[k + 1]);
      if (cost(a, c) + (d ? cost(b, d) : 0) + inner < cost(a, b) + (d ? cost(c, d) : 0) - 1e-6) { path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse()); imp = true; }
    }
  }
  if (path.length) prev = path[path.length - 1];
  ordered.push(...path);
}

/* ---- timing ---- */
const MIN = 60000, DWELL = (+process.env.DWELL || 3) * MIN;
const travel = (a, b) => Math.max(0.5 * MIN, dist(a, b) / 1500 * MIN); // very fast reindeer
const NA = new Set(['US', 'CA', 'MX', 'GT', 'BZ', 'SV', 'HN', 'NI', 'CR', 'PA']);
const ideal = c => Date.UTC(2026, 11, 25, 1, 30) - c.off * MIN;
const earliest = c => ideal(c) - (NA.has(c.cc) ? 30 : 120) * MIN;     // NA: never before 1:00 AM local
const latest = c => ideal(c) + 150 * MIN;                                // 4:00 AM local
let t = 0, worst = 0, worstC = null;
ordered.forEach((c, i) => {
  const ready = i ? t + DWELL + travel(ordered[i - 1], c) : earliest(c);
  t = Math.max(ready, earliest(c), ideal(c) - 75 * MIN);
  c.T = t;
  const late = t - latest(c); if (late > worst) { worst = late; worstC = c; }
});
// leave each stop in time to fly to the next
ordered.forEach((c, i) => { const n = ordered[i + 1]; c.L = n ? n.T - travel(c, n) : c.T + DWELL; });
// towns get presents when their nearest stop in the same region is visited
for (const w of towns) {
  let best = null, bd = 1e9;
  for (const s of ordered) { if (s.region !== w.region) continue; const d = dist(s, w); if (d < bd) { bd = d; best = s; } }
  if (!best) for (const s of ordered) { const d = dist(s, w); if (d < bd) { bd = d; best = s; } }
  w.T = best.T; w.via = ordered.indexOf(best);
}

/* ---- write ---- */
const ADM = { CA: { '01': 'AB', '02': 'BC', '03': 'MB', '04': 'NB', '05': 'NL', '07': 'NS', '08': 'ON', '09': 'PE', '10': 'QC', '11': 'SK', '12': 'YT', '13': 'NT', '14': 'NU' }, AU: { '01': 'ACT', '02': 'NSW', '03': 'NT', '04': 'QLD', '05': 'SA', '06': 'TAS', '07': 'VIC', '08': 'WA' } };
const country = new Intl.DisplayNames(['en'], { type: 'region' });
const iso = ms => new Date(Math.round(ms / 1000) * 1000).toISOString().replace('.000', '');
const rec = (s, extra) => ({
  name: s.name, cc: s.cc, country: s.cc ? country.of(s.cc) : '', admin: s.cc === 'US' ? s.admin : ADM[s.cc] ? ADM[s.cc][s.admin] || '' : '',
  lat: +s.lat.toFixed(3), lon: +s.lon.toFixed(3), pop: s.pop, tz: s.tz, tier: s.tier, landmark: s.landmark || '', region: REGIONS[s.region][0], ...extra,
});
const out = {
  stops: ordered.map(s => rec(s, { utc: iso(s.T), leave: iso(s.L) })),
  towns: towns.map(w => rec(w, { via: w.via })),
};
fs.writeFileSync('/tmp/site/data/route.json', '{"stops":[\n' + out.stops.map(x => JSON.stringify(x)).join(',\n') + '\n],"towns":[\n' + out.towns.map(x => JSON.stringify(x)).join(',\n') + '\n]}\n');

/* ---- report ---- */
const loc = (c, ms) => new Date(ms + c.off * MIN).toISOString().slice(11, 16);
const et = ms => new Date(ms - 5 * 3600e3).toISOString().slice(11, 16);
const gaps = ordered.slice(1).map((c, i) => (c.L - c.T) / MIN);
console.log('stops', ordered.length, 'towns', towns.length, 'worst late (min)', Math.round(worst / MIN), worstC && worstC.name);
console.log('dwell min/median', Math.min(...gaps).toFixed(1), gaps.sort((a, b) => a - b)[gaps.length >> 1].toFixed(1));
let md = '# Santa\'s route\n\nSanta makes ' + ordered.length + ' stops, one region at a time. ' + towns.length + ' smaller towns get their presents when he visits the nearest stop.\n\n| # | Region | City | Local time | Eastern time |\n|---|---|---|---|---|\n';
let lastR = -1;
ordered.forEach((c, i) => { md += `| ${i + 1} | ${c.region !== lastR ? REGIONS[c.region][0] : ''} | ${c.name}, ${c.cc} | ${loc(c, c.T)} | ${et(c.T)} |\n`; lastR = c.region; });
fs.writeFileSync('/mnt/project-files/santa-tracker/route.md', md);
// region summary
lastR = -1; for (const c of ordered) if (c.region !== lastR) { lastR = c.region; console.log(REGIONS[c.region][0].padEnd(30), 'starts', et(c.T), 'ET at', c.name, 'local', loc(c, c.T)); }
const lt = ordered.map(c => +loc(c, c.T).slice(0, 2) + +loc(c, c.T).slice(3) / 60).map(h => h > 12 ? h - 24 : h);
console.log('local time range', Math.min(...lt).toFixed(2), Math.max(...lt).toFixed(2));
const na = ordered.filter(c => NA.has(c.cc)); console.log('earliest NA local', Math.min(...na.map(c => { const h = +loc(c, c.T).slice(0, 2) + +loc(c, c.T).slice(3) / 60; return h > 12 ? h - 24 : h; })).toFixed(2));
