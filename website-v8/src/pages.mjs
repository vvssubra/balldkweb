import {careerPath,conversation} from './journeys.mjs';
import {score,talk,more,tag,faq,band} from './shared.mjs';
import {icon,financialIcon} from './graphics.mjs';
import {blog,article,posts} from './blog.mjs';
import {contact} from './config.mjs';
const portraits={hero:'Balla DK smiling in a navy suit',about:'Balla DK in a navy suit and tie',career:'Balla DK looking over his shoulder',financial:'Balla DK seated in his office'};
const photo=(id,lazy=false)=>`<img src="/assets/portrait-${id}.jpg" alt="${portraits[id]}" width="720" height="1080" ${lazy?'loading="lazy"':'fetchpriority="high"'}>`;
import {home} from './home.mjs';
import {resourcePages} from './resources.mjs';
const financial={
 name:'Financial guidance',image:'about',
 title:'Gaji masuk.<br><em>Duit pergi mana?</em>',
 intro:'Even on RM10,000 a month, it can feel like every ringgit is spoken for. The housing loan, the car, your parents’ allowance, the kids’ fees. By the time you’ve paid everyone else, how much is left for you? Let’s go through one month together and decide what to tackle first.',
 ask:'my financial priorities',label:'Check my finances',
 section:'What would you like to sort out first?',tag:'Five financial priorities',
 choices:[
 ['Family protection','“I’ve got a medical card already. Enough or not?” Start with two questions. Who pays the hospital bill? And who covers the home loan and the children’s expenses if you’re no longer around? For example, if the family would be short RM2,000 a month, that’s RM24,000 for one year. Check your existing benefits before counting any gap.','reviewing family protection and insurance'],
 ['Cash flow and savings','Road tax, school uniforms, balik kampung. How much should you put aside on payday for the bills that don’t come every month? Work out what’s left and when you could reach your savings target.','my monthly cash flow'],
 ['Growing your income','“Kalau OT kurang, cukup tak?” Look at a month without overtime or bonus. Work out how much extra you’d need to bring home. Then see what the work would have to pay per hour after petrol, fees and other costs.','managing variable income and exploring ways to earn more'],
 ['Investing and retirement','Your EPF statement shows a lump sum. How much would you need every month after you stop working? Let’s put the two figures side by side and talk through the risks and costs of your options.','investment education and retirement planning'],
 ['Legacy and succession','Who would know where to start if you couldn’t manage things tomorrow? We can identify missing records and the questions to take to the relevant legal or estate professional.','organising my legacy plans']
 ],
 questions:[
 ['Do I need a lot of savings to start?', 'No. If the month is already tight, start there. Bring one commitment you’re finding hard to manage and we can talk through it.'],
 ['What should I prepare?','Tell me what you want to change and when. If you have several concerns, we can decide together which to discuss first. Please don’t send identity documents or account details on WhatsApp.'],
 ['Can we meet online?', 'Ask for an online conversation in your message and include a time that works for you. We’ll confirm the format and timing together.'],
 ['How much does a consultation cost?', 'The Scorecard is free. For other services, let’s confirm the scope, time needed, fees and any commissions before you agree to proceed.'],
 ['Will I have to buy something?', 'No. You can ask questions, take the next steps away to consider and decide whether a further review would help. The Scorecard does not select products.']
 ]
};
const career={
 name:'Join my team',image:'career',title:'Thinking of<br><em>joining my team?</em>',
 intro:'Before you hand in your resignation, let’s look at an ordinary week at Astra Group. Where would you find clients? What would training cost you? And if commission comes in late, can you still cover the car instalment and the bills at home?',
 ask:'joining your agency team',label:'Check my career readiness',
 section:'Where could you start?',tag:'Explore the work',
 choices:[
 ['Life insurance','A parent asks, “My company gives me cover. Why do I need my own?” We’ll practise the questions to ask before discussing a policy, and go through the training and approvals you need.','joining your life insurance team'],
 ['Unit trust','Learn to ask about time horizons and explain risk, fees and the possibility of loss. Let’s discuss what registration, supervision and ongoing client service involve.','becoming a unit trust consultant'],
 ['Career change or second income','Could this fit around the work you already do? Bring your schedule and we’ll compare time for training, prospecting and client meetings with your current commitments.','exploring a career change or second income'],
 ['Leadership and business','You can hit your own target. Can you teach a new agent how to get their first appointment? Bring a real example. We’ll work through how you’d coach them.','agency leadership and business mentoring']
 ],
 questions:[
 ['I’m already an agent. Can we talk about leadership?', 'Yes. Bring an example of a team member who is stuck. We can discuss how you coach them now and what you’d like them to handle on their own.'],
 ['Do I need experience or a licence?', 'You can start by asking questions. Training, exams, registration and authorisation depend on the role. We’ll check what applies before you advise clients or sell anything.'],
 ['What would I do each day?', 'A typical week can include meeting people, preparing for appointments, checking in with clients, training and reviewing your activity. We can map out a week around your existing responsibilities.'],
 ['Is there a fixed salary?', 'Agency income can be commission-based and can vary. Ask for written compensation terms, payment timing, what happens after cancellations and any ongoing costs. Don’t count on a fixed salary unless it’s in your agreement.'],
 ['Can I start part-time?', 'That depends on the appointment terms, your existing employment and your availability. Let’s go through these before discussing a start date.'],
 ['What are the start-up costs and training commitments?', 'They vary by pathway. Ask me for a breakdown of any examination, registration and recurring costs, plus the training schedule and mentoring available for the role.']
 ]
};
const priorities=[
 ['Restore','/resources/insurance-gap/','Estimate my protection gap'],
 ['Restore','/resources/cash-flow/','Plan my next payday'],
 ['Income','/resources/income-growth/','Check my income target'],
 ['Sustain','/resources/retirement/','Estimate my retirement needs'],
 ['Empire','/resources/estate/','Check my estate and available cash']
];
function pathPage(track){
 const agent=track==='career',d=agent?career:financial;
 return `<section class="path-hero ${agent?'agency-path':'family-path'}"><div class="wrap service"><div class="path-copy">${tag(d.name)}<h1>${d.title}</h1><p class="lead">${d.intro}</p>
 <div class="actions">${score(track,d.label)}${talk(d.ask,agent?'Ask about joining':'Talk to Balla','secondary')}</div>
 <a class="under jump" href="${agent?'#career-path':'#first-chat'}">${agent?'See how I mentor agents':'What happens when we talk?'}</a>
 <p class="small">${agent?'Training and approvals depend on the role. Income can vary.':'Free Scorecard · 4–7 minutes · No sign-up'}</p></div>
 <div class="path-portrait">${agent?photo(d.image):'<div class="sun" aria-hidden="true"></div><img src="/assets/balla-financial.webp" alt="Balla DK, financial mentor" width="1312" height="1199" fetchpriority="high">'}</div></div></section>
 ${agent?'':`<nav aria-label="Financial shortcuts" class="quick-tools"><div class="wrap">${[['insurance-gap','Check my cover'],['investment','Invest my savings'],['education','Plan for university'],['retirement','Plan my retirement'],['estate','Organise my estate']].map(([path,label])=>`<a href="/resources/${path}/">${financialIcon(path)}<span>${label}</span></a>`).join('')}</div></nav>`}
 <section class="pale" id="build"><div class="wrap pad two"><div>${tag(d.tag)}<h2>${d.section}</h2>
 <p class="journey-note">${agent?'You may be exploring a change, looking for a second income or already leading a team. Pick the conversation that fits where you are today.':'Sometimes two things feel equally urgent. Pick the one that’s been on your mind this week.'}</p>
 ${agent?more('/blog/questions-before-joining-a-financial-agency-in-malaysia/','What to ask before joining'):more('/resources/','Explore all seven calculators')}</div>
 <div class="questions choices">${d.choices.map(([title,p,sub],i)=>`<details name="topics"><summary>${title}${icon('plus')}</summary>${agent?'':tag('R.I.S.E.™ · '+priorities[i][0])}<p>${p}</p><div class="topic-actions">${agent?(i===2?more('/resources/income-growth/','Check my side income target'):''):more(priorities[i][1],priorities[i][2])+(i===3?more('/resources/investment/','Compare investment scenarios'):'')}${talk(sub,'Ask about this','chat')}</div></details>`).join('')}</div></div></section>
 ${agent?careerPath():conversation()}${band(track)}${faq(d.questions,d.ask)}`;
}
const privacy=`<details id="privacy"><summary>Contact and privacy ${icon('plus')}</summary>
<p>Optional analytics count visits by browser tab, pages, referral channels and button taps for up to 180 days. We remember your choice on this device. With permission, the site uses a random tab ID that resets after 30 minutes of inactivity or at midnight in Malaysia. Choose Analytics settings in the footer to change your preference. This feature excludes your name, contact details, answers and score. Comments use your chosen display name and appear only after approval. Please keep private details out of comments. Event sign-ups are for attendance only.</p>
<p lang="ms">Analitik pilihan mengira lawatan mengikut tab, halaman, sumber rujukan dan klik sehingga 180 hari. Pilihan anda disimpan pada peranti ini. ID tab rawak ditetapkan semula selepas 30 minit tanpa aktiviti atau pada tengah malam di Malaysia. Anda boleh mengubah pilihan di bahagian bawah laman. Analitik tidak mengandungi nama, butiran hubungan, jawapan atau skor anda. Nama paparan dan komen hanya disiarkan selepas kelulusan. Jangan kongsi maklumat peribadi dalam komen. Pendaftaran acara hanya untuk urusan kehadiran.</p>
<p>You can use the tools privately. If you request a checklist or personal reply, Balla DK records your name, contact details, topic, referral channel, time and permission for that request. Authorised team members can help with the request. You won’t join a marketing list.</p>
<p>WhatsApp opens a draft with your score, chosen path and optional name. You decide whether to send it through WhatsApp (Meta). A direct chat creates no website record. The separate WhatsApp callback form saves your name, phone number, path and score for one reply. Balla may receive an email alert. Resend handles email delivery when connected.</p>
<p>Only if you tick the extra box when asking for a personal reply will the website save your detailed scorecard answers and result or calculator figures and result. Only Balla can open that report in Studio. A daily clean-up removes reports once they’re 90 days old. Checklists never include a report. Email <a href="mailto:info@balladk.com">info@balladk.com</a> to view, correct or delete your data or withdraw permission.</p>
<p lang="ms">Anda boleh menggunakan alat ini secara peribadi. Jika anda meminta senarai semak atau balasan, Balla DK merekodkan nama, butiran hubungan, topik, saluran rujukan, masa dan persetujuan anda untuk permintaan tersebut. Ahli pasukan yang diberi kuasa boleh membantu menguruskan permintaan anda. Anda tidak akan didaftarkan untuk pemasaran.</p>
<p lang="ms">Draf WhatsApp (Meta) mengandungi skor, laluan pilihan dan nama jika diisi. Anda memilih sama ada hendak menghantarnya. Laman ini tidak merekodkan sembang terus. Borang permintaan balasan WhatsApp yang berasingan menyimpan nama, telefon, laluan dan skor untuk satu balasan. Balla mungkin menerima makluman e-mel. Resend mengurus penghantaran e-mel apabila disambungkan.</p>
<p lang="ms">Hanya jika anda menandakan kotak tambahan semasa meminta balasan peribadi, jawapan dan keputusan kad skor atau angka dan keputusan kalkulator akan disimpan. Hanya Balla boleh membuka laporan itu di Studio. Proses harian memadamkan laporan yang berusia 90 hari atau lebih. Senarai semak tidak mengandungi laporan. E-mel info@balladk.com untuk akses, pembetulan, pemadaman atau penarikan balik persetujuan.</p>${talk('my contact information','Contact Balla','chat')}</details>`;
function assessment(){
 return `<section class="assessment" data-phone="${contact('my R.I.S.E.™ results')}"><div class="wrap">
 <div id="assessment"><div class="welcome"><div>${tag('Balla DK · R.I.S.E.™ Scorecard')}
 <h1>What’s on <em>your mind?</em></h1><p class="lead">If we sat down for kopi today, what would you want to sort out first? Pick one path. You’ll see what needs attention, why it matters and three practical steps to take home.</p>
 <p class="time">${icon('clock')} Free · 4–7 minutes · No sign-up</p><a class="under" href="/#scorecard" target="_blank" rel="noopener">See an example report</a></div>
 <div class="track-grid">${['financial','career'].map((id,i)=>`<button data-track="${id}">${icon(i?'case':'shield')}<span><strong>${i?'Career growth':'Financial health'}</strong>${i?'See where to start as a new agent, career switcher or team leader.':'See what needs attention at home, from family protection to retirement.'}</span></button>`).join('')}
 <p>15 core questions, plus follow-ups that fit your goal. Your answers stay private unless you choose to share your report.</p></div></div></div>
 <noscript>Please enable JavaScript for the Scorecard or ${more(contact(),'message Balla')}.</noscript>
 <div class="sc-info">${privacy}<details><summary>How scoring works ${icon('plus')}</summary><p>Balla DK’s R.I.S.E.™ Scorecard is an educational self-assessment. Each of the 15 core answers has a weight. The core score measures your responses across four areas. It isn’t a credit rating or a hiring decision. Financial weights are Restore 30%, Income 25%, Sustain 25% and Empire 20%. Career weights are 20%, 30%, 25% and 25%. A pillar needs at least two answers covering 60% of its eligible weight. An overall score needs all four pillars and 70% total coverage.</p><p>Skipped questions don’t count as zero. A tie goes to the earlier R.I.S.E.™ pillar. Follow-ups don’t add points. They can flag something to check before the lowest-scoring area, such as how to meet household commitments during a career change. The result doesn’t predict income, decide eligibility or recommend a product.</p></details></div>
 </div></section>`;
}
export const pages = [
 ['/','Balla DK | Financial Mentor, Entrepreneur & Leadership Coach','Plan for your family or explore an agency career in Malaysia with Balla DK. Take the free R.I.S.E.™ Scorecard and choose what to work on next.',home,'portrait-hero.jpg'],
 ['/financial/','Financial Guidance in Malaysia | Balla DK','Talk through family protection, cash flow, investing and retirement or legacy planning. Find your priorities with Balla DK’s free financial Scorecard.',()=>pathPage('financial'),'balla-financial.webp'],
 ['/career/','Life Insurance & Unit Trust Careers in Malaysia | Balla DK','Explore what agency work involves, how mentoring works, and what to ask about training, income and costs before joining Balla DK’s team.',()=>pathPage('career'),'portrait-career.jpg'],
 ['/scorecard/','Free R.I.S.E.™ Scorecard | Balla DK','Get a personal snapshot across Restore, Income, Sustain and Empire. Choose finances or career readiness and see three next steps without signing up.',assessment,'portrait-financial.jpg'],
 ['/blog/','Money, Career & Leadership Blog | Balla DK','Read practical guides for Malaysian families and aspiring agents, from household money conversations to sales coaching and career development.',()=>blog()+band(),'desk.jpg'],
 ...resourcePages,
 ...posts.map(p=>[p.url,p.title+' | Balla DK',p.description,()=>article(p),p.image,p])
];
