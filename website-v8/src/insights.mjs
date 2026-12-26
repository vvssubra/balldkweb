import {guideText} from './enquiries.mjs';
import {ownerMail} from './enquiries.mjs';
import {whatsappSender} from './whatsapp.mjs';
// Private aggregates use the trusted Studio role. Detailed results require an owner session.
const insightDay=offset=>new Date(Date.now()+28800000+offset*86400000).toISOString().slice(0,10);
const insightSources=['direct','facebook','instagram','tiktok','youtube','search','other'];
const insightActions=['views','clicks','starts','finishes','downloads','shares','nextsteps','registrations'];
const insightCounters=()=>({visits:0,views:0,clicks:0,starts:0,finishes:0,downloads:0,shares:0,nextsteps:0,registrations:0,leads:0,financial:0,career:0,guides:0});
const insightScope={
  email:"consent_scope='one_email_follow_up_v1' AND lower(email) NOT LIKE '%@example.invalid'",
  whatsapp:"consent_scope='one_whatsapp_follow_up_with_score_v1'",
  guide:"consent_scope='one_email_guide_v1' AND lower(email) NOT LIKE '%@example.invalid'"
};
const insightRow=async(request)=>{
  if(!request.body||request.headers.has('content-encoding')||Number(request.headers.get('content-length'))>4096||
    !/^application\/json(?:;\s*charset=utf-8)?$/i.test(request.headers.get('content-type')||''))return;
  const reader=request.body.getReader(),buf=new Uint8Array(4096);
  let n=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      if(value.length+n>4096){void reader.cancel().catch(()=>{});return}
      buf.set(value,n);n+=value.length;
    }
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)));
    if(data&&typeof data==='object'&&!Array.isArray(data))return data;
  }catch{}
};
async function insightMeasure(db,body,published){
  const {path,visit,action,source,consent}=body;
  if(consent!==true||Object.keys(body).length!==5||!insightActions.includes(action)||!insightSources.includes(source)||
    typeof visit!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(visit)||
    typeof path!=='string'||path.length>180||!/^\/(?:[a-z0-9-]+\/)*$/.test(path)||/^\/(?:studio|api|inbox)\//.test(path))return false;
  if(['starts','finishes'].includes(action)&&path!=='/scorecard/')return false;
  const post=path.match(/^\/blog\/([a-z0-9-]+)\/$/);
  if(['shares','nextsteps'].includes(action)&&!post)return false;
  const event=path.match(/^\/events\/([a-z0-9-]+)\/$/);
  const packaged=Object.hasOwn(published,path)&&published[path][0].startsWith('text/html');
  if((post||!packaged)&&path!=='/events/'){
    if(post){
      const row=await db.prepare('SELECT CASE WHEN queued IS NOT NULL AND go_live_ms<=? THEN queued ELSE live END AS content FROM studio_posts WHERE slug=?').bind(Date.now(),post[1]).first();
      if(!(row?.content||packaged)||row?.content==='null')return false;
    }else if(event){
      const row=await db.prepare('SELECT live FROM studio_events WHERE slug=? AND live IS NOT NULL').bind(event[1]).first();
      if(!row)return false;
      const e=JSON.parse(row.live);
      if(!e||Date.parse(e.start+':00+08:00')<=Date.now()||e.show&&Date.parse(e.show+':00+08:00')>Date.now())return false;
    }else return false;
  }
  const key=insightDay(0);
  const once=['starts','finishes'].includes(action);
  // Bound per-tab counts. Aggregate by MYT day and page without request URLs or time of day.
  const stmt=db.prepare('INSERT INTO studio_metrics(day,visit,path,source,'+action+') VALUES (?,?,?,?,1) '+
    'ON CONFLICT(day,visit,path) DO UPDATE SET '+action+'=MIN('+action+'+1,'+(once?1:250)+')').bind(key,visit,path,source);
  await stmt.run();
  await db.prepare("DELETE FROM studio_metrics WHERE rowid IN (SELECT rowid FROM studio_metrics WHERE day < ? LIMIT 500)").bind(insightDay(-179)).run();
  return true;
}
async function insightSummary(db,days){
  const dates=Array.from({length:days*2},(_,i)=>insightDay(1-2*days+i));
  const history=new Map(dates.map(date=>[date,{date,...insightCounters()}]));
  const from=dates[days],to=dates.at(-1),sources=new Map();
  const since=insightDay(-days*2)+' 16:00:00';
  const sourceOf=source=>{
    if(!sources.has(source))sources.set(source,{source,...insightCounters()});
    return sources.get(source);
  };
  const metrics="COUNT(DISTINCT visit) AS visits, SUM(views) AS views, SUM(clicks) AS clicks, SUM(starts) AS starts, SUM(finishes) AS finishes, SUM(downloads) AS downloads, SUM(shares) AS shares, SUM(nextsteps) AS nextsteps, SUM(registrations) AS registrations";
  const traffic=await db.prepare("SELECT day,source,"+metrics+" FROM studio_metrics WHERE day BETWEEN ? AND ? GROUP BY day,source").bind(dates[0],to).all();
  const pages=await db.prepare("SELECT path,"+metrics+" FROM studio_metrics WHERE day BETWEEN ? AND ? GROUP BY path ORDER BY views DESC,clicks DESC LIMIT 500").bind(from,to).all();
  const streams=['enquiries','rise_whatsapp','email_guides'].map((table,i)=>
    "SELECT path,source,requested_at,contacted_at,"+(i===0?"COALESCE(new_tool,resource)":"resource")+" AS resource,"+(i===2?1:0)+" AS guide FROM "+table+" WHERE "+Object.values(insightScope)[i]);
  const leads=await db.prepare("SELECT date(requested_at,'+8 hours') AS day,path,source,guide,COUNT(*) AS n FROM ("+
    streams.map(s=>s+' AND requested_at>=?').join(' UNION ALL ')+') GROUP BY day,path,source,guide').bind(since,since,since).all();
  const open=await db.prepare("SELECT path,guide,count(*) AS n FROM ("+
    streams.map(s=>s+' AND contacted_at IS NULL').join(' UNION ALL ')+') GROUP BY path,guide').bind().all();
  const pending={financial:0,career:0,guides:0};
  for(const item of open.results)pending[item.guide?'guides':item.path]+=item.n;
  for(const {day,source,...counts} of traffic.results){
    const row=history.get(day);
    if(!row)continue;
    for(const [key,v] of Object.entries(counts)){
      row[key]+=v;if(day>=from)sourceOf(source)[key]+=v;
    }
  }
  for(const {day,path,source,guide,n} of leads.results){
    const row=history.get(day);
    if(!row)continue;
    for(const item of day>=from?[row,sourceOf(source)]:[row]){
      if(guide)item.guides+=n;
      else {item.leads+=n;item[path]+=n}
    }
  }
  const resources=await db.prepare("SELECT resource,SUM(CASE WHEN guide=0 AND path='financial' THEN 1 ELSE 0 END) AS financial,"+
    "SUM(CASE WHEN guide=0 AND path='career' THEN 1 ELSE 0 END) AS career,SUM(guide) AS guides FROM ("+
    streams.map(s=>s+' AND requested_at>=?').join(' UNION ALL ')+') GROUP BY resource ORDER BY COUNT(*) DESC,resource')
    .bind(...streams.map(()=>insightDay(-days)+' 16:00:00')).all();
  const allRows=[...history.values()],daily=allRows.slice(days);
  const sum=rows=>{const totals=insightCounters();for(const d of rows)for(const key in totals)totals[key]+=d[key];return totals};
  return {days,from,to,totals:sum(daily),previous:sum(allRows.slice(0,days)),pending,daily,resources:resources.results,
    sources:[...sources.values()].sort((a,b)=>b.visits-a.visits||b.leads-a.leads),pages:pages.results};
}
const insightResources=['rise','insurance-gap','cash-flow','income-growth','investment','education','retirement','estate'];
const insightTests="lower(email) IN ('balladk-financial-test@example.invalid','balladk-career-test@example.invalid')";
const insightChannels={email:'enquiries',whatsapp:'rise_whatsapp',guide:'email_guides'};
// Each row represents one permission, never a combined marketing profile.
// A phone or email can belong to more than one person. Never join responses by contact.
function insightProjection(via,owner,detail=false){
  const reply=via==='email'||via==='whatsapp', wa=via==='whatsapp', guide=via==='guide';
  const projection=[
    'id',"CASE WHEN withdrawn_at IS NULL THEN name ELSE 'Request #' || id END AS name",'path','source','requested_at','contacted_at','withdrawn_at',
    reply?'flagged,due,crm_revision':'0 AS flagged,NULL AS due,0 AS crm_revision',
    "'"+via+"' AS via",
    via==='email'||via==='test'?'COALESCE(new_tool,resource) AS resource':'resource',
    wa||guide?'status AS delivery':'owner_alert AS delivery',
    wa&&owner?'CASE WHEN withdrawn_at IS NULL THEN score END AS score':'NULL AS score',
    owner&&reply?'result_json IS NOT NULL AS shared':'0 AS shared',
    'NULL AS event_id','NULL AS event_title'
  ];
  const contact='CASE WHEN withdrawn_at IS NULL THEN '+(wa?'phone':'email')+' END';
  if(detail){
    projection.push(contact+' AS contact',reply?'team_note':'NULL AS team_note');
    if(owner&&reply)projection.push('result_json');
  }else projection.push(contact+' AS search_contact');
  return 'SELECT '+projection.join(',')+' FROM '+(via==='test'?'enquiries':insightChannels[via])+
      ' WHERE '+(via==='test'?insightTests:insightScope[via]);
}
function insightBookings(detail=false){
  return "SELECT s.id,s.name,'event' AS path,s.source,s.requested_at,NULL AS contacted_at,NULL AS withdrawn_at,0 AS flagged,NULL AS due,0 AS crm_revision,"+
    "'event' AS via,'event' AS resource,s.status AS delivery,NULL AS score,0 AS shared,s.event_id,"+
    "COALESCE(json_extract(e.live,'$.title'),json_extract(e.draft,'$.title'),e.slug) AS event_title,s.email AS "+(detail?'contact':'search_contact')+
    " FROM event_signups s JOIN studio_events e ON e.id=s.event_id WHERE s.consent_scope='event_booking_v1'";
}
async function insightLeads(db,q,owner){
  const {stage='pending',path='all',via='all',source='all',page=1,term='',resource='all'}=q;
  const replies="via IN ('email','whatsapp')",pending=replies+' AND contacted_at IS NULL';
  const conditions={all:'1=1',pending,priority:pending+' AND flagged=1',due:pending+" AND due<='"+insightDay(0)+"'",
    withdrawn:'withdrawn_at IS NOT NULL',replied:replies+' AND contacted_at IS NOT NULL AND withdrawn_at IS NULL',guides:"via='guide' AND contacted_at IS NULL",sent:"via='guide' AND contacted_at IS NOT NULL AND withdrawn_at IS NULL",
    ...(owner?{shared:'shared=1',events:"via='event'",tests:"via='test'"}:{})};
  if(typeof stage!=='string'||!Object.hasOwn(conditions,stage)||!['all','financial','career'].includes(path)||
    !['all','email','whatsapp','guide',...(owner?['event']:[])].includes(via)||!['all',...insightSources].includes(source)||
    !['all',...insightResources].includes(resource)||!Number.isInteger(page)||page<1||page>50000||
    typeof term!=='string'||term.length>100||/[\p{Cc}\p{Cf}]/u.test(term))return null;
  const sources=stage==='tests'?[insightProjection('test',true)]:[
    ...Object.keys(insightChannels).map(key=>insightProjection(key,owner)),
    ...(owner?[insightBookings()]:[])
  ];
  const filters=['1=1'],args=[];
  for(const [key,val] of Object.entries({path,via,source,resource}))if(val!=='all'){filters.push(key+'=?');args.push(val)}
  if(term.trim()){
    const search=term.trim();
    filters.push("instr(lower(name||' '||search_contact||' '||COALESCE(event_title,'')),lower(?))>0");
    args.push(search);
  }
  const base=' FROM ('+sources.join(' UNION ALL ')+') WHERE '+filters.join(' AND ');
  const stats=await db.prepare('SELECT '+Object.entries(conditions).map(([key,cond])=>
    'COUNT(CASE WHEN '+cond+' THEN 1 END) AS "'+key+'"').join(',')+base).bind(...args).first();
  const size=20;
  const current=Math.min(page,Math.max(1,Math.ceil(stats[stage]/size)));
  const fields='id,name,path,source,requested_at,contacted_at,withdrawn_at,flagged,due,crm_revision,via,resource,delivery,score,shared,event_id,event_title';
  const rows=await db.prepare('SELECT '+fields+base+' AND '+conditions[stage]+
    ' ORDER BY '+(stage==='all'?'':"flagged DESC, due IS NULL ASC, due ASC, ")+
    "COALESCE(withdrawn_at,contacted_at,requested_at) DESC,id DESC,via ASC LIMIT ? OFFSET ?").bind(...args,size,(current-1)*size).all();
  return {rows:rows.results,stats:{...stats,total:stats.all},page:current,size};
}
function insightReport(raw,resource){
  if(typeof raw!=='string')return null;
  try{
    const r=JSON.parse(raw);
    if(r?.version!==1||r.consent!=='share_report_v1'||r.kind!==(resource==='rise'?'rise':'calculator'))return null;
    const text=v=>typeof v==='string'?v:'';
    const score=v=>Number.isInteger(v)&&v>=0&&v<=100?v:null;
    const list=v=>Array.isArray(v)?v:[];
    return {version:r.version,consent:r.consent,kind:r.kind,title:text(r.title),summary:text(r.summary),score:score(r.score),priority:text(r.priority),reason:text(r.reason),
      opener:text(r.opener),steps:list(r.steps).map(text),disclaimer:text(r.disclaimer),
      pillars:list(r.pillars).map(v=>({name:text(v.name),score:score(v.score)})),
      metrics:list(r.metrics).map(v=>({label:text(v.label),value:text(v.value)})),
      answers:list(r.answers).map(v=>({section:text(v.section),question:text(v.question),answer:text(v.answer),focus:v.focus===true}))};
  }catch{return null}
}
async function insightDetail(db,via,id,owner,site){
  const query=via==='event'?insightBookings(true)+' AND s.id=?':insightProjection(via,owner,true)+' AND id=?';
  const row=await db.prepare(query).bind(id).first();
  if(!row)return null;
  const {result_json,...record}=row;
  if(owner&&record.shared)record.result=insightReport(result_json,record.resource);
  if(via==='guide'&&!record.withdrawn_at)record.checklist=guideText(row.path,row.resource,row.name,site);
  return record;
}
// Identity and role are verified by the Studio gate, never supplied in the body.
export async function insights(request,env,published,role,canLeads=role==='owner'){
  const url=new URL(request.url),route=url.pathname;
  const measure=route==='/api/measure',leads=route==='/api/studio/insights/leads',owner=role==='owner';
  if(!measure&&!leads&&route!=='/api/studio/insights')return null;
  const reply=(data,status=200)=>Response.json(data,{status,headers:{
    'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'}});
  const denied=()=>reply({error:'Access denied.'},403);
  const invalid=()=>reply({error:'Check your selection and try again.'},400);
  const stale=()=>reply({error:'This request has changed. Refresh before making another edit.'},409);
  if(!measure&&(leads?canLeads!==true:!['owner','publisher','editor'].includes(role)))return denied();
  try{
    const db=env.DB;
    if(!measure&&!leads){
      if(request.method!=='GET')return reply({error:'Use GET.'},405);
      const days=Number(url.searchParams.get('days')||'30');
      if(![7,14,30,90].includes(days))return invalid();
      return reply(await insightSummary(db,days));
    }
    if(request.method!=='POST')return reply({error:'Use POST.'},405);
    const h=request.headers;
    if(h.get('origin')!==url.origin||(h.has('sec-fetch-site')&&h.get('sec-fetch-site')!=='same-origin'))return denied();
    if(measure&&(h.get('DNT')==='1'||h.get('Sec-GPC')==='1'))return denied();
    const data=await insightRow(request);
    if(!data)return invalid();
    if(measure)return await insightMeasure(db,data,published)?reply({ok:true}):invalid();
    const {id,via,revision,action,due,note,flagged}=data;
    if(!owner&&(['test','event'].includes(via)||['tests','events','shared'].includes(data.stage)||['removeReport','withdraw','testAlert'].includes(action)))return denied();
    if(action==='list'){
      const list=await insightLeads(db,data,owner);
      if(!list)return invalid();
      if(owner)list.alertChannel=ownerMail(env)?'Email':whatsappSender(env)?'WhatsApp':null;
      return reply(list);
    }
    if(action==='testAlert'){
      if(!['financial','career'].includes(data.path)||data.confirm!==true||Object.keys(data).length!==3)return invalid();
      const send=ownerMail(env)||whatsappSender(env);
      if(!send)return reply({error:'Connect a verified sender and receiving address before testing.'},503);
      const test=data.path==='financial'?{name:'TEST Aina',phone:'+447700900123',score:66}:{name:'TEST Kumar',phone:'+447700900124',score:74};
      return reply({status:await send({...test,path:data.path})});
    }
    if(!['email','whatsapp','guide','event','test'].includes(via)||!Number.isSafeInteger(id)||id<1)return invalid();
    if(action==='detail'){
      const record=await insightDetail(db,via,id,owner,env.EMAIL_SITE_URL||(url.protocol==='https:'?url.origin:undefined));
      return record?reply({record}):reply({error:'This record is no longer available.'},404);
    }
    if(!Number.isSafeInteger(revision)||revision<0)return invalid();
    if(action==='withdraw'){
      if(!Object.hasOwn(insightChannels,via)||data.confirm!==true||(via==='guide'&&revision!==0))return invalid();
      // One verified request only. Preserve existing closure time for prior replies.
      // Remove shared answers and notes atomically, including for previously answered requests.
      const clear=via==='guide'?'':',flagged=0,due=NULL,team_note=NULL,crm_revision=crm_revision+1,'+
        'report_erased_at=CASE WHEN result_json IS NOT NULL THEN CURRENT_TIMESTAMP ELSE report_erased_at END,result_json=NULL';
      const result=await db.prepare('UPDATE '+insightChannels[via]+
        ' SET withdrawn_at=CURRENT_TIMESTAMP,contacted_at=COALESCE(contacted_at,CURRENT_TIMESTAMP)'+clear+
        ' WHERE id=? AND withdrawn_at IS NULL AND '+insightScope[via]+(via==='guide'?'':' AND crm_revision=?'))
        .bind(...(via==='guide'?[id]:[id,revision])).run();
      return result.meta?.changes===1?reply({ok:true}):stale();
    }
    if(via==='guide'){
      if(action!=='sent'||revision!==0)return invalid();
      const sent=await db.prepare('UPDATE email_guides SET contacted_at=CURRENT_TIMESTAMP WHERE id=? AND contacted_at IS NULL AND '+insightScope.guide).bind(id).run();
      return sent?.meta?.changes===1?reply({ok:true}):stale();
    }
    if(!['email','whatsapp'].includes(via))return invalid();
    const table=insightChannels[via],guard=' WHERE id=? AND withdrawn_at IS NULL AND crm_revision=? AND '+insightScope[via];
    let change;
    if(action==='replied'){
      change=db.prepare('UPDATE '+table+' SET contacted_at=CURRENT_TIMESTAMP,crm_revision=crm_revision+1'+guard+' AND contacted_at IS NULL').bind(id,revision);
    }else if(action==='edit'){
      if(typeof note!=='string'||note.length>500||/[\p{Cc}\p{Cf}]/u.test(note.replace(/[\n\r]/g,''))||typeof flagged!=='boolean'||
        typeof due!=='string'||(due!==''&&(!/^20\d\d-\d\d-\d\d$/.test(due)||!Number.isFinite(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due)))return invalid();
      change=db.prepare('UPDATE '+table+' SET flagged=?, due=?, team_note=?,crm_revision=crm_revision+1'+guard+' AND contacted_at IS NULL').bind(flagged?1:0,due||null,note.trim()||null,id,revision);
    }else if(action==='removeReport'&&data.confirm===true){
      change=db.prepare('UPDATE '+table+' SET result_json=NULL,report_erased_at=CURRENT_TIMESTAMP,crm_revision=crm_revision+1'+guard+' AND result_json IS NOT NULL').bind(id,revision);
    }else return invalid();
    const result=await change.run();
    return result.meta?.changes===1?reply({ok:true}):stale();
  }catch{return reply({error:'Cannot load these records at the moment. Please try again.'},503)}
}
