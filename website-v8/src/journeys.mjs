import RISE from './score-engine.js';
import {tag,score,talk} from './shared.mjs';

const growth=[
 ['Start','Restore','Can I manage the change?', 'Bring a month of household commitments. Work out how long you could manage if your first commission takes longer than expected.', 'List the training, approvals and costs for the role you’re considering.', 'We’ll look at your schedule together and practise opening a conversation with a family.'],
 ['Develop','Income','What do I say at an appointment?', 'A parent says, “My company already covers me.” How would you find out what they have and what they’re worried about?', 'Ask, listen, then explain in plain language what you heard. Check that you got it right.', 'We’ll try the conversation twice. The second time, change just one question and see what you learn.'],
 ['Grow','Sustain','How do I keep a good week going?', 'Picture a full diary this week and an empty one next week. Where did the appointments come from? Which clients are waiting for a reply?', 'Set aside time for existing clients, new conversations and the follow-ups you promised.', 'We’ll review a week together, pick one habit to repeat and decide how to check whether it helped.'],
 ['Lead','Empire','Can my team run the meeting without me?', 'A new agent has had a difficult call. You could take over, or you could help them work out what to say next.', 'Give a team member part of the weekly meeting to lead. Agree on what the team should learn.', 'I’ll show you how I share the agenda, let the leader run their part and give feedback afterwards.']
];

export const careerPath=()=>`<section id="career-path" class="wrap pad pathway">
 <div class="journey-heading">${tag('Agency careers · R.I.S.E.™')}<h2>Start. Develop. <em>Grow. Lead.</em></h2>
 <p>Joining an agency is one decision. Who will help you after you join? Here’s how I’d work with you at each stage.</p></div>
 <div class="growth" data-selector>
 <div class="growth-rail" aria-label="Explore career stages" role="group">
 ${growth.map(([action,pillar],i)=>`<button type="button" data-pick aria-pressed="${i===0}" aria-controls="stage-${i}"><small>0${i+1}</small><strong>${action}</strong><span>${pillar}</span></button>`).join('')}
 </div>
 <div class="growth-reading" aria-live="polite">${growth.map(([action,pillar,title,scene,practice,coach],i)=>`<section id="stage-${i}" ${i?'hidden':''}>
 ${tag(pillar+' · '+action)}<h3>${title}</h3><p>${scene}</p>
 <dl><dt>What you’ll practise</dt><dd>${practice}</dd><dt>How I’ll coach you</dt><dd>${coach}</dd></dl>
 ${talk('the '+action+' stage of your agency career path','Ask me about this stage','chat')}</section>`).join('')}</div></div>
 <details class="week"><summary>What might a week at Astra look like?</summary>
 <p><strong>Monday</strong> &nbsp; Check who is waiting for a call. Set aside time for client reviews and team training.</p>
 <p><strong>Midweek</strong> &nbsp; Practise a conversation with a mentor. Once authorised, meet clients, document their questions and agree on follow-ups.</p>
 <p><strong>Friday</strong> &nbsp; Look at the promises you made. Have you kept them? Pick one conversation you want feedback on.</p>
 <p class="small">An example week. Your appointments, responsibilities and training depend on your role.</p></details></section>`;

const meetings=[
 ['Start with one question','“If something happens to me, can my family keep the house?” That’s enough for a first WhatsApp. Leave out your IC number, bank statements and policy documents.'],
 ['Work through the numbers','If you’ve done the Scorecard, tell me which part stood out. Otherwise, we’ll start with what comes in, what goes out and who depends on you.'],
 ['Understand your options','If we discuss a product, ask me what it covers, what it leaves out, how much it costs and how I’m paid. We can also look at what you already have.'],
 ['Take it home','Talk it through with your family. If you want to continue, we’ll agree on what to review and when to get in touch.']
];
export const conversation=()=>`<section class="wrap pad conversation" id="first-chat"><div>${tag('Your first conversation')}<h2>What happens when <em>we talk?</em></h2>${talk('a question about my family finances','Ask me on WhatsApp','primary')}</div>
 <ol>${meetings.map(([title,p],i)=>`<li><span>0${i+1}</span><div><h3>${title}</h3><p>${p}</p></div></li>`).join('')}</ol></section>`;

// Illustrative profiles pass through the same assessment as a visitor. No records are created.
export const cases=[
 {profile:{track:'financial',goal:'security',role:'employee',dependants:'yes'},answers:{
 f_r1:'usually',f_r2:'one_two',f_r3:'tight',f_r4:'unsure',f_i1:'stable_one',f_i2:'modest_surplus',f_i3:'some',f_i4:'some',f_s1:'mostly',f_s2:'some',f_s3:'mostly',f_s4:'basic',f_e1:'partial',f_e2:'partial',f_e3:'some'
 },context:'A parent has a steady salary and a medical card, but hasn’t checked what the family could count on if that salary stopped.'},
 {profile:{track:'career',goal:'leadership',role:'insurance_agent',switchIntent:'no'},answers:{
 c_r1:'three_five',c_r2:'manageable',c_r3:'mostly',c_r4:'partial',c_i1:'strong',c_i2:'moderate',c_i3:'options',c_i4:'mostly',c_s1:'ad_hoc',c_s2:'rare',c_s3:'rarely',c_s4:'fragile',c_e1:'some',c_e2:'partial',c_e3:'informal',c_m_authorisation:'registered',c_m_clientfit:'trained'
 },context:'An experienced agent knows how to handle a client meeting. The part that slips is making time to follow up every week.'}
];
export function examples(){
 return `<section id="scorecard" class="example"><div class="wrap pad demo" data-selector>
 <div class="demo-title">${tag('Free R.I.S.E.™ Scorecard')}<h2>Which step <em>comes first?</em></h2>
 <p>See what a report looks like before you start. Choose an example below.</p>
 <div role="group" aria-label="Example report" class="switch">
 <button data-pick aria-pressed="true" aria-controls="example-financial">Financial health</button><button data-pick aria-pressed="false" aria-controls="example-career">Career growth</button>
 </div>
 <p class="small">15 core questions, plus relevant follow-ups. Allow 4–7 minutes. Save your own results without signing up.</p></div>
 <div aria-live="polite" class="reports">${cases.map(({profile,answers,context},i)=>{
 const r=RISE.assess(profile,answers);
 return `<section class="example-sheet" id="example-${profile.track}" ${i?'hidden':''}>
 <div class="report-heading"><div>${tag('Example report · '+(i?'Career':'Financial'))}<h3>${r.priorityName} first</h3></div>
 <div class="ring" style="--arc:${r.overall}%"><strong>${r.overall}</strong><small>/100</small></div></div>
 <p>${context}</p><div class="report-bars">${Object.values(r.byPillar).map(p=>`<div class="barline"><span>${p.name}</span><meter min="0" max="100" value="${p.score}" aria-label="${p.name} score"></meter><b>${p.score}</b></div>`).join('')}</div>
 <p class="first-move"><strong>First action</strong> ${r.steps[0]}</p>
 <details><summary>See the next two actions</summary><ol start="2">${r.steps.slice(1).map(s=>`<li>${s}</li>`).join('')}</ol></details>
 ${score(profile.track,i?'Start my career Scorecard':'Start my financial Scorecard')}</section>`
 }).join('')}</div>
 </div></section>`;
}
