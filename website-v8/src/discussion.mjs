import {canPublish} from './studio.mjs';
// Only a published article can receive public comments. No email or identity is required.
export async function discussion(request,env,role,isLive){
 const url=new URL(request.url),admin=url.pathname==='/api/studio/comments';
 const db=env.DB;
 const respond=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 const fail=(error,status=400)=>respond({error},status);
 if(admin&&!role)return fail('Studio access required.',403);
 const read=request.method==='GET';
 if(!read&&request.method!=='POST')return fail('Method unavailable.',405);
 let input;
 if(!read){
   const h=request.headers;
   if(h.get('Origin')!==url.origin||!['same-origin',null].includes(h.get('Sec-Fetch-Site')))return fail('Open the website to comment.',403);
   if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(h.get('content-type')||'')||h.has('content-encoding'))return fail('Use the comment form.',415);
   try{
     if(!request.body)return fail('Check your comment.');
     const buffer=new Uint8Array(5200),reader=request.body.getReader();
     let size=0;
     while(true){
       const {done,value}=await reader.read();if(done)break;
       if(size+value.byteLength>buffer.length){void reader.cancel().catch(()=>{});return fail('Please shorten the comment.',413)}
       buffer.set(value,size);size+=value.byteLength;
     }
     const text=new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,size));
     input=JSON.parse(text);
   }catch{return fail('Invalid comment.')}
   if(!input||typeof input!=='object'||Array.isArray(input))return fail('Check your entries.');
 }
 const clean=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\p{Cf}\p{Cs}\p{Cc}]/u.test(s.replace(/[\n\r]/g,''))?s.trim().replace(/\s+/gu,' '):null;
 const page=Number(url.searchParams.get('page')||1);
 if(!Number.isSafeInteger(page)||page<1||page>10000)return fail('Invalid page.');
 try{
  if(admin){
   if(read){
     const filter=url.searchParams.get('filter')||'pending';
     if(!['published','pending','hidden'].includes(filter))return fail('Choose a filter.');
     const counts={pending:0,published:0,hidden:0};
     for(const r of (await db.prepare('SELECT status, count(*) AS n FROM studio_comments GROUP BY status').bind().all()).results)counts[r.status]=r.n;
     const rows=(await db.prepare('SELECT id,slug,nickname,comment,status,reply,suggestion,revision,created_at FROM studio_comments WHERE status=? ORDER BY id DESC LIMIT 20 OFFSET ?').bind(filter,20*(page-1)).all()).results;
     return respond({counts,rows});
   }
   const {action,revision,id}=input;
   if(!Number.isSafeInteger(id)||!Number.isSafeInteger(revision))return fail('Invalid selection.');
   if(!canPublish(role)&&action!=='suggest')return fail('Only the owner or a publisher can publish or remove comments.',403);
   const reply=clean(input.reply||'',900);
   if(reply===null)return fail('Reply must be at most 900 characters.');
   let q;
   if(action==='delete')q=db.prepare('DELETE FROM studio_comments WHERE id=? AND revision=?').bind(id,revision);
   else if(['publish','hide','suggest'].includes(action)){
     const set=action==='publish'?"status='published',reply=?,suggestion=''":action==='suggest'?'suggestion=?':"status='hidden'";
     const a=action==='hide'?[id,revision]:[reply,id,revision];
     q=db.prepare('UPDATE studio_comments SET '+set+',updated_at=CURRENT_TIMESTAMP,revision=revision+1 WHERE id=? AND revision=?').bind(...a);
   }else return fail('Unknown moderation action.');
   const changed=await q.run();
   if(!changed?.meta?.changes)return fail('This comment has changed. Refresh before reviewing.',409);
   return respond({ok:true});
  }
  const slug=url.searchParams.get('slug');
  if(!slug||!/^[a-z0-9-]{1,150}$/.test(slug)||!await isLive(slug))return fail('Article unavailable.',404);
  if(read){
    const rows=(await db.prepare("SELECT nickname,comment,reply,created_at FROM studio_comments WHERE slug=? AND status='published' ORDER BY id DESC LIMIT 11 OFFSET ?").bind(slug,10*(page-1)).all()).results;
    return respond({rows:rows.slice(0,10),more:rows.length>10});
  }
  const nickname=clean(input.nickname,50),comment=clean(input.comment,900);
  if(!nickname||!comment||input.consent!==true||input.website!==''||Object.keys(input).length!==4)return fail('Add a display name, comment and permission to publish it.');
  if(/https?:|www\.|\S+@\S+|(?:\d[ -]?){8}/i.test(nickname+' '+comment))return fail('Leave out links, phone numbers, email addresses and long numbers.');
  const result=await db.prepare(`INSERT INTO studio_comments(slug,nickname,comment,consent)
     SELECT ?,?,?,'comment_publication_v1'
     WHERE NOT EXISTS(SELECT 1 FROM studio_comments WHERE slug=? AND comment=? AND created_at >= datetime('now','-1 day'))
     AND (SELECT count(*) FROM studio_comments WHERE created_at>=datetime('now','-10 minutes'))<60
     AND (SELECT count(*) FROM studio_comments WHERE status='pending')<1200`).bind(slug,nickname,comment,slug,comment).run();
  if(!result?.meta?.changes)return fail('This may already be in review. Please try again later.',429);
  return respond({ok:true},201);
 }catch{return fail('Comments are temporarily unavailable. Please try again later.',503)}
}

export function discussionMarkup(html,url){
 const address=encodeURIComponent(url.origin+url.pathname);
 const segment=`<section class="talkback" id="discussion" aria-labelledby="discussion-heading">
 <div class="social-row"><strong>Share this article</strong>
 <a href="https://wa.me/?text=${address}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
 <a href="https://www.facebook.com/sharer/sharer.php?u=${address}" target="_blank" rel="noopener noreferrer">Facebook</a>
 <a href="https://www.linkedin.com/sharing/share-offsite/?url=${address}" target="_blank" rel="noopener noreferrer">LinkedIn</a>
 <button type="button" data-copy>Copy link</button><button type="button" data-share hidden>Share</button></div>
 <input class="share-url" hidden readonly aria-label="Article link"><p role="status" class="share-message"></p>
 <h2 id="discussion-heading">Join the conversation</h2>
 <div class="responses"></div><button type="button" class="load-comments" hidden>More comments</button>
 <details><summary>Leave a comment</summary>
 <form><p>Please keep personal finances and contact details private. For a question about your own situation, <a href="/financial/">talk to Balla directly</a>.</p>
 <label>Display name<input name="nickname" autocomplete="nickname" required maxlength="50"></label>
 <label>Your comment<textarea name="comment" rows="4" required maxlength="900"></textarea></label>
 <input name="website" hidden tabindex="-1" autocomplete="off">
 <label><input name="consent" type="checkbox" required autocomplete="off">Balla DK may store my display name and comment for review and publish them here if approved.</label>
 <button>Submit for review</button><p role="status"></p></form></details></section>`;
 if(!html.includes('</article>'))return html;
 return html.replace('</article>',()=>segment+'</article>').replace('</head>','<link rel="stylesheet" href="/discussion.css"><script defer src="/discussion.js"></script></head>');
}
