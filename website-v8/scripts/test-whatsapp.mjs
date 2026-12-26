// node --test scripts/test-whatsapp.mjs. Synthetic records, in-memory SQLite, no network.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {whatsapp} from '../src/whatsapp.mjs';

const schema = ['0000_enquiries.sql','0001_resource.sql','0002_whatsapp.sql','0004_email.sql','0009_results.sql']
  .map(name => readFileSync(new URL('../drizzle/' + name, import.meta.url), 'utf8')).join('\n')+
  '\n'+readFileSync(new URL('./finalize-result-indexes.sql',import.meta.url),'utf8');
const origin = 'https://mentor.example';
const input = {
  name:'  Nur   Aina  ', phone:' 012-345 6789 ', score:0,
  path:'financial', source:'instagram', consent:true, website:''
};
const config = {
  WHATSAPP_ACCESS_TOKEN:'stub-only', WHATSAPP_PHONE_NUMBER_ID:'123456',
  WHATSAPP_TEMPLATE_NAME:'rise_enquiry', WHATSAPP_TEMPLATE_LANG:'en_US',
  WHATSAPP_OWNER_NUMBER:'+1 (202) 555-0123', WHATSAPP_GRAPH_VERSION:'v27.0'
};
const accepted = () => Response.json({messages:[{id:'wamid.synthetic',message_status:'accepted'}]});

function fixture(t, send = accepted, configured = true) {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  t.after(() => db.close());
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({url, options});
    return send(url, options);
  });
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {bind(...args) {
        return {
          async first() {return stmt.get(...args) ?? null;},
          async run() {
            const result = stmt.run(...args);
            return {success:true,meta:{changes:result.changes, last_row_id:result.lastInsertRowid}};
          }
        };
      }};
    }
  };
  const env = {DB, ...(configured ? config : {})};
  return {env, db, calls, rows:() => db.prepare('SELECT * FROM rise_whatsapp ORDER BY id').all()};
}

async function check(env, code = 200, edits = {}, opts = {}) {
  const {method = 'POST', headers = {}, body = JSON.stringify({...input, ...edits})} = opts;
  const req = new Request(origin + '/api/whatsapp', {
    method, duplex:'half', body:method === 'POST' ? body : undefined,
    headers:{'Content-Type':'application/json',Origin:origin,'Sec-Fetch-Site':'same-origin', ...headers}
  });
  const response = await whatsapp(req, env);
  assert.equal(response.status, code);
  assert.match(response.headers.get('Cache-Control'), /no-store/);
  assert.equal(response.headers.has('Access-Control-Allow-Origin'), false);
  if (code === 405) assert.equal(response.headers.get('Allow'), 'POST');
  if (code === 429) assert(response.headers.get('Retry-After'));
  const payload = await response.json();
  if (code === 200) {
    assert.deepEqual(payload, {ok:true,status:'stored'});
  } else {
    assert.deepEqual(Object.keys(payload).sort(), ['error','ok']);
    assert.equal(payload.ok, false);
    assert.equal(typeof payload.error,'string');
    assert.doesNotMatch(payload.error, /stub-only|Nur|Aina|60123|database|SQLite|wamid|graph\.facebook|<|>/i);
  }
  return payload;
}

test('Unconfigured handler accepts zero, normalises contact and stores a single scoped consent', async t => {
  const f = fixture(t, undefined, false);
  await check(f.env);
  const [{requested_at, ...row}] = f.rows();
  assert.match(requested_at, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
  assert.deepEqual(row, {
    id:1, name:'Nur Aina', phone:'+60123456789', score:0, path:'financial', source:'instagram',
    resource:'rise', contacted_at:null, result_json:null, report_erased_at:null, consent_scope:'one_whatsapp_follow_up_with_score_v1', status:'stored'
  });
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM enquiries').get().n, 0);
  // Configuring a sender later must never replay the earlier request.
  await check({...f.env,...config});
  assert.equal(f.calls.length, 0);
  assert.equal(f.rows().length, 1);
});

test('International and Malaysian formats, name variants, path labels and owner-only payload', async t => {
  const f = fixture(t);
  const examples = [
    ['(011) 3456-7890', '+601134567890', 'Devi a/p Kumar', 'direct'],
    ['60123456789', '+60123456789', '陈丽', 'instagram'],
    ['+65 8123 4567', '+6581234567', 'அருண்', 'facebook'],
    ['0044 7700 900123', '+447700900123', "Anne O'Neil", 'tiktok'],
    ['+1 (202) 555-0199', '+12025550199', 'Bénédicte', 'youtube'],
    ['+60 18-345 6789', '+60183456789', 'Nur-Aina', 'other']
  ];
  for (const [i, [phone, canonical, name, source]] of examples.entries()) {
    const path = i % 2 ? 'career' : 'financial';
    const score = i % 2 ? 100 : 0;
    await check(f.env, 200, {phone,name,path,score,source});
    const row = f.rows()[i];
    assert.equal(row.phone, canonical);
    assert.equal(row.status, 'accepted');
    assert.equal(row.contacted_at, null);
    const {url,options} = f.calls[i];
    assert.equal(url, 'https://graph.facebook.com/v27.0/123456/messages');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer stub-only');
    assert(options.signal instanceof AbortSignal);
    assert.deepEqual(JSON.parse(options.body), {
      messaging_product:'whatsapp', to:'12025550123', type:'template',
      template:{
        name:'rise_enquiry', language:{code:'en_US'},
        components:[{type:'body', parameters:[
          {type:'text',text:name}, {type:'text',text:canonical},
          {type:'text',text:String(score)}, {type:'text',text:i % 2 ? 'Join my team' : 'Financial advice'}
        ]}]
      }
    });
  }
  assert.equal(f.calls.length, examples.length);
});

test('Request shape, genuine consent and complete integer score are mandatory', async t => {
  const f = fixture(t);
  for (const key of Object.keys(input)) await check(f.env, 400, {[key]:undefined});
  for (const edits of [
    {consent:false},{consent:1},{consent:'true'},{website:'hello'},{website:null},{website:1},
    {path:'rise'},{path:['career']},{source:'newsletter'},{source:'instagram?channel=user'},
    {resource:'rise'},{email:'deny@example.org'},{answers:{}},{to:'+12025550123'},{status:'accepted'},
    {name:''},{name:'A'.repeat(81)},{name:'Hello\n'},{name:'<b>Bad</b>'},{name:'A\u202ex'}, {name:['A']},
    ...[-1,101,10.2,null,[],true,'0','89','',{}].map(score => ({score})),
    ...['',null,12345678,'0123','+600123456789','+60 1234', '++60123456789', '+0123456789',
      '012-3456789ext', '+1234567890123456', '0123456789\n','+60\u202e123456789'].map(phone => ({phone}))
  ]) await check(f.env, 400, edits);
  assert.equal(f.rows().length, 0);
  assert.equal(f.calls.length, 0);
});

test('Same origin POST only, UTF-8 JSON under the byte limit including streamed requests', async t => {
  const f = fixture(t);
  for (const method of ['GET','HEAD','PUT','OPTIONS','DELETE']) await check(f.env, 405, {}, {method});
  for (const headers of [
    {Origin:''},{Origin:'null'},{Origin:origin+'.invalid'},{Origin:'http://mentor.example'},
    {'Sec-Fetch-Site':'cross-site'}, {'Sec-Fetch-Site':'same-site'}
  ]) await check(f.env, 403, {}, {headers});
  for (const headers of [{'Content-Type':'text/plain'},{'Content-Type':'application/jsonp'},
    {'Content-Type':'application/json; charset=utf-16'},{'Content-Encoding':'gzip'}]) {
    await check(f.env, 415, {}, {headers});
  }
  for (const body of [null,'','[]','42','null','{',new Uint8Array([0xff])]) await check(f.env,400,{}, {body});
  await check(f.env,413,{}, {headers:{'Content-Length':'2049'}});
  const body = new ReadableStream({start(controller){
    controller.enqueue(new Uint8Array(1024));
    controller.enqueue(new Uint8Array(1025));
    controller.close();
  }});
  await check(f.env,413,{}, {body,headers:{'Content-Length':'9'}});
  assert.equal(f.rows().length, 0);
  assert.equal(f.calls.length, 0);
});

test('An owner alert has one winner under concurrent retries and preserves the original details', async t => {
  let release, started;
  const ready = new Promise(resolve => {started=resolve;});
  const waiting = new Promise(resolve => {release=resolve;});
  const f = fixture(t, async () => { started(); await waiting; return accepted(); });
  const first = check(f.env);
  await ready;
  assert.equal(f.rows()[0].status, 'uncertain');
  await Promise.all(Array.from({length:12}, () => check(f.env, 200, {
    phone:'+60 12 3456789', score:93, source:'direct', name:'Changed'
  })));
  assert.equal(f.calls.length, 1);
  release();
  await first;
  await check(f.env);
  const [row] = f.rows();
  assert.equal(row.status, 'accepted');
  assert.equal(row.score, 0);
  assert.equal(row.name, 'Nur Aina');
  assert.equal(row.source, 'instagram');
  assert.equal(f.rows().length, 1);
  await check(f.env, 200, {path:'career'});
  assert.equal(f.calls.length, 2);
});

test('Invalid or partial server configuration stores only and cannot override the destination', async t => {
  const f = fixture(t);
  for (const [i, edits] of [
    ...Object.keys(config).map(key => ({[key]:undefined})),
    {WHATSAPP_OWNER_NUMBER:'bad'}, {WHATSAPP_TEMPLATE_NAME:'bad name'}, {WHATSAPP_ACCESS_TOKEN:'a\nb'},
    {WHATSAPP_GRAPH_VERSION:'v27.0/other'}, {WHATSAPP_PHONE_NUMBER_ID:'1234/extra'},
    {WHATSAPP_TEMPLATE_LANG:'en?redirect=1'}
  ].entries()) await check({...f.env,...edits}, 200, {phone:'+120255501'+String(i).padStart(2,'0')});
  assert(f.rows().every(row => row.status === 'stored'));
  assert.equal(f.calls.length, 0);
});

test('Provider failure, timeout, malformed responses and acceptance never promise delivery or trigger a second send', async t => {
  const cases = [
    ['accepted', () => Response.json({messages:[{id:'wamid.synthetic'}]})],
    ['failed', () => Response.json({error:{message:'provider detail'}},{status:400})],
    ['failed', () => new Response('', {status:401})],
    ['failed', () => new Response('', {status:429})],
    ['uncertain', () => new Response('', {status:408})],
    ['uncertain', () => new Response('', {status:503})],
    ['uncertain', () => Response.json({messages:[{id:'wamid.test',message_status:'held_for_quality_assessment'}]})],
    ['uncertain', () => Response.json({messages:[{id:'other'}]})],
    ['uncertain', () => Response.json({})],
    ['uncertain', () => new Response('not JSON')],
    ['uncertain', () => {throw new DOMException('stub-only','AbortError');}]
  ];
  let outcome;
  const f = fixture(t, () => outcome());
  for (const [i, [expected, response]] of cases.entries()) {
    outcome = response;
    const phone = '+120255501' + String(i).padStart(2,'0');
    await check(f.env, 200, {phone});
    await check(f.env, 200, {phone});
    assert.equal(f.rows()[i].status, expected);
    assert.equal(f.calls.length, i + 1);
  }
});

test('Limits survive a contact being marked replied and multiple simultaneous requests', async t => {
  const f = fixture(t);
  const close = () => f.db.exec('UPDATE rise_whatsapp SET contacted_at = CURRENT_TIMESTAMP');
  const age = () => f.db.exec("UPDATE rise_whatsapp SET requested_at = datetime('now','-1 hour'), contacted_at = datetime('now','-1 hour')");
  await check(f.env);
  f.db.exec("UPDATE rise_whatsapp SET requested_at = datetime('now','-2 hours')");
  close();
  await check(f.env,429);
  age();
  await check(f.env);
  close(); age();
  await check(f.env);
  close(); age();
  await check(f.env,429);
  assert.equal(f.calls.length,3);
  await Promise.all(Array.from({length:30}, (_, i) => check(f.env, 200, {phone:'+120255501'+String(i).padStart(2,'0')})));
  await check(f.env, 429, {phone:'+12025550199'});
  await check(f.env, 429, {phone:'+12025550100'});
  assert.equal(f.calls.length,33);
});

test('The rolling daily site cap also applies outside the short burst window', async t => {
  const f = fixture(t);
  const insert = f.db.prepare(
    "INSERT INTO rise_whatsapp (name, phone, score, path, source, consent_scope, requested_at, status) " +
    "VALUES ('Example', ?, 44, 'financial', 'direct', 'one_whatsapp_follow_up_with_score_v1', datetime('now','-1 hour'), 'stored')"
  );
  for (let i = 0; i < 250; i++) insert.run('+1202555' + String(i).padStart(4, '0'));
  await check(f.env, 429);
  await check(f.env, 429, {phone:'+12025550000'});
  assert.equal(f.calls.length, 0);
  f.db.exec("UPDATE rise_whatsapp SET requested_at = datetime('now','-25 hours')");
  await check(f.env);
  assert.equal(f.calls.length, 1);
});

test('A failed insert never sends. A failed final update leaves the attempt uncertain without replay', async t => {
  const f = fixture(t);
  await check({},503);
  await check({DB:{prepare(){throw Error('SQLite database details')}}},503);
  const failedDB = {prepare:() => ({bind:() => ({run:async () => ({success:false})})})};
  await check({...f.env, DB:failedDB}, 503);
  assert.equal(f.calls.length, 0);
  const DB = {prepare(sql) {
    if (sql.startsWith('UPDATE')) throw Error('database details');
    return f.env.DB.prepare(sql);
  }};
  await check({...f.env,DB});
  await check(f.env);
  assert.equal(f.calls.length, 1);
  assert.equal(f.rows()[0].status, 'uncertain');
});

test('With email configured, both paths alert the owner once with no lead data in email',async t=>{
 const f=fixture(t,()=>Response.json({id:'owner-alert'}));
 const env={...f.env,RESEND_API_KEY:'mock',EMAIL_FROM:'team@example.org',EMAIL_OWNER:'owner@example.org',EMAIL_SITE_URL:origin};
 await check(env,400,{consent:false});
 assert.equal(f.calls.length,0);
 for(const [path,score] of [['financial',66],['career',74]]){
   await check(env,200,{path,score});
   await check(env,200,{path,score});
   const {url,options}=f.calls.at(-1);
   assert.equal(url,'https://api.resend.com/emails');
   const msg=JSON.parse(options.body);
   assert.deepEqual(msg.to,['owner@example.org']);
   assert.ok(msg.subject.includes(path==='financial'?'Financial advice':'Join my team'));
   assert.ok(msg.text.includes(origin+'/studio/#leads/whatsapp'));
   assert.doesNotMatch(options.body,/Nur|601234|66|74|instagram|TEST/);
 }
 assert.equal(f.calls.length,2);
 assert.deepEqual(f.rows().map(r=>[r.path,r.score,r.status]),[['financial',66,'accepted'],['career',74,'accepted']]);
});
