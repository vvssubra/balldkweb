import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {sendDigests} from '../src/digest.mjs';

const at = iso => ({scheduledTime:Date.parse(iso+'T00:00:00Z')});
const monday = at('2027-01-04');
const tuesday = at('2027-01-05');
function setup(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for(const file of ['0000_enquiries','0001_resource','0002_whatsapp','0004_email'])
    db.exec(readFileSync(new URL('../drizzle/'+file+'.sql',import.meta.url),'utf8'));
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls.push({url,body:JSON.parse(opts.body),key:opts.headers['Idempotency-Key']});
    return Response.json({id:'mock-only'});
  });
  const env={RESEND_API_KEY:'placeholder',EMAIL_FROM:'from@example.org',EMAIL_OWNER:'owner@example.org',
    EMAIL_SITE_URL:'https://owner.example.org',DB:{prepare:sql=>({bind:(...values)=>({
      all:()=>({success:true,results:db.prepare(sql).all(...values)})
    })})}};
  let n=0;
  const request=(stamp,domain='test.invalid')=> db.prepare(
    "INSERT INTO enquiries (name,email,path,source,consent_scope,requested_at,contacted_at) VALUES ('Secret Name',?,'career','tiktok','one_email_follow_up_v1',?,CURRENT_TIMESTAMP)"
  ).run('private'+(++n)+'@'+domain,stamp);
  const guide=stamp=>db.prepare(
    "INSERT INTO email_guides (name,email,path,source,resource,consent_scope,status,requested_at) VALUES ('Private','private@test.invalid','financial','facebook','cash-flow','one_email_guide_v1','stored',?)"
  ).run(stamp);
  return {calls,env,request,guide,db};
}
test('Sunday and previous week in Malaysia time include the first instant but not the next midnight',async t=>{
  const f=setup(t);
  f.request('2026-12-27 15:59:59');
  f.request('2026-12-27 16:00:00');
  f.request('2027-01-02 15:59:59');
  f.request('2027-01-02 16:00:00');
  f.request('2027-01-03 16:00:00');
  f.request('2027-01-03 15:15:00','example.invalid');
  f.guide('2027-01-03 15:59:59');
  f.db.exec("INSERT INTO rise_whatsapp (name,phone,score,path,source,consent_scope,status,requested_at) VALUES ('Secret Name','+447700900123',77,'financial','instagram','one_whatsapp_follow_up_with_score_v1','stored','2027-01-03 15:59:59')");
  assert.deepEqual(await sendDigests(monday,f.env),{daily:'accepted',weekly:'accepted'});
  const [d,w]=f.calls;
  assert.match(d.body.text,/2 personal follow-up requests/);
  assert.match(w.body.text,/4 personal follow-up requests/);
  assert.match(w.body.text,/Join my team · 3/);
  assert.match(w.body.text,/TikTok 3/);
  assert.match(d.body.text,/Instagram 1/);
  assert.match(d.body.text,/WhatsApp · 1/);
  assert.match(d.body.text,/Checklist requests · 1/);
  assert.match(w.body.text,/2026-12-28 to 2027-01-03/);
  for(const {body} of f.calls){
    assert.deepEqual(body.to,['owner@example.org']);
    assert.doesNotMatch(JSON.stringify(body),/Secret Name|447700900123|private\d*@|77\/100|Facebook/);
    assert.ok(body.html.includes('https://owner.example.org/studio/#leads'));
  }
  assert.equal(d.key,'balladk-daily/2027-01-03');
  assert.equal(w.key,'balladk-weekly/2026-12-28');
  await sendDigests(monday,f.env);
  assert.equal(f.calls[2].key,d.key);
  assert.equal(f.calls[3].key,w.key);
});
test('Quiet days and guide-only days suppress daily alerts. Weekly still runs even at zero',async t=>{
  const f=setup(t);
  assert.deepEqual(await sendDigests(tuesday,f.env),{daily:'empty',weekly:'not-due'});
  assert.deepEqual(await sendDigests(monday,f.env),{daily:'empty',weekly:'accepted'});
  f.guide('2027-01-03 16:00:00');
  assert.deepEqual(await sendDigests(tuesday,f.env),{daily:'empty',weekly:'not-due'});
  assert.equal(f.calls.length,1);
  assert.match(f.calls[0].body.text,/0 personal follow-up requests/);
});
test('Only the scheduled UTC minute is eligible and invalid configuration makes no attempt',async t=>{
  const f=setup(t);
  f.request('2027-01-04 06:00:00');
  for(const bad of [{},{scheduledTime:monday.scheduledTime+60000}]){
    assert.deepEqual(await sendDigests(bad,f.env),{daily:'not-due',weekly:'not-due'});
  }
  assert.equal((await sendDigests(monday,{...f.env,EMAIL_OWNER:''})).weekly,'disabled');
  assert.equal((await sendDigests(tuesday,{...f.env,DB:null})).daily,'unavailable');
  assert.equal(f.calls.length,0);
  assert.deepEqual(await sendDigests(tuesday,f.env),{daily:'accepted',weekly:'not-due'});
});
