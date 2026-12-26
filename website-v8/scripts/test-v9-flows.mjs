// Exercise the actual compiled Worker, generated pages and the full ordered migration set.
// All requests are in memory. The test does not connect to a deployment, email or WhatsApp.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const file=path=>readFileSync(new URL(path,root));
const worker=(await import('data:text/javascript;base64,'+file('dist/server/index.js').toString('base64'))).default;
const origin='https://example.org';
const editor='editor',owner='owner',anon='';
const posts='/api/studio/posts', article='/blog/test-story/', slug='test-story';
const events='/api/studio/events', workshop='/events/family-money/';
const admin='/api/studio/comments', comments='/api/comments?slug='+slug;

function fixture(t){
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 for(const migration of readdirSync(new URL('drizzle/',root)).filter(n=>n.endsWith('.sql')).sort()){
   sql.exec(file('drizzle/'+migration).toString());
 }
 const env={INBOX_OWNER:'owner@example.invalid',CMS_EDITORS:'editor@example.invalid, publisher@example.invalid',CMS_PUBLISHERS:' Publisher@example.invalid ',DB:{
   async batch(items){return Promise.all(items.map(item=>item.all()))},
   prepare(query){
     const statement=sql.prepare(query);
     const bind=(...values)=>{
       const params=values.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v);
       return {
         run:()=>({success:true,meta:statement.run(...params)}),
         first:()=>statement.get(...params),
         all:()=>({success:true,results:statement.all(...params)})
       };
     };
     return {bind,...bind()};
   }
 }};
 async function hit(path,role=anon,data=null,expected=200){
   const headers={Origin:origin};
   if(role){
     headers['oai-authenticated-user-email']=role+'@example.invalid';
     headers['oai-authenticated-user-id']=role;
   }
   let body;
   if(data instanceof Uint8Array){headers['Content-Type']='image/webp';body=data}
   else if(data instanceof URLSearchParams)body=data;
   else if(data!==null){headers['Content-Type']='application/json';body=JSON.stringify(data)}
   const result=await worker.fetch(new Request(origin+path,{headers,method:body?'POST':'GET',body}),env);
   if(result.status!==expected)assert.fail([role||'visitor',path,'expected',expected,'received',result.status,(await result.text()).slice(0,240)].join(' '));
   return result;
 }
 const preview=async path=>{
   await hit(path+'?studio=draft',anon,null,403);
   const response=await hit(path+'?studio=draft',editor);
   assert.match(response.headers.get('cache-control'),/no-store/);
   const page=await response.text();
   assert.doesNotMatch(page,/\/measure\.js|\/discussion\.js/);
   return page;
 };
 const track=(path,status)=>hit('/api/measure',anon,{consent:true,visit:crypto.randomUUID(),source:'instagram',action:'views',path},status);
 const upload=async()=>{
   const image=file('src/assets/balla-financial.webp');
   const {src}=await (await hit('/api/studio/image',editor,image,201)).json();
   await hit(src,anon,null,404);
   assert.deepEqual(Buffer.from(await (await hit(src,editor)).arrayBuffer()),image);
   return src;
 };
 const save=async(src="/assets/desk.jpg")=>{
   const post={title:'Balla DK test feature',category:'Money',description:'Review spending.',action:'financial',cover:src,alt:src?'A portrait':'',blocks:[{type:'p',runs:[{text:'My sample text',bold:true}]}]};
   await hit(posts,editor,{slug,action:'save',revision:0,post});
 };
 const publish=()=>hit(posts,owner,{slug,action:'publish',revision:1});
 return {hit,preview,track,upload,save,publish};
}

test('Private Studio and visitor pages remain separate in the compiled site',async t=>{
 const {hit,preview}=fixture(t);
 for(const path of ['/studio/','/api/studio/library',posts,events,admin,'/api/studio/insights','/inbox/']){
   await hit(path,anon,null,403);
 }
 await hit('/inbox/',editor,null,403);
 await preview('/');
 assert.match(await (await hit('/studio/',owner)).text(),/\/publisher\.js/);
 const page=await (await hit('/blog/monthly-money-review/')).text();
 for(const label of ['/discussion.js','/measure.js','Share this article','Join the conversation'])assert.ok(page.includes(label),label);
});

test('Publishing and withdrawing an article updates the feed, photo access, comments and analytics together',async t=>{
 const {hit,preview,upload,save,publish,track}=fixture(t);
 const src=await upload();
 await hit('/api/studio/library',editor,{src,caption:'Sample portrait',favourite:true});
 const library=await (await hit('/api/studio/library',editor)).json();
 assert.equal(library.items[0].caption,'Sample portrait');
 await save(src);
 await hit(article,anon,null,404);
 await hit(comments,anon,null,404);
 await hit(src,anon,null,404);
 await track(article,400);
 assert.ok((await preview(article)).includes(src));
 await hit(posts,editor,{slug,revision:1,action:'publish'},403);
 await publish();
 const page=await (await hit(article)).text();
 for(const label of ['/discussion.js','/measure.js','Share this article','Join the conversation','<strong>My sample text</strong>',src])assert.ok(page.includes(label),label);
 await hit(src);
 await track(article,200);
 await hit(comments);
 for(const path of ['/','/blog/','/sitemap.xml'])assert.ok((await (await hit(path)).text()).includes(article),path);
 await hit(posts,owner,{slug,revision:2,action:'unpublish'});
 for(const path of [article,src,comments])await hit(path,anon,null,404);
 await track(article,400);
 for(const path of ['/','/blog/','/sitemap.xml'])assert.ok(!(await (await hit(path)).text()).includes(article),path);
});

test('Consent, pending comments, suggested replies and owner moderation control public visibility',async t=>{
 const {hit,save,publish}=fixture(t);
 await save();await publish();
 const entry={nickname:'Aina',comment:'Which step comes first?',website:'',consent:true};
 await hit(comments,anon,{...entry,consent:false},400);
 await hit(comments,anon,{...entry,comment:'Contact visitor@example.org.'},400);
 await hit(comments,anon,entry,201);
 await hit(comments,anon,entry,429);
 const visible=async()=> (await (await hit(comments)).json()).rows;
 assert.deepEqual(await visible(),[]);
 const queue=await (await hit(admin+'?filter=pending',editor)).json();
 assert.deepEqual(queue.counts,{pending:1,published:0,hidden:0});
 const {id,revision}=queue.rows[0];
 const reply='Start with cash flow.';
 await hit(admin,editor,{id,revision,action:'publish',reply},403);
 await hit(admin,editor,{id,revision,action:'suggest',reply});
 assert.deepEqual(await visible(),[]);
 assert.equal((await (await hit(admin,owner)).json()).rows[0].suggestion,reply);
 await hit(admin,owner,{id,revision,action:'publish',reply},409);
 await hit(admin,owner,{id,revision:revision+1,action:'publish',reply});
 const rows=await visible();
 assert.equal(rows.length,1);
 assert.equal(rows[0].reply,reply);
 assert.deepEqual(Object.keys(rows[0]).sort(),['comment','created_at','nickname','reply']);
 await hit(admin,owner,{id,revision:revision+2,action:'hide'});
 assert.deepEqual(await visible(),[]);
 assert.equal((await (await hit(admin+'?filter=hidden',owner)).json()).counts.hidden,1);
 await hit(admin,editor,{id,revision:revision+3,action:'delete'},403);
 await hit(admin,owner,{id,revision:revision+3,action:'delete'});
 assert.deepEqual((await (await hit(admin,owner)).json()).counts,{pending:0,published:0,hidden:0});
});

test('Workshop preview, promotion and bookings coexist with published posts without exposing guest details',async t=>{
 const {hit,preview,track,upload,save,publish}=fixture(t);
 await save();await publish();
 const image=await upload();
 const draft={title:'Family & money',start:'2098-03-20T10:00',end:'2098-03-20T12:15',show:'',format:'Workshop',summary:'Our session',location:'JB',
   agenda:'Part 1\nPart 2',image,alt:'Balla DK',style:'spotlight',placements:['/','/blog/'],mode:'internal',capacity:1,waitlist:true};
 await hit(events,editor,{action:'save',draft,slug:'family-money'});
 await hit(workshop,anon,null,404);
 await hit(image,anon,null,404);
 assert.match(await preview(workshop),/Private draft preview/);
 await hit(events,owner,{action:'publish',id:1,revision:1});
 await hit(image);
 const page=await (await hit(workshop)).text();
 assert.match(page,/Book my place/);
 assert.match(page,/\/measure\.js/);
 await track(workshop,200);
 assert.match(await (await hit('/events/')).text(),/Family &amp; money/);
 assert.match(await (await hit(workshop+'calendar.ics')).text(),/DTSTART:20980320T020000Z/);
 for(const path of ['/','/blog/','/sitemap.xml']){
   const body=await (await hit(path)).text();
   assert.ok(body.includes(article)&&body.includes(workshop),path);
   if(path!=='/sitemap.xml')assert.match(body,/ev-spotlight/);
 }
 const book=async email=>(await hit(workshop+'rsvp',anon,new URLSearchParams({name:'Visitor',email,consent:'yes',website:'',source:'facebook'}),201)).text();
 assert.match(await book('guest@example.org'),/place is confirmed/);
 assert.match(await book('guest2@example.org'),/on the waiting list/);
 await hit(events+'?guests=1',editor,null,403);
 assert.doesNotMatch(await (await hit(events,editor)).text(),/guest@|guest2@/);
 const {guests}=await (await hit(events+'?guests=1',owner)).json();
 assert.deepEqual(guests.map(g=>g.status).sort(),['confirmed','waitlist']);
 await hit(events,owner,{action:'unpublish',id:1,revision:2});
 await hit(image,anon,null,404);
 for(const path of ['/','/blog/','/sitemap.xml']){
   const body=await (await hit(path)).text();
   assert.ok(body.includes(article)&&!body.includes(workshop),path);
 }
});

test('A publisher can release and withdraw content but never reaches leads, guests or the inbox',async t=>{
 const {hit,save}=fixture(t);
 const publisher='publisher';
 const pages='/api/studio/content';
 await save();
 await hit(posts,publisher,{slug,action:'publish',revision:1});
 await hit(article);
 await hit(comments,anon,{nickname:'Aina',comment:'Which step comes first?',website:'',consent:true},201);
 const {id,revision}=(await (await hit(admin+'?filter=pending',publisher)).json()).rows[0];
 await hit(admin,publisher,{id,revision,action:'publish',reply:'Start with cash flow.'});
 assert.equal((await (await hit(comments)).json()).rows.length,1);
 const draft={title:'Family & money',start:'2098-03-20T10:00',end:'2098-03-20T12:15',show:'',format:'Workshop',summary:'Our session',location:'JB',
   agenda:'Part 1',image:'',alt:'',style:'spotlight',placements:['/'],mode:'internal',capacity:1,waitlist:true};
 await hit(events,publisher,{action:'save',draft,slug:'family-money'});
 await hit(events,publisher,{action:'publish',id:1,revision:1});
 await hit(workshop+'rsvp',anon,new URLSearchParams({name:'Visitor',email:'guest@example.org',consent:'yes',website:'',source:'facebook'}),201);
 await hit(events+'?guests=1',publisher,null,403);
 await hit(events,publisher,{action:'attendance',id:1,guest:1,from:'confirmed',to:'cancelled'},403);
 assert.equal((await (await hit(events+'?guests=1',owner)).json()).guests[0].status,'confirmed');
 assert.doesNotMatch(await (await hit(events,publisher)).text(),/guest@/);
 await hit(events,publisher,{action:'unpublish',id:1,revision:2});
 await hit(workshop,anon,null,404);
 await hit(posts,publisher,{slug,action:'unpublish',revision:2});
 await hit(article,anon,null,404);
 await hit('/api/studio/insights',publisher);
 await hit('/api/studio/insights/leads',publisher,{action:'list'},403);
 await hit('/inbox/',publisher,null,403);
 const state=await (await hit(pages,publisher)).json();
 assert.equal(state.role,'publisher');
});
