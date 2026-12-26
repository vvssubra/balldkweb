(() => {
 'use strict';
 const $=s=>document.querySelector(s);
 const html=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const controls={
  videos:'M3 6h18v14H3z M3 10h18M5 3l3 3m3-3 3 3m3-3 3 3M10 13v4l4-2z',
  events:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
  pages:'M3 4h18v16H3zM3 9h18M9 9v11M13 13h4m-4 3h3',
  blog:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4',
  add:'M5 12h14M12 5v14',
  edit:'M4 20l1-5L16 4a2 2 0 0 1 3 3L8 18zM14 6l4 4',
  preview:'M2 12Q12 -2 22 12Q12 26 2 12z M9 12a3 3 0 1 1 6 0a3 3 0 1 1-6 0',
  media:'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M14 9h2',
  rotate:'M4 5v6h6M4 11a8 8 0 1 1 1 6',
  check:'M4 12l5 5 11-11'
 };
 const icon=key=>`<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${controls[key]||window.Workbench.icons[key]||controls.check}"/></svg>`;
 const names={videos:'Video gallery',events:'Events',pages:'Pages & photos',blog:'Blog articles'};
 const descriptions={videos:'Choose which clips appear on the homepage. The first video gets the first spot on mobile.',events:'Promote a session on Home, For clients, Join my team, Calculators and Blog.',pages:'Update your website’s photos, headings and story. Preview the page before publishing.',blog:'Refresh the words and cover images of your existing articles.'};
 const status=$('#status'),panel=$('#panel');
 let state,doc,dirty=false,busy=false,tab='overview',editing=-1,group='',clips=false;
 let extDirty=false,cleanup=null,currentParam='',epoch=0;
 let session,closed=false,lastAction=Date.now();
 const signout=typeof BroadcastChannel==='function'?new BroadcastChannel('balladk-studio-logout'):null;
 const roleTitle=()=>({owner:'Owner',inbox:'Leads only',publisher:'Publisher',editor:'Marketing editor'})[session.role]+(session.canLeads&&['editor','publisher'].includes(session.role)?' + leads':'');
 const grants=()=>({canLeads:session.canLeads,inboxOnly:session.role==='inbox',email:session.email,roleTitle:roleTitle()});
 function lock(explicit=false){
   if(closed)return;
   closed=true;
   if(explicit)signout?.postMessage('logout');
   dirty=extDirty=false;
   document.title='Signed out · Balla DK';
   document.body.replaceChildren(document.createTextNode('Workspace locked. Signing out…'));
   location.replace(explicit?'/cdn-cgi/access/logout':'/login/');
 }
 if(signout)signout.onmessage=e=>{if(e.data==='logout')lock()};
 const idle=()=>Date.now()-lastAction>=15*60*1000;
 function active(){
   if(idle())return lock(true);
   lastAction=Date.now();
 }
 for(const name of ['pointerdown','keydown','input','wheel','touchstart'])document.addEventListener(name,active,{passive:true,capture:true});
 document.addEventListener('click',event=>{
   if(!event.target.closest('[data-logout]'))return;
   event.preventDefault();
   if(dirty||extDirty)return confirmAction('Sign out?','Unsaved changes will be lost.','Sign out',()=>lock(true));
   lock(true);
 });
 async function checkSession(){
   if(closed||!session)return false;
   if(idle()){lock(true);return false}
   try{
     const next=await request('session',{signal:AbortSignal.timeout(12000)});
     if(next.email===session.email&&next.role===session.role&&next.canLeads===session.canLeads)return true;
   }catch{}
   lock();return false;
 }
 window.addEventListener('pagehide',()=>{document.body.hidden=true});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkSession()});
 setInterval(checkSession,60000);
 setInterval(()=>{if(idle())lock(true)},5000);
 const owner=()=>state.role==='owner';
 const publishes=()=>owner()||state.role==='publisher';
 let saved;
 const take=data=>{
  saved=structuredClone(data);
  state=data;
  doc={values:data.draft.values||{},events:data.draft.events||[],videos:data.draft.videos||structuredClone(data.clips)};
  clips=!!data.draft.videos;
  dirty=false;
 };
 let toast;
 const report=(message='',error=false)=>{
   clearTimeout(toast);
   if(message&&!error) toast=setTimeout(()=>{status.textContent=''},5000);
   status.textContent=message;
   status.classList.toggle('error',error);
   if(error) status.focus({preventScroll:true});
 };
 function mark(){
   dirty=true;
   if(tab==='videos')clips=true;
   const discard=$('#tabs [data-action=discard]');
   if(discard)discard.disabled=false;
   report();
   footer();
 }
 const fmt=s=>new Date(s.replace(' ','T')+'Z').toLocaleString('en-MY',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hour12:true})+' MYT';
 async function request(url,options={}){
   const res=await fetch('/api/studio/'+url,{...options,cache:'no-store',redirect:'error'});
   if(session&&[401,403].includes(res.status)&&url!=='session')void checkSession();
   const data=await res.json();
   if(!res.ok)throw Error(data.error||'Unable to save. Please try again.');
   return data;
 }
 async function run(job){
   if(busy)return;
   busy=true;$('#workspace').inert=true;$('#actions').inert=true;
   try{await job()}catch(e){report(e.message,true)}
   finally{busy=false;$('#workspace').inert=false;$('#actions').inert=false;}
 }
 function button(name,label,cls='',extra=''){
   return `<button type="button" data-action="${name}" class="${cls}" ${extra}>${label}</button>`;
 }
 const date=s=>Date.parse(s+':00+08:00');
 function eventStatus(e){
   if(!e.active)return 'Off';
   if(date(e.start)<=Date.now())return 'Ended';
   return date(e.show)>Date.now()?'Scheduled':'Active';
 }
 const getFields=()=>state.fields.filter(f=>f.group===group);
 function footer(){
  const dest=['pages','blog'].includes(tab)?getFields()[0]?.path||'/':'/';
  const hash=tab==='videos'?'#watch':tab==='events'?'#upcoming':group==='About'?'#balla':group==='Speaking'?'#speaking':'';
  const pending=dirty||state.changed;
  const extra=publishes()?button('publish','Publish changes','primary',dirty||!pending?'disabled title="Save your draft first"':''):'';
  $('#actions').innerHTML=`<div class="frame">
   <div class="audit"><span class="dot ${pending?'draft':''}"></span><b>${dirty?'Unsaved edits':pending?'Draft saved':'Up to date'}</b>
    <small>${dirty?'Save before previewing.':pending?(publishes()?'Ready to publish.':'Ready for owner review.'):state.released?'Published '+fmt(state.released):'No unpublished changes.'}</small></div>
   <div class="commands">${dirty?button('none',icon('preview')+'Preview','','disabled'):'<a class="button" href="'+html(dest+'?studio=draft'+hash)+'" target="_blank" rel="noopener">'+icon('preview')+'Preview</a>'}
   ${button('save','Save draft',dirty?'save':'',dirty?'':'disabled')}${extra}</div></div>`;
  $('#actions').hidden=false;
 }
 function heading(){
   const onSite=tab==='videos'||tab==='pages';
   const ctx={...grants(),panel,request,html,icon,report,owner:owner(),publishes:publishes(),tab,go,param:currentParam,confirmAction,assets:state.assets,upload,
     changed:state.changed,setDirty:value=>{extDirty=!!value}};
   ctx.pickImage=()=>window.Workbench.pickImage(ctx);
   window.Workbench.shell(ctx);
   $('#workspace').hidden=false;
   $('#actions').hidden=!onSite;
   if(onSite&&publishes())$('#tabs').insertAdjacentHTML('beforeend','<div class="versions"><h3>Pages & videos</h3>'+button('discard','Discard draft','quiet',dirty||state.changed?'':'disabled')+button('restore',icon('rotate')+'Restore previous','quiet',state.previous?'':'disabled')+'</div>');
   return ctx;
 }
 function go(next,param='',historyMode='push'){
   if(!window.Workbench.valid(next,{...grants(),owner:owner()})){next=session.role==='inbox'?'leads':'overview';param='';}
   const old='#'+tab+(currentParam?'/'+encodeURIComponent(currentParam):'');
   if(dirty||extDirty){
     if(historyMode==='pop')history.replaceState(null,'',old);
     return confirmAction('Leave without saving?','Your last saved version will be kept. Unsaved changes here will be lost.','Leave without saving',()=>{
       if(dirty)take(structuredClone(saved));
       extDirty=false;go(next,param);
     });
   }
   cleanup?.();cleanup=null;
   tab=next;currentParam=param;editing=-1;group='';report();
   const url='#'+tab+(param?'/'+encodeURIComponent(param):'');
   if(historyMode==='push'&&location.hash!==url)history.pushState(null,'',url);
   if(historyMode==='pop'&&location.hash!==url)history.replaceState(null,'',url);
   render();window.scrollTo(0,0);
 }
 function fromHash(){
   const [next='overview',arg='']=location.hash.slice(1).split('/');
   let param='';try{param=decodeURIComponent(arg)}catch{}
   go(next,param,'pop');
 }
 function photo(item,key,src,hint,canReset=false){
   return `<div class="photo">
    ${src?'<img alt="" src="'+html(src)+'">':'<div class="blank">'+icon('media')+'</div>'}
    <div><label class="button upload">${icon('media')}${src?'Change photo':'Choose photo'}<input type="file" data-upload="${html(key)}" aria-label="Upload ${html(item)}" accept="image/jpeg,image/webp,image/png"></label>
    ${button('library','Browse library','','data-field="'+html(key)+'"')}${canReset?button('reset-photo','Reset','quiet','data-field="'+html(key)+'"'):''}
    <small>${hint} JPG, PNG or WebP.</small></div></div>`;
 }
 function input(key,label,value,limit=120,type='text',tip=''){
   const attrs=`data-key="${html(key)}" maxlength="${limit}"`;
   return `<label class="input"><span>${html(label)}</span>${type==='area'?
     '<textarea '+attrs+' rows="'+Math.max(3,Math.min(9,Math.ceil(value.length/66)+1))+'">'+html(value)+'</textarea>':
     '<input '+attrs+' type="'+type+'" value="'+html(value)+'">'}${tip?'<small>'+html(tip)+'</small>':''}</label>`;
 }
 function editCard(item,video){
   const photoField=photo('cover','image',item.image,video?'Portrait cover, 9:16.':'Optional event image.',!video&&!!item.image);
   return `<div class="sheet"><div class="line"><h3>${video?'Video':'Event'} details</h3>${button('done','Done','save')}</div>
    ${video?`${input('url','Video link',item.url,400,'url','YouTube or full TikTok video URL. A new video needs a matching cover.')}
      ${input('title','Video title',item.title,96)}
      <div class="duo">${input('topic','Topic',item.topic,24)}${input('duration','Duration · optional',item.duration,6,'text','Minutes and seconds, e.g. 1:30')}</div>
      ${photoField}`:
     `<label class="switch"><input type="checkbox" data-key="active" ${item.active?'checked':''}>Promote on website</label>
      ${input('title','Event name',item.title,100)}
      ${input('location','Venue or online platform',item.location,100)}
      <div class="duo">${input('start','Event starts · MYT',item.start,16,'datetime-local','Promotion ends at this time.')}
        ${input('show','Show from · optional',item.show,16,'datetime-local','Leave blank to start on publication.')}</div>
      ${input('summary','What will participants learn?',item.summary,260,'area')}
      ${input('link','Registration link · optional',item.link,520,'url','Use https:// or leave blank for a WhatsApp RSVP to Balla.')}
      ${photoField}`}
    <div class="line">${button('remove',video?'Remove video':'Remove event','danger')}${button('done','Back to list')}</div></div>`;
 }
 function collection(){
   const video=tab==='videos';
   const list=doc[tab];
   if(editing!==-1)return editCard(list[editing],video);
   if(!list.length)return `<div class="empty">${icon('events')}<h3>Your next session</h3>
     <p>Choose a date, tell visitors what they’ll learn and give them a way to register. Turn on promotion when you’re ready.</p>${button('add','Create an event','save')}</div>`;
   return `<div class="${video?'clips':'sessions'}">`+list.map((c,i)=>{
     const edit=button('edit',icon('edit')+'Edit','','data-index="'+i+'" aria-label="Edit '+html(c.title||'item '+(i+1))+'"');
     const a=html(c.title||(video?'Untitled video':'Untitled event'));
     if(!video){
       const at=Number.isFinite(date(c.start))?new Date(date(c.start)).toLocaleString('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true})+' MYT':'Set the date';
       return `<article><div><span class="badge">${eventStatus(c)}</span><h3>${a}</h3><p>${html(at)} · ${html(c.location)}</p><p>${html(c.summary)}</p></div><div class="tools">${edit}${button('toggle',c.active?'Turn off':'Activate','','data-index="'+i+'"')}</div></article>`;
     }
     const order=list.map((_,pos)=>'<option value="'+pos+'"'+(i===pos?' selected':'')+'>Spot '+(pos+1)+'</option>').join('');
     const network=c.url.includes('tiktok.com/')?'TikTok':'YouTube';
     return `<article><button class="poster" data-action="edit" data-index="${i}" aria-label="Open ${a}">
        ${c.image?'<img src="'+html(c.image)+'" alt="">':icon('media')}
        <span>${network}</span><b>${html(c.duration)}</b></button>
      <div class="caption"><small>${html(c.topic||'Add topic')}</small><h3>${a}</h3></div>
      <div class="tools"><select data-position="${i}" aria-label="Position of ${a}">${order}</select>${edit}</div></article>`;
   }).join('')+'</div>';
 }
 function pages(){
   const groups=[...new Set(state.fields.filter(f=>tab==='blog'?f.path.startsWith('/blog/')&&f.path!=='/blog/':!f.path.startsWith('/blog/')||f.path==='/blog/').map(f=>f.group))];
   if(!groups.includes(group))group=groups[0];
   const fields=getFields();
   const control=`<label class="select-page">${tab==='blog'?'Article':'Page or section'}<select id="group">${groups.map(s=>'<option'+(group===s?' selected':'')+'>'+html(s)+'</option>').join('')}</select></label>`;
   const edits=fields.map(f=>{
     const val=doc.values[f.field]??f.base;
     if(f.limit)return input(f.field,f.label,val,f.limit,f.limit>=225?'area':'text');
     const tip=f.field==='/financial/portrait'?'Transparent PNG works best.':f.field.endsWith('cover')?'Choose a landscape cover.':'Choose a vertical shot.';
     return `<div class="input"><span>${html(f.label)}</span>${photo(f.label,f.field,val.src,tip,true)}${input(f.field+'#alt','Photo description',val.alt,180)}</div>`;
   });
   return control+'<div class="sheet">'+edits.join('')+button('reset','Reset section to original','quiet')+'</div>';
 }
 function render(){
   const ctx=heading(),runId=++epoch;
   if(!['videos','pages'].includes(tab)){
     panel.innerHTML='<div class="loading">Opening '+html(window.Workbench.names[tab])+'…</div>';
     const module=({team:window.Team,analytics:window.Insights,leads:window.Insights,blog:window.Publisher,events:window.EventDesk})[tab]||window.Workbench;
     const area=document.createElement('div');area.className='module';panel.replaceChildren(area);
     ctx.panel=area;
     ctx.setDirty=value=>{if(runId===epoch)extDirty=!!value;};
     Promise.resolve().then(()=>module.mount(ctx)).then(fn=>{if(runId===epoch)cleanup=typeof fn==='function'?fn:null;else if(typeof fn==='function')fn()}).catch(err=>{if(runId===epoch)report(err.message,true)});
     return;
   }
   const list=tab==='videos'||tab==='events';
   panel.innerHTML=`<div class="lead"><div><h2>${names[tab]}</h2><p>${descriptions[tab]}</p></div>
    ${list&&editing===-1?button('add',icon('add')+(tab==='videos'?'Add video':'Add event'),'save',doc[tab].length>=(tab==='videos'?12:8)?'disabled':''):''}</div>`+
    (list?collection():pages())+
    (tab==='videos'&&editing<0?'<p class="note">You choose every clip. New uploads stay on your channels until you add them here. YouTube opens in the player. TikTok opens directly.</p>':'');
   footer();
 }
 const formItem=()=>doc[tab][editing];
 function change(e){
   const input=e.target,key=input.dataset.key;
   if(!key)return;
   const value=input.type==='checkbox'?input.checked:input.value.replace(/[\r\n]+/g,' ');
   if(editing!==-1)formItem()[key]=value;
   else if(key.endsWith('#alt')){
     const id=key.slice(0,-4);
     doc.values[id]={...(doc.values[id]||state.fields.find(f=>f.field===id).base),alt:value};
   }else doc.values[key]=value;
   mark();
 }
 panel.addEventListener('input',change);
 function setPhoto(key,src){
   if(editing!==-1)formItem().image=src;
   else if(!src)delete doc.values[key];
   else doc.values[key]={...(doc.values[key]||state.fields.find(f=>f.field===key).base),src};
   mark();render();
 }
 async function upload(file,key){
   if(!file)return;
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>16000000)throw Error('Use a JPG, PNG or WebP up to 16 MB.');
   report('Optimising photo…');
   const img=await createImageBitmap(file);
   const canvas=document.createElement('canvas');
   const scale=Math.min(1,1600/Math.max(img.width,img.height));
   canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
   let blob;
   for(const quality of [.88,.78,.62,.48]){
     blob=await new Promise(done=>canvas.toBlob(done,'image/webp',quality));
     if(blob?.size<=1000000)break;
   }
   if(blob?.type!=='image/webp'||blob.size>1000000)throw Error('Please use a smaller photo and a browser that can save WebP images.');
   const {src}=await request('image',{method:'POST',headers:{'Content-Type':'image/webp'},body:blob});
   if(!key)return src;
   setPhoto(key,src);report('Photo uploaded. Check its description and save your draft.');
 }
 panel.addEventListener('change',e=>{
   const el=e.target;
   if(el.id==='group'){group=el.value;render();}
   if(el.dataset.position!==undefined){
     const item=doc.videos.splice(Number(el.dataset.position),1)[0];
     doc.videos.splice(Number(el.value),0,item);mark();render();
   }
   if(el.dataset.upload){const file=el.files[0];el.value='';run(()=>upload(file,el.dataset.upload));}
 });

 function confirmAction(title,context,label,callback){
   const dialog=$('#confirm');
   $('#ask').textContent=title;$('#context').textContent=context;
   $('#accept').textContent=label;$('#accept').onclick=()=>{dialog.close();callback()};
   $('#cancel').onclick=()=>dialog.close();
   dialog.showModal();
 }
 async function apply(action){
   const content=action==='save'?{values:doc.values,events:doc.events,...(clips?{videos:doc.videos}:{})}:undefined;
   const body=JSON.stringify({action,revision:state.revision,content});
   const data=await request('content',{method:'POST',headers:{'Content-Type':'application/json'},body});
   take(data);editing=-1;render();
   report(({save:'Draft saved. Preview it before publishing.',discard:'Draft discarded.',publish:'Changes published to the website. Access settings are unchanged.',restore:'Previous version loaded as a draft. Preview it before publishing.'})[action]);
 }
 document.addEventListener('click',e=>{
   const b=e.target.closest('button[data-action]');
   if(!b||busy||!['videos','pages'].includes(tab))return;
   const {action,field}=b.dataset,i=Number(b.dataset.index);
   const list=doc[tab];
   const refresh=()=>{mark();render()};
   if(action==='save')return run(()=>apply(action));
   if(['discard','publish','restore'].includes(action)){
     const prompts={
       discard:['Discard this draft?','The current website will stay as it is. Everyone will lose the unpublished changes.','Discard'],
       publish:['Publish the saved draft?','All saved page and video changes will go to the current site audience. This does not change who can open your site.','Publish'],
       restore:['Load the previous edition?','This replaces the whole draft, including unsaved edits. The current website will stay as it is until you publish.','Load draft']
     };
     return confirmAction(...prompts[action],()=>run(()=>apply(action)));
   }
   if(action==='discard'&&!state.changed){return confirmAction('Discard local edits?','Your work since the last save will be lost.','Discard',()=>{editing=-1;take(structuredClone(saved));render();report('Unsaved changes discarded.')});}
   if(action==='library')return window.Workbench.pickImage({request,html,icon,upload,report,assets:state.assets}).then(src=>{if(src)setPhoto(field,src)});
   if(action==='reset-photo')return setPhoto(field,'');
   if(action==='reset')return confirmAction('Reset this section?','This restores this section’s original wording and images in your draft.','Reset',()=>{getFields().forEach(f=>delete doc.values[f.field]);refresh()});
   if(action==='remove'&&tab==='videos'&&list.length===1)return report('Keep at least one video in your gallery.',true);
   if(action==='remove')return confirmAction('Remove this item?', 'It will stay on the website until the next publication.','Remove',()=>{list.splice(editing,1);editing=-1;refresh()});
   if(action==='toggle'){list[i].active=!list[i].active;refresh();return;}
   if(action==='tab'){tab=b.dataset.tab;editing=-1;group='';report()}
   if(action==='done')editing=-1;
   if(action==='edit')editing=i;
   if(action==='add'){
     editing=list.length;
     list.push(tab==='videos'?{title:'',url:'',duration:'',topic:'',image:''}:{title:'',summary:'',image:'',location:'',link:'',start:'',show:'',active:false});
     mark();
   }
   render();
   panel.scrollIntoView({block:'start',behavior:'instant'});
   if(editing>=0) panel.querySelector('input')?.focus({preventScroll:true});
 });
 window.addEventListener('beforeunload',event=>{if(dirty||extDirty){event.preventDefault();event.returnValue='';}});
 status.tabIndex=-1;
 window.addEventListener('hashchange',()=>{if(state)fromHash()});
 run(async()=>{
   try{session=await request('session')}
   catch{$('#identity').textContent='Unable to verify this account. Sign out and try again with your authorised work email.';return}
   $('#identity').innerHTML='Signed in as <strong>'+html(session.email)+'</strong><small>'+html(roleTitle())+'</small>';
   const enter=$('#enter');
   enter.disabled=false;
   enter.onclick=()=>run(async()=>{
     enter.disabled=true;
     try{
       if(!await checkSession())return;
       const data=session.role==='inbox'?{role:'inbox',fields:[],assets:[],draft:{},clips:[]}:await request('content');
       if(data.role!==session.role)return lock();
       take(data);$('#signin').hidden=true;fromHash();
     }finally{enter.disabled=false}
   });
 });
})();
