import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {eventDesk,eventMedia,promoteEvents} from '../src/eventdesk.mjs';
const host='https://event-test.example.org';
const api='/api/studio/events';
const root='/events/family-money/';
const published={'/blog/':['text/html','<body><header>Navigation</header><main></main><footer>Footer</footer></body>'],'/assets/desk.jpg':['image/jpeg','']};
const draft={title:'Family & money',start:'2098-03-20T10:00',end:'2098-03-20T12:15',show:'',format:'Workshop',summary:'Our session',location:'JB',agenda:'Part 1\nPart 2',image:'',alt:'',style:'spotlight',placements:['/','/blog/'],mode:'internal',capacity:1,waitlist:true};
const first={action:'save',draft,slug:'family-money'};
const publish={action:'publish',id:1,revision:1};
const guest={name:'Visitor',email:'guest@example.org',consent:'yes',website:'',source:'facebook'};
function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 for(const n of ['0003_studio','0006_events'])db.exec(readFileSync(new URL('../drizzle/'+n+'.sql',import.meta.url),'utf8'));
 const env={DB:{prepare(sql){
   const stmt=db.prepare(sql);
   return {bind(...params){return {
     first:()=>stmt.get(...params),all:()=>({results:stmt.all(...params),success:true}),
     run:()=>{const {changes,lastInsertRowid}=stmt.run(...params);return {success:true,meta:{changes,last_row_id:lastInsertRowid}}}
   }}}
 }}};
 const get=(path,role='')=>eventDesk(new Request(host+path),env,published,role);
 const act=(data,role='owner',origin=host)=>eventDesk(new Request(host+api,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)}),env,published,role);
 const book=(v={},origin=host)=>eventDesk(new Request(host+root+'rsvp',{method:'POST',headers:{Origin:origin},body:new URLSearchParams({...guest,...v})}),env,published,'');
 return {db,env,get,act,book};
}
test('Event access and independent publication, preview, edition protection and unpublish',async t=>{
 const {get,act,env}=fixture(t);
 assert.equal(await get('/unrelated'),null);
 assert.equal((await get(api)).status,403);
 assert.equal((await get(api+'?guests=1','editor')).status,403);
 assert.equal((await act(first,'owner','https://other.example')).status,403);
 assert.equal((await act(first,'')).status,403);
 assert.equal((await act(first,'editor')).status,200);
 assert.equal((await act(first,'editor')).status,409);
 assert.equal((await act(publish,'editor')).status,403);
 assert.equal((await get(root)).status,404);
 assert.equal((await get(root+'?studio=draft')).status,403);
 const preview=await (await get(root+'?studio=draft','editor')).text();
 assert.match(preview,/Private draft preview/);
 assert.doesNotMatch(preview,/<form/);
 assert.equal((await act(publish)).status,200);
 assert.equal((await act(publish)).status,409);
 assert.match(await (await get(root)).text(),/Book my place/);
 assert.match(await (await get('/events/')).text(),/Family &amp; money/);
 assert.match(await (await get(root+'calendar.ics')).text(),/DTSTART:20980320T020000Z/);
 const page='<head></head><main id="main" tabindex="-1"></main>';
 assert.match(await promoteEvents(new Request(host),env,'/',page),/ev-spotlight/);
 assert.equal(await promoteEvents(new Request(host),env,'/financial/',page),page);
 assert.match(await promoteEvents(new Request(host),env,'/sitemap.xml','<urlset></urlset>'),/\/events\/family-money\//);
 assert.equal((await act({...first,id:1,revision:2,draft:{...draft,title:'Revision two'}})).status,200);
 assert.doesNotMatch(await (await get(root)).text(),/Revision two/);
 assert.equal((await act({action:'unpublish',id:1,revision:3})).status,200);
 assert.equal((await get(root)).status,404);
});
test('Reservations require consent, allocate seats once, protect contacts and allow seat handover',async t=>{
 const {get,act,db,book}=fixture(t);
 await act(first);await act(publish);
 assert.equal((await book({},'https://other.example')).status,403);
 for(const bad of [{consent:''},{website:'filled'},{name:'<Aina>'},{email:'malformed'}])assert.equal((await book(bad)).status,400);
 assert.equal(db.prepare('SELECT count(*) AS n FROM event_signups').get().n,0);
 const results=await Promise.all([book(),book({email:'GUEST@example.org'}),book({email:'guest2@example.org'})]);
 assert.deepEqual(results.map(r=>r.status),[201,409,201]);
 assert.match(await results[0].text(),/place is confirmed/);
 assert.match(await results[2].text(),/on the waiting list/);
 const list=await (await get(api,'editor')).text();
 assert.doesNotMatch(list,/guest@|Visitor/);
 assert.equal(JSON.parse(list).events[0].waitlist,1);
 assert.equal(JSON.parse(list).events[0].confirmed,1);
 const waiting=db.prepare("SELECT id FROM event_signups WHERE status='waitlist'").get().id;
 const request={action:'attendance',id:1,from:'waitlist',guest:waiting,to:'confirmed'};
 assert.equal((await act(request,'editor')).status,403);
 assert.equal((await act(request)).status,409);
 const check={...request,guest:1,from:'confirmed',to:'checked'};
 assert.equal((await act(check)).status,200);
 assert.equal((await act(request)).status,409);
 assert.equal((await act({...check,from:'checked',to:'confirmed'})).status,200);
 assert.equal((await act({...check,to:'cancelled'})).status,200);
 assert.equal((await act(request)).status,200);
 assert.equal((await act(request)).status,409);
 const guests=(await (await get(api+'?guests=1','owner')).json()).guests;
 assert.deepEqual(guests.map(g=>g.status),['cancelled','confirmed']);
});
test('Scheduling keeps events, calendar, imagery and seats inaccessible until show time',async t=>{
 const {get,act,book,env,db}=fixture(t);
 const image='/media/'+('a'.repeat(36))+'.webp';
 const data={...draft,show:'2097-03-20T10:00',image,alt:'Chart'};
 assert.equal((await act({...first,draft:data})).status,400);
 db.prepare('INSERT INTO studio_images(src,image) VALUES (?,?)').run(image,new Uint8Array(100));
 await act({...first,draft:data});await act(publish);
 assert.equal((await get(root)).status,404);
 assert.equal((await get(root+'calendar.ics')).status,404);
 assert.equal((await book()).status,404);
 assert.equal(await eventMedia(env,image),false);
 assert.equal((await act({...first,id:1,revision:2,draft:{...data,show:'',waitlist:false}})).status,200);
 await act({...publish,revision:3});
 assert.equal(await eventMedia(env,image),true);
 assert.equal((await book()).status,201);
 assert.equal((await book({email:'second@example.org'})).status,409);
});
test('Event details are checked, escaped and can use external or WhatsApp registration',async t=>{
 const {get,act,book}=fixture(t);
 for(const extra of [{placements:['/inbox/']},{start:'2098-02-31T12:00'},{mode:'external',link:'javascript:alert(1)'},{capacity:0},{style:'unknown'},{image:'/assets/none.jpg',alt:'Unknown'}]){
   assert.equal((await act({...first,draft:{...draft,...extra}})).status,400);
 }
 const opts={...draft,mode:'external',link:'https://booking.example.org/form',image:'/assets/desk.jpg',alt:'Photo',title:'Workshop </script><img onerror="alert(1)">'};
 await act({...first,draft:opts});await act(publish);
 const page=await (await get(root)).text();
 assert.match(page,/Register with organiser/);
 assert.doesNotMatch(page,/<\/script><img/);
 assert.match(page,/&lt;img/);
 assert.equal((await book()).status,415);
 await act({...first,id:1,revision:2,draft:{...draft,mode:'whatsapp'}});
 await act({...publish,revision:3});
 assert.match(await (await get(root)).text(),/RSVP on WhatsApp/);
});

