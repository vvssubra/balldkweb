// Run from the project root with node scripts/test-score.cjs
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const R = require('../src/score-engine.js');

const financial = { track: 'financial', goal: 'security' };
const career = { track: 'career', goal: 'leadership' };
const high = (profile, edits = {}) => R.assess(profile, { ...R.templateAnswers(profile, 'high'), ...edits });
const skip = (...ids) => Object.fromEntries(ids.map(id => [id, '__skip__']));
const scores = result => Object.values(result.byPillar).map(s => s.score);
const ids = result => result.alerts.map(alert => alert.id);
const careerGoals = ['insurance', 'unit_trust', 'career_change', 'business', 'leadership', 'income', 'other'];
const financialGoals = ['security', 'income', 'investing', 'legacy', 'business', 'property', 'other'];
const roles = ['employee', 'insurance_agent', 'property_agent', 'business_owner', 'self_employed', 'retired', 'other'];

function test(name, check) {
  check();
  console.log('PASS', name);
}

test('Browser global and CommonJS results agree', () => {
  const browser = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/score-engine.js'), 'utf8'), browser);
  for (const p of [financial, { ...career, goal: 'insurance', switchIntent: 'yes' }]) {
    const a = R.templateAnswers(p, 'low');
    assert.deepEqual(JSON.parse(JSON.stringify(browser.RISE.assess(p, a))), R.assess(p, a));
  }
});

test('Two 15-question tracks and 11 follow-ups have unique IDs and bounded options', () => {
  const questions = [...Object.values(R.QUESTIONS).flat(), ...Object.values(R.MODULES).flat()];
  assert.equal(questions.length, 41);
  assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
  for (const q of questions) {
    assert(q.pillar in R.PILLARS && q.weight > 0 && q.text.endsWith('?') && q.tip);
    assert.equal(q.options.length, new Set(q.options.map(o => o.key)).size);
    assert.equal(q.na, q.options.some(o => o.key === 'na'));
    assert(q.options.every(o => o.label && (o.score === null || (o.score >= 0 && o.score <= 100))));
    assert(q.options.some(o => o.score === 100));
  }
  for (const p of [financial, career]) {
    assert.equal(R.questionsFor(p).length, 15);
    assert(R.questionsFor(p).every(q => q.module === null));
    assert.deepEqual(Object.values(high(p).byPillar).map(x => x.eligible), [4, 4, 4, 3]);
  }
});

test('Exact score and priority baselines on both tracks', () => {
  for (const [p, minimum, pillars] of [[financial, 8, [3, 5, 13, 13]], [career, 12, [3, 14, 11, 18]]]) {
    const low = R.assess(p, R.templateAnswers(p, 'low'));
    assert.deepEqual(scores(low), pillars);
    assert.equal(low.overall, minimum);
    assert.equal(low.priority, 'R');
    assert.equal(low.severity, 3);
    assert.equal(high(p).overall, 100);
    assert.equal(high(p).allStrong, true);
    assert.deepEqual(high(p).alerts, []);
  }
  assert.equal(high(financial, { f_i2: 'negative' }).byPillar.I.score, 68);
  assert.equal(high(financial, { f_i2: 'negative' }).overall, 92);
  // Two exact half-points round up, first 77.5 for Sustain and then 94.5 overall.
  const half = high(financial, { f_s1: 'none' });
  assert.equal(half.byPillar.S.score, 78);
  assert.equal(half.overall, 95);
  assert.equal(high(career, { c_e3: 'none' }).overall, 94);
  assert.equal(high(career, { c_e3: 'none' }).priority, 'E');
  assert.deepEqual([null, 39, 40, 59, 60, 79, 80].map(R.tier), [
    'Insufficient information', 'Needs immediate strengthening', 'Needs attention',
    'Needs attention', 'Developing', 'Developing', 'Strong foundation',
  ]);
});

test('Goal and role routing, including legacy preschool and combined modules', () => {
  const allModules = { ...career, goal: 'insurance', role: 'business_owner', switchIntent: 'yes' };
  assert.deepEqual(R.modulesFor(allModules), ['career_industry', 'career_switch', 'career_business']);
  assert.equal(R.questionsFor(allModules).length, 21);
  assert.equal(R.questionsFor(allModules)[15].module, 'career_industry');
  assert.deepEqual(R.modulesFor({ ...financial, goal: 'property', role: 'business_owner' }), ['financial_investing']);
  assert.deepEqual(R.modulesFor({ ...financial, role: 'business_owner' }), []);
  assert.deepEqual(R.modulesFor({ ...financial, goal: 'legacy', role: 'property_agent' }), []);
  assert.deepEqual(R.modulesFor({ ...financial, goal: 'preschool' }), ['financial_business']);
  assert.deepEqual(R.modulesFor({ ...career, goal: 'career_change' }), ['career_switch']);
  assert.deepEqual(R.modulesFor({ ...career, switchIntent: 'maybe' }), []);
  for (const role of ['property_agent', 'insurance_agent']) {
    assert.deepEqual(R.modulesFor({ ...career, role }), ['career_industry']);
  }
  for (const track of ['financial', 'career']) {
    for (const role of roles) for (const goal of track === 'career' ? careerGoals : financialGoals) {
      const p = { track, role, goal };
      const result = high(p);
      assert.equal(result.overall, 100);
      if (goal === 'other') {
        assert.equal(result.priority, null);
        assert.equal(result.priorityName, 'Strong across all four areas');
        assert.deepEqual(result.reasons, []);
      } else {
        assert(result.priority in R.PILLARS);
        assert(result.priorityReason.includes(result.priorityName));
      }
      assert.deepEqual(result.modules.map(m => m.module), R.modulesFor(p));
      assert(result.modules.every(m => m.total === m.answered));
    }
  }
});

test('Blank answers, unknown options and N/A have different coverage rules', () => {
  for (const p of [financial, career, { ...career, goal: 'insurance', switchIntent: 'yes' }]) {
    const blank = R.assess(p);
    assert.deepEqual(blank, R.assess(p, R.templateAnswers(p, 'unknown')));
    assert.deepEqual(scores(blank), [null, null, null, null]);
    assert.equal(blank.emptySnapshot, true);
    assert.equal(blank.priority, null);
    assert.equal(blank.overall, null);
    assert.equal(blank.confidence, 0);
    assert.equal(blank.unknown.length, 15);
    assert.deepEqual(blank.reasons, []);
    assert.equal(blank.steps.length, 3);
  }
  const na = high(financial, { f_e2: 'na', f_i4: 'na' });
  assert.equal(na.byPillar.E.eligible, 2);
  assert.equal(na.byPillar.I.eligible, 3);
  assert.equal(na.confidence, 100);
  assert.equal(na.overall, 100);
  assert.deepEqual(na.unknown, []);
  const unknown = high(financial, { f_e2: '__skip__' });
  assert.equal(unknown.byPillar.E.eligible, 3);
  assert.equal(unknown.byPillar.E.coverage, 69.7);
  assert.equal(unknown.byPillar.E.score, 100);
  assert.equal(unknown.confidence, 94.6);
  assert.deepEqual(unknown.unknown, ['f_e2']);
  assert.deepEqual(unknown, high(financial, { f_e2: null }));
  const partial = high(financial, { f_e2: 'na', f_e1: '__skip__' });
  assert.equal(partial.byPillar.E.score, null);
  assert.equal(partial.overall, null);
  assert.equal(partial.complete, false);
  assert.equal(partial.emptySnapshot, false);
  assert.equal(partial.priority, null);
  assert.deepEqual(partial.reasons, []);
  const p = { ...career, goal: 'insurance', switchIntent: 'yes' };
  const unanswered = high(p, { c_m_authorisation: 'unknown', c_m_switch: 'undecided' });
  assert.deepEqual(unanswered.modules.map(m => m.answered), [1, 1]);
  assert.equal(unanswered.confidence, 100);
  assert.equal(unanswered.overall, 100);
  assert.deepEqual(ids(unanswered), ['sales_authorisation']);
  assert.equal(unanswered.reasons[0].score, null);
  assert.deepEqual(unanswered, high(p, skip('c_m_authorisation', 'c_m_switch')));
});

test('Weighted coverage cut-offs and minimum response count', () => {
  const enough = high(financial, skip('f_r4', 'f_i3', 'f_i4', 'f_s1', 'f_e1'));
  assert.equal(enough.confidence, 70.4);
  assert.equal(enough.overall, 100);
  // 13.0/18.6 = 69.892...%. Rounding to a whole percent previously unlocked an overall score.
  const border = high(financial, skip('f_r1', 'f_i2', 'f_s1', 'f_e1'));
  assert.deepEqual(scores(border), [100, 100, 100, 100]);
  assert.equal(border.confidence, 69.9);
  assert.equal(border.overall, null);
  assert.equal(border.priority, null);
  assert.match(border.priorityReason, /70%/);
  const below = high(financial, skip('f_r1', 'f_i3', 'f_i4', 'f_s1', 'f_e2'));
  assert.equal(below.byPillar.I.coverage, 60);
  assert.deepEqual(scores(below), [100, 100, 100, 100]);
  assert.equal(below.confidence, 69.4);
  assert.equal(below.overall, null);
  const lowWeight = high(financial, skip('f_i1', 'f_i2'));
  assert.equal(lowWeight.byPillar.I.answered, 2);
  assert.equal(lowWeight.byPillar.I.coverage, 40);
  assert.equal(lowWeight.byPillar.I.score, null);
  assert.equal(lowWeight.overall, null);
  const one = R.assess(financial, { f_r1: 'overdue' });
  assert.equal(one.overall, null);
  assert.equal(one.severity, 3);
  assert.equal(one.emptySnapshot, false);
  assert.equal(one.priority, 'R');
  const onlyOne = R.assess(financial, { f_r1: 'comfortable', f_r2: 'six_plus', f_r3: 'none' });
  assert.deepEqual(scores(onlyOne), [100, null, null, null]);
  assert.equal(onlyOne.priority, null);
  assert.equal(onlyOne.priorityName, 'More information needed');
  assert.doesNotMatch(onlyOne.priorityReason, /lowest/);
  const zero = R.assess(financial, { f_r1: 'overdue', f_r2: 'none', f_r3: 'missed' });
  assert.deepEqual(scores(zero), [0, null, null, null]);
  assert.equal(zero.priority, 'R');
});

test('Household, investment and business checks outrank the average score', () => {
  const property = { ...financial, goal: 'property' };
  const business = { ...financial, goal: 'business' };
  const many = high({ ...financial, dependants: 'yes' },
    { f_r1: 'overdue', f_r3: 'missed', f_r2: 'none', f_i1: 'irregular', f_r4: 'unsure' });
  assert.deepEqual(ids(many), ['cash_crisis', 'debt_arrears', 'dependent_cover', 'fragile_buffer']);
  assert.equal(many.headline, many.alerts[0].title);
  assert.deepEqual(many.steps, many.alerts[0].steps);
  assert.deepEqual(ids(high(financial, { f_r4: 'none' })), []);
  assert.deepEqual(ids(high(financial, { f_r4: 'gap' })), ['coverage_gap']);
  assert.deepEqual(ids(high({ ...financial, dependants: 'yes' }, { f_r4: 'gap' })), ['dependent_cover']);
  assert.deepEqual(ids(high({ ...financial, dependants: 'yes' }, skip('f_r4'))), []);
  const invested = high(property, { f_m_investliquidity: 'essential' });
  assert.equal(invested.overall, 100);
  assert.equal(invested.allStrong, false);
  assert.equal(invested.priority, 'R');
  assert.deepEqual(ids(invested), ['investing_essential']);
  assert.deepEqual(invested.reasons.map(r => r.score), [0]);
  assert.equal(invested.reasons[0].question, R.MODULES.financial_investing[1].text);
  const strained = high(property, { f_m_investliquidity: 'strained' });
  assert.equal(strained.overall, 100);
  assert.equal(strained.allStrong, false);
  assert.equal(strained.priority, 'R');
  assert.deepEqual(ids(strained), ['investing_strain']);
  assert.equal(strained.reasons[0].score, 20);
  assert.deepEqual(ids(high(property, { f_m_property: 'dominates', f_s3: 'illiquid' })), ['concentration']);
  assert.deepEqual(ids(high(business, { f_b_capital: 'borrow', f_b_feasibility: 'idea' })),
    ['investing_essential', 'business_feasibility']);
  assert.deepEqual(ids(high(financial, { f_b_capital: 'borrow', f_m_investliquidity: 'essential' })), []);
});

test('Optional follow-ups exclude inapplicable items and ignore stale answers after a change of goal', () => {
  for (const p of [
    { ...financial, goal: 'business' },
    { ...financial, goal: 'investing' },
    { ...career, goal: 'business' },
  ]) {
    const module = R.modulesFor(p)[0];
    const qs = R.MODULES[module];
    const na = high(p, Object.fromEntries(qs.map(q => [q.id, 'na'])));
    assert.deepEqual(na.modules, [{ module, total: qs.length, answered: 0, eligible: 0, notApplicable: qs.length }]);
    assert.deepEqual(na.alerts, []);
    assert.equal(na.overall, 100);
    assert.equal(na.confidence, 100);
    const unknown = high(p, skip(...qs.map(q => q.id)));
    assert.deepEqual(unknown.modules, [{ module, total: qs.length, answered: 0, eligible: qs.length, notApplicable: 0 }]);
  }
  const assetHolder = { ...financial, role: 'property_agent', goal: 'legacy' };
  assert.deepEqual(ids(high(assetHolder, { f_m_investliquidity: 'strained' })), []);
  const owner = { ...financial, role: 'business_owner', goal: 'security' };
  assert.deepEqual(ids(high(owner, { f_b_capital: 'essential', f_b_feasibility: 'idea' })), []);
});

test('A specific gap leads to a matching exercise, while alerts continue to take precedence', () => {
  for (const [profile, edits, topic] of [
    [financial, { f_e1: 'none' }, /retirement/],
    [financial, { f_s4: 'no_knowledge' }, /loss/],
    [financial, { f_i3: 'none', f_i1: 'stable_one' }, /income stopped/],
    [career, { c_i4: 'notready', c_i2: 'moderate' }, /study/],
    [career, { c_e3: 'none' }, /practise/],
  ]) {
    const z = high(profile, edits);
    assert.match(z.steps.join(' '), topic);
    assert.equal(z.steps.length, 3);
    assert.equal(z.reasons.length, Object.keys(edits).length);
  }
  const urgent = high(financial, { f_e1: 'none', f_r1: 'overdue' });
  assert.equal(urgent.headline, urgent.alerts[0].title);
  assert.deepEqual(urgent.steps, urgent.alerts[0].steps);
  const tie = high(financial, { f_r1: 'often', f_s2: 'no_assets' });
  assert.equal(tie.byPillar.R.score, tie.byPillar.S.score);
  assert.equal(tie.priority, 'R');
  assert.match(tie.priorityReason, /share your lowest/);
});

test('Industry, age, transition and business checks stay tied to active questions', () => {
  for (const goal of ['insurance', 'unit_trust']) {
    const p = { ...career, goal };
    assert.equal(high(p).priority, 'I');
    assert.deepEqual(R.modulesFor(p), ['career_industry']);
    for (const key of ['preparing', 'none', 'unknown']) {
      const z = high(p, { c_m_authorisation: key });
      assert.deepEqual(ids(z), ['sales_authorisation']);
      assert.equal(z.overall, 100);
      assert.equal(z.priority, 'I');
      assert.deepEqual(z.reasons.map(r => r.question), [R.MODULES.career_industry[0].text]);
    }
    const training = high(p, { c_m_clientfit: 'none' });
    assert.deepEqual(ids(training), ['client_training']);
    assert.equal(training.priority, 'S');
    const both = high(p, { c_m_authorisation: 'unknown', c_m_clientfit: 'none' });
    assert.deepEqual(ids(both), ['sales_authorisation', 'client_training']);
    assert.equal(both.priority, 'I');
    assert.equal(both.allStrong, false);
    assert.equal(both.overall, 100);
    assert.equal(both.confidence, 100);
    assert.equal(both.reasons[0].score, null);
    const younger = high({ ...p, ageBand: '18_20' });
    assert.deepEqual(ids(younger), []);
    assert.deepEqual(younger.guidance.map(n => n.id), goal === 'insurance' ? [] : ['unit_trust_age']);
    assert.deepEqual({ ...younger, guidance: [] }, high(p));
    if (goal === 'unit_trust') {
      assert.deepEqual(younger.reasons, []);
      const blank = R.assess({ ...p, ageBand: '18_20' }, {});
      assert.deepEqual(ids(blank), []);
      assert.equal(blank.guidance[0].id, 'unit_trust_age');
      assert.equal(blank.priority, null);
      assert.equal(blank.emptySnapshot, true);
      assert.equal(blank.overall, null);
      assert.equal(blank.confidence, 0);
    }
  }
  const changing = { ...career, goal: 'career_change' };
  assert.deepEqual(ids(high(career, { c_r2: 'overdue' })), ['career_arrears']);
  assert.deepEqual(ids(high(changing, { c_r1: 'under_one', c_m_switch: 'immediate' })), ['switch_runway']);
  for (const key of [null, undefined, 'undecided', '__skip__', 'gradual']) {
    assert.deepEqual(ids(high(changing, { c_r1: 'under_one', c_m_switch: key })), []);
  }
  assert.deepEqual(ids(high({ ...career, role: 'business_owner' }, { c_m_unit: 'unclear' })), ['weak_business_model']);
  assert.deepEqual(ids(high({ ...career, role: 'business_owner' }, { c_m_team: 'stops' })), ['business_continuity']);
  assert.deepEqual(ids(high(changing, { c_m_offer: 'claims', c_m_switch: 'immediate' })), ['unverified_earnings']);
  assert.deepEqual(ids(high(changing, { c_m_offer: 'none', c_m_switch: 'immediate', c_r1: 'none' })),
    ['switch_runway', 'unverified_earnings']);
  assert.deepEqual(ids(high(career, { c_m_authorisation: 'none', c_m_switch: 'immediate', c_m_unit: 'unclear' })), []);
});

test('Invalid tracks or active response keys are rejected', () => {
  for (const bad of [undefined, {}, { track: 'other' }, { track: '__proto__' }]) {
    assert.throws(() => R.questionsFor(bad));
    assert.throws(() => R.assess(bad, {}));
  }
  for (const key of ['na', 'unrecognised', 0, true, '']) {
    assert.throws(() => R.assess(financial, { f_i2: key }), /Invalid answer/);
  }
  assert.throws(() => R.assess({ ...career, goal: 'insurance' }, { c_m_authorisation: 'na' }), /Invalid answer/);
});

test('All 65,536 core answer and skip patterns respect the exact weighted thresholds', () => {
  for (const profile of [financial, career]) {
    const qs = R.QUESTIONS[profile.track];
    const max = R.templateAnswers(profile, 'high');
    const weights = qs.map(q => Math.round(q.weight * 10));
    const total = weights.reduce((a, b) => a + b, 0);
    for (let mask = 0; mask < 2 ** qs.length; mask++) {
      const answers = { ...max };
      let covered = total;
      for (let i = 0; i < qs.length; i++) {
        if ((mask & (1 << i)) === 0) continue;
        answers[qs[i].id] = '__skip__';
        covered -= weights[i];
      }
      const z = R.assess(profile, answers);
      const scorable = Object.values(z.byPillar).every(p => p.score !== null);
      const expected = scorable && covered * 10 >= total * 7;
      assert.equal(z.complete, expected);
      assert.equal(z.overall, expected ? 100 : null);
      if (!expected) assert.equal(z.priority, null);
    }
  }
});

test('10,000 seeded cases across both tracks are bounded, deterministic and cover each score band', () => {
  let state = 20261011;
  function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const pick = list => list[Math.floor(random() * list.length)];
  for (const track of ['financial', 'career']) {
    const bands = [0, 0, 0, 0];
    let incomplete = 0;
    for (let i = 0; i < 5000; i++) {
      const p = {
        track, role: pick(roles), goal: pick(track === 'financial' ? financialGoals : careerGoals),
        dependants: pick(['yes', 'no', 'unsure']), switchIntent: pick(['yes', 'no', 'maybe']),
        ageBand: pick(['18_20', '21_24', '45_54', '65_plus']),
      };
      const a = {};
      // Mix uniform, high-leaning, low-leaning and skipped responses for coverage.
      const pool = i % 4;
      for (const q of R.questionsFor(p)) {
        if (pool === 3 && random() < 0.3) a[q.id] = '__skip__';
        else if (pool === 1 && random() < 0.7) a[q.id] = q.options[0].key;
        else if (pool === 2 && random() < 0.7) a[q.id] = q.options.filter(o => o.score !== null).at(-1).key;
        else a[q.id] = pick(q.options).key;
      }
      const z = R.assess(p, a);
      assert.deepEqual(z, R.assess(p, a));
      assert.deepEqual(z.alerts, R.alertsFor(p, a));
      if (z.alerts.length) assert.equal(z.alerts[0].responseIds.length, z.reasons.length);
      assert.equal(z.complete, z.overall !== null);
      assert(z.confidence >= 0 && z.confidence <= 100);
      if (!z.complete && !z.alerts.length) assert.equal(z.priority, null);
      for (const value of [z.overall, ...scores(z)]) {
        assert(value === null || (Number.isInteger(value) && value >= 0 && value <= 100));
      }
      if (z.overall === null) incomplete++;
      else bands[z.overall < 40 ? 0 : z.overall < 60 ? 1 : z.overall < 80 ? 2 : 3]++;
    }
    assert(incomplete && bands.every(count => count > 0));
    console.log(track, 'synthetic counts for 0–39, 40–59, 60–79, 80–100', bands, 'incomplete', incomplete);
  }
});
