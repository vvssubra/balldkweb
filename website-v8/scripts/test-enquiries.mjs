// node --test scripts/test-enquiries.mjs (Node 24, in-memory SQLite only)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {enquiry} from '../src/enquiries.mjs';

const schema = ['0000_enquiries.sql','0001_resource.sql','0002_whatsapp.sql','0004_email.sql','0009_results.sql'].map(file =>
  readFileSync(new URL('../drizzle/' + file, import.meta.url), 'utf8')).join('\n')+
  '\n'+readFileSync(new URL('./finalize-result-indexes.sql',import.meta.url),'utf8');
const origin = 'https://mentor.example';
const sample = {
  name: '  Nur   Aina  ', email: ' Reader+TEST@example.org ', path: 'financial',
  source: 'instagram', consent: true, website: ''
};
function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(schema);
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {bind: (...args) => ({first: async () => stmt.get(...args), run: async () => ({success: true, meta: stmt.run(...args)})})};
    }
  };
  return {DB, db, rows: () => db.prepare('SELECT * FROM enquiries ORDER BY id').all()};
}
async function check(env, status, changes = {}, options = {}) {
  const {method = 'POST', headers = {}, raw = JSON.stringify({...sample, ...changes})} = options;
  const req = new Request(origin + '/api/enquiry', {
    method, body: method === 'POST' ? raw : undefined, duplex: 'half',
    headers: {Origin: origin, 'Content-Type': 'application/json', ...headers}
  });
  const response = await enquiry(req, env);
  assert.equal(response.status, status);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  if (status === 405) assert.equal(response.headers.get('allow'), 'POST');
  const payload = await response.json();
  if (status === 200) assert.deepEqual(payload, {ok: true});
  else {
    assert.deepEqual(Object.keys(payload).sort(), ['error', 'ok']);
    assert.equal(payload.ok, false);
    assert.equal(typeof payload.error, 'string');
    assert(payload.error.length && !/example\.org|Nur|sqlite|database|<|>/i.test(payload.error));
  }
}
test('legacy submissions default to the rise resource', async t => {
  const env = fixture(t);
  await check(env, 200, {}, {headers: {'Sec-Fetch-Site':'same-origin','Content-Type':'application/json; charset=UTF-8'}});
  const [{requested_at, ...record}] = env.rows();
  assert.match(requested_at, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
  assert.deepEqual(record, {
    id: 1, name: 'Nur Aina', email: 'reader+test@example.org', path: 'financial',
    source: 'instagram', resource: 'rise', new_tool: null, owner_alert:'stored', result_json:null, report_erased_at:null, consent_scope: 'one_email_follow_up_v1', contacted_at: null
  });
});
test('stores a recognised resource, keeping calculator requests on the financial path', async t => {
  const env = fixture(t);
  for (const resource of ['unknown', '', 'Rise', true, null, ['rise'], 'estate?score=1']) {
    await check(env, 400, {resource});
  }
  const calculators = ['insurance-gap', 'investment', 'education', 'retirement', 'estate','cash-flow','income-growth'];
  for (const resource of calculators) {
    await check(env, 400, {resource, path:'career'});
    await check(env, 200, {resource, email:resource+'@example.org'});
  }
  await check(env, 200, {resource:'rise', path:'career'});
  assert.deepEqual(env.rows().map(row=>row.new_tool||row.resource), [...calculators,'rise']);
});
test('retries preserve pending requests and their original attribution', async t => {
  const env = fixture(t);
  await check(env, 200);
  const original = env.rows();
  await Promise.all(Array.from({length: 5}, () => check(env, 200, {
    email: 'reader+test@EXAMPLE.org', name: 'Another Name', source: 'other', resource:'rise'
  })));
  assert.deepEqual(env.rows(), original);
  await check(env, 200, {path:'career'});
  assert.equal(env.rows().length, 2);
  env.db.prepare('UPDATE enquiries SET contacted_at = CURRENT_TIMESTAMP WHERE id = 1').run();
  await check(env, 200, {source:'direct'});
  assert.deepEqual(env.rows().map(r => r.source), ['instagram', 'instagram', 'direct']);
});
test('accepts all approved sources and common name formats', async t => {
  const env = fixture(t);
  const names = ["O'Brien", '陈丽', 'அருண்', 'Nur-Aina', 'Devi a/p Kumar', 'A'.repeat(80)];
  const sources = ['direct','facebook','instagram','tiktok','youtube','other'];
  for (const [i, name] of names.entries()) {
    await check(env, 200, {name, source: sources[i], email: 'visitor' + i + '@example.com.my'});
  }
  assert.deepEqual(env.rows().map(r => r.name), names);
});
test('requires positive consent, known fields and empty honeypot', async t => {
  const env = fixture(t);
  for (const input of [
    {consent:false},{consent:1},{consent:'true'},{consent:undefined},{website:'spam'},
    {website:undefined},{website:null},{path:'sales'},{path:['career']},{source:'referral'},
    {source:'facebook?email=abc'},{answers:[]},{score:1},{marketing:true},{contacted_at:'2026'},
    {name:''},{name:'  '},{name:'A'.repeat(81)},{name:'<b>Name</b>'},{name:'Name\n'},
    {name:null},{name:['Joe']},{name:'J\u202eoe'},{email:'@example.org'},{email:42},
    {email:'test @example.org'},{email:'.broken@example.org'},{email:'test@-bad.org'},
    {email:'x@@example.org'},{email:'x@y.z@'},{email:'x@localhost'},{email:'x@example.org\n'},
    {email:'x@example..org'},{email:'a'.repeat(65)+'@example.org'},
    {email:'x@'+('long.'.repeat(50))+'example.org'}
  ]) await check(env, 400, input);
  assert.equal(env.rows().length, 0);
});
test('enforces origin, method and JSON content type before writing', async t => {
  const env = fixture(t);
  for (const method of ['GET','HEAD','OPTIONS','PUT','DELETE']) await check(env, 405, {}, {method});
  for (const headers of [
    {Origin:''},{Origin:'null'},{Origin:'http://mentor.example'},{Origin:origin+'.invalid'},
    {'Sec-Fetch-Site':'cross-site'},{'Sec-Fetch-Site':'same-site'}
  ]) await check(env, 403, {}, {headers});
  for (const headers of [
    {'Content-Type':'text/plain'},{'Content-Type':'application/jsonp'},
    {'Content-Type':'application/json; charset=utf-16'},{'Content-Encoding':'gzip'}
  ]) await check(env, 415, {}, {headers});
  assert.equal(env.rows().length, 0);
});
test('rejects malformed input and oversized streams even with incorrect length', async t => {
  const env = fixture(t);
  for (const raw of [null, '', '[', 'null', '[]', '42', new Uint8Array([0xff])]) {
    await check(env, 400, {}, {raw});
  }
  await check(env, 413, {}, {headers:{'Content-Length':'2049'}});
  const raw = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(1024));
      controller.enqueue(new Uint8Array(1025));
      controller.close();
    }
  });
  await check(env, 413, {}, {raw, headers:{'Content-Length':'123'}});
  assert.equal(env.rows().length, 0);
});
test('failed storage never reports success or exposes the database error', async () => {
  await check({}, 503);
  await check({DB:{prepare(){throw Error('SQLite error for reader@example.org')}}}, 503);
  await check({DB:{prepare:()=>({bind:()=>({run:async()=>({success:false})})})}}, 503);
});
