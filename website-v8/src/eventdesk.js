(()=> {
'use strict';
const channels={'/':'Home','/career/':'Join my team','/financial/':'For clients','/resources/':'Calculators','/blog/':'Blog'};
const date=t=>Date.parse(t+':00+08:00');
const fmt=t=>new Date(date(t)).toLocaleString('en-MY',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true});
const current=e=>!e.live?'Draft':date(e.live.start)<=Date.now()?'Past':date(e.live.show)>Date.now()?'Scheduled':'Live';
const slugify=value=>value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,80).replace(/^-|-$/g,'');
const blank=()=>({title:'',format:'Workshop',summary:'',agenda:'',start:'',end:'',location:'',show:'',image:'',alt:'',style:'spotlight',placements:['/'],mode:'internal',link:'',capacity:30,waitlist:true});
const path=r=>'/events/'+r.slug+'/';
const styles={spotlight:'Spotlight',banner:'Banner',card:'Card'};
const modes={internal:'Collect RSVPs here',external:'External booking page',whatsapp:'RSVP by WhatsApp'};
const formats=['Workshop','Webinar','Career preview','Seminar','Training','Meet-up'];
const type={confirmed:'Confirmed',checked:'Checked in',waitlist:'Waiting list',cancelled:'Cancelled'};
const badge=t=>'<span class="ev-tag ev-tag-'+t.toLowerCase().replaceAll(' ','-')+'">'+t+'</span>';
window.EventDesk={async mount(ctx){
 const {panel,request,html:h,report,icon,owner,publishes,pickImage,param,setDirty}=ctx;
 const root=document.createElement('div');
 root.className='ev-manage';panel.replaceChildren(root);
 const $=key=>root.querySelector(key);
 let events=[],guests=[],row,model,slug,customSlug=false,dirty=false,tab=param==='filter:drafts'?'Draft':'All',busy=false,query='';
 const btn=(key,text,cls='',attrs='')=>'<button type="button" class="'+cls+'" data-ev="'+key+'" '+attrs+'>'+text+'</button>';
 const link=(href,label,cls='button')=>'<a class="'+cls+'" target="_blank" rel="noopener" href="'+h(href)+'">'+label+'</a>';
 const choose=(name,label,items,value)=>'<label class="ev-field">'+label+'<select name="'+name+'">'+Object.entries(items).map(([key,t])=>'<option value="'+h(key)+'"'+(value===key?' selected':'')+'>'+h(t)+'</option>').join('')+'</select></label>';
 const field=(name,title,max,kind='text',opts='',hint='')=>'<label class="ev-field">'+title+(kind==='area'?'<textarea rows="'+(name==='agenda'?5:3)+'" name="'+name+'" maxlength="'+max+'" '+opts+'>'+h(model[name])+'</textarea>':'<input name="'+name+'" type="'+kind+'" '+(kind==='number'?'':' maxlength="'+max+'"')+' value="'+h(name==='slug'?slug:model[name])+'" '+opts+'>')+(hint?'<small>'+hint+'</small>':'')+'</label>';
 const toggle=(name,label,flag,value='on')=>'<label class="ev-tick"><input type="checkbox" name="'+name+'" value="'+value+'"'+(flag?' checked':'')+'>'+label+'</label>';
 const post=data=>request('events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 function ask(title,question,label){
   return new Promise(resolve=>{
     const dialog=document.createElement('dialog');
     dialog.className='ev-question-box';
     dialog.setAttribute('aria-labelledby','ev-ask');
     dialog.innerHTML='<h3 id="ev-ask">'+h(title)+'</h3><p>'+h(question)+'</p><div><button type="button" autofocus>Cancel</button><button type="button" class="save">'+h(label)+'</button></div>';
     dialog.querySelector('button').onclick=()=>dialog.close('no');
     dialog.querySelector('.save').onclick=()=>dialog.close('yes');
     dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='yes')};
     root.append(dialog);dialog.showModal();
   });
 }
 function mark(val=true){dirty=val;setDirty(val)}
 function view(markup){root.innerHTML=markup}
 function title(text,actions=''){return '<div class="ev-top"><h2>'+h(text)+'</h2><div>'+actions+'</div></div>'}
 function cards(){
   const list=events.filter(e=>(tab==='All'||current(e)===tab)&&(e.draft.title+' '+e.draft.location+' '+e.slug+' '+(e.live?.title||'')).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>(a.live||a.draft).start.localeCompare((b.live||b.draft).start));
   if(!list.length)return events.length?'<div class="ev-box">No events match your filters.</div>':'<section class="ev-zero"><div>'+icon('events')+'<h3>Bring your audience together.</h3><p>Plan a workshop, webinar or career preview. Publish an event page, take bookings and check guests in on the day.</p>'+btn('new','Create an event','primary')+'</div><div class="ev-sample"><b>Workshop</b><strong>Family finances, together.</strong><span>Example event · In person</span></div></section>';
   return list.map(r=>{
     const d=r.live||r.draft,ref='data-id="'+r.id+'"',n=r.confirmed+r.checked;
     return '<article class="ev-box ev-record"><div class="ev-date"><b>'+d.start.slice(8,10)+'</b>'+new Date(date(d.start)).toLocaleString('en-GB',{month:'short',timeZone:'Asia/Kuala_Lumpur'})+'</div><div><div class="ev-row">'+badge(current(r))+(r.live&&JSON.stringify(r.live)!==JSON.stringify(r.draft)?'<small>Unpublished edits</small>':'')+'</div><h3>'+h(d.title)+'</h3><p>'+fmt(d.start)+' MYT · '+h(d.location)+'</p></div><div class="ev-spaces">'+(d.mode==='internal'?'<strong>'+n+' / '+d.capacity+' seats</strong><progress max="'+d.capacity+'" value="'+n+'"></progress><small>'+r.waitlist+' waiting · '+r.checked+' checked in</small>':'<small>'+modes[d.mode]+'</small>')+'</div><div class="ev-row ev-ops">'+btn('edit',icon('edit')+'Edit','',ref)+(owner&&(r.live?.mode==='internal'||r.confirmed+r.waitlist+r.checked+r.cancelled)?btn('guests','Guests','',ref):'')+btn('copy','Duplicate','quiet',ref)+(current(r)==='Live'?btn('share','Copy link','',ref)+link(path(r),'View event'):'')+'</div></article>';
   }).join('');
 }
 function list(){
   mark(false);row=model=null;
   view(title('Events',link('/events/','Public calendar')+btn('new',icon('add')+'New event','save'))+
    '<div class="ev-stats">'+[['Upcoming',events.filter(r=>['Live','Scheduled'].includes(current(r))).length],['Drafts',events.filter(r=>!r.live).length],['Bookings',events.reduce((n,r)=>n+r.confirmed+r.checked,0)],['Waiting list',events.reduce((n,r)=>n+r.waitlist,0)]].map(([label,n])=>'<div><small>'+label+'</small><strong>'+n+'</strong></div>').join('')+'</div>'+
    '<div class="ev-tools"><div class="ev-row">'+['All','Live','Scheduled','Draft','Past'].map(t=>btn('filter',t,tab===t?'save':'quiet','data-filter-ev="'+t+'" aria-pressed="'+(tab===t)+'"')).join('')+'</div><input type="search" name="search" placeholder="Find an event" aria-label="Find an event" value="'+h(query)+'"></div><div class="ev-list">'+cards()+'</div>');
 }
 function edit(r,duplicate=false){
   row=duplicate?null:r;model=r?structuredClone(r.draft):blank();
   if(duplicate){model.title=(model.title+' (copy)').slice(0,105);model.show='';model.start='';model.end=''}
   slug=row?row.slug:slugify(model.title);
   customSlug=!!row;
   mark(duplicate);
   editor();
 }
 function sample(){
   return '<div class="ev-demo ev-demo-'+model.style+'">'+(model.image?'<img alt="" src="'+h(model.image)+'">':'')+'<div><span>'+h(model.format)+'</span><h3>'+h(model.title||'Your event title')+'</h3><p>'+(date(model.start)?fmt(model.start)+' MYT':'Choose a date')+'</p><p>'+h(model.location||'Venue or platform')+'</p></div></div>';
 }
 function toolbar(){
   const clean=row&&!dirty;
   const pub=clean&&publishes&&JSON.stringify(row.live)!==JSON.stringify(model)&&date(model.start)>Date.now();
   return '<span>'+(dirty?'Unsaved changes':row?current(row)+(row.live&&JSON.stringify(row.live)!==JSON.stringify(model)?' · Draft saved':''):'New event')+'</span><div class="ev-row">'+
    (clean?link(path(row)+'?studio=draft',icon('preview')+'Preview'):'')+
    btn('save','Save draft','save',dirty?'':'disabled')+
    (pub?btn('publish',date(model.show)>Date.now()?'Schedule event':'Publish event','primary'):'')+
    (clean&&publishes&&row.live?btn('unpublish','Unpublish','danger'):'')+'</div>';
 }
 function editor(){
   view(title(row?'Edit event':'New event',btn('back','All events')+(row&&owner?btn('guests','Guest list','','data-id="'+row.id+'"'):''))
    +'<div class="ev-edit"><form class="ev-main"><section class="ev-box"><h3>Event details</h3>'+
    field('title','Event name',105,'text','required')+
    field('slug','Event URL',80,'text',row?'readonly':'required pattern="[a-z0-9]+(\\x2d[a-z0-9]+)*"','/events/your-event/ · Fixed once saved.')+
    choose('format','Event type',Object.fromEntries(formats.map(t=>[t,t])),model.format)+
    field('location','Venue or online platform',150,'text','required','This is public. Send private meeting links separately.')+
    '<div class="ev-pair">'+field('start','Starts · MYT',16,'datetime-local','required')+field('end','Ends · MYT',16,'datetime-local','required')+'</div>'+
    field('summary','What will people learn?',420,'area','required')+
    field('agenda','Agenda · optional',2800,'area','','One item on each line.')+'</section>'+
    '<section class="ev-box"><h3>Bookings</h3>'+choose('mode','Registration method',modes,model.mode)+
    '<div data-ev-mode="external">'+field('link','Registration link',550,'url','','Use https://')+'</div>'+
    '<div data-ev-mode="internal">'+field('capacity','Available seats',5,'number','min="1" max="1000" step="1"','Maximum 1,000. One booking per email.')+toggle('waitlist','Offer waiting list when full',model.waitlist)+'<small>Guests see their status immediately. The owner handles guest emails and waiting list offers manually.</small></div>'+
    '<div data-ev-mode="whatsapp"><p>Visitors open an RSVP draft to Balla. Track replies directly in WhatsApp.</p></div></section></form>'+
    '<div class="ev-side"><section class="ev-box"><h3>Promotion</h3><div class="ev-example">'+sample()+'</div>'+
    '<div class="ev-row">'+btn('image',icon('media')+(model.image?'Change photo':'Add photo'))+(model.image?btn('clear','Remove','quiet'):'')+'</div>'+
    (model.image?field('alt','Photo description',170):'')+
    '<b>Website layout</b><div class="ev-layouts">'+Object.entries(styles).map(([key,name])=>'<label><input type="radio" name="style" value="'+key+'" '+(model.style===key?'checked':'')+'><i class="ev-symbol ev-symbol-'+key+'"></i>'+name+'</label>').join('')+'</div>'+
    '<b>Promote on</b><div class="ev-choices">'+Object.entries(channels).map(([p,label])=>toggle('placements',label,model.placements.includes(p),p)).join('')+'</div>'+
    '<small>Every live event appears on the events page. The next three appear on each selected page.</small>'+
    field('show','Show from · optional',16,'datetime-local','','Malaysia time. Leave blank to show once published. Promotion and bookings close at the start.')+
    '</section></div></div><div class="ev-actions">'+toolbar()+'</div>');
   sync();
 }
 function sync(){
   for(const el of root.querySelectorAll('[data-ev-mode]')){
     el.hidden=el.dataset.evMode!==model.mode;
     for(const field of el.querySelectorAll('input'))field.disabled=el.hidden;
   }
 }
 function redrawGuests(){
   const filter=$('[name=guestFilter]').value,term=$('[name=guestSearch]').value.toLowerCase();
   const filtered=guests.filter(g=>(!filter||g.status===filter)&&(g.email+' '+g.name).toLowerCase().includes(term));
   $('.ev-list').innerHTML=filtered.map(g=>{
     const change=(label,to)=>btn('change',label,to==='cancelled'?'danger':'','data-id="'+g.id+'" data-to="'+to+'"');
     return '<article class="ev-box ev-guest"><div><b>'+h(g.name)+'</b><p><a href="mailto:'+encodeURIComponent(g.email)+'">'+h(g.email)+'</a></p><small>'+h(g.source)+' · '+new Date(g.requested_at.replace(' ','T')+'Z').toLocaleString('en-MY',{timeZone:'Asia/Kuala_Lumpur'})+' MYT</small></div>'+badge(type[g.status])+'<div class="ev-row">'+
       (g.status==='confirmed'?change('Check in','checked'):g.status==='checked'?change('Undo check-in','confirmed'):g.status==='waitlist'?change('Offer seat','confirmed'):'')+
       (['confirmed','waitlist'].includes(g.status)?change('Cancel booking','cancelled'):'')+'</div></article>';
   }).join('')||'<div class="ev-box">No bookings match this view.</div>';
   $('[data-ev=export]').disabled=!guests.length;
   $('.ev-numbers').textContent=Object.keys(type).map(k=>guests.filter(g=>g.status===k).length+' '+type[k].toLowerCase()).join(' · ');
 }
 async function attendees(r){
   const result=await request('events?guests='+r.id);
   if(!root.isConnected)return;
   mark(false);row=r;model=null;guests=result.guests;
   view(title('Guest list',btn('back','All events')+btn('export','Export CSV','save'))+
    '<section class="ev-box"><h3>'+h(r.live?.title||r.draft.title)+'</h3><p class="ev-numbers"></p><small>Use these details only to manage this session. Contact guests yourself if you change a booking. No automatic emails are sent.</small></section>'+
    '<div class="ev-tools">'+choose('guestFilter','Status',{'':'All guests',...type},'')+'<input type="search" name="guestSearch" placeholder="Search name or email" aria-label="Search name or email">'+btn('guests','Refresh','','data-id="'+r.id+'"')+'</div><div class="ev-list"></div>');
   redrawGuests();
 }
 function download(){
   const csv=val=>'"'+String(val).replace(/^[=+\-@\s]/,"'$&").replaceAll('"','""')+'"';
   const file=new Blob(['\ufeff'+[['Name','Email','Booking','Channel','Registered UTC','Permission'],...guests.map(g=>[g.name,g.email,type[g.status],g.source,g.requested_at,'Event booking only'])].map(line=>line.map(csv).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
   const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=row.slug+'-guests.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 root.addEventListener('submit',e=>e.preventDefault());
 root.addEventListener('input',e=>{
   const {name,value,checked,type}=e.target;
   if(!name)return;
   if(name==='search'){query=value;$('.ev-list').innerHTML=cards();return}
   if(name==='guestSearch'||name==='guestFilter')return redrawGuests();
   if(!model)return;
   if(name==='slug'){customSlug=!!value;slug=value}
   else if(name==='placements')model.placements=[...root.querySelectorAll('[name=placements]:checked')].map(c=>c.value);
   else model[name]=type==='checkbox'?checked:type==='number'?Number(value):value;
   if(name==='title'&&!customSlug){slug=slugify(value);$('[name=slug]').value=slug}
   if(name==='mode')sync();
   mark();$('.ev-actions').innerHTML=toolbar();
   if(['format','title','style','start','location'].includes(name))$('.ev-example').innerHTML=sample();
 });
 root.addEventListener('click',async e=>{
   const target=e.target.closest('[data-ev]');if(!target||busy)return;
   const {ev:action,id,to}=target.dataset;
   const selected=events.find(r=>r.id===Number(id));
   const leave=async()=>!dirty||await ask('Leave this event?','Changes since your last save will be lost.','Leave without saving');
   const top=()=>root.scrollIntoView({block:'start',behavior:'instant'});
   if(action==='filter'){tab=target.dataset.filterEv;list();return}
   if(action==='share'){
     const address=new URL(path(selected),location.origin).href;
     try{await navigator.clipboard.writeText(address);report('Event link copied.')}
     catch{
       const input=document.createElement('input');input.readOnly=true;input.value=address;input.setAttribute('aria-label','Event link');
       target.replaceWith(input);input.select();report('Copy the selected event link.');
     }
     return;
   }
   if(action==='new'){edit(null);top();return}
   if(action==='back'){if(await leave()){list();top()}return}
   if(action==='edit'||action==='copy'){edit(selected,action==='copy');top();return}
   if(action==='clear'){model.image='';model.alt='';mark();editor();return}
   if(action==='export'){if(await ask('Download guest list?','The file includes names and emails for the whole event. Keep it private and use it only for these bookings.','Download CSV'))download();return}
   busy=true;
   try{
     if(action==='image'){
       const src=await pickImage();
       if(src&&root.isConnected){model.image=src;mark();editor();$('[name=alt]').focus()}
       return;
     }
     if(action==='guests'){if(await leave()){await attendees(selected);top()}return}
     if(action==='change'){
       const guest=guests.find(g=>g.id===Number(id));
       if(to!=='checked'&&!await ask('Update booking for '+guest.name+'?', 'Set status to “'+type[to]+'”. If their place changes, email them directly.','Update booking'))return;
       const result=await post({id:row.id,action:'attendance',guest:guest.id,from:guest.status,to});
       if(!root.isConnected)return;
       row[guest.status]--;row[to]++;guests=result.guests;redrawGuests();report('Booking updated.');return;
     }
     if(action==='save'&&!$('.ev-main').reportValidity())return;
     if(action==='publish'&&!await ask('Publish '+model.title+'?',(date(model.show)>Date.now()?'Promotion starts '+fmt(model.show)+' MYT. ':'The event page goes live immediately. ')+'Contact existing guests yourself if anything changed.',date(model.show)>Date.now()?'Schedule event':'Publish event'))return;
     if(action==='unpublish'&&!await ask('Remove this event from the website?','Bookings stay in the guest list. Contact guests yourself if needed.','Unpublish'))return;
     root.inert=true;
     const result=await post({action,id:row?.id,revision:row?.revision,...(action==='save'?{slug,draft:model}:{})});
     if(!root.isConnected)return;
     events=result.events;edit(events.find(r=>r.id===result.id));
     report(action==='save'?'Draft saved. Review the event before publishing.':action==='unpublish'?'Event removed from the website.':current(row)==='Scheduled'?'Event scheduled.':'Event published.');
   }catch(error){report(error.message,true)}
   finally{busy=false;root.inert=false}
 });
 view('<p>Loading events…</p>');
 try{
   const res=await request('events');if(!root.isConnected)return;
   events=res.events;
   if(param==='new')edit(null);
   else if(owner&&String(param).startsWith('guests:')&&events.some(r=>r.id===Number(param.slice(7))))await attendees(events.find(r=>r.id===Number(param.slice(7))));
   else if(events.some(r=>r.id===Number(param)))edit(events.find(r=>r.id===Number(param)));
   else list();
 }catch(e){view('<p>Unable to load events. Refresh to try again.</p>');report(e.message,true)}
}};
})();
