// Node 24, isolated SQLite with the same D1 migrations as preview.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {inbox} from '../src/inbox.mjs';

const origin='https://mentor.example';
const id='oai-authenticated-user-id';
const email='oai-authenticated-user-email';
const owner='owner@example.invalid';
function fixture(t) {
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for(const file of ['0000_enquiries.sql','0001_resource.sql','0002_whatsapp.sql','0004_email.sql']) {
    db.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
  }
  const insert=db.prepare("INSERT INTO enquiries (name,email,path,resource,source,consent_scope,requested_at) VALUES (?,?,?,?,?,'one_email_follow_up_v1',?)");
  insert.run('First','first@example.org','career','rise','direct','2026-06-30 16:01:00');
  insert.run('Second','second+lead@example.org','financial','insurance-gap','tiktok','2026-07-01 10:05:00');
  insert.run('Done','done@example.org','financial','education','youtube','2026-05-03 09:00:00');
  db.exec("UPDATE enquiries SET contacted_at='2026-05-04 08:00:00' WHERE id=3");
  return {db,insert,INBOX_OWNER:owner,DB:{prepare(sql){
    const stmt=db.prepare(sql);
    return {bind:(...args)=>({
      all:async()=>({success:true,results:stmt.all(...args)}),
      run:async()=>({success:true,meta:stmt.run(...args)})
    })};
  }}};
}
function visit(env,query='',options={}) {
  const {method='GET',body,headers={}}=options;
  const h=new Headers({[id]:'test-user',[email]:owner,Origin:origin,
    'Content-Type':'application/x-www-form-urlencoded','Sec-Fetch-Site':'same-origin'});
  for(const [name,value] of Object.entries(headers)) {
    if(value===null) h.delete(name);
    else h.set(name,value);
  }
  return inbox(new Request(origin+'/inbox/'+query,{method,body,headers:h,duplex:'half'}),env);
}
function post(env,body='id=1',headers={},query='') {
  return visit(env,query,{method:'POST',body,headers});
}
function privateResponse(response,status) {
  assert.equal(response.status,status);
  assert.match(response.headers.get('cache-control'),/no-store/);
  assert.match(response.headers.get('x-robots-tag'),/noindex/);
  // no-referrer makes browsers send Origin: null on the inbox's native forms, which the origin check rejects.
  assert.equal(response.headers.get('referrer-policy'),'same-origin');
  assert.equal(response.headers.get('access-control-allow-origin'),null);
  assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/);
}
test('every method requires both trusted platform headers and a configured matching owner', async()=>{
  let calls=0;
  for(const [configured,headers] of [
    [undefined,{}],['',{}],[owner,{[id]:null}],[owner,{[email]:null}],
    [owner,{[email]:'other@example.invalid'}],[owner,{[email]:owner+',someone@example.invalid'}],
    [owner,{[email]:null,'X-Forwarded-Email':owner}],[owner,{[id]:'one,two'}]
  ]) {
    const env={INBOX_OWNER:configured,DB:{prepare(){calls++;throw Error('Unexpected access')}}};
    for(const method of ['GET','HEAD','POST','DELETE']) {
      const response=await visit(env,'?filter=replied',{method,headers,body:method==='POST'?'id=1':undefined});
      privateResponse(response,403);
      assert.doesNotMatch(await response.text(),/example|First|Second/);
    }
  }
  assert.equal(calls,0);
});
test('renders private pending requests newest first with resource, channel and Malaysian time',async t=>{
  const env=fixture(t);
  const response=await visit(env,'',{headers:{[email]:owner.toUpperCase()}});
  privateResponse(response,200);
  const html=await response.text();
  assert.ok(html.includes('First') && html.indexOf('Second')<html.indexOf('First'));
  assert.doesNotMatch(html,/done@example|<script/i);
  assert.match(html,/mailto:second%2Blead@example.org/);
  assert.match(html,/Financial · Insurance gap/);
  assert.match(html,/TikTok/);
  assert.match(html,/Career · R.I.S.E.™ Scorecard/);
  assert.match(html,/datetime="2026-06-30T16:01:00.000Z">1 Jul 2026,? 12:01\s?am/i);
  assert.match(html,/aria-current="page">Pending/);
  const head=await visit(env,'',{method:'HEAD'});
  privateResponse(head,200);
  assert.equal(await head.text(),'');
  privateResponse(await visit(env,'',{method:'DELETE'}),405);
});
test('filters isolate each pending track and the replied history',async t=>{
  const env=fixture(t);
  for (const [filter,address] of [['career','first'],['financial','second+lead'],['replied','done']]) {
    const html=await (await visit(env,'?filter='+filter)).text();
    assert.equal(html.match(/<article>/g)?.length,1);
    assert.ok(html.includes(address+'@example.org'));
    assert.equal(html.includes('<form'),filter!=='replied');
    if(filter==='replied')assert.match(html,/Replied <time/);
  }
  for(const q of ['?filter=constructor','?filter=all','?page=0','?page=1.2','?page=99999999']) {
    privateResponse(await visit(env,q),400);
  }
});
test('reply action accepts one same-origin id, redirects and preserves the first timestamp',async t=>{
  const env=fixture(t);
  const response=await post(env,'id=1',{},'?filter=career');
  privateResponse(response,303);
  assert.equal(response.headers.get('location'),'/inbox/?filter=career');
  assert.doesNotMatch(await (await visit(env)).text(),/first@example/);
  assert.match(await (await visit(env,'?filter=replied')).text(),/first@example/);
  privateResponse(await post(env,'id=3'),409);
  assert.equal(env.db.prepare('SELECT contacted_at FROM enquiries WHERE id=3').get().contacted_at,'2026-05-04 08:00:00');
  privateResponse(await post(env,'id=123'),409);
});
test('invalid submissions, oversized bodies and cross-site attempts cannot update requests',async t=>{
  const env=fixture(t);
  for(const h of [{Origin:null},{Origin:'null'},{Origin:origin+'.invalid'},{'Sec-Fetch-Site':'same-site'}]) {
    privateResponse(await post(env,'id=1',h),403);
  }
  for(const raw of ['','id=','id=-1','id=0','id=01','id=1&id=2','id=1&','id=9999999999999999','id=1 OR 1','id=1\n']) {
    privateResponse(await post(env,raw),400);
  }
  privateResponse(await post(env,'id=1',{'Content-Type':'text/plain'}),415);
  privateResponse(await post(env,'id=1',{'Content-Length':'150'}),413);
  privateResponse(await post(env,'id='+'1'.repeat(128),{'Content-Length':'4'}),413);
  assert.equal(env.db.prepare('SELECT COUNT(*) AS n FROM enquiries WHERE contacted_at IS NULL').get().n,2);
});
test('names and mailto addresses stay inert, and a second page retains the active filter',async t=>{
  const env=fixture(t);
  for(let i=0;i<50;i++)env.insert.run('Reader','reader'+i+'@example.org','career','rise','other','2026-07-02 12:00:00');
  env.insert.run('<b>Test</b>',"a?bcc=someone@example.org",'career','rise','other','2026-07-02 12:00:00');
  const first=await (await visit(env,'?filter=career')).text();
  assert.doesNotMatch(first,/<b>Test|mailto:a\?/);
  assert.match(first,/&lt;b&gt;Test/);
  assert.match(first,/mailto:a%3Fbcc%3Dsomeone@example.org/);
  assert.match(first,/filter=career&amp;page=2/);
  assert.equal(first.match(/<article>/g).length,50);
  const second=await (await visit(env,'?filter=career&page=2')).text();
  assert.equal(second.match(/<article>/g).length,2);
  assert.match(second,/Newer requests/);
  assert.doesNotMatch(second,/Older requests/);
});
test('store failures do not disclose internals or report success',async()=>{
  const env={INBOX_OWNER:owner,DB:{prepare(){throw Error('database failure for first@example.org')}}};
  for(const response of [await visit(env),await post(env)]) {
    privateResponse(response,503);
    assert.doesNotMatch(await response.text(),/database|example.org/);
  }
});

test('The labelled dry runs stay visible separately and cannot be accidentally marked replied',async t=>{
 const env=fixture(t);
 env.insert.run('TEST Aina','balladk-financial-test@example.invalid','financial','rise','instagram','2026-12-25 15:29:57');
 env.insert.run('TEST Kumar','balladk-career-test@example.invalid','career','rise','tiktok','2026-12-25 15:29:58');
 const list=await (await visit(env,'?filter=tests')).text();
 assert.match(list,/TEST Aina/); assert.match(list,/TEST Kumar/);
 assert.doesNotMatch(list,/mailto:|<form|first@example/);
 for(const filter of ['pending','career','financial','replied']){
   assert.doesNotMatch(await (await visit(env,'?filter='+filter)).text(),/TEST Aina|TEST Kumar/);
 }
 assert.equal((await post(env,'id=4')).status,409);
});

test('WhatsApp and email IDs never overlap in actions, and phone, score and status are private',async t=>{
 const env=fixture(t);
 env.db.prepare("INSERT INTO rise_whatsapp (name,phone,path,source,score,status,consent_scope) VALUES ('Visitor','+447700900111','career','youtube',0,'stored','one_whatsapp_follow_up_with_score_v1')").run();
 const page=async query=> (await visit(env,query)).text();
 for(const query of ['','?filter=career','?filter=whatsapp']){
  const html=await page(query);
  assert.match(html,/Join my team · 0\/100/); assert.match(html,/wa\.me\/447700900111/);
  assert.match(html,/name="wa" value="1"/); assert.match(html,/Saved to inbox only/);
 }
 for(const query of ['?filter=financial','?filter=tests','?filter=replied']) assert.doesNotMatch(await page(query),/447700900111/);
 privateResponse(await post(env,'id=1',{},'?filter=whatsapp'),400);
 privateResponse(await post(env,'wa=1',{},'?filter=whatsapp'),303);
 assert.match(await page('?filter=replied'),/447700900111/);
 assert.doesNotMatch(await page(''),/447700900111/);
 assert.match(await page(''),/first@example/);
 privateResponse(await post(env,'wa=1'),409);
});

test('Checklists are segregated from enquiries, explicit consent stays scoped and no uncertain resend is offered',async t=>{
 const env=fixture(t);
 const add=env.db.prepare("INSERT INTO email_guides(name,email,path,resource,source,consent_scope,status) VALUES(?,?,'financial',?,'facebook','one_email_guide_v1',?)");
 add.run('Reader','reader@example.org','income-growth','stored');
 add.run('Unknown','uncertain@example.org','cash-flow','uncertain');
 env.db.exec("UPDATE enquiries SET new_tool='cash-flow' WHERE id=2");
 const guides=await (await visit(env,'?filter=guides')).text();
 assert.match(guides,/Draft the requested checklist/);
 assert.match(guides,/extra income checklist/);
 assert.match(guides,/Check Resend/);
 assert.doesNotMatch(guides,/mailto:uncertain|first@example/);
 const pending=await (await visit(env)).text();
 assert.match(pending,/Cash flow and savings/);
 assert.doesNotMatch(pending,/reader@example|uncertain@example/);
 privateResponse(await post(env,'guide=1'),400);
 privateResponse(await post(env,'id=1',{},'?filter=guides'),400);
 privateResponse(await post(env,'guide=1',{},'?filter=guides'),303);
 privateResponse(await post(env,'guide=1',{},'?filter=guides'),409);
 const sent=await (await visit(env,'?filter=sent')).text();
 assert.match(sent,/reader@example/);
 assert.doesNotMatch(sent,/mailto:|uncertain@example/);
 assert.match(await (await visit(env)).text(),/first@example/);
});
test('Owner can test exactly two fixed WhatsApp examples without collecting, sending to leads or allowing visitor overrides',async t=>{
 const env=fixture(t),messages=[];
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   const b=JSON.parse(opts.body);messages.push([b.to,...b.template.components[0].parameters.map(p=>p.text)]);
   return Response.json({messages:[{id:'wamid.stub'}]});
 });
 const test=(data,headers={})=>post(env,data,headers,'test');
 privateResponse(await test('test=career'),503);
 Object.assign(env,{WHATSAPP_OWNER_NUMBER:'+12025550111',WHATSAPP_PHONE_NUMBER_ID:'4321',WHATSAPP_ACCESS_TOKEN:'demo',WHATSAPP_TEMPLATE_NAME:'example',WHATSAPP_TEMPLATE_LANG:'en_US',WHATSAPP_GRAPH_VERSION:'v25.0'});
 privateResponse(await test('test=career',{[email]:'editor@example.invalid'}),403);
 privateResponse(await test('test=career',{Origin:'https://other.invalid'}),403);
 privateResponse(await test('test=career&to=123'),400);
 for(const path of ['financial','career']){
   const result=await test('test='+path);
   privateResponse(result,303);
   assert.match(result.headers.get('Location'),/state=accepted/);
 }
 assert.deepEqual(messages,[['12025550111','TEST Aina','+447700900123','66','Financial advice'],['12025550111','TEST Kumar','+447700900124','74','Join my team']]);
 assert.equal(env.db.prepare('SELECT count(*) AS n FROM rise_whatsapp').get().n,0);
});

test('Owner tests use private email settings and create no requests',async t=>{
 const env={...fixture(t),RESEND_API_KEY:'mock',EMAIL_FROM:'hello@example.org',EMAIL_OWNER:'owner@example.org'};
 const calls=[];
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   assert.equal(url,'https://api.resend.com/emails');
   calls.push(JSON.parse(opts.body));return Response.json({id:'mock'});
 });
 const ui=await (await visit(env,'')).text();
 assert.match(ui,/Callbacks · Email alerts/);
 for(const path of ['financial','career'])privateResponse(await post(env,'test='+path,{},'test'),303);
 assert.equal(calls.length,2);
 for(const msg of calls){
   assert.deepEqual(msg.to,['owner@example.org']);
   assert.match(msg.subject,/^TEST/);
   assert.doesNotMatch(msg.text,/Kumar|Aina|447700/);
 }
 assert.equal(env.db.prepare('SELECT count(*) AS n FROM rise_whatsapp').get().n,0);
});

test('Inbox staff can read and mark replied, but owner actions and Studio links stay private',async t=>{
  const env={...fixture(t),INBOX_STAFF:' Staff@example.invalid, second@example.invalid ',RESEND_API_KEY:'x',EMAIL_FROM:'x'};
  const as={[email]:'staff@example.invalid'};
  const page=await visit(env,'',{headers:as});
  privateResponse(page,200);
  const html=await page.text();
  assert.match(html,/first@example.org/);
  assert.doesNotMatch(html,/\/studio\/|\/inbox\/test|Test my notifications/);
  privateResponse(await post(env,'id=1',{...as,Origin:'https://other.invalid'}),403);
  privateResponse(await post(env,'id=1',as),303);
  privateResponse(await visit(env,'',{headers:{[email]:'second@example.invalid'}}),200);
  const both=await (await visit({...env,CMS_EDITORS:'staff@example.invalid'},'',{headers:as})).text();
  assert.match(both,/href="\/studio\/"/);
  assert.doesNotMatch(both,/studio\/#leads|Test my notifications/);
  const dryRun=await inbox(new Request(origin+'/inbox/test',{method:'POST',body:'test=career',headers:{
    [id]:'test-user',...as,Origin:origin,'Content-Type':'application/x-www-form-urlencoded'}}),env);
  privateResponse(dryRun,403);
  const own=await visit(env);
  privateResponse(own,200);
  assert.match(await own.text(),/href="\/studio\/"[^]*Test my notifications/);
  for(const who of ['other@example.invalid','staff@example.invalid,second@example.invalid','staff','']) {
    privateResponse(await visit(env,'',{headers:{[email]:who}}),403);
  }
  for(const list of [undefined,'',' , ','staff']) privateResponse(await visit({...env,INBOX_STAFF:list},'',{headers:as}),403);
  privateResponse(await visit({...env,INBOX_OWNER:''},'',{headers:as}),403);
});
