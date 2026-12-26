// Private aggregates use the trusted Studio role. Contact data is served only on the owner route.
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
    "SELECT path,source,requested_at,contacted_at,"+(i===2?1:0)+" AS guide FROM "+table+" WHERE "+Object.values(insightScope)[i]);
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
  const allRows=[...history.values()],daily=allRows.slice(days);
  const sum=rows=>{const totals=insightCounters();for(const d of rows)for(const key in totals)totals[key]+=d[key];return totals};
  return {days,from,to,totals:sum(daily),previous:sum(allRows.slice(0,days)),pending,daily,
    sources:[...sources.values()].sort((a,b)=>b.visits-a.visits||b.leads-a.leads),pages:pages.results};
}
async function insightLeads(db,q){
  const stage=q.stage||'pending',path=q.path||'all',via=q.via||'all',source=q.source||'all',page=q.page||1;
  const term=q.term??'';
  if(!['pending','priority','due','replied','all'].includes(stage)||!['all','financial','career'].includes(path)||
    !['all','email','whatsapp'].includes(via)||!['all',...insightSources].includes(source)||!Number.isInteger(page)||page<1||page>50000||
    typeof term!=='string'||term.length>100)return null;
  const parts='id,name,path,source,requested_at,contacted_at,flagged,due,team_note,crm_revision';
  const combined="SELECT "+parts+",'email' AS via,email AS contact,NULL AS score,COALESCE(new_tool,resource) AS resource,owner_alert AS delivery FROM enquiries WHERE "+insightScope.email+
    " UNION ALL SELECT "+parts+",'whatsapp' AS via,phone AS contact,score,resource,status AS delivery FROM rise_whatsapp WHERE "+insightScope.whatsapp;
  const filters=['1=1'],args=[];
  for(const [key,val] of Object.entries({path,via,source}))if(val!=='all'){filters.push(key+'=?');args.push(val)}
  if(term.trim()){
    filters.push("instr(lower(name||' '||contact),lower(?))>0");args.push(term.trim());
  }
  const base=' FROM ('+combined+') WHERE '+filters.join(' AND ');
  const pending='contacted_at IS NULL',priority=pending+' AND flagged=1',due=pending+" AND due<='"+insightDay(0)+"'";
  const stats=await db.prepare('SELECT COUNT(*) AS total, COUNT(CASE WHEN '+pending+' THEN 1 END) AS pending, COUNT(CASE WHEN '+priority+' THEN 1 END) AS priority, COUNT(CASE WHEN '+due+' THEN 1 END) AS due'+base).bind(...args).first();
  const condition={all:'1=1',pending,priority,due,replied:'contacted_at IS NOT NULL'}[stage];
  const size=20;
  const rows=await db.prepare('SELECT *'+base+' AND '+condition+
    ' ORDER BY contacted_at IS NULL DESC, flagged DESC, due IS NULL ASC, due ASC, requested_at DESC,id DESC,via ASC LIMIT ? OFFSET ?').bind(...args,size,(page-1)*size).all();
  return {rows:rows.results,stats:{...stats,all:stats.total,replied:stats.total-stats.pending},page,size};
}
// Identity and role are verified by the Studio gate, never supplied in the body.
export async function insights(request,env,published,role){
  const url=new URL(request.url),route=url.pathname;
  const measure=route==='/api/measure',leads=route==='/api/studio/insights/leads';
  if(!measure&&!leads&&route!=='/api/studio/insights')return null;
  const reply=(data,status=200)=>Response.json(data,{status,headers:{
    'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'}});
  const denied=()=>reply({error:'Access denied.'},403);
  const invalid=()=>reply({error:'Check your selection and try again.'},400);
  if(!measure&&role!=='owner'&&(leads||!['publisher','editor'].includes(role)))return denied();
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
    if(data.action==='list'){
      const list=await insightLeads(db,data);
      return list?reply(list):invalid();
    }
    const {id,via,revision,action,due,note,flagged}=data;
    const table=via==='email'?'enquiries':via==='whatsapp'?'rise_whatsapp':null;
    if(!table||!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(revision)||revision<0)return invalid();
    let change;
    if(action==='replied'){
      change=db.prepare("UPDATE "+table+" SET contacted_at=CURRENT_TIMESTAMP,crm_revision=crm_revision+1 WHERE id=? AND crm_revision=? AND contacted_at IS NULL AND "+insightScope[via]).bind(id,revision);
    }else if(action==='edit'){
      if(typeof note!=='string'||note.length>500||/[\p{Cc}\p{Cf}]/u.test(note.replace(/[\n\r]/g,''))||typeof flagged!=='boolean'||
        typeof due!=='string'||(due!==''&&(!/^20\d\d-\d\d-\d\d$/.test(due)||!Number.isFinite(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due)))return invalid();
      change=db.prepare("UPDATE "+table+" SET flagged=?, due=?, team_note=?,crm_revision=crm_revision+1 WHERE id=? AND crm_revision=? AND contacted_at IS NULL AND "+insightScope[via]).bind(flagged?1:0,due||null,note.trim()||null,id,revision);
    }else return invalid();
    const result=await change.run();
    if(result.meta?.changes!==1)return reply({error:'This request has changed. Refresh before making another edit.'},409);
    return reply({ok:true});
  }catch{return reply({error:'Cannot load these records at the moment. Please try again.'},503)}
}
