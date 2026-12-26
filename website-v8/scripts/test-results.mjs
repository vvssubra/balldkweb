// Consent, request isolation and parity with the public report. No live contacts or messages.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {enquiry} from '../src/enquiries.mjs';
import {whatsapp} from '../src/whatsapp.mjs';
import {sharedResult} from '../src/results.mjs';
import {resultTools, resourcePages} from '../src/resources.mjs';
import rise from '../src/score-engine.js';
import calculator from '../src/calculators.js';

const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8');
const finalize = read('scripts/finalize-result-indexes.sql');
const base = {name:'Test Visitor',path:'financial',website:'',source:'instagram',consent:true};
const consent = 'share_report_v1';
const mail = {...base,email:'example@example.org',resource:'rise',intent:'reply'};
const phone = {...base,phone:'+447700900000'};
const financial = {track:'financial',role:'employee',goal:'security',dependants:'yes'};
const career = {track:'career',role:'business_owner',goal:'unit_trust',ageBand:'18_20',switchIntent:'yes'};
const scoreInput = (profile, level='low') => ({consent,profile,answers:rise.templateAnswers(profile,level)});

function sample(tool) {
  const html = resourcePages.find(([path]) => path==='/resources/'+tool.id+'/')[3]();
  const values = Object.fromEntries([...html.matchAll(/value="([^"]+)"[^>]*data-key="([^"]+)"/g)]
    .map(([,v,k]) => [k, Number(v)]));
  return {consent,values,...(tool.checks.length ? {checks:[true,false,true,false]} : {})};
}
function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for (const name of ['0000_enquiries','0001_resource','0002_whatsapp','0004_email','0007_insights','0009_results']) {
    db.exec(read('drizzle/'+name+'.sql'));
  }
  db.exec(finalize);
  const sends = [];
  t.mock.method(globalThis,'fetch',async (url,init) => {
    sends.push(JSON.parse(init.body));
    return Response.json({id:'accepted'});
  });
  const origin='https://studio.example.org';
  const env = {
    DB:{prepare(sql){
      const s=db.prepare(sql);
      return {bind(...params){return {
        first(){return s.get(...params)},run(){
          const {changes,lastInsertRowid}=s.run(...params);
          return {success:true,meta:{changes,last_row_id:lastInsertRowid}};
        }
      }}};
    }},
    EMAIL_SITE_URL:origin, EMAIL_OWNER:'owner@example.org', EMAIL_FROM:'notification@example.org', RESEND_API_KEY:'mock'
  };
  async function post(data,expected=200){
    const route=data.phone?'whatsapp':'enquiry';
    const request=new Request(origin+'/api/'+route,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
    const response=await (data.phone?whatsapp:enquiry)(request,env);
    assert.equal(response.status,expected);
    assert.match(response.headers.get('cache-control'),/no-store/);
    assert.doesNotMatch(await response.text(),/answers|profile|share_report|Test Visitor|<svg|RM [0-9]/);
  }
  return {db,post,sends};
}

test('A populated inbox keeps its existing IDs, statuses and notes on migration',t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for(const name of ['0000_enquiries','0001_resource','0002_whatsapp','0004_email','0007_insights'])db.exec(read('drizzle/'+name+'.sql'));
  db.exec(`
    INSERT INTO enquiries(id,name,email,path,source,consent_scope,resource,new_tool,team_note)
      VALUES(42,'Visitor','lead@example.org','financial','facebook','one_email_follow_up_v1','rise','cash-flow','Reply next week');
    INSERT INTO rise_whatsapp(id,name,phone,score,path,source,consent_scope,status,flagged)
      VALUES(51,'Visitor','+447700900000',46,'career','direct','one_whatsapp_follow_up_with_score_v1','stored',1);
    INSERT INTO email_guides(id,name,email,path,source,resource,consent_scope,status)
      VALUES(31,'Visitor','lead@example.org','financial','direct','estate','one_email_guide_v1','accepted');
  `);
  const tables=['enquiries','rise_whatsapp','email_guides'];
  const original=tables.map(table=>db.prepare('SELECT * FROM '+table).get());
  assert.throws(()=>db.exec(finalize),/no such (?:index|column)/);
  db.exec(read('drizzle/0009_results.sql'));
  // A Worker still serving requests mid-deployment names both old indexes.
  const oldEmail=`INSERT INTO enquiries(name,email,path,source,consent_scope)
    VALUES('Visitor','lead@example.org','financial','direct','one_email_follow_up_v1')
    ON CONFLICT(email,path) WHERE contacted_at IS NULL DO NOTHING`;
  const oldPhone=`INSERT INTO rise_whatsapp(name,phone,score,path,source,consent_scope,status)
    VALUES('Visitor','+447700900000',32,'career','direct','one_whatsapp_follow_up_with_score_v1','stored')
    ON CONFLICT(phone,path) WHERE contacted_at IS NULL DO NOTHING`;
  assert.equal(db.prepare(oldEmail).run().changes,0);
  assert.equal(db.prepare(oldPhone).run().changes,0);
  db.exec(finalize);
  db.exec(finalize);
  tables.forEach((table,i)=>{
    const row=db.prepare('SELECT * FROM '+table).get();
    if(table!=='email_guides')assert.equal(row.result_json,null);
    for(const key of Object.keys(original[i]))assert.equal(row[key],original[i][key]);
  });
});

test('Every selectable goal and background is recognised, including follow-up branches',()=>{
  let cases=0;
  function walk(profile) {
    const intro=rise.profileQuestions(profile);
    const next=intro.find(q=>!Object.hasOwn(profile,q.id));
    if(next){
      for(const option of next.options)walk({...profile,[next.id]:option.key});
      return;
    }
    const questions=rise.questionsFor(profile);
    for(const level of ['low','high','last']){
      const answers=level==='last' ? Object.fromEntries(questions.map(q=>[q.id,rise.responseOptions(q).at(-1).key])) :
        rise.templateAnswers(profile,level);
      const raw=sharedResult({...mail,path:profile.track,result:{consent,profile,answers}},'rise');
      assert(raw);
      const report=JSON.parse(raw);
      assert(report.opener);
      assert.equal(report.answers.length,questions.length+intro.length);
      assert.equal(report.score,rise.assess(profile,answers).overall);
      cases++;
    }
  }
  walk({track:'financial'});
  walk({track:'career'});
  assert(cases>=690);
});

test('Scorecards retain exact questions, answers and checks only on separately consented personal requests',async t=>{
  const {db,post,sends}=fixture(t);
  for(const profile of [financial,career]){
    const path=profile.track;
    const result=scoreInput(profile);
    const report=rise.assess(profile,result.answers);
    const score=report.overall;
    await post({...mail,path,result});
    await post({...phone,path,result,score});
    const raw=db.prepare('SELECT result_json FROM enquiries WHERE path=?').get(path).result_json;
    const callback=db.prepare('SELECT score,result_json FROM rise_whatsapp WHERE path=?').get(path);
    assert.equal(callback.result_json,raw);
    assert.equal(callback.score,score);
    const snapshot=JSON.parse(raw);
    assert.equal(snapshot.consent,consent);
    assert.equal(snapshot.kind,'rise');
    assert.equal(snapshot.score,score);
    assert.equal(snapshot.priority,report.priorityName);
    assert.deepEqual(snapshot.steps,report.steps);
    assert.match(snapshot.opener,path==='financial'?/payday/:/next month/);
    assert.equal(snapshot.answers.filter(row=>row.focus).length,report.alerts[0].responseIds.length);
    assert.deepEqual(snapshot.pillars.map(p=>p.score),Object.values(report.byPillar).map(p=>p.score));
    assert.deepEqual(snapshot.answers.map(a=>a.question),
      [...rise.profileQuestions(profile),...rise.questionsFor(profile)].map(q=>q.text));
    assert(snapshot.answers.some(row=>row.focus));
    assert(snapshot.answers.every(row=>typeof row.answer==='string' && row.answer!==''));
    assert(!raw.includes('Test Visitor'));
  }
  assert.equal(sends.length,4);
  assert(sends.every(m=>m.text.includes('/studio/#leads')));
  assert.doesNotMatch(JSON.stringify(sends),/share_report|Restore|Empire|example@example|447700|unit trust|Test Visitor|\/100|f_r1/);
});

test('Partial answers remain partial, with no invented score or permission for a callback',async t=>{
  const {db,post}=fixture(t);
  const answers=Object.fromEntries(rise.questionsFor(financial).map(q=>
    [q.id,rise.responseOptions(q).find(o=>o.score===null && o.key!=='na')?.key||'__skip__']));
  const result={consent,profile:financial,answers};
  await post({...mail,result});
  const report=JSON.parse(db.prepare('SELECT result_json FROM enquiries').get().result_json);
  assert.equal(report.score,null);
  assert.equal(report.pillars.length,4);
  assert(report.pillars.every(p=>p.score===null));
  await post({...phone,score:0,result},400);
});

test('All seven calculator snapshots match the public example, including family protection checks',async t=>{
  const {db,post,sends}=fixture(t);
  assert.equal(resultTools.length,7);
  for (const tool of resultTools){
    const result=sample(tool), resource=tool.id;
    const v=calculator.models[resource](result.values);
    await post({...mail,email:resource+'@example.org',resource,result});
    const report=JSON.parse(db.prepare('SELECT result_json FROM enquiries WHERE COALESCE(new_tool,resource)=?').get(resource).result_json);
    assert.equal(report.kind,'calculator');
    assert.equal(report.title,tool.title);
    assert.equal(report.summary,calculator.rm(v.amount,v.cents));
    assert.equal(report.score,null);
    assert.deepEqual(report.steps,[v.action]);
    assert.equal(report.answers.length,tool.fields.length+tool.checks.length);
    assert.deepEqual(report.answers.slice(0,tool.fields.length).map(a=>a.question),tool.fields.map(f=>f.name));
    assert.equal(report.answers.filter(a=>a.focus).length,2);
    if(tool.checks.length){
      assert.equal(report.metrics.at(-2).value,'2 of 4 checked');
      assert.equal(report.metrics.at(-1).value,calculator.gapCoverage(v));
    }
    assert(report.metrics.length>=v.rows.length+v.bars.length);
    assert.doesNotMatch(JSON.stringify(report),/NaN|undefined|Infinity/);
  }
  assert.equal(sends.length,7);
  assert.doesNotMatch(JSON.stringify(sends),/RM |share_report|@example.org.{0,20}answer|estimate|inputs/);
});

test('An unshared, unrelated, duplicate or withdrawn request cannot overwrite the original report',async t=>{
  const {db,post,sends}=fixture(t);
  const result=scoreInput(financial);
  await post(mail);
  await post({...mail,result});
  const first=db.prepare('SELECT id,result_json FROM enquiries ORDER BY id').all();
  assert.equal(first.length,2);
  assert.equal(first[0].result_json,null);
  assert.equal(JSON.parse(first[1].result_json).score,8);
  await post({...mail,result:scoreInput(financial,'high')});
  assert.deepEqual(db.prepare('SELECT id,result_json FROM enquiries ORDER BY id').all(),first);
  const other=resultTools.find(t=>t.id==='cash-flow');
  await post({...mail,resource:other.id,result:sample(other)});
  db.exec('UPDATE enquiries SET result_json=NULL, report_erased_at=CURRENT_TIMESTAMP WHERE id=2');
  await post({...mail,result:scoreInput(financial,'high')});
  assert.equal(db.prepare('SELECT count(*) AS n FROM enquiries').get().n,4);
  assert.equal(sends.length,4);
  assert.equal(db.prepare('SELECT result_json FROM enquiries WHERE id=2').get().result_json,null);
  assert.equal(JSON.parse(db.prepare('SELECT result_json FROM enquiries WHERE id=4').get().result_json).score,100);
});

test('WhatsApp callback and report requests do not mix during retries and removal',async t=>{
  const {db,post,sends}=fixture(t);
  await post({...phone,score:69});
  const result=scoreInput(financial);
  const score=rise.assess(financial,result.answers).overall;
  await post({...phone,score,result});
  await post({...phone,score:100,result:scoreInput(financial,'high')});
  const rows=()=>db.prepare('SELECT score,result_json FROM rise_whatsapp ORDER BY id').all();
  assert.deepEqual(rows().map(row=>row.score),[69,score]);
  assert.equal(rows()[0].result_json,null);
  assert.equal(rows()[1].result_json,sharedResult({...phone,score,result},'rise'));
  db.exec('UPDATE rise_whatsapp SET result_json=NULL, report_erased_at=CURRENT_TIMESTAMP WHERE id=2');
  await post({...phone,score:100,result:scoreInput(financial,'high')});
  assert.deepEqual(rows().map(row=>row.score),[69,score,100]);
  assert.deepEqual(rows().map(row=>row.result_json!==null),[false,false,true]);
  assert.equal(sends.length,3);
});

test('Refuse withheld consent, checklist attachments, extra fields, invalid answers and fabricated scores',async t=>{
  const {db,post,sends}=fixture(t);
  const result=scoreInput(financial);
  for(const invalid of [
    null,{}, {...result,consent:true},{...result,consent:undefined},
    {...result,summary:'<svg>'},{...result,answers:{...result.answers,other:'x'}},
    {...result,profile:{...financial,role:'CEO'}},{...result,profile:career},
    {...result,answers:{...result.answers,f_r1:'free-form'}},{...result,answers:{}}
  ])await post({...mail,result:invalid},400);
  await post({...mail,result,intent:'guide'},400);
  await post({...mail,result,consent:false},400);
  await post({...phone,score:88,result},400);
  for (const tool of resultTools){
    const input=sample(tool), key=tool.fields[0].key;
    for(const v of [-1,0.123,9999999999,null,'7',false]){
      await post({...mail,resource:tool.id,result:{...input,values:{...input.values,[key]:v}}},400);
    }
    if(tool.id==='estate')await post({...mail,resource:tool.id,result:{...input,values:{...input.values,cash:1,available:2}}},400);
    if(tool.checks.length)await post({...mail,resource:tool.id,result:{...input,checks:[1,0,1,1]}},400);
  }
  assert.equal(sends.length,0);
  for(const table of ['enquiries','email_guides','rise_whatsapp'])assert.equal(db.prepare('SELECT count(*) AS n FROM '+table).get().n,0);
});

test('The reply form only reads the report when its optional, unchecked box is selected',()=>{
  const app = read('src/app.js');
  const context={location:{protocol:'https:'}};
  runInNewContext(app.slice(app.indexOf('function leadForm('),app.indexOf("for(const box of all('[data-enquiry]'))")),context);
  for(const resource of ['rise',...resultTools.map(t=>t.id)]){
    const html=context.leadForm('financial',resource);
    const forms=html.split('</details>');
    const guide=forms.find(form=>form.includes('data-intent="guide"'));
    const reply=forms.find(form=>form.includes('data-intent="reply"'));
    assert.doesNotMatch(guide,/name="shareReport"/);
    const checkbox=reply.match(/<input [^>]*name="shareReport"[^>]*>/)[0];
    assert.doesNotMatch(checkbox,/checked|required/);
  }
  const data={};
  const form={readSharedResult(){throw Error('Read without permission')}};
  assert.equal(context.attachSharedResult(form,data,new Set(),{}),true);
  assert(!Object.hasOwn(data,'result'));
  const choice=new Set(['shareReport']);
  const status={};
  assert.equal(context.attachSharedResult({},data,choice,status),false);
  assert(status.textContent);
  assert.equal(context.attachSharedResult({readSharedResult:()=>({values:{years:5}})},data,choice,{}),true);
  assert.equal(data.result.consent,consent);
});
