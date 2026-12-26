'use strict';
const select = query => document.querySelector(query);
const all = query => [...document.querySelectorAll(query)];
const menu = select('#menu');
const toggle = select('.toggle');
const desktop = matchMedia('(min-width: 961px)');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
function menuState(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menu.hidden = !open;
  document.body.classList.toggle('menu-open', open);
  for (const el of all('main,footer,.skip,.bar .brand,.bar .btn')) el.inert = open;
  if(open) {
    menu.scrollTop=0;
    menu.querySelector('a').focus();
  } else if(!desktop.matches) toggle.focus();
}
toggle.onclick = () => menuState(menu.hidden);
document.addEventListener('keydown',e=>{
  if(menu.hidden) return;
  if(e.key==='Escape') menuState(false);
  if(e.key!=='Tab') return;
  const last=all('#menu a').at(-1);
  if(e.shiftKey && document.activeElement===toggle){e.preventDefault();last.focus();}
  if(!e.shiftKey && document.activeElement===last){e.preventDefault();toggle.focus();}
});
desktop.addEventListener('change',()=>{if(!menu.hidden)menuState(false)});
window.addEventListener('pageshow',()=>{if(!menu.hidden)menuState(false)});
menu.addEventListener('click',e=>{if(e.target.closest('a'))menuState(false)});

const sourceParam=new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
const sources=['facebook','instagram','tiktok','youtube'];
const channel=sourceParam?(sources.includes(sourceParam)?sourceParam:'other'):'direct';
if(channel!=='direct')for(const a of all('a[href^="/"]')){
 const url=new URL(a.href);
 if(url.origin===location.origin){url.searchParams.set('utm_source',channel);a.href=url.href}
}
// Keep each example or stage selector local to its own panel.
for(const group of all('[data-selector]')){
 const picks=[...group.querySelectorAll('[data-pick]')];
 function choose(active){
  for(const item of picks){
   item.setAttribute('aria-pressed',String(item===active));
   document.getElementById(item.getAttribute('aria-controls')).hidden=item!==active;
  }
 }
 picks.forEach((item,i)=>{
   item.onclick=()=>choose(item);
   item.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    e.preventDefault();
    const index=e.key==='Home'?0:e.key==='End'?picks.length-1:(i+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1)+picks.length)%picks.length;
    choose(picks[index]);picks[index].focus({preventScroll:true});
   };
 });
}
const switches=all('[data-show]');
const showTrack=value=>{
 switches.forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.show===value)));
 all('[data-for]').forEach(el=>el.hidden=el.dataset.for!==value);
 all('#rise .score-link').forEach(a=>a.hidden=!a.href.includes('path='+value));
};
if(switches.length){showTrack('financial');switches.forEach(b=>b.onclick=()=>showTrack(b.dataset.show))}
function reveal(){
 const alias={'#about':'balla','#roadmap':'rise','#faq':'questions','#how-balla-helps':'rise','#opportunity':'build','#rise-for-agents':'career-path'};
 const anchor=document.getElementById(alias[location.hash]||'');
 if(anchor)anchor.scrollIntoView();
 if(location.hash==='#privacy'&&select('#privacy'))select('#privacy').open=true;
}
reveal();window.addEventListener('hashchange',reveal);
if(select('.toolbar')){
 const field=select('input[type=search]');
 const filters=all('[data-filter]');
 const stories=all('.story');
 select('.toolbar').hidden=false;
 let topic='All';
 const update=()=>{
    let count=0;
    const query=field.value.toLowerCase().trim();
    for(const item of stories){
      item.hidden=!(topic==='All'||item.dataset.topic===topic) || !item.textContent.toLowerCase().includes(query);
      if(!item.hidden)count++;
    }
    select('#count').textContent=count===1?'1 article':count+' articles';
    select('#empty').hidden=count!==0;
    filters.forEach(f=>f.setAttribute('aria-pressed',String(topic===f.dataset.filter)));
 };
 filters.forEach(f=>f.onclick=()=>{topic=f.dataset.filter;update()});
 field.addEventListener('input',update);
 select('#reset').onclick=()=>{topic='All';field.value='';update();field.focus()};
 update();
}
const copy=select('#copy');
if(copy){
 copy.hidden=false;
 copy.onclick=async()=>{
   const address=location.origin+location.pathname;
   try{
     await navigator.clipboard.writeText(address);
     copy.querySelector('span').textContent='Copied';
     setTimeout(()=>copy.querySelector('span').textContent='Copy link',2200);
   } catch{
     const input=select('#copyText');
     input.value=address;input.hidden=false;input.select();
   }
 };
}

const layers=all('.level[data-level]');
function setLayer(level){
 layers.forEach(el=>{
  const active=el===level;
  el.setAttribute('aria-pressed',String(active));
  document.getElementById(el.getAttribute('aria-controls')).hidden=!active;
 });
}
for(const el of layers){
 el.onclick=()=>setLayer(el);
 el.addEventListener('focus',()=>setLayer(el));
 el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')setLayer(el)});
}
const cover=select('.cover-art');
if(cover&&!reduce.matches&&matchMedia('(pointer:fine)').matches){
 const panel=cover.closest('.cover');
 panel.addEventListener('pointermove',e=>{
   const b=panel.getBoundingClientRect();
   cover.style.setProperty('--mx',((e.clientX-b.left)/b.width-.5)*15+'px');
   cover.style.setProperty('--my',((e.clientY-b.top)/b.height-.5)*12+'px');
 });
 panel.addEventListener('pointerleave',()=>{cover.style.removeProperty('--mx');cover.style.removeProperty('--my')});
}
if('IntersectionObserver' in window&&!reduce.matches){
 const seen=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('onstage');seen.unobserve(e.target)}}));
 all('.portrait,.speaker-art,.path-portrait,.pyramid').forEach(el=>seen.observe(el));
}
function leadForm(path,resource) {
 if(location.protocol==='file:')return '';
 const isRise=resource==='rise';
 const topics={'insurance-gap':'family protection','cash-flow':'payday','income-growth':'extra income',investment:'investment',education:'education savings',retirement:'retirement',estate:'household records',rise:path==='career'?'career':'family money'};
 if(!Object.hasOwn(topics,resource))return '';
 const topic=topics[resource];
 const contact=(guide)=>`<details class="contact-form by-email" name="email-choice"><summary>${guide?'Email me the '+topic+' checklist':'Ask Balla for a personal email reply'}</summary>
 <form data-contact="${path}" data-resource="${resource}" data-intent="${guide?'guide':'reply'}" method="post" action="/api/enquiry">
 <p>${guide?'Three things to check and a link back to this '+(isRise?'Scorecard':'calculator')+'.':'I’ll reply about '+(path==='career'?'joining my team':isRise?'your financial questions':'your '+topic+' questions')+'.'} Your figures and scores stay out of this email.</p>
 <label>First name<input required name="name" autocomplete="given-name" maxlength="80"></label>
 <label>Email address<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
 <input hidden tabindex="-1" autocomplete="off" name="website" aria-hidden="true">
 <label class="consent"><input type="checkbox" name="consent" autocomplete="off" required> I agree that Balla DK may store my name, email, selected path, tool and referral channel to ${guide?'send me this checklist once by email':'reply to me once by email'}. No marketing emails.</label>
 ${guide?'':`<label class="consent report-consent"><input type="checkbox" name="shareReport" autocomplete="off"><span><strong>${isRise?'Include my answers':'Include my estimate'} (optional)</strong> I agree that Balla DK may privately store and review ${isRise?'my goal, profile answers, individual responses, scores and full results':'all the figures shown, including any examples left in place, '+(resource==='insurance-gap'?'my protection checks and ':'and ')+'my estimate'} to prepare this reply. Only Balla can open this report in Studio. It’s removed in the daily clean-up after 90 days.<small data-share-hint></small></span></label>`}
 <a class="under" href="${isRise?'#privacy':'/scorecard/#privacy'}" ${isRise?'':'target="_blank" rel="noopener noreferrer"'}>Contact and privacy</a>
 <button class="btn primary" type="submit">${guide?'Request my checklist':'Request my reply'}</button><p role="status"></p></form></details>`;
 return isRise ? contact(false)+contact(true) : contact(true)+contact(false);
}
// Optional consent belongs to this form alone. No response data is placed
// in hidden fields, URLs, storage, email bodies or analytics.
function attachSharedResult(form,data,fields,status){
 if(!fields.has('shareReport'))return true;
 const values=form.readSharedResult?.();
 if(!values){
   status.textContent='Please complete your results first, or untick the optional report.';
   return false;
 }
 data.result={consent:'share_report_v1',...values};
 return true;
}
for(const box of all('[data-enquiry]')){
 box.innerHTML=leadForm('financial',box.dataset.enquiry);
 box.closest('[data-calculator]')?.bindReportForm?.();
}
// A previously selected report may belong to a different person after an
// autofill, a contact edit or a trip back from another page.
document.addEventListener('input',event=>{
 const input=event.target;
 if(!input.matches('input[name="name"],input[name="email"],input[name="phone"]'))return;
 const share=input.form?.querySelector('input[name="shareReport"]');
 if(share)share.checked=false;
});
window.addEventListener('pageshow',event=>{
 if(event.persisted)for(const box of all('input[name="shareReport"]'))box.checked=false;
});
document.addEventListener('submit',async event=>{
 if(!event.target.matches('form[data-contact]'))return;
 event.preventDefault();
 const form=event.target;
 const submit=form.querySelector('button[type=submit]'),status=form.querySelector('[role=status]');
 if(submit.disabled||!form.reportValidity())return;
 const fields=new FormData(form);
 if(!fields.has('consent'))return;
 const data={name:fields.get('name'),email:fields.get('email'),path:form.dataset.contact,resource:form.dataset.resource,source:channel,website:fields.get('website'),consent:true,intent:form.dataset.intent};
 if(!attachSharedResult(form,data,fields,status))return;
 submit.disabled=true;status.textContent='Saving your request…';
 try{
 const response=await fetch('/api/enquiry',{method:'POST',redirect:'error',referrerPolicy:'origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const out=await response.json();
 if(!response.ok||out.ok!==true){status.textContent=out.error||'Please try again.';submit.disabled=false;return}
 const guideState={
   recorded:'Your request is on file. Check your inbox and junk folder. Repeat requests won’t send another copy today.',
   failed:'Your request was saved, but the email could not be sent. Balla can send the checklist separately.',
   stored:'Balla has your request. Automatic email is offline, so the checklist needs to be sent manually.',
   uncertain:'Your request was saved. We couldn’t confirm the email. Please check your inbox and junk folder first.'
 };
 const message=data.intent==='guide'?(guideState[out.guide]||guideState.uncertain):'Your request is recorded. Balla can reply to you by email. If a matching request is already pending, your first submission stays on file. You haven’t been added to a mailing list.';
 form.reset();form.innerHTML='<p tabindex="-1" role="status"></p>';
 form.firstElementChild.textContent=message;
 form.firstElementChild.focus();
 }catch{status.textContent='We couldn’t confirm your request. Please retry or use WhatsApp.';submit.disabled=false}
});

// A callback includes the displayed score. A detailed report requires its own opt-in.
document.addEventListener('submit',async event=>{
 const form=event.target;
 if(!form.matches('form[data-wa-request]'))return;
 event.preventDefault();
 const button=form.querySelector('button[type=submit]');
 if(button.disabled||!form.reportValidity())return;
 const fields=new FormData(form),status=form.querySelector('[role=status]');
 if(!fields.has('consent'))return;
 const data={
  name:fields.get('name'),phone:fields.get('phone'),score:Number(form.dataset.score),path:form.dataset.path,
  consent:true,source:channel,website:fields.get('website')
 };
 if(!attachSharedResult(form,data,fields,status))return;
 button.disabled=true;status.textContent='Saving your request…';
 try{
   const response=await fetch('/api/whatsapp',{method:'POST',redirect:'error',referrerPolicy:'origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
   const out=await response.json();
   if(!response.ok||out.ok!==true){
    status.textContent=out.error||'Please try again.';button.disabled=false;return;
   }
   form.reset();
   form.innerHTML='<p role="status" tabindex="-1"><strong>Thank you. Your request is in Balla’s website inbox.</strong> He can reply once on WhatsApp. If you’ve already asked about this topic, your first request stays on file.</p>';
   form.firstElementChild.focus();
 }catch{
  status.textContent='We couldn’t confirm your request. Try again or open a WhatsApp chat below.';button.disabled=false;
 }
});
