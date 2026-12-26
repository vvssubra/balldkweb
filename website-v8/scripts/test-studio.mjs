import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {studio,customise} from '../src/studio.mjs';
const origin='https://bdk.example.invalid';
const owner='owner@example.invalid',editor='editor@example.invalid';
const base=['/','/financial/','/blog/','/career/','/blog/monthly-money-review/','/resources/','/scorecard/'];
const published=Object.fromEntries(base.map(p=>[p,['text/html',readFileSync('preview'+p+'index.html','utf8')]]));
const endpoint='/api/studio/content';
const event={title:'Money basics',summary:'Bring a pen',location:'JB',link:'',image:'',active:true,show:'',start:'2098-03-05T10:00'};
const blank=()=>({values:{},events:[]});
function env(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(readFileSync('drizzle/0003_studio.sql','utf8'));
 const env={INBOX_OWNER:owner,CMS_EDITORS:'EditOR@example.invalid, other@example.invalid',DB:{
   prepare(q){const st=db.prepare(q);return {bind(...v){
     const p=v.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x);
     return {first:async()=>st.get(...p),run:async()=>({success:true,meta:st.run(...p)})}
   }}}
 }};
 const call=(path=endpoint,email=owner,payload,extras={})=>studio(new Request(origin+path,{
   ...(payload?{method:'POST',body:typeof payload==='object'&&!ArrayBuffer.isView(payload)?JSON.stringify(payload):payload}:{}),
   headers:{'oai-authenticated-user-email':email,'oai-authenticated-user-id':email?'test-user':'',Origin:origin,'Content-Type':'application/json',...extras}
 }),env,published);
 const write=(action,revision,content,email)=>call(endpoint,email,{action,revision,content});
 const page=(path='/')=>customise(new Request(origin+path),env,path,published[path][1]);
 return {env,call,page,write};
}
test('Studio checks authenticated owner and email allowlist, rejects CSRF and stale writes',async t=>{
 const {call,write}=env(t);
 assert.equal(await call('/inbox/'),null);
 for(const who of ['','outsider@example.invalid','editor@example.invalid.fake']){
  for(const path of ['/studio/',endpoint,'/?studio=draft'])assert.equal((await call(path,who)).status,403);
 }
 const response=await call('/studio/',editor);
 assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
 assert.doesNotMatch(await response.text(),/inbox|enquiries|whatsapp/i);
 assert.equal((await call(endpoint,owner,{}, {Origin:'https://other.example.invalid'})).status,403);
 assert.equal((await call(endpoint,owner,{}, {'Sec-Fetch-Site':'cross-site'})).status,403);
 assert.equal((await call(endpoint,owner,{}, {'Content-Type':'text/plain'})).status,415);
 const before=await (await call(endpoint,editor)).json();
 assert.equal(before.role,'editor');assert.equal(before.revision,0);
 assert.equal(before.clips.length,6);
 assert.deepEqual(before.fields.filter(f=>f.field.startsWith('/bio')).map(f=>f.base.slice(0,3)),['I’m','I s','I b']);
 assert.equal((await write('save',0,blank(),editor)).status,200);
 for(const verb of ['publish','restore','discard'])assert.equal((await write(verb,1,null,editor)).status,403);
 assert.equal((await write('save',0,blank(),owner)).status,409);
 assert.equal((await write('publish',1)).status,200);
 assert.equal((await write('publish',1)).status,409);
});
test('Saved previews, escaping, template photos, articles, restore and discard preserve the live edition',async t=>{
 const {call,page,write}=env(t);
 const values={'/headline':'Kopi & money <script>','/bio0':'Profile one','/bio1':'Profile two','/bio2':'Profile three','/financial/intro':'Family budget','/blog/monthly-money-review/line0':'Our first step','/profile':{src:'/assets/portrait-financial.jpg',alt:'Quote " onerror="no'}};
 assert.equal((await write('save',0,{values,events:[]})).status,200);
 assert.equal(await page(),published['/'][1]);
 const preview=await (await call('/?studio=draft',editor)).text();
 assert.match(preview,/Draft preview/);assert.match(preview,/Kopi &amp; money &lt;script&gt;/);assert.doesNotMatch(preview,/ onerror="no"/);
 assert.equal((await write('publish',1)).status,200);
 assert.match(await page(),/<p>Profile one<\/p>\s*<p>Profile two<\/p>\s*<p>Profile three/);
 assert.match(await page('/financial/'),/Family budget/);
 assert.match(await page('/blog/monthly-money-review/'),/<h2>Our first step<\/h2>/);
 assert.equal((await write('restore',2)).status,200);
 assert.match(await page(),/Kopi &amp; money/);
 assert.equal((await write('discard',3)).status,200);
 assert.match(await (await call('/?studio=draft')).text(),/Kopi &amp; money/);
 assert.equal((await write('restore',4)).status,200);
 assert.equal((await write('publish',5)).status,200);
 assert.equal(await page(),published['/'][1]);
});
test('Only active events in their Malaysia window promote. Preview also shows hidden events.',async t=>{
 const {call,page,write}=env(t);
 const content={values:{},events:[event,{...event,title:'Event off',active:false},{...event,title:'Event future',show:'2098-03-04T09:00'},{...event,title:'Event over',start:'2001-01-02T10:00'}]};
 assert.equal((await write('save',0,content)).status,200);
 const draft=await (await call('/?studio=draft')).text();
 for(const e of content.events)assert.ok(draft.includes(e.title));
 await write('publish',1);
 for(const p of ['/','/financial/','/career/','/blog/','/resources/']){
   const html=await page(p);
   assert.match(html,/Money basics/);assert.match(html,/2098-03-05T10:00:00\+08:00/);
   assert.match(html,/RSVP on WhatsApp/);assert.doesNotMatch(html,/Event off|Event future|Event over/);
 }
 assert.doesNotMatch(await page('/scorecard/'),/Money basics/);
 content.events[0].active=false;
 await write('save',2,content);await write('publish',3);
 assert.doesNotMatch(await page(),/Money basics/);
});
test('Manually curated TikTok links, YouTube IDs, gallery order and paging stay aligned',async t=>{
 const {call,page,write}=env(t);
 const {clips}=await (await call()).json();
 const videos=[{...clips[0],url:'https://www.tiktok.com/@balla.dk/video/7321237832612269314?channel=web'},clips[1],clips[0]];
 assert.equal((await write('save',0,{...blank(),videos})).status,200);await write('publish',1);
 const html=await page();
 assert.match(html,/tiktok\.com\/@balla\.dk\/video\/7321237832612269314" data-short=""/);
 assert.equal(html.match(/aria-label="Show video /g).length,3);
 assert.equal(html.match(/data-short="/g).length,3);
 assert.ok(html.indexOf('data-short="46Oy6g-ux9M"')<html.indexOf('data-short="7iyQolDT944"'));
});
test('Disallows non-HTTPS links, invalid events, unknown media and unapproved fields',async t=>{
 const {write,call}=env(t);
 const {clips}=await (await call()).json();
 for(const change of [{link:'javascript:alert(1)'},{link:'https://good.com@bad.example'},{start:'2027-02-30T18:00'},{show:event.start},{active:1},{title:''}]){
   assert.equal((await write('save',0,{values:{},events:[{...event,...change}]})).status,400);
 }
 for(const change of [{values:{'/admin':'a'}},{videos:[]},{videos:[clips[0],clips[0]]},{videos:[{...clips[1],url:'https://youtube.com.evil.example/shorts/7iyQolDT944'}]},{values:{'/profile':{src:'/media/01234567-1234-1234-1234-123456789abc.webp',alt:'Missing'}}}]){
   assert.equal((await write('save',0,{...blank(),...change})).status,400);
 }
});
test('Uploaded images require valid binary media and remain restricted until published',async t=>{
 const {call,write,page}=env(t);
 const path='/api/studio/image',headers={'Content-Type':'image/webp'};
 assert.equal((await call(path,editor,'<svg/>',headers)).status,400);
 assert.equal((await call(path,'','test',headers)).status,403);
 const file=readFileSync('src/assets/balla-financial.webp');
 const r=await call(path,editor,file,headers);
 assert.equal(r.status,201);
 const {src}=await r.json();
 assert.equal((await call(src,'')).status,404);
 assert.equal((await call(src,editor)).status,200);
 const values={'/portrait':{src,alt:'New portrait'},'/blog/monthly-money-review/cover':{src,alt:'New blog cover'}};
 assert.equal((await write('save',0,{values,events:[]})).status,200);await write('publish',1);
 const binary=await call(src,'');
 assert.equal(binary.headers.get('content-type'),'image/webp');
 assert.deepEqual(Buffer.from(await binary.arrayBuffer()),file);
 assert.ok((await page()).includes(src));
 assert.ok((await page('/blog/')).includes(src));
 assert.ok((await page('/blog/monthly-money-review/')).includes(src));
});

