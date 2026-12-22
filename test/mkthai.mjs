// gör om Thailandsresan (kod) till resdata
import fs from 'fs';import {normalize} from '../js/ops.js';
const h=fs.readFileSync('/home/claude/thailand-2027/index.html','utf8');const s=h.slice(h.indexOf('// ======== RESEDATA'),h.indexOf('// ======== SLUT RESEDATA'));
const g=new Function('localStorage','var STOPS,LEGS,MEDIA,REG;'+s+';return {P,BSTOPS,BREG,BMEDIA,IDS,DEFN,SEG,DEF,PLAN0,ACTS,PRESETS,LABELS,L,OUTB,HOMEB}')({getItem:()=>null});
const strip=l=>({...l,how:l.how&&l.how.replace(/<[^>]+>/g,'')});const {P}=g;
const stops=g.IDS.slice(1,-1).map(id=>{const i=g.IDS.indexOf(id),b=g.BSTOPS[i];return{id,name:b.name,ll:b.ll,nights:g.DEFN[id],hand:b.hand,lead:b.lead,room:g.DEF[id].room,span:g.BREG[i],photos:g.BMEDIA[i].g,acts:g.ACTS[id].map(x=>({t:x[0],kr:x[1]})),on:!g.PLAN0.off.includes(id)}});
const legs={};for(const [k,v] of Object.entries(g.SEG)){const ks=['bus','fly'].filter(x=>v[x]);legs[k]={def:Math.max(0,ks.indexOf(v.def)),opts:ks.map(x=>({ic:v.lb&&v.lb[x][0],lb:v.lb&&v.lb[x][1],legs:v[x].map(strip)}))}}
legs['start>phu']={def:0,opts:[{legs:[{...g.OUTB(),d:'avresa 29 dec, framme 30 dec',pr:''},g.L('car','Taxi till Kata',[P.hkt,[8.02,98.33],[7.90,98.35],P.kata],'ca 1–1,5 h',1.2,'ca 130–170 kr',150,{rd:1})]}]};
legs['nai>home']={def:0,opts:[{legs:[g.L('car','Taxi till flygplatsen',[P.nai,P.hkt],'ca 10 min',.2,'ca 60–100 kr',60),{...g.HOMEB(),pr:''}]}]};
const a=g.BSTOPS[0],z=g.BSTOPS.at(-1);
const t=normalize({v:1,title:'Thailand',start:'2026-12-29',end:'2027-01-17',from:{name:a.name,ll:a.ll,hand:a.hand,lead:a.lead,must:a.must},to:{name:'Arlanda',title:z.name,ll:z.ll,hand:z.hand,lead:z.lead,must:z.must,photos:g.BMEDIA.at(-1).g},people:2,food:300,buffer:5000,
 intro:'Följ med från Köpenhamn till Phuket, Koh Lanta och Krabi, upp till Chiang Mai och Bangkok och hem till Arlanda – med flyg, båt, minibuss och tåg.',fine:'Tider och priser är ungefärliga, per person och i svenska kronor. Långflygen ingår inte i summan. Kolla alltid vid bokning.',
 hero:{file:'Beach koh rok yai, Thailand - Strand (20102055926).jpg',by:'dronepicr',pos:'22% 50%'},stops,legs,labels:g.LABELS,presets:g.PRESETS,sections:[{kind:'checklist',title:'Före avresan',items:['Fyll i det digitala inresekortet TDAC','Kolla att passen gäller','Boka båten Phuket–Koh Lanta']}]});
fs.writeFileSync(new URL('../data/thailand.json',import.meta.url),JSON.stringify(t));console.log(t.stops.length,JSON.stringify(t).length);
