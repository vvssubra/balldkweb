// Optional standalone Worker, independent of ChatGPT Sites. Deploy this entry point only.
import {createRemoteJWKSet,jwtVerify} from 'jose';
import app from '../dist/server/index.js';

let keys, keyIssuer;
function remoteKeys(issuer){
 if(keyIssuer!==issuer){
  keys=createRemoteJWKSet(new URL('/cdn-cgi/access/certs',issuer));
  keyIssuer=issuer;
 }
 return keys;
}

export async function verifiedUser(token,env,keyProvider=remoteKeys){
 const host=env.ACCESS_TEAM_HOST;
 const audience=env.ACCESS_AUD;
 if(typeof host!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/.test(host)
    ||typeof audience!=='string'||!/^[a-f0-9]{64}$/.test(audience)||!token||token.length>16384)return null;
 const issuer='https://'+host;
 const {payload}=await jwtVerify(token,keyProvider(issuer),{
   issuer,audience,algorithms:['RS256'],requiredClaims:['exp','email','sub']
 });
 if(typeof payload.exp!=='number'||!Number.isFinite(payload.exp)||payload.exp<=Date.now()/1000||
    typeof payload.email!=='string'||!/^[^\s,@]+@[^\s,@]+$/.test(payload.email)||
    typeof payload.sub!=='string'||!/^[\w.-]{1,256}$/.test(payload.sub))return null;
 return {id:payload.sub,email:payload.email.toLowerCase()};
}

// The public business mailbox is a delivery address, never an authentication grant.
export function deliverySettings(env){
 if(env.BALLA_PRODUCTION!=='yes')return env;
 return {EMAIL_FROM:'info@balladk.com',EMAIL_OWNER:'info@balladk.com',EMAIL_SITE_URL:'https://balladk.com',...env};
}
export function adapter(application,verify=verifiedUser){
 return {
   scheduled(event,env,ctx){return application.scheduled(event,deliverySettings(env),ctx)},
   async fetch(request,env,ctx){
   const url=new URL(request.url),headers=new Headers(request.headers);
   const draft=url.searchParams.get('studio')==='draft';
   const restricted=/^\/(?:studio|api\/studio|inbox)(?:\/|$)/.test(url.pathname)||draft;
   const media=url.pathname.startsWith('/media/');
   let token=headers.get('cf-access-jwt-assertion');
   // Draft pages and photos can share public paths. Only use a signed application token.
   if(!token&&(media||draft))token=headers.get('cookie')?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1];
   for(const key of [...headers.keys()]){
     if(/^(oai-|cf-access-|x-authenticated-)/i.test(key))headers.delete(key);
   }
   headers.delete('cookie');
   headers.delete('authorization');
   let identity;
   if(token&&(restricted||media)){
     try{identity=await verify(token,env)}catch{identity=null}
   }
   if(restricted&&!identity)return new Response('Access denied.',{status:403,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}});
   if(identity){
     headers.set('oai-authenticated-user-id',identity.id);
     headers.set('oai-authenticated-user-email',identity.email);
   }
   return application.fetch(new Request(request,{headers}),deliverySettings(env),ctx);
 }};
}
export default adapter(app);
