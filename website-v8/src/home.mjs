import {gallery} from './gallery.mjs';
import {examples} from './journeys.mjs';
import {score,talk,button,more,tag,socials,faq} from './shared.mjs';
import {icon,financialIcon,signature,aureole} from './graphics.mjs';
import {framework} from './roadmap.mjs';
import {picks} from './blog.mjs';
import {phone} from './config.mjs';

const awardData=[
 ['2025','Chief Agency Manager (Whole Group) Champion','Agency Builder · 2nd runner-up','Chairman Gold Award · MEGA Agency · 2026 Suisse Club'],
 ['2024','Chief Agency Manager (Whole Group) Champion','Agency Builder · Champion','Chairman Gold Award · MEGA Agency · Suisse Club'],
 ['2023','Agency Builder Champion','Chief Agency Manager (Whole Group) · 2nd runner-up','3 Million Dollar Agency · Suisse Club']
];
const archive=()=>`<section id="awards" class="recognition"><div class="wrap"><div>${tag('Zurich Malaysia · Nite of the Stars')}<h2>Astra Group’s <em>achievements</em></h2></div>
 <div class="years">${awardData.map(([year,title,place,other])=>`<details name="recognition"><summary><span>${year}</span><b>${title}</b>${icon('plus')}</summary><p>${place}<br>${other}</p><a href="${year==='2023'?'https://www.youtube.com/watch?v=EGebyaJ3JoU':'https://champions.zurich.com.my/'+year+'/nite-of-the-stars/astra-group/'}" class="under" target="_blank" rel="noopener noreferrer">${year==='2023'?'Watch Zurich’s 2023 Astra Group video':'View Zurich’s '+year+' record'}</a></details>`).join('')}</div></div></section>`;
const profile=()=>`<section class="wrap pad biography" id="balla">
 <div class="portrait"><img loading="lazy" src="/assets/portrait-financial.jpg" alt="Balla DK seated in his office" width="720" height="1080">${signature}</div>
 <div>${tag('Meet Balla DK · Johor, Malaysia')}<h2>I started in sales. <em>Now I grow people.</em></h2>
 <p>I’m Ballamurugan Deivakumaran. Most people call me Balla DK. I’m the founder and CEO of Astra Group PLT and a Chief Agency Manager with Zurich Life Insurance Malaysia.</p>
 <p>I started in pharmaceutical sales. After 15 years in corporate life, I left my role as Agency Development Head to build Astra Group. I also run a preschool business. So when you tell me it’s tough to juggle payroll, school fees and the housing loan, I understand.</p>
 <p>I built R.I.S.E.™ for the months when school fees, car insurance and your savings goal all compete for the same ringgit. Which one first? My test for a good plan is simple. Can you go home and explain it to your family in your own words? That’s what I teach my agents, too.</p>
 <details class="more-bio"><summary>How I learnt to let my team lead ${icon('plus')}</summary>
 <p>When I started Astra, I did the paperwork, coached the agents and ran the weekly training. Everything came back to me. Then I started sending the agenda on WhatsApp and giving each leader a part of the meeting to run.</p>
 <p>Afterwards, we’d sit down and talk about what went well and what to change. That’s still how I like to coach. You get a chance to try, someone to guide you and eventually a team of your own to guide.</p></details>
 <div class="credentials"><a href="https://www.fpam.org.my/cfp-members-list/" target="_blank" rel="noopener noreferrer">Certified Financial Planner · FPAM</a><span>MBA · University of Sunderland</span></div>
 ${talk('where I should start','Have a chat with me','primary')}${socials()}</div></section>`;
const tools=[
 ['insurance-gap','Is my life cover enough?','See what your family might still need after existing cover and savings.'],
 ['cash-flow','What’s left before payday?','Include road tax, school costs and festive spending. Find out how long it could take to build a buffer.'],
 ['income-growth','How much extra do I need to earn?','See what a side job would have to pay after costs, with the hours you have.'],
 ['investment','What could RM10,000 grow to?','Compare three return scenarios over the same period.'],
 ['education','How much for university?','Work out a monthly amount or a lump sum to put aside today.'],
 ['retirement','Will my savings last?','Compare what you may have with what you expect to spend.'],
 ['estate','What will my family have access to?','Look at what you own, debts and cash for immediate expenses.']
];
const resources=()=>`<section class="tool-links wrap pad"><div>${tag('Free calculators')}<h2>Let’s put a figure <em>to it.</em></h2><p>Start with one question about your household. Use the example or try your own figures in ringgit. You can save your result without signing up.</p>${more('/resources/','See all calculators')}</div><div>${tools.map(([slug,title,copy])=>`<a href="/resources/${slug}/"><span class="fin-seal">${financialIcon(slug)}</span><div><h3>${title}</h3><p>${copy}</p></div></a>`).join('')}</div></section>`;
const speaking=()=>`<section class="events" id="speaking"><div class="wrap"><div class="speaker-art"><img loading="lazy" src="/assets/portrait-career.jpg" width="720" height="1080" alt="Balla DK, speaker and agency mentor"></div>
 <div>${tag('Speaking & corporate training')}<h2>Bring me in for <em>your next session.</em></h2>
 <p>As a boy, I watched my father speak at conferences. Years later, I found myself on stage at the Zurich Nationwide Sales Conference. <a class="under" href="https://www.tiktok.com/@balla.dk/video/7321237832612269314" target="_blank" rel="noopener noreferrer">Watch my story</a></p><p>Planning a company town hall, an agency kick-off or a campus workshop? Give me one challenge your people are facing. We’ll build the session around it.</p>
 <ul><li>Managing your monthly commitments on a Malaysian salary</li><li>Asking better questions in a client meeting</li><li>Coaching a sales team beyond the monthly target</li></ul>
 <p>For a campus workshop, I might put this to the room. “You’ve got RM300 left until the end of the month. Your motorbike needs repairs. What do you do first?” Then we work it out together.</p>
 <form id="invitation" target="_blank" rel="noopener noreferrer" action="https://wa.me/${phone}" method="get">
 <label>What are you planning?<select name="text"><option value="Hi Balla, I’d like to invite you for a corporate training session.">Corporate training</option><option value="Hi Balla, I’m organising a speaking engagement.">Conference or keynote</option><option value="Hi Balla, I’d like to invite you for an agency workshop.">Agency workshop</option><option value="Hi Balla, I’m planning a campus programme.">Campus programme</option></select></label>
 <button class="btn primary">${icon('whatsapp')} Invite me on WhatsApp</button></form>
 <p class="small">Include your preferred date, location and audience size when you message me.</p>
 </div></div></section>`;
const questions=[
 ['How do I know which R.I.S.E.™ step to take first?','Start with the question keeping you up. The Scorecard looks at your answers across all four areas and flags anything that may need attention first. You can review the answers behind your result.'],
 ['Can I speak to you first?','Of course. WhatsApp me the one thing you want to sort out. It’s fine if you don’t have all the figures yet. Please leave out your IC number, policy documents and bank details.'],
 ['I already have an agent. Can I still use the tools?','Yes. Try the calculators and take your questions back to your agent. If you’d like to talk them through with me, you’re welcome to get in touch.'],
 ['Is the R.I.S.E.™ Scorecard free?','Yes. See your result straight away and save a copy on your device. If you’d like help, request one WhatsApp follow-up with your score, send me a message yourself or ask for an email reply. You decide whether to include a detailed report. A checklist request never includes your answers.'],
 ['I already work as an agent. Is this useful for me?','Yes. Choose the career Scorecard and select leadership. Think about how you coach people, organise follow-ups and keep things running when you’re away.'],
 ['Can I check my finances and explore joining your team?','Yes. Start with whichever question is on your mind today. Save your result, then take the other Scorecard if you’d like to explore both.']
];
export const home=()=>`<section class="cover"><div class="wrap">
 <div class="cover-copy">${tag('Financial mentor · Entrepreneur · Leadership coach')}
 <h1>Know where you stand.<br><em>Build what comes next.</em></h1>
 <p class="lead">I’m <strong>Balla DK.</strong> I help Malaysian families decide what to do with their next ringgit. I also coach people building a career in life insurance and unit trust.</p>
 <div class="actions">${button('/financial/',icon('shield')+'Plan my finances')}${button('/career/',icon('case')+'Join my team','secondary')}</div>
 <div class="cover-start">${more('/scorecard/','Take the free R.I.S.E.™ Scorecard')}<span>4–7 min · No sign-up</span></div></div>
 <div class="cover-art">${aureole}<img src="/assets/portrait-hero.jpg" alt="Balla DK, founder and CEO of Astra Group" width="720" height="1080" fetchpriority="high">${signature}</div>
 </div></section>${proof()}${framework()}${examples()}${profile()}${archive()}${resources()}${gallery()}${speaking()}${picks(undefined,'Let’s talk over kopi.')}<div class="pale">${faq(questions)}</div>`;
const proof=()=>`<aside class="proof" aria-label="About Balla and Astra Group"><div class="wrap">
 <a href="#balla">${icon('shield')}<span>Certified Financial Planner<small>Financial Planning Association of Malaysia</small></span></a>
 <a href="#balla">${icon('case')}<span>Founder &amp; CEO<small>Astra Group PLT · Johor, Malaysia</small></span></a>
 <a href="#awards">${icon('award')}<span>Zurich Malaysia · 2024 &amp; 2025<small>Astra Group · Chief Agency Manager (Whole Group) Champion</small></span></a>
 </div></aside>`;
