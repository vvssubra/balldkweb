import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,SignJWT} from 'jose';
import app from '../dist/server/index.js';
import worker,{adapter,verifiedUser,deliverySettings} from './worker.mjs';

const env={ACCESS_TEAM_HOST:'example.cloudflareaccess.com',ACCESS_AUD:'a'.repeat(64),INBOX_OWNER:'owner@example.invalid'};
const origin='https://staging.example.invalid';
const req=(path,token='')=>new Request(origin+path,{headers:{
 'Oai-Authenticated-User-Email':env.INBOX_OWNER,'oai-authenticated-user-id':'spoof',
 'Cf-Access-Jwt-Assertion':token,'cf-access-authenticated-user-email':env.INBOX_OWNER
}});
test('Forwarded identity is stripped even on open paths. Admin and draft access fail closed.',async()=>{
 const inspect=adapter({fetch:r=>r.headers});
 for(const p of ['/','/media/a.webp','/resources/']){
   const headers=await inspect.fetch(req(p),env);
   assert.equal(headers.has('oai-authenticated-user-email'),false);
   assert.equal(headers.has('oai-authenticated-user-id'),false);
   assert.equal(headers.has('cf-access-authenticated-user-email'),false);
 }
 for(const p of ['/studio','/studio/ui/studio.js','/api/studio/session','/api/studio/team','/api/studio/content','/api/studio/posts','/api/studio/library','/api/studio/comments','/api/studio/insights/leads','/api/studio/events?guests=1','/events/test/?studio=draft','/inbox/test','/?studio=draft','/blog/?studio=draft']){
   assert.equal((await worker.fetch(req(p),env)).status,403);
   assert.equal((await worker.fetch(req(p,'malformed'),{})).status,403);
 }
 assert.equal((await worker.fetch(req('/'),env)).status,200);
});
test('Verified identity still needs the application role',async()=>{
 const mock=adapter(app,async token=>({id:'user',email:token}));
 assert.equal((await mock.fetch(req('/studio/',env.INBOX_OWNER),env)).status,200);
 assert.equal((await mock.fetch(req('/studio/','outside@example.invalid'),env)).status,403);
 assert.equal((await mock.fetch(req('/inbox/','editor@example.invalid'),{...env,CMS_EDITORS:'editor@example.invalid'})).status,403);
});
test('Inbox-only staff get a limited shell, while CMS APIs require additional permission',async()=>{
 const mock=adapter(app,async token=>({id:'user',email:token}));
 const staff='staff@example.invalid';
 const DB={prepare:()=>({bind:()=>({all:async()=>({success:true,results:[]})})})};
 const inboxOnly={...env,DB,INBOX_STAFF:staff},both={...inboxOnly,CMS_EDITORS:staff};
 for(const own of [inboxOnly,both]){
   assert.equal((await mock.fetch(req('/inbox/',staff),own)).status,303);
   assert.equal((await mock.fetch(req('/inbox/',env.INBOX_OWNER),own)).status,303);
   assert.equal((await mock.fetch(req('/studio/',env.INBOX_OWNER),own)).status,200);
   assert.equal((await mock.fetch(req('/api/studio/insights/leads',staff),own)).status,405);
   assert.equal((await worker.fetch(req('/inbox/',staff),own)).status,403);
 }
 assert.equal((await mock.fetch(req('/studio/',staff),inboxOnly)).status,200);
 assert.deepEqual(await (await mock.fetch(req('/api/studio/session',staff),inboxOnly)).json(),{role:'inbox',canLeads:true,email:staff});
 for(const p of ['/api/studio/team','/api/studio/content','/api/studio/posts','/api/studio/library','/api/studio/comments','/api/studio/insights','/api/studio/events?guests=1','/?studio=draft','/blog/?studio=draft'])
   assert.equal((await mock.fetch(req(p,staff),inboxOnly)).status,403,p);
 assert.equal((await mock.fetch(req('/studio/',staff),both)).status,200);
});
test('Local issuer fixture enforces issuer, algorithm, audience, expiry and user claims',async()=>{
 const {privateKey,publicKey}=await generateKeyPair('RS256');
 const ok={iss:'https://'+env.ACCESS_TEAM_HOST,aud:env.ACCESS_AUD,sub:'subject',email:env.INBOX_OWNER,exp:Math.floor(Date.now()/1000)+90};
 const sign=patch=>new SignJWT({...ok,...patch}).setProtectedHeader({alg:'RS256'}).sign(privateKey);
 const verify=async patch=>verifiedUser(await sign(patch),env,()=>publicKey).catch(()=>null);
 assert.deepEqual(await verify({}),{id:'subject',email:env.INBOX_OWNER});
 for(const bad of [{exp:1},{exp:undefined},{iss:origin},{aud:'b'.repeat(64)},{sub:''},{email:'invalid'}])assert.equal(await verify(bad),null);
 const token=await new SignJWT(ok).setProtectedHeader({alg:'HS256'}).sign(new Uint8Array(32));
 await assert.rejects(verifiedUser(token,env,()=>publicKey));
 assert.equal(await verifiedUser('token',{...env,ACCESS_TEAM_HOST:'example.cloudflareaccess.com.invalid'},()=>assert.fail()),null);
});

test('Production-only email defaults never assign owner permission or change staging',async()=>{
 const prod={BALLA_PRODUCTION:'yes'},configured=deliverySettings(prod);
 assert.equal(configured.EMAIL_OWNER,'info@balladk.com');
 assert.equal(configured.EMAIL_FROM,configured.EMAIL_OWNER);
 assert.equal(configured.EMAIL_SITE_URL,'https://balladk.com');
 assert.equal(configured.RESEND_API_KEY,undefined);
 assert.equal(configured.INBOX_OWNER,undefined);
 assert.equal(deliverySettings({...prod,EMAIL_FROM:'custom@example.org'}).EMAIL_FROM,'custom@example.org');
 assert.equal(deliverySettings(env),env);
 const mock=adapter(app,async token=>({id:'user',email:token}));
 assert.equal((await mock.fetch(req('/studio/',configured.EMAIL_OWNER),prod)).status,403);
 assert.equal((await mock.fetch(req('/login/'),prod)).status,200);
 const scheduled=adapter({scheduled:(_,e)=>e});
 assert.deepEqual(scheduled.scheduled({},prod),configured);
});
