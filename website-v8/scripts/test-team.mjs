import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {resolveTeam,teamApi} from '../src/team.mjs';
import {studioRole} from '../src/studio.mjs';

const owner='owner@example.org',editor='marketing@example.org',publisher='publisher@example.org';
const staff='leads@example.org',combined='editor-with-leads@example.org',newUser='new@example.org';
const origin='https://example.org';
function request(email,method='GET',body,extra={}){
  return new Request(origin+'/api/studio/team',{
    method,headers:{'oai-authenticated-user-id':'verified','oai-authenticated-user-email':email,
      'Content-Type':'application/json',Origin:origin,'Sec-Fetch-Site':'same-origin',...extra},
    ...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)})
  });
}
function fixture(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync(new URL('../drizzle/0010_team.sql',import.meta.url),'utf8'));
  const env={INBOX_OWNER:owner,CMS_EDITORS:[editor,publisher,combined.toUpperCase()].join(', '),
    CMS_PUBLISHERS:publisher,INBOX_STAFF:staff+', '+combined,DB:{prepare(sql){
      const statement=db.prepare(sql);
      return {bind:(...params)=>({
        all:()=>({success:true,results:statement.all(...params)}),
        run:()=>({success:true,meta:statement.run(...params)})
      })};
    }}};
  const grant=async email=>{
    const r=request(email);
    const access=await resolveTeam(r,env);
    return [studioRole(r,access),!!access.INBOX_STAFF?.toLowerCase().split(',').some(e=>e.trim()===email.toLowerCase())];
  };
  async function call(user=owner,body,headers={},method=body===undefined?'GET':'POST'){
    const r=request(user,method,body,headers),permissions=await resolveTeam(r,env);
    const res=await teamApi(r,permissions,studioRole(r,permissions));
    assert.match(res.headers.get('cache-control'),/private, no-store/);
    return {status:res.status,data:method==='HEAD'?null:await res.json()};
  }
  const change=(email,role,revision=0,previous='none')=>call(owner,{email,role,revision,previous});
  return {db,env,grant,call,change};
}

test('Only a verified owner can inspect or modify access, regardless of declared role',async t=>{
  const {call,db,env}=fixture(t);
  for(const email of [editor,publisher,staff,combined,newUser,'']){
    for(const data of [undefined,{email:newUser,role:'publisher',previous:'none',revision:0}]){
      const r=await call(email,data);
      assert.equal(r.status,403);
      assert.doesNotMatch(JSON.stringify(r),/example\.org/);
    }
    assert.equal((await teamApi(request(email),env,'owner')).status,403);
  }
  for(const headers of [{'oai-authenticated-user-id':''},{'oai-authenticated-user-id':'one,two'},
    {'oai-authenticated-user-email':owner+','+editor},{'Sec-Fetch-Site':'cross-site'}]){
    assert.equal((await call(owner,undefined,headers)).status,403);
  }
  assert.equal((await call(owner,undefined,{},'DELETE')).status,405);
  assert.equal((await call(owner,undefined,{},'HEAD')).status,200);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM studio_team_changes').get().n,0);
});

test('Legacy access is visible. Per-address overrides win, including disable and restore.',async t=>{
  const {call,change,grant,env}=fixture(t);
  assert.deepEqual(await grant(owner),['owner',false]);
  assert.deepEqual(await grant(editor),['editor',false]);
  assert.deepEqual(await grant(publisher),['publisher',false]);
  assert.deepEqual(await grant(staff),['',true]);
  assert.deepEqual(await grant(combined),['editor',true]);
  assert.deepEqual(await grant(newUser),['',false]);
  const first=(await call()).data;
  assert.equal(first.owner,owner);
  assert.equal(first.members.length,4);
  assert.equal(first.members.find(m=>m.email===combined).role,'editor+inbox');
  assert.equal((await change(combined,'disabled',0,'editor+inbox')).status,200);
  assert.deepEqual(await grant(combined),['',false]);
  assert.ok(env.INBOX_STAFF.includes(combined));
  assert.equal((await change(combined,'publisher+inbox',1,'disabled')).status,200);
  assert.deepEqual(await grant(combined),['publisher',true]);
  assert.equal((await change(combined,'editor',2,'publisher+inbox')).status,200);
  assert.deepEqual(await grant(combined),['editor',false]);
  assert.equal((await change(publisher,'inbox',0,'publisher')).status,200);
  assert.deepEqual(await grant(publisher),['',true]);
  const after=(await call()).data;
  assert.equal(after.members.length,4);
  assert.equal(after.members.find(m=>m.email===combined).revision,3);
  assert.equal(after.history.length,4);
  assert.equal(after.history[0].actor,owner);
  assert.equal(after.history[0].previous,'publisher');
  assert.equal(after.history[0].role,'inbox');
});

test('Individual marketing users can be added. Stale saves cannot restore revoked access.',async t=>{
  const {change,grant,call}=fixture(t);
  const added=await change(newUser.toUpperCase(),'editor');
  assert.equal(added.status,200);
  assert.equal(added.data.revision,1);
  assert.deepEqual(await grant(newUser),['editor',false]);
  assert.deepEqual(await grant('new+other@example.org'),['',false]);
  assert.equal((await change(newUser,'disabled',1,'editor')).status,200);
  assert.equal((await change(newUser,'publisher',1,'editor')).status,409);
  assert.equal((await change(newUser,'publisher',2,'inbox')).status,409);
  assert.equal((await change(newUser,'inbox')).status,409);
  assert.equal((await change(staff,'editor')).status,409);
  assert.equal((await change(newUser,'publisher',3,'disabled')).status,409);
  assert.deepEqual(await grant(newUser),['',false]);
  assert.equal((await call()).data.history.length,2);
});

test('Mutations require same origin, bounded JSON, a valid email and a permitted access level',async t=>{
  const {call,change}=fixture(t);
  const body={email:newUser,role:'editor',revision:0,previous:'none'};
  for(const headers of [{Origin:''},{Origin:'https://other.example.org'},{'Sec-Fetch-Site':'same-site'},{'Sec-Fetch-Site':'none'}]){
    assert.equal((await call(owner,body,headers)).status,403);
  }
  for(const headers of [{'Content-Type':'text/plain'},{'Content-Encoding':'gzip'}]){
    assert.equal((await call(owner,body,headers)).status,415);
  }
  for(const email of [owner,owner.toUpperCase(),null,[],{},'many@example.org,new@example.org','name @example.org',
    'team','admin@','@example.org','*@example','<admin>@example.org','bad..dots@site.com','a'.repeat(65)+'@example.org']){
    assert.equal((await change(email,'publisher')).status,400);
  }
  for(const bad of ['{',' '.repeat(1600),{...body,role:'owner'},{...body,revision:-1},{...body,email:owner},
    {...body,previous:'owner'},{...body,role:'disabled'},{...body,role:'constructor'},{...body,actor:owner}]){
    assert.equal((await call(owner,bad)).status,400);
  }
  assert.equal((await call()).data.history.length,0);
});

test('Missing migration or DB error never bypasses a revocation and the owner remains recoverable',async t=>{
  const {change,db,env,grant,call}=fixture(t);
  assert.equal((await change(editor,'disabled',0,'editor')).status,200);
  db.exec('DROP TABLE studio_team_changes');
  for(const DB of [env.DB,undefined,{prepare:()=>({bind:()=>({all:()=>({success:false,results:[]})})})}]){
    env.DB=DB;
    assert.deepEqual(await grant(owner),['owner',false]);
    for(const email of [editor,staff,publisher,combined])assert.deepEqual(await grant(email),['',false]);
    assert.equal((await call()).status,503);
  }
});
