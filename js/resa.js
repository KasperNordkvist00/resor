import {store,DEMO} from './store.js';import {startFilm} from './film.js';import {apply} from './ops.js';import {MODES_SV} from './names.js';import {fill,missing,search,nearby,credits} from './photos.js';import {liveTrip} from './live-trip.js';
import {$,esc,img,fDay,sheet,closeSheet,initSheet,toast} from './ui.js';
initSheet();
const q=new URLSearchParams(location.search),token=(location.hash.match(/^#d=([a-z0-9]+)/)||[])[1],LIVE=q.has('live');
let apT=null,X=null,film=null,me=null,saving=Promise.resolve(),busy=false;
const editor=()=>X&&!LIVE&&(X.role==='owner'||X.role==='editor');
const stop=(t,p)=>{$('iDates').textContent='';$('iTitle').textContent=t;$('iText').textContent=p;$('loadtxt').textContent='';document.querySelector('.load').hidden=true};
function paint(){const t=X.trip;document.title=t.title+' · Våra resor';$('brand').textContent=t.title;$('iTitle').textContent=t.title;$('iTitle').className=t.title.length>14?'long':'';$('iDates').textContent=fDay(t.start,1)+(t.end?' → '+fDay(t.end,1):'');
 $('iText').textContent=t.intro||(t.stops.length?'Följ med från '+t.from.name+' till '+t.stops.filter(s=>s.on!==false).slice(0,4).map(s=>s.name).join(', ')+'.':editor()?'Resan är tom än så länge. Berätta för chatten vart ni vill, eller lägg till ställen själv.':'Resan är inte planerad än.');
 $('iFine').textContent=t.fine||(t.stops.length?'Tider och priser är ungefärliga. Kolla alltid vid bokning.':'');document.documentElement.style.setProperty('--coral',t.accent||'#FF7A50');
 const h=t.hero||(t.stops.find(s=>s.photos.length)||{photos:[]}).photos.map(p=>({file:p[0]}))[0],el=$('hero');if(h){const u=img(h.file,innerWidth>1000?1920:1280);if(el.dataset.u!==u){el.dataset.u=u;el.hidden=false;let n=0;el.onerror=()=>{if(n++)el.hidden=true;else setTimeout(()=>el.src=u+'&r=1',2500)};el.src=u}el.style.objectPosition=h.pos||'50% 50%'}else el.hidden=true;
 $('start').hidden=!t.stops.some(s=>s.on!==false);$('introPlan').hidden=false;$('introPlan').textContent=editor()?'Ändra resan':'Se rutten';$('planBtn').textContent=editor()?'Ändra':'Rutten';
 $('liveBtn').href='live.html'+(X.role?'?id='+X.id:'#d='+token);if(LIVE){$('iDates').textContent='Så här långt har vi kommit';$('iText').textContent='Vägen vi faktiskt har rest, med våra egna bilder.';$('iFine').textContent='';$('introPlan').hidden=$('planBtn').hidden=$('allBtn').hidden=true}
 $('shareBtn').hidden=X.role!=='owner'||LIVE;$('chatBtn').hidden=!editor();$('folBtn').hidden=!!X.role||!token}
// sparar en ändring i taget, i ordning. Vid krock hämtas den senaste versionen.
function save(t,note){X.trip=t;paint();saving=saving.then(async()=>{try{X.rev=await store.save(X.id,t,X.rev,note)}catch(e){if(e.conflict){await reload();toast('Någon annan ändrade resan samtidigt. Du ser nu den senaste versionen.')}else toast(e.message+' Ändringen är inte sparad.')}});return saving}
async function reload(){const n=await store.get(X.id);if(n){X=n;film.setTrip(n.trip);paint()}}
async function undo(){try{await saving;const r=await store.undo(X.id);X.trip=r.trip;X.rev=r.rev;film.setTrip(r.trip);paint();toast('Den senaste ändringen är ångrad.')}catch(e){toast(e.message)}}

// ---------- bilder som saknas letas upp i bakgrunden ----------
let filling=false;async function autoPhotos(){if(filling||!editor()||!missing(X.trip,!DEMO).length)return;filling=true;const F=$('filling');F.hidden=false;F.textContent='Letar bilder …';
 try{await saving;let t=structuredClone(X.trip);const need=t.stops.some(s=>s.acts.some(a=>!a.p&&!a.np&&!a.q));if(need&&!DEMO){try{const m=await store.queries(X.id);t=structuredClone(X.trip);t.stops.forEach(s=>{if(m[s.id])s.q=m[s.id];s.acts.forEach((a,i)=>{if(!a.q&&m[s.id+'/'+i])a.q=m[s.id+'/'+i]})});film.patch(t)}catch(e){}}
  X.trip=t;const r=await fill(t,{onStep:(a,b)=>F.textContent='Letar bilder, '+a+' av '+b});await saving;if(r.found||missing(X.trip,true).length){const n=r.put(X.trip);film.patch(n);await save(n,'~bilder')}}catch(e){console.warn(e)}finally{filling=false;F.hidden=true}}
// ---------- idéer ----------
let IDE=null;function openIdeas(stop){IDE={stop,list:[],cat:'Allt',seen:[],busy:false};const s=X.trip.stops.find(s=>s.id===stop);
 sheet(s?'Idéer i '+s.name:'Fler ställen',`<form id="idF" class="idF"><input name="w" maxlength="200" placeholder="${s?'Sugen på något särskilt? T.ex. surf, barnvänligt':'T.ex. lugn ö, vandring, god mat'}" aria-label="Önskemål"><button class="btn">Hämta</button></form><div class="cats" id="idC"></div><div class="ideas" id="idL" aria-live="polite"></div>`);
 $('idF').onsubmit=e=>{e.preventDefault();getIdeas(e.target.w.value.trim(),true)};getIdeas('',true)}
async function getIdeas(wish,fresh){const I=IDE;if(!I||I.busy)return;I.busy=true;if(fresh){I.list=[];I.cat='Allt'}$('idC').innerHTML='';$('idL').innerHTML='<p class="mut">Letar idéer …</p>';const s=X.trip.stops.find(s=>s.id===I.stop);let L=[],note='';
 try{if(DEMO)throw 0;await saving;const r=await store.ideas(X.id,I.stop,wish,I.seen);L=I.stop?r.ideas:r.places}catch(e){if(s){try{const near=await nearby(s.ll),by=await credits(near.map(x=>x.file));L=near.map(x=>({t:x.title,cat:'Sevärt',d:'',kr:0,q:x.title,p:[x.file,by[x.file]||'']}));note=DEMO?'Sevärdheter i närheten. Med ett konto får du också idéer på mat, äventyr och annat.':(e.message||'')+' Här är sevärdheter i närheten.'}catch(e2){}}if(!L.length)note=e.message||'Idéer kräver ett konto.'}
 I.busy=false;if(IDE!==I)return;I.list=L;I.note=note;I.seen.push(...L.map(x=>x.t||x.name));drawIdeas();
 let k=0;const run=async()=>{while(k<L.length){const x=L[k++];if(x.p)continue;try{const h=(await search(x.q||x.t||x.name,1))[0];if(h){const by=await credits([h.file]);x.p=[h.file,by[h.file]||'']}else x.p=null}catch(e){x.p=null}if(IDE===I)drawIdeas()}};await Promise.all([run(),run(),run()])}
function drawIdeas(){const I=IDE;if(!$('idL'))return;const cats=[...new Set(I.list.map(x=>x.cat).filter(Boolean))];$('idC').innerHTML=cats.length>1?['Allt',...cats].map(c=>`<button type="button" class="chip ${I.cat===c?'on':''}" data-cat="${esc(c)}">${esc(c)}</button>`).join(''):'';
 const s=X.trip.stops.find(s=>s.id===I.stop);$('idL').innerHTML=(I.note?`<p class="mut">${esc(I.note)}</p>`:'')+I.list.map((x,i)=>{if(I.cat!=='Allt'&&x.cat!==I.cat)return '';const n=x.t||x.name,has=s?s.acts.some(a=>a.t===n):X.trip.stops.some(q=>q.name===n);
  return `<article class="ide">${x.p?`<img src="${esc(img(x.p[0],500))}" alt="" loading="lazy" title="Foto: ${esc(x.p[1]||'Wikimedia Commons')}">`:'<div class="ph0"></div>'}<div><h3>${esc(n)}</h3><p>${esc(x.d||x.lead||'')}</p><p class="mut">${s?(x.kr?'ca '+Math.round(x.kr).toLocaleString('sv-SE')+' kr':x.d?'gratis eller nästan':''):x.nights+' nätter'}</p><button type="button" class="btn ${has?'ghost':''}" data-add="${i}" ${has?'disabled':''}>${has?'Tillagd':'Lägg till'}</button></div></article>`}).join('')+(I.list.length&&!DEMO?'<button type="button" class="btn ghost more" data-more>Visa andra idéer</button>':'')}
function addIdea(x){try{let t;if(IDE.stop){t=structuredClone(X.trip);const s=t.stops.find(s=>s.id===IDE.stop);if(s.acts.length>=20)throw new Error('Högst 20 aktiviteter per ställe.');s.acts.push({t:x.t.slice(0,90),kr:x.kr||0,...(x.d?{d:x.d}:{}),...(x.q?{q:x.q}:{}),...(x.p?{p:x.p}:{})})}
  else{const r=film.route(),left=r.ROUTE.max==null?99:r.ROUTE.max-r.ROUTE.days;if(left<1)throw new Error('Inga dagar kvar före hemresan. Ta bort en natt någonstans först.');const near=r.STOPS.filter(s=>!s.home&&s.id!=='start').sort((a,b)=>Math.hypot(a.ll[0]-x.lat,a.ll[1]-x.lon)-Math.hypot(b.ll[0]-x.lat,b.ll[1]-x.lon))[0];
   t=apply(X.trip,'add_stops',{after:near?near.id:'start',stops:[{...x,nights:Math.min(x.nights||2,left)}]}).trip}
  film.patch(t);save(t,'Idé');drawIdeas();if(!IDE.stop)autoPhotos()}catch(e){toast(e.message)}}
const actCards=s=>{const A=s.acts.filter(a=>a.on!==false);return `<div class="acts">${A.map(a=>`<div class="ac">${a.p?`<img src="${esc(img(a.p[0],330))}" alt="" loading="lazy" title="Foto: ${esc(a.p[1]||'Wikimedia Commons')}" onerror="this.remove()">`:''}<div><b>${esc(a.t)}</b>${a.d?`<small>${esc(a.d)}</small>`:''}${a.kr?`<small>ca ${a.kr.toLocaleString('sv-SE')} kr</small>`:''}</div></div>`).join('')}</div>${editor()?`<button type="button" class="btn ghost" data-ideas="${s.id}">Få idéer</button>`:''}`};

// ---------- hela planen ----------
function planHtml(){const r=film.route(),R=r.ROUTE,k=n=>(Math.round(n/100)*100).toLocaleString('sv-SE')+' kr',t=X.trip;
 let h=`<p class="sum">${R.days+1} dagar, cirka ${k(R.total)} för ${R.people===1?'en person':R.people+' personer'}. Boende, mat och aktiviteter är uppskattningar.</p>`;if(editor())h+=`<p><button type="button" class="btn ghost" data-undo>Ångra senaste ändringen</button></p>`;
 h+='<ol class="days">';r.STOPS.forEach((s,i)=>{const src=t.stops.find(x=>x.id===s.id);if(i&&r.STOPS.length>2)h+=`<li class="hop">${r.LEGS[i].map(l=>`<p><b>${esc(l.t||MODES_SV[l.m])}</b> ${esc([l.d,l.pr].filter(Boolean).join(', '))}${l.how?`<small>${esc(l.how)}</small>`:''}</p>`).join('')}</li>`;
  h+=`<li class="day"><p class="when">${s.home||!src?r.dt(s.from).join(' '):r.span(s.from,s.to)}</p><h3>${esc(s.name)}</h3>${src?`<p>${esc(s.lead)}</p><p class="mut">${s.nights} ${s.nights===1?'natt':'nätter'}, cirka ${k(s.cost)} på plats</p>`:''}${src?actCards(src):s.must.length?`<ul>${s.must.map(m=>`<li>${esc(m)}</li>`).join('')}</ul>`:''}</li>`});h+='</ol>';
 (t.sections||[]).forEach((s,i)=>{h+=`<section class="sec"><h3>${esc(s.title)}</h3><ul class="${s.kind}">${s.items.map((x,j)=>s.kind==='checklist'?`<li><label><input type="checkbox" data-sec="${i}" data-it="${j}" ${x.done?'checked':''} ${editor()?'':'disabled'}><span>${esc(x.t)}</span></label></li>`:`<li>${esc(x.t)}</li>`).join('')}</ul></section>`});return h}
$('allBtn').onclick=()=>film&&sheet('Hela planen',planHtml());
$('shB').addEventListener('change',e=>{const d=e.target.dataset;if(d.sec==null)return;const t=structuredClone(X.trip),x=t.sections[+d.sec].items[+d.it];if(e.target.checked)x.done=true;else delete x.done;film.patch(t);save(t,'Checklista')});
$('shB').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;if(D.ideas)return openIdeas(D.ideas);if(D.cat){IDE.cat=D.cat;return drawIdeas()}if(D.add)return addIdea(IDE.list[+D.add]);if('more' in D){$('shB').parentNode.parentNode.scrollTop=0;return getIdeas($('idF').w.value.trim(),true)}if('undo' in b.dataset){b.disabled=true;await undo();if($('sheet').classList.contains('show'))$('shB').innerHTML=planHtml()}});

// ---------- dela ----------
async function shareSheet(){if(DEMO){sheet('Dela resan','<p>I provläget finns resan bara i din webbläsare. När konton är påkopplade får du en länk här, och ser vilka som följer.</p>');return}
 sheet('Dela resan','<p>Laddar …</p>');try{const x=await store.get(X.id);X.shared=x.shared;const key=X.shared?await store.share(X.id,true):null,mem=await store.members(X.id);draw(key,mem)}catch(e){$('shB').textContent=e.message}
 function draw(key,mem){const url=key?new URL('resa.html#d='+key,location.href).href:'';
  $('shB').innerHTML=`<label class="switch"><input type="checkbox" id="shOn" ${key?'checked':''}><span>Alla med länken kan se resan</span></label>${key?`<div class="row"><input id="shU" readonly value="${esc(url)}" aria-label="Länk till resan"><button type="button" class="btn" id="shC">${navigator.share?'Skicka länken':'Kopiera'}</button></div>`:''}<p class="mut">Länken visar när ni är hemifrån. Skicka den bara till folk ni litar på. Stänger du av delningen slutar gamla länkar att fungera.</p>
  <h3>Följer resan</h3>${mem.length?`<ul class="mem">${mem.map(m=>`<li><b>${esc(m.name)}</b><select data-m="${m.id}" aria-label="Vad ${esc(m.name)} får göra"><option value="follower" ${m.role==='follower'?'selected':''}>Kan se</option><option value="editor" ${m.role==='editor'?'selected':''}>Kan ändra</option><option value="none">Ta bort</option></select></li>`).join('')}</ul>`:'<p class="mut">Ingen än. Den som öppnar länken och trycker på Följ resan dyker upp här.</p>'}`;
  const again=async f=>{try{await f();shareSheet()}catch(e){toast(e.message)}};
  $('shOn').onchange=e=>again(()=>store.share(X.id,e.target.checked));if(key)$('shC').onclick=async()=>{try{if(navigator.share)await navigator.share({title:X.trip.title,url});else{await navigator.clipboard.writeText(url);toast('Länken är kopierad.')}}catch(e){if(e.name!=='AbortError')$('shU').select()}};
  $('shB').querySelectorAll('[data-m]').forEach(s=>s.onchange=()=>again(()=>store.setMember(X.id,s.dataset.m,s.value)))}}
$('shareBtn').onclick=shareSheet;
$('folBtn').onclick=async()=>{if(!me){sessionStorage.setItem('efter',location.href);location.href='./';return}try{await store.follow(token);X.role='follower';paint();toast('Du följer resan. Den ligger under Följer.')}catch(e){toast(e.message)}};

// ---------- chatten ----------
const bub=(role,text)=>{const d=document.createElement('div');d.className='m '+role;d.textContent=text;$('msgs').append(d);$('msgs').scrollTop=1e6;return d};
const TIPS=['Byt ut ett stopp mot en lugnare ö','Lägg till en packlista','Gör resan billigare'];
let loadedMsgs=false;async function openChat(){$('chat').classList.add('show');document.body.classList.add('chatting');if(!loadedMsgs){loadedMsgs=true;let old=[];try{old=await store.messages(X.id)}catch(e){}old.forEach(m=>bub(m.role,m.body));if(!old.length&&!busy){const w=document.createElement('div');w.className='tips';(X.trip.stops.length?TIPS:['Två veckor i Japan med mat och natur','En vecka på Azorerna med hyrbil']).forEach(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>{$('chatT').value=t;$('chatT').focus()};w.append(b)});$('msgs').append(w)}}if(innerWidth>700)$('chatT').focus()}
function closeChat(){$('chat').classList.remove('show');document.body.classList.remove('chatting');$('chatBtn').focus()}
$('chatBtn').onclick=openChat;$('chatX').onclick=closeChat;
async function ask(text){if(busy)return;busy=true;$('chatS').disabled=true;document.querySelector('.tips')?.remove();bub('user',text);const w=bub('assistant wait','Jag tittar på det …');const s1=setTimeout(()=>w.textContent='Väljer ställen och aktiviteter …',7000),s2=setTimeout(()=>w.textContent='Nästan klar. Större ändringar kan ta en minut eller två.',30000);
 try{await saving;const r=await store.chat(X.id,text);w.remove();const b=bub('assistant',r.text);if(r.changed.length){X.trip=r.trip;X.rev=r.rev;film.setTrip(r.trip);paint();autoPhotos();const u=document.createElement('button');u.type='button';u.className='undo';u.textContent='Ångra';u.onclick=async()=>{u.remove();await undo()};document.querySelectorAll('.m .undo').forEach(x=>x.remove());b.append(u);$('msgs').scrollTop=1e6}}
 catch(e){w.remove();bub('assistant err',DEMO?'Chatten är inte påkopplad i provläget. Använd Ändra så länge.':e.message);if(e.reload)await reload().catch(()=>{})}
 finally{clearTimeout(s1);clearTimeout(s2);busy=false;$('chatS').disabled=false}}
$('chatF').onsubmit=e=>{e.preventDefault();const t=$('chatT').value.trim();if(!t||busy)return;$('chatT').value='';$('chatT').style.height='';ask(t)};
$('chatT').addEventListener('input',e=>{e.target.style.height='';e.target.style.height=Math.min(130,e.target.scrollHeight)+'px'});
$('chatT').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&matchMedia('(hover:hover)').matches){e.preventDefault();$('chatF').requestSubmit()}});

try{const [m,air]=await Promise.all([store.me(),fetch('data/airports.json').then(r=>r.json())]);me=m;
 X=token?await store.byToken(token):me||DEMO?await store.get(q.get('id')||''):null;
 if(X&&LIVE){const P=token&&!X.role?await store.postsByToken(token):await store.posts(X.id);X.trip=liveTrip(X.trip,P,store.url)}
 if(!X){if(!me&&!token){sessionStorage.setItem('efter',location.href);location.replace('./')}else stop('Hittar inte resan',token?'Länken fungerar inte längre. Be om en ny.':'Den kan vara borttagen, eller så har du inte tillgång till den.')}
 else{if(token&&X.role)history.replaceState(null,'','resa.html?id='+X.id+(LIVE?'&live':''));paint();film=startFilm({trip:X.trip,airports:air,canEdit:editor(),onIdeas:editor()?openIdeas:null,onChange:t=>{save(t,'Planeraren');clearTimeout(apT);apT=setTimeout(autoPhotos,2500)}});if(!sessionStorage.getItem('forst:'+X.id))autoPhotos();
  const first=sessionStorage.getItem('forst:'+X.id);if(first&&editor()){sessionStorage.removeItem('forst:'+X.id);busy=false;film.openPlanner();const p=openChat();await p;ask(first)}}
}catch(e){console.error(e);stop('Kunde inte öppna resan','Kolla nätet och ladda om sidan.')}
