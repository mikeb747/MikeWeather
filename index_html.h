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
  --bg:#eef3fb;--bg2:#e4ecfa;--card:#fff;--ink:#132030;--muted:#607086;--line:#d9e2ef;
  --accent:#1a73e8;--accent2:#4285f4;--temp:#e8590c;--hum:#1c7ed6;--pres:#7048e8;--ok:#2f9e44;--bad:#e03131;
  --rad:18px;--bw:1px;--shadow:0 2px 10px rgba(19,32,48,.06);--font:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif
}
[data-dark="1"]{
  --bg:#0d1422;--bg2:#131c31;--card:#151f33;--ink:#edf3fb;--muted:#8fa2b9;--line:#25354d;
  --temp:#ff922b;--hum:#4dabf7;--pres:#9775fa;--ok:#51cf66;--bad:#ff6b6b;--shadow:none
}
[data-theme="google-2026"] body{background:linear-gradient(135deg,var(--bg),var(--bg2))}
[data-theme="material-you"]{--rad:24px;--shadow:0 1px 4px rgba(0,0,0,.06)}
[data-theme="minimal-outline"]{--rad:8px;--bw:1.5px;--shadow:none;--bg:#fff;--bg2:#fff;--card:#fff;--line:#1e293b}
[data-theme="minimal-outline"][data-dark="1"]{--bg:#0a0d12;--bg2:#0a0d12;--card:#0d1117;--line:#3b4656}
[data-theme="flat-crisp"]{--rad:12px;--bw:2px;--shadow:none;--line:var(--accent)}
[data-theme="textile-3d"]{--rad:24px;--bw:1.5px;--bg:#f5efe6;--bg2:#ece3d7;--card:#fffbf5;--line:#e0d4c4;--shadow:0 8px 20px rgba(70,50,30,.10),inset 0 1px 0 rgba(255,255,255,.8)}
[data-theme="textile-3d"][data-dark="1"]{--bg:#1c1917;--bg2:#241f1c;--card:#2a2420;--line:#463d36;--shadow:0 8px 20px rgba(0,0,0,.35)}
[data-theme="retro-vintage"]{--rad:4px;--bw:2px;--bg:#f4ebd9;--bg2:#ece0c8;--card:#fbf5e6;--ink:#2a2118;--muted:#6a5843;--line:#3d3022;--shadow:3px 3px 0 #3d3022;--font:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
[data-theme="retro-vintage"][data-dark="1"]{--bg:#191511;--bg2:#14100d;--card:#231d17;--ink:#f2e6d0;--muted:#bfa98a;--line:#c8ad82;--shadow:3px 3px 0 #0b0907}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;background:var(--bg);color:var(--ink);font:15px/1.4 var(--font);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.wrap{max-width:740px;margin:0 auto;padding:16px}
header{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:4px 0 16px}
.hdr-r{display:flex;align-items:center;gap:8px}
h1{font-size:20px;margin:0;font-weight:700;letter-spacing:-.01em}
.stat{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--muted)}
.dot{width:8px;height:8px;border-radius:50%;background:var(--bad)}
.stat.ok .dot{background:var(--ok);animation:pulse 2s infinite}
@keyframes pulse{50%{opacity:.35}}
.iconbtn{width:36px;height:36px;border-radius:999px;border:var(--bw) solid var(--line);background:var(--card);
  color:var(--ink);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.card{background:var(--card);border:var(--bw) solid var(--line);border-radius:var(--rad);padding:16px;box-shadow:var(--shadow);margin-bottom:12px}
.label{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:600}
.hero{text-align:center;padding:22px 16px}
.big{font-size:60px;font-weight:700;line-height:1.05;letter-spacing:-.03em;color:var(--temp);margin:6px 0 2px;font-variant-numeric:tabular-nums}
.big small{font-size:24px;font-weight:600;margin-left:2px;color:var(--muted)}
.sub{font-size:13px;color:var(--muted)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
.grid .card{margin-bottom:0}
.name{font-size:12px;color:var(--muted);margin-bottom:8px;display:flex;justify-content:space-between;gap:6px}
.name b{color:var(--bad);font-weight:600}
.val{font-size:28px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.val small{font-size:14px;font-weight:600;color:var(--muted);margin-left:2px}
.val small.pre{margin:0 6px 0 0}
.t{color:var(--temp)}.h{color:var(--hum)}.p{color:var(--pres)}
.row2{margin-top:8px}
.bar{height:5px;border-radius:3px;background:var(--line);margin-top:6px;overflow:hidden}
.bar i{display:block;height:100%;width:0;background:var(--hum);border-radius:3px;transition:width .5s}
.off .val{opacity:.3}
.flex{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.between{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.btn{border:var(--bw) solid var(--line);background:var(--card);color:var(--ink);border-radius:calc(var(--rad) * .55);
  padding:7px 11px;font:600 12px/1.2 var(--font);cursor:pointer}
.btn.pri{background:var(--accent);border-color:var(--accent);color:#fff}
.inp{border:var(--bw) solid var(--line);background:var(--bg);color:var(--ink);border-radius:calc(var(--rad) * .5);
  padding:7px 10px;font:13px/1.2 var(--font);min-width:90px}
.chead{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:8px}
.readout{font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}
svg.ch{display:block;width:100%;height:170px;touch-action:pan-y}
svg.ch text{font-size:11px;fill:var(--muted);font-family:inherit}
.gl{stroke:var(--line);stroke-width:1}
#g1{color:var(--temp)}#g2{color:var(--pres)}#g3{color:var(--hum)}
.modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.5);display:none;align-items:center;justify-content:center;padding:16px;z-index:40}
.modal-bg.open{display:flex}
.modal{width:100%;max-width:440px;max-height:85vh;overflow:auto;background:var(--card);color:var(--ink);
  border:var(--bw) solid var(--line);border-radius:var(--rad);padding:18px;box-shadow:0 18px 40px rgba(0,0,0,.25)}
.sw{width:14px;height:14px;border-radius:50%;display:inline-block;vertical-align:middle;margin-right:6px}
footer{text-align:center;font-size:12px;color:var(--muted);margin:16px 0 8px}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>MikeWeather</h1>
    <div class="hdr-r">
      <span class="stat" id="status"><span class="dot"></span><span id="stext">Connecting</span></span>
      <button class="iconbtn" id="cogBtn" title="Theme &amp; Colour Settings" aria-label="Theme settings">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
        </svg>
      </button>
    </div>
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
      <div class="name"><span>Sea-level pressure</span><span id="altlbl">33 m</span></div>
      <div class="val p"><span id="pres">--</span><small>hPa</small></div>
      <div class="sub row2" id="ptrend">Trend: collecting data&hellip;</div>
    </section>
  </div>

  <section class="card">
    <div class="between" style="margin-bottom:8px">
      <span class="label">Altitude &amp; Clock Sync</span>
      <span class="sub" id="cfgStat">--</span>
    </div>
    <div class="flex">
      <input class="inp" id="altIn" type="number" step="0.5" min="-500" max="9000" value="33" style="width:110px" aria-label="Altitude metres">
      <button class="btn pri" id="saveAlt">Save &amp; Sync</button>
      <button class="btn" id="gpsAlt">Use GPS</button>
      <button class="btn" id="syncClk">Sync Clock</button>
    </div>
  </section>

  <section class="card">
    <div class="between" style="margin-bottom:8px">
      <span class="label">OLED Display Control</span>
      <span class="sub" id="oledStat">SSD1306 0x3C</span>
    </div>
    <div class="flex" id="oledModes" style="margin-bottom:8px"></div>
    <div class="flex" id="oledRots" style="margin-bottom:8px"></div>
    <div class="flex" id="oledOpts" style="margin-bottom:8px"></div>
    <div class="flex" id="oledCustom" style="display:none">
      <input class="inp" id="ol1" maxlength="20" placeholder="Line 1 (max 20)" style="flex:1">
      <input class="inp" id="ol2" maxlength="20" placeholder="Line 2 (max 20)" style="flex:1">
      <button class="btn pri" id="olSave">Apply</button>
    </div>
  </section>

  <section class="card">
    <div class="chead"><span class="label">Avg temperature &middot; 24 h</span><span class="readout" id="r1"></span></div>
    <svg class="ch" id="g1"></svg>
  </section>
  <section class="card">
    <div class="chead"><span class="label">Pressure &middot; 24 h</span><span class="readout" id="r2"></span></div>
    <svg class="ch" id="g2"></svg>
  </section>
  <section class="card">
    <div class="chead"><span class="label">Avg RH &middot; 24 h</span><span class="readout" id="r3"></span></div>
    <svg class="ch" id="g3"></svg>
  </section>

  <footer id="foot">&nbsp;</footer>
</div>

<div class="modal-bg" id="themeModal">
  <div class="modal">
    <div class="between" style="margin-bottom:12px">
      <strong>Theme &amp; Colour Settings</strong>
      <button class="btn" id="closeModal">Done</button>
    </div>
    <div class="label" style="margin-bottom:6px">Mode</div>
    <div class="flex" id="mModes" style="margin-bottom:12px"></div>
    <div class="label" style="margin-bottom:6px">Visual Theme</div>
    <div class="flex" id="mThemes" style="margin-bottom:12px"></div>
    <div class="label" style="margin-bottom:6px">Colour Palette</div>
    <div class="flex" id="mPals"></div>
  </div>
</div>

<script>
(function(){
const $=id=>document.getElementById(id);
const num=(v,d)=>v==null?'--':v.toFixed(d);
const dur=s=>{const h=Math.floor(s/3600),m=Math.floor(s%3600/60);
  return h>=24?Math.floor(h/24)+'d '+h%24+'h':h?h+'h '+m+'m':m+'m'};
const ago=s=>s<90?'now':s<5400?Math.round(s/60)+' min ago':(s/3600).toFixed(1)+' h ago';

// ---------- Themes & Palettes ----------
const THEMES=[
  ['google-2026','2026 Google Gradient'],['material-you','Material You'],
  ['minimal-outline','Minimalist Outline'],['flat-crisp','Flat Crisp'],
  ['textile-3d','3D Textile & Plush'],['retro-vintage','Retro & Vintage']
];
const PALS=[
  ['sky-cobalt','Sky Cobalt','#1a73e8','#e8590c','#1c7ed6','#7048e8'],
  ['aurora-iris','Aurora Iris','#6d28d9','#f97316','#0284c7','#7c3aed'],
  ['emerald-mint','Emerald Mint','#059669','#ea580c','#0d9488','#4f46e5'],
  ['coral-sunset','Coral Sunset','#e11d48','#dc2626','#0284c7','#9333ea'],
  ['candy-berry','Candy Berry','#db2777','#ea580c','#2563eb','#9333ea'],
  ['amber-ochre','Amber Ochre','#b45309','#c2410c','#0f766e','#6d28d9'],
  ['slate-mono','Slate Mono','#334155','#d9480f','#1971c2','#5f3dc4']
];
let pref={theme:'google-2026',pal:'sky-cobalt',mode:'system'};
try{Object.assign(pref,JSON.parse(localStorage.getItem('mw_esp_theme')||'{}'))}catch(e){}
function applyTheme(){
  const sysDark=matchMedia('(prefers-color-scheme:dark)').matches;
  const dark=pref.mode==='dark'||(pref.mode==='system'&&sysDark);
  const root=document.documentElement;
  root.setAttribute('data-theme',pref.theme);
  root.setAttribute('data-dark',dark?'1':'0');
  const p=PALS.find(x=>x[0]===pref.pal)||PALS[0];
  root.style.setProperty('--accent',p[2]);
  root.style.setProperty('--temp',p[3]);
  root.style.setProperty('--hum',p[4]);
  root.style.setProperty('--pres',p[5]);
  try{localStorage.setItem('mw_esp_theme',JSON.stringify(pref))}catch(e){}
  renderThemeModal();
}
function renderThemeModal(){
  $('mModes').innerHTML=['system','light','dark'].map(m=>'<button class="btn'+(pref.mode===m?' pri':'')+'" data-m="'+m+'">'+m[0].toUpperCase()+m.slice(1)+'</button>').join('');
  $('mThemes').innerHTML=THEMES.map(t=>'<button class="btn'+(pref.theme===t[0]?' pri':'')+'" data-t="'+t[0]+'">'+t[1]+'</button>').join('');
  $('mPals').innerHTML=PALS.map(p=>'<button class="btn'+(pref.pal===p[0]?' pri':'')+'" data-p="'+p[0]+'"><span class="sw" style="background:'+p[2]+'"></span>'+p[1]+'</button>').join('');
}
$('cogBtn').onclick=()=>$('themeModal').classList.add('open');
$('closeModal').onclick=()=>$('themeModal').classList.remove('open');
$('themeModal').onclick=e=>{if(e.target===$('themeModal'))$('themeModal').classList.remove('open')};
$('mModes').onclick=e=>{const m=e.target.dataset.m;if(m){pref.mode=m;applyTheme()}};
$('mThemes').onclick=e=>{const t=e.target.dataset.t;if(t){pref.theme=t;applyTheme()}};
$('mPals').onclick=e=>{const b=e.target.closest('button');if(b&&b.dataset.p){pref.pal=b.dataset.p;applyTheme()}};
applyTheme();

async function getJSON(url){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);
  try{const r=await fetch(url,{cache:'no-store',signal:c.signal});return await r.json()}
  finally{clearTimeout(t)}
}
async function postForm(url,obj){
  const body=new URLSearchParams(obj).toString();
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
  return await r.json();
}

// ---------- Altitude & Clock Config ----------
async function loadCfg(){
  try{
    const c=await getJSON('/config');
    $('altIn').value=c.altitude!=null?c.altitude.toFixed(1):'33.0';
    $('altlbl').textContent=Math.round(c.altitude||33)+' m';
    $('cfgStat').textContent=(c.altitude||33).toFixed(1)+' m \u00b7 '+(c.timeSynced?'Clock synced':'Clock unsynced');
  }catch(e){}
}
async function pushCfg(alt){
  try{
    const payload={epoch:String(Math.floor(Date.now()/1000))};
    if(alt!=null&&!isNaN(alt))payload.altitude=Number(alt).toFixed(1);
    const c=await postForm('/config',payload);
    $('altIn').value=c.altitude.toFixed(1);
    $('altlbl').textContent=Math.round(c.altitude)+' m';
    $('cfgStat').textContent='Saved '+c.altitude.toFixed(1)+' m \u00b7 Clock synced';
    poll();
  }catch(e){$('cfgStat').textContent='Could not reach /config'}
}
$('saveAlt').onclick=()=>pushCfg(parseFloat($('altIn').value));
$('syncClk').onclick=()=>pushCfg(parseFloat($('altIn').value));
$('gpsAlt').onclick=()=>{
  if(!navigator.geolocation){$('cfgStat').textContent='GPS unavailable';return}
  $('cfgStat').textContent='Reading GPS\u2026';
  navigator.geolocation.getCurrentPosition(p=>{
    if(p.coords.altitude!=null){pushCfg(p.coords.altitude)}
    else{$('cfgStat').textContent='No GPS altitude on this device; enter metres manually'}
  },()=>$('cfgStat').textContent='GPS denied or unavailable',{enableHighAccuracy:true,timeout:8000});
};

// ---------- OLED Control ----------
const OMODES=[['all','All'],['big_temp','Big Temp'],['temp_rh','Temp & RH'],['pressure','Barometer'],['custom','Custom'],['off','Off']];
let ocfg={mode:'all',rotation:0,autoCycle:false,dim:false,invert:false,line1:'MikeWeather',line2:'ESP-12e Station'};
function renderOledUi(){
  $('oledModes').innerHTML=OMODES.map(m=>'<button class="btn'+(ocfg.mode===m[0]?' pri':'')+'" data-om="'+m[0]+'">'+m[1]+'</button>').join('');
  $('oledRots').innerHTML=[0,90,180,270].map(r=>'<button class="btn'+(ocfg.rotation===r?' pri':'')+'" data-or="'+r+'">'+r+'&deg;</button>').join('');
  $('oledOpts').innerHTML=[['autoCycle','Auto-Cycle'],['dim','Dim'],['invert','Invert']].map(o=>'<button class="btn'+(ocfg[o[0]]?' pri':'')+'" data-oo="'+o[0]+'">'+o[1]+'</button>').join('');
  $('oledCustom').style.display=ocfg.mode==='custom'?'flex':'none';
  $('ol1').value=ocfg.line1||'';$('ol2').value=ocfg.line2||'';
}
async function loadOled(){
  try{ocfg=await getJSON('/oled');if(ocfg.rotation==null)ocfg.rotation=ocfg.flip?180:0;
    $('oledStat').textContent=ocfg.attached?'Mode: '+ocfg.mode+' \u00b7 '+ocfg.rotation+'\u00b0':'No OLED detected';
    renderOledUi();
  }catch(e){}
}
async function setOled(patch){
  Object.assign(ocfg,patch);renderOledUi();
  try{
    ocfg=await postForm('/oled',{mode:ocfg.mode,rotation:String(ocfg.rotation),flip:ocfg.rotation===180?'1':'0',
      autoCycle:ocfg.autoCycle?'1':'0',dim:ocfg.dim?'1':'0',invert:ocfg.invert?'1':'0',
      line1:ocfg.line1||'',line2:ocfg.line2||''});
    $('oledStat').textContent='Saved: '+ocfg.mode+' \u00b7 '+ocfg.rotation+'\u00b0';
    renderOledUi();
  }catch(e){$('oledStat').textContent='Could not update /oled'}
}
$('oledModes').onclick=e=>{const m=e.target.dataset.om;if(m)setOled({mode:m})};
$('oledRots').onclick=e=>{const r=e.target.dataset.or;if(r!=null)setOled({rotation:Number(r)})};
$('oledOpts').onclick=e=>{const o=e.target.dataset.oo;if(o)setOled({[o]:!ocfg[o]})};
$('olSave').onclick=()=>setOled({mode:'custom',line1:$('ol1').value.slice(0,20),line2:$('ol2').value.slice(0,20)});
renderOledUi();

// ---------- live values ----------
function card(id,off){
  const c=$(id);c.classList.toggle('off',off);
  const b=c.querySelector('b');if(b)b.textContent=off?'No signal':'';
}
function render(d){
  $('tavg').textContent=num(d.tavg,1);
  $('tsub').textContent=d.tn?'from '+d.tn+' of 3 sensors':'no sensors responding';
  $('t1').textContent=num(d.t1,1);$('h1').textContent=num(d.h1,0);$('b1').style.width=(d.h1||0)+'%';
  $('t2').textContent=num(d.t2,1);$('h2').textContent=num(d.h2,0);$('b2').style.width=(d.h2||0)+'%';
  $('t3').textContent=num(d.t3,1);
  $('stn').textContent='Station '+num(d.pressure,1)+' hPa';
  $('pres').textContent=num(d.sealevel,1);
  if(d.altitude!=null)$('altlbl').textContent=Math.round(d.altitude)+' m';
  card('c1',d.t1==null&&d.h1==null);
  card('c2',d.t2==null&&d.h2==null);
  card('c3',d.t3==null);
  card('c4',d.sealevel==null);
  $('foot').textContent='Uptime '+dur(d.up)+' \u00b7 refreshes every 2 s';
}
function status(ok){
  $('status').className='stat'+(ok?' ok':'');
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
async function loadHist(){try{hist=await getJSON('/history');draw()}catch(e){}}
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
poll();loadHist();loadCfg();loadOled();
})();
</script>
</body>
</html>
)rawliteral";
