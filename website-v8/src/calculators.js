// The calculator reads only local form controls. No persistence or network calls.
(() => {
  'use strict';
  const positive = n => Math.max(0, n);
  const factor = (rate, years) => (1 + rate / 100) ** years;
  // The quoted rate is effective annually. Contributions arrive at each month-end.
  function annuity(rate, years) {
    if (rate === 0) return 12 * years;
    const annualLog = Math.log1p(rate / 100);
    return Math.expm1(years * annualLog) / Math.expm1(annualLog / 12);
  }
  function balance({ initial, monthly, rate, years }) {
    return initial * factor(rate, years) + monthly * annuity(rate, years);
  }
  // Do arithmetic involving the last sen in integer units. Do not overstate room to save.
  const sen = n => Math.round(n * 100);
  const price = n => n / 100;
  const span = (count, unit) => whole.format(count) + ' ' + unit + (count===1?'':'s');
  function cashFlow(v) {
    const fixed = sen(v.fixed) + sen(v.loans);
    const provision = Math.ceil(sen(v.annual) / 12);
    const essentials = fixed + sen(v.living) + provision;
    const spent = essentials + sen(v.flex);
    const net = sen(v.pay) - spent;
    const planned = sen(v.save);
    const possible = Math.min(planned,positive(net));
    const target = essentials * v.months;
    const missing = positive(target - sen(v.reserve));
    const months = !missing ? 0 : possible ? Math.ceil(missing / possible) : null;
    const action = !essentials ? 'Check whether you’ve included all your essential costs.' :
      net < 0 ? 'You’re short by '+rm(price(-net),true)+'. Compare that with your flexible spending first. If the gap remains, test an income target.' :
      !missing ? 'Your emergency fund covers this target. Check the next annual bill and keep its money separate.' :
      net === 0 ? 'There’s no room for emergency savings this month. Check which expenses can change before setting a target.' :
      !planned ? 'Enter a payday saving to see when you could reach your target.' :
      possible < planned ? 'Your savings plan exceeds the amount left by '+rm(price(planned-possible),true)+'. Try a smaller payday transfer or review one bill.' :
      'On payday, compare a transfer of '+rm(price(Math.min(possible,missing)),true)+' with what you need before the next pay comes in.';
    return {
      title:net<0?'Monthly gap before saving':'Left each month before saving',
      amount:price(Math.abs(net)), cents:true,
      note:net<0?'Your spending is higher than your take-home pay.':net===0?'Your spending uses your whole take-home pay.':'This is what remains after everyday spending and a share of yearly bills.',
      bars:[['Monthly take-home pay',v.pay], ['Monthly spending',price(spent)]],
      rows:[['Set aside for yearly bills each month',price(provision)],['Monthly essentials',price(essentials)],
            ['Emergency fund target',price(target)],['Still needed',price(missing)],
            ['Monthly saving that fits your plan',price(possible)],
            ['Time to reach your target',!essentials?'Check expenses':months===0?'Already covered':months===null?'No monthly transfer':span(months,'month')]],
      action
    };
  }
  function incomeGrowth(v) {
    const budget = sen(v.expenses) + sen(v.goal);
    const pay = sen(v.pay);
    const need = positive(budget-pay);
    const gapWithOT = positive(budget-pay-sen(v.variable));
    const fixed = sen(v.fixedCost);
    const margin = sen(v.hourly)-sen(v.variableCost);
    const earned = v.hours * margin - fixed;
    const short = need-earned;
    const rate = v.hours ? sen(v.variableCost) + Math.ceil((need+fixed)/v.hours) : null;
    const hours = !need ? 0 : margin>0 ? Math.ceil((need + fixed)/margin) : null;
    const action = !need && earned<0 ? 'Your regular pay already meets the target. The extra work here would cost more than it earns. Check how much you would keep before committing.' :
      !need ? 'Your reliable pay already meets this target. Compare the value of the extra income with the time it would take.' :
      !v.hours ? 'With no extra hours, the same target would take '+rm(price(need),true)+' more in monthly take-home pay. Review spending or prepare for a salary conversation.' :
      margin<=0 ? 'Each extra hour costs at least as much as it pays. Test a different rate or reduce costs before adding hours.' :
      short>0 ? 'At this rate you’d need '+span(hours-v.hours,'more hour')+' each month. If that time isn’t available, test a higher rate or a smaller target.' :
      'This example meets your target. Try a month with fewer paid hours and check whether the plan still works.';
    return {
      title:'Extra take-home pay needed without OT',amount:price(need),cents:true,
      note:need ? 'This is the pay rise that would cover your spending and savings goal in a quiet month.' :
        'Your regular take-home pay covers the spending and savings goal you entered.',
      bars:[['Reliable income',v.pay],['Spending plus savings',price(budget)]],
      rows:[['Gap with usual OT or commission',price(gapWithOT)],
        ['Extra pay after all work costs',price(earned)],
        ['Income still needed after extra work',price(positive(budget-pay-earned))],
        ['Hours needed at your rate',hours===null?'Costs too high':span(hours,'hour')],
        ['Pay per hour to cover work costs and goal',rate===null?'No paid hours':price(rate)]],
      action
    };
  }
  const models = {
    'cash-flow':cashFlow,
    'income-growth':incomeGrowth,
    'insurance-gap'({ expenses, remaining, years, debts, extra, cash, cover }) {
      const support = price(positive(sen(expenses)-sen(remaining)));
      const household = price(sen(support) * 12 * years);
      const needed = price(sen(household) + sen(debts) + sen(extra));
      const resources = price(sen(cash) + sen(cover));
      const gap = price(positive(sen(needed) - sen(resources)));
      return {
        title:'Estimated protection gap', amount:gap,
        note:gap > 0 ? 'This is the part of the family budget left uncovered in this example.' :
          'The amounts entered cover this example. Check which benefits would actually apply.',
        bars:[['Family needs', needed], ['Savings and cover', resources]],
        rows:[['Monthly income to replace', support], ['Family support over '+span(years,'year'), household], ['Debts and one-off costs', debts + extra],
          ['Available savings', cash], ['Existing life cover', cover]],
        action:gap > 0 ? 'Check your policy’s death benefit and loan protection against this gap. Use the four checks below before discussing cover.' : 'Check that your family could access the money when the bills fall due. Verify the policy end dates.',
      };
    },
    investment(v) {
      const value = balance(v);
      const paid = v.initial + v.monthly * 12 * v.years;
      const comparison = [-2, 0, 2].map(offset => {
        const rate = Math.round((v.rate + offset) * 100) / 100;
        return [rate + '% a year', balance({ ...v, rate })];
      });
      return {
        title:'Value after ' + v.years + (v.years === 1 ? ' year' : ' years'), amount:value,
        note:'Compare the same deposits at three assumed returns, two percentage points apart.',
        action:paid===0 ? 'Enter an amount to invest today or each month. Compare what happens if the return falls.' :
          value < paid ? 'This example ends below what you paid in. Try a shorter period and check how much risk you could afford.' :
          'At the lower return, you’d finish with '+rm(value-comparison[0][1])+' less. Would that still cover your goal?',
        bars:comparison, highlight:1,
        timeline:Array.from({ length:v.years + 1 }, (_, years) =>
          [years, v.initial + 12 * years * v.monthly, balance({ ...v, years })]),
        rows:[['Total paid in', paid], ['Gain or loss', value - paid],
          ['Value in today’s RM', value / factor(v.inflation, v.years)]],
      };
    },
    education({ cost, inflation, years, initial, rate }) {
      const target = cost * factor(inflation, years);
      const existing = initial * factor(rate, years);
      const gap = positive(target - existing);
      const upfront = gap / factor(rate, years);
      const monthly = years ? gap / annuity(rate, years) : null;
      return {
        title:years ? 'Additional amount per month' : 'Additional amount due now',
        amount:monthly ?? upfront, cents:true,
        alternate:years ? ['Or one extra lump sum today', upfront] : null,
        note:!gap ? 'The projected value of existing savings meets this example budget.' :
          years ? 'These are two separate ways to reach the same target. Choose one for comparison.' :
            'Studies start now, so there is no time for monthly deposits.',
        action:!gap ? 'Check whether the budget includes living costs for every study year. Try higher fees as a second example.' :
          years ? 'Check whether '+rm(monthly,true)+' fits your family budget each month. If it doesn’t, try adding a little more today.' : 'Confirm the first payment date and check which fees can be paid each term.',
        bars:[['Budget at enrolment', target], ['Existing savings then', existing]],
        rows:[['Increase in costs', target - cost], ['Gap at enrolment', gap]],
      };
    },
    estate({ cash, property, other, debts, costs, available }) {
      if (available > cash) throw new RangeError('Immediately accessible cash cannot exceed the cash and bank balances above.');
      const gross = cash + property + other;
      const due = debts + costs;
      const shortage = positive(costs - available);
      return {
        title:'Estimated net estate', amount:gross - due,
        note:gross < due ? 'The debts and costs entered exceed the assets listed.' :
          shortage ? 'Some immediate costs exceed the cash you expect to be able to access.' :
            'The cash entered covers these immediate costs. Access still needs confirming.',
        action:shortage ? 'Ask who could pay the first '+rm(shortage)+' while the estate is being handled. Check bank access and document locations together.' :
          'Write down where to find your records. Confirm with your bank who could access the money.',
        bars:[['Total assets', gross], ['Debts and costs', due]],
        rows:[['Property and other assets', property + other], ['Cash and bank balances', cash],
          ['Immediate costs', costs], ['Immediate cash gap', shortage]],
      };
    },
    retirement(v) {
      const projected = balance(v);
      const first = positive(v.spend - (v.pension ?? 0)) * factor(v.inflation, v.years);
      const monthlyRatio = ((1 + v.inflation / 100) / (1 + v.post / 100)) ** (1 / 12);
      // Discount each inflation-linked withdrawal back to the first day of retirement.
      let target = 0;
      for (let i = 0; i < 12 * v.duration; i++) target += first * monthlyRatio ** i;
      const gap = positive(target - projected);
      return {
        title: 'Estimated gap at retirement', amount:gap,
        note:(gap ? 'The projected balance falls short of the spending in this scenario.' :
          'Projected savings cover the spending entered over this period. Try a longer retirement to compare.') +
          (!v.years ? ' Retirement starts now, so contributions and pre-retirement returns are excluded.' : ''),
        action:gap && v.years ? 'Compare an extra '+rm(gap / annuity(v.rate,v.years),true)+' a month with your household budget. Try a later retirement date too.' :
          gap ? 'Check the amount your savings need to fund after other income. Compare with a smaller monthly budget.' :
          'Try a longer retirement or higher living costs to see how much room you have.',
        bars:[['Target at retirement', target], ['Projected savings', projected]],
        rows:[['First monthly withdrawal', first], ['Years of withdrawals', String(v.duration)],
          ...(v.years ? [['Extra monthly saving to close gap', gap / annuity(v.rate, v.years)]] : []),
          ['Amount above target', positive(projected - target)]],
      };
    },
  };
  const whole = new Intl.NumberFormat('en-MY', { maximumFractionDigits:0 });
  const exact = new Intl.NumberFormat('en-MY', { minimumFractionDigits:2, maximumFractionDigits:2 });
  function rm(amount, cents = false) {
    const showCents = cents || (Math.abs(amount) > 0 && Math.abs(amount) < 1);
    const visible = Math.abs(amount) >= (showCents ? 0.005 : 0.5);
    return (amount < 0 && visible ? '−' : '') + 'RM ' + (showCents ? exact : whole).format(Math.abs(amount));
  }
  function historyTable(timeline) {
    if (!timeline) return '';
    return `<details class="calc-history"><summary>View year by year</summary>
      <div tabindex="0" role="region" aria-label="Yearly balances">
      <table><thead><tr><th scope="col">Year</th><th scope="col">Paid in</th><th scope="col">Balance</th></tr></thead>
      <tbody>${timeline.map(([year, paid, value]) =>
        `<tr><th scope="row">${year || 'Now'}</th><td>${rm(paid)}</td><td>${rm(value)}</td></tr>`).join('')}</tbody>
      </table></div></details>`;
  }
  function render(result) {
    const { title, amount, cents, alternate, note, bars, highlight = 0, rows } = result;
    const ceiling = Math.max(...bars.map(([, value]) => value)) || 1;
    const headline = rm(amount, cents);
    return `<h2>${title}</h2><strong class="calc-amount${headline.length > 15 ? ' calc-long' : ''}">${headline}</strong>
      ${alternate ? `<div class="calc-alternative">${alternate[0]} <strong>${rm(alternate[1], true)}</strong></div>` : ''}
      <p>${note}</p>
      <div class="calc-graph">${bars.map(([label, value], i) => `<div class="calc-series">
        <div><span>${label}</span><b>${rm(value,cents)}</b></div>
        <svg width="100%" height="9" viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true">
          <rect width="100" height="9" fill="#354766"/>
          <rect width="${(100 * value / ceiling).toFixed(4)}" height="9" fill="${i === highlight ? '#edc888' : '#accce7'}"/>
        </svg></div>`).join('')}</div>
      <dl class="calc-breakdown">${rows.map(([key, value]) => `<div><dt>${key}</dt><dd>${typeof value === 'number' ? rm(value, cents) : value}</dd></div>`).join('')}</dl>
      ${historyTable(result.timeline)}
      ${result.action ? `<div class="calc-action"><h3>One thing to try</h3><p>${result.action}</p></div>` : ''}
      <small>Figures rounded for display.</small>`;
  }

  function gapCoverage(current) {
    const needed=current.bars[0][1], covered=current.bars[1][1];
    if (!needed) return 'No family needs entered.';
    const ratio=Math.min(100,100*covered/needed);
    const percent=ratio>99.9&&ratio<100?'over 99.9':Number(ratio.toFixed(1));
    return 'Available savings and life cover meet '+percent+'% of the family needs entered.';
  }

  function bindGap(root) {
    const section=root.querySelector('[data-review]');
    const checks=[...section.querySelectorAll('[data-verify]')];
    const display=section.querySelector('[data-check-result]');
    const save=section.querySelector('[data-save-gap]');
    const prompts=['Agree how much the family would need each month after other income.','Check whether a loan is already covered before adding it to the gap.','Confirm which savings your family could use and when.','Check the life cover amount. Leave out medical card limits and benefits for other events.'];
    let current=null;
    function show(){
      save.disabled=!current;
      if(!current){display.textContent='Check the figures above to see your protection estimate.';return}
      const missing=prompts.filter((_,i)=>!checks[i].checked);
      display.innerHTML=`<h2>${rm(current.amount)} gap</h2>
      <p>${gapCoverage(current)}</p>
      <strong>${checks.length-missing.length} of 4 details checked</strong>
      ${missing.length?`<ol>${missing.map(m=>`<li>${m}</li>`).join('')}</ol>`:'<p>Take your estimate and the policy schedules to a review. Ask how the answer changes if circumstances change.</p>'}
      <p>This is a checklist. The estimate is based on your figures and does not tell you what to buy.</p>`;
    }
    checks.forEach(box=>box.addEventListener('change',show));
    save.onclick=()=>{
       if(!current)return;
       const lines=['Balla DK | Life insurance gap scorecard',new Date().toLocaleDateString('en-MY'),...current.rows.map(([label,value])=>label+' · '+rm(value)),...current.bars.map(([label,value])=>label+' · '+rm(value)),display.innerText,'Flat costs and no investment growth assumed. Figures rounded for display.'];
       const link=document.createElement('a');
       link.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
       link.download='Balla-DK-protection-gap.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),15000);
    };
    return (result,reset)=>{if(reset)checks.forEach(input=>{input.checked=false});current=result;show()};
  }
  function mount(root) {
    const calculate = models[root.dataset.calculator];
    const gapCheck=root.dataset.calculator==='insurance-gap'?bindGap(root):null;
    const form = root.querySelector('[data-calc-inputs]');
    const output = root.querySelector('[data-calc-output]');
    const status = root.querySelector('[data-calc-status]');
    const fields = [...form.querySelectorAll('[data-key]')];
    const periods = [...form.querySelectorAll('[data-period]')];
    const field = key => fields.find(node => node.dataset.key === key);
    const id = root.dataset.calculator;
    const guided = root.dataset.guided !== undefined;
    const stages = guided ? [...form.querySelectorAll('[data-stage]')] : [];
    const tools = root.querySelector('[data-result-tools]');
    const save = root.querySelector('[data-save-result]');
    const print = root.querySelector('[data-print-result]');
    const email = root.querySelector('[data-email-link]');
    let timer, stage=0, current, snapshot;
    const checks = gapCheck ? [...root.querySelectorAll('[data-verify]')] : [];
    let share, hint;
    function refreshShare(){
      if (!share) return;
      share.checked = false;
      share.disabled = !current;
      hint.textContent = current ? current.title+' · '+rm(current.amount,current.cents) :
        'Complete your estimate to enable sharing. You can still ask for a reply without it.';
    }
    // app.js can add the forms after this deferred script has run.
    root.bindReportForm = () => {
      const lead = root.querySelector('[data-enquiry] details');
      email.hidden = !lead;
      if (lead) email.onclick = () => { lead.open=true; lead.querySelector('summary').focus({preventScroll:true}); };
      const reply = root.querySelector('[data-enquiry] [data-intent="reply"]');
      if (!reply?.querySelector) return;
      share = reply.querySelector('[name="shareReport"]');
      hint = reply.querySelector('[data-share-hint]');
      reply.readSharedResult = () => {
        if (!current || !snapshot || !fields.every(f => snapshot[f.dataset.key] === f.valueAsNumber)) return null;
        return {values:snapshot,...(checks.length ? {checks:checks.map(c=>c.checked)} : {})};
      };
      refreshShare();
    };
    root.bindReportForm();
    checks.forEach(check => check.addEventListener('change',refreshShare));
    const subtitle = root.querySelector('h1').textContent;
    print.onclick = () => { if(current) window.print(); };
    save.onclick = () => {
      if (!current) return;
      const lines = ['Balla DK | '+subtitle,new Date().toLocaleDateString('en-MY'),'',
        current.title+' · '+rm(current.amount,current.cents),
        current.note,'',
        ...(current.alternate ? [current.alternate] : []).concat(current.bars,current.rows).map(
          ([label,value])=>label+' · '+(typeof value==='number'?rm(value,true):value)),
        '', 'One thing to try', current.action,'','Your figures',
        ...fields.map(input=>input.dataset.label+' · '+(input.dataset.unit==='RM'?rm(input.valueAsNumber,true):input.value+' '+input.dataset.unit)),
        '',root.querySelector('.calc-notes p').textContent,
        'Illustration only. Figures rounded for display. Actual results may differ.',
        'Ask Balla DK',root.querySelector('.calc-prompt').textContent,
        root.querySelector('.calc-ask a').href];
      if (gapCheck) lines.push('',root.querySelector('[data-check-result]').innerText);
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
      link.download='Balla-DK-'+id+'.txt';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),15000);
    };
    function changeStage(next,focus) {
      stage=next;
      stages.forEach((item,i)=>{item.hidden=item.disabled=i!==next;});
      form.querySelector('[data-prev]').hidden=!next;
      const heading=form.querySelector('[data-calc-heading]');
      heading.textContent='Step '+(next+1)+' of '+stages.length;
      form.querySelector('progress').value=next+1;
      form.querySelector('[type=submit]').textContent=next===stages.length-1?'See my plan':'Continue';
      if(focus) {
        heading.focus({preventScroll:true});
        heading.scrollIntoView({block:'start'});
      }
      update();
    }
    function interim(v) {
      if (id === 'cash-flow') {
        const regular = sen(v.fixed)+sen(v.loans);
        const used = regular + (stage ? sen(v.living)+sen(v.flex)+Math.ceil(sen(v.annual)/12) : 0);
        const left = sen(v.pay)-used;
        return {
          title:left<0?'Already short this month':stage?'Left before saving':'Left after regular bills and loans',
          amount:price(Math.abs(left)), cents:true,
          note:stage?'Next, see how much of this month’s pay can go towards an emergency fund.':
            'Next, include everyday spending and annual costs such as road tax.',
          bars:[['Take-home pay',v.pay],[stage?'Spending so far':'Regular bills and loans',price(used)]],
          rows:stage?[['Monthly share of annual bills',price(Math.ceil(sen(v.annual)/12))]]:[]
        };
      }
      const reliable=sen(v.pay);
      const typical=reliable+sen(v.variable);
      const goal=stage?sen(v.expenses)+sen(v.goal):0;
      return {
        title:stage?'Extra needed without OT':'Usual monthly take-home pay',
        amount:stage?price(positive(goal-reliable)):price(typical),cents:true,
        note:stage?'Next, test an extra income idea and allow for costs.':'Next, compare both months with your spending and savings goal.',
        bars:[['Without overtime or commission',v.pay],['With usual extras',price(typical)]],
        rows:stage?[['Gap with usual extras',price(positive(goal-typical))]]:[]
      };
    }

    function update(reset=false) {
      clearTimeout(timer);
      const data = {};
      let error = '';
      for (const input of fields) {
        if (guided && stages.slice(stage+1).some(group=>group.contains(input))) continue;
        const help = root.querySelector('#calc-help-' + input.dataset.key);
        if (help.dataset.hint === undefined) help.dataset.hint = help.textContent;
        input.setCustomValidity('');
        input.removeAttribute('aria-invalid');
        help.textContent = help.dataset.hint;
        data[input.dataset.key] = input.valueAsNumber;
        if (!input.validity.valid || !Number.isFinite(input.valueAsNumber)) {
          const unit = input.step === '1' ? 'a whole number' : 'a number with up to two decimal places';
          const message = 'Enter ' + unit + ' from ' + input.min + ' to ' + whole.format(Number(input.max)) + '.';
          help.textContent = message;
          input.setAttribute('aria-invalid', 'true');
          if (!error) error = 'Check the highlighted figures to see an estimate.';
        }
      }
      for (const range of periods) {
        const source = field(range.dataset.period);
        if (source.validity.valid) range.value = source.value;
      }
      let result;
      if (!error) {
        try {
          result = stage < stages.length-1 ? interim(data) : calculate(data);
        } catch (err) {
          if (!(err instanceof RangeError)) throw err;
          error = err.message;
          const input = field('available');
          input.setCustomValidity(error);
          input.setAttribute('aria-invalid', 'true');
          root.querySelector('#calc-help-available').textContent = error;
        }
      }
      if (gapCheck) {
        const valid = field('expenses').validity.valid && field('remaining').validity.valid;
        root.querySelector('[data-support]').textContent= valid ?
          'Monthly income to replace · '+rm(price(positive(sen(data.expenses)-sen(data.remaining))),true) :
          'Complete both monthly amounts to see how much your family would need.';
      }
      const expanded = !reset && output.querySelector('details[open]');
      current = stage < stages.length - 1 ? null : result;
      snapshot = current ? data : null;
      refreshShare();
      tools.hidden = !current;
      if (error) output.textContent = error;
      else {
        output.innerHTML = render(result);
        if (expanded && result.timeline) output.querySelector('details').open = true;
      }
      if(gapCheck)gapCheck(result,reset);
      timer = setTimeout(() => {
        status.textContent = error || result.title + ' ' + rm(result.amount, result.cents);
      }, 350);
    }

    form.addEventListener('input', event => {
      const range = event.target.dataset.period;
      if (range) field(range).value = event.target.value;
      update();
    });
    form.addEventListener('reset', () => setTimeout(()=>guided?changeStage(0,true):update(true), 0));
    form.addEventListener('submit', event => {
      event.preventDefault();
      update();
      if (!form.reportValidity()) return;
      if(stage < stages.length-1) {
        changeStage(stage+1,true);
        return;
      }
      if(!current)return;
      output.focus({ preventScroll:true });
      output.scrollIntoView({ block:'start' });
    });
    if (guided) {
      form.querySelector('[data-prev]').onclick=()=>changeStage(Math.max(0,stage-1),true);
      changeStage(0,false);
    } else update();
  }
  if (typeof module === 'object' && module.exports) module.exports = { models, balance, annuity, render, rm, mount, gapCoverage };
  if (typeof document !== 'undefined') document.querySelectorAll('[data-calculator]').forEach(mount);
})();
