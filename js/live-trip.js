// Gör en spelbar resa av det som faktiskt har lagts upp på vägen.
import {km} from './route.js';
export function places(posts){const out=[];[...posts].sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:a.created_at<b.created_at?-1:1).forEach(p=>{const l=out[out.length-1];if(l&&(l.place===p.place||km(l.ll,[p.lat,p.lon])<12)){l.posts.push(p);l.to=p.day}else out.push({place:p.place,ll:[p.lat,p.lon],from:p.day,to:p.day,posts:[p]})});return out}
export function liveTrip(trip,posts,url){const P=places(posts),used=new Set(),d=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
 const stops=P.map((p,i)=>{const s=trip.stops.find(s=>!used.has(s.id)&&km(s.ll,p.ll)<40);const id=s?s.id:'l'+i;used.add(id);const n=P[i+1]?d(p.from,P[i+1].from):d(p.from,p.to)+1;
  return {id,name:p.place,ll:p.ll,nights:Math.max(1,n),hand:p.posts[0].title||'',lead:p.posts.map(x=>x.body).filter(Boolean).join(' ').slice(0,400),room:0,acts:[],photos:p.posts.flatMap(x=>x.photos.map(f=>[url(f),'',x.body?x.body.slice(0,90):p.place])).slice(0,24)}});
 return {...trip,stops,food:0,buffer:0,end:null,pick:{},live:true}}
