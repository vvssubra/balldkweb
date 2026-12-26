(()=>{
 const section=document.querySelector('#discussion');
 if(!section)return;
 const slug=location.pathname.split('/')[2];
 const base='/api/comments?slug='+encodeURIComponent(slug);
 const href=location.origin+'/blog/'+slug+'/';
 const title=document.querySelector('main h1')?.textContent||'Balla DK';
 const form=section.querySelector('form'),feed=section.querySelector('.responses'),more=section.querySelector('.load-comments');
 const share=section.querySelector('[data-share]'),message=section.querySelector('.share-message');
 if(navigator.share){
   share.hidden=false;
   share.onclick=async()=>{try{await navigator.share({title,url:href})}catch(error){if(error.name!=='AbortError')message.textContent='Use the copy link option instead.'}};
 }
 const input=section.querySelector('.share-url');
 section.querySelector('[data-copy]').onclick=async()=>{
   try{await navigator.clipboard.writeText(href);message.textContent='Link copied.'}
   catch{input.hidden=false;input.value=href;input.select();message.textContent='Copy the selected link.'}
 };
 let page=1;
 const element=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el};
 async function load(){
   more.disabled=true;
   try{
     const response=await fetch(base+'&page='+page,{cache:'no-store'});
     if(!response.ok)throw Error();
     const data=await response.json();
     if(page===1)feed.replaceChildren();
     for(const row of data.rows){
       const box=document.createElement('article');
       box.append(element('b',row.nickname),element('time',new Date(row.created_at.replace(' ','T')+'Z').toLocaleDateString('en-MY',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',year:'numeric'})),element('p',row.comment));
       if(row.reply){const reply=document.createElement('div');reply.append(element('strong','Balla DK'),element('p',row.reply));box.append(reply)}
       feed.append(box);
     }
     more.hidden=!data.more;more.textContent='More comments';page++;
     if(!feed.children.length)feed.append(element('p','Be the first to share a thought.'));
   }catch{more.textContent='Retry loading comments';more.hidden=false}
   finally{more.disabled=false}
 }
 more.onclick=load;load();
 form.onsubmit=async event=>{
   event.preventDefault();
   const fields=new FormData(form),button=form.querySelector('button'),status=form.querySelector('[role=status]');
   button.disabled=true;status.textContent='Submitting…';
   try{
     const res=await fetch(base,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
       nickname:fields.get('nickname'),comment:fields.get('comment'),consent:fields.has('consent'),website:fields.get('website')
     })});
     const data=await res.json();if(!res.ok){status.textContent=data.error;return}
     status.textContent='Thank you. Your comment is waiting for review.';form.reset();
   }catch{status.textContent='We couldn’t confirm your submission. Please try again later.'}
   finally{button.disabled=false}
 };
})();
