import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const port=Number(process.argv[2]||8786);
const origin='http://127.0.0.1:'+port;
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_enquiries.sql','utf8'));
db.exec(readFileSync('drizzle/0001_resource.sql','utf8'));
db.exec(readFileSync('drizzle/0002_whatsapp.sql','utf8'));
db.exec(readFileSync('drizzle/0003_studio.sql','utf8'));
db.exec(readFileSync('drizzle/0004_email.sql','utf8'));
// Loopback only. A synthetic owner and disposable SQLite data exercise the private view.
const env={
 INBOX_OWNER:'preview@example.invalid',
 DB:{prepare(sql){
  const statement=db.prepare(sql);
  return {bind:(...values)=>{
   const params=values.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v);
   return {
    run:()=>{const m=statement.run(...params);return {success:true,meta:{changes:m.changes,last_row_id:m.lastInsertRowid}}},
    first:()=>statement.get(...params),
    all:()=>({success:true,results:statement.all(...params)})
   };
  }};
 }}
};
let code,handler;
createServer(async(req,res)=>{
 try{
 const updated=readFileSync('dist/server/index.js');
 if(!code||!updated.equals(code)){
 handler=(await import('data:text/javascript;base64,'+updated.toString('base64'))).default;code=updated;
 }
 if(req.headers.host!==new URL(origin).host){res.writeHead(403);res.end();return}
 const options={method:req.method,headers:{...req.headers,
  'oai-authenticated-user-id':'local-preview','oai-authenticated-user-email':env.INBOX_OWNER}};
 if(req.method==='POST'){options.duplex='half';options.body=req}
 const answer=await handler.fetch(new Request(origin+req.url,options),env);
 res.writeHead(answer.status,{...Object.fromEntries(answer.headers),'cache-control':'no-store'});
 res.end(Buffer.from(await answer.arrayBuffer()));
 }catch(error){console.log(error.message.slice(0,120));res.writeHead(500);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Local preview '+origin+'/'));
