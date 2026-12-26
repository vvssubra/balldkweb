// All submissions use disposable in-memory SQLite and a local provider stub.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {enquiry,guideText} from '../src/enquiries.mjs';

const read = name => readFileSync(new URL('../drizzle/'+name+'.sql',import.meta.url),'utf8');
const legacy = read('0000_enquiries')+'\n'+read('0001_resource');
const migration = ['0002_whatsapp','0004_email','0009_results'].map(read).join('\n')+
  '\n'+readFileSync(new URL('./finalize-result-indexes.sql',import.meta.url),'utf8');
const origin = 'https://tests.example.org';
const config = {RESEND_API_KEY:'mock-only', EMAIL_FROM:'hello@sender.example.org',
  EMAIL_OWNER:'owner@example.org', EMAIL_SITE_URL:'https://balla.example.org/'};
const client = {name:"  Aina O'Neill ",email:' READER@example.org ',source:'instagram',intent:'guide',
  path:'financial',resource:'rise',website:'',consent:true};
const success = () => Response.json({id:'00000000-0000-4000-8000-000000000001'});
function setup(t, options = {}) {
  const db = new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(legacy);
  options.before?.(db);
  db.exec(migration);
  const calls = [];
  t.mock.method(globalThis,'fetch',async (url,init) => {
    calls.push({url,init,body:JSON.parse(init.body)});
    return (options.provider||success)();
  });
  const DB = {prepare(sql) {
    const st = db.prepare(sql);
    return {bind:(...params)=>({
      async first(){return st.get(...params)},
      async run(){
        const result=st.run(...params);
        return {success:true,meta:{changes:result.changes,last_row_id:result.lastInsertRowid}};
      }
    })};
  }};
  return {db,env:{DB,...config,...options.env},calls,
    guides:()=> db.prepare('SELECT * FROM email_guides ORDER BY id').all(),
    replies:()=> db.prepare('SELECT *,coalesce(new_tool,resource) AS tool FROM enquiries ORDER BY id').all()};
}
async function post(env,changes={},status=200) {
  const result=await enquiry(new Request(origin+'/api/enquiry',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
    body:JSON.stringify({...client,...changes})
  }),env);
  const data=await result.json();
  assert.equal(status,result.status);
  assert.equal(result.headers.get('cache-control'),'no-store');
  assert.doesNotMatch(JSON.stringify(data),/mock-only|example.org|Aina|resend|SQL/i);
  return data;
}

test('Schema change preserves ids, original tools and old requests without sending',async t=>{
  const f=setup(t,{before:db=>db.exec("INSERT INTO enquiries(name,email,path,source,consent_scope,resource) VALUES ('Aina','reader@example.org','financial','direct','one_email_follow_up_v1','estate')")});
  assert.equal(f.replies()[0].tool,'estate');
  assert.equal(f.replies()[0].id,1);
  assert.equal(f.replies()[0].owner_alert,'stored');
  assert.equal(f.calls.length,0);
  await post(f.env,{intent:'reply',resource:'income-growth'});
  assert.deepEqual(f.replies().map(r=>r.tool),['estate','income-growth']);
  assert.equal(f.calls.length,1);
  assert.equal(f.guides().length,0);
});

test('Nine distinct checklists use the approved site URL and no financial or tracking data',async t=>{
  const f=setup(t);
  const topics=['rise','rise','cash-flow','income-growth','insurance-gap','investment','education','retirement','estate'];
  for (const [i,resource] of topics.entries()){
    const path=i===1?'career':'financial';
    const result=await post(f.env,{resource,path});
    assert.deepEqual(result,{ok:true,guide:'recorded'});
    const {url,init,body}=f.calls[i];
    assert.equal(url,'https://api.resend.com/emails');
    assert.equal(init.redirect,'error');
    assert.equal(init.method,'POST');
    assert.equal(init.headers.Authorization,'Bearer mock-only');
    assert.equal(init.headers['Idempotency-Key'],'balladk-guide/'+(i+1));
    assert.equal(body.from,'Balla DK <hello@sender.example.org>');
    assert.deepEqual(body.to,['reader@example.org']);
    assert.match(body.html,/Aina O&#39;Neill/);
    assert.match(body.html,/No mailing list/);
    assert.equal(body.text,guideText(path,resource,"Aina O'Neill",config.EMAIL_SITE_URL));
    const target='https://balla.example.org'+(resource==='rise'?'/scorecard/?path='+path:'/resources/'+resource+'/');
    assert.ok(body.text.includes(target)&&body.html.includes('href="'+target+'"'));
    assert.doesNotMatch(init.body,/utm_|tests.example.org|instagram|owner@example.org|mock-only|<img/i);
    assert.equal(body.html.match(/<li /g).length,3);
    const row=f.guides()[i];
    assert.equal(row.resource,resource);
    assert.equal(row.path,path);
    assert.equal(row.status,'accepted');
    assert.ok(row.contacted_at);
    assert.equal(row.consent_scope,'one_email_guide_v1');
  }
  assert.equal(new Set(f.calls.map(r=>r.body.subject)).size,9);
  assert.equal(f.replies().length,0);
});

test('Personal reply sends only the owner a private inbox link. Consent remains independent',async t=>{
  const f=setup(t);
  for (const [path,resource] of [['financial','cash-flow'],['career','rise']]){
    const result=await post(f.env,{intent:'reply',path,resource});
    assert.deepEqual(result,{ok:true});
    const {body,init}=f.calls.at(-1);
    assert.deepEqual(body.to,['owner@example.org']);
    assert.match(body.subject,path==='career'?/Join my team/:/Financial advice/);
    assert.ok(body.text.includes('https://balla.example.org/studio/#leads'));
    assert.doesNotMatch(init.body,/reader|Aina|O'Neill|instagram|cash-flow|mock-only/i);
    assert.equal(f.replies().at(-1).owner_alert,'accepted');
    assert.equal(f.replies().at(-1).tool,resource);
    assert.equal(f.replies().at(-1).contacted_at,null);
    await post(f.env,{resource,path});
    assert.deepEqual(f.calls.at(-1).body.to,['reader@example.org']);
  }
  assert.equal(f.calls.length,4);
  assert.equal(new Set(f.calls.map(r=>r.init.headers['Idempotency-Key'])).size,4);
});

test('No consent, unknown intent, conflicting path or injected data cannot trigger email',async t=>{
  const f=setup(t);
  for(const change of [{consent:false},{consent:1},{intent:'both'},{intent:'marketing'},{intent:null},
    {intent:['guide']},{path:'career',resource:'income-growth'},{resource:'financial'},
    {resource:'career'},{resource:'constructor'},{resource:['rise']},{resource:'__proto__'},
    {score:88},{answers:[]},{website:'spam'},{email:'a@test.com,b@test.com'},
    {owner:'fake@example.org'},{from:'attacker@example.org'}, {html:'mail'}, {name:'<b>Test</b>'}]){
    await post(f.env,change,400);
  }
  assert.equal(f.calls.length+f.guides().length+f.replies().length,0);
});

test('No configured sender means inbox only, no silent replays on configuration changes',async t=>{
  const f=setup(t);
  for (const env of [{RESEND_API_KEY:''},{EMAIL_FROM:'test@invalid'},{EMAIL_SITE_URL:'http://invalid.net'},
    {EMAIL_SITE_URL:'https://user@invalid.net/'},{EMAIL_SITE_URL:'https://invalid.net/?ref=bad'}]){
    const resource=['rise','estate','cash-flow','education','investment'][f.guides().length];
    const attempt=await post({...f.env,...env},{resource});
    assert.equal(attempt.guide,'stored');
    assert.equal(f.guides().at(-1).status,'stored');
    assert.equal(f.guides().at(-1).contacted_at,null);
    await post(f.env,{resource});
  }
  await post({...f.env,EMAIL_OWNER:undefined},{intent:'reply'});
  assert.equal(f.replies()[0].owner_alert,'stored');
  assert.equal(f.calls.length,0);
});

test('Parallel duplicate requests and repeated requests within 24 hours send one copy',async t=>{
  const f=setup(t);
  await Promise.all(Array.from({length:6},()=>post(f.env)));
  await post(f.env,{email:'reader@EXAMPLE.ORG',name:'Different Name'});
  assert.equal(f.calls.length,1);
  assert.equal(f.guides().length,1);
  f.db.exec("UPDATE email_guides SET requested_at=datetime('now','-25 hours'),contacted_at=datetime('now','-25 hours')");
  await post(f.env);
  assert.equal(f.calls.length,2);
  assert.equal(f.guides().length,2);
});

test('Site-wide throttling limits bursts from distinct addresses',async t=>{
  const f=setup(t);
  for(let i=0;i<30;i++)await post(f.env,{email:'reader'+i+'@example.org'});
  await post(f.env,{email:'reader30@example.org'},429);
  await post(f.env,{email:'reader0@example.org'},429);
  assert.equal(f.guides().length,30);
  assert.equal(f.calls.length,30);
});

test('An explicit provider rejection stays in the inbox for manual fulfilment',async t=>{
  const f=setup(t,{provider:()=>Response.json({error:'do not echo'},{status:422})});
  assert.deepEqual(await post(f.env),{ok:true,guide:'failed'});
  await post(f.env,{intent:'reply'});
  assert.equal(f.guides()[0].status,'failed');
  assert.equal(f.guides()[0].contacted_at,null);
  assert.equal(f.replies()[0].owner_alert,'failed');
  await post(f.env);
  assert.equal(f.calls.length,2);
});

test('Uncertain, malformed or lost acknowledgement leaves a distinct pending request',async t=>{
  const outcomes=[()=>{throw Error('not available')},()=>Response.json({ok:true}),
    ()=>new Response('nonsense',{status:200}),()=>new Response(null,{status:503}),
    ()=>new Response(null,{status:409}),()=>new Response(null,{status:408})];
  const f=setup(t,{provider:()=>outcomes.shift()()});
  while(outcomes.length){
    const email='case'+outcomes.length+'@example.org';
    assert.equal((await post(f.env,{email})).guide,'uncertain');
    assert.equal(f.guides().at(-1).status,'uncertain');
    assert.equal(f.guides().at(-1).contacted_at,null);
    await post(f.env,{email});
  }
  assert.equal(f.calls.length,6);
});

test('Failure to store prevents dispatch. Loss of the final update never repeats a dispatch',async t=>{
  const f=setup(t);
  await post({...f.env,DB:null},{},503);
  assert.equal(f.calls.length,0);
  f.db.exec("CREATE TRIGGER fail_guide BEFORE UPDATE ON email_guides BEGIN SELECT RAISE(ABORT,'write refused'); END;");
  await post(f.env);
  await post(f.env);
  assert.equal(f.guides()[0].status,'uncertain');
  assert.equal(f.calls.length,1);
});
