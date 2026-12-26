import {tag,score,more} from './shared.mjs';
const layers=[
 ['Restore','Pulihkan','Start with the people counting on you.','Say your salary stops for a few months. Who pays the housing loan, the car instalment and your parents’ expenses? Check your cash buffer, debt and family protection together.','Before you hand in your notice, add up the commitments at home. How many months could you manage while getting your first clients?','insurance-gap','Estimate my protection gap'],
 ['Income','Pendapatan','What’s left after payday?','Gaji masuk. The bills go out. What’s actually left? Put one normal month next to a month with road tax, school fees and a trip balik kampung. See what you can set aside consistently.','Which part of the work suits you? Ask how you’ll meet clients, when commissions come in and what you’ll spend before you earn.','cash-flow','Plan my next payday'],
 ['Sustain','Kembangkan','Keep a good habit going.','Imagine your child starting university. Work backwards from the fees, the years you have and what you can set aside every month.','After a good month, could you explain how you got there? Review the conversations, follow-ups and practice sessions you can repeat next week.','education','Plan for university fees'],
 ['Empire','Empayar','Make it easier for others to carry on.','Would your family know where you keep the important documents and whom to call? Check what you own, what you owe and what cash is available.','Can your leaders run the weekly meeting without you? Give one person a section to lead. Sit together afterwards and coach them on what to improve.','estate','Map my estate']
];
const careerTitles=['Plan the move before you make it.','Understand what earns the income.','Find your weekly rhythm.','Grow the next leader.'];
export function framework(){
 return `<section class="rise-block pad" id="rise"><div class="wrap"><div class="row"><div>${tag('The R.I.S.E.™ framework')}<h2>One roadmap. <em>Two paths.</em></h2><p class="map-intro">Start at Restore, then explore each level. See how the same four steps apply at home and in an agency career.</p></div>
 <div class="switch" role="group" aria-label="Choose a path"><button data-show="financial" aria-pressed="true">My finances</button><button data-show="career" aria-pressed="false">My career</button></div></div>
 <div class="rise-layout"><div><div class="pyramid" role="group" aria-label="Choose a R.I.S.E. pillar">
 ${layers.map(([name],i)=>`<button class="level l${i}" data-level="${i}" aria-controls="layer${i}" aria-pressed="${!i}" aria-label="${name}"><span aria-hidden="true">${name[0]}</span><b>${name}</b></button>`).reverse().join('')}</div><p class="small">Choose a level to see a practical next step.</p></div>
 <div class="pillar-detail" aria-live="polite">${layers.map(([name,bm,title,finance,career,tool,action],i)=>`<section id="layer${i}" ${i?'hidden':''}>
 <p class="eyebrow">0${i+1} &nbsp; ${name} / ${bm}</p>
 <div data-for="financial"><h3>${title}</h3><p>${finance}</p>${more('/resources/'+tool+'/',action)}</div>
 <div data-for="career" hidden><h3>${careerTitles[i]}</h3><p>${career}</p>${more('/career/#career-path','See the career stages')}</div></section>`).join('')}
 ${score('financial','Check my finances')}${score('career','Check my career readiness')}</div></div></div></section>`;
}
