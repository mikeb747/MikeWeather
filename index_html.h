#pragma once
#include <pgmspace.h>

// Self-contained page: no external fonts, scripts or images, because a phone
// connected to the ESP's access point has no internet access.
const char INDEX_HTML[] PROGMEM = R"rawliteral(<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>MikeWeather</title>
<style>
:root{
  --bg:#eef2f6;--card:#fff;--ink:#16212c;--muted:#68788a;--line:#e2e8ef;
  --temp:#e8590c;--hum:#1c7ed6;--pres:#7048e8;--ok:#2f9e44;--bad:#e03131;
  --shadow:0 1px 2px rgba(22,33,44,.06),0 6px 20px rgba(22,33,44,.06)
}
@media (prefers-color-scheme:dark){:root{
  --bg:#0e1621;--card:#162130;--ink:#e9f0f7;--muted:#8a9bad;--line:#233246;
  --temp:#ff922b;--hum:#4dabf7;--pres:#9775fa;--ok:#51cf66;--bad:#ff6b6b;--shadow:none
}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);
  font:16px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.wrap{max-width:720px;margin:0 auto;padding:16px}
header{display:flex;align-items:center;justify-content:space-between;margin:4px 0 16px}
h1{font-size:20px;margin:0;font-weight:700;letter-spacing:-.01em}
.pill{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--muted);
  background:var(--card);border:1px solid var(--line);border-radius:999px;padding:5px 11px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--bad)}
.pill.ok .dot{background:var(--ok);animation:pulse 2s infinite}
@keyframes pulse{50%{opacity:.35}}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;box-shadow:var(--shadow)}
.label{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:600}
.hero{text-align:center;padding:22px 16px;margin-bottom:12px}
.big{font-size:64px;font-weight:700;line-height:1.05;letter-spacing:-.03em;color:var(--temp);
  margin:6px 0 2px;font-variant-numeric:tabular-nums}
.big small{font-size:26px;font-weight:600;margin-left:2px;color:var(--muted)}
.sub{font-size:14px;color:var(--muted)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
.name{font-size:13px;color:var(--muted);margin-bottom:8px;display:flex;justify-content:space-between;gap:6px}
.name b{color:var(--bad);font-weight:600}
.val{font-size:30px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.val small{font-size:15px;font-weight:600;color:var(--muted);margin-left:2px}
.val small.pre{margin:0 6px 0 0}
.t{color:var(--temp)}.h{color:var(--hum)}.p{color:var(--pres)}
.row2{margin-top:10px}
.bar{height:5px;border-radius:3px;background:var(--line);margin-top:6px;overflow:hidden}
.bar i{display:block;height:100%;width:0;background:var(--hum);border-radius:3px;transition:width .6s}
.off .val{opacity:.3}
.chart{margin-bottom:12px}
.chead{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:8px}
.readout{font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}
svg{display:block;width:100%;height:170px;touch-action:pan-y}
svg text{font-size:11px;fill:var(--muted);font-family:inherit}
.gl{stroke:var(--line);stroke-width:1}
#g1{color:var(--temp)}#g2{color:var(--pres)}#g3{color:var(--hum)}
footer{text-align:center;font-size:12px;color:var(--muted);margin:18px 0 8px}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>MikeWeather</h1>
    <span class="pill" id="status"><span class="dot"></span><span id="stext">Connecting</span></span>
  </header>

  <section class="card hero">
    <div class="label">Average temperature</div>
    <div class="big"><span id="tavg">--</span><small>&deg;C</small></div>
    <div class="sub" id="tsub">&nbsp;</div>
  </section>

  <div class="grid">
    <section class="card" id="c1">
      <div class="name"><span>Sensor 1 &middot; DHT11</span><b></b></div>
      <div class="val t"><span id="t1">--</span><small>&deg;C</small></div>
      <div class="val h row2"><small class="pre">RH</small><span id="h1">--</span><small>%</small></div>
      <div class="bar"><i id="b1"></i></div>
    </section>
    <section class="card" id="c2">
      <div class="name"><span>Sensor 2 &middot; DHT11</span><b></b></div>
      <div class="val t"><span id="t2">--</span><small>&deg;C</small></div>
      <div class="val h row2"><small class="pre">RH</small><span id="h2">--</span><small>%</small></div>
      <div class="bar"><i id="b2"></i></div>
    </section>
    <section class="card" id="c3">
      <div class="name"><span>Sensor 3 &middot; BMP180</span><b></b></div>
      <div class="val t"><span id="t3">--</span><small>&deg;C</small></div>
      <div class="sub row2" id="stn">Station -- hPa</div>
    </section>
    <section class="card" id="c4">
      <div class="name"><span>Sea-level pressure</span><b></b></div>
      <div class="val p"><span id="pres">--</span><small>hPa</small></div>
      <div class="sub row2" id="ptrend">Trend: collecting data&hellip;</div>
    </section>
  </div>

  <section class="card chart">
    <div class="chead"><span class="label">Avg temperature &middot; 24 h</span><span class="readout" id="r1"></span></div>
    <svg id="g1"></svg>
  </section>
  <section class="card chart">
    <div class="chead"><span class="label">Pressure &middot; 24 h</span><span class="readout" id="r2"></span></div>
    <svg id="g2"></svg>
  </section>
  <section class="card chart">
    <div class="chead"><span class="label">Avg RH &middot; 24 h</span><span class="readout" id="r3"></span></div>
    <svg id="g3"></svg>
  </section>

  <footer id="foot">&nbsp;</footer>
</div>

<script>
(function(){
const $=id=>document.getElementById(id);
const num=(v,d)=>v==null?'--':v.toFixed(d);
const dur=s=>{const h=Math.floor(s/3600),m=Math.floor(s%3600/60);
  return h>=24?Math.floor(h/24)+'d '+h%24+'h':h?h+'h '+m+'m':m+'m'};
const ago=s=>s<90?'now':s<5400?Math.round(s/60)+' min ago':(s/3600).toFixed(1)+' h ago';

async function getJSON(url){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);
  try{const r=await fetch(url,{cache:'no-store',signal:c.signal});return await r.json()}
  finally{clearTimeout(t)}
}

// ---------- live values ----------
function card(id,off){
  const c=$(id);c.classList.toggle('off',off);
  c.querySelector('b').textContent=off?'No signal':'';
}
function render(d){
  $('tavg').textContent=num(d.tavg,1);
  $('tsub').textContent=d.tn?'from '+d.tn+' of 3 sensors':'no sensors responding';
  $('t1').textContent=num(d.t1,1);$('h1').textContent=num(d.h1,0);$('b1').style.width=(d.h1||0)+'%';
  $('t2').textContent=num(d.t2,1);$('h2').textContent=num(d.h2,0);$('b2').style.width=(d.h2||0)+'%';
  $('t3').textContent=num(d.t3,1);
  $('stn').textContent='Station '+num(d.pressure,1)+' hPa';
  $('pres').textContent=num(d.sealevel,1);
  card('c1',d.t1==null&&d.h1==null);
  card('c2',d.t2==null&&d.h2==null);
  card('c3',d.t3==null);
  card('c4',d.sealevel==null);
  $('foot').textContent='Uptime '+dur(d.up)+' \u00b7 refreshes every 2 s';
}
function status(ok){
  $('status').className='pill'+(ok?' ok':'');
  $('stext').textContent=ok?'Live':'Offline';
}
let busy=false;
async function poll(){
  if(busy)return;busy=true;
  try{render(await getJSON('/data'));status(true)}catch(e){status(false)}
  busy=false;
}

// ---------- history charts ----------
let hist=null;
async function loadHist(){
  try{hist=await getJSON('/history');draw()}catch(e){}
}
function draw(){
  if(!hist)return;
  chart('g1','r1',hist.t,1,'\u00b0C',3);
  chart('g2','r2',hist.p,1,'hPa',4);
  chart('g3','r3',hist.h||[],0,'% RH',10,[0,100]);
  trend();
}
function chart(svgId,roId,vals,dec,unit,minSpan,bounds){
  const svg=$(svgId),ro=$(roId);
  const W=Math.round(svg.getBoundingClientRect().width)||300,H=170,L=44,R=8,T=8,B=22;
  const pw=W-L-R,ph=H-T-B,n=vals.length,span=hist.size*hist.interval;
  svg.setAttribute('viewBox','0 0 '+W+' '+H);
  const pts=vals.map((v,i)=>({v:v,age:(n-1-i)*hist.interval+hist.since}));
  const ok=pts.filter(p=>p.v!==null);
  if(!ok.length){
    svg.innerHTML='<text x="'+W/2+'" y="'+H/2+'" text-anchor="middle">Collecting data\u2026</text>';
    ro.textContent='';svg.onpointermove=svg.onpointerleave=null;return;
  }
  let lo=Math.min(...ok.map(p=>p.v)),hi=Math.max(...ok.map(p=>p.v));
  if(hi-lo<minSpan){const m=(hi+lo)/2;lo=m-minSpan/2;hi=m+minSpan/2}
  const pad=(hi-lo)*.1;lo-=pad;hi+=pad;
  if(bounds){lo=Math.max(lo,bounds[0]);hi=Math.min(hi,bounds[1])}
  const X=a=>L+(1-a/span)*pw,Y=v=>T+(1-(v-lo)/(hi-lo))*ph;
  let s='';
  for(let i=0;i<3;i++){
    const v=lo+(hi-lo)*i/2,y=Y(v);
    s+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'"/>'+
       '<text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end">'+v.toFixed(dec)+'</text>';
  }
  [1,.75,.5,.25,0].forEach(f=>{
    s+='<text x="'+X(span*f)+'" y="'+(H-5)+'" text-anchor="'+(f==1?'start':f==0?'end':'middle')+'">'+
       (f?Math.round(span*f/3600)+'h':'now')+'</text>';
  });
  const segs=[];let cur=null;
  pts.forEach(p=>{
    if(p.v===null){cur=null;return}
    if(!cur){cur=[];segs.push(cur)}
    cur.push([X(p.age),Y(p.v)]);
  });
  segs.forEach(sg=>{
    if(sg.length==1){s+='<circle cx="'+sg[0][0]+'" cy="'+sg[0][1]+'" r="2.5" fill="currentColor"/>';return}
    const line=sg.map((q,i)=>(i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)).join('');
    const base=T+ph,last=sg[sg.length-1][0].toFixed(1),first=sg[0][0].toFixed(1);
    s+='<path d="'+line+'L'+last+' '+base+'L'+first+' '+base+'Z" fill="currentColor" fill-opacity=".12"/>'+
       '<path d="'+line+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  });
  s+='<line id="'+svgId+'m" y1="'+T+'" y2="'+(T+ph)+'" stroke="currentColor" stroke-opacity=".4" style="display:none"/>'+
     '<circle id="'+svgId+'c" r="4" fill="currentColor" style="display:none"/>';
  svg.innerHTML=s;

  const m=$(svgId+'m'),c=$(svgId+'c'),last=ok[ok.length-1];
  const idle=()=>{m.style.display=c.style.display='none';ro.textContent=num(last.v,dec)+' '+unit+' \u00b7 '+ago(last.age)};
  svg.onpointermove=e=>{
    const x=e.clientX-svg.getBoundingClientRect().left;
    let b=ok[0];
    for(const p of ok)if(Math.abs(X(p.age)-x)<Math.abs(X(b.age)-x))b=p;
    m.setAttribute('x1',X(b.age));m.setAttribute('x2',X(b.age));
    c.setAttribute('cx',X(b.age));c.setAttribute('cy',Y(b.v));
    m.style.display=c.style.display='';
    ro.textContent=num(b.v,dec)+' '+unit+' \u00b7 '+ago(b.age);
  };
  svg.onpointerleave=idle;idle();
}
function trend(){
  const p=hist.p,n=p.length,el=$('ptrend');
  let iN=-1;for(let i=n-1;i>=0;i--)if(p[i]!==null){iN=i;break}
  const want=Math.round(10800/hist.interval);
  let iO=-1;
  if(iN>0)for(let i=Math.max(0,iN-want);i<iN;i++)if(p[i]!==null){iO=i;break}
  if(iO<0||(iN-iO)*hist.interval<3600){el.textContent='Trend: collecting data\u2026';return}
  const r=(p[iN]-p[iO])*10800/((iN-iO)*hist.interval);
  el.textContent=(r>=1?'\u2197 Rising':r<=-1?'\u2198 Falling':'\u2192 Steady')+' \u00b7 '+(r>0?'+':'')+r.toFixed(1)+' hPa/3h';
}

setInterval(poll,2000);setInterval(loadHist,60000);
addEventListener('resize',draw);
poll();loadHist();
})();
</script>
</body>
</html>
)rawliteral";
