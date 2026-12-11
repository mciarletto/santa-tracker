const topo=require('/tmp/deps/node_modules/topojson-client');
const fs=require('fs');
const Q=1<<20;
const merc=([lon,lat])=>{lat=Math.max(-85,Math.min(85,lat));const x=(lon+180)/360;const y=0.5-Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))/(2*Math.PI);return [Math.round(x*Q),Math.round(y*Q)];};
function enc(ring,minStep){ // delta-encode, drop near-duplicate points
  const out=[];let px=null,py=null,lx=0,ly=0;
  let shift=0,prevRaw=null;for(const p of ring){let [x,y]=merc(p);if(prevRaw!==null){const d=x-prevRaw;if(d>Q/2)shift-=Q;else if(d<-Q/2)shift+=Q;}prevRaw=x;x+=shift; if(px!==null&&Math.abs(x-px)<minStep&&Math.abs(y-py)<minStep) continue; out.push(x-lx,y-ly);lx=x;ly=y;px=x;py=y;}
  return out;}
function polys(file,obj,minStep){const t=JSON.parse(fs.readFileSync(file));const g=topo.feature(t,t.objects[obj]);const res=[];
  const fs_=g.features||[g];for(const f of fs_){const geo=f.geometry;const ps=geo.type==='Polygon'?[geo.coordinates]:geo.coordinates;for(const p of ps){const rings=p.map(r=>enc(r,minStep)).filter(r=>r.length>=6);if(rings.length)res.push(rings);}}return res;}
function mesh(file,obj,minStep,filt){const t=JSON.parse(fs.readFileSync(file));const m=topo.mesh(t,t.objects[obj],filt);return m.coordinates.map(l=>enc(l,minStep)).filter(l=>l.length>=4);}
const W='/tmp/deps/node_modules/world-atlas/',U='/tmp/deps/node_modules/us-atlas/';
const out={Q,
 land110:polys(W+'land-110m.json','land',0),
 land50:polys(W+'land-50m.json','land',2),
 borders50:mesh(W+'countries-50m.json','countries',2,(a,b)=>a!==b),
 states:mesh(U+'states-10m.json','states',3,(a,b)=>a!==b),
};
fs.writeFileSync('/tmp/site/data/world.json',JSON.stringify(out));
console.log(fs.statSync('/tmp/site/data/world.json').size);
