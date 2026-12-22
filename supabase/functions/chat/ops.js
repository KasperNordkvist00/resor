// Resans datamodell och de ändringar som får göras i den.
// Samma fil används av sidan (planeraren) och av chattfunktionen på servern.
const str=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,n);
const num=(v,a,b,d)=>{const n=Number(v);return Number.isFinite(n)?Math.max(a,Math.min(b,n)):d};
const isDate=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const safeDate=s=>{try{return isDate(s)}catch(e){return false}};
const isLL=p=>Array.isArray(p)&&p.length===2&&p.every(x=>typeof x==='number'&&Number.isFinite(x))&&Math.abs(p[0])<=85&&Math.abs(p[1])<=180;
const MODES=['plane','train','bus','car','boat','ferry','sail'];
const FILE=/^[^<>"\\|{}\[\]#]{3,230}\.(jpe?g|png|webp)$/i;// filnamn på Wikimedia Commons, aldrig en fri webbadress
export const LIMITS={stops:25,nights:60,photos:8,acts:20,sections:12,items:60};
export class OpError extends Error{}
const fail=m=>{throw new OpError(m)};
const photo=p=>{const a=Array.isArray(p)?p:[p.file,p.by,p.caption];return FILE.test(a[0]||'')&&!/^\w+:/.test(a[0])?[a[0],str(a[1],80),str(a[2],100)]:null};
const act=a=>({t:str(a.t!=null?a.t:a.text,90),kr:num(a.kr,0,200000,0),...(a.on===false?{on:false}:{}),...(a.d?{d:str(a.d,160)}:{}),...(a.q?{q:str(a.q,80)}:{}),...(a.p&&photo(a.p)?{p:photo(a.p).slice(0,2)}:a.np?{np:1}:{})});
const leg=l=>{if(!MODES.includes(l.m||l.mode))fail('Okänt färdsätt: '+(l.m||l.mode));const o={m:l.m||l.mode,t:str(l.t||l.title,90),h:num(l.h!=null?l.h:l.hours,0,60,0),kr:num(l.kr,0,200000,0)};
 if(l.d)o.d=str(l.d,80);if(l.pr!=null)o.pr=str(l.pr,60);if(l.how||l.tip)o.how=str(l.how||l.tip,240);if(l.rd)o.rd=1;if(l.day||l.arrives_next_day)o.day=1;
 if(Array.isArray(l.p)&&l.p.length>1&&l.p.length<=40&&l.p.every(isLL))o.p=l.p;return o};
const slug=(n,used)=>{let b=str(n,40).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'').slice(0,14)||'stopp';if(['start','home'].includes(b)||/^\d+$/.test(b))b='s'+b;let id=b,i=2;while(used.includes(id))id=b+i++;return id};

export function newTrip({title,start,end,from,to,people}){const f=from||{name:'Stockholm Arlanda',ll:[59.65,17.92]};
 return normalize({v:1,title:title||'Vår resa',start,end:end||null,from:f,to:to||{name:f.name,ll:f.ll},people:people||2,stops:[],legs:{},pick:{},sections:[],food:300,buffer:0})}

// Städar och begränsar hela resan. Körs alltid innan något sparas.
export function normalize(t){if(!t||typeof t!=='object')fail('Resan saknar innehåll');if(!safeDate(t.start))fail('Startdatum måste skrivas ÅÅÅÅ-MM-DD');
 const place=(p,w)=>{if(!p||!isLL(p.ll))fail(w+' saknar plats på kartan');const o={name:str(p.name,60)||w,ll:p.ll};['title','hand','lead'].forEach(k=>{if(p[k])o[k]=str(p[k],k==='lead'?400:60)});if(p.must)o.must=p.must.slice(0,6).map(x=>str(x,90));if(p.photos)o.photos=p.photos.map(photo).filter(Boolean).slice(0,LIMITS.photos);return o};
 const o={v:1,title:str(t.title,40)||'Vår resa',start:t.start,end:safeDate(t.end)&&t.end>t.start?t.end:null,from:place(t.from,'Avreseorten'),to:place(t.to,'Hemorten'),people:Math.round(num(t.people,1,12,2)),food:num(t.food,0,5000,300),buffer:num(t.buffer,0,200000,0)};
 if(t.intro)o.intro=str(t.intro,500);if(t.fine)o.fine=str(t.fine,300);
 if(t.hero){const h=photo([t.hero.file,t.hero.by,'']);if(h){o.hero={file:h[0],by:h[1]};if(/^\d{1,3}% \d{1,3}%$/.test(t.hero.pos||''))o.hero.pos=t.hero.pos}}
 if(/^#[0-9a-f]{6}$/i.test(t.accent||''))o.accent=t.accent;
 if((t.stops||[]).length>LIMITS.stops)fail('Högst '+LIMITS.stops+' stopp per resa');
 const used=[];o.stops=(t.stops||[]).map(s=>{if(!isLL(s.ll))fail('Stoppet '+str(s.name,40)+' saknar plats på kartan');const id=/^[a-z0-9]{1,20}$/.test(s.id||'')&&!used.includes(s.id)&&!['start','home'].includes(s.id)?s.id:slug(s.name,used);used.push(id);
  const x={id,name:str(s.name,60)||'Stopp',ll:s.ll,nights:Math.round(num(s.nights,1,LIMITS.nights,2)),hand:str(s.hand,60),lead:str(s.lead,400),room:num(s.room,0,100000,1000),photos:(s.photos||[]).map(photo).filter(Boolean).slice(0,LIMITS.photos),acts:(s.acts||[]).slice(0,LIMITS.acts).map(act).filter(a=>a.t)};
  if(s.on===false)x.on=false;if(s.q)x.q=str(s.q,80);if(s.np)x.np=1;if(s.span)x.span=num(s.span,.03,5,.22);return x});
 const ids=['start',...used,'home'],okKey=k=>{const[a,b]=k.split('>');return ids.includes(a)&&ids.includes(b)};
 o.legs={};Object.entries(t.legs||{}).forEach(([k,e])=>{if(okKey(k)&&e&&Array.isArray(e.opts)&&e.opts.length)o.legs[k]={def:Math.round(num(e.def,0,3,0)),opts:e.opts.slice(0,4).map(x=>({...(x.ic?{ic:str(x.ic,4)}:{}),...(x.lb?{lb:str(x.lb,24)}:{}),legs:x.legs.slice(0,6).map(leg)})).filter(x=>x.legs.length)}});
 o.pick={};Object.entries(t.pick||{}).forEach(([k,v])=>{if(okKey(k)&&(Number.isInteger(v)&&v>=0&&v<4||['bus','fly','boat'].includes(v)))o.pick[k]=v});
 o.labels=(t.labels||[]).filter(l=>Array.isArray(l)&&isLL([l[1],l[2]])).slice(0,12).map(l=>[str(l[0],30),l[1],l[2],num(l[3],0,14,3),num(l[4],0,14,7)]);
 o.presets=(t.presets||[]).filter(p=>Array.isArray(p)&&isLL(p[1])).slice(0,14).map(p=>[str(p[0],40),p[1]]);
 o.sections=(t.sections||[]).slice(0,LIMITS.sections).map((s,i)=>({id:/^[a-z0-9]{1,12}$/.test(s.id||'')?s.id:'m'+(i+1),kind:['checklist','notes'].includes(s.kind)?s.kind:'notes',title:str(s.title,60)||'Anteckningar',items:(s.items||[]).slice(0,LIMITS.items).map(x=>typeof x==='string'?{t:str(x,300)}:{t:str(x.t,300),...(x.done?{done:true}:{})}).filter(x=>x.t)}));
 return o}

const find=(t,q)=>{const n=String(q||'').toLowerCase();const s=t.stops.find(s=>s.id===n)||t.stops.find(s=>s.name.toLowerCase()===n)||t.stops.find(s=>s.name.toLowerCase().includes(n)&&n.length>2);return s||fail('Hittar inget stopp som heter '+str(q,40)+'. Stoppen är: '+t.stops.map(s=>s.id).join(', '))};
const endId=(t,q)=>q==='start'||q==='home'?q:find(t,q).id;
const toStop=a=>({name:a.name,ll:a.ll||[a.lat,a.lon],nights:a.nights||2,hand:a.hand,lead:a.lead,room:a.room_per_night,q:a.q,photos:a.photos||[],acts:a.activities||[],on:a.on});

// Varje ändring tar resan och svarar med en kort text om vad som gjordes.
export const OPS={
 update_trip(t,a){['title','intro','people','accent'].forEach(k=>{if(a[k]!=null)t[k]=a[k]});if(a.start!=null){if(!safeDate(a.start))fail('Ogiltigt startdatum');t.start=a.start}if(a.end!==undefined){if(a.end&&(!safeDate(a.end)||a.end<=t.start))fail('Hemresan måste vara efter avresan');t.end=a.end||null}
  if(t.end&&t.end<=t.start)fail('Hemresan måste vara efter avresan');if(a.food_per_person_day!=null)t.food=a.food_per_person_day;if(a.buffer!=null)t.buffer=a.buffer;
  if(a.hero_photo){if(!photo(a.hero_photo))fail('Okänd bild');t.hero={file:a.hero_photo.file,by:a.hero_photo.by}}
  if(a.from)t.from={...t.from,name:a.from.name,ll:[a.from.lat,a.from.lon]};if(a.to)t.to={...t.to,name:a.to.name,ll:[a.to.lat,a.to.lon]};return 'Resan är uppdaterad'},
 add_stops(t,a){let at=a.after==null?t.stops.length:a.after==='start'?0:t.stops.indexOf(find(t,a.after))+1;const ids=[];for(const s of a.stops||[]){const x=toStop(s);if(!isLL(x.ll))fail('Stoppet '+str(s.name,40)+' saknar koordinater');x.id=slug(s.name,t.stops.map(q=>q.id));t.stops.splice(at++,0,x);ids.push(x.id)}if(!ids.length)fail('Inga stopp att lägga till');return 'La till '+ids.join(', ')},
 update_stop(t,a){const s=find(t,a.stop);['name','nights','hand','lead'].forEach(k=>{if(a[k]!=null)s[k]=a[k]});if(a.on!=null){if(a.on)delete s.on;else s.on=false}if(a.room_per_night!=null)s.room=a.room_per_night;if(a.lat!=null&&a.lon!=null){s.ll=[a.lat,a.lon];Object.keys(t.legs).forEach(k=>{if(k.split('>').includes(s.id))delete t.legs[k]})}if(a.photos){const p=a.photos.map(photo).filter(Boolean);if(!p.length&&a.photos.length)fail('Bilderna kunde inte användas');s.photos=p}return s.name+' är uppdaterat'},
 remove_stop(t,a){const s=find(t,a.stop);t.stops=t.stops.filter(x=>x!==s);return 'Tog bort '+s.name},
 move_stop(t,a){const s=find(t,a.stop);const rest=t.stops.filter(x=>x!==s);const i=a.after==='start'?0:rest.indexOf(find({stops:rest},a.after))+1;rest.splice(i,0,s);t.stops=rest;return 'Flyttade '+s.name},
 set_activities(t,a){const s=find(t,a.stop);const old=s.acts;s.acts=(a.activities||[]).map(x=>{const o=old.find(y=>y.t===x.t);return act({...(o||{}),...x})});return 'Aktiviteterna i '+s.name+' är uppdaterade'},
 set_transport(t,a){const k=endId(t,a.from)+'>'+endId(t,a.to);delete t.pick[k];if(!(a.legs||[]).length){delete t.legs[k];return 'Sträckan räknas ut automatiskt igen'}t.legs[k]={def:0,opts:[{legs:a.legs.map(leg)}]};return 'Sträckan '+k+' är ändrad'},
 set_section(t,a){t.sections=t.sections||[];const i=t.sections.findIndex(s=>s.id===a.id||s.title.toLowerCase()===String(a.title||'').toLowerCase());if(a.remove){if(i<0)fail('Hittar inte rutan');t.sections.splice(i,1);return 'Tog bort rutan'}
  const s={id:i>=0?t.sections[i].id:slug(a.title,t.sections.map(x=>x.id)).slice(0,12),kind:a.kind,title:a.title,items:a.items||[]};if(i>=0)t.sections[i]=s;else t.sections.push(s);return 'Rutan '+str(a.title,40)+' är sparad'}
};
// Gör en ändring på en kopia, så att ett fel aldrig lämnar resan halvfärdig.
export function apply(trip,name,args){if(!Object.prototype.hasOwnProperty.call(OPS,name))fail('Okänd ändring');const t=JSON.parse(JSON.stringify(trip));const msg=OPS[name](t,args||{});return {trip:normalize(t),msg}}
