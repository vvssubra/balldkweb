// Run from the project root with node scripts/test-calculators.cjs
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { models, balance, annuity, render, rm, mount } = require('../src/calculators.js');
const pageList = import('../src/resources.mjs').then(m => m.resourcePages);
const close = (value, expected) => assert.ok(Math.abs(value - expected) <= Math.max(1, Math.abs(expected)) * 1e-9,
  'Expected ' + expected + ', received ' + value);
const saved = (initial, monthly, rate, years) => {
  let total = initial;
  for (let i = 0; i < years * 12; i++) total = total * Math.pow(1 + rate / 100, 1 / 12) + monthly;
  return total;
};
const controls = html => Array.from(html.matchAll(/<input [^>]*data-key="[^"]+"[^>]*>/g), match =>
  Object.fromEntries(Array.from(match[0].matchAll(/([\w-]+)="([^"]*)"/g), item => [item[1], item[2]])));

test('Directory and seven indexable calculators with contextual contact and references', async () => {
  const pages = await pageList;
  assert.equal(pages.length, 8);
  assert.equal(pages[0][0], '/resources/');
  const hub = pages[0][3]();
  assert.match(hub, /href="\/scorecard\/"/);
  const messages = new Set();
  for (const [path, title, description, body] of pages.slice(1)) {
    const id = path.split('/')[2];
    const html = body();
    assert(hub.includes('href="' + path + '"'));
    assert(title && description && models[id]);
    assert.equal(html.match(/<h1[ >]/g).length, 1);
    assert(html.includes('data-calculator="' + id + '"'));
    assert(html.includes('data-enquiry="' + id + '"'));
    assert(html.indexOf('</form>') < html.indexOf('data-enquiry'));
    assert.match(html,/data-save-result/);
    assert.match(html,/data-print-result/);
    assert.doesNotMatch(html,/Monthly family shortfall|<details[^>]+open>/);
    if(id==='cash-flow'||id==='income-growth'){
      assert.match(html,/data-guided/);
      assert.equal(html.match(/data-stage=/g).length,3);
    }
    const url = new URL(html.match(/href="(https:\/\/wa\.me\/[^"]+)"/)[1]);
    assert.deepEqual([...url.searchParams.keys()], ['text']);
    const message = url.searchParams.get('text');
    assert(!/\d/.test(message));
    messages.add(message);
    assert.match(html, /class="calc-sources"[^<]*<a href="https:\/\//);
    const fields = controls(html);
    assert(fields.length >= 5);
    for (const f of fields) {
      assert(!f.name); // Browser form submission cannot put these amounts in a query string.
      assert(html.includes('for="' + f.id + '"'));
      assert(html.includes('id="' + f['aria-describedby'] + '"'));
    }
    for (const key of ['value', 'min', 'max']) {
      const data = Object.fromEntries(fields.map(f => [f['data-key'], Number(f[key])]));
      const result = models[id](data);
      assert(Number.isFinite(result.amount));
      assert(result.action);
      assert(!/NaN|Infinity|undefined/.test(render(result)));
    }
  }
  assert.equal(messages.size, 7);
});

test('No storage or transport in the standalone calculation script', () => {
  const src = fs.readFileSync(require.resolve('../src/calculators.js'), 'utf8');
  assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie|location\./);
  let selector;
  vm.runInNewContext(src, { document:{ querySelectorAll(s) { selector = s; return []; } } });
  assert.equal(selector, '[data-calculator]');
});

test('Gap uses household shortfall, debts, savings and existing cover once and never goes negative', () => {
  const a = { expenses:5000, remaining:2000, years:10, debts:180000, extra:40000, cash:50000, cover:250000 };
  assert.equal(models['insurance-gap'](a).amount, 280000);
  assert.equal(models['insurance-gap'](a).rows[0][1],3000);
  assert.equal(models['insurance-gap']({...a, remaining:5500,cash:0,cover:0}).amount,220000);
  assert.equal(models['insurance-gap']({ ...a, years:0 }).amount, 0);
  assert.equal(models['insurance-gap']({ ...a, cover:1000000 }).amount, 0);
  assert.equal(models['insurance-gap']({ ...a, years:0, cash:0, cover:0 }).amount, 220000);
});

test('RM10,000 invested for ten years at an illustrative 5% includes no hidden deposits', () => {
  const v = { initial:10000, monthly:0, years:10, rate:5, inflation:3 };
  const x = models.investment(v);
  close(x.amount, 16288.94626777442);
  close(x.rows[2][1], x.amount / 1.03 ** 10);
  assert.equal(x.timeline.length, 11);
  assert.equal(x.timeline.at(-1)[2], x.amount);
  assert.equal(x.bars[1][1], x.amount);
  assert(x.bars[0][1] < x.amount && x.bars[2][1] > x.amount);
  assert.equal(rm(x.amount), 'RM 16,289');
  assert.equal(rm(-250), '−RM 250');
  assert.equal(rm(0.05), 'RM 0.05');
  assert.equal(balance({ ...v, rate:0, monthly:150 }), 28000);
  assert(models.investment({ ...v, rate:-2 }).rows[1][1] < 0);
});

test('Month-end contributions match independent month-by-month balances across 250 scenarios', () => {
  for (const rate of [-10, -1.75, 0, 4.25, 20]) {
    for (let years = 1; years <= 50; years++) {
      close(balance({ initial:1500, monthly:321.54, years, rate }), saved(1500,321.54,rate,years));
    }
  }
  assert.equal(annuity(0, 10), 120);
  assert.equal(annuity(5, 0), 0);
});

test('Education alternatives independently reach the inflated target, including immediate enrolment', () => {
  const v = { cost:100000, initial:10000, years:10, inflation:3, rate:5 };
  const x = models.education(v);
  close(x.amount, 765.09635246448);
  close(x.alternate[1], 72504.8076929867);
  for (const rate of [-5, 0, 4.5, 10]) {
    const p = models.education({ ...v, rate });
    const target = v.cost * 1.03 ** 10;
    close(saved(v.initial, p.amount, rate, 10), target);
    close(saved(v.initial + p.alternate[1], 0, rate, 10), target);
  }
  const now = models.education({ ...v, years:0 });
  assert.equal(now.amount, 90000);
  assert.equal(now.alternate, null);
  assert.equal(models.education({ ...v, initial:200000 }).amount, 0);
  assert.equal(models.education({ ...v, inflation:0, rate:0 }).amount, 750);
});

test('Estate inventory does not add accessible amounts twice and preserves negative totals', () => {
  const v = { cash:40000, property:450000, other:90000, debts:165000, costs:15000, available:5000 };
  assert.equal(models.estate(v).amount, 400000);
  assert.equal(models.estate(v).rows.at(-1)[1], 10000);
  assert.equal(models.estate({ ...v, available:40000 }).amount, 400000);
  assert.equal(models.estate({ ...v, debts:600000 }).amount, -35000);
  assert.throws(() => models.estate({ ...v, available:40001 }), RangeError);
});

test('Retirement target funds each beginning-of-month payment with independent backward discounting', () => {
  const v = { years:20, duration:25, spend:3500, initial:100000, monthly:1000, inflation:3, rate:5, post:3 };
  for (const post of [-3, 0, 3, 5, 8]) {
    const x = models.retirement({ ...v, post });
    let need = 0;
    for (let m = v.duration * 12 - 1; m >= 0; m--) {
      need = need / (1 + post / 100) ** (1 / 12) + v.spend * 1.03 ** (v.years + m / 12);
    }
    close(x.bars[0][1], need);
    close(x.amount, Math.max(0, need - saved(v.initial, v.monthly, v.rate, v.years)));
    close(saved(v.initial, v.monthly + x.rows[2][1], v.rate, v.years), need);
  }
  const now = models.retirement({ ...v, years:0, post:0, inflation:0 });
  assert.equal(now.amount, 3500 * 12 * 25 - 100000);
  assert.equal(now.rows.length, 3);
  assert.equal(models.retirement({ ...v, spend:0 }).amount, 0);
});

test('Input, range, reset, invalid fields and result navigation on the browser adapter', async () => {
  const html = (await pageList).find(([path]) => path === '/resources/investment/')[3]();
  const fields = controls(html).map(f => ({
    ...f, dataset:{ key:f['data-key'] }, get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); },
    get validity() { return { valid:this.value !== '' && this.valueAsNumber >= +this.min && this.valueAsNumber <= +this.max }; },
    setCustomValidity(){}, setAttribute(k,v){this[k]=v;}, removeAttribute(k){delete this[k];},
  }));
  const handlers = {};
  const range = { dataset:{period:'years'} };
  const output = { querySelector(){return null;}, focus(){this.focused=true;}, scrollIntoView(){this.scrolled=true;} };
  const form = {
    querySelectorAll:s => s === '[data-key]' ? fields : [range],
    addEventListener:(type, fn) => {handlers[type]=fn;},
    reportValidity:() => fields.every(f => f.validity.valid),
  };
  const nodes = { '[data-calc-output]':output, '[data-calc-inputs]':form, '[data-calc-status]':{} };
  mount({ dataset:{ calculator:'investment' }, querySelector:s => nodes[s] ||= {dataset:{},textContent:''} });
  assert.match(output.innerHTML, /RM 16,289/);
  range.value = '1';
  handlers.input({ target:range });
  assert.match(output.innerHTML, /RM 10,500/);
  fields[0].value = '';
  handlers.input({target:fields[0]});
  assert.equal(fields[0]['aria-invalid'], 'true');
  assert.match(output.textContent, /Check/);
  fields[0].value = '10000';
  handlers.reset();
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(fields[0]['aria-invalid'], undefined);
  let prevented = false;
  handlers.submit({preventDefault(){prevented=true;}});
  assert(prevented && output.focused && output.scrolled);
});

test('Cash flow separates annual bills, emergency reserves and the transfer the household can support', () => {
  const v = {pay:6800, fixed:2200, loans:750, living:1650, annual:3600, flex:700, reserve:6000, months:6, save:800};
  const model = models['cash-flow'];
  const result = model(v);
  assert.equal(result.amount,1200);
  assert.deepEqual(result.rows.map(r=>r[1]), [300,4900,29400,23400,800,'30 months']);
  const stretched = model({...v,save:1500});
  assert.equal(stretched.rows[4][1],1200);
  assert.equal(stretched.rows[5][1],'20 months');
  const deficit = model({...v,pay:5000});
  assert.equal(deficit.amount,600);
  assert.match(deficit.title,/gap/);
  assert.equal(deficit.rows[4][1],0);
  assert.equal(deficit.rows[5][1],'No monthly transfer');
  assert.equal(model({...v,reserve:29400,save:0}).rows[5][1],'Already covered');
  assert.equal(model({...v,annual:3600.01}).rows[0][1],300.01);
  assert.equal(model({...v,annual:3600.01}).amount,1199.99);
});

test('Income target distinguishes regular pay, usual overtime and earnings after both kinds of costs', () => {
  const v = {pay:4500,variable:650,expenses:4600,goal:500,hours:24,hourly:40,variableCost:6,fixedCost:60};
  const model = models['income-growth'];
  const result = model(v);
  assert.equal(result.amount,600);
  assert.deepEqual(result.rows.map(r=>r[1]),[0,756,0,'20 hours',33.5]);
  const fewer=model({...v,hours:19});
  assert.equal(fewer.rows[2][1],14);
  assert.match(fewer.action,/1 more hour /);
  assert.equal(fewer.rows[4][1],40.74);
  assert.equal(model({...v,variable:50}).rows[0][1],550);
  assert.equal(model({...v,hours:0}).rows.at(-1)[1],'No paid hours');
  assert.equal(model({...v,hourly:6}).rows[3][1],'Costs too high');
  const loss=model({...v,hourly:3});
  assert.equal(loss.rows[1][1],-132);
  assert.equal(loss.rows[2][1],732);
  assert.equal(model({...v,pay:6000}).amount,0);
  assert.match(model({...v,pay:6000,hourly:2}).action,/cost more/);
  for(let hours=1;hours<=65;hours++) {
    const minRate=model({...v,hours}).rows[4][1];
    assert.equal(model({...v,hours,hourly:minRate}).rows[2][1],0);
    assert(model({...v,hours,hourly:minRate-.01}).rows[2][1]>0);
  }
});

test('Retirement only funds spending left after inflation-linked monthly income', () => {
  const v={years:0,duration:10,spend:3500,pension:1500,initial:100000,monthly:0,inflation:0,rate:5,post:0};
  assert.equal(models.retirement(v).amount,140000);
  assert.equal(models.retirement({...v,pension:4500}).amount,0);
});

test('Each guided route supports forward, invalid input, back, reset and a local plan download', async () => {
  for(const id of ['cash-flow','income-growth']) {
    const html=(await pageList).find(([path])=>path==='/resources/'+id+'/')[3]();
    const groups=[...html.matchAll(/<fieldset[^>]*data-stage="(\d)"[^>]*>([\s\S]+?)<\/fieldset>/g)].map(([,num,markup])=>{
      const fields=controls(markup).map(f=>({
        ...f,dataset:{key:f['data-key'],unit:f['data-unit'],label:f['data-label']},
        get valueAsNumber(){return this.value===''?NaN:+this.value;},
        get validity(){return {valid:this.value!==''&&this.valueAsNumber>=+this.min&&this.valueAsNumber<=+this.max};},
        setCustomValidity(){},setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];}
      }));
      return {fields,contains(el){return fields.includes(el)}};
    });
    const handlers={},fields=groups.flatMap(g=>g.fields);
    const controlsByName={'[data-calc-heading]':{focus(){},scrollIntoView(){}},'[data-prev]':{},'progress':{},'[type=submit]':{}};
    const form={
      querySelectorAll:s=>s==='[data-stage]'?groups:s==='[data-key]'?fields:[],
      querySelector:s=>controlsByName[s],
      addEventListener:(event,fn)=>{handlers[event]=fn;},
      reportValidity:()=>groups.filter(g=>!g.disabled).every(g=>g.fields.every(f=>f.validity.valid))
    };
    const output={querySelector:()=>null,focus(){this.focused=true;},scrollIntoView(){}};
    const nodes={'[data-calc-output]':output,'[data-calc-inputs]':form,'[data-calc-status]':{},
      'h1':{textContent:id},'.calc-ask a':{href:'https://wa.me/000?text=question'}};
    const root={dataset:{calculator:id,guided:''},querySelector:s=>nodes[s]||={dataset:{},textContent:''}};
    const go=()=>handlers.submit({preventDefault(){}});
    let blob,download;
    const src=fs.readFileSync(require.resolve('../src/calculators.js'),'utf8');
    vm.runInNewContext(src,{document:{querySelectorAll:()=>[root],createElement:()=>({click(){download=this.download}})},
      URL:{createObjectURL(b){blob=b;return 'blob:mock';},revokeObjectURL(){}},Blob,
      setTimeout:(fn,ms)=>ms===0?fn():undefined,clearTimeout(){}});
    assert.deepEqual(groups.map(g=>g.hidden),[false,true,true]);
    assert.equal(nodes['[data-result-tools]'].hidden,true);
    const before=fields[0].value;
    fields[0].value='';go();
    assert.equal(fields[0]['aria-invalid'],'true');
    assert.equal(groups[0].hidden,false);
    fields[0].value=before;go();
    assert.deepEqual(groups.map(g=>g.hidden),[true,false,true]);
    go();
    assert.deepEqual(groups.map(g=>g.hidden),[true,true,false]);
    assert.equal(nodes['[data-result-tools]'].hidden,false);
    controlsByName['[data-prev]'].onclick();
    assert.equal(nodes['[data-result-tools]'].hidden,true);
    go();go();
    assert.equal(output.focused,true);
    nodes['[data-save-result]'].onclick();
    assert.equal(download,'Balla-DK-'+id+'.txt');
    const text=await blob.text();
    assert.match(text,/One thing to try/);
    assert.doesNotMatch(text,/undefined|NaN|Infinity/);
    handlers.reset();
    assert.deepEqual(groups.map(g=>g.hidden),[false,true,true]);
  }
});
