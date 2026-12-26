import {canPublish} from './studio.mjs';
// Event editions are independent of page drafts. All entered times are local to Malaysia.
const evEsc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const evPath=slug=>'/events/'+slug+'/';
const evLocal=v=>Date.parse(v+':00+08:00');
const evHours=(v,day=true)=>new Date(evLocal(v)).toLocaleString('en-MY',{
 timeZone:'Asia/Kuala_Lumpur',...(day?{weekday:'short',day:'numeric',month:'short',year:'numeric'}:{}),hour:'numeric',minute:'2-digit',hour12:true});
const evDate=e=>evHours(e.start)+' – '+evHours(e.end,e.end.slice(0,10)!==e.start.slice(0,10))+' MYT';
const evActive=(e,now=Date.now())=>!!e&&(!e.show||evLocal(e.show)<=now)&&evLocal(e.start)>now;
const evSpots=['/','/financial/','/career/','/resources/','/blog/'];
const evFrom=r=>({...r,draft:r.draft?JSON.parse(r.draft):null,live:r.live?JSON.parse(r.live):null});
const evSummary='SELECT e.*, COUNT(CASE WHEN s.status=\'checked\' THEN 1 END) AS checked, COUNT(CASE WHEN s.status=\'confirmed\' THEN 1 END) AS confirmed, COUNT(CASE WHEN s.status=\'waitlist\' THEN 1 END) AS waitlist, COUNT(CASE WHEN s.status=\'cancelled\' THEN 1 END) AS cancelled FROM studio_events e LEFT JOIN event_signups s ON e.id=s.event_id ';
async function evLive(env){
 const {results}=await env.DB.prepare('SELECT slug,live FROM studio_events WHERE live IS NOT NULL').bind().all();
 return results.map(r=>({slug:r.slug,...JSON.parse(r.live)})).filter(e=>evActive(e)).sort((a,b)=>a.start.localeCompare(b.start));
}
export async function eventMedia(env,path){
 if(!/^\/media\/[0-9a-f-]{36}\.webp$/.test(path))return false;
 try{return (await evLive(env)).some(e=>e.image===path)}catch{return false}
}
function evCheck(raw){
 const require=(ok,why)=>{if(!ok)throw Error(why)};
 function text(k,n,required=true){
   const v=raw?.[k]??'';
   require(typeof v==='string'&&v.length<=n&&(!required||v.trim())&&!/[\p{Cs}\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e]/u.test(v)&&(!v.includes('\n')||k==='agenda'),'Check '+k+' (up to '+n+' characters).');
   return v.trim();
 }
 const title=text('title',105),summary=text('summary',420),agenda=text('agenda',2800,false);
 const format=text('format',30),location=text('location',150);
 const start=text('start',16),end=text('end',16),show=text('show',16,false);
 const image=text('image',200,false),alt=text('alt',170,!!image);
 const style=text('style',20),mode=text('mode',20);
 const placements=raw.placements;
 require(Array.isArray(placements)&&placements.length<=5&&placements.every(p=>evSpots.includes(p)),'Select the pages to promote on.');
 require(['Workshop','Webinar','Career preview','Seminar','Training','Meet-up'].includes(format),'Choose an event format.');
 require(['spotlight','banner','card'].includes(style),'Choose a promotion style.');
 require(['internal','external','whatsapp'].includes(mode),'Choose a registration option.');
 require(!image||/^\/media\/[0-9a-f-]{36}\.webp$/.test(image)||/^\/assets\/[\w/-]+\.(?:jpg|webp)$/.test(image),'Choose a photo from the library.');
 const validDate=s=>/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(s)&&Number.isFinite(evLocal(s))&&new Date(evLocal(s)+28800000).toISOString().slice(0,16)===s;
 require(validDate(start)&&validDate(end)&&start<end,'Choose an end after the start time.');
 require(!show||validDate(show)&&show<start,'Schedule promotion before the event starts.');
 const link=mode==='external'?text('link',550):'';
 if(link){
   let url;
   try{url=new URL(link)}catch{}
   require(url?.protocol==='https:'&&url.hostname.includes('.')&&!url.username&&!url.password&&!/[\s\\]/.test(link),'Use an HTTPS registration link.');
 }
 const capacity=mode==='internal'?raw.capacity:0;
 if(mode==='internal')require(Number.isInteger(capacity)&&capacity>=1&&capacity<=1000,'Enter 1 to 1,000 seats.');
 return {title,start,end,show,format,location,image,alt,summary,agenda,style,placements:[...new Set(placements)],mode,link,capacity,waitlist:mode==='internal'&&raw.waitlist===true};
}
async function evPayload(request,max){
 if(!request.body||Number(request.headers.get('Content-Length'))>max)return null;
 const reader=request.body.getReader(),buf=new Uint8Array(max);
 let len=0;
 try{
  while(true){
    const {value,done}=await reader.read();
    if(done)return new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,len));
    if(len+value.length>max){void reader.cancel().catch(()=>{});return null}
    buf.set(value,len);len+=value.length;
  }
 }catch{return null}
}
async function evManage(request,url,env,published,role,send,fail){
 const db=env.DB,owner=role==='owner';
 if(!canPublish(role)&&role!=='editor')return fail('Sign in to manage sessions.',403);
 const guests=async id=>{
   if(!owner)return fail('Owner access required.',403);
   if(!Number.isSafeInteger(id)||id<1)return fail('Choose an event.');
   const rows=await db.prepare('SELECT id,name,email,status,source,requested_at FROM event_signups WHERE event_id=? ORDER BY requested_at,id').bind(id).all();
   return send({guests:rows.results});
 };
 const listing=async id=>{
   const rows=await db.prepare(evSummary+'GROUP BY e.id ORDER BY e.updated_at DESC,e.id DESC').bind().all();
   return send({events:rows.results.map(evFrom),id:id||null});
 };
 if(request.method!=='POST')return url.searchParams.has('guests')?guests(Number(url.searchParams.get('guests'))):listing();
 if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(request.headers.get('Content-Type')||''))return fail('Use the event form.',415);
 const buf=await evPayload(request,25000);
 if(!buf)return fail('Shorten the event details.',413);
 let data;try{data=JSON.parse(buf)}catch{}
 if(!data||typeof data!=='object')return fail('Invalid event details.');
 const {id,action,revision}=data;
 // Attendance changes expose guest details, so they stay owner-only.
 if(!owner&&action!=='save'&&!(canPublish(role)&&['publish','unpublish'].includes(action)))return fail('Only the owner can do this.',403);
 if(id!==undefined&&id!==null&&(!Number.isSafeInteger(id)||id<1))return fail('Choose an event.');
 const current=id?await db.prepare(evSummary+'WHERE e.id=? GROUP BY e.id').bind(id).first():null;
 if(id&&!current)return fail('Event not found.',404);
 if(action==='attendance'){
   if(!id||!Number.isSafeInteger(data.guest))return fail('Choose a guest.');
   const transitions={confirmed:['checked','cancelled'],checked:['confirmed'],waitlist:['confirmed','cancelled']};
   if(!Object.hasOwn(transitions,data.from)||!transitions[data.from].includes(data.to))return fail('Choose a valid change.');
   const promotion=data.from==='waitlist'&&data.to==='confirmed';
   const live=current.live&&JSON.parse(current.live);
   if(promotion&&(!live||live.mode!=='internal'||evLocal(live.end)<=Date.now()))return fail('Publish the booking form before allocating seats.');
   const check=promotion?" AND (SELECT COUNT(*) FROM event_signups WHERE event_id=? AND status IN ('confirmed','checked')) < ? AND EXISTS(SELECT 1 FROM studio_events WHERE id=? AND revision=?)":'';
   const op=await db.prepare('UPDATE event_signups SET status=? WHERE id=? AND event_id=? AND status=?'+check)
    .bind(data.to,data.guest,id,data.from,...(promotion?[id,live.capacity,id,current.revision]:[])).run();
   if(op.meta?.changes!==1)return fail('No spare seat or this record changed. Reload the guest list.',409);
   return guests(id);
 }
 if(id&&current.revision!==revision)return fail('Another editor has saved a change. Refresh and check the latest draft.',409);
 if(!id&&action!=='save')return fail('Save the draft first.');
 let result;
 if(action==='save'){
   let draft;try{draft=evCheck(data.draft)}catch(e){return fail(e.message)}
   if(draft.image){
     const ok=draft.image.startsWith('/media/')?await db.prepare('SELECT 1 AS present FROM studio_images WHERE src=?').bind(draft.image).first():Object.hasOwn(published,draft.image);
     if(!ok)return fail('That photo is unavailable.');
   }
   if(id){
     result=await db.prepare('UPDATE studio_events SET draft=?,updated_at=CURRENT_TIMESTAMP,revision=revision+1 WHERE id=? AND revision=?').bind(JSON.stringify(draft),id,revision).run();
   }else{
     if(typeof data.slug!=='string'||data.slug.length>80||!(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).test(data.slug))return fail('Choose a URL with lowercase letters, numbers and single hyphens.');
     result=await db.prepare('INSERT INTO studio_events(slug,draft) SELECT ?,? WHERE (SELECT COUNT(*) FROM studio_events)<250 ON CONFLICT(slug) DO NOTHING').bind(data.slug,JSON.stringify(draft)).run();
     if(result.meta?.changes!==1)return fail('Choose a different event URL or check the 250-event limit.',409);
     return listing(result.meta.last_row_id);
   }
 }else if(action==='publish'){
   const draft=JSON.parse(current.draft);
   if(evLocal(draft.start)<=Date.now())return fail('Choose a future start time.');
   if(draft.image.startsWith('/media/')&&!await db.prepare('SELECT 1 AS present FROM studio_images WHERE src=?').bind(draft.image).first())return fail('Choose a current library photo.');
   result=await db.prepare("UPDATE studio_events SET live=draft,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=? AND (SELECT count(*) FROM event_signups WHERE event_id=? AND status IN ('checked','confirmed'))<=? AND (?=1 OR NOT EXISTS(SELECT 1 FROM event_signups WHERE event_id=? AND status='waitlist'))")
      .bind(id,revision,id,draft.capacity,draft.mode==='internal'?1:0,id).run();
   if(result.meta?.changes!==1)return fail('Check confirmed seats, the waiting list and edits from other sessions.',409);
 }else if(action==='unpublish'){
   result=await db.prepare('UPDATE studio_events SET live=NULL,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?').bind(id,revision).run();
 }else return fail('Unknown event action.');
 if(result.meta?.changes!==1)return fail('Another editor has changed this event. Refresh to continue.',409);
 return listing(id);
}
function evPromo(e){
 const h=evEsc;
 return '<article class="ev-promo ev-'+e.style+'">'+(e.image?'<img loading="lazy" src="'+h(e.image)+'" alt="'+h(e.alt)+'">':'<div class="ev-date"><b>'+e.start.slice(8,10)+'</b>'+new Date(evLocal(e.start)).toLocaleString('en-GB',{month:'short',timeZone:'Asia/Kuala_Lumpur'})+'</div>')+
 '<div><p class="eyebrow">'+h(e.format)+'</p><h2>'+h(e.title)+'</h2><p><strong>'+evHours(e.start)+' MYT</strong> · '+h(e.location)+'</p>'+(e.style==='banner'?'':'<p>'+h(e.summary)+'</p>')+
 '</div><a class="btn primary" href="'+evPath(e.slug)+'">View event</a></article>';
}
export async function promoteEvents(request,env,path,html){
 if(!env?.DB||!evSpots.includes(path)&&path!=='/sitemap.xml')return html;
 try{
   const events=await evLive(env);
   if(path==='/sitemap.xml'){
     const root=evEsc(new URL(request.url).origin);
     return html.replace('</urlset>',()=>['/events/',...events.map(e=>evPath(e.slug))].map(link=>'<url><loc>'+root+link+'</loc></url>').join('')+'</urlset>');
   }
   const selected=events.filter(e=>e.placements.includes(path));
   if(!selected.length)return html;
   const block='<section class="ev-reel" aria-label="Upcoming events"><div class="wrap">'+selected.slice(0,3).map(evPromo).join('')+'<a class="under" href="/events/">See all events</a></div></section>';
   const marker=path==='/'&&html.includes('</aside>')?'</aside>':'<main id="main" tabindex="-1">';
   return html.replace(marker,()=>marker+block).replace('</head>','<link rel="stylesheet" href="/eventdesk.css"></head>');
 }catch{return html}
}
function evICS(e,url){
 const esc=s=>s.replaceAll('\\','\\\\').replaceAll(';','\\;').replaceAll(',','\\,').replaceAll('\n','\\n');
 const stamp=d=>new Date(d).toISOString().replaceAll('-','').replaceAll(':','').replace(/\.\d+Z/,'Z');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Balla DK//Events//EN','BEGIN:VEVENT','UID:'+e.slug+'@'+url.hostname,'DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(evLocal(e.start)),'DTEND:'+stamp(evLocal(e.end)),'SUMMARY:'+esc(e.title),'LOCATION:'+esc(e.location),'DESCRIPTION:'+esc(e.summary),'URL:'+url.origin+evPath(e.slug),'END:VEVENT','END:VCALENDAR'];
 return lines.map(s=>{let chars='',n=0;for(const c of s){const size=new TextEncoder().encode(c).length;if(n+size>74){chars+='\r\n ';n=1}chars+=c;n+=size}return chars}).join('\r\n')+'\r\n';
}

function evTemplate(published,title,summary,url,body,e,privatePage){
 const h=evEsc;
 const shell=published['/blog/']?.[1]||'';
 const nav=shell.match(/<body>([^]*?)<main\b/)?.[1].replaceAll(' aria-current="page"','')||'';
 const footer=shell.match(/<footer>[^]*?<\/footer>/)?.[0]||'';
 const link=url.origin+(e?evPath(e.slug):'/events/');
 const image=url.origin+(e?.image||'/assets/portrait-hero.jpg');
 const schema=e?{'@context':'https://schema.org','@type':'Event',name:e.title,url:link,startDate:e.start+':00+08:00',endDate:e.end+':00+08:00',description:e.summary,image,location:e.location,organizer:{'@type':'Person',name:'Balla DK'}}:null;
 return '<!doctype html><html lang="en-MY"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+h(title)+' | Balla DK</title>'+
  '<meta name="description" content="'+h(summary)+'"><link rel="canonical" href="'+h(link)+'">'+
  '<meta property="og:title" content="'+h(title)+'"><meta property="og:description" content="'+h(summary)+'"><meta property="og:image" content="'+h(image)+'"><meta property="og:url" content="'+h(link)+'">'+
  (privatePage?'<meta name="robots" content="noindex,nofollow">':schema?'<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>':'')+
  '<link rel="icon" href="/mark.svg"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/identity.css"><link rel="stylesheet" href="/eventdesk.css"><script src="/app.js" defer></script></head><body>'+nav+
  '<main id="main" tabindex="-1">'+body+'</main>'+footer+'</body></html>';
}
function evDetail(e,requestURL,preview,seats){
 const h=evEsc;
 const at=evDate(e);
 const wa='https://wa.me/60122202217?text='+encodeURIComponent('Hi Balla, I’d like to join '+e.title+' on '+at+'. Can you share the details?');
 const cta=e.mode==='external'?'Register with organiser':'RSVP on WhatsApp';
 const full=e.mode==='internal'&&seats>=e.capacity;
 const internal=e.mode==='internal';
 const opts=evEsc(requestURL.searchParams.get('utm_source')||'direct');
 const registration=preview?'<p>Registration is off in preview.</p>':
 !internal?'<a class="btn primary ev-rsvp" href="'+h(e.link||wa)+'" target="_blank" rel="noopener noreferrer">'+cta+'</a>':
 full&&!e.waitlist?'<p>All places are taken.</p>':
 '<form class="ev-rsvp" method="post" action="'+evPath(e.slug)+'rsvp">'+
 '<p>'+(full?'Places are full. We’ll email you if a seat opens up.':'One place per email address. You’ll see your booking status here.')+'</p>'+
 '<label>Your name<input required autocomplete="name" name="name" maxlength="80"></label>'+
 '<label>Email address<input required type="email" autocomplete="email" name="email" maxlength="254"></label>'+
 '<input name="source" type="hidden" value="'+opts+'"><input hidden name="website" tabindex="-1" autocomplete="off">'+
 '<label class="ev-check"><input type="checkbox" required autocomplete="off" name="consent" value="yes"><span>I agree to Balla DK storing my name, email, booking status and referral channel for this event, and contacting me about my booking'+(e.waitlist?' or waiting list place if full':'')+'. No marketing.</span></label>'+
 '<a class="under" href="/scorecard/#privacy">Contact and privacy</a>'+
 '<button type="submit" class="btn primary">'+(full?'Join the waiting list':'Book my place')+'</button></form>';
 const agenda=e.agenda.split('\n').filter(v=>v.trim());
 return '<section class="wrap ev-wrap">'+(preview?'<div class="ev-notice">Private draft preview · <a class="under" href="/studio/">Back to Studio</a></div>':'')+
  '<a class="under" href="/events/">All events</a><div class="ev-detail"><div><p class="eyebrow">'+h(e.format)+' · Balla DK</p><h1>'+h(e.title)+'</h1>'+
  '<p class="lead">'+h(e.summary)+'</p>'+(e.image?'<img src="'+h(e.image)+'" alt="'+h(e.alt)+'">':'')+
  (agenda.length?'<h2>What we’ll cover</h2><ul>'+agenda.map(v=>'<li>'+h(v)+'</li>').join('')+'</ul>':'')+
  '</div><aside><div class="ev-when"><p class="eyebrow">When &amp; where</p><strong>'+at+'</strong><p>'+h(e.location)+'</p>'+
  (preview?'':'<a href="'+evPath(e.slug)+'calendar.ics" download class="under">Add to calendar</a>')+'</div>'+
  registration+'<p class="ev-question"><a href="'+h(wa)+'" rel="noopener noreferrer" target="_blank" class="under">Ask Balla about this session</a></p></aside></div></section>';
}
async function evSignup(request,db,e,revision,id,respond){
 if(e.mode!=='internal'||!/^application\/x-www-form-urlencoded(?:;\s*charset=utf-8)?$/i.test(request.headers.get('content-type')||''))return respond('Please use the booking form.',415);
 const buf=await evPayload(request,2400);
 if(!buf)return respond('Please check the form.',400);
 const p=new URLSearchParams(buf);
 const name=(p.get('name')||'').trim();
 const email=(p.get('email')||'').trim().toLowerCase();
 const channel=(p.get('source')||'').toLowerCase();
 const source=['instagram','facebook','youtube','tiktok','direct'].includes(channel)?channel:'other';
 if(!/^\p{L}[\p{L}\p{M} '.’/·-]{0,79}$/u.test(name)||email.length>254||!/^[a-z0-9!#$%&'*+/=?^_{}|~.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)||email.includes('..')||p.get('consent')!=='yes'||p.get('website'))return respond('Check your name, email and permission, then try again.',400);
 // Seat selection and insertion share a single atomic statement, with the current edition and cutoff checked again at commit time.
 const op=await db.prepare("INSERT INTO event_signups (event_id,name,email,source,status,consent_scope) "+
  "SELECT ?,?,?,?,CASE WHEN total < ? THEN 'confirmed' ELSE 'waitlist' END,'event_booking_v1' "+
  "FROM (SELECT CASE WHEN SUM(CASE WHEN status='waitlist' THEN 1 ELSE 0 END)>0 THEN 1000 ELSE COUNT(*) END AS total FROM event_signups WHERE event_id=? AND status IN ('confirmed','checked','waitlist')) "+
  "WHERE (total < ? OR ?=1) AND EXISTS(SELECT 1 FROM studio_events WHERE id=? AND revision=? AND live IS NOT NULL) "+
  "AND datetime('now') < datetime(?) AND (SELECT COUNT(*) FROM event_signups WHERE requested_at >= datetime('now','-10 minutes')) < 100 "+
  "AND (SELECT COUNT(*) FROM event_signups WHERE email=? AND requested_at >= datetime('now','-1 day')) < 10 "+
  "ON CONFLICT(event_id,email) DO NOTHING RETURNING status").bind(id,name,email,source,e.capacity,id,e.capacity,e.waitlist?1:0,id,revision,e.start+':00+08:00',email).first();
 if(!op)return respond('No new booking was added. If you’ve already registered, your booking stays unchanged. Otherwise please check availability with Balla.',409);
 return respond(op.status==='confirmed'?'Your place is confirmed. Save this page or add the event to your calendar.':'You’re on the waiting list. We’ll email you if a space opens up.',201);
}
export async function eventDesk(request,env,published,role){
 const url=new URL(request.url),path=url.pathname;
 const admin=path==='/api/studio/events';
 if(!admin&&path!=='/events'&&!path.startsWith('/events/'))return null;
 const read=['GET','HEAD'].includes(request.method);
 const send=(body,status=200,type='application/json; charset=utf-8',extra={})=>new Response(request.method==='HEAD'?null:type.startsWith('application/json')?JSON.stringify(body):body,{status,headers:{
 'Content-Type':type,'Cache-Control':'private, no-store','Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',...(admin?{'X-Robots-Tag':'noindex,nofollow'}:{}),...extra}});
 const fail=(error,status=400)=>admin?send({error},status):send(error,status,'text/plain; charset=utf-8');
 const page=(title,desc,body,e,privatePage=false,status=200)=>send(evTemplate(published,title,desc,url,body,e,privatePage),status,'text/html; charset=utf-8');
 if(!read){
   if(request.method!=='POST')return fail('Method not allowed.',405);
   const site=request.headers.get('Sec-Fetch-Site');
   if(request.headers.get('Origin')!==url.origin||site&&site!=='same-origin'||request.headers.has('content-encoding'))return fail('Use this website to submit your request.',403);
 }
 try{
   if(admin)return await evManage(request,url,env,published,role,send,fail);
   const preview=url.searchParams.get('studio')==='draft';
   if(preview&&!['owner','publisher','editor'].includes(role))return fail('Private preview.',403);
   if(read&&/^\/events(?:\/[a-z0-9-]+)?$/.test(path)){url.pathname+='/';return Response.redirect(url.href,301)}
   if(read&&path==='/events/'){
     const list=await evLive(env);
     return page('Events and workshops','Upcoming talks, workshops and career sessions with Balla DK.',
       '<section class="wrap ev-wrap"><p class="eyebrow">Events · Malaysia</p><h1>Meet Balla <em>live.</em></h1>'+
       (list.length?'<div class="ev-events">'+list.map(evPromo).join('')+'</div>':'<p class="lead">No upcoming sessions just yet. I’m happy to discuss a workshop for your team.</p><a href="/#speaking" class="under">Invite Balla to speak</a>')+'</section>');
   }
   const match=path.match(/^\/events\/([a-z0-9-]{1,80})\/(rsvp|calendar\.ics)?$/);
   const missing=()=>fail('Event unavailable.',404);
   if(!match)return missing();
   const row=await env.DB.prepare(evSummary+'WHERE e.slug=? GROUP BY e.id').bind(match[1]).first();
   if(!row)return missing();
   const info=evFrom(row);
   const data=preview?info.draft:info.live;
   if(!preview&&!evActive(data))return missing();
   const e={...data,slug:info.slug};
   if(read&&!match[2])return page(e.title,e.summary,evDetail(e,url,preview,info.waitlist>0?e.capacity:info.confirmed+info.checked),e,preview);
   if(preview)return missing();
   if(read&&match[2]==='calendar.ics')return send(evICS(e,url),200,'text/calendar; charset=utf-8',{'Content-Disposition':'attachment; filename="'+e.slug+'.ics"'});
   if(!read&&match[2]==='rsvp'){
     const receipt=(msg,status)=>page(status===201?'Booking status':'Check your booking',msg,
       '<section class="wrap ev-wrap"><p class="eyebrow">'+evEsc(e.title)+'</p><h1>'+(status===201?'Booking status':'Check your booking')+'</h1><p class="lead">'+evEsc(msg)+'</p><p class="lead">'+evDate(e)+' · '+evEsc(e.location)+'</p><div class="actions"><a class="btn secondary" href="'+evPath(e.slug)+'">Back to event</a><a class="under" href="https://wa.me/60122202217?text='+encodeURIComponent('Hi Balla, could you help with my booking for '+e.title+'?')+'">Contact Balla</a></div></section>',e,true,status);
     return await evSignup(request,env.DB,e,info.revision,info.id,receipt);
   }
   return fail('Method not allowed.',405);
 }catch{return fail('Event service unavailable. Please try again.',503)}
}

