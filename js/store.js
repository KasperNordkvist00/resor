// Allt som läses och sparas går hit. Samma funktioner i provläge (webbläsaren) och på riktigt (Supabase).
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {normalize,newTrip,apply} from './ops.js';
export const DEMO=!SUPABASE_URL||/[?&]prov\b/.test(location.search)||(()=>{try{return sessionStorage.getItem('prov')==='1'}catch(e){return false}})();if(DEMO)try{sessionStorage.setItem('prov','1')}catch(e){}
const T={'Invalid login credentials':'Fel e-post eller lösenord.','User already registered':'Det finns redan ett konto med den e-posten. Logga in i stället.','Email not confirmed':'Bekräfta e-posten först. Kolla inkorgen.'};
const say=e=>{const m=e&&e.message||'';return new Error(T[m]||(/at least \d+ char/i.test(m)?'Lösenordet är för kort. Använd minst 8 tecken.':/fetch|network/i.test(m)?'Ingen kontakt med servern. Kolla nätet och försök igen.':/^[A-ZÅÄÖ][^{}]*[a-zåäö]/.test(m)&&/[åäö]|inte|kan/.test(m)?m:'Något gick fel. Försök igen.'))};
async function real(){const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');const sb=createClient(SUPABASE_URL,SUPABASE_KEY);
 const ok=({data,error})=>{if(error){const e=say(error);if(/KONFLIKT/.test(error.message))e.conflict=true;throw e}return data};const rpc=(n,a)=>sb.rpc(n,a).then(ok);
 const row=(r,me)=>({id:r.id,trip:normalize(r.data),rev:r.rev,owner:r.owner&&r.owner.name||'',ownerId:r.owner_id,updated:r.updated_at,shared:r.shared,mine:r.owner_id===me});
 const COLS='id,owner_id,data,rev,shared,updated_at,owner:profiles!trips_owner_id_fkey(name)';let ME=null;
 const st={async me(){const {data}=await sb.auth.getSession();if(!data.session)return ME=null;const u=data.session.user;const {data:p}=await sb.from('profiles').select('name').eq('id',u.id).maybeSingle();return ME={id:u.id,email:u.email,name:p&&p.name||u.email}},
  signIn:(email,password)=>sb.auth.signInWithPassword({email,password}).then(ok),
  async signUp(name,email,password){const d=ok(await sb.auth.signUp({email,password,options:{data:{name}}}));if(!d.session)throw new Error('Kontot är skapat. Bekräfta via mejlet du fick och logga in sedan.')},
  signOut:()=>sb.auth.signOut({scope:'local'}),
  async list(){const d=ok(await sb.from('trips').select(COLS).order('updated_at',{ascending:false}));const m=ok(await sb.from('members').select('trip_id,role').eq('user_id',ME.id));const role=Object.fromEntries(m.map(x=>[x.trip_id,x.role]));const out=[];d.forEach(r=>{try{const x=row(r,ME.id);x.role=x.mine?'owner':role[r.id]||'follower';out.push(x)}catch(e){console.warn('Resa kunde inte läsas',r.id)}});return out},
  async get(id){const d=ok(await sb.from('trips').select(COLS).eq('id',id).maybeSingle());if(!d)return null;const x=row(d,ME&&ME.id);x.role=await rpc('trip_role',{t:id});return x},
  async byToken(k){const d=await rpc('trip_by_token',{k});return d&&{id:d.id,trip:normalize(d.data),rev:d.rev,owner:d.owner,role:d.role}},
  create:t=>rpc('create_trip',{d:t}),save:(id,t,rev,note)=>rpc('save_trip',{t:id,d:t,base:rev,note:note||''}),
  async undo(id){const r=await rpc('undo_trip',{t:id});return {trip:normalize(r.data),rev:r.rev}},remove:id=>rpc('delete_trip',{t:id}),
  share:(id,on)=>rpc('share_trip',{t:id,turn_on:on}),follow:k=>rpc('follow_trip',{k}),unfollow:id=>rpc('unfollow_trip',{t:id}),
  async members(id){return ok(await sb.from('members').select('user_id,role,who:profiles(name)').eq('trip_id',id)).map(m=>({id:m.user_id,role:m.role,name:m.who&&m.who.name||'Okänd'}))},setMember:(id,u,r)=>rpc('set_member',{t:id,u,r}),
  async messages(id){return ok(await sb.from('chat_messages').select('role,body').eq('trip_id',id).order('id',{ascending:false}).limit(20)).reverse()},
  async fn(body){const {data,error}=await sb.functions.invoke('chat',{body});if(error){let j={};try{j=await error.context.json()}catch(e){}const x=new Error(j.error||'Chatten svarar inte just nu. Försök igen om en stund.');x.reload=j.reload!==false;throw x}return data},
  async chat(id,message){const d=await st.fn({trip_id:id,message});return {...d,trip:normalize(d.trip)}},
  ideas:(id,stop,wish,seen)=>st.fn({trip_id:id,mode:'ideas',stop,message:wish||'',seen}),queries:id=>st.fn({trip_id:id,mode:'queries'}).then(d=>d.q),
  async posts(id){return ok(await sb.from('posts').select('id,trip_id,place,lat,lon,body,photos,day,created_at').eq('trip_id',id).order('created_at',{ascending:false}).limit(500)).map(num)},
  async latest(){return ok(await sb.from('posts').select('trip_id,place,photos,day,created_at').order('created_at',{ascending:false}).limit(200))},
  postsByToken:k=>rpc('posts_by_token',{k}).then(d=>d.map(num)),
  async upload(id,blob){const p=id+'/'+crypto.randomUUID()+'.jpg';const {error}=await sb.storage.from('resebilder').upload(p,blob,{contentType:'image/jpeg',cacheControl:'31536000'});if(error)throw new Error('Bilden kunde inte laddas upp. Kolla nätet och försök igen.');return p},
  addPost:(id,p)=>rpc('add_post',{t:id,p}),async delPost(i){const f=await rpc('delete_post',{i});if(f&&f.length)await sb.storage.from('resebilder').remove(f)},
  url:p=>SUPABASE_URL+'/storage/v1/object/public/resebilder/'+p};return st}
const num=p=>({...p,lat:+p.lat,lon:+p.lon});
// ---------- provläge ----------
async function demo(){const K='resor-prov',rd=()=>{try{return JSON.parse(localStorage.getItem(K))}catch(e){return null}},wr=d=>localStorage.setItem(K,JSON.stringify(d));
 if(!rd()){const th=await (await fetch('data/thailand.json')).json();let jp=newTrip({title:'Japan',start:'2027-04-01',end:'2027-04-15'});
  jp=apply(jp,'add_stops',{stops:[{name:'Tokyo',lat:35.68,lon:139.76,nights:5,hand:'Neon och nudlar',lead:'Vi börjar i storstaden och låter jetlagen styra.'},{name:'Kyoto',lat:35.01,lon:135.77,nights:5,hand:'Tempel i gryningen',lead:'Gamla stan, bambuskogen och körsbärsblom.'},{name:'Osaka',lat:34.69,lon:135.5,nights:2,hand:'Ät tills ni stupar',lead:'Gatumat längs kanalen innan flyget hem.'}]}).trip;
  wr({t:{prov1:{trip:th,rev:1,role:'owner',owner:'Du',h:[],m:[],at:2},prov2:{trip:jp,rev:1,role:'follower',owner:'Exempel',h:[],m:[],at:1}}})}
 const mod=f=>{const d=rd(),r=f(d);wr(d);return r},one=(d,id)=>{if(!d.t[id])throw new Error('Hittar inte resan.');return d.t[id]};const view=(id,x)=>({id,trip:normalize(x.trip),rev:x.rev,role:x.role,mine:x.role==='owner',owner:x.owner,shared:false});
 const off=async()=>{throw new Error('Det här fungerar när konton är påkopplade.')};
 return {me:async()=>({id:'prov',name:'Provläge',email:''}),signIn:off,signUp:off,signOut:async()=>{localStorage.removeItem(K)},list:async()=>Object.entries(rd().t).sort((a,b)=>b[1].at-a[1].at).map(([i,x])=>view(i,x)),get:async id=>{const x=rd().t[id];return x?view(id,x):null},byToken:async()=>null,
  create:async t=>mod(d=>{const id='prov'+Date.now();d.t[id]={trip:t,rev:1,role:'owner',owner:'Du',h:[],m:[],at:Date.now()};return id}),
  save:async(id,t)=>mod(d=>{const x=one(d,id);x.h.push(x.trip);x.h=x.h.slice(-20);x.trip=t;x.at=Date.now();return ++x.rev}),undo:async id=>mod(d=>{const x=one(d,id);if(!x.h.length)throw new Error('Det finns inget att ångra');x.trip=x.h.pop();return {trip:normalize(x.trip),rev:++x.rev}}),
  remove:async id=>mod(d=>{delete d.t[id]}),unfollow:async id=>mod(d=>{delete d.t[id]}),share:off,follow:off,members:async()=>[],setMember:off,messages:async()=>[],chat:off,ideas:off,queries:off,posts:async id=>(rd().posts||[]).filter(p=>p.trip_id===id).reverse(),latest:async()=>(rd().posts||[]).slice().reverse(),postsByToken:async()=>[],
  upload:async(id,b)=>new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(f.result);f.onerror=j;f.readAsDataURL(b)}),addPost:async(id,p)=>mod(d=>{(d.posts=d.posts||[]).push({...p,id:'p'+Date.now(),trip_id:id,created_at:new Date().toISOString()})}),delPost:async i=>mod(d=>{d.posts=d.posts.filter(p=>p.id!==i)}),url:p=>p}}
export const store=await (DEMO?demo():real());
