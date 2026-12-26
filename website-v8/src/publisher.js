(()=>{
'use strict';
const myDate=n=>new Date(n).toLocaleString('en-GB',{timeZone:'Asia/Kuala_Lumpur',month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})+' MYT';
const sitePath=s=>'/blog/'+s+'/';
const slugify=t=>t.toLowerCase().normalize('NFKD').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,90).replace(/^-|-$/g,'');
const topicOptions=['Money','Career','Leadership','R.I.S.E.™','Protection','Investing','Family','Retirement'];
const destinations={financial:'Financial Scorecard',career:'Career Scorecard','cash-flow':'Cash flow check','income-growth':'Income target','insurance-gap':'Life cover check',investment:'Investment calculator',education:'Education calculator',retirement:'Retirement calculator',estate:'Estate cash check'};
const toolPaths={
 insertUnorderedList:'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
 insertOrderedList:'M10 6h11M10 12h11M10 18h11M3 5l1-1v4M3 11q2-1 2 0l-2 3h2M3 17h2l-1 1q2 2-1 2',
 createLink:'M10 14l4-4m-2-2 2-2a4.2 4.2 0 0 1 6 6l-3 3a4 4 0 0 1-5 0m0 1-2 2a4.2 4.2 0 0 1-6-6l3-3a4 4 0 0 1 5 0',
 unlink:'M10 14l4-4M4 11l-1 1a5 5 0 0 0 7 7l1-1M20 13l1-1a5 5 0 0 0-7-7l-1 1M4 4l16 16',
 image:'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6M15 8h1',
 removeFormat:'M4 5h12m-6 0-4 14h6m2-6 7 7m0-7-7 7',
 undo:'M3 10l5-5m-5 5 5 5M3 10h11a6 6 0 0 1 5 9',
 redo:'M21 10l-5-5m5 5-5 5m5-5H10a6 6 0 0 0-5 9'
};
const tools={bold:'Bold',italic:'Italic',h2:'Heading',h3:'Subheading',p:'Paragraph',blockquote:'Quote',insertUnorderedList:'Bullet list',insertOrderedList:'Numbered list',createLink:'Add link',unlink:'Remove link',image:'Insert photo',removeFormat:'Clear formatting',undo:'Undo',redo:'Redo'};
function toolbar(){
 return Object.entries(tools).map(([key,title])=>{
   const label=toolPaths[key]?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+toolPaths[key]+'"/></svg>':({bold:'<b>B</b>',italic:'<i>I</i>',h2:'H2',h3:'H3',p:'¶',blockquote:'“'})[key];
   return '<button type="button" aria-label="'+title+'" title="'+title+'" data-format="'+key+'">'+label+'</button>';
 }).join('');
}
function articleMarkup(blocks,esc){
 let result='',list='';
 for(const b of blocks){
   if(list&&list!==b.type){result+='</'+list+'>';list=''}
   if(b.type==='image'){
     result+='<figure contenteditable="false"><img src="'+esc(b.src)+'" alt="'+esc(b.alt)+'"><figcaption>'+esc(b.caption)+'</figcaption><button type="button" data-photo-edit>Edit photo</button><button type="button" data-photo-remove>Remove</button></figure>';
     continue;
   }
   if(!list&&['ul','ol'].includes(b.type)){list=b.type;result+='<'+list+'>'}
   const tag=list?'li':b.type;
   const runs=b.runs.map(r=>{
     let s=esc(r.text).replaceAll('\n','<br>');
     if(r.bold)s='<strong>'+s+'</strong>';
     if(r.italic)s='<em>'+s+'</em>';
     return r.link?'<a href="'+esc(r.link)+'">'+s+'</a>':s;
   });
   result+='<'+tag+'>'+runs.join('')+'</'+tag+'>';
 }
 return result+(list?'</'+list+'>':'');
}
// Derive a constrained data structure from editable DOM. Never persist markup.
function collect(root){
 const blocks=[];
 let current=null;
 function visit(node,marks={},kind='p'){
   if(node.nodeType===3||node.nodeName==='BR'){
     const text=node.nodeType===3?node.textContent:'\n';
     if(!text)return;
     if(!current){current={type:kind,runs:[]};blocks.push(current)}
     current.runs.push({...marks,text});return;
   }
   if(node.nodeType!==1)return;
   const name=node.nodeName;
   if(name==='FIGURE'){
     current=null;
     const img=node.querySelector('img');
     if(img)blocks.push({type:'image',src:img.getAttribute('src'),alt:img.alt,caption:node.querySelector('figcaption')?.textContent||''});
     return;
   }
   if(['SCRIPT','STYLE','BUTTON','IFRAME'].includes(name))return;
   const block=/^(P|DIV|H[1-6]|BLOCKQUOTE|UL|OL|LI)$/.test(name);
   if(block)current=null;
   if(['H2','H3','BLOCKQUOTE','UL','OL'].includes(name))kind=name.toLowerCase();
   const next={...marks};
   if(name==='B'||name==='STRONG'||node.style.fontWeight==='bold'||Number(node.style.fontWeight)>=600)next.bold=true;
   if(name==='I'||name==='EM'||node.style.fontStyle==='italic')next.italic=true;
   if(name==='A')next.link=node.getAttribute('href');
   for(const child of node.childNodes)visit(child,next,kind);
   if(block)current=null;
 }
 visit(root);
 return blocks.filter(b=>b.type==='image'||b.runs.some(r=>r.text.trim()));
}
const status=p=>p.scheduled?'Scheduled':p.changed?'Draft':p.live?'Published':'Offline';
function mount(ctx){
 const {panel,request,html:esc,publishes,pickImage,report,icon}=ctx;
 const root=document.createElement('div');root.className='pub';panel.replaceChildren(root);
 const find=s=>root.querySelector(s);
 let dead=false,dirty=false,busy=false,session;
 const setDirty=value=>{dirty=value;ctx.setDirty(value)};
 const btn=(cmd,label,cls='')=>'<button type="button" class="'+cls+'" data-pub="'+cmd+'">'+label+'</button>';
 const open=slug=>ctx.go('blog',slug||'');
 const loading=()=>root.innerHTML='<p role="status">Opening articles…</p>';
 const handle=e=>{if(!dead)report(e.message||'Please try again.',true)};
 async function library(){
   loading();
   const {posts}=await request('posts');
   if(dead)return;
   let selected=ctx.param==='filter:drafts'?'Draft':'All';
   root.innerHTML='<div class="pub-head"><div><h2>Articles</h2><p>Write, review and schedule posts for the Balla DK blog.</p></div>'+btn('new',icon('add')+'New article','save')+'</div>'+
    '<div class="pub-search"><div role="group" aria-label="Publication status">'+['All','Draft','Scheduled','Published','Offline'].map(key=>'<button type="button" data-filter-post="'+key+'" aria-pressed="'+(key===selected)+'">'+key+' <span>'+posts.filter(p=>key==='All'||(key==='Published'?p.live:key==='Draft'?p.changed:status(p)===key)).length+'</span></button>').join('')+
    '</div><input type="search" aria-label="Find articles" placeholder="Search title or topic"></div><div class="pub-list"></div>';
   const draw=()=>{
     const query=find('input').value.toLowerCase().trim();
     const items=posts.filter(p=>(selected==='All'||(selected==='Published'?p.live:selected==='Draft'?p.changed:status(p)===selected))&&
       [p.title,p.category,p.description,p.slug].join(' ').toLowerCase().includes(query));
     find('.pub-list').innerHTML=items.map(p=>'<article><button class="pub-entry" type="button" data-open-post="'+p.slug+'">'+(p.cover?'<img alt="" loading="lazy" src="'+esc(p.cover)+'">':'<span class="pub-ghost">'+icon('media')+'</span>')+
       '<span><small>'+esc(p.category||'Choose topic')+' · '+p.minutes+' min read</small><strong>'+esc(p.title)+'</strong><small>'+(p.scheduled?'Goes live '+myDate(p.scheduled):p.updated?'Edited '+myDate(p.updated.replace(' ','T')+'Z'):'Balla DK')+'</small></span></button>'+
       '<div class="pub-ops"><span class="pub-status" data-state="'+status(p)+'">'+status(p)+(p.live&&status(p)!=='Published'?' · Live copy':'')+'</span>'+
       '<div>'+(p.live?'<a target="_blank" href="'+sitePath(p.slug)+'" rel="noopener" aria-label="View '+esc(p.title)+'">'+icon('preview')+'View</a>':'')+
       '<button type="button" data-open-post="'+p.slug+'" aria-label="Edit '+esc(p.title)+'">'+icon('edit')+'Edit</button></div></div></article>').join('')||
       '<div class="pub-nothing"><h3>No articles found</h3><p>Clear the search or choose a different status.</p></div>';
   };
   find('input').oninput=draw;
   root.onclick=e=>{
     const b=e.target.closest('button');if(!b)return;
     if(b.dataset.pub==='new')return open('new');
     if(b.dataset.openPost)return open(b.dataset.openPost);
     if(b.dataset.filterPost){selected=b.dataset.filterPost;for(const t of root.querySelectorAll('[data-filter-post]'))t.setAttribute('aria-pressed',String(t===b));draw()}
   };
   draw();
 }
 async function editor(slug){
   loading();
   const blank=slug==='new';
   session=blank?{revision:0,post:{title:'',slug:'',description:'',seo:'',category:'Money',action:'financial',cover:'',alt:'',blocks:[]}}:await request('posts?slug='+encodeURIComponent(slug));
   if(dead)return;
   const p=session.post;
   let custom=!blank,savedSlug=p.slug,cover=p.cover;
   const input=(key,label,limit,extra='',area=false)=>'<label class="pub-field"><span>'+label+'</span>'+(area?'<textarea rows="4" maxlength="'+limit+'" data-post="'+key+'">'+esc(p[key])+'</textarea>':'<input maxlength="'+limit+'" value="'+esc(p[key])+'" data-post="'+key+'" '+extra+'>')+'</label>';
   const headline=blank?'New article':'Edit article';
   root.innerHTML='<div class="pub-head">'+btn('list','All articles','quiet')+'<div class="pub-cmd"></div></div>'+
    '<div class="pub-grid"><section class="pub-paper"><div class="pub-title"><p class="pub-kicker">'+headline+' · Balla DK</p>'+
    '<textarea rows="2" maxlength="150" aria-label="Headline" data-post="title" placeholder="Give your story a headline">'+esc(p.title)+'</textarea>'+
    '<div class="pub-count"></div></div>'+
    '<div class="pub-bar" role="group" aria-label="Text formatting">'+toolbar()+'</div>'+
    '<div class="pub-body" role="textbox" aria-label="Article body" aria-multiline="true" contenteditable="true" spellcheck="true" data-hint="Start writing here…">'+articleMarkup(p.blocks,esc)+'</div></section>'+
    '<aside><section class="pub-block"><h3>Article settings</h3><div class="pub-img"></div>'+input('alt','Cover description',200,'placeholder="Describe the photo"')+
    input('category','Topic',38,'list="pub-topics"')+'<datalist id="pub-topics">'+topicOptions.map(t=>'<option value="'+t+'"></option>').join('')+'</datalist>'+
    '<label class="pub-field"><span>Reader’s next step</span><select data-post="action">'+Object.entries(destinations).map(([key,name])=>'<option value="'+key+'"'+(p.action===key?' selected':'')+'>'+name+'</option>').join('')+'</select></label></section>'+
    '<section class="pub-block"><h3>Search & sharing</h3>'+input('slug','URL slug',108,blank?'':'readonly')+
    '<small>The URL is fixed after the first save.</small>'+input('description','Summary & meta description',320,'',true)+
    '<small id="pub-length"></small>'+input('seo','Search title · optional',100,'placeholder="Use headline"')+
    '<div class="pub-snippet"><small></small><strong></strong><p></p></div></section>'+
    '<section class="pub-block pub-publish"></section></aside></div><dialog class="pub-dialog"></dialog>';
   const field=k=>find('[data-post="'+k+'"]');
   const body=find('.pub-body');
   const dialog=find('.pub-dialog');
   const photo=()=>find('.pub-img').innerHTML='<button type="button" data-pub="cover">'+(cover?'<img alt="" src="'+esc(cover)+'">':'')+'<span>'+icon('media')+(cover?'Change cover':'Choose cover')+'</span></button>';
   const count=()=>{
     const text=collect(body).flatMap(b=>b.runs?.map(r=>r.text)||[]).join(' ').trim();
     const n=text?text.split(/\s+/).length:0;
     find('.pub-count').textContent=n+' words · '+Math.max(1,Math.ceil(n/200))+' min read';
     find('#pub-length').textContent=field('description').value.length+' characters · Aim for 150–160';
     find('.pub-snippet small').textContent=sitePath(field('slug').value||'your-article');
     find('.pub-snippet strong').textContent=(field('seo').value||field('title').value||'Your headline')+' | Balla DK';
     find('.pub-snippet p').textContent=field('description').value||'Your description will appear here.';
   };
   function controls(){
     const saved=session.revision>0||session.live;
     const ready=saved&&!dirty;
     const preview=ready?'<a href="'+sitePath(savedSlug)+'?studio=draft" class="button" target="_blank" rel="noopener">'+icon('preview')+'Preview</a>':'';
     find('.pub-cmd').innerHTML='<small role="status">'+(dirty?'Unsaved edits':session.scheduled?'Scheduled':session.changed?'Draft saved':session.live?'Published':'Draft')+'</small>'+preview+
       btn('save','Save draft','save')+(publishes?btn('publish','Publish','primary'):'');
     find('[data-pub="save"]').disabled=!dirty;
     if(publishes)find('[data-pub="publish"]').disabled=!ready||!session.revision||(!session.changed&&session.live&&!session.scheduled);
   }
   function release(){
     const stamp=session.scheduled?'<p>Scheduled for '+myDate(session.scheduled)+'. Later edits stay in draft until rescheduled.</p>':'';
     find('.pub-publish').innerHTML='<h3>Publication</h3>'+stamp+(publishes?
       '<label class="pub-field"><span>Publish at · Malaysia time</span><input type="datetime-local" id="pub-time"></label>'+
       btn('schedule',session.scheduled?'Replace schedule':'Schedule article')+
       (session.scheduled?btn('cancel','Cancel schedule','quiet'):'')+(session.previous?btn('restore','Restore previous draft','quiet'):'')+
       (session.live?btn('unpublish','Unpublish article','danger'):'')+'<small>Save your changes before publishing or scheduling.</small>':
       '<p>Save your draft for the owner to review and publish.</p>')+
       (session.live?'<a href="'+sitePath(savedSlug)+'" class="button" target="_blank" rel="noopener">View live article</a>':'');
   }
   function changed(){
     if(!dirty){setDirty(true);controls()}
     count();
   }
   function data(){
     return {title:field('title').value,description:field('description').value,category:field('category').value,seo:field('seo').value,cover,alt:field('alt').value,blocks:collect(body),action:field('action').value};
   }
   async function submit(action,time){
     if(busy||dead)return;
     busy=true;root.inert=true;
     const focus=document.activeElement;
     try{
       const key=field('slug').value;
       if(!key||!field('title').value.trim())throw Error('Enter the headline and URL slug before saving.');
       const result=await request('posts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
         action,slug:key,time,revision:session.revision,existing:!blank,post:action==='save'?data():undefined
       })});
       if(dead)return;
       session=result;savedSlug=key;field('slug').readOnly=true;setDirty(false);
       if(action==='restore'){open(key);return}
       controls();release();
       report(({save:'Draft saved. Check the preview before publishing.',publish:'Article published.',schedule:'Publication scheduled.',cancel:'Schedule cancelled.',unpublish:'Article withdrawn. The draft is still available.'})[action]);
     }catch(e){handle(e)}finally{busy=false;root.inert=false;if(focus?.isConnected)focus.focus()}
   }
   function modal(title,fields,label,callback){
     dialog.innerHTML='<h3>'+title+'</h3>'+fields+'<div><button type="button" class="quiet" data-dismiss>Cancel</button><button type="button" class="save" data-confirm>'+label+'</button></div>';
     dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
     dialog.querySelector('[data-confirm]').onclick=()=>{
       const invalid=dialog.querySelector('input:invalid');
       if(invalid){invalid.reportValidity();return}
       dialog.close();callback();
     };
     dialog.showModal();
   }
   function imageMeta(src,figure,range){
     const old=figure?.querySelector('img').alt||'',caption=figure?.querySelector('figcaption').textContent||'';
     modal('Article photo','<img src="'+esc(src)+'" alt=""><label class="pub-field">Photo description<input required id="pub-image-alt" maxlength="200" value="'+esc(old)+'"></label><label class="pub-field">Caption · optional<input id="pub-image-caption" maxlength="260" value="'+esc(caption)+'"></label>','Insert photo',()=>{
       const b={type:'image',src,alt:find('#pub-image-alt').value,caption:find('#pub-image-caption').value};
       const node=document.createElement('template');
       node.innerHTML=articleMarkup([b],esc);
       const fresh=node.content.firstChild;
       if(figure)figure.replaceWith(fresh);
       else{
         let anchor=range?.startContainer;
         while(anchor&&anchor.parentNode!==body)anchor=anchor.parentNode;
         if(anchor?.parentNode===body)anchor.after(fresh);else body.append(fresh);
         const after=document.createElement('p');after.append(document.createElement('br'));
         fresh.after(after);
         body.focus();getSelection().collapse(after,0);
       }
       changed();
     });
   }
   let savedRange;
   const remember=()=>{
     const sel=getSelection();
     if(sel?.rangeCount&&body.contains(sel.anchorNode)&&body.contains(sel.focusNode))savedRange=sel.getRangeAt(0).cloneRange();
   };
   body.onkeyup=body.onmouseup=body.onfocus=remember;
   body.onpaste=e=>{
     e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));
   };
   body.ondrop=e=>e.preventDefault();
   find('.pub-bar').onmousedown=e=>{if(e.target.closest('button')){remember();e.preventDefault()}};
   async function format(key){
     const range=savedRange;
     if(key==='image'){
       const src=await pickImage();if(src&&!dead)imageMeta(src,null,range);return;
     }
     const command=(name,value)=>{
       body.focus();const sel=getSelection();
       if(range&&body.contains(range.startContainer)&&body.contains(range.endContainer)){sel.removeAllRanges();sel.addRange(range)}
       document.execCommand(name,false,value);
       remember();changed();
     };
     if(key==='createLink'){
       if(!range||range.collapsed)return report('Select the words you want to turn into a link first.',true);
       modal('Add link','<label class="pub-field">Website or page<input required id="pub-href" maxlength="600" pattern="https://.+|/[^/].*" placeholder="https://example.com"></label>','Apply link',()=>{
         const link=find('#pub-href').value;
         if(/^(https:\/\/[^/]|\/(?!\/))/.test(link)&&!/[\\\s]/.test(link))command('createLink',link);
         else report('Use a secure HTTPS link or a local page.',true);
       });
       return;
     }
     if(['h2','h3','p','blockquote'].includes(key))command('formatBlock',key);
     else command(key);
   }
   root.oninput=e=>{
     if(e.target.closest('dialog')||e.target.id==='pub-time')return;
     if(e.target===field('slug'))custom=true;
     if(!custom&&!savedSlug&&e.target===field('title'))field('slug').value=slugify(e.target.value);
     remember();changed();
   };
   root.onclick=async e=>{
    try{
     const b=e.target.closest('button');
     if(!b||b.closest('dialog'))return;
     const figure=b.closest('figure');
     if(b.hasAttribute('data-photo-remove')){figure.remove();changed();return}
     if(b.hasAttribute('data-photo-edit'))return imageMeta(figure.querySelector('img').getAttribute('src'),figure);
     if(b.dataset.format)return await format(b.dataset.format);
     const action=b.dataset.pub;
     if(action==='list')return open('');
     if(action==='cover'){
       const src=await pickImage();
       if(src&&!dead){if(src!==cover)field('alt').value='';cover=src;photo();changed()}
       return;
     }
     if(action==='save')return await submit('save');
     if(!action||!publishes)return;
     if(dirty)return report('Save your changes first.',true);
     if(!session.revision&&action==='unpublish'){
       await submit('save');
       if(!session.revision)return;
     }
     if(!session.revision)return report('Save a draft before scheduling.',true);
     const time=Date.parse(find('#pub-time').value+':00+08:00');
     if(action==='schedule'&&!(time>Date.now()))return report('Choose a future date and time in Malaysia.',true);
     const prompt={
      publish:['Publish now?', 'This saved edition replaces any queued version. Only people with website access can see it.', 'Publish now'],
      schedule:['Schedule this edition?', 'This snapshot will appear from '+(Number.isFinite(time)?myDate(time):'the chosen time')+'. A newer draft will stay private.', 'Schedule'],
      cancel:['Cancel publication?', 'The current website stays as it is. Your draft is kept.', 'Cancel schedule'],
      restore:['Load the previous edition?', 'It will replace this draft. The live article stays as it is.', 'Restore'],
      unpublish:['Withdraw this article?', 'This removes the article from public listings and cancels its schedule. The draft is kept.', 'Unpublish']
     }[action];
     if(prompt)modal(prompt[0],'<p>'+prompt[1]+'</p>',prompt[2],()=>submit(action,time));
    }catch(error){handle(error)}
   };
   root.onkeydown=e=>{
     if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(dirty)submit('save')}
   };
   photo();controls();release();count();
   if(blank)field('title').focus({preventScroll:true});
 }
 (ctx.param&&ctx.param!=='filter:drafts'?editor(ctx.param):library()).catch(handle);
 return ()=>{dead=true;root.remove()};
}
window.Publisher={mount};
})();
