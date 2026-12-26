// Exercise the compiled Worker, not just the individual handlers. No external I/O.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import rise from '../src/score-engine.js';
import {resourcePages} from '../src/resources.mjs';
const root=new URL('../',import.meta.url),read=path=>readFileSync(new URL(path,root));
const worker=(await import('data:text/javascript;base64,'+read('dist/server/index.js').toString('base64'))).default;
const origin='https://example.org',leads='/api/studio/insights/leads',session='/api/studio/session',team='/api/studio/team';
function fixture(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  for(const name of readdirSync(new URL('drizzle/',root)).filter(n=>n.endsWith('.sql')).sort())sql.exec(read('drizzle/'+name).toString());
  sql.exec(read('scripts/finalize-result-indexes.sql').toString());
  const env={INBOX_OWNER:'owner@example.org',CMS_EDITORS:'marketing@example.org',INBOX_STAFF:'helper@example.org',DB:{
    batch:async items=>Promise.all(items.map(item=>item.all())),
    prepare(query){
      const stmt=sql.prepare(query);
      const bind=(...args)=>({
        all:()=>({success:true,results:stmt.all(...args)}),first:()=>stmt.get(...args),
        run:()=>{const meta=stmt.run(...args);return {success:true,meta:{...meta,last_row_id:meta.lastInsertRowid}}}
      });
      return {bind,...bind()};
    }
  }};
  async function hit(path,user='',data=null,status=200,extra={}){
    const headers={Origin:origin,'Content-Type':'application/json'};
    if(user)Object.assign(headers,{'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.org'});
    const response=await worker.fetch(new Request(origin+path,{headers:{...headers,...extra},...(data&&{method:'POST',body:JSON.stringify(data)})}),env);
    assert.equal(response.status,status,path+' as '+user+' returned '+response.status);
    if(path!=='/')assert.match(response.headers.get('cache-control'),/no-store/);
    return response;
  }
  return {hit,env,sql};
}
const financial={track:'financial',role:'employee',goal:'security',dependants:'yes'};
const career={track:'career',role:'business_owner',goal:'unit_trust',ageBand:'18_20',switchIntent:'yes'};
const sample=(profile)=>({consent:'share_report_v1',profile,answers:rise.templateAnswers(profile,'low')});
const base={website:'',source:'facebook',consent:true,name:'Sample Visitor',path:'financial'};
const email={...base,email:'sample@example.org',resource:'rise',intent:'reply'};
test('Public sign-in contains no Studio data. Scripts, accounts and API require an active identity',async t=>{
  const {hit}=fixture(t);
  const login=await (await hit('/login/')).text();
  assert.match(login,/Continue with Cloudflare Access/);
  assert.doesNotMatch(login,/owner@example|<script|measure.js/);
  assert.match(await (await hit('/')).text(),/mailto:info@balladk.com/);
  for(const path of ['/studio/','/inbox/',session,team,'/studio/ui/studio.js',leads]){
    await hit(path,'',null,403);
    await hit(path,'unknown',null,403);
    await hit(path,'owner',null,403,{'oai-authenticated-user-id':''});
  }
  const shell=await (await hit('/studio/','owner')).text();
  assert.match(shell,/Open Studio/);assert.match(shell,/cdn-cgi\/access\/logout/);
  assert.doesNotMatch(shell,/owner@example|Sample Visitor/);
  await hit('/studio/ui/team.js','owner');
  await hit('/studio.js','',null,404);
  await hit(session,'owner',{},405);
});
test('Old private bookmarks redirect only to fixed Studio filters and cannot read or update records',async t=>{
  const {hit}=fixture(t);
  for(const actor of ['helper','owner']){
    for(const name of ['pending','guides','replied','whatsapp','career','unexpected']){
      const r=await hit('/inbox/?filter='+name+'&email=private',actor,null,303);
      assert.equal(r.headers.get('location'),'/studio/#leads/'+(name==='unexpected'?'pending':name));
      assert.equal(await r.text(),'');
    }
    await hit('/inbox/',actor,{action:'replied',id:1},405);
    await hit('/inbox/test',actor,{path:'career'},405);
  }
  await hit('/inbox/','marketing',null,403);
});
test('New staff grants, content isolation, combined access and disable apply at the next request',async t=>{
  const {hit}=fixture(t);
  const email='new@example.org',write=(role,previous,revision)=>({email,role,previous,revision});
  await hit(session,'new',null,403);
  await hit(team,'owner',write('editor','none',0));
  assert.deepEqual(await (await hit(session,'new')).json(),{email,role:'editor',canLeads:false});
  await hit('/api/studio/content','new');
  await hit(leads,'new',{action:'list'},403);
  await hit(team,'new',write('publisher','editor',1),403);
  await hit(team,'owner',write('editor+inbox','editor',1));
  await hit(leads,'new',{action:'list'});
  await hit(leads,'new',{action:'list',stage:'shared'},403);
  await hit('/studio/','helper');
  await hit('/api/studio/content','helper',null,403);
  await hit('/api/studio/insights','helper',null,403);
  await hit(team,'owner',write('disabled','editor+inbox',2));
  await hit(session,'new',null,403);
  await hit(leads,'new',{action:'list'},403);
});
test('Both RISE paths cross the public API into the owner inbox. Only the owner sees shared answers',async t=>{
  const {hit}=fixture(t);
  const score=rise.assess(career,sample(career).answers).overall;
  await hit('/api/enquiry','',{...email,result:sample(financial)});
  await hit('/api/whatsapp','',{...base,path:'career',phone:'+447700900123',score,result:sample(career)});
  const list=await (await hit(leads,'owner',{action:'list'})).json();
  assert.equal(list.stats.shared,2);
  assert.equal(list.rows.length,2);
  assert.doesNotMatch(JSON.stringify(list),/447700|sample@example|answers/);
  for(const {via,id,path} of list.rows){
    const q={via,id,action:'detail'};
    const {record}=await (await hit(leads,'owner',q)).json();
    assert.ok(record.result.answers.length>=15);
    assert.ok(record.result.opener);
    assert.equal(record.result.pillars.length,4);
    if(path==='career')assert.equal(record.result.score,score);
    const staff=await (await hit(leads,'helper',q)).json();
    assert.ok(staff.record.contact);assert.equal(staff.record.score,null);assert.equal(staff.record.result,undefined);
    await hit(leads,'marketing',q,403);
    await hit(leads,'owner',q,403,{Origin:'https://other.example.org'});
  }
});
test('The compiled calculator shares the computed output on request only, separately from a checklist',async t=>{
  const {hit}=fixture(t);
  const resource='cash-flow';
  const html=resourcePages.find(([p])=>p==='/resources/'+resource+'/')[3]();
  const values=Object.fromEntries([...html.matchAll(/value="([^"]+)"[^>]*data-key="([^"]+)"/g)].map(([,v,k])=>[k,Number(v)]));
  await hit('/api/enquiry','',{...email,resource,result:{consent:'share_report_v1',values}});
  await hit('/api/enquiry','',{...email,resource,intent:'guide'});
  const list=await (await hit(leads,'owner',{action:'list',stage:'all'})).json();
  assert.equal(list.stats.guides,1);assert.equal(list.stats.shared,1);
  const {record}=await (await hit(leads,'owner',{action:'detail',via:'email',id:1})).json();
  assert.equal(record.result.kind,'calculator');
  assert.match(record.result.summary,/RM/);
});
test('Scheduled removal works with email disabled and preserves contact history and newer reports',async t=>{
  const {hit,env,sql}=fixture(t);
  await hit('/api/enquiry','',{...email,result:sample(financial)});
  await hit('/api/enquiry','',{...email,email:'recent@example.org',result:sample(financial)});
  await hit('/api/whatsapp','',{...base,phone:'+447700900000',score:rise.assess(financial,sample(financial).answers).overall,result:sample(financial)});
  for(const table of ['enquiries','rise_whatsapp'])sql.exec("UPDATE "+table+" SET requested_at=datetime('now','-91 days') WHERE id=1");
  await worker.scheduled({scheduledTime:Date.UTC(2026,11,14)},env);
  for(const table of ['enquiries','rise_whatsapp']){
    const row=sql.prepare('SELECT * FROM '+table+' WHERE id=1').get();
    assert.equal(row.result_json,null);assert.ok(row.report_erased_at);assert.equal(row.crm_revision,1);assert.equal(row.name,base.name);
  }
  assert.ok(sql.prepare('SELECT result_json FROM enquiries WHERE id=2').get().result_json);
});
