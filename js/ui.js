import {MON} from './route.js';
export const $=id=>document.getElementById(id);
export const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const img=(n,w)=>'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(n.replace(/ /g,'_'))+'?width='+w;
export const fDay=(s,y)=>+s.slice(8,10)+' '+MON[+s.slice(5,7)-1]+(y?' '+s.slice(0,4):'');
export const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
export const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
export async function findPlace(q){const j=await (await fetch('https://photon.komoot.io/api/?limit=5&lang=en&q='+encodeURIComponent(q))).json();return (j.features||[]).map(f=>{const p=f.properties;return {name:p.name||p.city||q,sub:[p.state,p.country].filter(Boolean).join(', '),ll:[f.geometry.coordinates[1],f.geometry.coordinates[0]]}})}
// rutor som öppnas över sidan
let opener=null;export function sheet(title,html){opener=document.activeElement;$('shT').textContent=title;$('shB').innerHTML=html;$('sheet').classList.add('show');$('sheet').scrollTop=0;$('shX').focus()}
export function closeSheet(){$('sheet').classList.remove('show');if(opener&&opener.isConnected)opener.focus()}
export function initSheet(){$('shX').onclick=closeSheet;$('sheet').addEventListener('click',e=>{if(e.target===$('sheet'))closeSheet()});addEventListener('keydown',e=>{if(!$('sheet').classList.contains('show'))return;if(e.key==='Escape')closeSheet();if(e.key==='Tab'){const f=[...$('sheet').querySelectorAll('button,a[href],input,textarea,select')].filter(x=>x.offsetParent&&!x.disabled);if(!f.length)return;const i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f.at(-1).focus()}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}}})}
let tt;export function toast(t,act,fn){const e=$('toast');e.textContent=t;if(act){const b=document.createElement('button');b.type='button';b.textContent=act;b.onclick=()=>{e.classList.remove('show');fn()};e.append(' ',b)}e.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('show'),act?8000:4000)}
