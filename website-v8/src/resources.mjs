import {financialIcon} from './graphics.mjs';
import {talk, tag, esc} from './shared.mjs';
import {offers} from './config.mjs';

const base = '/resources/';
const scorecard = offers.find(item => item.url === '/scorecard/' && item.available);
const money = (key, name, value, hint = '') => ({key, name, value, hint, unit:'RM', min:0, max:100000000});
const years = (name, value, min = 0, max = 50, key = 'years', hint = '') => ({key, name, value, min, max, hint, unit:'years'});
const count = (key, name, value, unit, min, max, hint) => ({key, name, value, min, max, hint, unit});
const percent = (key, name, value, min = -10, hint = '') => ({key, name, value, min, max:20, hint, unit:'%'});
const investmentRate = () => percent('rate','Expected yearly return after fees',5,-10,'Try 0% as well. These are examples. Your actual return can be lower, even negative.');
const initial = () => money('initial','Already saved for this goal',10000,'Count only the money you have put aside for this child’s studies.');
const investor = 'https://www.investor.gov/financial-tools-calculators/calculators/';
const inflation = ['EPF on inflation and savings','https://www.kwsp.gov.my/en/w/article/savings-and-inflation'];
const compounding = ['Investor.gov compound interest calculator',investor + 'compound-interest-calculator'];
const irregular = ['MoneyHelper on irregular income','https://www.moneyhelper.org.uk/en/everyday-money/budgeting/how-to-budget-for-an-irregular-income'];
const tools = [
  {
    id:'insurance-gap', title:'Life insurance gap calculator', short:'Family protection',
    intro:'If you passed away, how much would your family still need? Start with the bills they would pay each month. We’ll work out the gap.',
    subject:'checking my family’s life insurance or takaful gap', prompt:'Which of my policies would actually pay out?',
    groups:[['Your family’s monthly budget',3],['Loans and one-off costs',2],['What your family could use',2]],
    fields:[
      money('expenses','What would your family spend each month?',5000,'Add groceries, rent, bills, school fees and support for parents. Leave out instalments on loans you plan to clear below.'),
      money('remaining','How much income would still come in each month?',2000,'Add your spouse’s take-home pay and reliable rent after costs. Leave out your own salary. If you’re the only earner, enter 0.'),
      years('How long would they need support?',10,0,50,'years','For example, 10 years until your youngest finishes studying.'),
      money('debts','Loan balances your family would need to settle',180000,'Use outstanding amounts after any loan insurance or takaful. For a loan counted here, leave its instalment out of monthly spending.'),
      money('extra','One-off costs to provide for',40000,'Include a future university fund or moving costs only if you left them out above.'),
      money('cash','Savings your family could use',50000,'Count funds available for these needs. Leave out money reserved for other goals.'),
      money('cover','Existing life insurance and family takaful',250000,'Check the death benefit on each policy or certificate. Leave out medical card limits and any loan cover already counted.'),
    ],
    method:'From monthly spending we subtract income that would continue. For example, RM5,000 of spending less RM2,000 of income leaves RM3,000 a month to replace. We multiply this by 12 and the years of support, add loans and one-off costs, then subtract savings and life cover. We assume flat costs and no investment growth.',
    question:'What should I check before comparing cover?',
    guidance:'Check what pays out, when the cover ends and what changes if you leave your job. Look at exclusions, premiums and takaful contributions. The estimate helps you ask questions. It cannot tell you how much cover to buy.',
    sources:[['MyCoverage protection calculator','https://www.mycoverage.my/en/calculator/term_coverage/'],['MyCoverage service guide','https://www.mycoverage.my/en/service/']],
  },
  {
    id:'cash-flow', title:'Cash flow and savings calculator', short:'Cash flow and savings',
    intro:'Gaji masuk. How much can you actually save? Allow for the big bills that come once a year, then see how long it could take to build a cash buffer.',
    subject:'planning my monthly budget and emergency savings', prompt:'How much can I set aside on payday without running short?',
    guided:true, groups:[['What comes in and goes out?',3],['What else comes up?',3],['Plan your emergency fund',3]],
    fields:[
      money('pay','Monthly take-home pay for the household',6800,'Add what lands in your accounts after EPF, SOCSO and tax. Use a quieter month if your pay varies.'),
      money('fixed','Rent or home loan and regular family bills',2200,'Include childcare, insurance or takaful, internet and money for parents. Count your home loan here only.'),
      money('loans','Other monthly debt payments',750,'Add car and personal loans, PTPTN and instalments. If you pay your card in full, count purchases under spending instead.'),
      money('living','Everyday essentials each month',1650,'Include groceries, utilities, petrol, tolls, transport and medicines.'),
      money('annual','Essential bills for the whole year',3600,'Add up road tax, car insurance, servicing and school supplies for 12 months. We’ll divide the total by 12.'),
      money('flex','Other spending each month',700,'Think makan out, shopping, subscriptions and treats. Include a monthly share of holidays or festive spending.'),
      money('reserve','Emergency savings you can use today',6000,'Leave out savings set aside for other goals and bills.'),
      count('months','How many months of essentials would you like covered?',6,'months',1,24,'Try 3 or 6 months. Choose what fits your household.'),
      money('save','How much would you like to save each month?',800,'Enter one month’s total for emergencies. We’ll check what fits after expenses.'),
    ],
    method:'We divide essential yearly bills by 12 and round up to the nearest sen. Your buffer covers fixed bills, loan payments, everyday essentials and that monthly share. We also deduct flexible spending when checking what you can save. The timeline uses the smaller of your planned saving and your available surplus, with no interest or withdrawals.',
    question:'What if a big bill is due soon?',
    guidance:'Check the due date first. If RM1,200 is due in three months and you have nothing set aside, that’s RM400 a month until then. A 12-month average may leave you short. Keep money for known bills separate from emergency savings.',
    sources:[['PIDM emergency savings calculator','https://www.pidm.gov.my/finlit/pidm-emergency-savings-calculator'],irregular],
  },
  {
    id:'income-growth', title:'Income target calculator', short:'Growing your income',
    intro:'Kalau OT kurang, cukup tak? See how much extra income you’d need in a quiet month. Compare a pay rise with extra work after costs.',
    subject:'reviewing my income target and options for extra work', prompt:'Which income option fits my time and family commitments?',
    guided:true, groups:[['Start with a quiet month',2],['Set a monthly target',2],['Test an extra income idea',4]],
    fields:[
      money('pay','Reliable monthly take-home pay',4500,'Use pay after deductions. Include other steady household income if you’re planning together. Leave out overtime, bonuses and commission.'),
      money('variable','Usual overtime or commission per month',650,'Enter the extra amount you normally take home. We’ll also show a month without it.'),
      money('expenses','Monthly spending and commitments',4600,'Include the home loan, family bills, other spending and a share of annual costs. Leave out savings and new work costs.'),
      money('goal','Monthly savings goal',500,'For example, money for emergencies or your child’s studies.'),
      count('hours','Extra paid hours available each month',24,'hours',0,744,'For example, 6 hours each Saturday for 4 weeks. Leave out unpaid travel and preparation.'),
      money('hourly','Pay per extra hour before work costs',40,'Use your own estimate after tax and deductions. For a RM120 job over 3 paid hours, enter RM40.'),
      money('variableCost','Extra costs per paid hour',6,'Include petrol, parking, materials or platform fees. For RM18 of costs over 3 hours, enter RM6.'),
      money('fixedCost','Other costs for a month of extra work',60,'For example, a monthly subscription or equipment rental. Enter 0 if none.'),
    ],
    method:'We compare spending plus savings with your reliable pay, then with your usual overtime or commission added. For the extra work scenario, we leave out usual overtime. We deduct costs per paid hour and monthly work costs. We round required hours up and required hourly pay up to the next sen.',
    question:'Is the extra work worth my time?',
    guidance:'Check the actual hours needed for travel and preparation. Test fewer bookings or higher costs. If you have no paid hours available, compare a take-home pay increase instead. This estimate assumes no guaranteed work, calculates no taxes and makes no earnings promise.',
    sources:[irregular,['US Small Business Administration on break-even costs','https://www.sba.gov/counseling/plan-your-business/break-even-point-calculator/']],
  },
  {
    id:'investment', title:'Investment growth calculator', short:'Investment growth',
    intro:'What could RM10,000 become in ten years? Compare three possible returns and see how much your money might buy.',
    subject:'understanding my investment growth assumptions', prompt:'How would lower returns change my savings plan?',
    groups:[['What you can invest',3],['Try different assumptions',2]],
    fields:[money('initial','Amount you can invest today',10000,'Enter 0 if you’re starting with monthly savings only.'),money('monthly','Amount you could add each month',0,'Use 0 for a one-off investment. We add each payment at month-end.'),
      years('How long can you leave it invested?',10,1),investmentRate(),percent('inflation','Yearly rise in living costs',3,0,'If a RM100 basket costs RM103 next year, enter 3.')],
    method:'We convert your annual return to a monthly rate and let the starting amount grow for the full period. We add new money at the end of each month. We adjust the final balance for rising prices to show what it could buy in today’s ringgit.',
    question:'What changes if the return is lower?',
    guidance:'Compare all three examples. Try zero or a negative return. Actual returns vary and your balance can fall below your deposits. Use a rate after fees. No extra fees or taxes are deducted here.',
    sources:[compounding,inflation],
  },
  {
    id:'education', title:'Education savings calculator', short:'Education savings',
    intro:'How much would you need to put aside for your child’s studies? Compare monthly savings with a single deposit today.',
    subject:'planning for my child’s education costs', prompt:'What if my child starts university earlier or fees go up?',
    groups:[['Your child’s course',3],['What you already have',2]],
    fields:[money('cost','Total cost of the entire course at today’s prices',100000,'Add tuition, accommodation, transport and living costs for every year of study.'),
      years('How many years until enrolment?',10,0,35,'years','For a child aged 8 starting at 18, enter 10.'),percent('inflation','Expected yearly increase in study costs',3,0,'If a RM10,000 fee becomes RM10,300 next year, enter 3.'),
      initial(),investmentRate()],
    method:'We increase your course budget until enrolment, then subtract the projected value of savings already set aside. We work out two ways to fund the difference. You could add one amount now or make equal deposits at the end of each month.',
    question:'What if I already know the final amount?',
    guidance:'Enter that future target as the course budget and set the annual rise in costs to zero. We assume you need the full amount on day one. Changes during the course, exchange rates and future grants are excluded.',
    sources:[['Investor.gov savings goal calculator',investor+'savings-goal-calculator'],['FINRA education savings calculator','https://educationsavings.nga.finra.org/']],
  },
  {
    id:'estate',title:'Estate planning calculator',short:'Estate planning',
    intro:'If most of your wealth is in your home, what cash could your family use straight away? Check immediate costs separately from your total estate.',
    subject:'organising my estate planning questions', prompt:'Could my family pay the immediate bills while they wait?',
    groups:[['What you own',3],['What needs paying',2],['What’s available now',1]],
    fields:[
      money('cash','Cash and bank balances in your estate',40000,'Include only your share of accounts. Leave out money already counted elsewhere.'),
      money('property','Value of your share of property',450000,'Use the estimated selling value before deducting the home loan.'),
      money('other','Other assets and investments',90000,'For example, your share of vehicles and investments that form part of your estate.'),
      money('debts','Loans and bills still owing',165000,'Count the outstanding home loan once, plus other balances payable from the estate.'),
      money('costs','Immediate one-off costs',15000,'Estimate funeral, travel or administration costs. Leave out debts above.'),
      money('available','How much of the cash above could be used immediately?',5000,'Count only confirmed access. If you’re unsure, try 0 and check with the bank or administrator.'),
    ],
    method:'We add cash, property and other assets, then subtract debts and one-off costs. We compare immediately accessible cash with those costs separately. We count that cash only once.',
    question:'What should my family check?',
    guidance:'List who owns each asset, where records are kept and who can confirm access. Ask a qualified Malaysian estate professional about ownership, nominations and administration. This tool cannot establish legal entitlements, shares, access dates, fees or taxes.',
    sources:[['AmanahRaya on estate administration','https://www.amanahraya.my/services/estate-administration/']],
  },
  {
    id:'retirement',title:'Retirement savings calculator',short:'Retirement income',
    intro:'Will your EPF and other savings cover your retirement budget? Check what a month could cost and how much more you might need to save.',
    subject:'my retirement income assumptions', prompt:'How much might I need each month when I retire?',
    groups:[['Your retirement years',2],['Your household budget',2],['What you’re saving',2],['Try different assumptions',3]],
    fields:[years('How many years until you retire?',20,0,50,'years','If you’re 40 and plan to retire at 60, enter 20. Enter 0 if you’ve retired.'),years('How many years should your money last?',25,1,50,'duration','From age 60 to 85 is 25 years.'),
      money('spend','Monthly retirement budget in today’s RM',3500,'Include food, housing, bills, healthcare and transport at today’s prices.'),
      money('pension','Other regular retirement income in today’s RM',0,'For example, a monthly pension. Leave out EPF withdrawals. We assume this income keeps up with living costs.'),
      money('initial','Current EPF and other retirement savings',100000,'Add the balances you plan to use. Count each account once.'),
      money('monthly','Total added to savings each month',1000,'Include your EPF share, your employer’s share and any other retirement savings.'),
      percent('inflation','Yearly rise in living costs',3,0,'If a RM100 basket costs RM103 next year, enter 3.'),percent('rate','Yearly return until you retire',5,-10,'Use a rate after costs for your combined savings. Try a lower rate too.'),
      percent('post','Yearly return while retired',3,-10,'Use an estimated rate after costs. Actual returns can vary.')],
    method:'We subtract other regular income from your budget. We allow for rising prices before and during retirement. We project current savings and month-end deposits until retirement, then estimate how much you’d need to withdraw at the start of each month until the balance reaches zero.',
    question:'Which assumptions are worth testing?',
    guidance:'Try a longer retirement, higher costs or lower returns. We assume steady rates and no extra deposits after retirement. Allow separately for uneven returns, unexpected spending or money you hope to leave behind.',
    sources:[['EPF retirement calculator guide','https://www.kwsp.gov.my/en/w/article/retirement-calculator'],inflation],
  },
];

const gapChecks = [
  "We’ve checked the bills and income that would continue.",
  "I’ve checked loan balances and any separate loan protection.",
  "I know which savings my family could access.",
  "I’ve checked the death benefit and end date for each policy or takaful certificate."
];
// Send the same labels, units and bounds to the report builder used by the Worker.
export const resultTools = tools.map(({id,short,title,fields})=>({
  id,short,title,fields:fields.map(({name,key,min,max,unit})=>({name,key,min,max,unit})),
  checks:id==='insurance-gap'?gapChecks:[]
}));

function field({key, name, value, hint, unit, min, max}) {
  const period = unit === 'years';
  const rate = unit === '%';
  const integer = !rate && unit !== 'RM';
  const attrs = `id="calc-${key}" value="${value}" min="${min}" max="${max}"`;
  const suffix = period ? ' years' : unit;
  return `<div class="calc-field${period ? ' calc-period' : ''}">
    <label for="calc-${key}">${name}<span class="sr"> in ${suffix}</span></label>
    <div class="calc-control">
      ${period ? `<input type="range" min="${min}" max="${max}" value="${value}" data-period="${key}" aria-label="Adjust ${name.toLowerCase()} in years">` : ''}
      <div class="calc-number">${unit==='RM' ? '<span aria-hidden="true">RM</span>':''}
        <input ${attrs} data-key="${key}" data-label="${esc(name)}" data-unit="${unit}" type="number" required step="${integer ? 1 : '0.01'}" inputmode="${integer ? 'numeric' : rate ? 'text' : 'decimal'}" aria-describedby="calc-help-${key}">
        ${unit!=='RM' ? `<span aria-hidden="true">${unit}</span>` : ''}
      </div>
    </div>
    <small id="calc-help-${key}">${hint || ''}</small>
  </div>`;
}

const directory = skip => `<div class="calc-directory">${tools.filter(t=>t.id!==skip).map(t=>
  `<a class="calc-card" href="${base}${t.id}/">${financialIcon(t.id)}
   <h2>${t.short}</h2><p>${t.intro}</p><span>${t.guided?'Start the guided check':'Open calculator'}</span></a>`).join('')}
  ${scorecard && !skip ? `<a class="calc-card calc-feature" href="${esc(scorecard.url)}"><span>4–7 minutes</span>
    <h2>${esc(scorecard.name)}</h2><p>Unsure where to start? Choose finances or career and get three steps for the week ahead.</p><span>Take the free Scorecard</span></a>` : ''}
</div>`;
const hub = () => `<section class="calc-hub wrap">
  ${tag('Free financial calculators')}<h1>What would you like<br>to <em>work out?</em></h1>
  <p class="lead">Try an example or use your own figures in ringgit. Your numbers stay private unless you choose to share them with Balla DK. No sign-up needed.</p>
  ${directory()}
  ${offers.filter(o=>o.available&&o.url!=='/scorecard/').map(o=>`<div class="actions"><a class="btn primary" href="${esc(o.url)}">${esc(o.label||o.name)}</a></div>`).join('')}
</section>`;
function groups(tool) {
  let start = 0;
  return tool.groups.map(([title,count],i) => {
    const items = tool.fields.slice(start,start+count);
    start+=count;
    return `<fieldset class="calc-group" data-stage="${i}">
      <legend><span>0${i+1}</span> ${title}</legend>
      ${items.map(f=>field(f)+(f.key==='remaining'?'<div data-support class="calc-support"></div>':'')).join('')}
    </fieldset>`;
  }).join('');
}
function toolPage(t) {
  return `<section class="calc-page" data-calculator="${t.id}"${t.guided?' data-guided':''}>
    <div class="wrap">
      <a class="calc-back" href="${base}">All calculators</a>
      <h1>${t.title.replace(' calculator',' <em>calculator</em>')}</h1>
      <p class="lead">${t.intro}</p>
      <noscript>Enable JavaScript to update the figures on this device.</noscript>
      <div class="calc-layout">
        <form data-calc-inputs autocomplete="off">
          <div class="calc-form-head"><h2 tabindex="-1" data-calc-heading>${t.guided?'Step 1 of 3':'Your figures'}</h2><button type="reset">Reset example</button></div>
          ${t.guided?'<progress class="calc-progress" aria-label="Current step" max="3" value="1"></progress>':''}
          <p>Change the example figures to your own. Enter 0 for any amount that doesn’t apply.</p>
          <div class="calc-fields">${groups(t)}</div>
          <div class="calc-navigation">
            ${t.guided?'<button type="button" data-prev class="under" hidden>Back</button>':''}
            <button type="submit" class="btn primary">${t.guided?'Continue':'See my estimate'}</button>
          </div>
          <p class="calc-local">Your figures stay in this tab unless you choose to share your estimate. No sign-up needed.</p>
        </form>
        <div class="calc-side">
          <div class="calc-result" data-calc-output tabindex="-1" aria-label="Estimate" role="region"></div>
          <span class="sr" role="status" data-calc-status></span>
          <div data-result-tools>
            <div class="calc-downloads"><button type="button" data-save-result>Download my plan</button><button type="button" data-print-result>Print or save PDF</button></div>
            <p class="calc-caution">An estimate based on the figures above. Actual results may differ.</p>
            <div class="calc-ask">${talk(t.subject,'Ask Balla on WhatsApp','primary')}
              <a href="#contact" class="under" data-email-link hidden>Email me the checklist</a></div>
          </div>
        </div>
      </div>
      ${t.id==='insurance-gap'?`<section class="gap-review" data-review><div><p class="eyebrow">Family protection</p><h2>My insurance gap scorecard</h2><p>Use your own figures above. Tick only what you’ve checked. No policy details are needed here.</p>
      ${gapChecks.map(check=>`<label><input type="checkbox" data-verify>${check}</label>`).join('')}</div>
      <div><div data-check-result aria-live="polite"></div><button type="button" data-save-gap class="btn primary">Save my scorecard</button></div></section>`:''}
      <div class="calc-contact" id="contact">
        <div><h2>Talk it through with Balla.</h2><p class="calc-prompt">“${t.prompt}”</p>
        <p>Want me to review the numbers with you? Ask for a personal email reply and choose whether to include your figures. WhatsApp chats and email checklists leave them out.</p>
        ${talk(t.subject,'Chat with Balla','primary')}</div>
        <div data-enquiry="${t.id}"></div>
      </div>
      <div class="calc-notes">
        <div><h2>How the numbers work</h2><p>${t.method}</p>
        <p class="calc-sources">Further reading · ${t.sources.map(([name,url])=>`<a href="${url}" rel="noopener noreferrer" target="_blank">${name}</a>`).join(' · ')}</p></div>
        <div><h2>${t.question}</h2><p>${t.guidance}</p></div>
      </div>
      <nav class="calc-links" aria-label="Other resources"><a href="${base}">All resources</a>
      ${tools.filter(o=>o.id!==t.id).map(o=>`<a href="${base}${o.id}/">${o.short}</a>`).join('')}
      ${scorecard?`<a href="${esc(scorecard.url)}">${esc(scorecard.name)}</a>`:''}</nav>
    </div></section>`;
}
export const resourcePages = [
  [base,'Free Financial Calculators for Malaysia | Balla DK','Try seven free Malaysian calculators for cash flow, extra income, insurance, investments, education, retirement and estate planning.',hub,'desk.jpg'],
  ...tools.map(t => [base+t.id+'/',t.title+' Malaysia | Balla DK',t.intro,()=>toolPage(t),'notes.jpg']),
];
