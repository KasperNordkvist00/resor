import fs from 'fs';import assert from 'assert';import {makeRouter} from '../js/route.js';import {apply,newTrip,normalize,OpError} from '../js/ops.js';
const rd=f=>JSON.parse(fs.readFileSync(new URL('../data/'+f,import.meta.url)));const R=makeRouter({airports:rd('airports.json')});
const show=r=>r.LEGS.forEach((l,i)=>l&&console.log(' ',r.STOPS[i].eye,'|',r.STOPS[i].name,'|',l.map(x=>x.m+':'+x.t+' '+x.d).join(' + ')));
const th=rd('thailand.json');let r=R.build(th);console.log('TH dagar',r.ROUTE.days,'av',r.ROUTE.max,'kr',r.ROUTE.total);show(r);assert.equal(r.ROUTE.days,19);
// alla på/av-kombinationer
for(let m=0;m<256;m++){const t=structuredClone(th);t.stops.forEach((s,i)=>{if(m>>i&1)s.on=false;else delete s.on});const q=R.build(t);assert(q.LEGS.slice(1).every(l=>l.length&&l.every(x=>x.p.length>1&&x.p.every(p=>p.every(Number.isFinite)))))}
let t=newTrip({title:'Japan',start:'2027-04-01',end:'2027-04-15'});R.build(t);
t=apply(t,'add_stops',{stops:[{name:'Tokyo',lat:35.68,lon:139.76,nights:5},{name:'Kyoto',lat:35.01,lon:135.77,nights:4},{name:'Naoshima',lat:34.46,lon:133.99,nights:2}]}).trip;
t=apply(t,'add_stops',{after:'tokyo',stops:[{name:'Hakone',lat:35.23,lon:139.1,nights:1}]}).trip;assert.deepEqual(t.stops.map(s=>s.id),['tokyo','hakone','kyoto','naoshima']);
t=apply(t,'move_stop',{stop:'Kyoto',after:'start'}).trip;t=apply(t,'move_stop',{stop:'kyoto',after:'hakone'}).trip;
t=apply(t,'set_transport',{from:'hakone',to:'kyoto',legs:[{mode:'train',title:'Shinkansen',hours:2.5,kr:900}]}).trip;
t=apply(t,'set_section',{kind:'checklist',title:'Packlista',items:['Pass']}).trip;t=apply(t,'set_section',{kind:'checklist',title:'packlista',items:['Pass','Adapter']}).trip;assert.equal(t.sections.length,1);
r=R.build(t);console.log('JP dagar',r.ROUTE.days,'av',r.ROUTE.max,r.ROUTE.total);show(r);
for(const [n,a] of [['update_stop',{stop:'narnia'}],['nope',{}],['constructor',{}],['update_trip',{end:'2020-01-01'}],['update_trip',{start:'2027-02-31'}],['add_stops',{stops:[{name:'X'}]}]])assert.throws(()=>apply(t,n,a),OpError,n);
let x=apply(t,'update_stop',{stop:'tokyo',lead:'<img src=x onerror=alert(1)>',photos:[{file:'A b.jpg',by:'<b>'},{file:'https://evil.example/x.jpg'},{file:'javascript:alert(1).jpg'}]}).trip;assert(!JSON.stringify(x).includes('<'));assert.equal(x.stops[0].photos.length,1);
assert.deepEqual(normalize(th),th);console.log('OK');
