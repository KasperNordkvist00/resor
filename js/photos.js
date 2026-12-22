// Hittar fria bilder till ställen och aktiviteter. Wikipedias artikelbild först (träffar rätt), sedan Wikimedia Commons.
const BAD=/airport|airline|boeing|airbus|terminal|bomb|disaster|earthquake|tsunami|flood|riot|attack|crash|accident|protest|cemetery|hotel|office|headquarters|school|university|hospital|stadium|dome \-|parking|highway|turnpike|logo|flag|map|karte|locator|diagram|coat.of.arms|seal|icon|station|line\b|ekiden|route|sign|painting|supper|portrait|people|marathon|crowd|tourist|bikini|\bbus\b|train|series|class|vehicle|plan\b|poster|book|stamp|war|1[89]\d\d/i;
const okFile=(f,w,h)=>/\.jpe?g$/i.test(f)&&!BAD.test(f.replace(/_/g,' '))&&w>=1200&&w>=h*1.1&&w<=h*3;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export async function getJson(u){for(let i=0;;i++){const r=await fetch(u).catch(()=>null);if(r&&r.ok)return r.json();if(i>=2)throw new Error('svarar inte');await wait(1200*(i+1))}}
const api=(h,p)=>`https://${h}/w/api.php?`+new URLSearchParams({action:'query',format:'json',origin:'*',...p});
// träffen måste handla om det vi söker: minst ett av sökordens längre ord ska finnas i titeln eller filnamnet
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const about=(q,x)=>{const h=fold((x.title||'')+' '+x.file),w=fold(q).split(/[^a-z0-9]+/).filter(w=>w.length>3);return !w.length||w.some(y=>h.includes(y.slice(0,7)))};
const pages=j=>Object.values(j.query&&j.query.pages||{}).sort((a,b)=>a.index-b.index);
const fromWiki=ps=>ps.map(p=>{const o=p.original;return o&&/\/wikipedia\/commons\//.test(o.source)&&okFile(p.pageimage,o.width,o.height)?{file:p.pageimage.replace(/_/g,' '),title:p.title,ll:p.coordinates&&[p.coordinates[0].lat,p.coordinates[0].lon]}:null}).filter(Boolean);
export async function search(q,n=1,get=getJson){const out=[],add=x=>x.forEach(y=>{if(about(q,y)&&!out.some(z=>z.file===y.file))out.push(y)});
 add(fromWiki(pages(await get(api('en.wikipedia.org',{generator:'search',gsrsearch:q,gsrlimit:n>1?14:3,prop:'pageimages',piprop:'name|original',pilicense:'free',pilimit:20})))));
 const words=q.split(/\s+/);for(const s of [q,words.slice(0,2).join(' ')]){if(out.length>=n)break;const j=await get(api('commons.wikimedia.org',{generator:'search',gsrnamespace:6,gsrlimit:20,gsrsearch:s+' filetype:bitmap',prop:'imageinfo',iiprop:'size'}));
  add(pages(j).map(p=>{const i=p.imageinfo&&p.imageinfo[0],f=p.title.slice(5);return i&&okFile(f,i.width,i.height)?{file:f}:null}).filter(Boolean));if(words.length<3)break}
 return out.slice(0,Math.max(n,3))}
// sevärdheter runt en punkt, när idéer inte kan hämtas från chatten
export async function nearby(ll,get=getJson){return fromWiki(pages(await get(api('en.wikipedia.org',{generator:'geosearch',ggscoord:ll.join('|'),ggsradius:10000,ggslimit:50,prop:'pageimages|coordinates',piprop:'name|original',pilicense:'free',pilimit:50,colimit:50})))).slice(0,12)}
// fotografens namn måste stå med
export async function credits(files,get=getJson){const by={};for(let i=0;i<files.length;i+=40){try{const j=await get(api('commons.wikimedia.org',{titles:files.slice(i,i+40).map(f=>'File:'+f).join('|'),prop:'imageinfo',iiprop:'extmetadata',iiextmetadatafilter:'Artist'}));
  Object.values(j.query&&j.query.pages||{}).forEach(p=>{const a=p.imageinfo&&p.imageinfo[0]&&p.imageinfo[0].extmetadata&&p.imageinfo[0].extmetadata.Artist;by[p.title.slice(5)]=String(a&&a.value||'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim().slice(0,60)})}catch(e){}}return by}
// aktiviteternas bilder visas också för stället, så några få egna räcker
export const needs=s=>Math.max(1,3-s.acts.filter(a=>a.p||a.q).length);
export const missing=(t,all)=>{const L=[];t.stops.forEach(s=>{if(s.photos.length<needs(s)&&!s.np)L.push({s});s.acts.forEach(a=>{if(!a.p&&!a.np&&(a.q||all))L.push({s,a})})});return L};
// svarar med en funktion som lägger in bilderna i den senaste versionen av resan
export async function fill(trip,{get=getJson,onStep=()=>{},limit=70}={}){const jobs=missing(trip).slice(0,limit),used=new Set();trip.stops.forEach(s=>{s.photos.forEach(p=>used.add(p[0]));s.acts.forEach(a=>a.p&&used.add(a.p[0]))});const res=[];let i=0,done=0,fails=0;
 const run=async()=>{while(i<jobs.length&&fails<6){const j=jobs[i++];try{const need=j.a?1:needs(j.s)-j.s.photos.length,q=j.a?j.a.q:(j.s.q||j.s.name);const hit=(await search(q,need,get)).filter(x=>!used.has(x.file)).slice(0,need);hit.forEach(x=>used.add(x.file));res.push({id:j.s.id,t:j.a&&j.a.t,hit})}catch(e){fails++}onStep(++done,jobs.length)}};
 await Promise.all([run(),run(),run()]);const by=await credits(res.flatMap(r=>r.hit.map(h=>h.file)),get);
 return {found:res.reduce((n,r)=>n+r.hit.length,0),put(t){t=JSON.parse(JSON.stringify(t));res.forEach(r=>{const s=t.stops.find(s=>s.id===r.id);if(!s)return;if(r.t){const a=s.acts.find(a=>a.t===r.t);if(!a||a.p)return;if(r.hit[0])a.p=[r.hit[0].file,by[r.hit[0].file]||''];else a.np=1}
   else{r.hit.forEach(h=>{if(s.photos.length<8&&!s.photos.some(p=>p[0]===h.file))s.photos.push([h.file,by[h.file]||'',h.title||s.name])});if(s.photos.length<needs(s))s.np=1}});
  if(!t.hero){const s=t.stops.find(s=>s.photos.length);if(s)t.hero={file:s.photos[0][0],by:s.photos[0][1]}}return t}}}
