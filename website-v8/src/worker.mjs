const aliases={'/clients/':'/financial/','/agents/':'/career/','/about/':'/#balla','/rise/':'/#rise','/faq/':'/#questions','/insights/':'/blog/'};
async function visitorPage(request,env,html,path,dynamic=false){
 const url=new URL(request.url);
 const draft=url.searchParams.get('studio')==='draft';
 if(!dynamic){
   html=await publishFeed(request,env,path,html);
   html=await promoteEvents(request,env,path,html);
 }
 if(path==='/sitemap.xml')return html;
 html=html.replace('<a href="/#questions">Common questions</a>','<a href="/events/">Events & workshops</a><a href="/#questions">Common questions</a>');
 if(!draft){
   if(/^\/blog\/[a-z0-9-]+\/$/.test(path))html=discussionMarkup(html,url);
   html=html.replace('</head>','<link rel="stylesheet" href="/measure.css"><script defer src="/measure.js"></script></head>');
 }
 return html;
}
export default {
 async scheduled(event,env,ctx){
   const report=await sendDigests(event,env);
   if(env.DB)await env.DB.prepare('DELETE FROM studio_metrics WHERE day < ?').bind(insightDay(-179)).run();
   if(Object.values(report).some(value=>['failed','uncertain','unavailable'].includes(value)))throw Error('Check digest provider or database status.');
 },
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname==='/inbox/test'||url.pathname==='/inbox/'||url.pathname==='/inbox')return inbox(request,env);
  if(url.pathname==='/api/whatsapp')return whatsapp(request,env);
  if(url.pathname==='/api/enquiry')return enquiry(request,env);
  const role=studioRole(request,env);
  const route=url.pathname;
  if(route==='/api/studio/comments'||route==='/api/comments')return discussion(request,env,role,slug=>articleExists(env,published,slug));
  const metrics=await insights(request,env,published,role);
  if(metrics)return metrics;
  const dynamic=await publisher(request,env,published,role)||await eventDesk(request,env,published,role);
  if(dynamic){
    if(request.method!=='GET'||dynamic.status!==200||!dynamic.headers.get('content-type')?.startsWith('text/html'))return dynamic;
    return new Response(await visitorPage(request,env,await dynamic.text(),route,true),{headers:dynamic.headers});
  }
  const managed=await studio(request,env,published,async media=>await articleMedia(env,media)||await eventMedia(env,media));
  if(managed)return managed;
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
  const path=url.pathname.replace(/index\.html$/,'');
  const directory=path.endsWith('/')?path:path+'/';
  const redirect=aliases[directory]||((published[directory]&&directory!==url.pathname)?directory:null);
  if(redirect){
    const to=new URL(redirect,url);to.search=url.search;
    return Response.redirect(to.href,301);
  }
  const ok=Object.hasOwn(published,path)&&path!=='/404.html';
  const [type,data,binary]=published[ok?path:'/404.html'];
  const body=request.method==='HEAD'?null:binary?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):
    ok&&(type.startsWith('text/html')||path==='/sitemap.xml')?await visitorPage(request,env,await customise(request,env,path,data),path):data;
  return new Response(body,{status:ok?200:404,headers:{
    'Content-Type':type,'X-Content-Type-Options':'nosniff',
    'Cache-Control':binary?'public, max-age=86400':type.startsWith('text/html')?'private, no-store':'no-cache',
    'Referrer-Policy':'strict-origin-when-cross-origin',
    'Permissions-Policy':'microphone=(), camera=(), geolocation=()'
  }});
 }
};
