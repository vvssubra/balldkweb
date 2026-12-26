import {ownerMail} from './enquiries.mjs';
// Only the trusted domain adapter can supply these identity headers.
// The verified address authenticates a person. Team grants authorise what they can do.
const teamRoles=new Set(['editor','publisher','inbox','editor+inbox','publisher+inbox','disabled']);
function teamEmail(raw){
  if(typeof raw!=='string')return '';
  const s=raw.trim().toLowerCase();
  if(s.length>254||s.indexOf('@')>64||s.startsWith('.')||s.includes('..')||s.includes('.@'))return '';
  return /^[a-z0-9.!#$%&'*+\/=?^_\x60{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(s)?s:'';
}
function teamIdentity(request){
  const id=request.headers.get('oai-authenticated-user-id')?.trim();
  return id&&!id.includes(',')?teamEmail(request.headers.get('oai-authenticated-user-email')):'';
}
function teamConfigured(env){
  const emails=value=>new Set(String(value||'').split(',').map(teamEmail).filter(Boolean));
  const editors=emails(env.CMS_EDITORS),publishers=emails(env.CMS_PUBLISHERS),inbox=emails(env.INBOX_STAFF);
  const members=new Map();
  for(const email of new Set([...editors,...publishers,...inbox])){
    const content=publishers.has(email)?'publisher':editors.has(email)?'editor':'';
    const role=[content,inbox.has(email)?'inbox':''].filter(Boolean).join('+');
    members.set(email,{email,role,revision:0,created_at:null});
  }
  return members;
}

// Called before any role checks, including draft media and legacy inbox paths.
// Per-request values only. Never write to the shared Worker bindings or cache decisions.
export async function resolveTeam(request,env){
  const owner=teamEmail(env.INBOX_OWNER),email=teamIdentity(request);
  if(owner&&email===owner)return env;
  const access={...env,CMS_EDITORS:'',CMS_PUBLISHERS:'',INBOX_STAFF:''};
  if(!owner||!email||!env.DB)return {...access,INBOX_OWNER:owner};
  try{
    const rows=await env.DB.prepare(
      'SELECT role FROM studio_team_changes WHERE email=? ORDER BY revision DESC LIMIT 1'
    ).bind(email).all();
    if(!rows?.success||!Array.isArray(rows.results))return access;
    const role=rows.results.length?rows.results[0].role:teamConfigured(env).get(email)?.role;
    if(!teamRoles.has(role)||role==='disabled')return access;
    const grants=role.split('+');
    if(grants.includes('publisher'))access.CMS_PUBLISHERS=email;
    if(grants.includes('editor'))access.CMS_EDITORS=email;
    if(grants.includes('inbox'))access.INBOX_STAFF=email;
  }catch{
    // A missing migration or D1 failure must not reinstate a revoked legacy grant.
    return access;
  }
  return access;
}

async function teamInput(request){
  if(!request.body||Number(request.headers.get('content-length'))>1536)return null;
  const reader=request.body.getReader(),bytes=new Uint8Array(1536);
  let n=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if(n+value.byteLength>bytes.length){
      void reader.cancel().catch(()=>{});
      return null;
    }
    bytes.set(value,n);
    n+=value.byteLength;
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
}

export async function teamApi(request,env,role){
  const owner=teamEmail(env.INBOX_OWNER),headers=request.headers;
  const reply=(data,status=200)=>new Response(request.method==='HEAD'?null:JSON.stringify(data),{
    status,headers:{
      'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',
      'X-Robots-Tag':'noindex,nofollow','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
      'Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
    }
  });
  const deny=()=>reply({error:'Only the Studio owner can manage team access.'},403);
  if(role!=='owner'||!owner||teamIdentity(request)!==owner)return deny();
  const url=new URL(request.url);
  if(headers.has('sec-fetch-site')&&!['same-origin','none'].includes(headers.get('sec-fetch-site')))return deny();
  if(url.search)return reply({error:'Use the Team access page.'},400);
  const unavailable=()=>reply({error:'Team access is unavailable. Refresh before trying again.'},503);
  if(!env.DB)return unavailable();
  try{
    const grants=teamConfigured(env);
    if(['GET','HEAD'].includes(request.method)){
      const current=await env.DB.prepare(`SELECT c.email,c.role,c.revision,c.created_at FROM studio_team_changes c
        JOIN (SELECT email,MAX(revision) AS revision FROM studio_team_changes GROUP BY email) latest
        ON latest.email=c.email AND latest.revision=c.revision`).bind().all();
      const audit=await env.DB.prepare(`SELECT email,actor,previous,role,created_at
        FROM studio_team_changes ORDER BY id DESC LIMIT 40`).bind().all();
      if(!current?.success||!audit?.success)return unavailable();
      for(const row of current.results)grants.set(row.email,row);
      grants.delete(owner);
      const members=[...grants.values()].sort((a,b)=>Number(a.role==='disabled')-Number(b.role==='disabled')||a.email.localeCompare(b.email));
      const delivery={configured:!!ownerMail(env),from:env.EMAIL_FROM||'',to:env.EMAIL_OWNER||''};
      return reply({owner,members,history:audit.results,delivery});
    }
    if(request.method!=='POST')return reply({error:'Method not allowed.'},405);
    if(headers.get('origin')!==url.origin||
       (headers.has('sec-fetch-site')&&headers.get('sec-fetch-site')!=='same-origin'))return deny();
    if(headers.has('content-encoding')||!/^application\/json(?:;\s*charset=utf-8)?$/i.test(headers.get('content-type')||'')){
      return reply({error:'Use the Team access form.'},415);
    }
    const invalid=()=>reply({error:'Check the email address and access level.'},400);
    let input;
    try{input=await teamInput(request)}catch{return invalid()}
    if(!input||Object.keys(input).sort().join(',')!=='email,previous,revision,role')return invalid();
    const email=teamEmail(input.email),{role:next,revision,previous}=input;
    if(!email||email===owner||!teamRoles.has(next)||next===previous||
       !(teamRoles.has(previous)||previous==='none')||next==='disabled'&&previous==='none'||
       !Number.isSafeInteger(revision)||revision<0||revision>=Number.MAX_SAFE_INTEGER)return invalid();
    const conflict=()=>reply({error:'This member’s access has changed. Refresh and review it before saving.'},409);
    const prior=grants.get(email)?.role||'none';
    if(!revision&&prior!==previous)return conflict();
    // A single conditional INSERT both changes access and records the audit event.
    // A stale browser tab cannot undo a newer revocation.
    const saved=await env.DB.prepare(`INSERT INTO studio_team_changes(email,revision,previous,role,actor)
      SELECT ?,?,?,?,?
      WHERE COALESCE((SELECT revision FROM studio_team_changes WHERE email=? ORDER BY revision DESC LIMIT 1),0)=?
        AND COALESCE((SELECT role FROM studio_team_changes WHERE email=? ORDER BY revision DESC LIMIT 1),?)=?`)
      .bind(email,revision+1,previous,next,owner,email,revision,email,prior,previous).run();
    if(!saved?.success)return unavailable();
    if(saved.meta?.changes!==1)return conflict();
    return reply({ok:true,revision:revision+1});
  }catch{return unavailable()}
}
