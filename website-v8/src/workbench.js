(() => {
'use strict';
const names={overview:'Overview',analytics:'Analytics',leads:'Lead inbox',team:'Team access',blog:'Articles',comments:'Comments',events:'Events',media:'Photo library',videos:'Video gallery',pages:'Website pages',campaigns:'Campaign links'};
const groups=[['Workspace','overview','analytics','leads'],['Publishing','blog','comments','events','campaigns'],['Website','pages','media','videos'],['Administration','team']];
const icons={
 team:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM9 12l2 2 4-5',
 logout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 analytics:'M3 20h18M5 16v-5m7 5V4m7 12V8',
 leads:'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 20a7 6 0 0 1 14 0M16 4a4 4 0 0 1 0 8m2 3q4 1 4 5',
 comments:'M3 5q0-2 2-2h14q2 0 2 2v10q0 2-2 2H9l-6 4zM8 8h8m-8 4h5',
 campaigns:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 close:'M6 6l12 12M6 18L18 6',menu:'M3 6h18M3 12h18M3 18h18',
 external:'M13 4h7v7m0-7-10 10M9 5H4v15h15v-5',
 star:'M12 2l3 6.4 7 1-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-1z',
 copy:'M8 8h12v13H8zM4 15V3h11',
 upload:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
 timer:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
 score:'M5 4h14v17H5zM9 2h6v4H9zM8 13l3 3 5-6',
 person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 inbox:'M3 14l3-10h12l3 10v6H3zM3 14h6l1 3h4l1-3h6'
};
const $=s=>document.querySelector(s);
const valid=(key,{owner,canLeads,inboxOnly})=>Object.hasOwn(names,key)&&(key==='leads'?canLeads:key==='team'?owner:!inboxOnly);
const post=(ctx,path,data)=>ctx.request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
const my=(ms,short=false)=>new Date(ms).toLocaleDateString('en-MY',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',...(!short&&{weekday:'long',year:'numeric'})});
const num=v=>Number(v||0).toLocaleString('en-MY');
const onGo=(el,ctx,before=()=>{})=>{el.onclick=e=>{
 const b=e.target.closest('[data-dest]');if(!b)return;
 before();ctx.go(b.dataset.dest,b.dataset.arg||'');
}};
const closeBtn=ctx=>'<button class="quiet" data-close aria-label="Close">'+ctx.icon('close')+'</button>';
let current;
function menu(show){
 $('#rail').classList.toggle('shown',show);$('#shade').hidden=!show;
 $('#mobile-menu')?.setAttribute('aria-expanded',String(show));
}
document.addEventListener('keydown',e=>{
 if(!current||$('dialog[open]'))return;
 if(e.key==='Escape')menu(false);
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();command(current)}
});
function shell(ctx){
 current=ctx;
 const {owner,publishes,icon,tab}=ctx;
 menu(false);document.title=names[tab]+' · Balla DK Studio';
 $('#tabs').innerHTML=groups.filter(([, ...keys])=>keys.some(k=>valid(k,ctx))).map(([title,...keys])=>`<div class="rail-title">${title}</div>`+keys.filter(k=>valid(k,ctx)).map(k=>`<button data-dest="${k}" ${tab===k?'aria-current="page"':''}>${icon(k)}${names[k]}</button>`).join('')).join('');
 onGo($('#tabs'),ctx,()=>menu(false));
 $('#profile').innerHTML=(owner?'<img alt="" src="/assets/portrait-hero.jpg">':icon('person'))+'<div><strong>'+ctx.html(ctx.roleTitle)+'</strong><small>'+ctx.html(ctx.email)+'</small></div>';
 $('#mast').innerHTML=`<div class="mast-label"><button class="quiet" id="mobile-menu" aria-label="Open menu" aria-controls="rail">${icon('menu')}</button><span>Studio</span><i>/</i><b>${names[tab]}</b></div>
 <div class="mast-tools"><button id="find" ${ctx.inboxOnly?'hidden':''} aria-label="Search Studio">${icon('search')}<span>Search Studio</span><kbd>⌘ K</kbd></button>
 <a href="/" target="_blank" rel="noopener" aria-label="View website"><span>View website</span>${icon('external')}</a><a href="/cdn-cgi/access/logout" data-logout aria-label="Sign out" title="Sign out">${icon('logout')}<span>Sign out</span></a></div>`;
 $('#find').onclick=()=>command(ctx);$('#mobile-menu').onclick=()=>menu(true);$('#shade').onclick=()=>menu(false);
 $('#rail .brandlock').onclick=e=>{e.preventDefault();menu(false);ctx.go('overview')};
}
async function command(ctx){
 const {owner,icon,html,request}=ctx,box=$('#command');
 if(box.open||ctx.inboxOnly)return;
 let list=Object.keys(names).filter(k=>valid(k,ctx)).map(k=>[k,'',names[k],'Studio']);
 list.push(['blog','new','New article','Create'],['events','new','New event','Create']);
 box.innerHTML=`<div class="finder">${icon('search')}<input type="search" aria-label="Search Studio" placeholder="Find a tool, article or event" autofocus>${closeBtn(ctx)}</div><section></section>`;
 const input=box.querySelector('input');
 function draw(){
  const s=input.value.toLowerCase().trim();
  box.querySelector('section').innerHTML=list.filter(r=>r.slice(2).join(' ').toLowerCase().includes(s)).map(([k,arg,name,type])=>`<button data-dest="${k}" data-arg="${html(arg)}">${icon(k)}<span>${html(name)}</span><small>${type}</small></button>`).join('')||'<p>No matching items.</p>';
 }
 box.querySelector('[data-close]').onclick=()=>box.close();input.oninput=draw;
 input.onkeydown=e=>{if(e.key==='Enter')box.querySelector('section button')?.click()};
 onGo(box,ctx,()=>box.close());draw();box.showModal();
 try{
  const [{posts},{events}]=await Promise.all([request('posts'),request('events')]);
  list.push(...posts.map(a=>['blog',a.slug,a.title,'Article']),...events.map(a=>['events',a.id,a.draft.title,'Event']));
  if(input.isConnected)draw();
 }catch{input.placeholder='Search tools only. Content unavailable.'}
}
const h=(title,desc,tools='')=>`<div class="w-head"><div><h1>${title}</h1><p>${desc}</p></div><div class="w-tools">${tools}</div></div>`;
const btn=(tab,text,arg='',cls='quiet')=>`<button class="${cls}" data-dest="${tab}" data-arg="${arg}">${text}</button>`;
const panelTitle=(label,action='')=>`<div class="w-cap"><h2>${label}</h2>${action}</div>`;
function chart(ctx,report){
 const {daily}=report,{panel,html,icon}=ctx,box=panel.querySelector('.w-chart');
 const options={visits:'Visits',views:'Page views',leads:'New leads',finishes:'RISE results',clicks:'WhatsApp taps',shares:'Share taps',nextsteps:'Next step taps'};
 box.innerHTML=panelTitle('Performance','<select aria-label="Chart metric">'+Object.entries(options).map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')+'</select>')+'<div class="w-graph"></div>';
 const select=box.querySelector('select'),area=box.lastElementChild;
 function plot(){
  const values=daily.map(d=>d[select.value]||0);
  const max=Math.max(...values,0),step=Math.max(1,Math.ceil(max/4)),n=values.length;
  const x=i=>4+592*i/Math.max(n-1,1),y=v=>153-35*v/step;
  const points=values.map((v,i)=>x(i)+','+y(v)).join(' ');
  const dates=Array.from({length:5},(_,i)=>my(daily[Math.round((n-1)*i/4)].date+'T12:00:00+08:00',true));
  area.innerHTML=`<div class="w-plot" role="img" aria-label="${options[select.value]} over ${n} days, highest daily count ${max}">
   <div>${[4,3,2,1,0].map(i=>'<small>'+num(i*step)+'</small>').join('')}</div>
   <svg preserveAspectRatio="none" viewBox="0 0 600 162" aria-hidden="true"><defs><linearGradient id="w-shade" x2="0" y2="1"><stop stop-color="#4774b3" stop-opacity=".27"/><stop offset="1" stop-color="#4774b3" stop-opacity="0"/></linearGradient></defs>
   ${[4,3,2,1,0].map(i=>`<path d="M0 ${y(i*step)}h600" stroke="#e5e9ee" stroke-dasharray="4 4"/>`).join('')}
   <polygon points="4,153 ${points} 596,153" fill="url(#w-shade)"/><polyline points="${points}" stroke="#2b5e96" stroke-width="2.6" fill="none" stroke-linejoin="round"/>
   ${values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="${n<32?3:1.5}" fill="#2b5e96"><title>${html(daily[i].date)} · ${v}</title></circle>`).join('')}</svg>
   ${max?'':'<b>No '+options[select.value].toLowerCase()+' recorded yet</b>'}</div>
   <div class="w-axis">${dates.map(d=>'<small>'+html(d)+'</small>').join('')}</div><div class="w-foot"><span>${icon('timer')} Malaysia time</span>${btn('analytics','View analytics',report.days+'-'+select.value)}</div>`;
 }
 select.onchange=plot;plot();
}
async function overview(ctx){
 const {request,panel,icon,html,owner}=ctx;
 const days=[7,30,90].includes(+ctx.param)?+ctx.param:30;
 panel.innerHTML=h('Overview','Loading your workspace…');
 const [r,{posts},{events},{counts}]=await Promise.all([request('insights?days='+days),request('posts'),request('events'),request('comments?filter=pending')]);
 if(!panel.isConnected)return;
 const metrics=[['visits','Visits','person'],['views','Page views','preview'],['finishes','RISE results','score'],['leads','New leads','leads']];
 const tiles=metrics.map(([k,title,key])=>{
   const now=r.totals[k],diff=now-r.previous[k];
   return btn(k==='leads'&&ctx.canLeads?'leads':'analytics',`<span class="w-kpi-label"><i>${icon(key)}</i>${title}</span><strong>${num(now)}</strong><small>${diff?(diff>0?'+':'')+num(diff)+' vs prior period':now?'Unchanged vs prior period':'No new activity'}</small>`,k==='leads'&&ctx.canLeads?'':days+'-'+k,'w-tile');
 }).join('');
 const posted=posts.filter(a=>a.live).length;
 const rows=posts.slice(0,4).map(a=>`<button class="w-story" data-dest="blog" data-arg="${html(a.slug)}">
 ${a.cover?'<img src="'+html(a.cover)+'" alt="">':icon('blog')}<span><small>${html(a.category)}</small><b>${html(a.title)}</b></span>
 <span class="w-tag ${a.live&&!a.changed&&!a.scheduled?'live':''}">${a.scheduled?'Scheduled':a.changed?'Draft':a.live?'Published':'Offline'}</span></button>`).join('');
 const schedule=[...posts.filter(a=>a.scheduled).map(a=>[a.scheduled,'blog',a.slug,a.title]),...events.filter(a=>a.live).map(a=>[Date.parse(a.live.start+':00+08:00'),'events',a.id,a.live.title])].filter(a=>a[0]>Date.now()).sort((a,b)=>a[0]-b[0]);
 const pending=r.pending.financial+r.pending.career;
 const task=(tab,label,total,arg)=>btn(tab,icon(tab)+'<span>'+label+'</span><b>'+num(total)+'</b>',arg,'w-task');
 panel.innerHTML=h('Overview',html(my(Date.now()))+' · Malaysia time',`<select aria-label="Report period" id="w-range">${[7,30,90].map(n=>'<option value="'+n+'" '+(days===n?'selected':'')+'>Last '+n+' days</option>').join('')}</select>`+btn('blog',icon('add')+'New article','new','save'))+
 `<div class="w-kpis">${tiles}</div><div class="w-grid">
 <div class="w-left"><section class="w-card w-chart"></section>
 <section class="w-card">${panelTitle('Articles',btn('blog','View all'))}${rows||'<p>No articles yet.</p>'}</section></div>
 <div class="w-right"><section class="w-feature"><div class="w-illustration"></div><div><small>Publishing</small><h2>${posted} ${posted===1?'article':'articles'} live</h2><p>Share your latest story across social channels.</p>${btn('campaigns',icon('campaigns')+'Create a link','','primary')}</div></section>
 <section class="w-card w-work">${panelTitle('To review')}${ctx.canLeads?task('leads','Open enquiries',pending,'pending')+task('leads','Checklists to review',r.pending.guides,'guides'):''}${task('comments','Pending comments',counts.pending)}${task('blog','Article drafts',posts.filter(a=>a.changed).length,'filter:drafts')}${task('events','Unpublished events',events.filter(a=>!a.live).length,'filter:drafts')}${ctx.changed?task('pages','Website draft',1):''}</section>
 <section class="w-card w-next">${panelTitle('Coming up',btn('events',icon('add')+'Event','new'))}
 ${schedule.slice(0,4).map(([t,k,arg,name])=>btn(k,'<small>'+html(my(t,true))+'</small>'+html(name),html(arg),'w-task')).join('')||'<p>Scheduled articles and upcoming events will appear here.</p>'}</section></div></div>
 <p class="w-hint">Visits and page views include readers who allow analytics. A visit represents a browser tab session. Leads come from submitted contact requests.</p>`;
 panel.querySelector('#w-range').onchange=e=>ctx.go('overview',e.target.value);
 chart(ctx,r);
}
async function moderation(ctx){
 const {request,publishes,icon,html,panel,report}=ctx;
 let filter=['pending','published','hidden'].includes(ctx.param)?ctx.param:'pending',page=1;
 const changed=new Set();
 const [{rows,counts},{posts}]=await Promise.all([request('comments?filter='+filter),request('posts')]);
 const map=new Map(posts.map(a=>[a.slug,a]));
 async function draw(data){
  data=data||await request('comments?filter='+filter+'&page='+page);
  if(page>1&&!data.rows.length){page--;return draw()}
  panel.innerHTML=h('Comments','Review reader questions before they appear on the blog. Keep personal and financial details private.')+
   '<div class="w-filters">'+['pending','published','hidden'].map(t=>`<button aria-pressed="${filter===t}" data-dest="comments" data-arg="${t}">${t[0].toUpperCase()+t.slice(1)} · ${data.counts[t]}</button>`).join('')+'</div>'+
   (data.rows.map(r=>`<article class="w-card w-comment" data-comment="${r.id}">
   <div class="w-cap"><strong>${html(r.nickname)}</strong><small>${html(my(r.created_at.replace(' ','T')+'Z'))}</small></div>
   ${btn('blog',html(map.get(r.slug)?.title||r.slug),html(r.slug))}<p>${html(r.comment)}</p>
   ${r.reply&&r.suggestion?'<p>Last published reply · '+html(r.reply)+'</p>':''}
   <label>${r.suggestion?'Team reply draft':'Optional reply from Balla DK'}<textarea rows="3" maxlength="900">${html(r.suggestion||r.reply)}</textarea></label>
   <div class="w-tools"><button data-mod="suggest">Save reply draft</button>${publishes?(filter==='hidden'?'':'<button data-mod="hide">Hide</button>')+'<button data-mod="publish" class="save">'+(filter==='published'?'Update reply':'Approve & publish')+'</button><button class="danger" data-mod="delete">Delete</button>':''}</div></article>`).join('')||
    '<div class="w-card w-blank">'+icon('comments')+'<h3>No '+filter+' comments</h3><p>Reader comments start in Pending. Editors can draft a reply and the owner or a publisher can publish it.</p></div>')+
    (data.counts[filter]>20?'<div class="w-tools"><button data-page="-1" '+(page===1?'disabled':'')+'>Previous</button>Page '+page+'<button data-page="1" '+(data.counts[filter]<=page*20?'disabled':'')+'>Next</button></div>':'');
  panel.querySelectorAll('[data-page]').forEach(b=>b.onclick=async()=>{if(changed.size)return report('Save your replies before changing pages.',true);page+=Number(b.dataset.page);try{await draw()}catch(e){report(e.message,true)}});
  panel.querySelectorAll('[data-comment]').forEach(el=>{
   const r=data.rows.find(row=>row.id===+el.dataset.comment),textarea=el.querySelector('textarea');
   textarea.oninput=()=>{if(textarea.value===(r.suggestion||r.reply))changed.delete(r.id);else changed.add(r.id);ctx.setDirty(changed.size>0);panel.querySelectorAll('textarea').forEach(t=>t.readOnly=changed.size>0&&t!==textarea)};
   el.querySelectorAll('[data-mod]').forEach(b=>b.onclick=()=>{
    const action=b.dataset.mod;
    if([...changed].some(id=>id!==r.id))return report('Save your current reply before working on another.',true);
    const commit=async()=>{
     try{
      el.inert=true;
      await post(ctx,'comments',{id:r.id,revision:r.revision,action,reply:textarea.value});
      changed.delete(r.id);ctx.setDirty(false);await draw();
      report(({suggest:'Reply draft saved.',publish:'Comment and reply published.',hide:'Comment hidden.',delete:'Comment deleted.'})[action]);
     }catch(e){report(e.message,true)}finally{el.inert=false}
    };
    if(action==='delete')ctx.confirmAction('Delete this comment?','The comment and any reply will be permanently removed.','Delete',commit);
    else if(action==='publish')ctx.confirmAction('Publish on the article?','The reader’s name, comment and your reply will be visible to site visitors.','Publish',commit);
    else commit();
   });
  });
 }
 await draw({rows,counts});
}
const titleFor=src=>src.split('/').pop().split('.')[0].replace(/[-_]+/g,' ').replace(/^./,s=>s.toUpperCase());
function library(ctx,area,select){
 const {html,request,icon,report,assets}=ctx,choosing=!!select;
 let items=[],busy=false;
 area.innerHTML=(choosing?'<div class="w-cap"><h2>Choose a photo</h2>'+closeBtn(ctx)+'</div>':h('Photo library','Choose a photo to see it full size. Give uploads a useful title so the team can find them again.'))+
 `<section class="w-shelf"><div class="w-tools"><input type="search" placeholder="Search photos" aria-label="Search photos"><select aria-label="Show photos"><option value="">All photos</option><option value="star">Favourites</option><option value="upload">Uploads</option><option value="brand">Website originals</option></select><button class="save" data-add-photo>${icon('upload')}Upload ${choosing?'photo':'photos'}</button><input type="file" hidden accept="image/jpeg,image/png,image/webp" ${choosing?'':'multiple'}></div>
 <p class="w-hint" aria-live="polite">Opening library…</p><div class="w-photos"></div></section>`;
 const find=s=>area.querySelector(s);
 if(choosing)find('[data-close]').onclick=()=>select(null);
 const search=find('input[type=search]'),filter=find('select'),grid=find('.w-photos'),file=find('[type=file]'),hint=find('.w-hint'),add=find('[data-add-photo]');
 const label=item=>item.caption||(item.brand?titleFor(item.src):'Upload '+item.src.split('/').pop().slice(0,6));
 function inspect(item){
   if(choosing)return select(item.src);
   const dialog=$('#picker');
   dialog.innerHTML=`<div class="w-cap"><h2>Photo details</h2>${closeBtn(ctx)}</div><section class="w-detail"><img src="${html(item.src)}" alt="">
   ${item.brand?'<strong>'+html(label(item))+' · Website original</strong>':'<label>Photo title<input maxlength="120" value="'+html(label(item))+'"></label><label><input type="checkbox" '+(item.favourite?'checked':'')+'> Favourite</label><div class="w-tools"><button class="save">Save details</button><small>'+Math.round(item.bytes/1024)+' KB · WebP</small></div>'}
   <p class="w-hint">Add a description for each use in an article or event. Photo titles stay in Studio.</p><span role="alert"></span></section>`;
   dialog.querySelector('[data-close]').onclick=()=>dialog.close();
   const save=dialog.querySelector('.save');
   if(save)save.onclick=async()=>{
     const caption=dialog.querySelector('input').value.trim(),favourite=dialog.querySelector('[type=checkbox]').checked;
     try{save.disabled=true;await post(ctx,'library',{src:item.src,caption,favourite});Object.assign(item,{caption,favourite});dialog.close();draw();report('Photo details saved.')}
     catch(e){dialog.querySelector('[role=alert]').textContent=e.message}finally{save.disabled=false}
   };
   dialog.showModal();
 }
 function draw(){
  const f=filter.value,s=search.value.toLowerCase().trim();
  const visible=items.filter(it=>(!f||(f==='star'?it.favourite:f==='brand'?it.brand:!it.brand))&&label(it).toLowerCase().includes(s));
  hint.textContent=visible.length+' photos · Drop JPG, PNG or WebP here, up to 16 MB each.';
  grid.innerHTML=visible.map((it,i)=>`<button data-photo="${i}"><img alt="" src="${html(it.src)}" loading="lazy"><span>${it.favourite?icon('star'):''}${html(label(it))}</span></button>`).join('')||'<p>No matching photos.</p>';
  grid.onclick=e=>{const b=e.target.closest('[data-photo]');if(b)inspect(visible[b.dataset.photo])};
 }
 async function load(){
  const result=await request('library');
  items=[...result.items,...assets.map(src=>({src,brand:true}))];draw();
 }
 async function upload(files){
  if(busy||!files.length)return;
  busy=true;add.disabled=true;
  try{
   let i=0;
   for(const f of files){
    hint.textContent='Optimising photo '+(++i)+' of '+files.length+'…';
    const src=await ctx.upload(f);
    report();
    if(choosing)return select(src);
    const caption=titleFor(f.name).replace(/[\p{Cc}\p{Cf}]/gu,'').slice(0,120);
    await post(ctx,'library',{src,caption,favourite:false});
   }
   search.value='';filter.value='';await load();report(i===1?'Photo uploaded.':i+' photos uploaded.');
  }catch(e){report();await load().catch(()=>{});hint.textContent=e.message}finally{busy=false;file.value='';add.disabled=false}
 }
 search.oninput=draw;filter.onchange=draw;add.onclick=()=>file.click();file.onchange=()=>upload([...file.files]);
 const shelf=find('.w-shelf');
 shelf.ondragover=e=>{e.preventDefault();shelf.classList.add('drag')};
 shelf.ondragleave=()=>shelf.classList.remove('drag');
 shelf.ondrop=e=>{e.preventDefault();shelf.classList.remove('drag');upload([...e.dataTransfer.files].slice(0,choosing?1:256))};
 load().catch(e=>hint.textContent=e.message);
}
function pickImage(ctx){
 return new Promise(resolve=>{
  const dialog=$('#picker');
  const area=document.createElement('section');area.className='wb';dialog.replaceChildren(area);
  dialog.onclose=()=>{dialog.onclose=null;resolve(null)};
  library(ctx,area,src=>{if(area.isConnected&&dialog.open){dialog.close();resolve(src)}});
  dialog.showModal();
 });
}
async function campaigns(ctx){
 const {panel,html,icon,request,report}=ctx;
 const [{posts},{events}]=await Promise.all([request('posts'),request('events')]);
 const urls=[['/scorecard/','R.I.S.E.™ Scorecard'],['/scorecard/?path=financial','Financial Scorecard'],['/scorecard/?path=career','Career Scorecard'],['/events/','Upcoming events'],['/financial/','Financial guidance'],['/career/','Join my team'],['/blog/','Blog'],['/resources/','All calculators'],['/','Homepage'],
 ...['insurance-gap','cash-flow','income-growth','investment','education','retirement','estate'].map(s=>['/resources/'+s+'/',titleFor(s)]),
 ...posts.filter(p=>p.live).map(p=>['/blog/'+p.slug+'/',p.title]),...events.filter(e=>e.live&&(!e.live.show||Date.parse(e.live.show+':00+08:00')<=Date.now())&&Date.parse(e.live.start+':00+08:00')>Date.now()).map(e=>['/events/'+e.slug+'/',e.live.title])];
 panel.innerHTML=h('Campaign links','Prepare a link for each social channel. Analytics groups new visits by their first source.')+
 `<section class="w-card w-campaign"><label>Where should readers land?<select>${urls.map(([url,label])=>'<option value="'+html(url)+'">'+html(label)+'</option>').join('')}</select></label>
 <label>Campaign name<input maxlength="60" placeholder="e.g. Merdeka money check"></label><p class="w-hint">The campaign name is an optional URL tag for your external reports. Keep names and phone numbers out of links. Check that your website is public before sharing.</p>
 <div id="channel-list"></div></section>`;
 const input=panel.querySelector('input'),select=panel.querySelector('select');
 function links(){
  const campaign=input.value.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  panel.querySelector('#channel-list').innerHTML=['Facebook','Instagram','TikTok','YouTube'].map(label=>{
   const url=new URL(select.value,location.origin);
   url.searchParams.set('utm_source',label.toLowerCase());url.searchParams.set('utm_medium','social');
   if(campaign)url.searchParams.set('utm_campaign',campaign);
   return `<div><label>${label}<input readonly value="${html(url.href)}"></label><button>${icon('copy')}Copy</button></div>`;
  }).join('');
  panel.querySelectorAll('#channel-list button').forEach(b=>b.onclick=async()=>{
    const field=b.parentNode.querySelector('input');
    try{await navigator.clipboard.writeText(field.value);report('Link copied.')}catch{field.select();report('Select Copy to use the highlighted link.')}
  });
 }
 select.onchange=links;input.oninput=links;links();
}
async function mount(ctx){
 ctx.panel.classList.add('wb');onGo(ctx.panel,ctx);
 switch(ctx.tab){
   case 'overview':return overview(ctx);
   case 'media':return library(ctx,ctx.panel);
   case 'comments':return moderation(ctx);
   case 'campaigns':return campaigns(ctx);
 }
}
window.Workbench={icons,names,valid,shell,mount,pickImage};
})();
