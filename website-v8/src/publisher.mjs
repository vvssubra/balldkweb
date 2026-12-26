import {canPublish} from './studio.mjs';
// Per-article snapshots. A queued edition is immutable even if a writer saves a later draft.
const pubSlug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const pubUrl=s=>'/blog/'+s+'/';
const pubEsc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pubDecode=s=>String(s??'').replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
const pubVisible='CASE WHEN queued IS NOT NULL AND go_live_ms<=? THEN queued ELSE live END';
const pubWithdrawn='null';
const pubMedia=/^\/media\/[a-f0-9-]{36}\.webp$/;
const pubActions={
 financial:['/scorecard/?path=financial','Take the financial Scorecard'],
 career:['/scorecard/?path=career','Take the career Scorecard'],
 'cash-flow':['/resources/cash-flow/','Plan my next payday'],
 'income-growth':['/resources/income-growth/','Check my income target'],
 'insurance-gap':['/resources/insurance-gap/','Check my life cover'],
 investment:['/resources/investment/','Compare investment scenarios'],
 education:['/resources/education/','Plan for university'],
 retirement:['/resources/retirement/','Estimate my retirement needs'],
 estate:['/resources/estate/','Check estate costs']
};
const pubPack=(published,slug)=>published[pubUrl(slug)]?.[1];
async function pubRow(db,slug){
 return db.prepare('SELECT * FROM studio_posts WHERE slug=?').bind(slug).first();
}
function pubNormalise(row){
 if(row?.queued&&row.go_live_ms<=Date.now())return {...row,previous:row.live||row.previous,live:row.queued,published_ms:row.go_live_ms,queued:null,go_live_ms:null};
 return row;
}
export async function articleExists(env,published,slug){
 if(!pubSlug.test(slug))return false;
 const row=await env.DB.prepare('SELECT '+pubVisible+' AS version FROM studio_posts WHERE slug=?').bind(Date.now(),slug).first();
 return row?.version?row.version!==pubWithdrawn:!!pubPack(published,slug);
}
export async function articleMedia(env,path){
 if(!pubMedia.test(path))return false;
 return !!await env.DB.prepare('SELECT 1 AS present FROM studio_posts WHERE EXISTS (SELECT 1 FROM json_each('+pubVisible+',\'$.media\') WHERE value=?) LIMIT 1').bind(Date.now(),path).first();
}
function pubOriginal(slug,page,values={}){
 if(!page)return null;
 const at=pubUrl(slug);
 const title=pubDecode(page.match(/<h1>([^<]*)<\/h1>/)?.[1]);
 const cover=page.match(/<figure><img [^>]*?src="([^"]+)" alt="([^"]*)"/);
 const description=pubDecode(page.match(/<meta name="description" content="([^"]*)"/)?.[1]);
 const category=pubDecode(page.match(/class="meta"><b>([^<]*)<\/b>/)?.[1]);
 const body=page.split('<div class="reading">')[1]?.split('<div class="actions">')[0]||'';
 let line=0;
 const blocks=Array.from(body.matchAll(/<(p|h2)( class="first")?>([^<]*)<\/\1>/g),([,type,intro,text])=>{
   const field=at+(intro?'intro':'line'+line++);
   return {type,runs:[{text:values[field]||pubDecode(text)}]};
 });
 return {slug,title,description,seo:'',category,cover:values[at+'cover']?.src||cover?.[1]||'',alt:values[at+'cover']?.alt||pubDecode(cover?.[2]),
   blocks,action:page.includes('/scorecard/?path=career')?'career':'financial',minutes:Number(page.match(/(\d+) min read/)?.[1])||1};
}
function pubSummary(p){
 const {slug,title,description,category,cover,alt,minutes,date}=p;
 return {slug,title,description,category,cover,alt,minutes,date};
}
async function pubLegacy(env,mode){
 const data=await env.DB.prepare('SELECT draft,live FROM studio_content WHERE id=1').bind().first();
 return JSON.parse(data?.[mode]||'{}').values||{};
}
function pubAssets(published,src){
 return /^\/assets\/[a-zA-Z0-9/_-]+\.(jpg|webp|png)$/.test(src)&&!!published[src];
}
function pubValidate(input,published){
 function need(v,m){if(!v)throw Error(m)}
 function str(v,n,label,required=false){
   v=v??'';
   need(typeof v==='string'&&v.length<=n&&!/[\p{Cs}\u202a-\u202e\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v),'Check '+label+' (up to '+n+' characters).');
   need(!required||v.trim(),'Enter '+label+'.');
   return v;
 }
 const media=new Set();
 function image(src,optional=false){
   if(!src&&optional)return '';
   need(typeof src==='string'&&(pubMedia.test(src)||pubAssets(published,src)),'Choose a cover or insert a photo from the media library.');
   if(pubMedia.test(src))media.add(src);
   return src;
 }
 need(input&&typeof input==='object','Check the draft.');
 const title=str(input.title,150,'a headline',true).trim();
 const description=str(input.description,320,'the summary').trim(),category=str(input.category,38,'the topic').trim();
 need(category.toLowerCase()!=='all','Choose a more specific topic.');
 const seo=str(input.seo,100,'the search title').trim();
 need(typeof input.action==='string'&&Object.hasOwn(pubActions,input.action),'Choose a call to action.');
 const cover=image(input.cover,true),alt=str(input.alt,200,'the cover description').trim();
 need(Array.isArray(input.blocks)&&input.blocks.length<=400,'Use up to 400 blocks.');
 let words=0;
 const blocks=input.blocks.map(block=>{
   const type=block?.type;
   if(type==='image')return {type,src:image(block.src),alt:str(block.alt,200,'the photo description').trim(),caption:str(block.caption,260,'the caption').trim()};
   need(['h2','h3','p','ul','ol','blockquote'].includes(type)&&Array.isArray(block.runs)&&block.runs.length<=500,'Check the article formatting.');
   const runs=block.runs.map(run=>{
     const text=str(run?.text,16000,'the paragraph');
     const result={text};
     if(run?.bold===true)result.bold=true;
     if(run?.italic===true)result.italic=true;
     if(run?.link){
       const link=str(run.link,600,'the link').trim();
       let valid=false;
       try{
         const url=new URL(link,'https://example.org');
         valid=url.protocol==='https:'&&!url.username&&!url.password&&url.hostname.includes('.')&&
           /^(https:\/\/[^/]|\/(?!\/))/.test(link)&&!/[\\\s]/.test(link);
       }catch{}
       need(valid,'Use an HTTPS link or a local path starting with a single slash.');
       result.link=link;
     }
     return result;
   });
   words+=runs.map(r=>r.text).join('').trim().split(/\s+/u).filter(Boolean).length;
   return {type,runs};
 });
 need(media.size<=24,'Use up to 24 uploaded images.');
 return {title,description,category,seo,cover,alt,action:input.action,blocks,media:[...media],minutes:Math.max(1,Math.ceil(words/200))};
}
function pubReady(post){
 return post.title&&post.category&&post.description&&post.alt&&post.cover&&post.blocks.some(b=>b.runs?.some(r=>r.text.trim()))&&post.blocks.every(b=>b.type!=='image'||b.alt);
}
function pubReply(req,object,status=200,kind='application/json; charset=utf-8',draft=false){
 const body=kind.startsWith('application/json')?JSON.stringify(object):object;
 return new Response(req.method==='HEAD'?null:body,{status,headers:{
   'Content-Type':kind,'Cache-Control':'private, no-store','Referrer-Policy':'strict-origin-when-cross-origin',
   'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',...(draft||kind.startsWith('application/json')?{'X-Robots-Tag':'noindex, nofollow'}:{})
 }});
}
async function pubList(env,published){
 const values=await pubLegacy(env,'draft');
 const fallback=Object.keys(published).filter(x=>/^\/blog\/[a-z0-9-]+\/$/.test(x)).map(x=>pubOriginal(x.split('/')[2],published[x][1],values));
 const sql="SELECT slug,revision,updated_at,go_live_ms, "+['title','description','category','cover','minutes'].map(f=>"json_extract(draft,'$."+f+"') AS "+f).join(',')+
   ", ("+pubVisible+") as current_version, draft IS NOT COALESCE(queued,live) AS changed FROM studio_posts ORDER BY updated_at DESC";
 const rows=(await env.DB.prepare(sql.replace('('+pubVisible+') as current_version',"substr(("+pubVisible+"),1,5) AS current_version")).bind(Date.now()).all()).results;
 const known=new Set(rows.map(r=>r.slug));
 return rows.map(({slug,revision,updated_at:updated,go_live_ms,title,description,category,cover,minutes,current_version,changed})=>({
  slug,revision,updated,title,description,category,cover,minutes,live:current_version?current_version!==pubWithdrawn:!!pubPack(published,slug),
  changed:!!changed,scheduled:go_live_ms>Date.now()?go_live_ms:null
 })).concat(fallback.filter(p=>!known.has(p.slug)).map(p=>({...pubSummary(p),live:true,changed:false,revision:0})));
}
async function pubAdmin(request,env,published,role){
 const url=new URL(request.url),db=env.DB;
 const send=(value,status)=>pubReply(request,value,status),fail=(error,status=400)=>send({error},status);
 if(!['owner','publisher','editor'].includes(role))return fail('Sign in to Studio.',403);
 const read=['GET','HEAD'].includes(request.method);
 if(!read&&request.method!=='POST')return fail('Use the article editor.',405);
 let input,slug=url.searchParams.get('slug');
 if(read&&slug===null)return send({posts:await pubList(env,published)});
 if(!read){
   const h=request.headers;
   if(h.get('origin')!==url.origin||(h.get('sec-fetch-site')&&h.get('sec-fetch-site')!=='same-origin'))return fail('Open Studio and try again.',403);
   if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(h.get('content-type')||'')||h.has('content-encoding'))return fail('Use the article editor.',415);
   if(!request.body||Number(h.get('content-length'))>128000)return fail('Limit your article to 128 KB.',413);
   const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
   try{
     let n=0,text='';
     while(true){
       const {done,value}=await reader.read();
       if(done)break;
       if((n+=value.byteLength)>128000)return fail('Limit your article to 128 KB.',413);
       text+=decoder.decode(value,{stream:true});
     }
     input=JSON.parse(text+decoder.decode());
     slug=input?.slug;
   }catch{return fail('Check the draft.')}
   if(input?.action!=='save'&&!canPublish(role))return fail('Only the owner or a publisher can publish, schedule or restore.',403);
 }
 if(typeof slug!=='string'||slug.length>108||slug==='new'||!pubSlug.test(slug))return fail('Use lowercase letters, numbers and hyphens in the URL.');
 const page=pubPack(published,slug),row=pubNormalise(await pubRow(db,slug));
 const session=r=>({revision:r.revision,post:JSON.parse(r.draft),live:r.live?r.live!==pubWithdrawn:!!page,changed:r.draft!==(r.queued||r.live),
   scheduled:r.go_live_ms,previous:!!r.previous&&r.previous!==pubWithdrawn,updated:r.updated_at});
 if(read){
   if(row)return send(session(row));
   if(!page)return fail('Article unavailable.',404);
   return send({revision:0,post:pubOriginal(slug,page,await pubLegacy(env,'draft')),live:true,changed:false});
 }
 const {revision,action}=input;
 const conflict=()=>fail('This URL is in use or the draft changed in another tab. Reload before saving changes.',409);
 if(revision!==(row?.revision||0)||(!row&&action!=='save')||(!row&&page&&!input.existing))return conflict();
 let {draft,live,queued,go_live_ms:at,published_ms:release,previous}=row||{};
 if(action==='save'){
   let post;
   try{post=pubValidate(input.post,published)}catch(e){return fail(e.message)}
   if(post.media.length){
     const ids=post.media;
     const count=await db.prepare('SELECT COUNT(*) AS n FROM studio_images WHERE src IN ('+ids.map(()=>'?').join(',')+')').bind(...ids).first();
     if(count?.n!==ids.length)return fail('A photo was removed. Please select it again.');
   }
   draft=JSON.stringify({slug,...post});
 }else if(action==='publish'||action==='schedule'){
   const post=JSON.parse(draft);
   if(!pubReady(post))return fail('Add a topic, summary, article text, cover and descriptions for all photos before publishing.');
   if(action==='schedule'){
     if(!Number.isSafeInteger(input.time)||input.time<=Date.now()||input.time>Date.now()+3*366*86400000)return fail('Choose a future date within three years, Malaysia time.');
     at=input.time;queued=draft;
   }else{
     previous=live===pubWithdrawn?previous:live||previous;live=draft;release=Date.now();queued=null;at=null;
   }
 }else if(action==='cancel'&&queued){queued=null;at=null}
 else if(action==='unpublish'&&(live||page)){
   previous=live||previous;live=pubWithdrawn;queued=null;at=null;
 }else if(action==='restore'&&previous&&previous!==pubWithdrawn)draft=previous;
 else return fail('Choose a valid action.');
 if(!previous&&page&&(!row||action==='publish'||action==='schedule')){
   const base=pubOriginal(slug,page,await pubLegacy(env,'live'));
   previous=JSON.stringify({...base,media:pubMedia.test(base.cover)?[base.cover]:[]});
 }
 const result=await db.prepare(row?
   'UPDATE studio_posts SET draft=?,live=?,queued=?,go_live_ms=?,previous=?,published_ms=?,updated_at=CURRENT_TIMESTAMP,revision=revision+1 WHERE slug=? AND revision=?':
   'INSERT INTO studio_posts (draft,live,queued,go_live_ms,previous,published_ms,slug,revision) VALUES(?,?,?,?,?,?,?,1) ON CONFLICT(slug) DO NOTHING')
   .bind(draft,live??null,queued??null,at??null,previous??null,release??null,slug,...(row?[revision]:[])).run();
 return result.meta?.changes===1?send(session(pubNormalise(await pubRow(db,slug)))):conflict();
}


function pubCredit(published,path){
 if(!path.startsWith('/assets/'))return '';
 for(const slug of Object.keys(published).filter(k=>/^\/blog\/[^/]+\/$/.test(k))){
   const match=published[slug][1].match(/<figure><img [^>]*src="([^"]+)"[^>]*>(<figcaption>[^]*?<\/figcaption>)<\/figure>/);
   if(match?.[1]===path)return match[2];
 }
 return '';
}
function pubRenderBody(p,published){
 const esc=pubEsc;
 let result='',list=null;
 for(const [i,block] of p.blocks.entries()){
   const t=block.type;
   if(list&&t!==list){result+='</'+list+'>';list=null}
   if(t==='image'){
     result+='<figure><img loading="lazy" src="'+esc(block.src)+'" alt="'+esc(block.alt)+'">'+(block.caption?'<figcaption>'+esc(block.caption)+'</figcaption>':'')+pubCredit(published,block.src)+'</figure>';
     continue;
   }
   if(!list&&(t==='ol'||t==='ul')){list=t;result+='<'+list+'>'}
   const tag=list?'li':t;
   const body=block.runs.map(run=>{
     let s=esc(run.text).replaceAll('\n','<br>');
     if(run.bold)s='<strong>'+s+'</strong>';
     if(run.italic)s='<em>'+s+'</em>';
     return run.link?'<a href="'+esc(run.link)+'" rel="noopener noreferrer">'+s+'</a>':s;
   }).join('');
   result+='<'+tag+(!i&&tag==='p'?' class="first"':'')+'>'+body+'</'+tag+'>';
 }
 return result+(list?'</'+list+'>':'');
}
function pubInfo(p){return '<span class="meta"><b>'+pubEsc(p.category)+'</b><span>'+p.minutes+' min read</span></span>'}
function pubCard(p,level){
 const esc=pubEsc;
 return '<a class="story" href="'+pubUrl(p.slug)+'" data-topic="'+esc(p.category)+'"><div class="visual"><img loading="lazy" src="'+esc(p.cover)+'" alt="'+esc(p.alt)+'"></div>'+pubInfo(p)+'<'+level+'>'+esc(p.title)+'</'+level+'><p>'+esc(p.description)+'</p></a>';
}
export async function publishFeed(request,env,path,html){
 const sitemap=path==='/sitemap.xml';
 if(!env.DB||!sitemap&&!html.includes('<div class="posts">'))return html;
 const rows=(await env.DB.prepare('SELECT slug,'+['title','description','category','cover','alt','minutes'].map(k=>"json_extract(content,'$."+k+"') AS "+k).join(',')+
   ' FROM (SELECT slug,'+pubVisible+' AS content, CASE WHEN queued IS NOT NULL AND go_live_ms<=? THEN go_live_ms ELSE published_ms END AS release FROM studio_posts) WHERE content IS NOT NULL ORDER BY release DESC,slug')
   .bind(Date.now(),Date.now()).all()).results;
 if(!rows.length)return html;
 const changed=new Set(rows.map(p=>pubUrl(p.slug)));
 if(sitemap){
   const host=html.match(/<loc>(https:\/\/[^/]+)/)?.[1]||new URL(request.url).origin;
   return html.replace(/<url><loc>https:\/\/[^/]+(\/blog\/[^/]+\/)<\/loc><\/url>/g,(m,key)=>changed.has(key)?'':m)
     .replace('</urlset>',()=>rows.filter(r=>r.title).map(r=>'<url><loc>'+pubEsc(host+pubUrl(r.slug))+'</loc></url>').join('\n')+'\n</urlset>');
 }
 const blog=path==='/blog/';
 const level=blog?'h2':'h3';
 const active=rows.filter(r=>r.title&&pubUrl(r.slug)!==path);
 let topics;
 html=html.replace(/<div class="posts">((?:<a class="story"[^]*?<\/a>\s*)+)<\/div>/g,(all,body)=>{
   const original=[...body.matchAll(/<a class="story" href="([^"]+)"[^]*?<\/a>/g)].filter(m=>!changed.has(m[1])&&m[1]!==path).map(m=>m[0]);
   const cards=active.map(p=>pubCard(p,level)).concat(original);
   if(blog)topics=[...new Set(cards.map(card=>pubDecode(card.match(/data-topic="([^"]+)"/)?.[1])).filter(Boolean))];
   return '<div class="posts">'+(blog?cards:cards.slice(0,3)).join('')+'</div>';
 });
 if(topics)html=html.replace(/(<div role="group" aria-label="Article topics">)[^]*?<\/div>/,(_,open)=>open+['All',...topics].map(t=>'<button data-filter="'+pubEsc(t)+'" aria-pressed="'+(t==='All')+'">'+pubEsc(t)+'</button>').join('')+'</div>');
 return html;
}
function pubPage(p,published,preview){
 const esc=pubEsc;
 const template=pubPack(published,p.slug)||published[Object.keys(published).find(x=>/^\/blog\/[^/]+\/$/.test(x))][1];
 const base=(new URL(template.match(/rel="canonical" href="([^"]+)"/)[1])).origin;
 const url=base+pubUrl(p.slug);
 const title=(p.seo||p.title)+' | Balla DK';
 const schema=obj=>'<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org',...obj}).replaceAll('<','\\u003c')+'</script>';
 const date=p.date?new Date(p.date).toISOString():undefined;
 const author={name:'Balla DK','@type':'Person',url:base+'/#balla'};
 const cover=p.cover||'/assets/portrait-hero.jpg';
 const metadata=schema({'@type':'BlogPosting',headline:p.title,description:p.description,image:base+cover,mainEntityOfPage:url,url,articleSection:p.category,author,datePublished:date,inLanguage:'en-MY'})+
   schema({'@type':'BreadcrumbList',itemListElement:[['Home',base+'/'],['Blog',base+'/blog/'],[p.title,url]].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))});
 const [target,button]=pubActions[p.action];
 const copy=template.match(/<button id="copy"[^]*?<\/button>/)?.[0]||'';
 const stamp=date?'<time datetime="'+date+'">'+new Date(date).toLocaleDateString('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',year:'numeric'})+'</time>':'';
 let page=template.replace(/<title>[^]*?<\/title>/,()=>'<title>'+esc(title)+'</title>')
  .replace(/<meta name="description" content="[^"]*">/,()=>'<meta name="description" content="'+esc(p.description)+'">')
  .replace(/<link rel="canonical" href="[^"]+">/,()=>'<link rel="canonical" href="'+esc(url)+'">')
  .replace(/<meta property="og:(title|description|image|url)" content="[^"]*">/g,(_,k)=>'<meta property="og:'+k+'" content="'+esc(({title,description:p.description,image:base+cover,url})[k])+'">')
  .replace(/<script type="application\/ld\+json">[^]*?<\/script>/g,'')
  .replace('</head>',()=>metadata+(preview?'<meta name="robots" content="noindex,nofollow">':'')+(!template.includes('href="/publisher.css"')?'<link rel="stylesheet" href="/publisher.css">':'')+'</head>');
 const content=(preview?'<div class="pub-draft">Article preview · Only visible in Studio</div>':'')+
   '<article class="reader wrap"><div class="article-top"><a href="/blog/">Blog</a><span>/</span>'+pubInfo(p)+'</div>'+
   '<h1>'+esc(p.title)+'</h1><div class="byline"><img src="/assets/portrait-hero.jpg" alt=""><div><a href="/#balla">Balla DK</a>'+stamp+'</div>'+(preview?'':copy)+'</div>'+
   '<input id="copyText" hidden readonly aria-label="Article URL">'+
   (p.cover?'<figure><img fetchpriority="high" src="'+esc(p.cover)+'" alt="'+esc(p.alt)+'">'+pubCredit(published,p.cover)+'</figure>':'')+
   '<div class="reading"><div class="pub-reader">'+pubRenderBody(p,published)+'</div><div class="actions"><a href="'+target+'" class="btn primary">'+button+'</a><a class="under" href="/blog/">View all articles</a></div></div></article>';
 return page.replace(/<article class="reader wrap">[^]*?<\/article>/,()=>content);
}
export async function publisher(request,env,published,role){
 const url=new URL(request.url),api=url.pathname==='/api/studio/posts';
 const article=url.pathname.match(/^\/blog\/([a-z0-9-]+)(?:\/(?:index\.html)?)?$/);
 if(!api&&!article)return null;
 try{
   if(api)return await pubAdmin(request,env,published,role);
   if(!['HEAD','GET'].includes(request.method))return pubReply(request,{error:'Use GET.'},405);
   const slug=article[1],preview=url.searchParams.get('studio')==='draft';
   if(preview&&!['owner','publisher','editor'].includes(role))return pubReply(request,{error:'Sign in to preview.'},403);
   const row=pubNormalise(await pubRow(env.DB,slug));
   const content=preview?row?.draft:row?.live;
   if(!content)return null;
   if(content===pubWithdrawn)return pubReply(request,published['/404.html']?.[1]||'Not found',404,'text/html; charset=utf-8');
   if(url.pathname!==pubUrl(slug)){
     url.pathname=pubUrl(slug);
     return Response.redirect(url.href,301);
   }
   const html=pubPage({...JSON.parse(content),date:preview?null:row.published_ms},published,preview);
   return pubReply(request,await publishFeed(request,env,url.pathname,html),200,'text/html; charset=utf-8',preview);
 }catch{
   return pubReply(request,{error:'Article service unavailable. Please try again.'},503);
 }
}
