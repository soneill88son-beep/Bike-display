"use strict";
/* ---------- helpers and saved data ---------- */
const $=id=>document.getElementById(id),all=q=>document.querySelectorAll(q);
const LS=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
const SS=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fmt=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
const fmt2=s=>fmt(s).padStart(5,"0");
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const ico=(n,f)=>`<svg class="i${f?" f":""}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const DEF={tm:"none",tv:0,tb:5,wu:"s",wa:20};
let S=Object.assign({ratio:1,k:0.02835,n:2.2,f:3.44,sp:.616,hm:"cal",cal:false,snd:true,cd:true},LS("bd-s",{}));
let w=Object.assign({warm:300,work:30,rest:30,rounds:8,cool:180,min:0},DEF,LS("bd-w",{}));
const sv=()=>{SS("bd-s",S);SS("bd-w",w)};
let toastT=0;
function toast(t){$("toast").textContent=t;$("toast").hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$("toast").hidden=true,3500)}

/* A session total. g holds one sample a second: [watts, rpm, kcal so far, clock seconds] */
const Z=()=>({s:0,c:0,w:0,r:0,h:0,hs:0,d:0,mw:0,mr:0,g:[],bw:0,br:0,bt:0,dm:0});
let live=false,demo=false,fan=0,lastRevs=null,lastT=0,lastCh=0,rpm=0,watts=0,ch=0,hr=0,hrv=0,hrT=0;
let A=Z(),B=Z(),FT={w:0,s:0},curName="Workout",run=null,MS=null,pend=null,wl=null;

let ac=null;
function beep(f=880,d=.15){if(!S.snd)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==="suspended")ac.resume();const o=ac.createOscillator();o.connect(ac.destination);o.frequency.value=f;o.start();o.stop(ac.currentTime+d)}catch(e){}try{d>.1&&navigator.vibrate&&navigator.vibrate(150)}catch(e){}}
async function awake(){try{wl=await navigator.wakeLock.request("screen")}catch(e){}}
function sleepOk(){try{wl&&wl.release()}catch(e){}wl=null}
document.addEventListener("visibilitychange",()=>{if(document.hidden)keep();else if(run||MS)awake()});

/* ---------- sensors, with automatic reconnection ---------- */
let stT="Not connected",stK="off";
function setSt(t,k){stT=t;stK=k;drawSt()}
function drawSt(){const t=demo?"Demo mode":stT,k=demo?"demo":stK;all(".stt").forEach(e=>{e.textContent=t;e.dataset.k=k});
  all("[data-act=demo]").forEach(b=>b.textContent=demo?"Stop demo":"Demo");
  all("[data-act=bike]").forEach(b=>b.textContent=dev.bike?"Disconnect":"Connect sensor");
  all("[data-act=hr]").forEach(b=>b.textContent=dev.hr?"Disconnect HR":"Heart rate");
  /* once connected, the monitor drops the buttons it no longer needs; Settings keeps them all */
  const c=$("conn").children;c[0].hidden=!!dev.bike;c[1].hidden=!!dev.hr;c[2].hidden=!!dev.bike&&!demo;$("conn").hidden=[...c].every(b=>b.hidden)}
function onCsc(e){const d=e.target.value;if(!(d.getUint8(0)&1))return;const r=d.getUint32(1,true),t=d.getUint16(5,true);
  if(lastRevs!==null&&r!==lastRevs){const dt=(t-lastT+65536)%65536,dr=r-lastRevs;if(dt>0&&dr>0){fan=dr/dt*1024*60;lastCh=performance.now()}}
  lastRevs=r;lastT=t}
function onHr(e){const v=e.target.value;hrv=v.getUint8(0)&1?v.getUint16(1,true):v.getUint8(1);hrT=performance.now()}
const dev={bike:null,hr:null};
const KIND={bike:{s:"cycling_speed_and_cadence",c:"csc_measurement",f:onCsc,n:"sensor",up(){live=true;lastRevs=null;setSt("Connected","on")},down(t,k){live=false;fan=0;setSt(t,k)}},
  hr:{s:"heart_rate",c:"heart_rate_measurement",f:onHr,n:"heart rate monitor",up(){drawSt()},down(){hrv=0;drawSt()}}};
async function hook(kind,d){const K=KIND[kind],g=await d.gatt.connect(),s=await g.getPrimaryService(K.s),c=await s.getCharacteristic(K.c);
  c.addEventListener("characteristicvaluechanged",K.f);await c.startNotifications();if(dev[kind]===d)K.up()}
async function dropped(kind,d){const K=KIND[kind];if(dev[kind]!==d)return;
  for(let i=0;i<20;i++){K.down("Reconnecting…","wait");await new Promise(r=>setTimeout(r,i?3000:800));if(dev[kind]!==d)return;
    try{await hook(kind,d);toast("Reconnected to the "+K.n);return}catch(e){}}
  dev[kind]=null;K.down("Not connected","off");toast("Lost the "+K.n+". Connect it again when it's awake.")}
async function link(kind){const K=KIND[kind];
  if(dev[kind]){const d=dev[kind];dev[kind]=null;try{d.gatt.disconnect()}catch(e){}K.down("Not connected","off");return}
  if(!navigator.bluetooth){toast("This browser can't use Bluetooth. Open the page in Chrome or Edge on Android, Windows or Mac.");return}
  let d;try{d=await navigator.bluetooth.requestDevice({filters:[{services:[K.s]}]})}catch(e){if(e.name!=="NotFoundError")toast("Couldn't connect: "+e.message);return}
  try{dev[kind]=d;if(kind==="bike"){demo=false;setSt("Connecting…","wait")}await hook(kind,d);d.addEventListener("gattserverdisconnected",()=>dropped(kind,d))}
  catch(e){dev[kind]=null;K.down("Not connected","off");toast("Couldn't connect: "+e.message)}}
all("[data-act]").forEach(b=>b.addEventListener("click",()=>{const a=b.dataset.act;if(a==="demo"){demo=!demo;drawSt()}else if(a==="big")openBig();else link(a)}));

/* ---------- metrics and the monitor ---------- */
const pf=v=>{if(!(v>0&&v<600))return"–:––";const t=Math.round(v*10);return Math.floor(t/600)+":"+String(Math.floor(t%600/10)).padStart(2,"0")+"."+t%10};
const M={cal:{n:"Cal/hr",t:"Calories per hour",u:"kcal/hr",i:"flame",f:()=>ch,fmt:Math.round,st:10,d:400,lo:50,hi:1500,g:1200},
  watts:{n:"Watts",t:"Watts",u:"W",i:"bolt",f:()=>watts,fmt:Math.round,st:5,d:120,lo:10,hi:800,g:500},
  pace:{n:"Pace /500m",t:"Pace per 500 m",u:"/500m",f:()=>watts>=5?500*Math.cbrt(2.8/watts):0,fmt:pf,st:1,d:150,lo:60,hi:420},
  speed:{n:"Speed",t:"Speed",u:"km/h",f:()=>rpm*S.sp,fmt:v=>v.toFixed(1),st:.5,d:20,lo:5,hi:60,g:60},
  rpm:{n:"RPM",t:"RPM",u:"RPM",i:"rpm",f:()=>rpm,fmt:Math.round,st:1,d:50,lo:10,hi:150,g:100}};
if(!M[S.hm])S.hm="cal";
const now=k=>M[k].fmt(M[k].f());
/* Live cards: [holder, card keys]. A live metric already shown in the gauge is swapped for Cal/hr. */
const X={kcal:{n:"Total calories",i:"flame",v:()=>A.c.toFixed(1)},time:{n:"Moving time",i:"clock",v:()=>fmt2(A.s)},dist:{n:"Distance, m",v:()=>Math.round(A.d)},hr:{n:"Heart rate",v:()=>hr||"–"},
  bkcal:{n:"Calories",v:()=>B.c.toFixed(1)},bdist:{n:"Distance, m",v:()=>Math.round(B.d)}};
const CARDS=[["mA",["watts","rpm","kcal","time"],1],["mB",["pace","speed","dist","hr"],1],["mR",["cal","watts","rpm","pace"]],["mS",["speed","hr","bkcal","bdist"]],["mM",["main","watts","rpm","bkcal"],1]];
/* "main" is whichever reading is chosen for the gauge */
const slot=(k,sw)=>k==="main"?S.hm:sw&&k===S.hm?"cal":k;
function buildCards(){CARDS.forEach(([id,ks,sw])=>{$(id).innerHTML=ks.map(k0=>{const k=slot(k0,sw),m=M[k]||X[k];return`<div class="mc${k0==="main"||(id==="mR"&&k==="cal")?" hot":""}"><small>${m.n}${M[k]&&k!=="rpm"&&k!=="watts"&&k!=="cal"&&k!=="pace"?", "+m.u:""}</small><b></b></div>`}).join("");
  if(id==="mA")[...$(id).children].forEach((c,i)=>{const k=slot(ks[i],sw),m=M[k]||X[k];c.insertAdjacentHTML("afterbegin",ico(m.i||"bars",m.i==="flame"||m.i==="bolt"))})})}
function drawCards(){CARDS.forEach(([id,ks,sw])=>{const el=$(id);if(!el.offsetParent)return;ks.forEach((k0,i)=>{const k=slot(k0,sw);el.children[i].querySelector("b").textContent=M[k]?now(k):X[k].v()})})}
function heroUp(){const m=M[S.hm],v=m.f();$("hn").textContent=m.t;$("ch").textContent=m.fmt(v);$("hu").textContent=m.u;$("ch").style.fontSize=S.hm==="pace"?"21cqw":"";
  const p=S.hm==="pace"?(v>0?(300-v)/210:0):v/m.g;$("arc").setAttribute("stroke-dasharray",clamp(p,0,1)*100+" 200")}
function setHero(k){S.hm=k;sv();buildCards();heroUp();drawCards();$("s_hm").value=k}
$("hero").onclick=()=>{const k=Object.keys(M);setHero(k[(k.indexOf(S.hm)+1)%k.length])};
const ring=Array(120).fill(0);
const path=(v,max,W,H)=>v.map((y,i)=>(i?"L":"M")+(i*W/(v.length-1||1)).toFixed(2)+" "+(H-clamp(y/max,0,1)*H).toFixed(2)).join("");
function spark(){const m=Math.max(150,...ring)*1.35,p=path(ring,m,120,100);$("spl").setAttribute("d",p);$("spa").setAttribute("d",p+"L120 100L0 100Z")}

/* ---------- the tick: uses real elapsed time, so a slow or throttled page keeps good time ---------- */
let last=performance.now(),secT=0,keepT=0;
function add(o,dt){if(demo)o.dm=1;
  if(rpm>1){o.c+=ch*dt/3600;o.s+=dt;o.w+=watts*dt;o.r+=rpm*dt;o.d+=rpm*S.sp/3.6*dt}
  if(hr>0){o.h+=hr*dt;o.hs+=dt}
  if(o===B||rpm>1){o.bt+=dt;o.bw+=watts*dt;o.br+=rpm*dt;if(o.bt>=1){const a=o.bw/o.bt,b=o.br/o.bt;o.mw=Math.max(o.mw,a);o.mr=Math.max(o.mr,b);o.g.push([Math.round(a),Math.round(b),+o.c.toFixed(2),Math.round(Date.now()/1000)]);o.bt=o.bw=o.br=0}}}
setInterval(()=>{const t=performance.now(),dt=Math.min(2,(t-last)/1000);last=t;
  if(live&&t-lastCh>2500)fan=0;
  rpm=demo?Math.max(0,50+35*Math.sin(t/6000)):fan/(S.ratio||1);
  watts=rpm>1?S.k*Math.pow(rpm,S.n):0;ch=watts*S.f;hr=demo?Math.round(105+rpm*.6):(t-hrT>5000?0:hrv);
  add(A,dt);if((run&&!run.paused)||(MS&&!MS.paused))add(B,dt);
  secT+=dt;if(secT>=1){secT=0;ring.shift();ring.push(watts);if(!$("ride").hidden)spark();all(".clk").forEach(e=>e.textContent=new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"}))}
  keepT+=dt;if(keepT>=5){keepT=0;keep()}
  if(!$("ride").hidden)heroUp();
  if(run){let ok=true;if(!run.paused){const p=run.ph[run.i],b4=Math.ceil(run.rem);ok=!(p.m>0)||rpm>=p.m;
      if(ok)run.rem-=p.u==="cal"?(rpm>1?ch*dt/3600:0):p.u==="m"?(rpm>1?rpm*S.sp/3.6*dt:0):dt;
      if(p.ftp){FT.w+=watts*dt;FT.s+=dt}
      const c=Math.ceil(run.rem);if(S.cd&&(!p.u||p.u==="s")&&c<b4&&c>0&&c<=3)beep(600,.08);
      if(run.rem<=0)nxt(true)}
    if(run)paint(ok)}
  mtick(dt);drawCards();calTick(dt);bigTick()},100);

/* Keeps the ride and any workout safe if the page refreshes or closes */
function keep(){SS("bd-live",{A,B,run,MS,FT,pend,at:Date.now()})}
addEventListener("pagehide",keep);
function restore(){const o=LS("bd-live",null);if(!o)return;if(o.A&&o.A.s>0&&Date.now()-o.at<72e5)A=Object.assign(Z(),o.A);
  if(o.run||o.MS)pend={run:o.run,MS:o.MS,B:o.B,FT:o.FT,at:o.at};else pend=o.pend||null;showPend()}
function showPend(){$("rec").hidden=!pend;if(!pend)return;const r=pend.run;$("rect").textContent="Workout interrupted: "+(r?r.name+(r.ph[r.i].r?", round "+r.ph[r.i].r+" of "+r.rounds:""):"metcon, round "+pend.MS.rd)}
function endPend(){if(!pend)return null;const p=pend;pend=null;showPend();const e=p.run?log(p.run.name,p.B,Object.assign({cf:p.run.cf,end:1},splits(p.run)),p.at):log("Metcon",p.B,{cf:{mc:MC},end:1},p.at);keep();return e}
$("recgo").onclick=()=>{const p=pend;pend=null;showPend();B=Object.assign(Z(),p.B);FT=p.FT||FT;run=p.run;MS=p.MS;(run||MS).paused=true;show(run?"run":"mc");awake();if(run)paint(true);else mpaint()};
$("recend").onclick=()=>{const e=endPend();if(e)showRes(e);else toast("Too short to save")};

/* ---------- interval workouts ---------- */
const FL=[["warm","Warm-up",30,0,1800,fmt],["work","Work",5,5,3600,fmt],["rest","Rest",5,0,900,fmt],["rounds","Rounds",1,1,30,x=>x],["cool","Cool-down",30,0,1800,fmt],["min","Minimum RPM",5,0,150,x=>x||"Off"]];
const PRE=[["20/10 Tabata","8 rounds",{warm:300,work:20,rest:10,rounds:8,cool:180,min:0}],["10/20 Sprints","10 rounds",{warm:300,work:10,rest:20,rounds:10,cool:180,min:0}],["30/90 Intervals","5 rounds",{warm:300,work:30,rest:90,rounds:5,cool:180,min:0}],["Norwegian 4x4","4 min hard, 3 easy",{warm:600,work:240,rest:180,rounds:4,cool:300,min:0}],["10 min Time Trial","As many calories as you can",{warm:300,work:600,rest:0,rounds:1,cool:180,min:0}],["100 Calories","As fast as you can",{warm:300,work:60,rest:0,rounds:1,cool:180,min:0,wu:"cal",wa:100}]];
function plan(){const p=[];if(w.warm)p.push({l:"WARM-UP",s:w.warm,m:0,r:0});for(let i=1;i<=w.rounds;i++){p.push({l:"WORK",s:w.wu==="s"?w.work:w.wa,u:w.wu,m:w.min,r:i});if(w.rest)p.push({l:"REST",s:w.rest,m:0,r:i})}if(w.cool)p.push({l:"COOL-DOWN",s:w.cool,m:0,r:0});return p}
const stp=(attr,k,x,l,d=1)=>`<span class="step"><button data-${attr}="${k}" data-d="-${d}" aria-label="Decrease ${l}">−</button><b>${x}</b><button data-${attr}="${k}" data-d="${d}" aria-label="Increase ${l}">+</button></span>`;
const ln=(a,b)=>`<div class="line"><span>${a}</span>${b}</div>`;
function trow(){const m=w.tm!=="none"?M[w.tm]:null,o=(id,v,l)=>`<select data-t="${id}" aria-label="${id==="u"?"Work by":"Work target"}" style="width:154px">${l.map(([k,n])=>`<option value="${k}"${k===v?" selected":""}>${n}</option>`).join("")}</select>`;
  return ln("Work by",o("u",w.wu,[["s","Time"],["cal","Calories"],["m","Distance"]]))+(w.wu==="s"?"":ln("Amount, "+(w.wu==="cal"?"calories":"metres"),stp("t","a",w.wa,"amount")))
    +ln("Work target",o("m",w.tm,[["none","None"],...Object.keys(M).map(k=>[k,M[k].n])]))+(m?ln("Target, "+m.u,stp("t","v",m.fmt(w.tv),"target"))+ln("Allowed range",stp("t","b","±"+w.tb+"%","range")):"")}
function rb(){$("bf").innerHTML=trow()+FL.filter(x=>x[0]!=="work"||w.wu==="s").map(([k,n,s,,,f])=>ln(n,stp("k",k,f(w[k]),n,s))).join("");
  const p=plan(),t=p.filter(x=>!x.u||x.u==="s").reduce((a,x)=>a+x.s,0),n=p.filter(x=>x.u&&x.u!=="s");$("tot").textContent=fmt(t)+(n.length?" + "+n.length+" × "+n[0].s+" "+n[0].u:"");
  $("pre").innerHTML=PRE.map(([a,b],i)=>`<button data-p="${i}" aria-pressed="${curName===a}"><b>${a}</b><small>${b}</small></button>`).join("")}
/* Changing a template makes it your own workout, so its records stay comparable */
function edited(){if(PRE.some(p=>p[0]===curName)){curName="Workout";$("wn").value=curName}sv();rb()}
$("bf").onclick=e=>{const b=e.target.closest("button");if(!b)return;const d=+b.dataset.d,t=b.dataset.t;
  if(t==="a"){const mm=w.wu==="m";w.wa=clamp(w.wa+d*(mm?50:1),mm?50:1,mm?10000:500)}
  else if(t==="v"){const m=M[w.tm];w.tv=+clamp(w.tv+d*m.st,m.lo,m.hi).toFixed(2)}
  else if(t==="b")w.tb=clamp(w.tb+d,1,30);
  else{const f=FL.find(x=>x[0]===b.dataset.k);w[f[0]]=clamp(w[f[0]]+d,f[3],f[4])}edited()};
$("bf").onchange=e=>{const v=e.target.value;if(e.target.dataset.t==="u"){w.wu=v;w.wa=v==="cal"?20:v==="m"?500:w.wa}else{w.tm=v;w.tv=v==="none"?0:M[v].d}edited()};
$("pre").onclick=e=>{const b=e.target.closest("button");if(!b)return;const p=PRE[+b.dataset.p];Object.assign(w,DEF,p[2]);curName=p[0];$("wn").value=curName;sv();rb()};
$("wn").onchange=()=>{curName=$("wn").value.trim()||"Workout";rb()};
function rl(){const l=LS("bd-l",[]);$("lib").innerHTML=l.length?l.map((x,i)=>`<div class="line"><button data-i="${i}" data-a="load" style="flex:1;justify-content:flex-start">${esc(x.n)}</button><button data-i="${i}" data-a="del" aria-label="Delete ${esc(x.n)}" style="width:48px;padding:0">✕</button></div>`).join(""):"<small>None yet. Set up a workout and tap Save workout.</small>"}
$("lib").onclick=e=>{const b=e.target.closest("button");if(!b)return;const l=LS("bd-l",[]),x=l[+b.dataset.i];if(!x)return;if(b.dataset.a==="del"){l.splice(+b.dataset.i,1);SS("bd-l",l)}else{Object.assign(w,DEF,x.w);curName=x.n;$("wn").value=x.n;sv()}rl();rb()};
$("wsave").onclick=()=>{const n=$("wn").value.trim()||"Workout",l=LS("bd-l",[]).filter(x=>x.n!==n);l.unshift({n,w:Object.assign({},w)});SS("bd-l",l.slice(0,30));curName=n;rl();toast("Saved "+n)};
const goW=()=>start(plan(),curName,w.tm!=="none"?{m:w.tm,v:w.tv,b:w.tb/100}:null,{w:Object.assign({},w)},w.rounds);
const goF=()=>start([{l:"WARM-UP",s:600,m:0,r:0},{l:"TEST",s:1200,m:0,r:0,ftp:1},{l:"COOL-DOWN",s:300,m:0,r:0}],"FTP test",null,{ftp:1},0);
$("go").onclick=()=>{curName=$("wn").value.trim()||"Workout";goW()};$("ftp").onclick=goF;
function start(ph,name,tg,cf,rounds){endPend();MS=null;run={ph,i:0,rem:ph[0].s,paused:false,name,tg,cf,rounds,sp:[],c0:0,t0:0};B=Z();FT={w:0,s:0};show("run");beep();awake();mark();paint(true)}
const mark=()=>{run.c0=B.c;run.t0=B.g.length};
const splits=r=>{const wk=r.ph.filter(p=>p.l==="WORK");return r.sp&&r.sp.length?{sp:r.sp,su:wk[0].u&&wk[0].u!=="s"?"s":"cal",sg:[wk[0].u||"s",wk[0].s,(r.ph.find(p=>p.l==="REST")||{s:0}).s,wk.length].join("|"),sn:wk.length}:{}};
/* done is true when the phase ran its course, false when skipped */
function nxt(done){const p=run.ph[run.i],over=done&&(!p.u||p.u==="s")?Math.min(0,run.rem):0;
  if(done&&p.l==="WORK")run.sp.push(p.u&&p.u!=="s"?B.g.length-run.t0:Math.round(B.c-run.c0));
  beep();run.i++;if(run.i>=run.ph.length){endRun(false);return}const q=run.ph[run.i];run.rem=q.s+(!q.u||q.u==="s"?over:0);mark()}
function endRun(early){const r=run;run=null;sleepOk();let x={cf:r.cf};if(early)x.end=1;Object.assign(x,splits(r));
  if(r.cf&&r.cf.ftp&&FT.s>=1195){x.avg=Math.round(FT.w/FT.s);x.ftp=Math.round(FT.w/FT.s*.95)}
  const e=log(r.name,B,x);keep();if(e)showRes(e,true);else{show("build");toast("Too short to save")}}
const ru=(p,r)=>{const v=Math.ceil(Math.max(0,r));return p.u==="cal"?v+" cal":p.u==="m"?v+" m":fmt2(v)};
function tstat(p){const t=run&&run.tg;if(!t||p.l!=="WORK")return null;const m=M[t.m],c=m.f(),v=t.v,hi=c>v*(1+t.b),lo=c<v*(1-t.b);
  const k=t.m==="pace"?(c<=0||hi?"lo":lo?"hi":"ok"):hi?"hi":lo?"lo":"ok";
  return{k,t:{ok:"On target ✓",lo:"Speed up ▲",hi:"Ease off ▼"}[k],g:"Target "+m.fmt(v)+" "+m.u+" ±"+Math.round(t.b*100)+"%, now "+m.fmt(c)}}
const pbtn=p=>p?ico("play",1)+"Resume":ico("pause",1)+"Pause";
function paint(ok){const p=run.ph[run.i],q=run.ph[run.i+1],d=clamp(1-run.rem/p.s,0,1),ts=run.paused?null:tstat(p);
  $("pl").textContent=$("pl").dataset.p=p.l;$("rl").textContent=run.name;$("pt").textContent=ru(p,run.rem);$("pt").className=p.u&&p.u!=="s"?"long":"";
  $("rnd").textContent=p.r?"Round "+p.r+" of "+run.rounds:p.l==="TEST"?"20-minute test":p.l==="WARM-UP"?"Warm-up":"Cool-down";
  $("pb").style.width=d*100+"%";$("pp").textContent=Math.round(d*100)+"%";
  const low=p.m>0&&!ok;$("fb").dataset.f=low?"lo":ts?ts.k:"";
  $("ps").textContent=run.paused?"Paused":low?"Below "+p.m+" RPM, timer paused":ts?ts.t:p.ftp?"Hold your highest steady power":"";
  $("pg").textContent=ts&&!low?ts.g:q?"Next: "+q.l.toLowerCase()+", "+(q.u&&q.u!=="s"?q.s+" "+q.u:fmt(q.s)):"Last one";
  if(p.m>0&&!low)$("pg").textContent+=" · Minimum "+p.m+" RPM";
  $("ps").hidden=!$("ps").textContent;if($("pause").dataset.x!==String(run.paused)){$("pause").dataset.x=run.paused;$("pause").innerHTML=pbtn(run.paused)}}
$("pause").onclick=()=>{run.paused=!run.paused;paint(true)};
$("skip").onclick=()=>{nxt(false);if(run)paint(true)};$("end").onclick=()=>endRun(true);

/* ---------- metcons ---------- */
let MC=Object.assign({fmt:"amrap",mins:15,rounds:5,cap:20,up:false,mv:[{n:"Bike",u:"m",a:1000},{n:"Burpees",u:"reps",a:15},{n:"Dumbbell snatch",u:"reps",a:15}]},LS("bd-mc",{}));
const msv=()=>SS("bd-mc",MC),mamt=m=>m.u==="reps"?m.a+" reps":(MC.up?Math.round(MS.p)+" / "+m.a:Math.max(0,Math.ceil(m.a-MS.p)))+" "+m.u;
function mrender(){const c=MC;
  $("mcf").innerHTML=ln("Format",`<button data-m="fmt" style="min-width:140px">${c.fmt==="amrap"?"AMRAP":"For time"}</button>`)+(c.fmt==="amrap"?ln("Minutes",stp("m","mins",c.mins,"minutes")):ln("Rounds",stp("m","rounds",c.rounds,"rounds"))+ln("Time cap, minutes",stp("m","cap",c.cap||"Off","time cap")))+ln("Bike count",`<button data-m="up" style="min-width:140px">${c.up?"Count up":"Count down"}</button>`);
  $("mcl").innerHTML=c.mv.map((m,i)=>`<div class="mc" style="gap:8px;padding:10px"><div class="row" style="width:100%"><input data-i="${i}" data-f="n" type="text" value="${esc(m.n)}" aria-label="Movement name" style="flex:1"><button data-m="del" data-i="${i}" aria-label="Delete ${esc(m.n)}" style="flex:0 0 48px;padding:0">✕</button></div><div class="row" style="width:100%"><input data-i="${i}" data-f="a" type="number" inputmode="numeric" value="${m.a}" aria-label="Amount" style="flex:1"><button data-m="unit" data-i="${i}" style="flex:0 0 120px">${m.u==="reps"?"reps":m.u==="m"?"metres":"calories"}</button></div></div>`).join("");
  $("mcsum").textContent=c.fmt==="amrap"?"The clock runs for "+c.mins+" minutes and counts your rounds. Each bike count starts when you pedal.":"The clock counts up until all rounds are done. Each bike count starts when you pedal."}
$("mcf").onclick=e=>{const b=e.target.closest("button");if(!b)return;const t=b.dataset.m,d=+b.dataset.d,c=MC;
  if(t==="fmt")c.fmt=c.fmt==="amrap"?"time":"amrap";else if(t==="up")c.up=!c.up;else if(t==="mins")c.mins=clamp(c.mins+d,1,90);else if(t==="rounds")c.rounds=clamp(c.rounds+d,1,30);else if(t==="cap")c.cap=clamp(c.cap+d,0,90);msv();mrender()};
$("mcl").onclick=e=>{const b=e.target.closest("button");if(!b)return;const i=+b.dataset.i;if(b.dataset.m==="del")MC.mv.splice(i,1);else{const k=["reps","m","cal"],m=MC.mv[i];m.u=k[(k.indexOf(m.u)+1)%3]}msv();mrender()};
$("mcl").onchange=e=>{const t=e.target,m=MC.mv[+t.dataset.i];if(!m)return;if(t.dataset.f==="n")m.n=t.value||"Movement";else m.a=Math.max(1,+t.value||1);msv()};
$("mcadd").onclick=()=>{MC.mv.push({n:"Movement",u:"reps",a:10});msv();mrender()};
$("mcaddb").onclick=()=>{MC.mv.push({n:"Bike",u:"m",a:500});msv();mrender()};
$("tabm").onclick=()=>show("mcsec");$("tabi").onclick=()=>show("build");
function goM(){if(!MC.mv.length){toast("Add a movement first");return}endPend();run=null;MS={t:0,paused:false,rd:1,i:0,p:0,done:0};B=Z();show("mc");beep();awake();mpaint()}
$("mcgo").onclick=goM;
function mscore(){const bits=MC.mv.slice(0,MS.i).map(m=>m.a+" "+(m.u==="reps"?"":m.u+" ")+m.n),cur=MC.mv[MS.i];if(cur&&cur.u!=="reps"&&MS.p>=1)bits.push(Math.round(MS.p)+" "+cur.u+" "+cur.n+" (partial)");return MS.done+" rounds"+(bits.length?" + "+bits.join(" + "):"")}
function mend(why){if(!MS)return;const sc=MC.fmt==="time"&&why==="Finished"?"Finished in "+fmt(MS.t):mscore(),nm=MC.fmt==="amrap"?"AMRAP "+MC.mins+" min":"For time",x={sc,cf:{mc:JSON.parse(JSON.stringify(MC))},tt:MS.t};
  if(why==="Ended early")x.end=1;else beep();const keepIt=MS.t>=5;MS=null;sleepOk();const e=log(nm,B,x,0,keepIt);keep();if(e)showRes(e,true);else{show("mcsec");toast("Too short to save")}}
function mnext(){if(!MS)return;beep();MS.i++;MS.p=0;if(MS.i>=MC.mv.length){MS.i=0;MS.rd++;MS.done++;if(MC.fmt==="time"&&MS.done>=MC.rounds)mend("Finished")}}
function mtick(dt){if(!MS)return;if(!MS.paused){MS.t+=dt;const c=MC,m=c.mv[MS.i];
    if(m&&m.u!=="reps"&&rpm>1){MS.p+=m.u==="m"?rpm*S.sp/3.6*dt:ch*dt/3600;if(MS.p>=m.a)mnext()}
    if(MS&&c.fmt==="amrap"&&MS.t>=c.mins*60)mend("Time");else if(MS&&c.fmt==="time"&&c.cap>0&&MS.t>=c.cap*60)mend("Time cap")}
  if(MS)mpaint()}
const mclk=()=>MC.fmt==="amrap"?fmt2(Math.ceil(Math.max(0,MC.mins*60-MS.t))):fmt2(MS.t);
function mpaint(){const c=MC,m=c.mv[MS.i],bike=m.u!=="reps",nx=c.mv[(MS.i+1)%c.mv.length];
  $("mch").textContent=c.fmt==="amrap"?"AMRAP "+c.mins+" min":"For time";$("mck").textContent=mclk();
  $("mcr").textContent="Round "+MS.rd+(c.fmt==="time"?" of "+c.rounds:"")+", "+MS.done+" completed";
  $("mcn").textContent=m.n;$("mca").textContent=mamt(m);$("mcb2").style.width=bike?clamp(MS.p/m.a*100,0,100)+"%":"0";
  $("mcs").textContent=MS.paused?"Paused":bike?(rpm>1?"Counting":"Get on the bike. Counting starts when you pedal"):"Tap Done when you finish";
  $("mcnx").textContent=nx.n+", "+nx.a+" "+nx.u;$("mcdone").hidden=bike;$("mcdone").textContent="Done: "+m.a+" "+m.n;
  if($("mcp").dataset.x!==String(MS.paused)){$("mcp").dataset.x=MS.paused;$("mcp").innerHTML=pbtn(MS.paused)}}
$("mcdone").onclick=$("mcskip").onclick=mnext;$("mcend").onclick=()=>mend("Ended early");
$("mcp").onclick=()=>{if(MS){MS.paused=!MS.paused;mpaint()}};

/* ---------- saving sessions and working out records ---------- */
function thin(g,n=150){const o={n:g.length,w:[],r:[],c:[]},k=Math.max(1,g.length/n);for(let i=0;i<g.length;i+=k){const b=g.slice(Math.floor(i),Math.max(Math.floor(i)+1,Math.floor(i+k)));if(!b.length)break;o.w.push(Math.round(b.reduce((t,x)=>t+x[0],0)/b.length));o.r.push(Math.round(b.reduce((t,x)=>t+x[1],0)/b.length));o.c.push(+b[b.length-1][2].toFixed(1))}return o}
/* Most calories inside any 10 clock minutes */
function best10(g){if(g.length<2||g[g.length-1][3]-g[0][3]<595)return 0;let b=0,j=0;for(let i=0;i<g.length;i++){while(g[i][3]-g[j][3]>600)j++;b=Math.max(b,g[i][2]-g[j][2])}return Math.round(b)}
const sum=a=>a.reduce((t,x)=>t+x,0);
const RK=[["b10","10 min calories",e=>e.b10,v=>v+" kcal"],["mw","Max watts",e=>e.mw,v=>Math.round(v)+" W"],["aw","Best average watts, 5 min or more",e=>e.s>=300?e.w:0,v=>Math.round(v)+" W"],["ftp","FTP",e=>e.ftp,v=>v+" W"],["d","Longest distance",e=>e.d,v=>(v/1000).toFixed(2)+" km"],["c","Most calories",e=>e.c,v=>Math.round(v)+" kcal"]];
const spDone=e=>e.sp&&e.sp.length===e.sn&&(e.sn>1||e.su==="s");
const spV=e=>e.su==="s"?-sum(e.sp):sum(e.sp);
const spT=e=>e.su==="s"?e.sp.map(fmt).join("/"):e.sp.join("/");
function records(h){const o=[];h=h.filter(e=>!e.dm);
  RK.forEach(([k,n,f,t])=>{let b=null;h.forEach(e=>{const v=f(e);if(v>0&&(!b||v>b.v))b={v,e}});if(b)o.push({k,n,v:b.v,t:t(b.v),d:b.e.t})});
  const by={};h.filter(spDone).forEach(e=>{const v=spV(e);if(!by[e.sg]||v>by[e.sg].v)by[e.sg]={v,e}});
  Object.keys(by).forEach(k=>{const e=by[k].e;o.push({k:"sp:"+k,n:e.n+(e.su==="s"?", time":", calories"),v:by[k].v,t:spT(e),d:e.t})});return o}
function log(n,o,x,t,force){if(o.s<5&&!force)return null;const s=o.s||1,h=LS("bd-h",[]);
  const e=Object.assign({t:t||Date.now(),n,s:o.s,c:o.c,ch:o.c*3600/s,w:o.w/s,r:o.r/s,hr:o.hs>5?o.h/o.hs:0,d:o.d||0,mw:o.mw,mr:o.mr,b10:best10(o.g),g:thin(o.g)},x||{});if(o.dm)e.dm=1;
  const old=records(h),nu=records([e]);e.pb=nu.filter(r=>{const p=old.find(q=>q.k===r.k);return p&&r.v>p.v}).map(r=>r.n+" "+r.t);
  h.unshift(e);h.length=Math.min(h.length,1000);
  /* graphs are kept for the latest 100 sessions; if storage is full, keep fewer */
  for(const lim of[100,30,5,1]){h.forEach((q,i)=>{if(i>=lim)delete q.g});if(SS("bd-h",h))return e}
  toast("Storage is full, so this session wasn't saved");return e}
const dt=(t,y)=>new Date(t).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:y?"numeric":undefined});
const recH=r=>`<div class="rec"><span>${esc(r.n)}<small>${dt(r.d,1)}</small></span><b>${esc(r.t)}</b></div>`;
function rh(){const h=LS("bd-h",[]),r=records(h),sp=r.filter(x=>x.k.startsWith("sp:"));
  $("rtop").innerHTML=[r.find(x=>x.k==="b10"),sp.find(x=>x.k==="sp:s|30|90|5")||sp[0],r.find(x=>x.k==="mw")].filter(Boolean).map(recH).join("")||"<small>Records appear here after your first saved session. Demo sessions don't count.</small>";
  $("hr2").innerHTML=r.map(recH).join("")||"<small>No records yet.</small>";
  $("hl").innerHTML=h.length?h.map((e,i)=>`<button class="sess" data-i="${i}"><span>${dt(e.t,1)}<small>${esc(e.n)}${e.dm?" (demo)":""}${e.ftp?", FTP about "+e.ftp+" W":""}${e.sc?", "+esc(e.sc):""}</small></span><span>${fmt(e.s)}</span><span><b>${Math.round(e.c)}</b> kcal</span><span><b>${Math.round(e.w)}</b> W</span>${ico("go")}</button>`).join(""):"<small>No sessions yet. Finish a workout, or tap Save ride on the Monitor screen.</small>";
  $("hclear").hidden=!h.length}
$("hl").onclick=e=>{const b=e.target.closest("button");if(b)showRes(LS("bd-h",[])[+b.dataset.i])};
const htab=n=>{$("ht1").setAttribute("aria-pressed",n===1);$("ht2").setAttribute("aria-pressed",n===2);$("hl").hidden=n!==1;$("hr2").hidden=n!==2};
$("ht1").onclick=()=>htab(1);$("ht2").onclick=()=>htab(2);
let clr=0;$("hclear").onclick=()=>{const b=$("hclear");if(!clr){clr=1;b.textContent="Tap again to clear all sessions and records";setTimeout(()=>{clr=0;b.textContent="Clear history"},3000);return}clr=0;b.textContent="Clear history";SS("bd-h",[]);rh()};
$("rsave").onclick=()=>{const e=log("Ride",A);if(!e){toast("Too short to save");return}A=Z();keep();showRes(e,true)};
$("rreset").onclick=()=>{const old=A;A=Z();keep();$("toast").innerHTML='Ride reset <button id="undo" style="margin-left:12px;color:var(--fg)">Undo</button>';$("toast").hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$("toast").hidden=true,6000);$("undo").onclick=()=>{A=old;keep();toast("Ride restored")}};

/* ---------- results ---------- */
let rE=null,rF=false;
const nice=m=>{const p=Math.pow(10,Math.floor(Math.log10(Math.max(m,1))));return[1,2,4,5,10].map(x=>x*p).find(x=>x>=m)||10*p};
function showRes(e,fresh){rE=e;rF=!!fresh;show("res");$("xt").textContent=!fresh?e.n:e.n==="Ride"?"Ride saved":e.end?"Workout ended":"Workout complete!";
  $("xpb").hidden=!(e.pb&&e.pb.length);$("xs").textContent=(fresh?e.n+", ":"")+new Date(e.t).toLocaleString("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})+(e.dm?", demo":"")+(!fresh&&e.end?", ended early":"");
  const n=[];if(e.pb&&e.pb.length)n.push("New personal best: "+e.pb.join(", "));if(e.sc)n.push("Score: "+e.sc);if(e.ftp)n.push((e.avg?"Averaged "+e.avg+" W over 20 minutes. ":"")+"Estimated FTP "+e.ftp+" W"+(S.cal?"":" (power isn't calibrated yet)"));
  if(e.sp&&e.sp.length)n.push((e.su==="s"?"Time":"Calories")+" per round: "+spT(e));
  $("xn").hidden=!n.length;$("xn").innerHTML=n.map(x=>`<div>${esc(x)}</div>`).join("");
  $("xm").innerHTML=[["Total calories",Math.round(e.c)],["Avg watts",Math.round(e.w)],["Max watts",e.mw?Math.round(e.mw):"–"],["Avg RPM",Math.round(e.r)],["Max RPM",e.mr?Math.round(e.mr):"–"],["Moving time",fmt2(e.s)],["Distance, m",Math.round(e.d||0)],["Avg cal/hr",Math.round(e.ch)],["Avg heart rate",e.hr?Math.round(e.hr):"–"]].map(([a,b])=>`<div class="mc"><small>${a}</small><b>${b}</b></div>`).join("");
  graphs(e.g);$("xr").hidden=!e.cf;$("xb").innerHTML=fresh?"Back to monitor":"Back to history"}
function graphs(g){const el=$("xg");if(!g||!g.w||g.w.length<2){el.innerHTML="<small>No graph was recorded for this session.</small>";el.onpointermove=null;return}
  const D=[["Watts",g.w,"W",""],["RPM",g.r,"RPM","blue"],["Calories",g.c,"kcal",""]];
  el.innerHTML=D.map(([n,v,,c])=>{const m=nice(Math.max(...v)),p=path(v,m,600,96);return`<div class="${c}"><div class="hd"><span>${n}</span><b class="rd2"></b></div><div class="pl"><div class="y"><span>${m}</span><span>${m/2}</span><span>0</span></div><div class="g" role="img" aria-label="${n} through the session"><svg viewBox="0 0 600 96" preserveAspectRatio="none"><path class="ar" d="${p}L600 96L0 96Z"/><path class="ln" d="${p}"/></svg><i></i></div></div></div>`}).join("")+`<div class="xax"><span>0:00</span><span>${fmt(g.n/2)}</span><span>${fmt(g.n)}</span></div>`;
  const L=el.querySelectorAll(".g i"),R=el.querySelectorAll(".rd2"),G=el.querySelector(".g");
  el.onpointermove=el.onpointerdown=ev=>{const b=G.getBoundingClientRect(),f=clamp((ev.clientX-b.left)/b.width,0,1),i=Math.round(f*(g.w.length-1));D.forEach(([,v,u],k)=>{L[k].style.display="block";L[k].style.left=f*100+"%";R[k].textContent=Math.round(v[i])+" "+u+" at "+fmt(f*g.n)})};
  el.onpointerleave=()=>{L.forEach(x=>x.style.display="none");R.forEach(x=>x.textContent="")}}
$("xb").onclick=()=>show(rF?"ride":"hist");
$("xr").onclick=()=>{const c=rE.cf;if(c.ftp)goF();else if(c.mc){MC=JSON.parse(JSON.stringify(c.mc));msv();goM()}else{w=Object.assign({},DEF,c.w);curName=rE.n;sv();goW()}};

/* ---------- settings and calibration ---------- */
function fillK(){$("k_ratio").value=S.ratio;$("k_k").value=S.k;$("k_n").value=S.n;$("k_f").value=S.f;$("k_sp").value=S.sp;
  $("cal").textContent=S.cal?"Calibrated to your bike.":"Not calibrated yet, so watts and calories are estimates."}
$("ksave").onclick=()=>{S.ratio=+$("k_ratio").value||1;S.k=+$("k_k").value;S.n=+$("k_n").value;S.f=+$("k_f").value;S.sp=+$("k_sp").value||.616;S.cal=true;sv();fillK();toast("Calibration saved")};
$("s_hm").innerHTML=Object.keys(M).map(k=>`<option value="${k}">${M[k].n}</option>`).join("");$("s_hm").onchange=e=>setHero(e.target.value);
[["s_snd","snd"],["s_cd","cd"]].forEach(([i,k])=>{$(i).checked=S[k];$(i).onchange=e=>{S[k]=e.target.checked;sv();if(k==="snd")beep()}});
let ip=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();ip=e;$("inst").hidden=false});$("inst").onclick=async()=>{if(!ip)return;ip.prompt();await ip.userChoice;ip=null;$("inst").hidden=true};
let cm=null,cpts=[],cavg=0,cfv=null;const cmsg=t=>$("cmsg").textContent=t;
function calTick(dt){$("cf").textContent=Math.round(fan);if(!cm)return;cm.t+=dt;if(fan>0){cm.s+=fan;cm.n++}$("cb").style.width=clamp(cm.t/15*100,0,100)+"%";if(cm.t<15)return;
  const a=cm.n?cm.s/cm.n:0;cm=null;if(a<5){cmsg("No fan speed detected. Check the sensor and try again.");return}cavg=a;$("cin").hidden=false;cmsg("Fan speed averaged "+a.toFixed(1)+" RPM. Keep pedalling, read the console now and type its RPM and watts.")}
function rp(){$("cn").textContent=cpts.length;$("cp").innerHTML=cpts.map(q=>`<small>Fan ${q.f.toFixed(1)} RPM, console ${q.r} RPM, ${q.w} W</small>`).join("<br>")}
$("gcal").onclick=()=>{cpts=[];cm=null;cfv=null;rp();$("cres").hidden=true;$("cin").hidden=true;$("cb").style.width="0";cmsg(live?"Ready. Pedal steadily, then tap Measure.":"Connect the sensor in Settings first.");show("calib")};
$("cmeas").onclick=()=>{if(demo){cmsg("Turn demo mode off first.");return}if(!live){cmsg("Connect the sensor first.");return}$("cin").hidden=true;$("cres").hidden=true;cm={t:0,s:0,n:0};cmsg("Hold a steady pace…")};
$("cadd").onclick=()=>{const r=+$("cr").value,q=+$("cw").value;if(!(r>0&&q>0)){cmsg("Enter both the console RPM and watts.");return}cpts.push({f:cavg,r,w:q});$("cr").value=$("cw").value="";$("cin").hidden=true;$("cb").style.width="0";rp();cmsg(cpts.length<5?"Saved. Change speed and measure again.":"Saved. You can fit now, or add more.")};
$("cback").onclick=()=>{cm=null;show("set")};
$("cfit").onclick=()=>{const P=cpts;if(P.length<3){cmsg("Save at least 3 points first.");return}
  const av=a=>sum(a)/a.length,x=P.map(q=>Math.log(q.r)),y=P.map(q=>Math.log(q.w)),mx=av(x),my=av(y);let sxy=0,sxx=0;x.forEach((v,i)=>{sxy+=(v-mx)*(y[i]-my);sxx+=(v-mx)*(v-mx)});
  if(sxx<1e-6){cmsg("Use more different speeds.");return}
  const n=sxy/sxx,k=Math.exp(my-n*mx),rs=P.map(q=>q.f/q.r),ratio=av(rs),err=av(P.map(q=>Math.abs(k*Math.pow(q.r,n)-q.w)/q.w))*100,spread=(Math.max(...rs)-Math.min(...rs))/ratio*100;
  cfv={ratio,k,n};$("cres").hidden=false;
  $("cres").innerHTML=`<div>Fan turns per pedal turn: <b>${ratio.toFixed(2)}</b></div><div>Power: watts = ${k.toPrecision(3)} × RPM<sup>${n.toFixed(2)}</sup></div><div>Average error ${err.toFixed(1)}%, ratio varies ${spread.toFixed(0)}% between points</div>${err>15||spread>15?"<div>Those are high. Check for steady pacing and re-measure the odd point.</div>":""}<button class="pri" id="capply" style="margin-top:10px">Apply</button>`;
  $("capply").onclick=()=>{S.ratio=+cfv.ratio.toFixed(3);S.k=+cfv.k.toPrecision(4);S.n=+cfv.n.toFixed(3);S.cal=true;sv();fillK();show("ride");toast("Calibration applied")}};

/* ---------- big screen ---------- */
let bigOn=false,bigM=0;const BM=["cal","watts","rpm","hr","pace","speed"];
function openBig(){bigM=Math.max(0,BM.indexOf(S.hm));bigOn=true;$("big").hidden=false;bigTick()}
function bigTick(){if(!bigOn)return;const k=BM[bigM],T=run||MS?B:A;let cx="",f="";
  if(run){const p=run.ph[run.i],ts=run.paused?null:tstat(p);cx=p.l+" · "+ru(p,run.rem)+(run.paused?" · Paused":ts?" · "+ts.t:"");f=ts?ts.k:""}
  else if(MS){const m=MC.mv[MS.i];cx=mclk()+" · "+m.n+" · "+mamt(m)}
  $("big").dataset.f=f;$("bx").textContent=cx;$("bl").textContent=k==="hr"?"Heart rate, bpm":M[k].t+(k==="speed"?", km/h":"");$("bv").textContent=k==="hr"?hr||"–":now(k);$("bv").style.fontSize=k==="pace"?"min(27vw,50vh)":"";
  $("bs").textContent="Total "+T.c.toFixed(1)+" kcal · "+Math.round(T.d)+" m"}
const closeBig=()=>{bigOn=false;$("big").hidden=true};
$("bc").onclick=e=>{e.stopPropagation();closeBig()};$("big").onclick=()=>{bigM=(bigM+1)%BM.length;bigTick()};
addEventListener("keydown",e=>{if(e.key==="Escape"&&bigOn)closeBig()});

/* ---------- screens ---------- */
const V=["ride","build","mcsec","run","mc","res","hist","set","calib"],TAB={ride:"n1",build:"n2",mcsec:"n2",res:"n3",hist:"n3",set:"n4"};
function show(id){V.forEach(x=>$(x).hidden=x!==id);document.body.dataset.v=id;["n1","n2","n3","n4"].forEach(b=>$(b).setAttribute("aria-current",TAB[id]===b?"page":"false"));scrollTo(0,0);
  if(id==="build"){$("wn").value=curName;rb();rl()}if(id==="hist"){htab(1);rh()}if(id==="mcsec")mrender();if(id==="set")fillK();if(id==="ride")spark();if(id==="res"&&bigOn)closeBig();drawCards()}
$("n1").onclick=()=>show("ride");$("n2").onclick=()=>show("build");$("n3").onclick=()=>show("hist");$("n4").onclick=()=>show("set");
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
buildCards();fillK();$("s_hm").value=S.hm;drawSt();restore();show("ride");
