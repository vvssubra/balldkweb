import riseModel from './score-engine.js';
import calcModel from './calculators.js';
import {resultTools} from './resources.mjs';

// Store a snapshot built from the same question bank, limits and maths as the
// on-screen report. Only identifiers, checked choices and numbers come in.
// Never render or save user-supplied labels, recommendations or markup.
function resultFields(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
}

// Open with the issue behind the leading check. No answers, names, scores
// or amounts are copied into the suggestion or sent as a message.
const resultOpeners = {
  cash_crisis:'Would it help to put your next payday and the bills due before then side by side?',
  debt_arrears:'Which payment would you most like to sort out first?',
  fragile_buffer:'If your next payment comes in late, which expense would you need to cover first?',
  dependent_cover:'If your income stopped, which family costs would you most want covered?',
  coverage_gap:'What situation would you like to check against your insurance or takaful benefits?',
  investing_essential:'Which expenses would still need to be covered if this idea took longer to pay off?',
  investing_strain:'When would you need access to the money again?',
  concentration:'If it took longer than expected to sell, what would you want to have available in the meantime?',
  business_feasibility:'What would it cost to keep the business running through a quiet month?',
  career_arrears:'Before discussing a career move, what would make the next month more manageable for you?',
  switch_runway:'What would you need in place between your last salary and your first payment in a new role?',
  sales_authorisation:'Which part of the role would you like to understand first, the training or the approvals required?',
  client_training:'Would you like to walk through a first conversation with a client together?',
  unverified_earnings:'Would it help to compare pay, expenses and payment dates in a slower month?',
  business_continuity:'Which task would you most like someone else to handle when you’re away?',
  weak_business_model:'Could we take one typical sale and work out what is left after costs?'
};

function scorecardReport(input, path) {
  if (!resultFields(input, ['consent','profile','answers']) || input.profile?.track !== path) return;
  const {profile, answers} = input;
  const intro = riseModel.profileQuestions(profile);
  if (!resultFields(profile, ['track', ...intro.map(q => q.id)])) return;
  const rows = [];
  function append(q, value, section) {
    const choice = riseModel.responseOptions(q).find(o => o.key === value);
    if (!choice) return false;
    rows.push({section,question:q.text,answer:choice.label,focus:false});
    return true;
  }
  for (const q of intro) if (!append(q, profile[q.id], 'Goal and background')) return;
  const questions = riseModel.questionsFor(profile);
  if (!resultFields(answers, questions.map(q => q.id))) return;
  for (const q of questions) {
    const section = q.module ? riseModel.moduleTitles[q.module] : riseModel.PILLARS[q.pillar];
    if (!append(q, answers[q.id], section)) return;
  }
  const r = riseModel.assess(profile, answers);
  const first = r.alerts[0];
  const focusIds = new Set(first?.responseIds ?? r.reasons.map(x=>x.id));
  questions.forEach((q, i) => {rows[intro.length+i].focus = focusIds.has(q.id)});
  return {
    kind:'rise', title:(path === 'career' ? 'Career' : 'Financial')+' R.I.S.E.™ Scorecard',
    summary:r.headline, score:r.overall, priority:r.priorityName, reason:r.priorityReason,
    opener:resultOpeners[first?.id] || riseModel.reflection(profile,r), steps:r.steps,
    pillars:Object.values(r.byPillar).map(({name,score}) => ({name,score})),
    answers:rows,
    metrics:[
      {label:'Goal',value:rows[0].answer},
      {label:'Core question coverage',value:r.confidence+'%'},
      {label:'Scorecard method',value:r.version},
      ...r.modules.map(m=>({label:riseModel.moduleTitles[m.module],value:m.answered+' of '+m.eligible+' follow-ups answered'})),
      ...[...r.alerts.slice(1),...r.guidance].map(x=>({label:x.title,value:x.reason}))
    ],
    disclaimer:r.disclaimer
  };
}

function calculatorReport(input, resource) {
  const tool = resultTools.find(t => t.id === resource);
  if (!tool || !resultFields(input, tool.checks.length ? ['consent','values','checks'] : ['consent','values'])) return;
  const {values,checks} = input;
  if (!resultFields(values, tool.fields.map(f => f.key))) return;
  const {rm,models} = calcModel;
  const answers = [];
  for (const {key,min,max,unit,name} of tool.fields) {
    const value = values[key];
    const decimal = unit === 'RM' || unit === '%';
    if (!Number.isFinite(value) || value < min || value > max ||
        (decimal ? Math.round(value*100)/100 !== value : !Number.isInteger(value))) return;
    answers.push({section:'Figures entered',question:name,answer:unit==='RM'?rm(value,true):value+' '+unit,focus:false});
  }
  if (tool.checks.length) {
    if (!Array.isArray(checks) || checks.length!==tool.checks.length || !checks.every(v => typeof v === 'boolean')) return;
    tool.checks.forEach((question,i)=>answers.push({section:'Protection checks',question,
      answer:checks[i]?'Checked':'Not ticked',focus:!checks[i]}));
  }
  const r = models[resource](values);
  if (!Number.isFinite(r.amount)) return;
  const metrics = [...r.bars,...r.rows].map(([label,v]) => ({label,value:typeof v==='number'?rm(v,r.cents):v}));
  if (r.alternate) metrics.unshift({label:r.alternate[0],value:rm(r.alternate[1],true)});
  if (checks) metrics.push(
    {label:'Protection checks',value:checks.filter(Boolean).length+' of '+checks.length+' checked'},
    {label:'Cover and savings',value:calcModel.gapCoverage(r)}
  );
  const starters = {
    'insurance-gap':'Which family expense would you like to check against your existing cover first?',
    'cash-flow':'Which cost tends to catch you by surprise between paydays?',
    'income-growth':'How much extra time would fit around your work and family commitments?',
    investment:'When might you need this money, and how would a lower return affect that plan?',
    education:'Which course and start date did you have in mind for your child?',
    retirement:'What would a comfortable month in retirement look like for you?',
    estate:'Who could help your family pay the immediate bills while records are being sorted out?'
  };
  // Point to the inputs worth confirming, without inferring a financial
  // condition. People may simply be exploring an example.
  const confirm = {
    'insurance-gap':[],
    'cash-flow':['pay', 'annual'],
    'income-growth':['hours', 'hourly'],
    investment:['years','rate'],
    education:['cost','years'],
    retirement:['spend','duration'],
    estate:['costs','available']
  };
  tool.fields.forEach(({key},i)=>{answers[i].focus=confirm[resource].includes(key)});
  return {
    kind:'calculator',title:tool.title,score:null,summary:rm(r.amount,r.cents),priority:r.title,
    reason:r.note,opener:starters[resource],steps:[r.action],pillars:[],answers,metrics,
    disclaimer:'An illustration based on the figures entered, which may include example values. Confirm the inputs before discussing options. Figures are rounded for display.'
  };
}

// null means that nothing was shared. false means the request must be rejected.
export function sharedResult(data, resource) {
  if (!Object.hasOwn(data,'result')) return null;
  const input = data.result;
  if (data.consent!==true || data.intent==='guide' || input?.consent!=='share_report_v1') return false;
  try {
    const snapshot = resource==='rise' ? scorecardReport(input,data.path) :
      data.path==='financial' ? calculatorReport(input,resource) : null;
    if (!snapshot || (Object.hasOwn(data,'score') && snapshot.score !== data.score)) return false;
    const json = JSON.stringify({version:1,consent:'share_report_v1',...snapshot});
    return json.length <= 30000 ? json : false;
  } catch {
    // Cross-field errors such as accessible cash exceeding cash held.
    return false;
  }
}
