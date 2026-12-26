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
 for(const name of ['0000_enquiries','0001_resource','0002_whatsapp','0003_studio','0004_email','0005_publisher','0006_events','0007_insights','0008_discussion','0009_results','0011_withdrawals'])
    sql.exec(readFileSync(new URL('../drizzle/'+name+'.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('./finalize-result-indexes.sql',import.meta.url),'utf8'));
 const env={DB:{prepare(query){
   const s=sql.prepare(query);
   return {bind:(...a)=>({run:()=>({success:true,meta:s.run(...a)}),all:()=>({success:true,results:s.all(...a)}),first:()=>s.get(...a)})};
 }}};
 const call=async(path,role,body,headers={},canLeads)=>{
   const request=new Request(host+path,{headers:{Origin:host,'Content-Type':'application/json',...headers},
     ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   const res=await insights(request,env,published,role,canLeads);
   if(!res)return null;
   assert.match(res.headers.get('cache-control'),/no-store/);
   return {status:res.status,data:await res.json()};
 };
 const track=(values,headers)=>call('/api/measure','',{...hit,...values},headers);
 const lead=(data,role='owner',headers,canLeads)=>call(base+'/leads',role,{action:'list',...data},headers,canLeads);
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
test('Personal reply queue separates checklists and handles concurrent follow-up edits.',async t=>{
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
 assert.equal(priority.data.rows[0].team_note,undefined);
 assert.equal((await lead({action:'detail',id:1,via:'email'})).data.record.team_note,edit.note);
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

const snapshot={version:1,consent:'share_report_v1',kind:'rise',title:'R.I.S.E.™ Scorecard',score:63,
 summary:'Example result',priority:'Income',reason:'Check costs',opener:'What changes in a slower month?',steps:['List your expenses.'],
 pillars:[{name:'Income',score:30}],answers:[{section:'Income',question:'Example question',answer:'Private answer',focus:true}],
 metrics:[{label:'Goal',value:'Set a monthly goal'}],disclaimer:'Discussion guide only.'};
test('One inbox keeps checklist delivery, personal replies and event permissions distinct',async t=>{
 const {sql,lead,call}=setup(t);seed(sql);
 sql.exec(`INSERT INTO studio_events(slug,draft,live) VALUES('jb-event','{"title":"Draft description"}','{"title":"Johor workshop"}');
 INSERT INTO event_signups(event_id,name,email,status,source,consent_scope) VALUES(1,'Private event','guest@example.org','waitlist','instagram','event_booking_v1')`);
 const list=(await lead({stage:'all'})).data;
 assert.equal(list.stats.all,4);assert.equal(list.stats.pending,2);
 assert.equal(list.stats.guides,1);assert.equal(list.stats.events,1);
 assert.equal((await lead({stage:'events',term:'workshop'})).data.rows[0].event_title,'Johor workshop');
 assert.doesNotMatch(JSON.stringify(list),/@|447700|team_note|result_json/);
 const checklist={action:'detail',via:'guide',id:1};
 assert.match((await lead(checklist)).data.record.checklist,/retirement/i);
 assert.equal((await lead({...checklist,action:'replied',revision:0})).status,400);
 assert.equal((await lead({...checklist,action:'sent',revision:0})).status,200);
 assert.equal((await lead({...checklist,action:'sent',revision:0})).status,409);
 assert.equal((await lead({stage:'sent'})).data.stats.sent,1);
 assert.equal((await lead({stage:'all'})).data.stats.replied,0);
 const booking={action:'detail',via:'event',id:1};
 assert.equal((await lead(booking)).data.record.delivery,'waitlist');
 assert.equal((await lead({...booking,action:'replied',revision:0})).status,400);
 assert.equal((await lead(booking,'',{},true)).status,403);
 assert.equal((await lead({stage:'events'},'editor',{},true)).status,403);
 assert.equal((await lead({stage:'all'},'editor',{},true)).data.stats.all,3);
 const analytics=(await call(base,'editor')).data;
 assert.equal(analytics.resources.find(x=>x.resource==='retirement').guides,1);
 assert.equal(analytics.resources.find(x=>x.resource==='cash-flow').financial,1);
 assert.equal(analytics.resources.find(x=>x.resource==='rise').career,1);
 assert.equal((await call(base,'',undefined,{},true)).status,403);
});
test('Shared reports are fetched by request and channel for the owner only, never in the list or analytics',async t=>{
 const {sql,lead,call}=setup(t);seed(sql);
 sql.prepare("UPDATE rise_whatsapp SET result_json=? WHERE id=1").run(JSON.stringify({...snapshot,private_extra:'Ignore'}));
 sql.prepare("UPDATE enquiries SET result_json=? WHERE id=1").run(JSON.stringify({...snapshot,kind:'calculator',title:'Monthly cash flow',score:null,summary:'RM1,300'}));
 const query={action:'detail',via:'whatsapp',id:1};
 const record=(await lead(query)).data.record;
 assert.equal(record.contact,'+447700900111');
 assert.deepEqual(record.result,snapshot);
 assert.equal((await lead({...query,via:'email'})).data.record.result.summary,'RM1,300');
 assert.equal((await lead({...query,via:'guide'})).data.record.result,undefined);
 assert.equal((await lead({...query,id:42})).status,404);
 assert.equal((await lead({...query,via:'x'})).status,400);
 assert.equal((await lead({...query,id:'1'})).status,400);
 assert.equal((await lead(query,'publisher')).status,403);
 assert.equal((await lead(query,'editor')).status,403);
 assert.equal((await lead(query,'owner',{Origin:'https://other.example.org'})).status,403);
 const staff=(await lead({...query,owner:true,role:'owner',canLeads:true},'',{},true)).data.record;
 assert.equal(staff.score,null);assert.equal(staff.shared,0);assert.equal(staff.result,undefined);
 assert.doesNotMatch(JSON.stringify(staff),/Private answer|Example result|result_json/);
 const list=(await lead({stage:'shared'})).data;
 assert.equal(list.stats.shared,2);
 assert.doesNotMatch(JSON.stringify(list),/Private answer|Example result|result_json|team_note|RM1,300/);
 assert.doesNotMatch(JSON.stringify(await call(base,'owner')),/Private answer|Example result|result_json|RM1,300|@/);
 assert.equal((await lead({stage:'shared'},'publisher',{},true)).status,403);
 const remove={...query,action:'removeReport',revision:0,confirm:true};
 assert.equal((await lead(remove,'editor',{},true)).status,403);
 assert.equal((await lead({...remove,confirm:false})).status,400);
 sql.exec("INSERT INTO rise_whatsapp(name,phone,score,path,source,status,consent_scope) VALUES('Separate request','+447700900111',54,'career','direct','stored','one_whatsapp_follow_up_with_score_v1')");
 assert.equal((await lead(remove)).status,200);
 assert.equal((await lead(remove)).status,409);
 const removed=(await lead(query)).data.record;
 assert.equal(removed.result,undefined);assert.equal(removed.score,63);assert.equal(removed.crm_revision,1);
 assert.equal((await lead({stage:'pending'})).data.stats.pending,3);
 assert.equal((await lead({stage:'shared'})).data.stats.shared,1);
});
test('Historical tests, owner-only alerts and pagination stay separate from real requests',async t=>{
 const {sql,lead}=setup(t);seed(sql);
 sql.exec("INSERT INTO enquiries(name,email,path,source,consent_scope) VALUES('Example test','balladk-career-test@example.invalid','career','direct','one_email_follow_up_v1')");
 const command={action:'testAlert',path:'financial',confirm:true};
 assert.equal((await lead(command,'',{},true)).status,403);
 assert.equal((await lead({...command,confirm:false})).status,400);
 assert.equal((await lead({...command,to:'anyone@example.org'})).status,400);
 assert.equal((await lead(command)).status,503);
 assert.equal((await lead({stage:'tests'},'',{},true)).status,403);
 assert.equal((await lead({stage:'tests'})).data.rows.length,1);
 assert.equal((await lead({stage:'all'})).data.rows.length,3);
 assert.equal((await lead({action:'detail',via:'email',id:3})).status,404);
 assert.equal((await lead({action:'detail',via:'test',id:3})).status,200);
 const insert=sql.prepare("INSERT INTO enquiries(name,email,path,source,consent_scope) VALUES(?,?,'career','instagram','one_email_follow_up_v1')");
 for(let i=0;i<43;i++)insert.run('Fictional user '+i,'person'+i+'@example.org');
 const records=[];
 for(let page=1;page<=3;page++){
   const data=(await lead({path:'career',source:'instagram',resource:'rise',stage:'all',page})).data;
   assert.equal(data.stats.all,43);
   records.push(...data.rows.map(x=>x.id));
 }
 assert.equal(new Set(records).size,43);
 assert.equal((await lead({stage:'all',term:'person11@'})).data.rows.length,1);
 assert.equal((await lead({stage:'all',term:'person11@',page:4})).data.page,1);
 assert.equal((await lead({stage:'all',term:'person11@',resource:'bogus'})).status,400);
});

test('Withdrawal closes only this permission and erases the shared report and inbox note',async t=>{
 const {sql,lead,call}=setup(t);seed(sql);
 sql.prepare("UPDATE rise_whatsapp SET result_json=?,team_note='sensitive',due='2025-01-01',flagged=1 WHERE id=1").run(JSON.stringify(snapshot));
 const revoke={action:'withdraw',id:1,via:'whatsapp',confirm:true,revision:0};
 for (const via of ['guide','email','whatsapp'])assert.equal((await lead({...revoke,via},'',{},true)).status,403);
 assert.equal((await lead({...revoke,confirm:false})).status,400);
 assert.equal((await lead({...revoke,revision:1})).status,409);
 assert.equal((await lead({...revoke,via:'event'})).status,400);
 assert.equal((await lead(revoke)).status,200);
 assert.equal((await lead(revoke)).status,409);
 assert.equal((await lead({...revoke,action:'replied',revision:1})).status,409);
 const stored=sql.prepare('SELECT * FROM rise_whatsapp WHERE id=1').get();
 assert.ok(stored.withdrawn_at);assert.ok(stored.contacted_at);assert.ok(stored.report_erased_at);
 for(const key of ['due','team_note','result_json'])assert.equal(stored[key],null);
 const wa=(await lead({...revoke,action:'detail'})).data.record;
 assert.equal(wa.shared,0);assert.equal(wa.score,null);
 assert.doesNotMatch(JSON.stringify(wa),/447700|sensitive|Private answer|Example result/);
 assert.equal(wa.contact,null);
 const remaining=(await lead({})).data;
 assert.equal(remaining.stats.pending,1);assert.equal(remaining.stats.replied,0);
 assert.equal(remaining.stats.withdrawn,1);assert.equal(remaining.stats.due,0);
 assert.deepEqual((await call(base,'owner')).data.pending,{financial:1,career:0,guides:1});
 assert.equal((await lead({...revoke,via:'guide'})).status,200);
 assert.equal((await lead({...revoke,via:'guide',action:'sent'})).status,409);
 const guide=(await lead({...revoke,action:'detail',via:'guide'})).data.record;
 assert.equal(guide.contact,null);assert.equal(guide.checklist,undefined);
 assert.equal((await lead({...revoke,via:'email',action:'replied'})).status,200);
 assert.equal((await lead({...revoke,via:'email',revision:1})).status,200);
 const history=(await lead({stage:'withdrawn'})).data;
 assert.equal(history.rows.length,3);assert.equal(history.stats.sent,0);assert.equal(history.stats.replied,0);
 assert.equal((await lead({stage:'withdrawn',term:'447700'})).data.rows.length,0);
 assert.deepEqual((await call(base,'owner')).data.pending,{financial:0,career:0,guides:0});
});
