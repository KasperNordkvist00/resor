// Räknar ut rutten för en resa: stopp, sträckor, dagar och kostnad.
// Allt som är speciellt för en resa ligger i resans data (se js/ops.js), inget här.
export const MON=['jan','feb','mar','apr','maj','jun','jul','aug','sep','okt','nov','dec'];
export const km=(a,b)=>{const r=Math.PI/180,dl=(b[0]-a[0])*r,dg=(b[1]-a[1])*r,q=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dg/2)**2;return 12742*Math.asin(Math.sqrt(q))};
export const L=(m,t,p,d,h,pr,kr,x)=>Object.assign({m,t,p,d,h,pr,kr:kr||0},x||{});
const r50=n=>Math.round(n/50)*50,fmtk=n=>Math.round(n).toLocaleString('sv-SE').replace(/\s/g,' ');
export function hm(h){const H=Math.floor(h+.04),M=Math.max(0,Math.round((h-H)*60/5)*5);return H?(H+' h'+(M?' '+M+' min':'')):Math.max(5,M)+' min'}
const sh=ls=>ls.reduce((a,l)=>a+(l.h||0),0);
const day0=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10));
export const maxDays=t=>t.start&&t.end?Math.round((day0(t.end)-day0(t.start))/864e5):null;
const rk=(a,b)=>a.map(x=>(+x).toFixed(3)).join(',')+'|'+b.map(x=>(+x).toFixed(3)).join(',');

// ställets bilder följt av bilder på det man ska göra där
function gallery(b){const g=(b.photos||[]).slice();(b.acts||[]).forEach(a=>{if(a.on!==false&&a.p&&g.length<10&&!g.some(x=>x[0]===a.p[0]))g.push([a.p[0],a.p[1],a.t])});return g.length?{g}:{}}
// opts: airports [[iata,stad,lat,lon,stor]], fetchRoads (bool), onRoads(), store {get,set}
export function makeRouter(opts){
 const AIR=opts.airports||[];let ROADS=(opts.store&&opts.store.get())||{};const PEND=new Set();let T=null;
 function road(a,b){const k=rk(a,b);if(ROADS[k])return ROADS[k];if(!opts.fetchRoads||PEND.has(k)||PEND.size>6)return null;PEND.add(k);
  fetch(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=simplified&geometries=geojson`).then(r=>r.json()).then(j=>{const r=j.routes&&j.routes[0];
   const off=(j.waypoints||[]).some(w=>(w.distance||0)>6000);
   if(!r||off){if(j.code==='NoRoute'||j.code==='NoSegment'||off)ROADS[k]={none:1};else return}
   else{const p=r.geometry.coordinates.map(c=>[c[1],c[0]]),st=Math.max(1,Math.floor(p.length/180));ROADS[k]={p:p.filter((_,i)=>i%st===0||i===p.length-1),km:r.distance/1000,h:r.duration/3600}}
   const ks=Object.keys(ROADS);if(ks.length>80)delete ROADS[ks[0]];opts.store&&opts.store.set(ROADS);opts.onRoads&&opts.onRoads()}).catch(()=>{}).finally(()=>PEND.delete(k));return null}
 const apCache=new Map();
 // närmaste flygplats; en stor flygplats får ligga lite längre bort
 function airport(ll){const k=ll.join();if(apCache.has(k))return apCache.get(k);let best=null,bd=1e9;for(const a of AIR){if(Math.abs(a[2]-ll[0])>4)continue;const d=km([a[2],a[3]],ll)+(a[4]?0:45);if(d<bd){bd=d;best=a}}
  const r=best&&bd<300?{c:best[0],n:best[1],ll:[best[2],best[3]],big:!!best[4]}:null;apCache.set(k,r);return r}
 const eur=n=>'ca '+fmtk(r50(n*.7))+'–'+fmtk(r50(n*1.5))+' kr';
 function transfer(A,B,apN,to){const d=km(A.ll,B.ll);if(d<3)return [];const R=road(A.ll,B.ll),ok=R&&!R.none,h=ok?R.h*1.1:0.3+d/60,c=r50(60+(ok?R.km:d*1.3)*1.2);
  return [L(d>90?'bus':'car',to?'Till flygplatsen i '+apN:'Från flygplatsen till '+B.n,ok?R.p:[A.ll,B.ll],'ca '+hm(h),h,'ca '+fmtk(c)+' kr',c)]}
 function fly(A,B){const a=airport(A.ll),b=airport(B.ll);if(!a||!b||a.c===b.c)return null;const d=km(a.ll,b.ll);if(d<120)return null;
  const stop=d>800&&!(a.big&&b.big)||d>5500,h=.6+d/800+(stop?(d>5500?3:2):0),c=r50(600+d*.5),east=((b.ll[1]-a.ll[1]+540)%360)-180;
  const shift=h>=8&&east>0?1:0;
  return transfer(A,{ll:a.ll,n:a.n},a.n,true).concat([L('plane','Flyg '+a.n+' → '+b.n,[a.ll,b.ll],'ca '+hm(h)+(stop?', troligen med byte':''),h,eur(c),c,Object.assign({arc:1},shift?{day:1}:{}))],transfer({ll:b.ll,n:b.n},B,b.n,false))}
 function ground(A,B){const d=km(A.ll,B.ll);if(d>1500)return null;const R=road(A.ll,B.ll);if(R&&R.none)return null;
  const dist=R?R.km:d*1.3,h=R?R.h*1.12+(R.h>4?.7:0):dist/68+(dist>300?.7:0),bus=dist>120,c=bus?r50(dist*.9):0;
  return [L(bus?'bus':'car',(bus?'Buss eller bil ':'Bil eller taxi ')+A.n+' → '+B.n,R?R.p:[A.ll,B.ll],'ca '+hm(h)+(R?'':', ungefär'),h,bus?'ca '+fmtk(c)+' kr':'kort sträcka',c)]}
 function boat(A,B){const d=km(A.ll,B.ll);if(d>400)return null;const h=.4+d/38,c=r50(100+d*2.5);return [L(d>8?'ferry':'boat','Båt '+A.n+' → '+B.n,[A.ll,B.ll],'ca '+hm(h)+', ungefär',h,eur(c),c)]}
 const NAME={bus:['🚌','Buss eller bil'],fly:['✈️','Flyg'],boat:['⛴️','Båt'],train:['🚆','Tåg'],car:['🚗','Bil']};
 // egna sträckor i resans data: fyll i punkter och text som saknas
 function own(l,A,B){const h=+l.h||0,x=Object.assign({},l);x.p=l.p&&l.p.length>1?l.p:[A.ll,B.ll];x.t=l.t||NAME[l.m]&&NAME[l.m][1]||'Vidare';x.d=l.d||(h?'ca '+hm(h):'');x.pr=l.pr!=null?l.pr:(l.kr?'ca '+fmtk(l.kr)+' kr':'');x.kr=+l.kr||0;
  if(l.m==='plane'||l.m==='small')x.arc=1;
  if(l.rd||(!l.p&&(l.m==='car'||l.m==='bus'||l.m==='wd'))){const a=x.p[0],b=x.p[x.p.length-1],R=road(a,b);if(R&&!R.none)x.p=[a].concat(R.p,[b])}return x}
 function options(A,B,key){const e=T.legs&&T.legs[key];
  if(e&&e.opts&&e.opts.length)return {def:e.def||0,opts:e.opts.map(o=>({ic:o.ic||(NAME[o.legs[0]&&o.legs[0].m]||['•'])[0],lb:o.lb||(NAME[o.legs[0]&&o.legs[0].m]||['','Resa'])[1],legs:o.legs.map(l=>own(l,A,B))}))};
  const d=km(A.ll,B.ll);if(d<4)return {def:0,opts:[{ic:'🚗',lb:'Bil',legs:[L('car','Vidare till '+B.n,[A.ll,B.ll],'kort sträcka',.2,'')]}]};
  const g=ground(A,B),f=fly(A,B),b=g?null:boat(A,B),out=[];
  if(g)out.push({k:'bus',ic:'🚌',lb:'Buss/bil',legs:g});if(b)out.push({k:'boat',ic:'⛴️',lb:'Båt',legs:b});if(f)out.push({k:'fly',ic:'✈️',lb:'Flyg',legs:f});
  if(!out.length)out.push({k:'fly',ic:'✈️',lb:'Flyg',legs:[L('plane',A.n+' → '+B.n,[A.ll,B.ll],'ca '+hm(1+d/800),1+d/800,eur(600+d*.5),r50(600+d*.5),{arc:1})]});
  if(out.length>1){const s=sh(out[0].legs),fl=sh(out[1].legs)+1.5;if(s<3)out.length=1;else return {def:s>6&&fl<s*.85?1:0,opts:out}}
  return {def:0,opts:out}}
 function build(trip){T=trip;const start=day0(trip.start),people=trip.people||2,food=trip.food!=null?+trip.food:300;
  const dt=d=>{const x=new Date(start+d*864e5);return[x.getUTCDate(),MON[x.getUTCMonth()]]};
  const span=(a,b)=>{const[x,m]=dt(a),[y,n]=dt(b);return m===n?`${x}–${y} ${n}`:`${x} ${m}–${y} ${n}`};
  const all=[{id:'start',name:trip.from.name,ll:trip.from.ll,hand:trip.from.hand||'Nu åker vi!',lead:trip.from.lead||'',must:trip.from.must||[],photos:[],on:true}].concat(trip.stops.filter(s=>s.on!==false),trip.live?[]:[{id:'home',name:trip.to.title||'Hemma igen',place:trip.to.name,ll:trip.to.ll,hand:trip.to.hand||'Tack för den här gången',lead:trip.to.lead||'',must:trip.to.must||[],photos:trip.to.photos||[],home:true}]);
  const STOPS=[],LEGS=[null],MEDIA=[],REG=[],OPTS={};let day=0,k=0;const S={transport:0,stay:0,food:0,other:+trip.buffer||0,bus:0,fly:0,boat:0,car:0};
  all.forEach((b,n)=>{const s={id:b.id,ll:b.ll,name:b.name,hand:b.hand||'',lead:b.lead||'',home:!!b.home,must:[]};
   if(n>0&&!(all.length===2&&b.home)){const a=all[n-1],key=a.id+'>'+b.id,o=options({ll:a.ll,n:a.name},{ll:b.ll,n:b.place||b.name},key);
    let pick=trip.pick&&trip.pick[key];if(typeof pick==='string')pick=o.opts.findIndex(x=>x.k===pick);if(!(pick>=0&&pick<o.opts.length))pick=o.def;
    const lg=o.opts[pick].legs.map(l=>Object.assign({},l));lg.key=key;if(o.opts.length>1)OPTS[key]=Object.assign({cur:pick,from:a.name,to:b.name},o);
    LEGS.push(lg);lg.forEach(l=>{day+=l.day||0;S.transport+=people*(l.kr||0);S[l.m==='plane'||l.m==='small'?'fly':l.m==='bus'||l.m==='train'?'bus':l.m==='car'||l.m==='wd'?'car':'boat']+=l.h||0})}
   else if(n>0){const lg=[L('car','',[all[0].ll,b.ll],'',0,'')];lg.key='start>home';LEGS.push(lg)}
   const mid=n>0&&!b.home,nn=mid?Math.max(1,+b.nights||1):0;s.nights=nn;s.from=day;s.to=day+nn;
   if(n===0){const[x,m]=dt(0);s.eye='Avresa · '+x+' '+m}else if(b.home){const[x,m]=dt(day);s.eye='Hemma · '+x+' '+m}
   else{k++;s.eye='Stopp '+k+' · '+span(day,day+nn)+' · '+nn+(nn===1?' natt':' nätter')}
   if(mid){const on=(b.acts||[]).filter(x=>x.on!==false);s.must=on.map(x=>x.t);const act=on.reduce((q,x)=>q+(+x.kr||0),0),room=(b.room!=null?+b.room:1000)*nn,fd=food*people*nn;s.cost=act+room+fd;S.stay+=act+room;S.food+=fd}else s.must=b.must||[];
   day+=nn;STOPS.push(s);MEDIA.push(gallery(b));REG.push(b.span||(n===0?2.5:.22))});
  if(trip.live&&STOPS.length>1)STOPS[STOPS.length-1].end=true;
  S.total=S.transport+S.stay+S.food+S.other;S.days=day;S.max=maxDays(trip);S.people=people;
  return {STOPS,LEGS,MEDIA,REG,OPTS,ROUTE:S,dt,span}}
 return {build,airport}}
