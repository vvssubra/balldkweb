const aliases={'/clients/':'/financial/','/agents/':'/career/','/about/':'/#balla','/rise/':'/#rise','/faq/':'/#questions','/insights/':'/blog/'};
export default {
 async scheduled(event,env,ctx){
   const report=await sendDigests(event,env);
   if(Object.values(report).some(value=>['failed','uncertain','unavailable'].includes(value)))throw Error('Check digest provider or database status.');
 },
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname==='/inbox/test'||url.pathname==='/inbox/'||url.pathname==='/inbox')return inbox(request,env);
  if(url.pathname==='/api/whatsapp')return whatsapp(request,env);
  if(url.pathname==='/api/enquiry')return enquiry(request,env);
  const managed=await studio(request,env,published);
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
    ok&&type.startsWith('text/html')?await customise(request,env,path,data):data;
  return new Response(body,{status:ok?200:404,headers:{
    'Content-Type':type,'X-Content-Type-Options':'nosniff',
    'Cache-Control':binary?'public, max-age=86400':type.startsWith('text/html')?'private, no-store':'no-cache',
    'Referrer-Policy':'strict-origin-when-cross-origin',
    'Permissions-Policy':'microphone=(), camera=(), geolocation=()'
  }});
 }
};
