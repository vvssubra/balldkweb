(()=>{
const box=document.querySelector('#assessment');
if(!box)return;
const start=box.innerHTML;
const help=document.querySelector('.assessment').dataset.phone;
const initial=new URLSearchParams(location.search).get('path');
const stages=RISE.PILLARS;
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const goal={
 financial:[['security','Protect my family'],['income','Manage income and spending'],['investing','Save or invest for the future'],['property','Plan around property'],['business','Manage business finances'],['legacy','Plan for retirement or legacy']],
 career:[['insurance','Become a life insurance agent'],['unit_trust','Become a unit trust consultant'],['career_change','Change careers'],['business','Build a business'],['leadership','Develop as a leader'],['income','Grow my earning skills']]
};
const moduleTitles={financial_investing:'Investment access',financial_business:'Business planning',career_industry:'Agency readiness',career_switch:'Career change',career_business:'Business development'};
let profile={},answers={},cursor=0,questions=[],reviewing=false,step='welcome';
const profileQuestions=()=>{
 const list=[['goal','What would you like to work on first?',[...goal[profile.track],['other','I’m still figuring that out']]],['role','Which best describes your work today?',[
 ['employee','I’m employed'],['insurance_agent','I work in insurance'],['property_agent','I work in property sales'],['business_owner','I run a business'],['other','Another situation or prefer not to say']]]];
 if(profile.track==='financial')list.push(['dependants','Does anyone depend on your income?',[['yes','Yes'],['no','No'],['unsure','I’m not sure or prefer not to say']]]);
 else{
 if(profile.goal!=='career_change')list.push(['switchIntent','Are you considering leaving your current work?',[['yes','Yes, I’m planning a change'],['maybe','I’m exploring my options'],['no','No, or this doesn’t apply']]]);
 if(profile.goal==='unit_trust')list.push(['ageBand','Which age group are you in?',[['18_20','18 to 20'],['21_plus','21 or older'],['unknown','Another age or prefer not to say']]]);
 }
 return list.map(([id,text,choices])=>({id,text,options:choices.map(([key,label])=>({key,label})),profile:true}));
};
const label=()=>profile.track==='financial'?'Financial health':'Career growth';
function show(html,focus=true){
 box.innerHTML=html;
 const title=box.querySelector('h1');
 if(title&&focus){
 title.tabIndex=-1;title.focus({preventScroll:true});
 window.scrollTo({top:0,behavior:'instant'});
 }
}
function reset(track){
 profile={track};answers={};cursor=0;reviewing=false;step='profile';render();
}
function welcome(){
 step='welcome';profile={};answers={};questions=[];cursor=0;reviewing=false;reportText='';
 show(start);
}
function render(){
 const context=step==='profile',list=context?profileQuestions():questions;
 const q=list[cursor];
 const value=(context?profile:answers)[q.id];
 const opts=q.options.slice();
 if(!context&&!opts.some(o=>o.score===null&&o.key!=='na'))opts.push({key:'__skip__',label:'I’m not sure'});
 const part=context?'Your goal':q.module?moduleTitles[q.module]:stages[q.pillar];
 show(`<div class="question-stage">
 <div class="qmeta"><button type="button" class="back-link" data-action="back">${reviewing?'Back to review':'Back'}</button>
 <span>${context?'Getting started':label()} · ${cursor+1} of ${list.length}</span></div>
 <div class="progress-steps" aria-hidden="true">${context?'':Object.entries(stages).map(([key,name])=>`<span class="${q.pillar===key&&!q.module?'current':''}">${name}</span>`).join('')}</div>
 <progress value="${cursor+1}" max="${list.length}" aria-label="${context?'Getting started':'Scorecard progress'}"></progress>
 <p class="eyebrow">${context?'Balla DK · R.I.S.E.™':q.module?'Follow-up · '+escape(part):escape(part)+' · R.I.S.E.™'}</p>
 <h1 id="prompt">${escape(q.text)}</h1>
 <p class="hint">${context?(cursor===0?'Free R.I.S.E.™ Scorecard · About 4–7 minutes · No sign-up. Choose a goal to personalise your questions.':'This helps me choose relevant questions. It won’t add or subtract points.'):escape(q.tip||'Choose the closest answer for you today.')}</p>
 <div role="group" aria-labelledby="prompt" class="answers">${opts.map(o=>`<button data-key="${escape(o.key)}" aria-pressed="${value===o.key}"><span></span>${escape(o.label)}</button>`).join('')}</div>
 <div class="qbottom"><button data-action="startover">Change path</button> <span>Choose an answer to continue</span></div>
 </div>`);
}
function choose(key){
 if(step==='profile'){
 const id=profileQuestions()[cursor].id;
 profile[id]=key;
 if(id==='goal'){
 if(key!=='unit_trust')delete profile.ageBand;
 if(key==='career_change')delete profile.switchIntent;
 }
 if(++cursor>=profileQuestions().length){
 questions=RISE.questionsFor(profile);
 const ids=new Set(questions.map(q=>q.id));
 answers=Object.fromEntries(Object.entries(answers).filter(([id])=>ids.has(id)));
 step='quiz';cursor=0;
 }
 }else if(step==='quiz'){
 answers[questions[cursor].id]=key;
 if(reviewing||++cursor===questions.length){review();return}
 }
 render();
}
function back(){
 if(reviewing){review();return}
 if(cursor>0){cursor--;render();return}
 if(step==='quiz'){step='profile';cursor=profileQuestions().length-1;render();return}
 welcome();
}
function review(){
 step='review';reviewing=false;
 show(`<div class="review"><p class="eyebrow">Balla DK · ${label()} · R.I.S.E.™</p><h1>Check your answers.</h1>
 <p>You can change any answer. Your scores are calculated on this device.</p>
 <div class="actions"><button class="btn primary" data-action="finish">See my result</button><button class="under" data-action="context">Edit my goal</button></div>
 ${questions.map((q,i)=>`<button class="review-row" data-index="${i}"><span>${escape(q.text)}<b>${escape(q.options.find(o=>o.key===answers[q.id])?.label||'I’m not sure')}</b></span><span>Edit</span></button>`).join('')}
 <button class="btn primary" data-action="finish">See my result</button></div>`);
}
let reportText='';
function saveReport(){
 const file=new Blob([reportText],{type:'text/plain;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='Balla-DK-RISE-'+profile.track+'.txt';
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
}
function directShare(track,score){
 if(!Number.isInteger(score))return '';
 const interest=track==='career'?'Joining Balla’s team':'Financial advice';
 return `<div class="contact-form rise-request rise-share">
 <form data-share-result autocomplete="off">
 <label>First name <span class="optional">(optional)</span><input data-first-name maxlength="50" autocomplete="given-name"></label>
 <div class="wa-preview">
 <div class="share-preview"><span>${interest}</span><strong>${score} / 100</strong></div>
 <p class="wa-recipient">WhatsApp draft for Balla DK</p>
 <p data-message></p>
 </div>
 <label class="consent"><input type="checkbox" autocomplete="off" required data-share-consent><span>I agree to open this draft in WhatsApp and share my score and chosen path with Balla DK if I send it.</span></label>
 <button type="submit" class="btn primary">
 <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.8a9 9 0 0 1-13 8.1L3 21l1.3-4.8A9 9 0 1 1 21 11.8Z"/><path d="M8.8 7.3q-2 1.2-.5 4.1 1.7 3.5 5.6 4.7 2.2.6 2.8-1.5l-2.6-1.3-.9 1a8 8 0 0 1-3.4-3.5l1-1Z"/></svg>
 Share my result on WhatsApp</button>
 <p class="wa-note">Check the draft, then tap <strong>Send</strong> in WhatsApp. Only then will Balla see your message and WhatsApp number. Your answers stay private.</p>
 </form></div>`;
}
function bindDirectShare(track,score){
 const form=box.querySelector('[data-share-result]');
 if(!form || !Number.isInteger(score))return;
 const name=form.querySelector('[data-first-name]');
 const consent=form.querySelector('[data-share-consent]');
 const preview=form.querySelector('[data-message]');
 const message=()=>{
   const first=name.value.trim().replace(/\s+/gu,' ');
   const ask=track==='career'?'I’m interested in joining your team. Could we talk about the role?':'I’d like financial advice. Can we discuss my next step?';
   return (first?'Hi Balla, I’m '+first+'. My':'Hi Balla, my')+' R.I.S.E.™ score is '+score+'/100. '+ask;
 };
 function refresh(){consent.checked=false;preview.textContent=message();}
 refresh();
 name.addEventListener('input',refresh);
 form.addEventListener('submit',event=>{
   event.preventDefault();
   if(preview.textContent!==message()){refresh();form.reportValidity();return;}
   if(!consent.checked||!form.reportValidity())return;
   const destination=help.split('?')[0];
   if(!/^https:\/\/wa\.me\/[1-9]\d{7,14}$/.test(destination))return;
   const link=document.createElement('a');
   link.href=destination+'?text='+encodeURIComponent(preview.textContent);
   link.target='_blank';
   link.rel='noopener noreferrer';
   link.click();
   consent.checked=false;
 });
}
function requestWhatsApp(track,score){
 if(location.protocol==='file:'||!Number.isInteger(score))return '';
 const purpose=track==='career'?'Join Balla’s team':'Financial advice';
 return `<details class="contact-form rise-request by-email" name="email-choice">
 <summary>Request a WhatsApp reply</summary>
 <p>Prefer Balla to contact you first? Leave a request in his private website inbox.</p>
 <div class="share-preview"><span>${purpose}</span><strong>${score} / 100</strong></div>
 <form data-wa-request data-path="${track}" data-score="${score}" autocomplete="on">
 <label>Your name<input name="name" required autocomplete="name" maxlength="80"></label>
 <label>WhatsApp number<input type="tel" name="phone" inputmode="tel" autocomplete="tel" placeholder="012 345 6789" required maxlength="40" aria-describedby="wa-help"></label>
 <small id="wa-help">Use your Malaysian mobile number or include your country code.</small>
 <input hidden tabindex="-1" autocomplete="off" name="website" aria-hidden="true">
 <label class="consent"><input type="checkbox" autocomplete="off" name="consent" required><span>I agree that Balla DK may store my name, number, score, path and referral channel for one WhatsApp reply. He may receive an email alert about this request. No marketing.</span></label>
 <a class="under" href="#privacy">Contact and privacy</a>
 <button class="btn primary" type="submit">Send my request</button>
 <p role="status"></p>
 </form></details>`;
}
function result(){
 const r=RISE.assess(profile,answers);
 step='result';
 const finance=profile.track==='financial';
 const goalName=goal[profile.track].find(([id])=>id===profile.goal)?.[1]||'Find a starting point';
 const extras=r.modules.map(m=>moduleTitles[m.module]+' · '+(m.eligible?m.answered+' of '+m.eligible+' applicable follow-ups answered':'No applicable follow-ups'));
 const moreChecks=[...r.alerts.slice(1),...r.guidance];
 const focus=r.alerts.length?'Check first':!r.complete?'Partial result':r.allStrong?'Review':'Focus first';
 const source=r.priority?focus+' · '+r.priorityName:r.priorityName;
 const financePrompts={R:'If one salary stopped, which household bill would need attention first?',I:'What’s left in a month without bonus or overtime?',S:'When will you need the money, and what might get in the way?',E:'Who knows where to find your family’s important records?'};
 const careerPrompts={R:'How would you manage the bills before your first commission?',I:'What would you need to confirm before accepting the role?',S:'Which conversation will you follow up on this week?',E:'Which skill could you help a new agent practise?'};
 const askYourself=(!r.complete&&!r.alerts.length)?'Which answer would be easiest to check today?':r.allStrong?'What is worth repeating over the next three months?':(finance?financePrompts:careerPrompts)[r.priority];
 const cash=['resources/cash-flow','Plan my next payday'];
 const extraIncome=['resources/income-growth','Check my income target'];
 const mentor=['blog/questions-to-ask-a-financial-mentor','Prepare questions for a financial mentor'];
 const join=['blog/questions-before-joining-a-financial-agency-in-malaysia','Read the questions to ask an agency'];
 const protect=['resources/insurance-gap','Estimate my family’s protection gap'];
 const retirement=['resources/retirement','Run a retirement estimate'];
 const estate=['resources/estate','Check assets and available cash'];
 const coaching=['blog/how-to-coach-a-sales-rep-after-a-difficult-call','Practise coaching after a tough call'];
 const scenario={cash_crisis:cash,debt_arrears:cash,fragile_buffer:cash,dependent_cover:protect,
  coverage_gap:protect,investing_essential:cash,investing_strain:cash,concentration:mentor,
  business_feasibility:extraIncome,career_arrears:cash,switch_runway:cash,sales_authorisation:join,
  client_training:join,unverified_earnings:join,business_continuity:coaching,weak_business_model:join};
 const byGoal={security:protect,investing:['resources/investment','Compare investment scenarios'],income:cash,
   property:protect,business:mentor,legacy:retirement,other:['resources','Explore the calculators']};
 const target=finance?byGoal[profile.goal]||byGoal.other:profile.goal==='leadership'?coaching:join;
 const byPillar=finance?{R:r.reasons[0]?.id==='f_r4'?protect:cash,I:extraIncome,
  S:profile.goal==='investing'?byGoal.investing:mentor,E:r.reasons[0]?.id==='f_e1'?retirement:estate}:
  {R:cash,I:join,S:join,E:coaching};
 const [path,action]=scenario[r.alerts[0]?.id]||(!r.priority||r.allStrong?target:byPillar[r.priority]);
 const note=!r.complete?'A few more answers are needed for an overall score.':r.alerts.length?
  'Your core score reflects the 15 main questions. Your first check takes priority over that number.':
  'Your core score combines the four areas. Follow-ups guide the next step without changing the score.';
 const today=new Date().toLocaleDateString('en-MY',{day:'numeric',month:'short',year:'numeric'});
 const ordered=items=>items.map((x,i)=>(i+1)+'. '+x);
 reportText=['Balla DK | R.I.S.E.™ Scorecard',label()+' · '+today+' · Method '+r.version,'Goal · '+goalName,'',
  source,r.headline,r.priorityReason,'','Core score · '+(r.overall===null?'Partial':r.overall+' / 100'),
  ...Object.values(r.byPillar).map(p=>p.name+' · '+(p.score??'More answers needed')),
  r.confidence+'% of weighted core questions covered',note,...extras,'','Three things to do next',...ordered(r.steps),
  '','A question to take with you',askYourself,...moreChecks.flatMap(a=>['',a.title,a.reason,...ordered(a.steps)]),
  '',action,(document.querySelector('link[rel="canonical"]')?.href?.split('/scorecard/')[0]||location.origin||'')+'/'+path+'/', '',r.disclaimer].join('\n');
 const internal=slug=>location.protocol==='file:'?'../'+slug+'/index.html':'/'+slug+'/'+(channel==='direct'?'':'?utm_source='+channel);
 const request=directShare(profile.track,r.overall);
 const draft='Hi Balla, I’ve taken the '+(finance?'financial':'career')+' R.I.S.E.™ Scorecard.';
 const ask=finance?' Can we discuss my next step?':' Could we talk about joining your team?';
 const url=include=>help.split('?')[0]+'?text='+encodeURIComponent(draft+(include?' My priority is '+r.priorityName+'.':'')+ask);
 show(`<div class="results">
 <header class="report-mast"><strong>Balla DK &nbsp; / &nbsp; R.I.S.E.™ Scorecard</strong><span>${label()} &nbsp; · &nbsp; ${today}</span></header>
 <div class="snapshot"><div><p class="eyebrow">${escape(source)}</p>
 <h1>${escape(r.headline)}</h1><p>${escape(r.priorityReason)}</p>
 <p class="small">${note}</p></div>
 <div class="totals"><div class="overall"><span>Core score</span><b>${r.overall===null?'Partial':r.overall+' / 100'}</b></div>
 ${Object.values(r.byPillar).map(p=>`<div class="barline"><span>${p.name}</span>${p.score===null?'<small>More answers needed</small>':`<meter min="0" max="100" value="${p.score}" aria-label="${p.name} score"></meter><b>${p.score}</b>`}</div>`).join('')}
 <div class="small">${r.confidence}% of weighted core questions covered${extras.map(t=>`<div>${escape(t)}</div>`).join('')}</div></div></div>
 <div class="two"><div><h2>Three things to do next</h2><ol class="my-steps">${r.steps.map(s=>`<li><label><input type="checkbox" autocomplete="off"><span>${escape(s)}</span></label></li>`).join('')}</ol>
 <p class="reflect"><strong>A question to take with you</strong>${escape(askYourself)}</p>
 ${r.reasons.length?`<details class="reason"><summary>What shaped this result?</summary>${r.reasons.map(a=>`<p>${escape(a.question)}<br><strong>${escape(a.response)}</strong></p>`).join('')}</details>`:''}
 ${moreChecks.map(a=>`<details class="reason extra"><summary>${escape(a.title)}</summary><p>${escape(a.reason)}</p><ol>${a.steps.map(step=>`<li>${escape(step)}</li>`).join('')}</ol></details>`).join('')}
 <p><a class="under" target="_blank" rel="noopener noreferrer" href="${internal(path)}">${action}</a></p>
 </div><div class="result-contact">
 <h2>${finance?'Shall we go through it together?':'Curious about a week at Astra?'}</h2>
 <p>${finance?'I can help you decide which part to sort out first.':'Let’s talk about training, appointments and how commission works.'}</p>
 ${request}
 ${requestWhatsApp(profile.track,r.overall)}
 <div class="no-score">
 <p>${request?'Prefer to chat without sharing your score?':'Send a message without your score.'}</p>
 ${r.priority&&!r.allStrong&&r.complete?`<label class="include-priority"><input type="checkbox" autocomplete="off">Include “${escape(r.priorityName)}” in my WhatsApp draft</label>`:''}
 <a class="btn secondary" data-draft href="${url(false)}" target="_blank" rel="noopener noreferrer">Open WhatsApp chat</a></div>
 ${leadForm(profile.track,'rise')}<a data-path="${profile.track}" href="${internal(profile.track)}" class="under" target="_blank" rel="noopener noreferrer">${finance?'Explore financial guidance':'Explore joining my team'}</a>
 </div></div>
 <p class="small">${escape(r.disclaimer)} · Method ${escape(r.version)}</p>
 <div class="actions result-actions"><button class="btn primary" data-action="save">Download my results</button><button class="btn secondary" data-action="print">Print or save PDF</button><button class="under" data-action="review">Review answers</button><button class="under" data-action="startover">Retake Scorecard</button><a class="under" href="/">Back home</a></div></div>`);
 bindDirectShare(profile.track,r.overall);
 const include=box.querySelector('.include-priority input');
 if(include){
   const link=box.querySelector('[data-draft]');
   include.addEventListener('change',()=>{link.href=url(include.checked)});
 }
}
const actions={save:saveReport,back,review,finish:result,startover:welcome,print:()=>window.print(),context:()=>{step='profile';cursor=0;render()}};
box.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b||b.disabled)return;
 const d=b.dataset;
 if(d.track)reset(d.track);
 else if(d.key)choose(d.key);
 else if(d.index!==undefined){cursor=Number(d.index);step='quiz';reviewing=true;render()}
 else if(d.action)actions[d.action]?.();
});
if(['financial','career'].includes(initial)&&location.hash!=='#privacy')reset(initial);
})();
