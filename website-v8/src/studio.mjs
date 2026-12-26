// Content Studio. Only application-owned markup is editable. Visitor data is never queried.
const studioEscape = x => String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const studioPlain = s => s.replace(/<[^>]*>/g,'').replaceAll('&quot;','"').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
const studioAsset = /^\/media\/[0-9a-f-]{36}\.webp$/;
export function studioRole(request,env){
 const id=request.headers.get('oai-authenticated-user-id')?.trim();
 const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
 if (!id || id.includes(',') || !email || !/^[^,@\s]+@[^,@\s]+$/.test(email)) return '';
 if (email===env.INBOX_OWNER?.trim().toLowerCase()) return 'owner';
 const listed=list=>String(list||'').toLowerCase().split(',').some(e=>e.trim()===email);
 // Publishers release content. Lead access is a separate grant.
 return listed(env.CMS_PUBLISHERS)?'publisher':listed(env.CMS_EDITORS)?'editor':'';
}
export function canPublish(role){return role==='owner'||role==='publisher'}

// Each pattern addresses one specific area in the static template, before any editor text is inserted.
function studioPage(path,html,c={},fields=[]){
 const item=(key,label,pattern,limit=380,group='Page',index=0)=>{
   let seen=0;
   html=html.replace(pattern,(all,before,value,after)=>{
     if (seen++!==index) return all;
     const field=path+key;
     const image=limit===0;
     const match=image&&value.match(/src="([^"]+)"[^>]*alt="([^"]*)"/);
     if(image&&!match) return all;
     const base=image?{src:match[1],alt:studioPlain(match[2])}:studioPlain(value);
     fields.push({field,label,limit,base,group,path});
     const change=c.values?.[field];
     if(!change) return all;
     if(!image) return before+studioEscape(change)+(key==='headline'&&path==='/blog/'?' ':'')+after;
     const photo=value.replace(/src="[^"]*"/,()=> 'src="'+studioEscape(change.src)+'"').replace(/alt="[^"]*"/,()=> 'alt="'+studioEscape(change.alt)+'"');
     return before+photo+after;
   });
 };
 if(['/','/financial/','/career/','/blog/'].includes(path)){
   const group=({'/':'Home','/financial/':'Financial guidance','/career/':'Join my team','/blog/':'Blog'})[path];
   item('headline','Headline',/(<h1>)([^<]+)((?:<br>)?<em>)/,50,group);
   item('accent','Gold line',/(<h1>[^<]*(?:<br>)?<em>)([^<]+)(<\/em>)/,55,group);
   item('intro','Introduction',/(<p class="(?:lead|intro)">)([^]*?)(<\/p>)/,540,group);
   if(path==='/'){
     item('portrait','Main portrait',/()(<img src="\/assets\/portrait-hero\.jpg"[^>]*>)()/,0,group);
     item('profile','About portrait',/(<div class="portrait">)(<img [^>]*>)()/,0,'About');
     for(let i=0;i<3;i++)item('bio'+i,['Introduction','Background','R.I.S.E.™ story'][i],/(<p>)([^<]+)(<\/p>)/g,720,'About',i+((html.split('id="balla"')[0].match(/<p>[^<]+<\/p>/g)||[]).length));
     item('stage','Speaking portrait',/(<div class="speaker-art">)(<img [^>]*>)()/,0,'Speaking');
     item('speaking','Invitation',/(id="speaking"[^]*?<\/a><\/p><p>)([^<]+)(<\/p>)/,380,'Speaking');
   }else if(path!=='/blog/'){
     item('portrait','Page portrait',/(<div class="path-portrait">(?:<div class="sun"[^>]*><\/div>)?)(<img [^>]*>)()/,0,group);
     item('question','Opening question',/(<p class="journey-note">)([^<]+)(<\/p>)/,340,group);
   }
 }else if(/^\/blog\/[a-z0-9-]+\/$/.test(path)){
   const group=studioPlain(html.match(/<h1>([^<]+)<\/h1>/)?.[1]||'Article');
   item('cover','Cover photo',/(<figure>)(<img [^>]*>)()/,0,group);
   if(studioAsset.test(c.values?.[path+'cover']?.src||'')) html=html.replace(/<figcaption>[^]*?<\/figcaption>/,'');
   item('intro','Opening paragraph',/(<p class="first">)([^<]+)(<\/p>)/,1250,group);
   let i=0;
   html=html.replace(/(<div class="reading">)([^]*?)(<div class="actions">)/,(all,before,body,after)=>{
     const content=body.replace(/<(p|h2)>([^<]*)<\/\1>/g,(tag,el,value)=>{
       const field=path+'line'+i++;
       fields.push({field,label:el==='h2'?'Section heading':'Paragraph',limit:el==='h2'?110:1500,base:studioPlain(value),group,path});
       return c.values?.[field]?'<'+el+'>'+studioEscape(c.values[field])+'</'+el+'>':tag;
     });
     return before+content+after;
   });
 }
 // Match the image on the article's own card wherever the card is rendered.
 return html.replace(/(<a class="story" href="(\/blog\/[a-z0-9-]+\/)"[^>]*>\s*<div class="visual"><img [^>]*?)src="[^"]+" alt="[^"]*"/g,
 (all,prefix,url)=>{
   const cover=c.values?.[url+'cover'];
   return cover?prefix+'src="'+studioEscape(cover.src)+'" alt="'+studioEscape(cover.alt)+'"':all;
 });
}
function studioCatalog(published){
 const fields=[];
 for(const path of ['/','/financial/','/career/','/blog/',...Object.keys(published).filter(p=>/^\/blog\/[a-z0-9-]+\/$/.test(p))]){
   if(published[path]) studioPage(path,published[path][1],{},fields);
 }
 const clips=[...(published['/']?.[1]||'').matchAll(/class="watch-clip" href="([^"]+)"[^]*?<img [^>]+src="([^"]+)"[^]*?class="watch-duration">([^<]+)<[^]*?class="watch-topic">([^<]+)<[^]*?class="watch-title">([^<]+)</g)]
 .map(([,url,image,duration,topic,title])=>({url,image,duration,topic:studioPlain(topic),title:studioPlain(title)}));
 return {fields,clips,assets:Object.keys(published).filter(path=>/^\/assets\/[a-zA-Z0-9\/_-]+\.(jpg|webp|png)$/.test(path))};
}
function studioVideo(link){
 const yt=link.match(/^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:shorts\/|watch\?v=)|youtu\.be\/)([\w-]{11})(?:[?&#][^\s]*)?$/);
 const tt=link.match(/^https:\/\/(?:www\.)?tiktok\.com\/(@[\w.]{1,40}\/video\/\d{10,22})(?:[?#][^\s]*)?$/);
 return yt?{id:yt[1],url:'https://www.youtube.com/shorts/'+yt[1],label:'YouTube'}:tt?{id:'',url:'https://www.tiktok.com/'+tt[1],label:'TikTok'}:null;
}
function studioTime(s){
 if(typeof s!=='string'||!/^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return NaN;
 const t=Date.parse(s+':00+08:00');
 return Number.isFinite(t)&&new Date(t+28800000).toISOString().slice(0,16)===s?t:NaN;
}
function studioCheck(raw,catalog){
 const required=(ok,reason)=>{if(!ok)throw Error(reason)};
 const clean=(s,max,label,optional=false)=>{
   required(typeof s==='string'&&(optional||s.trim())&&s.length<=max&&!/[\p{Cc}\p{Cs}\u202a-\u202e]/u.test(s), 'Check '+label+' (up to '+max+' characters).');
   return s.trim();
 };
 const ids=new Set();
 const media=src=>{
   if(catalog.assets.includes(src))return src;
   required(typeof src==='string'&&studioAsset.test(src),'Choose an uploaded image.');
   ids.add(src);
   return src;
 };
 required(raw&&raw.values&&typeof raw.values==='object'&&!Array.isArray(raw.values),'Invalid page edits.');
 const values={};
 for(const [key,value] of Object.entries(raw.values)){
   const f=catalog.fields.find(t=>t.field===key);
   required(f,'This page changed. Refresh to load the current version.');
   if(f.limit){
     const text=clean(value,f.limit,f.label);
     if(text!==f.base)values[key]=text;
   }else{
     required(value&&typeof value==='object','Check the photo selection.');
     const src=value.src===f.base.src?value.src:media(value.src);
     const alt=clean(value.alt,180,'photo description');
     if(src!==f.base.src||alt!==f.base.alt) values[key]={src,alt};
   }
 }
 const result={values};
 if(raw.videos!==undefined){
   required(Array.isArray(raw.videos)&&raw.videos.length>0&&raw.videos.length<=12,'Select between 1 and 12 videos.');
   const seen=new Set();
   result.videos=raw.videos.map(v=>{
     const info=studioVideo(clean(v?.url,400,'video link'));
     required(info,'Use a full TikTok video or YouTube link.');
     required(!seen.has(info.url),'Remove duplicate video links.');
     seen.add(info.url);
     const duration=clean(v.duration,6,'duration',true);
     required(!duration||/^\d{1,3}:[0-5]\d$/.test(duration),'Use minutes and seconds, for example 1:30.');
     const image=catalog.clips.some(x=>x.image===v.image)?v.image:media(v.image);
     return {url:info.url,image,duration,topic:clean(v.topic,24,'video topic'),title:clean(v.title,96,'video title')};
   });
 }
 required(Array.isArray(raw.events)&&raw.events.length<=8,'Use up to eight events.');
 result.events=raw.events.map(e=>{
   const title=clean(e?.title,100,'event title');
   const link=clean(e.link,520,'registration link',true);
   if(link){
     let url;
     try{url=new URL(link)}catch{}
     required(url?.protocol==='https:'&&!url.username&&!url.password&&url.hostname.includes('.')&&!/[\s\\]/.test(link),'Use a secure HTTPS registration address, or leave blank for WhatsApp.');
   }
   const start=studioTime(e.start);
   required(Number.isFinite(start),'Choose a valid event date and time.');
   required(e.show===''||studioTime(e.show)<start,'Promotion must start before the event.');
   required(typeof e.active==='boolean','Check event activation.');
   return {title,link,active:e.active,start:e.start,show:e.show,location:clean(e.location,100,'venue or platform'),summary:clean(e.summary,260,'event description'),image:e.image===''?'':media(e.image)};
 });
 return {result,ids:[...ids]};
}

function studioGallery(html,videos){
 const esc=studioEscape;
 const items=videos.map(clip=>{
   const info=studioVideo(clip.url);
   if(!info) return '';
   return `<li><a class="watch-clip" href="${esc(info.url)}" data-short="${info.id}" target="_blank" rel="noopener noreferrer">
     <span class="watch-art"><img loading="lazy" decoding="async" width="360" height="640" src="${esc(clip.image)}" alt="">
       <span class="watch-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4L20 12 6 20Z" fill="currentColor"/></svg></span>
       <span class="watch-duration">${esc(clip.duration||info.label)}</span></span>
     <span class="watch-topic">${esc(clip.topic)}</span><span class="watch-title">${esc(clip.title)}</span>
     <span class="sr">Watch on ${info.label}</span></a></li>`;
 }).join('');
 const pages=videos.map((clip,i)=>'<button type="button" aria-label="Show video '+(i+1)+'. '+esc(clip.title)+'"></button>').join('');
 return html.replace(/(<ul class="watch-clips"[^>]*>)[^]*?<\/ul>/,(_,before)=>before+items+'</ul>')
  .replace(/(<div class="watch-pages"[^>]*>)[^]*?<\/div>/,(_,before)=>before+pages+'</div>');
}
function studioVisibleEvent(e,now){return e.active&&(!e.show||studioTime(e.show)<=now)&&now<studioTime(e.start)}
function studioRender(path,html,c,preview=false){
 const esc=studioEscape;
 if(c.values) html=studioPage(path,html,c);
 if(path==='/'&&c.videos?.length) html=studioGallery(html,c.videos);
 const now=Date.now();
 const events=(c.events||[]).filter(e=>preview||studioVisibleEvent(e,now)).sort((a,b)=>a.start.localeCompare(b.start));
 if(events.length&&['/','/career/','/financial/','/blog/','/resources/'].includes(path)){
   const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true});
   const cards=events.map(event=>{
     const at=time.format(new Date(studioTime(event.start)))+' MYT';
     const status=preview?(event.active?studioTime(event.start)<=now?'Ended':studioTime(event.show)>now?'Scheduled':'Active':'Off')+' · ':'';
     const link=event.link||'https://wa.me/60122202217?text='+encodeURIComponent('Hi Balla, I’d like to join '+event.title+' on '+at+'. Can you share the details?');
     return `<article>${event.image?'<img loading="lazy" alt="" src="'+esc(event.image)+'">':''}
       <div><p class="eyebrow">${status}Upcoming event</p><h2>${esc(event.title)}</h2>
       <p><strong><time datetime="${event.start}:00+08:00">${at}</time> · ${esc(event.location)}</strong></p><p>${esc(event.summary)}</p></div>
       <a class="btn primary" target="_blank" rel="noopener noreferrer" href="${esc(link)}">${event.link?'Register for this event':'RSVP on WhatsApp'}</a></article>`;
   }).join('');
   const promo='<section id="upcoming" class="bdk-promotions" aria-label="Upcoming events"><div class="wrap">'+cards+'</div></section>';
   if(path==='/') html=html.replace('</aside>',()=>'</aside>'+promo);
   else html=html.replace('<main id="main" tabindex="-1">',m=>m+promo);
   html=html.replace('</head>','<link rel="stylesheet" href="/studio.css"></head>');
 }
 if(preview) html=html.replace('</head>','<meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="/studio.css"></head>')
   .replace('<body>','<body><div class="bdk-preview">Draft preview · Events include hidden sessions. <a href="/studio/">Back to studio</a></div>');
 return html;
}
export async function customise(request,env,path,html){
 if(!env?.DB||!path.endsWith('/')||path==='/scorecard/'||path.startsWith('/resources/')&&path!=='/resources/')return html;
 try{
   const row=await env.DB.prepare('SELECT live FROM studio_content WHERE id=1').bind().first();
   if(row?.live&&row.live!=='{}')return studioRender(path,html,JSON.parse(row.live));
 }catch{} // The last packaged edition remains available during a database outage.
 return html;
}

// Accept only a single still WebP frame. Canvas re-encoding in Studio removes original metadata.
function studioWebp(data){
 if(data.byteLength<30||data.byteLength>1000000)return false;
 const bytes=new Uint8Array(data),view=new DataView(data);
 const four=i=>String.fromCharCode(...bytes.slice(i,i+4));
 if(four(0)!=='RIFF'||four(8)!=='WEBP'||view.getUint32(4,true)!==bytes.length-8)return false;
 let offset=12,frames=0;
 while(offset+8<=bytes.length){
   const key=four(offset),n=view.getUint32(offset+4,true),p=offset+8;
   if(n<1||p+n>bytes.length)return false;
   if(key==='VP8 '||key==='VP8L'){
     let width,height;
     if(key==='VP8 '){
       if(n<10||bytes[p+3]!==157||bytes[p+4]!==1||bytes[p+5]!==42)return false;
       width=view.getUint16(p+6,true)&16383;height=view.getUint16(p+8,true)&16383;
     }else{
       if(n<5||bytes[p]!==47)return false;
       const dims=view.getUint32(p+1,true);
       width=1+(dims&16383);height=1+((dims>>>14)&16383);
     }
     if(Math.max(width,height)>2048||Math.min(width,height)<80)return false;
     frames++;
   }else if(key==='VP8X'){
     if(n!==10||bytes[p]&2)return false;
     for(const i of [p+4,p+7]) if(bytes[i+2]||view.getUint16(i,true)>=2048)return false;
   }else if(key!=='ALPH')return false;
   offset=p+n+(n%2);
 }
 return offset===bytes.length&&frames===1;
}
async function studioBody(request,limit){
 if(!request.body||Number(request.headers.get('content-length'))>limit) return null;
 const reader=request.body.getReader();
 const data=new Uint8Array(limit);
 let n=0;
 while(true){
   const {value,done}=await reader.read();
   if(done)return data.slice(0,n).buffer;
   if(n+value.length>limit){void reader.cancel().catch(()=>{});return null;}
   data.set(value,n);n+=value.length;
 }
}
function studioGate(verified){
 return `<main class="sg" id="signin"><div class="sg-card">
 <div class="sg-banner"><a href="/" class="brandlock"><img src="/mark.svg" alt="">Balla<span>DK</span><small>Studio</small></a>
 <div class="sg-art" aria-hidden="true"><i></i><i></i><i></i></div>
 <div class="sg-caption"><small>R.I.S.E.™</small><strong>Know where you stand.<br><em>Build what comes next.</em></strong></div></div>
 <div class="sg-main"><div class="sg-inner">
 <div class="sg-kicker"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>Private workspace</div>
 <h1>${verified?'Welcome back.':'Studio sign-in'}</h1>
 ${verified?`<p id="identity" role="status">Checking your account…</p><button class="sg-go" id="enter" disabled>Open Studio</button><a class="sg-switch" href="/cdn-cgi/access/logout" data-logout>Sign out and switch account</a>`:
 `<p>Sign in with the work email Balla added to Studio. Your role determines which tools you can use.</p><a class="sg-go" href="/studio/">Continue with Cloudflare Access</a><a class="sg-switch" href="/">Back to balladk.com</a>`}
 <p class="sg-note">For Balla DK and authorised team members. Studio signs out after 15 minutes of inactivity.</p>
 </div></div></div></main>`;
}
const studioLogin=`<!doctype html><html lang="en-MY"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in · Balla DK Studio</title><meta name="robots" content="noindex,nofollow"><link rel="icon" href="/mark.svg">
<link rel="stylesheet" href="/studio.css"><link rel="stylesheet" href="/workbench.css"></head><body class="studio">${studioGate(false)}</body></html>`;
const studioShell=`<!doctype html><html lang="en-MY"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Studio · Balla DK</title><link rel="icon" href="/mark.svg"><link rel="stylesheet" href="/studio.css">
<link rel="stylesheet" href="/workbench.css"><link rel="stylesheet" href="/publisher.css"><link rel="stylesheet" href="/eventdesk.css"><link rel="stylesheet" href="/insights.css">
<script src="/studio/ui/publisher.js" defer></script><script src="/studio/ui/eventdesk.js" defer></script><script src="/studio/ui/insights.js" defer></script>
<link rel="stylesheet" href="/team.css"><script src="/studio/ui/team.js" defer></script>
<script src="/studio/ui/workbench.js" defer></script><script src="/studio/ui/studio.js" defer></script></head><body class="studio">
<div id="status" role="status"></div>${studioGate(true)}<noscript>Please enable JavaScript to manage your site.</noscript>
<div id="workspace" hidden>
<aside id="rail"><a class="brandlock" href="#overview"><img src="/mark.svg" alt="" width="44">Balla<span>DK</span><small>Studio</small></a>
<nav id="tabs" aria-label="Manage website"></nav><div id="profile"></div></aside>
<button id="shade" aria-label="Close menu" hidden></button>
<div id="desk"><div id="mast"></div><main id="panel" tabindex="-1"></main></div></div>
<footer id="actions" hidden></footer>
<dialog id="confirm"><h2 id="ask"></h2><p id="context"></p><div><button id="cancel">Cancel</button><button class="primary" id="accept">Continue</button></div></dialog>
<dialog id="picker" aria-label="Choose a photo"></dialog><dialog id="command" aria-label="Find in Studio"></dialog>
</body></html>`;

export async function studio(request,env,published,publicImage=async()=>false,canLeads=false){
 const url=new URL(request.url),path=url.pathname;
 const api=path.startsWith('/api/studio/');
 const media=studioAsset.test(path);
 const home=path==='/studio/'||path==='/studio';
 const preview=url.searchParams.get('studio')==='draft'&&path.endsWith('/')&&Object.hasOwn(published,path)&&published[path][0].startsWith('text/html');
 const login=path==='/login/'||path==='/login';
 if(!api&&!media&&!home&&!preview&&!login) return null;
 const role=studioRole(request,env);
 const read=['GET','HEAD'].includes(request.method);
 const respond=(body,status=200,mime='application/json; charset=utf-8')=>new Response(request.method==='HEAD'?null:
   mime.startsWith('application/json')?JSON.stringify(body):body,{status,headers:{
     'Content-Type':mime,'Cache-Control':'private, no-store','X-Robots-Tag':'noindex,nofollow',
     'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
     'Cross-Origin-Resource-Policy':'same-origin',
     'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data: blob:; frame-src https://www.youtube-nocookie.com; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"
   }});
 const fail=(msg,status=400)=>respond({error:msg},status);
 const denied=()=>fail('Use an authorised Studio account to access this area.',403);
 if(login)return read?respond(studioLogin,200,'text/html; charset=utf-8'):fail('Method not allowed.',405);
 if(!role&&!media&&!(home&&canLeads))return denied();
 if(!read&&(!api||request.method!=='POST'))return fail('Method not allowed.',405);
 const db=env.DB;
 try{
   if(media){
     if(!role){
       const active=await db.prepare('SELECT live FROM studio_content WHERE id=1').bind().first();
       const {values={},videos=[],events=[]}=JSON.parse(active?.live||'{}');
       if(!Object.values(values).some(v=>v?.src===path)&&!videos.some(v=>v.image===path)&&
          !events.some(e=>e.image===path&&studioVisibleEvent(e,Date.now()))&&!await publicImage(path))return fail('Photo unavailable.',404);
     }
     const row=await db.prepare('SELECT image FROM studio_images WHERE src=?').bind(path).first();
     return row?respond(new Uint8Array(row.image),200,'image/webp'):fail('Photo unavailable.',404);
   }
   if(home)return respond(studioShell,200,'text/html; charset=utf-8');
   if(!read){
     const headers=request.headers;
     const site=headers.get('sec-fetch-site');
     if(headers.get('Origin')!==url.origin||(site&&site!=='same-origin')||headers.has('content-encoding'))return denied();
     if(path==='/api/studio/image'){
       if(headers.get('content-type')!=='image/webp')return fail('Use the photo picker.',415);
       const data=await studioBody(request,1000000);
       if(!data||!studioWebp(data))return fail('Choose a still photo with both sides at least 80 pixels.');
       const src='/media/'+crypto.randomUUID()+'.webp';
       const saved=await db.prepare('INSERT INTO studio_images(src,image) SELECT ?,? WHERE (SELECT count(*) FROM studio_images)<256').bind(src,data).run();
       if(!saved.success||saved.meta?.changes!==1)return fail('Photo library full. Contact the owner.',409);
       return respond({src},201);
     }
   }
   if(path==='/api/studio/library'){
      if(read){
        const rows=await db.prepare('SELECT src,caption,favourite,created_at,length(image) AS bytes FROM studio_images ORDER BY created_at DESC,src ASC LIMIT 256').bind().all();
        return respond({items:rows.results});
      }
      if(request.headers.get('content-type')!=='application/json')return fail('Use the photo library.',415);
      let input;
      try{const data=await studioBody(request,1500);input=JSON.parse(new TextDecoder().decode(data));}catch{return fail('Invalid media details.')}
      const {src,caption,favourite}=input||{};
      if(!studioAsset.test(src)||typeof caption!=='string'||caption.length>120||/[\p{Cc}\p{Cf}]/u.test(caption)||typeof favourite!=='boolean')return fail('Check the photo title.');
      const result=await db.prepare('UPDATE studio_images SET caption=?,favourite=? WHERE src=?').bind(caption.trim(),favourite?1:0,src).run();
      return result.meta?.changes?respond({ok:true}):fail('File unavailable.',404);
   }
   const record=async()=>await db.prepare('SELECT * FROM studio_content WHERE id=1').bind().first()||{revision:0,draft:'{}',live:'{}'};
   const row=await record();
   if(preview)return respond(studioRender(path,published[path][1],JSON.parse(row.draft),true),200,'text/html; charset=utf-8');
   if(path!=='/api/studio/content')return fail('Unknown studio route.',404);
   const catalog=studioCatalog(published);
   const session=r=>respond({role,revision:r.revision,updated:r.updated_at,released:r.released_at,previous:!!r.previous,
     draft:JSON.parse(r.draft),changed:r.live!==r.draft,...catalog});
   if(read)return session(row);
   if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(request.headers.get('content-type')||''))return fail('Use the editor form.',415);
   const raw=await studioBody(request,140000);
   if(!raw)return fail('Your draft is too large. Shorten some text.',413);
   let action,revision,content;
   try{({action,revision,content}=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(raw)))}catch{return fail('Check your changes.');}
   if(!Number.isInteger(revision)||revision!==row.revision)return fail('Another editor has saved a change. Reload before editing again.',409);
   if(!canPublish(role)&&action!=='save')return denied();
   let update;
   if(action==='save'){
     let checked;
     try{checked=studioCheck(content,catalog)}catch(error){return fail(error.message)}
     if(checked.ids.length){
       const count=await db.prepare('SELECT COUNT(*) AS n FROM studio_images WHERE src IN ('+checked.ids.map(()=>'?').join(',')+')').bind(...checked.ids).first();
       if(count.n!==checked.ids.length)return fail('A photo is missing. Upload it again.');
     }
     const str=JSON.stringify(checked.result);
     update=revision===0?db.prepare('INSERT INTO studio_content(id,revision,draft) VALUES (1,1,?) ON CONFLICT(id) DO NOTHING').bind(str):db.prepare('UPDATE studio_content SET draft=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=1 AND revision=?').bind(str,revision);
   }else{
     const change={publish:'previous=live,live=draft,released_at=CURRENT_TIMESTAMP',discard:'draft=live',restore:'draft=previous'};
     if(typeof action!=='string'||!Object.hasOwn(change,action)||action==='restore'&&!row.previous)return fail('Choose an available action.');
     update=db.prepare('UPDATE studio_content SET '+change[action]+',revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=1 AND revision=?').bind(revision);
   }
   const result=await update.run();
   if(result.meta?.changes!==1)return fail('Another editor has saved a change. Refresh to see it.',409);
   return session(await record());
 }catch{return fail('The studio is unavailable. Please try again.',503)}
}
