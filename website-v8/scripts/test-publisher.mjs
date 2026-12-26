import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {publisher,publishFeed,articleExists,articleMedia} from '../src/publisher.mjs';

const site='https://editor.example.org';
const source=Object.fromEntries(readdirSync('preview',{recursive:true}).filter(p=>/\.(html|xml|jpg|webp)$/.test(p)).map(p=>['/'+p.replace(/index\.html$/,''),['text/html',/html|xml/.test(p)?readFileSync('preview/'+p,'utf8'):'']]));
const post={title:'A story & a <button>',category:'Workshop',description:'Ask about money.',cover:'/assets/desk.jpg',alt:'Desk',seo:'Search preview',action:'financial',blocks:[
 {type:'p',runs:[{bold:true,text:'Take <script>alert(1)</script> action.'},{text:' Useful guide',italic:true,link:'https://example.org'}]},
 {type:'ol',runs:[{text:'Start here'}]},{type:'ol',runs:[{text:'Finish there'}]},
 {type:'blockquote',runs:[{text:'Quote'}]}
]};
const slug='a-new-article';
const path='/blog/'+slug+'/';
function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 for(const schema of ['0003_studio','0005_publisher'])db.exec(readFileSync('drizzle/'+schema+'.sql','utf8'));
 const env={DB:{prepare(sql){const st=db.prepare(sql);return {bind(...args){return {
   first:()=>st.get(...args),all:()=>({results:st.all(...args)}),run:()=>({meta:st.run(...args)})
 }}}}}};
 const read=(url,role='')=>publisher(new Request(site+url),env,source,role);
 const write=(action,revision,opts={},role='owner',from=site)=>publisher(new Request(site+'/api/studio/posts',{
    method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify({action,revision,slug,post,...opts})
 }),env,source,role);
 const list=async()=> (await (await read('/api/studio/posts','owner')).json()).posts;
 const feed=p=>publishFeed(new Request(site+p),env,p,source[p][1]);
 return {db,env,read,write,feed,list};
}
test('Library imports all packaged posts, preserves URLs and restricts access',async t=>{
 const f=setup(t);
 assert.equal((await f.read('/api/studio/posts')).status,403);
 const items=await f.list();
 assert.equal(items.length,6);
 for(const {slug,title} of items){
   const a=await (await f.read('/api/studio/posts?slug='+slug,'editor')).json();
   assert.ok(a.post.blocks.length>=5);assert.ok(a.post.alt);assert.equal(a.post.title,title);
   assert.equal((await f.write('save',0,{slug,post:a.post},'editor')).status,409);
   assert.equal((await f.write('save',0,{slug,post:a.post,existing:true},'editor')).status,200);
   assert.equal((await f.write('publish',1,{slug})).status,200);
   const page=await (await f.read('/blog/'+slug+'/')).text();
   assert.ok(page.includes('class="reading"'));
 }
 assert.equal((await f.feed('/blog/')).match(/class="story"/g)?.length,6);
});
test('Owner publishing renders safe content, topic filters, teasers, article metadata and sitemap',async t=>{
 const f=setup(t);
 assert.equal((await f.write('save',0,{},'editor')).status,200);
 assert.equal((await f.write('save',0)).status,409);
 assert.equal((await f.write('publish',1,{},'editor')).status,403);
 assert.equal((await f.write('publish',1,{},'owner','https://other.example.org')).status,403);
 assert.equal(await f.read(path),null);
 assert.equal(await articleExists(f.env,source,slug),false);
 assert.equal((await f.read(path+'?studio=draft')).status,403);
 assert.match(await (await f.read(path+'?studio=draft','editor')).text(),/Article preview/);
 assert.ok(!(await f.feed('/blog/')).includes(path));
 assert.equal((await f.write('publish',1)).status,200);
 assert.equal(await articleExists(f.env,source,slug),true);
 const page=await (await f.read(path)).text();
 assert.match(page,/Search preview \| Balla DK/);
 assert.match(page,/<strong>Take &lt;script&gt;/);
 assert.match(page,/<ol><li>Start here<\/li><li>Finish there<\/li><\/ol>/);
 assert.doesNotMatch(page,/<script>alert/);
 const blog=await f.feed('/blog/');
 assert.equal(blog.match(/class="story"/g).length,7);
 assert.match(blog,/data-filter="Workshop"/);
 assert.ok((await f.feed('/')).includes(path));
 assert.equal((await f.feed('/')).match(/class="story"/g).length,3);
 assert.ok((await f.feed('/sitemap.xml')).includes(path));
 assert.equal((await f.write('unpublish',2)).status,200);
 assert.equal((await f.read(path)).status,404);
 assert.ok(!(await f.feed('/sitemap.xml')).includes(path));
 assert.equal(await articleExists(f.env,source,slug),false);
});
test('Scheduled snapshot stays isolated while editor works on the next draft; media is private until release',async t=>{
 const f=setup(t);
 const src='/media/93d5219b-9859-4243-98d3-24af5c710451.webp';
 f.db.prepare('INSERT INTO studio_images(src,image) VALUES (?,zeroblob(52))').run(src);
 const photoPost={...post,blocks:[...post.blocks,{type:'image',src,alt:'Example',caption:'Caption.'}]};
 assert.equal((await f.write('save',0,{post:photoPost})).status,200);
 assert.equal((await f.write('schedule',1,{time:Date.now()+7200000})).status,200);
 assert.equal((await f.write('save',2,{post:{...post,title:'Next chapter'}})).status,200);
 assert.equal(await articleMedia(f.env,src),false);
 assert.equal((await f.list())[0].live,false);
 f.db.exec('UPDATE studio_posts SET go_live_ms=1');
 assert.equal((await f.list())[0].live,true);
 assert.equal(await articleMedia(f.env,src),true);
 const reader=await (await f.read(path)).text();
 assert.match(reader,/Caption\./);assert.doesNotMatch(reader,/Next chapter/);
 assert.match(await (await f.read(path+'?studio=draft','owner')).text(),/Next chapter/);
 assert.equal((await f.write('publish',3)).status,200);
 assert.equal(await articleMedia(f.env,src),false);
 const restored=await (await f.write('restore',4)).json();
 assert.equal(restored.post.title,post.title);
});
test('Unsafe links, unknown photos, malformed blocks and incomplete releases are rejected',async t=>{
 const f=setup(t);
 for(const changes of [
   {blocks:[{type:'p',runs:[{text:'Go',link:'javascript:void(0)'}]}]},
   {blocks:[{type:'p',runs:[{text:'Go',link:'//example.org'}]}]},
   {blocks:[{type:'script',runs:[]}]},{cover:'/media/93d5219b-9859-4243-98d3-24af5c710451.webp'},{cover:'https://remote.invalid/photo.jpg'}
 ])assert.equal((await f.write('save',0,{post:{...post,...changes}})).status,400);
 assert.equal((await f.write('save',0,{post:{...post,cover:''}})).status,200);
 assert.equal((await f.write('publish',1)).status,400);
});
