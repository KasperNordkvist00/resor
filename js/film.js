// Filmen och planeraren. Bygger på Kaspers resesida; all resdata kommer utifrån.
import {makeRouter,km,maxDays,hm} from './route.js';
import {apply} from './ops.js';
export function startFilm(opt){
let TRIP=opt.trip;const canEdit=()=>!!opt.canEdit;
const mem={get(){try{return JSON.parse(localStorage.getItem('resor-vagar')||'{}')}catch(e){return{}}},set(v){try{localStorage.setItem('resor-vagar',JSON.stringify(v))}catch(e){}}};
let roadT=null;const ROUTER=makeRouter({airports:opt.airports,fetchRoads:true,store:mem,onRoads(){clearTimeout(roadT);roadT=setTimeout(()=>replanQuiet(),250)}});
let OPTS={},ROUTE=null,dt=null,span=null,PLANNER=false,GHOST=[],CAND=null;const LABELS=()=>TRIP.labels||[];const isMid=s=>!s.home&&s.id!=='start';
function rebuild(){const r=ROUTER.build(TRIP);STOPS=r.STOPS;LEGS=r.LEGS;MEDIA=r.MEDIA;REG=r.REG;OPTS=r.OPTS;ROUTE=r.ROUTE;dt=r.dt;span=r.span}

const $=id=>document.getElementById(id);
const BUCKETS=[1280,1920,3840];
const bucket=w=>BUCKETS.find(b=>b>=w)||3840;
const fp=(n,w=1920)=>/^(photos\/|https?:)/.test(n)?n:'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(n.replace(/ /g,'_'))+'?width='+w;
const fpage=n=>'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(n.replace(/ /g,'_'));
const ICON={
 plane:'<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/>',
 bus:'<path d="M4 16c0 .9.4 1.7 1 2.2V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.8c.6-.5 1-1.3 1-2.2V6c0-3.5-3.6-4-8-4S4 2.5 4 6zm3.5 1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3M18 11H6V6h12z"/>',
 train:'<path d="M12 2c-4 0-8 .5-8 4v9.500C4 17.400 5.600 19 7.500 19L6 20.500v.5h2l2-2h4l2 2h2v-.5L16.500 19c1.900 0 3.500-1.600 3.500-3.500V6c0-3.500-3.600-4-8-4M7.500 17a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3m3.500-7H6V6h5zm2 0V6h5v4zm3.500 7a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3"/>',
 boat:'<path d="M20 21c-1.4 0-2.8-.5-4-1.3-2.4 1.7-5.6 1.7-8 0-1.2.8-2.6 1.3-4 1.3H2v2h2c1.4 0 2.7-.3 4-1 2.5 1.3 5.5 1.3 8 0 1.3.7 2.6 1 4 1h2v-2zM3.9 19H4c1.6 0 3-.9 4-2 1 1.1 2.4 2 4 2s3-.9 4-2c1 1.1 2.4 2 4 2h.1l1.9-6.7c.1-.3.1-.6-.1-.8l-1.9-.6V6c0-1.1-.9-2-2-2h-3V1H9v3H6c-1.1 0-2 .9-2 2v4.6l-1.9.6c-.2.2-.3.5-.1.8zM6 6h12v4l-6-2-6 2z"/>',
 sail:'<path d="M11 2v15H3zM13 4c4 3 6 8 5 13h-5zM2 19h20l-2 3H4z"/>',
 car:'<path d="M18.9 6c-.2-.6-.8-1-1.4-1h-11c-.7 0-1.2.4-1.4 1L3 12v8a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h12v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-8zM6.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3m11 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3M5 11l1.5-4.5h11L19 11z"/>'
};

const MODES={
 plane:{c:'#FF7A50',ic:'plane',name:'Flyg',line:'#FFD7A8',w:3,dash:[2,2]},
 train:{c:'#C9A2F2',ic:'train',name:'Tåg',line:'#C9A2F2',w:5,dash:null},
 small:{c:'#FF9A76',ic:'plane',name:'Småplan',line:'#FFD7A8',w:3,dash:[1,2]},
 bus:{c:'#3CCFC0',ic:'bus',name:'Buss',line:'#3CCFC0',w:5,dash:null},
 boat:{c:'#4AA8E0',ic:'boat',name:'Båt',line:'#8FD3FF',w:4,dash:[1,1.5]},
 ferry:{c:'#4AA8E0',ic:'boat',name:'Färja',line:'#8FD3FF',w:4,dash:[1,1.5]},
 sail:{c:'#F4EEE2',ic:'sail',name:'Segelbåt',line:'#FFFFFF',w:4,dash:[1,1.5]},
 car:{c:'#E8B04A',ic:'car',name:'Bil',line:'#E8B04A',w:5,dash:null},
 wd:{c:'#E8B04A',ic:'car',name:'4WD',line:'#E8B04A',w:5,dash:null}
};

const svgIc=(k,col='#0E2A38')=>`<svg viewBox="0 0 24 24" fill="${col}" aria-hidden="true">${ICON[k]}</svg>`;
const ICONP={};Object.keys(ICON).forEach(k=>{const m=ICON[k].match(/d="([^"]+)"/g)||[];ICONP[k]=m.map(x=>new Path2D(x.slice(3,-1)))});
let STOPS,LEGS,MEDIA,REG;

let SPEED=1;const T=ms=>ms*SPEED;
const SMALL=matchMedia('(max-width: 700px)').matches;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ss=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};

// geometry ([lat,lng])
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function arcPts(a,b,n=140){const mid=lerp(a,b,.5),dx=b[1]-a[1],dy=b[0]-a[0],k=.2;const c=[mid[0]+dx*k,mid[1]-dy*k];const out=[];for(let i=0;i<=n;i++){const t=i/n,u=1-t;out.push([u*u*a[0]+2*u*t*c[0]+t*t*b[0],u*u*a[1]+2*u*t*c[1]+t*t*b[1]])}return out}
function densify(pts){const out=[pts[0]];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.max(12,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*16));for(let j=1;j<=n;j++)out.push(lerp(a,b,j/n))}return out}
function segPts(s){if(!s._p){let p=[];if(s.arc){for(let i=1;i<s.p.length;i++){const a=arcPts(s.p[i-1],s.p[i]);p=p.concat(i>1?a.slice(1):a)}}else p=densify(s.p);s._p=p}return s._p}
function cumLen(pts){const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));return c}

// ---------- canvas + projection ----------
const cv=$('map'),ctx=cv.getContext('2d',{alpha:false});let W=0,H=0,DPR=1,dirty=true,VIGN=null;
function resize(){DPR=Math.min(window.devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);cv.style.width=W+'px';cv.style.height=H+'px';
 VIGN=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);VIGN.addColorStop(0,'rgba(4,16,24,0)');VIGN.addColorStop(1,'rgba(4,16,24,.55)');dirty=true}
const mx=lon=>(lon+180)/360;
const my=lat=>{const s=Math.sin(clamp(lat,-85,85)*Math.PI/180);return .5-Math.log((1+s)/(1-s))/(4*Math.PI)};
let cam={x:mx(18),y:my(59),z:4,fx:.5,fy:.5};
const scale=c=>256*Math.pow(2,c.z);
function toPx(lat,lon){const S=scale(cam);return[(mx(lon)-cam.x)*S+cam.fx*W,(my(lat)-cam.y)*S+cam.fy*H]}

// ---------- satellite tiles (Esri World Imagery) ----------
const TURL=(z,x,y)=>`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const TILES=new Map();const MAXT=SMALL?320:700;let use=0;const queue=[];let inflight=0;const MAXQ=12;
const tileZ=c=>clamp(Math.round(c.z+(DPR>1.3?.45:0)),2,13);
function want(z,x,y,prio){const n=1<<z;if(y<0||y>=n)return;x=((x%n)+n)%n;const k=z+'/'+x+'/'+y;let t=TILES.get(k);if(t){t.u=++use;return t}
 t={z,x,y,k,img:null,ok:false,u:++use,st:0};TILES.set(k,t);queue.push(t);t.p=prio||0;pump();return t}
function pump(){if(inflight>=MAXQ||!queue.length)return;queue.sort((a,b)=>b.p-a.p||b.u-a.u);while(inflight<MAXQ&&queue.length){const t=queue.shift();if(t.st)continue;t.st=1;inflight++;const im=new Image();
  const done=ok=>{inflight--;if(ok){t.img=im;t.ok=true;dirty=true;loaded++}else{t.st=3}pump();prog()};
  im.onload=()=>{(im.decode?im.decode():Promise.resolve()).then(()=>done(true),()=>done(true))};im.onerror=()=>done(false);im.src=TURL(t.z,t.x,t.y)}}
function evict(){if(TILES.size<=MAXT)return;const arr=[...TILES.values()].filter(t=>t.z>4&&t.st!==1).sort((a,b)=>a.u-b.u);for(let i=0;i<arr.length&&TILES.size>MAXT*.85;i++){TILES.delete(arr[i].k);const q=queue.indexOf(arr[i]);if(q>=0)queue.splice(q,1)}}
function tileRange(c,tz,pad=0){const S=scale(c),n=1<<tz;const x0=c.x-c.fx*W/S,x1=c.x+(1-c.fx)*W/S,y0=c.y-c.fy*H/S,y1=c.y+(1-c.fy)*H/S;return[Math.floor(x0*n)-pad,Math.floor(x1*n)+pad,Math.max(0,Math.floor(y0*n)-pad),Math.min(n-1,Math.floor(y1*n)+pad)]}
function prefetchCam(c,prio){const tz=tileZ(c);const r=tileRange(c,tz);for(let x=r[0];x<=r[1];x++)for(let y=r[2];y<=r[3];y++)want(tz,x,y,prio)}
function drawTiles(){const tz=tileZ(cam),n=1<<tz,S=scale(cam),ts=S/n,ox=cam.fx*W-cam.x*S,oy=cam.fy*H-cam.y*S;const r=tileRange(cam,tz);let missing=0;
 for(let x=r[0];x<=r[1];x++)for(let y=r[2];y<=r[3];y++){const t=want(tz,x,y,5);const dx=Math.floor(ox+x*ts),dy=Math.floor(oy+y*ts),dw=Math.ceil(ox+(x+1)*ts)-dx+1,dh=Math.ceil(oy+(y+1)*ts)-dy+1;
  if(t&&t.ok){ctx.drawImage(t.img,dx,dy,dw,dh);continue}missing++;
  let drawn=false;for(let d=1;d<=tz-1&&!drawn;d++){const a=TILES.get((tz-d)+'/'+(((x>>d)%(n>>d))+(n>>d))%(n>>d)+'/'+(y>>d));if(a&&a.ok){a.u=++use;const sz=256/(1<<d),sx=(x&((1<<d)-1))*sz,sy=(y&((1<<d)-1))*sz;ctx.drawImage(a.img,sx,sy,sz,sz,dx,dy,dw,dh);drawn=true}}}
 if(missing)dirty=true}

// ---------- overlay drawing ----------
function drawLabels(){ctx.textAlign='center';for(const [t,lat,lon,z0,z1] of LABELS()){if(cam.z<z0||cam.z>z1)continue;const a=Math.min(1,(cam.z-z0)/.8,(z1-cam.z)/.8);const[x,y]=toPx(lat,lon);const sea=/havet|sjön|bukten|oceanen/.test(t);
 ctx.font=(sea?'italic 600 15px ':'600 17px ')+"'Oswald',Tahoma,sans-serif";ctx.lineWidth=4;ctx.strokeStyle=`rgba(0,0,0,${.35*a})`;const s=sea?t:t.split('').join(' ');ctx.strokeText(s,x,y);ctx.fillStyle=sea?`rgba(170,225,255,${.85*a})`:`rgba(255,248,232,${.85*a})`;ctx.fillText(s,x,y)}}
function drawLine(pts,M){if(pts.length<2)return;ctx.beginPath();let p=toPx(pts[0][0],pts[0][1]);ctx.moveTo(p[0],p[1]);for(let i=1;i<pts.length;i++){p=toPx(pts[i][0],pts[i][1]);ctx.lineTo(p[0],p[1])}
 ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='rgba(3,12,18,.6)';ctx.lineWidth=M.w+5;ctx.setLineDash([]);ctx.stroke();ctx.strokeStyle=M.line;ctx.lineWidth=M.w+1;ctx.setLineDash(M.dash?M.dash.map(d=>d*(M.w+1)*2.2):[]);ctx.stroke();ctx.setLineDash([])}
function drawPins(){const R=[];for(let i=0;i<STOPS.length;i++){const s=STOPS[i];if(s.home||i>pinUpto)continue;const[x,y]=toPx(s.ll[0],s.ll[1]);if(x<-80||y<-50||x>W+50||y>H+50)continue;const now=i===pinUpto&&!PLANNER;
 if(now){const t=(performance.now()%1600)/1600;ctx.beginPath();ctx.arc(x,y,9+t*18,0,7);ctx.fillStyle=`rgba(60,207,192,${.5*(1-t)})`;ctx.fill();dirty=true}
 ctx.beginPath();ctx.arc(x,y,now?9:6,0,7);ctx.fillStyle=now?'#3CCFC0':'#FF7A50';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#F4EEE2';ctx.stroke();
 if(now||cam.z>5.5||PLANNER){ctx.font="700 13px 'DM Sans',Arial";const w=ctx.measureText(s.name).width;let bx=x+14,by=y-12;const hit=(X,Y)=>R.some(r=>X<r[0]+r[2]&&X+w+16>r[0]&&Y<r[1]+24&&Y+24>r[1]);if(hit(bx,by)){bx=x-14-w-16;if(hit(bx,by)){by=y+6;bx=x+14;if(hit(bx,by))continue}}R.push([bx,by,w+16]);ctx.fillStyle='rgba(11,42,58,.9)';ctx.beginPath();ctx.roundRect?ctx.roundRect(bx,by,w+16,24,8):ctx.rect(bx,by,w+16,24);ctx.fill();ctx.fillStyle='#F4EEE2';ctx.textAlign='left';ctx.fillText(s.name,bx+8,by+16.5)}}}
function drawPick(){const q=CAND&&CAND.ll;if(!(PLANNER&&q))return;const[x,y]=toPx(q[0],q[1]);ctx.beginPath();ctx.arc(x,y,10,0,7);ctx.fillStyle='#FFD7A8';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#0E2A38';ctx.stroke()}
function drawVeh(){if(!VEH)return;const M=MODES[VEH.m];const[x,y]=toPx(VEH.pos[0],VEH.pos[1]);ctx.beginPath();ctx.arc(x,y+3,23,0,7);ctx.fillStyle='rgba(0,0,0,.35)';ctx.fill();ctx.beginPath();ctx.arc(x,y,23,0,7);ctx.fillStyle=M.c;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#F4EEE2';ctx.stroke();
 ctx.save();ctx.translate(x,y);if(M.ic==='plane')ctx.rotate(VEH.ang||0);ctx.translate(-13,-13);ctx.scale(26/24,26/24);ctx.fillStyle='#0E2A38';ICONP[M.ic].forEach(p=>ctx.fill(p));ctx.restore()}
let TRAILS=[],LIVE=null,VEH=null,pinUpto=0;
function draw(){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#0A2230';ctx.fillRect(0,0,W,H);drawTiles();ctx.fillStyle=VIGN;ctx.fillRect(0,0,W,H);
 drawLabels();if(GHOST.length)for(const g of GHOST)drawLine(g,{w:1.2,line:'rgba(255,255,255,.5)',dash:[1.2,2.4]});const sel=PLANNER&&SEL?LEGS.find(l=>l&&l.key===SEL):null;if(sel)for(const s of sel)drawLine(segPts(s),{w:13,line:'rgba(255,255,255,.55)',dash:null});for(const s of TRAILS)drawLine(segPts(s),MODES[s.m]);if(LIVE)drawLine(LIVE.pts,MODES[LIVE.m]);drawPins();drawPick();drawVeh()}
let lastEvict=0;function loop(now){if(dirty){dirty=false;draw()}if(now-lastEvict>2000){lastEvict=now;evict()}requestAnimationFrame(loop)}

// ---------- camera ----------
function focusFor(card){if(PLANNER)return SMALL?{l:0,r:0,t:60,b:Math.round(innerHeight*.62)+10}:{l:440,r:0,t:70,b:40};if(SMALL){const lt=card?60:($('leg').offsetHeight||150)+70;const cb=card?($('card').offsetHeight||260)+90:100;return{l:0,r:0,t:lt,b:cb}}return{l:450,r:0,t:70,b:100}}
function camFor(pts,maxZ,card){const f=focusFor(card);let x0=1,x1=0,y0=1,y1=0;pts.forEach(([lat,lon])=>{const x=mx(lon),y=my(lat);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)});
 const aw=Math.max(120,W-f.l-f.r-100),ah=Math.max(120,H-f.t-f.b-80);const z=Math.min(maxZ||10,Math.log2(Math.min(aw/((x1-x0)*256||1e-9),ah/((y1-y0)*256||1e-9))));
 return{x:(x0+x1)/2,y:(y0+y1)/2,z,fx:(f.l+(W-f.l-f.r)/2)/W,fy:(f.t+(H-f.t-f.b)/2)/H}}
function regionPts(i){const s=STOPS[i],r=REG[i]||.3;if(s.home){const a=STOPS.filter(isMid).map(s=>s.ll);return a.length?a:STOPS.map(s=>s.ll)}return[[s.ll[0]-r,s.ll[1]-r*1.2],[s.ll[0]+r,s.ll[1]+r*1.2]]}
const stopView=i=>camFor(regionPts(i),STOPS[i].home?6:11,true);
// one continuous camera path per segment: starts at A, zooms out as far as the distance needs while following the vehicle, lands at E
function makePlan(s,A,E){const pts=segPts(s),cl=cumLen(pts),total=cl[cl.length-1]||1;const F=camFor(pts,11,false);const air=s.m==='plane';const zf=Math.min(A.z,E.z,F.z+(air?-.25:1.3)),fw=air?.55:.15;// flights zoom out for the big picture, ground legs stay close
 const raw=s.m==='plane'?clamp(7000+total*55,7000,11000):s.m==='small'?6000:(s.m==='boat'||s.m==='ferry'||s.m==='sail')?clamp(5500+total*2500,5500,8000):clamp(6000+total*500,6000,10000);
 const prog=k=>k<.1?(k/.1)*(k/.1)*.05:k>.9?1-((1-k)/.1)*((1-k)/.1)*.05:.05+(k-.1)/.8*.9;
 const posAt=k=>{const target=prog(k)*total;let lo=0,hi=cl.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(cl[m]<target)lo=m;else hi=m}const a=pts[lo],b=pts[hi],sl=(cl[hi]-cl[lo])||1;return{pos:lerp(a,b,clamp((target-cl[lo])/sl,0,1)),idx:lo,a,b}};
 const camAt=k=>{const o=Math.pow(Math.sin(Math.PI*clamp(k,0,1)),.75),s1=ss(k);const zb=A.z+(E.z-A.z)*s1;const z=zb+(zf-zb)*o;
  const v=posAt(k).pos;const vx=mx(v[1]),vy=my(v[0]);let x=vx+(F.x-vx)*o*fw,y=vy+(F.y-vy)*o*fw;
  const a0=1-ss(k/.18),a1=ss((k-.82)/.18);x+=(A.x-x)*a0;y+=(A.y-y)*a0;x+=(E.x-x)*a1;y+=(E.y-y)*a1;
  const c={x,y,z,fx:A.fx+(E.fx-A.fx)*s1,fy:A.fy+(E.fy-A.fy)*s1};
  // keep the vehicle in view
  const S=scale(c),f=focusFor(false),px=(vx-c.x)*S+c.fx*W,py=(vy-c.y)*S+c.fy*H,m=70;
  if(px<f.l+m)c.x-=(f.l+m-px)/S;else if(px>W-m)c.x+=(px-(W-m))/S;if(py<f.t+m)c.y-=(f.t+m-py)/S;else if(py>H-f.b-m)c.y+=(py-(H-f.b-m))/S;return c};
 return{pts,raw,posAt,camAt}}
function prefetchLeg(i){if(!LEGS[i])return;let A=stopView(i-1);const legs=LEGS[i];legs.forEach((s,j)=>{const E=j===legs.length-1?stopView(i):(()=>{const p=s.p[s.p.length-1];const c=camFor([[p[0]-.3,p[1]-.35],[p[0]+.3,p[1]+.35]],11,false);return c})();const pl=makePlan(s,A,E);for(let k=0;k<=1.0001;k+=1/24)prefetchCam(pl.camAt(k),3-k);prefetchCam(E,3);A=E})}
let camAnim=null;
function animateCam(target,dur){return new Promise(res=>{const a={...cam};const t0=performance.now();const tok=Symbol();camAnim=tok;const d=T(dur||1600);
 const st=now=>{if(camAnim!==tok)return res();const k=Math.min(1,(now-t0)/d),e=ss(k),o=Math.sin(Math.PI*k)*Math.min(1.2,Math.hypot(target.x-a.x,target.y-a.y)*scale(a)/W*.6);
  cam.x=a.x+(target.x-a.x)*e;cam.y=a.y+(target.y-a.y)*e;cam.z=a.z+(target.z-a.z)*e-o;cam.fx=a.fx+(target.fx-a.fx)*e;cam.fy=a.fy+(target.fy-a.fy)*e;dirty=true;if(k<1)requestAnimationFrame(st);else res()};requestAnimationFrame(st)})}

// ---------- panels ----------
function showLeg(i,j){const s=LEGS[i][j],M=MODES[s.m];$('lIc').style.background=M.c;$('lIc').innerHTML=svgIc(M.ic);$('lKind').textContent=M.name+(LEGS[i].length>1?` · del ${j+1} av ${LEGS[i].length}`:'');$('lTitle').textContent=s.t;
 $('lFacts').innerHTML='';[['Bokat',s.booked?'✓ '+s.booked:''],['Restid',s.d],['Pris',s.pr]].forEach(([k,v])=>{if(!v)return;const d=document.createElement('div');d.className='fact';const b=document.createElement('b');b.textContent=k;d.appendChild(b);d.appendChild(document.createTextNode(v));$('lFacts').appendChild(d)});
 if(s.how){$('lHow').style.display='';$('lHow').textContent=s.how}else $('lHow').style.display='none';
 $('lSteps').innerHTML=LEGS[i].length>1?LEGS[i].map((_,k)=>`<i class="${k<j?'done':k===j?'on':''}"></i>`).join(''):'';$('leg').classList.add('show')}
function hideLeg(){$('leg').classList.remove('show')}
function showCard(i){const s=STOPS[i];$('cPlan').hidden=!s.home;$('cImg').parentNode.style.display='none';$('cEye').textContent=s.eye;$('cHand').textContent=s.hand;$('cTitle').textContent=s.name;$('cLead').textContent=s.lead;
 $('cMust').innerHTML='';s.must.forEach(m=>{const li=document.createElement('li');li.textContent=m;$('cMust').appendChild(li)});
 const leg=LEGS[i];if(leg){$('cRoute').style.display='';$('cRoute').textContent='Hit: '+leg.map(x=>MODES[x.m].name+(x.d?' '+x.d.replace(/^ca /,''):'')).join(' → ')}else $('cRoute').style.display='none';$('card').classList.add('show')}
function hideCard(){$('card').classList.remove('show')}

// ---------- full-screen photo scene ----------
const PW=()=>bucket(Math.min(3840,innerWidth*Math.min(devicePixelRatio||1,2)*1.1));
let cycleT=null,imgs=[],sceneK=0;const PRE=new Set();
function preload(i){(MEDIA[i]&&MEDIA[i].g||[]).forEach(x=>{const u=fp(x[0],PW());if(PRE.has(u))return;PRE.add(u);const im=new Image();im.src=u})}
function showPhoto(i,k){const g=MEDIA[i].g;k=((k%g.length)+g.length)%g.length;imgs.forEach((im,j)=>{im.classList.toggle('on',j===k);if(j===k){im.style.animation='none';void im.offsetWidth;im.style.animation=''}});
 const x=g[k];$('sCap').textContent=x[2];$('sCred').innerHTML='';const a=document.createElement('a');if(/^https?:/.test(x[0])){a.textContent='Egen bild'}else{a.href=/^https?:/.test(x[0])?x[0]:fpage(x[0]);a.target='_blank';a.rel='noopener';a.textContent=(x[1]?'Foto: '+x[1]+' · ':'')+'Wikimedia Commons'}$('sCred').appendChild(a);
 [...$('thumbs').children].forEach(b=>b.classList.toggle('on',b.dataset.k==String(k)));sceneK=k}
function showScene(i){const g=(MEDIA[i]&&MEDIA[i].g)||[];if(!g.length)return;clearInterval(cycleT);imgs.forEach(im=>im.remove());imgs=[];$('thumbs').innerHTML='';
 g.forEach((x,k)=>{const im=document.createElement('img');im.className='ph';im.alt=x[2];im.decoding='async';im.src=fp(x[0],PW());im.onerror=()=>{im.remove();const b=$('thumbs').querySelector(`[data-k="${k}"]`);if(b)b.remove()};$('stage').insertBefore(im,$('sCap'));imgs.push(im);
  const b=document.createElement('button');b.type='button';b.dataset.k=String(k);b.setAttribute('aria-label',x[2]);b.innerHTML='<img alt=""><span></span>';b.querySelector('img').onerror=e=>e.target.style.visibility='hidden';b.querySelector('img').src=fp(x[0],330);b.querySelector('span').textContent=x[2];b.onclick=()=>{extraHold=true;showPhoto(i,k);restartCycle(i)};$('thumbs').appendChild(b)});
 showPhoto(i,0);restartCycle(i);$('scene').classList.add('show');document.body.classList.add('at')}
function restartCycle(i){clearInterval(cycleT);cycleT=setInterval(()=>{if(!PAUSED)showPhoto(i,sceneK+1)},T(6500))}
function hideScene(){$('scene').classList.remove('show');document.body.classList.remove('at');clearInterval(cycleT)}

// dots + legend
function buildDots(){$('dots').innerHTML='';STOPS.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',(i+1)+'. '+s.name);b.title=s.name;b.onclick=()=>{if(PLANNER)closePlanner();jump(i)};$('dots').appendChild(b)})}
rebuild();buildDots();
function updDots(k){[...$('dots').children].forEach((b,i)=>{b.classList.toggle('on',i===k);b.classList.toggle('done',i<k)});const on=$('dots').children[k];if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest',inline:'center'})}
['plane','bus','boat','train','car'].forEach(k=>{const d=document.createElement('span');d.innerHTML=`<i style="background:${MODES[k].c}"></i>`;d.appendChild(document.createTextNode(MODES[k].name));$('legend').appendChild(d)});

// ---------- playback ----------
let cur=0,playing=false,token=0,holdT=null,extraHold=false;
// a clock that stands still while the film is paused
let PAUSED=true,pauseT0=performance.now(),pausedAcc=0;
const clock=()=>(PAUSED?pauseT0:performance.now())-pausedAcc;
function setPaused(p){document.body.classList.toggle('paused',p);if(p===PAUSED)return;if(p)pauseT0=performance.now();else pausedAcc+=performance.now()-pauseT0;PAUSED=p}
const wait=ms=>new Promise(r=>{const end=clock()+ms;const tick=()=>{if(clock()>=end)r();else holdT=setTimeout(tick,120)};tick()});
const pwait=wait;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function trailsUpTo(k){TRAILS=[];for(let i=1;i<=k;i++)(LEGS[i]||[]).forEach(s=>TRAILS.push(s));dirty=true}
function runSeg(s,A,E,tk){return new Promise(res=>{const pl=makePlan(s,A,E),dur=T(pl.raw),t0=clock();camAnim=null;VEH={m:s.m,pos:pl.pts[0],ang:0};LIVE={m:s.m,pts:[pl.pts[0]]};
 const step=()=>{if(tk!==token){LIVE=null;VEH=null;dirty=true;return res()}const k=Math.min(1,(clock()-t0)/dur);const P=pl.posAt(k);
  Object.assign(cam,pl.camAt(k));VEH.pos=P.pos;const pa=toPx(P.a[0],P.a[1]),pb=toPx(P.b[0],P.b[1]);if(pb[0]!==pa[0]||pb[1]!==pa[1])VEH.ang=Math.atan2(pb[1]-pa[1],pb[0]-pa[0])+Math.PI/2;
  LIVE.pts=pl.pts.slice(0,P.idx+1);LIVE.pts.push(P.pos);dirty=true;if(k<1)requestAnimationFrame(step);else{LIVE=null;TRAILS.push(s);res()}};requestAnimationFrame(step)})}
async function playLeg(i){const tk=++token;cur=i;clearTimeout(holdT);hideCard();hideScene();updDots(i);pinUpto=i-1;trailsUpTo(i-1);preload(i);prefetchLeg(i);
 const legs=LEGS[i];await pwait(T(700));if(tk!==token)return;
 for(let j=0;j<legs.length;j++){if(tk!==token)return;showLeg(i,j);const s=legs[j];const A={...cam};
  const E=j===legs.length-1?stopView(i):(()=>{const p=s.p[s.p.length-1];return camFor([[p[0]-.3,p[1]-.35],[p[0]+.3,p[1]+.35]],11,false)})();
  await runSeg(s,A,E,tk);if(tk!==token)return;if(j<legs.length-1)await pwait(T(s.how?2200:900))}
 if(tk!==token)return;VEH=null;dirty=true;await arrive(i,tk,true)}
async function arrive(i,tk,flown){showCard(i);if(!flown)await animateCam(stopView(i),2200);else{await sleep(T(legHasHow(i)?2200:900));hideLeg()}if(tk!==token)return;hideLeg();pinUpto=i;dirty=true;
 prefetchLeg(i+1);preload(i+1);
 if(STOPS[i].home){showWhole(true);setPlaying(false);return}
 await sleep(T(1400));if(tk!==token)return;showScene(i);if(STOPS[i].end){setPlaying(false);return}
 extraHold=false;await wait(T(((MEDIA[i]&&MEDIA[i].g)||[]).length?26000:4000));while(tk===token&&extraHold){extraHold=false;await wait(T(12000))}if(tk===token)playLeg(cur+1)}
const legHasHow=i=>{const l=LEGS[i];return l&&l[l.length-1].how};
function jump(i){const tk=++token;cur=i;clearTimeout(holdT);VEH=null;LIVE=null;hideLeg();hideCard();hideScene();updDots(i);trailsUpTo(i);pinUpto=i-1;preload(i);prefetchCam(stopView(i),9);arrive(i,tk,false)}
function setPlaying(p){playing=p;setPaused(!p);$('play').setAttribute('aria-label',p?'Pausa':'Spela');$('playIc').innerHTML=p?'<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>':'<path d="M7 5v14l12-7z"/>'}
$('play').onclick=()=>{if(PLANNER){closePlanner();setPlaying(true);jump(0);return}if(playing)setPlaying(false);else{setPlaying(true);if(STOPS[cur].home||STOPS[cur].end)jump(0)}};
$('next').onclick=()=>{if(cur>=STOPS.length-1)return;if(playing)playLeg(cur+1);else jump(cur+1)};
$('prev').onclick=()=>{if(cur>0)jump(cur-1)};
const SPEEDS=[[1,'lugnt'],[1.5,'långsamt'],[.65,'snabbt']];let si=0;
$('speed').onclick=()=>{si=(si+1)%SPEEDS.length;SPEED=SPEEDS[si][0];$('speed').textContent='Tempo: '+SPEEDS[si][1]};
addEventListener('keydown',e=>{if(!$('intro').classList.contains('hide')||PLANNER||/INPUT|TEXTAREA|SELECT/.test(document.activeElement&&document.activeElement.tagName)||document.querySelector('.sheet.show'))return;if(e.key==='ArrowRight'){e.preventDefault();$('next').click()}else if(e.key==='ArrowLeft'){e.preventDefault();$('prev').click()}else if(e.key===' '){e.preventDefault();$('play').click()}});
addEventListener('resize',resize);

// ---------- preload: base pyramid over the whole route + the first legs ----------
let loaded=0,need=0;
function prog(){const p=need?Math.min(1,loaded/need):1;const b=$('loadbar');if(b)b.style.width=Math.round(p*100)+'%';const l=$('loadtxt');if(l)l.textContent=p<1?'Laddar satellitkartan … '+Math.round(p*100)+' %':'Kartan är laddad ✓'}
resize();
cam=stopView(0);
(()=>{const la=STOPS.map(s=>s.ll[0]),lo=STOPS.map(s=>s.ll[1]);const bb=[[Math.min(80,Math.max(...la)+5),Math.max(-179,Math.min(...lo)-10)],[Math.max(-80,Math.min(...la)-5),Math.min(179,Math.max(...lo)+10)]];for(let z=2;z<=((bb[1][1]-bb[0][1])>200?4:5);z++){const n=1<<z;const x0=Math.floor(mx(bb[0][1])*n),x1=Math.floor(mx(bb[1][1])*n),y0=Math.floor(my(bb[0][0])*n),y1=Math.floor(my(bb[1][0])*n);for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){want(z,x,y,10-z);need++}}
 prefetchCam(cam,9);prefetchLeg(1);need=TILES.size;prog()})();
requestAnimationFrame(loop);
// ---------- planeraren ----------
const kr=n=>Math.round(n/100)*100;const fk=n=>kr(n).toLocaleString('sv-SE').replace(/\s/g,' ')+' kr';
const fh=h=>{h=Math.round(h*2)/2;return String(h).replace('.',',')+' h'};
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const legSum=ls=>({h:ls.reduce((a,l)=>a+(l.h||0),0),c:ls.reduce((a,l)=>a+ROUTE.people*(l.kr||0),0)});
const forN=()=>ROUTE.people===1?'för en':'för '+(['','en','två','tre','fyra','fem','sex'][ROUTE.people]||ROUTE.people);
function allTrails(){TRAILS=[];LEGS.forEach(l=>l&&l.forEach(s=>TRAILS.push(s)));pinUpto=STOPS.length-1;dirty=true}
function showWhole(anim){VEH=null;LIVE=null;allTrails();
 let pts=STOPS.filter(isMid).map(s=>s.ll);if(!pts.length)pts=STOPS.map(s=>s.ll);
 const c=camFor(pts.concat([[pts[0][0]+.8,pts[0][1]],[pts[pts.length-1][0]-.8,pts[pts.length-1][1]]]),7.5,false);prefetchCam(c,9);if(anim)animateCam(c,1100);else{Object.assign(cam,c);dirty=true}}
function openPlanner(){USERCAM=false;token++;camAnim=null;setPlaying(false);clearTimeout(holdT);hideLeg();hideCard();hideScene();$('intro').classList.add('hide');PLANNER=true;document.body.classList.add('planning');$('planner').classList.add('show');renderPlanner();showWhole(true)}
function closePlanner(){SEL=null;$('segPop').classList.remove('show');PLANNER=false;document.body.classList.remove('planning');$('planner').classList.remove('show');dirty=true}
const OPEN=new Set();let PICK=false,PICKLL=null,FLASH='',RES=[],QT=null,LASTQ='';
const stopOf=id=>TRIP.stops.find(s=>s.id===id);
function nearestAfter(ll){let best='start',bd=1e9;for(let i=0;i<STOPS.length-1;i++){const a=STOPS[i],b=STOPS[i+1];if(a.id==='start')continue;const d=b.home?km(a.ll,ll):km(a.ll,ll)+km(ll,b.ll)-km(a.ll,b.ll);if(d<bd){bd=d;best=a.id}}return best}
// ---------- en sträcka: tryck på den i listan eller på kartan ----------
let SEL=null;const legIdx=key=>LEGS.findIndex(l=>l&&l.key===key);
const segName=i=>STOPS[i-1].name+' → '+(STOPS[i].home?TRIP.to.name:STOPS[i].name);
// delar utan egen restid (t.ex. en flerdagarssegling) skrivs ut i stället för att räknas som noll
function segTime(ls){const h=legSum(ls).h,x=ls.filter(l=>!l.h&&l.t).map(l=>MODES[l.m].name.toLowerCase());return [h?'ca '+hm(h):'',x.length?(h?'plus ':'')+x.join(' och '):''].filter(Boolean).join(' ')}
const segModes=ls=>[...new Set(ls.map(l=>MODES[l.m].name))].join(', ');
function segRow(key){const i=legIdx(key);if(i<1)return '';const ls=LEGS[i],o=OPTS[key],open=SEL===key;
 return `<li class="pseg ${open?'sel':''}" id="seg-${key.replace('>','-')}"><button type="button" class="sgh" data-leg="${key}" aria-expanded="${open}"><span><small>${esc(segName(i))}</small><b>${esc(segTime(ls))}</b></span><em>${esc(segModes(ls))}</em></button>`+
 (open?`<ol class="sgl">${ls.map(l=>`<li><i style="background:${MODES[l.m].c}">${svgIc(MODES[l.m].ic)}</i><div><b>${esc(l.t||MODES[l.m].name)}</b><span>${esc([l.d,l.pr].filter(Boolean).join(' · '))}</span>${l.how?`<small>${esc(l.how)}</small>`:''}</div></li>`).join('')}</ol><p class="sgn">Ungefärlig restid. Väntan vid byten och incheckning kan tillkomma.</p>`:'')+
 (o?`<div class="seg2">`+o.opts.map((x,i)=>{const s=legSum(x.legs);return `<button type="button" data-seg="${key}" data-v="${x.k||i}" class="${o.cur===i?'on':''}">${esc(x.ic)} ${esc(x.lb)} ${fh(s.h)}<small>${s.c?fk(s.c)+' '+forN():'–'}</small></button>`}).join('')+`</div>`:'')+`</li>`}
function selectSeg(key,at){SEL=key;renderPlanner();dirty=true;const P=$('segPop');P.classList.remove('show');if(!key||!at)return;const i=legIdx(key),ls=LEGS[i];P.innerHTML=`<small>${esc(segName(i))}</small><b>${esc(segTime(ls))}</b><span>${esc(segModes(ls))}</span>`;P.classList.add('show');
 const w=P.offsetWidth,h=P.offsetHeight;P.style.left=clamp(at[0]-w/2,8,innerWidth-w-8)+'px';P.style.top=(at[1]-h-16>64?at[1]-h-16:at[1]+18)+'px';const el=document.getElementById('seg-'+key.replace('>','-')),pl=$('planner');if(el)pl.scrollTo({top:pl.scrollTop+el.getBoundingClientRect().top-pl.getBoundingClientRect().top-pl.clientHeight*.25,behavior:'smooth'})}
// närmaste sträcka inom ett fingertopps avstånd
function segAt(x,y){let best=null,bd=18;LEGS.forEach(ls=>ls&&ls.forEach(l=>{const pts=segPts(l);let a=null;for(const q of pts){const b=toPx(q[0],q[1]);if(a){const dx=b[0]-a[0],dy=b[1]-a[1],k=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(x-a[0]-k*dx,y-a[1]-k*dy);if(d<bd){bd=d;best=ls.key}}a=b}}));return best}
function actsHtml(s){const A=s.acts||[],on=A.filter(x=>x.on!==false).length;return `<details class="pa" data-oid="${s.id}" ${OPEN.has(s.id)?'open':''}><summary>Aktiviteter · ${on} av ${A.length} valda</summary>`+
 A.map((x,i)=>`<div class="pa1"><label class="pal"><input type="checkbox" data-act="${s.id}" data-i="${i}" ${x.on!==false?'checked':''}>${x.p?`<img class="at" src="${esc(fp(x.p[0],330))}" alt="" loading="lazy" onerror="this.remove()">`:''}<span>${esc(x.t)}</span></label><em>${x.kr?fk(x.kr):'gratis'}</em><button type="button" class="pdel" data-delact="${s.id}" data-j="${i}" aria-label="Ta bort ${esc(x.t)}">×</button></div>`).join('')+
 `${opt.onIdeas?`<button type="button" class="idea" data-idea="${s.id}">Få idéer i ${esc(s.name)}</button>`:''}<form class="padd" data-addact="${s.id}"><input name="t" maxlength="80" placeholder="Lägg till en aktivitet" aria-label="Ny aktivitet" required><input name="kr" type="number" min="0" step="50" placeholder="kr totalt" aria-label="Kostnad i kronor"><button type="submit">Lägg till</button></form></details>`}
const resHtml=()=>RES.map((r,i)=>`<li><button type="button" data-res="${i}"><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></button></li>`).join('');
function candHtml(){if(!CAND)return '';const left=ROUTE.max==null?99:ROUTE.max-ROUTE.days,n=Math.min(2,Math.max(1,left));return `<div class="pcand"><p class="pk">Valt ställe</p><input id="cName" maxlength="60" value="${esc(CAND.name)}" aria-label="Namn på stället">
 <label class="pafter">Efter <select id="pAfter">${STOPS.filter(s=>!s.home).map(s=>`<option value="${s.id}" ${CAND.after===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>
 ${left<1?`<p class="pwarn">Det finns inga dagar kvar före hemresan. Ta bort en natt någonstans först.</p>`:''}
 <div class="pbtns"><button type="button" class="start" id="cAdd" ${left<1?'disabled':''}>Lägg till (${n} ${n===1?'natt':'nätter'})</button><button type="button" class="pill" id="cCancel">Avbryt</button></div></div>`}
function renderPlanner(){const T=ROUTE,over=T.max==null?0:T.days-T.max;const[hx,hm2]=dt(T.days),[dx,dm]=dt(0);const E=T.max!=null?dt(T.max).join(' '):'';
 let h=`<header class="ph"><div><p class="eyebrow">${canEdit()?'Planera':'Prova dig fram'}</p><h2>${esc(TRIP.title)}</h2></div><button type="button" class="px" id="pClose" aria-label="Stäng">×</button></header>
 <p class="phelp">${canEdit()?'Ändringar sparas direkt.':'Det här är någon annans resa. Du kan prova ändringar, men de sparas inte.'}</p>
 <div class="psum"><div class="pbig"><b>${fk(T.total)}</b><span>${forN()}${T.people>1?' · '+fk(T.total/T.people)+' per person':''}</span></div>
  <div class="pdays ${over>0?'bad':'ok'}"><b>${T.max==null?(T.days+1)+(T.days?' dagar':' dag'):(T.days+1)+' av '+(T.max+1)+' dagar'}</b><span>${dx} ${dm} → ${hx} ${hm2}${T.max==null?'':' · '+(over>0?over+(over===1?' dag':' dagar')+' för mycket, hemresan är '+E:over===0?'går jämnt ut till '+E:(-over)+(over===-1?' dag':' dagar')+' kvar till '+E)}</span>${T.max?`<div class="pbar"><i style="width:${Math.min(100,T.days/T.max*100)}%"></i></div>`:''}</div>
  <p class="pbr">Transport ${fk(T.transport)} · Boende och aktiviteter ${fk(T.stay)} · Mat ${fk(T.food)}${T.other?' · Buffert '+fk(T.other):''}</p>
  <div class="pbtns"><button type="button" class="start" id="pPlay">Spela rutten ▶</button></div>
  <p class="pmsg ${FLASH?'warn':''}" id="pMsg" aria-live="polite">${esc(FLASH)}</p></div><ol class="plist"><li class="pfix">Avresa ${esc(TRIP.from.name)} · ${dx} ${dm}</li>`;FLASH='';
 const pos={};STOPS.forEach((s,n)=>pos[s.id]=n);
 TRIP.stops.forEach((b,i)=>{const on=b.on!==false,s=on?STOPS[pos[b.id]]:null;if(on)h+=segRow(LEGS[pos[b.id]].key);
  h+=`<li class="pst ${on?'':'off'}"><div class="pl"><input type="checkbox" id="on-${b.id}" data-id="${b.id}" ${on?'checked':''} aria-label="Ta med ${esc(b.name)}"><label for="on-${b.id}"><span><b>${esc(b.name)}</b><small>${on?span(s.from,s.to):'inte med'}</small></span></label></div>
   <div class="pn"><button type="button" data-n="${b.id}" data-d="-1" ${!on||b.nights<=1?'disabled':''} aria-label="En natt mindre i ${esc(b.name)}">−</button><span>${b.nights} n</span><button type="button" data-n="${b.id}" data-d="1" ${!on||(T.max!=null&&T.days>=T.max)?'disabled':''} aria-label="En natt mer i ${esc(b.name)}">+</button></div>
   <div class="pmv"><button type="button" data-mv="${b.id}" data-d="-1" ${i?'':'disabled'} aria-label="Flytta ${esc(b.name)} tidigare">↑</button><button type="button" data-mv="${b.id}" data-d="1" ${i<TRIP.stops.length-1?'':'disabled'} aria-label="Flytta ${esc(b.name)} senare">↓</button><button type="button" data-delstop="${b.id}" aria-label="Ta bort ${esc(b.name)}">×</button></div>
   ${on?`<span class="pc">${fk(s.cost)}</span>${actsHtml(b)}`:''}</li>`});
 if(STOPS.length>2)h+=segRow(LEGS[LEGS.length-1].key);
 h+=`<li class="pfix">Hem till ${esc(TRIP.to.name)} · ${hx} ${hm2}</li></ol>
 <div class="pnew"><h3>Lägg till ställe</h3><input id="pSearch" type="search" autocomplete="off" placeholder="Sök en stad, ö eller strand" value="${esc(LASTQ)}" aria-label="Sök ställe"><ul class="pres" id="pRes">${resHtml()}</ul>
  <div class="pchips">${(TRIP.presets||[]).map((p,i)=>`<button type="button" class="chip" data-preset="${i}">${esc(p[0])}</button>`).join('')}${opt.onIdeas?`<button type="button" class="chip hot" data-idea="">Föreslå ställen</button>`:''}<button type="button" class="chip pickc ${PICK?'on':''}" id="pPick">Välj på kartan</button></div>
  <p class="phint">${PICK&&!CAND?'Tryck på kartan där stället ligger. Zooma gärna in först.':''}</p><div id="pCand">${candHtml()}</div></div>
 <p class="fine">Restider och priser är uppskattningar. Kolla alltid vid bokning.</p>`;
 const sc=$('planner').scrollTop;$('planner').innerHTML=h;$('planner').scrollTop=sc;
 $('planner').querySelectorAll('details.pa').forEach(d=>d.addEventListener('toggle',()=>{d.open?OPEN.add(d.dataset.oid):OPEN.delete(d.dataset.oid)}))}
function refresh(keep){rebuild();$('segPop').classList.remove('show');cur=0;buildDots();updDots(-1);renderPlanner();if(keep||USERCAM)allTrails();else showWhole(true)}
function replanQuiet(){if(PLANNER){rebuild();if(!$('planner').contains(document.activeElement)||!/INPUT|SELECT/.test(document.activeElement.tagName))renderPlanner();allTrails()}else if(!VEH){rebuild();trailsUpTo(cur);pinUpto=Math.min(pinUpto,STOPS.length-1);dirty=true}}
// En ändring får inte göra resan längre än fram till hemresan
function change(fn,keep){const before=TRIP,d0=ROUTE.days,t=JSON.parse(JSON.stringify(TRIP));try{TRIP=fn(t)||t;rebuild();if(ROUTE.max!=null&&ROUTE.days>ROUTE.max&&ROUTE.days>d0)throw new Error('Det ryms inte före hemresan. Ta bort en natt eller ett stopp först.')}
 catch(e){TRIP=before;rebuild();FLASH=e.message;renderPlanner();return}
 if(canEdit()&&opt.onChange)opt.onChange(TRIP);refresh(keep)}
function chooseCand(name,ll){CAND={name,ll,after:nearestAfter(ll)};PICK=false;renderPlanner();const c=$('pCand');if(c&&c.scrollIntoView)c.scrollIntoView({block:'nearest'});dirty=true}
function search(q){LASTQ=q;clearTimeout(QT);if(q.trim().length<3){RES=[];$('pRes').innerHTML='';return}
 QT=setTimeout(()=>{const c=STOPS.length>2?STOPS[1].ll:null;fetch('https://photon.komoot.io/api/?limit=6&lang=en'+(c?`&lat=${c[0]}&lon=${c[1]}`:'')+'&q='+encodeURIComponent(q.trim())).then(r=>r.json()).then(j=>{if(LASTQ!==q)return;
  RES=(j.features||[]).map(f=>{const p=f.properties||{};return{name:p.name||p.city||q,sub:[p.city&&p.city!==p.name?p.city:'',p.state,p.country].filter(Boolean).join(', '),ll:[f.geometry.coordinates[1],f.geometry.coordinates[0]]}});
  const el=$('pRes');if(el)el.innerHTML=RES.length?resHtml():'<li class="pk">Hittade inget. Prova ett annat namn eller välj på kartan.</li>'}).catch(()=>{const el=$('pRes');if(el)el.innerHTML='<li class="pk">Sökningen svarar inte just nu. Välj på kartan i stället.</li>'})},350)}
const PE=$('planner');
PE.addEventListener('input',e=>{if(e.target.id==='pSearch')search(e.target.value);if(e.target.id==='cName'&&CAND)CAND.name=e.target.value});
PE.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;
 if(b.id==='pClose'){closePlanner();jump(0);return}
 if(b.id==='pPlay'){closePlanner();setPlaying(true);jump(0);return}
 if(D.leg){selectSeg(SEL===D.leg?null:D.leg);return}
 if('idea' in D){opt.onIdeas(D.idea||null);return}
 if(D.res){const r=RES[+D.res];if(r)chooseCand(r.name,r.ll);return}
 if(D.preset){const p=TRIP.presets[+D.preset];chooseCand(p[0],p[1]);return}
 if(b.id==='pPick'){PICK=!PICK;CAND=null;renderPlanner();return}
 if(b.id==='cCancel'){CAND=null;PICK=false;PICKLL=null;renderPlanner();dirty=true;return}
 if(b.id==='cAdd'&&CAND){const c=CAND,after=$('pAfter').value,left=ROUTE.max==null?99:ROUTE.max-ROUTE.days;CAND=null;PICKLL=null;LASTQ='';RES=[];
  change(t=>apply(t,'add_stops',{after,stops:[{name:(c.name||'').trim()||'Eget ställe',ll:c.ll,nights:Math.min(2,Math.max(1,left))}]}).trip);return}
 if(D.delact){change(t=>{t.stops.find(s=>s.id===D.delact).acts.splice(+D.j,1)},true);return}
 if(D.delstop){const s=stopOf(D.delstop);if(!confirm('Ta bort '+s.name+' från resan?'))return;change(t=>apply(t,'remove_stop',{stop:D.delstop}).trip);return}
 if(D.mv){change(t=>{const i=t.stops.findIndex(s=>s.id===D.mv),j=i+(+D.d);[t.stops[i],t.stops[j]]=[t.stops[j],t.stops[i]]});return}
 if(D.seg){change(t=>{t.pick=t.pick||{};t.pick[D.seg]=/^\d$/.test(D.v)?+D.v:D.v},true);return}
 if(D.n){change(t=>{const s=t.stops.find(s=>s.id===D.n);s.nights=Math.max(1,Math.min(60,s.nights+(+D.d)))},true)}});
PE.addEventListener('submit',e=>{e.preventDefault();const f=e.target,id=f.dataset.addact;if(!id)return;const v=f.t.value.trim();if(!v)return;OPEN.add(id);const k=+f.kr.value||0;change(t=>{const s=t.stops.find(s=>s.id===id);if(s.acts.length>=20)throw new Error('Högst 20 aktiviteter per ställe.');s.acts.push({t:v.slice(0,80),kr:Math.max(0,k)})},true)});
PE.addEventListener('keydown',e=>{if(e.target.id==='pSearch'&&e.key==='Enter'){e.preventDefault();if(RES[0])chooseCand(RES[0].name,RES[0].ll)}});
PE.addEventListener('change',e=>{const c=e.target;if(c.id==='pAfter'&&CAND){CAND.after=c.value;return}
 if(c.dataset.act)change(t=>{const a=t.stops.find(s=>s.id===c.dataset.act).acts[+c.dataset.i];if(c.checked)delete a.on;else a.on=false},true);
 else if(c.dataset.id)change(t=>{const s=t.stops.find(s=>s.id===c.dataset.id);if(c.checked)delete s.on;else s.on=false})});
// pan and zoom while planning
const PT=new Map();let pinch=null,moved=false,USERCAM=false;
function zoomAt(px,py,z){z=clamp(z,2,13);const S=scale(cam),wx=cam.x+(px-cam.fx*W)/S,wy=cam.y+(py-cam.fy*H)/S;cam.z=z;const S2=scale(cam);cam.x=wx-(px-cam.fx*W)/S2;cam.y=clamp(wy-(py-cam.fy*H)/S2,0.05,0.95);USERCAM=true;dirty=true}
cv.addEventListener('pointerdown',e=>{if(!PLANNER)return;$('segPop').classList.remove('show');camAnim=null;try{cv.setPointerCapture(e.pointerId)}catch(_){}PT.set(e.pointerId,{x:e.clientX,y:e.clientY});if(PT.size===1)moved=false;if(PT.size===2){const[a,b]=[...PT.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:cam.z}}});
cv.addEventListener('pointermove',e=>{const p=PT.get(e.pointerId);if(!p||!PLANNER)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(PT.size===1){if(Math.abs(dx)+Math.abs(dy)>0){const S=scale(cam);cam.x-=dx/S;cam.y=clamp(cam.y-dy/S,0.05,0.95);USERCAM=true;dirty=true}}
 else if(PT.size===2&&pinch){const[a,b]=[...PT.values()];const r=cv.getBoundingClientRect();zoomAt((a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top,pinch.z+Math.log2((Math.hypot(a.x-b.x,a.y-b.y)||1)/pinch.d));const S=scale(cam);cam.x-=dx/2/S;cam.y-=dy/2/S}
 if(Math.abs(dx)+Math.abs(dy)>2)moved=true});
const ptEnd=e=>{PT.delete(e.pointerId);if(PT.size<2)pinch=null};
cv.addEventListener('pointerup',ptEnd);cv.addEventListener('pointercancel',ptEnd);
cv.addEventListener('wheel',e=>{if(!PLANNER)return;$('segPop').classList.remove('show');e.preventDefault();camAnim=null;const r=cv.getBoundingClientRect();zoomAt(e.clientX-r.left,e.clientY-r.top,cam.z-e.deltaY*(e.ctrlKey?0.01:0.0022))},{passive:false});
$('zIn').onclick=()=>{camAnim=null;zoomAt(W*(PLANNER&&!SMALL?0.65:0.5),SMALL?H*.2:H/2,cam.z+0.8)};
$('zOut').onclick=()=>{camAnim=null;zoomAt(W*(PLANNER&&!SMALL?0.65:0.5),SMALL?H*.2:H/2,cam.z-0.8)};
$('zFit').onclick=()=>{USERCAM=false;showWhole(true)};
cv.addEventListener('click',e=>{if(!PLANNER||moved)return;if(!PICK){const r=cv.getBoundingClientRect(),k=segAt(e.clientX-r.left,e.clientY-r.top);if(k||SEL)selectSeg(k,[e.clientX,e.clientY]);return}const r=cv.getBoundingClientRect(),S=scale(cam);const x=(e.clientX-r.left-cam.fx*W)/S+cam.x,y=(e.clientY-r.top-cam.fy*H)/S+cam.y;PICKLL=[Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI,x*360-180];chooseCand('Eget ställe',PICKLL);PICK=true;dirty=true});

$('planBtn').onclick=()=>PLANNER?closePlanner():openPlanner();
$('cPlan').onclick=openPlanner;
$('introPlan').onclick=e=>{e.preventDefault();openPlanner()};
$('start').onclick=()=>{$('intro').classList.add('hide');setPlaying(true);jump(0)};
updDots(0);
return {openPlanner,patch(t){TRIP=t;rebuild();if(PLANNER)renderPlanner()},route:()=>({STOPS,LEGS,ROUTE,dt,span}),get trip(){return TRIP},
 // ny version utifrån (chatten, ångra eller en medresenär)
 setTrip(t){TRIP=t;const was=PLANNER;token++;VEH=null;LIVE=null;clearTimeout(holdT);hideLeg();hideCard();hideScene();rebuild();cur=0;buildDots();updDots(-1);if(was)renderPlanner();else if($('intro').classList.contains('hide')){openPlanner();return}showWhole(true)}};
}
