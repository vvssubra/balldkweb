import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {insights} from '../src/insights.mjs';

const host='https://balla.example.org';
const base='/api/studio/insights';
const visit='00000000-0000-4000-8000-000000000001';
const hit={consent:true,visit,path:'/',source:'instagram',action:'views'};
const html=['text/html; charset=utf-8','page',false];
const published={'/':html,'/financial/':html,'/scorecard/':html,'/blog/':html,'/assets/a.jpg':['image/jpeg','',true]};
function setup(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const name of ['0000_enquiries','0001_resource','0002_whatsapp','0003_studio','0004_email','0005_publisher','0006_events','0007_insights'])
    sql.exec(readFileSync(new URL('../drizzle/'+name+'.sql',import.meta.url),'utf8'));
 const env={DB:{prepare(query){
   const s=sql.prepare(query);
   return {bind:(...a)=>({run:()=>({success:true,meta:s.run(...a)}),all:()=>({success:true,results:s.all(...a)}),first:()=>s.get(...a)})};
 }}};
 const call=async(path,role,body,headers={})=>{
   const request=new Request(host+path,{headers:{Origin:host,'Content-Type':'application/json',...headers},
     ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   const res=await insights(request,env,published,role);
   if(!res)return null;
   assert.match(res.headers.get('cache-control'),/no-store/);
   return {status:res.status,data:await res.json()};
 };
 const track=(values,headers)=>call('/api/measure','',{...hit,...values},headers);
 const lead=(data,role='owner',headers)=>call(base+'/leads',role,{action:'list',...data},headers);
 return {sql,call,track,lead};
}
function seed(sql){
 sql.exec("INSERT INTO enquiries(name,email,path,source,consent_scope,new_tool) VALUES ('Fictional','inbox@example.org','financial','instagram','one_email_follow_up_v1','cash-flow'),('Test Record','hidden@example.invalid','career','tiktok','one_email_follow_up_v1',NULL)");
 sql.exec("INSERT INTO rise_whatsapp(name,phone,score,path,source,status,consent_scope) VALUES ('Private Name','+447700900111',63,'career','tiktok','stored','one_whatsapp_follow_up_with_score_v1')");
 sql.exec("INSERT INTO email_guides(name,email,path,source,consent_scope,resource,status) VALUES ('Only Guide','other@example.org','financial','youtube','one_email_guide_v1','retirement','stored')");
}
test('Consent and same-origin checks reject arbitrary URLs, private traffic and unapproved extra fields',async t=>{
 const {track,sql,call}=setup(t);
 assert.equal(await call('/api/something',''),null);
 for(const invalid of [{path:'/studio/'},{path:'/inbox/'},{path:'/bad/'},{path:'/?utm_source=email'},{path:'/assets/a.jpg'},
    {visit:'person@example.org'},{consent:false},{action:'x'},{action:'starts'},{email:'inactive@example.org'},{source:'http://somewhere.org/'}])
   assert.equal((await track(invalid)).status,400);
 for(const headers of [{Origin:'https://example.org'},{'Sec-Fetch-Site':'cross-site'},{'Sec-GPC':'1'},{DNT:'1'}])
   assert.equal((await track({},headers)).status,403);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM studio_metrics').get().n,0);
 assert.equal((await call(base,'')).status,403);
 assert.equal((await call(base+'?days=500','owner')).status,400);
});
test('Real opted-in views, visits, intent and consented lead totals remain separate. Editors see no personal data.',async t=>{
 const {sql,call,track}=setup(t);
 seed(sql);
 sql.exec("INSERT INTO studio_metrics VALUES('2000-01-01','old','/','direct',1,0,0,0,0,0,0,0)");
 for(const action of ['views','views','starts','starts','finishes','finishes','clicks','downloads'])
    assert.equal((await track({path:'/scorecard/',action})).status,200);
 await track({});await track({visit:crypto.randomUUID(),source:'tiktok'});
 assert.equal(sql.prepare("SELECT count(*) AS n FROM studio_metrics WHERE day='2000-01-01'").get().n,0);
 const summary=await call(base+'?days=7','editor');
 assert.equal(summary.status,200);
 const {totals,previous,pending,daily,sources,pages}=summary.data;
 assert.equal(daily.length,7);assert.equal(daily.at(-1).date,summary.data.to);
 assert.equal(previous.views,0);
 assert.deepEqual(totals,{visits:2,views:4,clicks:1,starts:1,finishes:1,downloads:1,registrations:0,shares:0,nextsteps:0,leads:2,financial:1,career:1,guides:1});
 assert.deepEqual(pending,{financial:1,career:1,guides:1});
 assert.equal(sources.find(s=>s.source==='instagram').views,3);
 assert.equal(sources.find(s=>s.source==='tiktok').leads,1);
 assert.equal(pages.find(p=>p.path==='/scorecard/').visits,1);
 assert.doesNotMatch(JSON.stringify(summary),/Private Name|Fictional|@|447700|Only Guide|Test Record|00000000-/);
});
test('Only published dynamic pages can produce traffic',async t=>{
 const {sql,track,call}=setup(t);
 sql.exec("INSERT INTO studio_posts (slug,revision,draft,queued,go_live_ms) VALUES ('new-post',1,'{}','{}',9999999999999)");
 assert.equal((await track({path:'/blog/new-post/'})).status,400);
 sql.exec("UPDATE studio_posts SET go_live_ms=1");
 assert.equal((await track({path:'/blog/new-post/'})).status,200);
 for(const action of ['shares','nextsteps']){
   assert.equal((await track({path:'/blog/new-post/',action})).status,200);
   assert.equal((await track({path:'/financial/',action})).status,400);
 }
 const report=(await call(base,'editor')).data;
 assert.equal(report.totals.shares,1);
 assert.equal(report.pages.find(p=>p.path==='/blog/new-post/').nextsteps,1);
 assert.equal(report.totals.clicks,0);
 sql.prepare("INSERT INTO studio_events (slug,draft,live) VALUES ('johor','{}',?)").run(JSON.stringify({start:'2099-01-01T10:30'}));
 assert.equal((await track({path:'/events/johor/'})).status,200);
 sql.exec("UPDATE studio_events SET live=NULL");
 assert.equal((await track({path:'/events/johor/'})).status,400);
});
test('Only owner can access the CRM. Checklists stay outside. Follow-ups handle concurrent edits and synchronise with inbox.',async t=>{
 const {sql,lead,call}=setup(t);seed(sql);
 for(const r of ['editor',''])assert.equal((await lead({},r)).status,403);
 const edit={action:'edit',id:1,via:'email',due:'2025-02-02',note:'Ask one question.',flagged:true,revision:0};
 assert.equal((await lead(edit,'editor')).status,403);
 assert.equal((await lead(edit,'owner',{Origin:'https://x.example.org'})).status,403);
 assert.equal((await lead({...edit,due:'2025-02-30'})).status,400);
 assert.equal((await lead({...edit,id:2})).status,409);
 const list=(await lead({})).data;
 assert.equal(list.stats.pending,2);assert.equal(list.rows.length,2);
 assert.equal((await lead(edit)).status,200);
 assert.equal((await lead(edit)).status,409);
 const priority=await lead({stage:'priority',term:'ficTION',via:'email',source:'instagram',path:'financial'});
 assert.equal(priority.data.rows[0].resource,'cash-flow');
 assert.equal(priority.data.rows[0].team_note,edit.note);
 assert.equal(priority.data.stats.due,1);
 assert.equal((await lead({action:'replied',via:'email',id:1,revision:1})).status,200);
 assert.equal((await lead({...edit,revision:2})).status,409);
 assert.equal((await lead({stage:'replied'})).data.stats.replied,1);
 assert.equal((await lead({})).data.rows[0].via,'whatsapp');
 assert.deepEqual((await call(base,'owner')).data.pending,{financial:0,career:1,guides:1});
 assert.equal((await call(base,'owner')).data.totals.leads,2);
});
test('Tracker creates no ID or network traffic until opt-in. Decline and GPC are respected.',()=>{
 const src=readFileSync(new URL('../src/measure.js',import.meta.url),'utf8');
 const run=(globalPrivacyControl=false)=>{
   const calls=[],footer=[],children=[],listeners={};
   const storage=()=>{const entries=new Map();return {getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k),entries}};
   const sessionStorage=storage(),localStorage=storage();
   const ask={append:node=>footer.push(node)};
   let ids=0;
   const sandbox={URL,URLSearchParams,location:new URL(host+'/?utm_source=instagram&name=private'),navigator:{globalPrivacyControl},
    document:{querySelector:()=>ask,createElement:()=>({setAttribute(){}}),body:{append:n=>children.push(n)},addEventListener:(k,f)=>listeners[k]=f},
    window:{addEventListener:(k,f)=>listeners[k]=f},localStorage,sessionStorage,crypto:{randomUUID:()=>{ids++;return visit}},
    fetch:async (url,options)=>{calls.push({url,...options})}};
   runInNewContext(src,sandbox);
   const select=value=>children[0].onclick({target:{closest:()=>({value})}});
   return {count:()=>ids,calls,select,children,sessionStorage};
 };
 const locked=run(true);assert.equal(locked.children.length,0);assert.equal(locked.count(),0);
 const test=run();
 assert.equal(test.count(),0);assert.equal(test.calls.length,0);
 test.select('no');assert.equal(test.count(),0);
 test.select('yes');assert.equal(test.count(),1);assert.equal(test.calls.length,1);
 assert.equal(test.calls[0].referrerPolicy,'origin');
 assert.deepEqual(JSON.parse(test.calls[0].body),hit);
 test.select('no');assert.equal(test.sessionStorage.entries.size,0);
});
