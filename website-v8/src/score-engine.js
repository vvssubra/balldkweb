/* R.i.S.E.™ educational scorecard. The same rules run in the browser and Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.RISE = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const goal={
   financial:[['security','Protect my family'],['income','Manage income and spending'],['investing','Save or invest for the future'],['property','Plan around property'],['business','Manage business finances'],['legacy','Plan for retirement or legacy']],
   career:[['insurance','Become a life insurance agent'],['unit_trust','Become a unit trust consultant'],['career_change','Change careers'],['business','Build a business'],['leadership','Develop as a leader'],['income','Grow my earning skills']]
  };
  const moduleTitles={financial_investing:'Investment access',financial_business:'Business planning',career_industry:'Agency readiness',career_switch:'Career change',career_business:'Business development'};
  const profileQuestions=profile=>{
   const list=[['goal','What would you like to work on first?',[...goal[profile.track],['other','I’m still figuring that out']]],['role','Which best describes your work today?',[
   ['employee','I’m employed'],['insurance_agent','I work in insurance'],['property_agent','I work in property sales'],['business_owner','I run a business'],['other','Another situation or prefer not to say']]]];
   if(profile.track==='financial')list.push(['dependants','Does anyone depend on your income?',[['yes','Yes'],['no','No'],['unsure','I’m not sure or prefer not to say']]]);
   else{
   if(profile.goal!=='career_change')list.push(['switchIntent','Are you considering leaving your current work?',[['yes','Yes, I’m planning a change'],['maybe','I’m exploring my options'],['no','No, or this doesn’t apply']]]);
   if(profile.goal==='unit_trust')list.push(['ageBand','Which age group are you in?',[['18_20','18 to 20'],['21_plus','21 or older'],['unknown','Another age or prefer not to say']]]);
   }
   return list.map(([id,text,choices])=>({id,text,options:choices.map(([key,label])=>({key,label})),profile:true}));
  };
  function responseOptions(q){
   const opts=q.options.slice();
   if(!q.profile&&!opts.some(o=>o.score===null&&o.key!=='na'))opts.push({key:'__skip__',label:'I’m not sure'});
   return opts;
  }
  function reflection(profile,r){
   const finance=profile.track==='financial';
   const financePrompts={R:'If one salary stopped, which household bill would need attention first?',I:'What’s left in a month without bonus or overtime?',S:'When will you need the money, and what might get in the way?',E:'Who knows where to find your family’s important records?'};
   const careerPrompts={R:'How would you manage the bills before your first commission?',I:'What would you need to confirm before accepting the role?',S:'Which conversation will you follow up on this week?',E:'Which skill could you help a new agent practise?'};
   return (!r.complete&&!r.alerts.length)?'Which answer would be easiest to check today?':r.allStrong?'What is worth repeating over the next three months?':(finance?financePrompts:careerPrompts)[r.priority];
  }

  const PILLARS = { R: 'Restore', I: 'Income', S: 'Sustain', E: 'Empire' };
  const WEIGHTS = {
    financial: { R: 0.30, I: 0.25, S: 0.25, E: 0.20 },
    career: { R: 0.20, I: 0.30, S: 0.25, E: 0.25 },
  };
  const order = Object.keys(PILLARS);
  const O = (key, label, score) => ({ key, label, score });
  function Q(id, pillar, text, options, weight, tip) {
    const na = options.some(option => option.key === 'na');
    return { id, pillar, text, options, weight, tip, na };
  }

  const QUESTIONS = {
    financial: [
      Q('f_r1', 'R', 'How have you managed essential bills over the past three months?', [
        O('comfortable', 'Paid on time with money to spare', 100),
        O('usually', 'Paid on time with little money left', 75),
        O('sometimes', 'Struggled in one month', 40),
        O('often', 'Struggled most months', 15),
        O('overdue', 'Some bills are still overdue', 0),
      ], 1.5, 'Include housing, food, utilities and travel to work. If bills are overdue, choose that option.'),
      Q('f_r2', 'R', 'How long could your available savings cover essential expenses?', [
        O('six_plus', '6 months or more', 100),
        O('three_five', '3 to under 6 months', 80),
        O('one_two', '1 to under 3 months', 45),
        O('under_one', 'Less than a month', 15),
        O('none', 'I have no savings I can use now', 0),
      ], 1.5, 'Count money you could use without borrowing or selling property.'),
      Q('f_r3', 'R', 'How have repayments fitted into your budget over the past three months?', [
        O('none', 'I had no repayments due', 100),
        O('easy', 'I paid on time with room to spare', 85),
        O('tight', 'I paid on time with little room left', 45),
        O('missed', 'I missed a payment or fell behind', 0),
      ], 1.5, 'Include loans, credit cards and instalments.'),
      Q('f_r4', 'R', 'What do you know about your current insurance or takaful cover?', [
        O('reviewed', 'I checked this year and found no obvious gaps', 100),
        O('some', 'I know the main benefits from an earlier review', 65),
        O('unsure', 'I have cover but haven’t checked the benefits', 35),
        O('gap', 'I’ve identified a gap that matters to me', 15),
        O('none', 'I have no cover', 15),
      ], 1, 'Think about your personal and workplace cover together.'),
      Q('f_i1', 'I', 'How predictable is your household income for the next three months?', [
        O('stable_diverse', 'Several sources look reliable', 100),
        O('stable_one', 'One main source looks reliable', 75),
        O('variable', 'Amounts vary but usually cover the basics', 55),
        O('irregular', 'I expect some gaps between payments', 20),
        O('none', 'I have no regular income in sight', 0),
      ], 1.4, 'Include any regular income, such as a salary, commission or pension.'),
      Q('f_i2', 'I', 'What was left after your usual expenses and repayments over the past three months?', [
        O('large_surplus', 'A comfortable amount most months', 100),
        O('modest_surplus', 'Some money left most months', 75),
        O('small_surplus', 'A little left in just one month', 40),
        O('break_even', 'I usually broke even', 15),
        O('negative', 'I often spent more than I received', 0),
      ], 1.6, 'Think about typical spending before transferring money into savings.'),
      Q('f_i3', 'I', 'If your main income stopped, what other income could you count on?', [
        O('resilient', 'Enough to cover all essential costs', 100),
        O('some', 'Enough to cover some costs', 70),
        O('limited', 'A possible source I haven’t confirmed', 35),
        O('none', 'I have no other source in mind', 10),
      ], 1, 'Consider another earner in the household or work you could take on.'),
      Q('f_i4', 'I', 'How far have you planned your next step to maintain or grow your earnings?', [
        O('clear', 'I have a specific step and a date', 100),
        O('some', 'I’ve identified a few realistic options', 70),
        O('unclear', 'I have a goal but no clear next step', 40),
        O('none', 'I haven’t considered it yet', 15),
        O('na', 'This doesn’t apply to me', null),
      ], 1, 'A step could be practising a skill or discussing your role. You can mark this as inapplicable if you’ve retired.'),
      Q('f_s1', 'S', 'In how many of the past six months did you set money aside for a longer-term goal?', [
        O('consistent', 'All six months', 100),
        O('mostly', 'Four or five months', 75),
        O('sometimes', 'One to three months', 45),
        O('none', 'None of the past six months', 10),
      ], 1.2, 'A longer-term goal could be a child’s education or retirement.'),
      Q('f_s2', 'S', 'How are your savings and investments spread out?', [
        O('diverse', 'Across several types with no large single holding', 100),
        O('some', 'Across a few types with one larger holding', 75),
        O('mostly_one', 'Mostly in one place, such as a property or business', 30),
        O('no_assets', 'I have no savings or investments yet', 15),
      ], 1.3, 'Think about where most of the value sits, even if you have many accounts.'),
      Q('f_s3', 'S', 'Could you access the money you expect to need over the next year?', [
        O('matched', 'Yes, when each expense is due', 100),
        O('mostly', 'Most of it would be available on time', 75),
        O('limited', 'Some expenses depend on selling an asset', 40),
        O('illiquid', 'Most of the money is tied up', 15),
        O('no_plan', 'I haven’t checked yet', 25),
      ], 1.2, 'Consider planned costs such as school fees, a move or repairs.'),
      Q('f_s4', 'S', 'How would you check the risks of an investment?', [
        O('process', 'I’d check potential losses, fees and when I need the money', 100),
        O('basic', 'I’d check basic risks and fees', 70),
        O('informal', 'I’d rely mainly on past returns or someone’s opinion', 35),
        O('no_knowledge', 'I don’t know how to assess the risks yet', 10),
      ], 1.1, 'You can answer even if you have never invested.'),
      Q('f_e1', 'E', 'How far have you worked out what you’ll live on in later life?', [
        O('plan', 'I’ve estimated my needs and review the figures', 100),
        O('partial', 'I have some savings and a rough target', 70),
        O('vague', 'I have an idea without figures', 35),
        O('none', 'I haven’t thought about this yet', 10),
      ], 1.3, 'If you’ve retired, think about how often you review future living costs.'),
      Q('f_e2', 'E', 'How up to date are your written wishes for what happens to your assets?', [
        O('complete', 'I’ve checked that the documents reflect my wishes', 100),
        O('partial', 'Some of my wishes are recorded', 65),
        O('notdone', 'Key arrangements are still unfinished', 20),
        O('unsure', 'I haven’t worked out what to record', 30),
        O('na', 'This doesn’t apply to me', null),
      ], 1, 'Think about beneficiary details or other written instructions that matter to you.'),
      Q('f_e3', 'E', 'Could someone you trust find your key financial records in an emergency?', [
        O('ready', 'Yes, they know how to find them safely', 100),
        O('some', 'They could find some of them', 70),
        O('limited', 'They’d need help to find most records', 30),
        O('none', 'I haven’t arranged this with anyone', 10),
      ], 1, 'Think about records and contact details. Keep passwords private.'),
    ],
    career: [
      Q('c_r1', 'R', 'If your pay paused during a career change, how long could your savings cover the basics?', [
        O('six_plus', '6 months or more', 100),
        O('three_five', '3 to under 6 months', 75),
        O('one_two', '1 to under 3 months', 40),
        O('under_one', 'Less than a month', 15),
        O('none', 'I have no savings I can use now', 0),
      ], 1.5, 'Include regular bills, food, transport and repayments.'),
      Q('c_r2', 'R', 'How easy was it to meet your regular commitments over the past three months?', [
        O('comfortable', 'I paid on time with room to spare', 100),
        O('manageable', 'I managed with careful planning', 75),
        O('strained', 'I struggled most months', 35),
        O('overdue', 'Some payments are still overdue', 0),
      ], 1.5, 'Include household costs, repayments and support for family members.'),
      Q('c_r3', 'R', 'How predictable was your take-home income over the past six months?', [
        O('reliable', 'It was steady throughout', 100),
        O('mostly', 'It varied a little', 75),
        O('volatile', 'It changed a lot from month to month', 35),
        O('unreliable', 'I had no reliable income', 5),
      ], 1.3, 'Count what you could use personally after any business costs.'),
      Q('c_r4', 'R', 'How have you prepared for a delay in earning from your next role or business?', [
        O('stress', 'I’ve costed a delay and written a backup plan', 100),
        O('partial', 'I have a backup for some costs', 70),
        O('informal', 'I’ve thought about what could happen', 35),
        O('none', 'I haven’t considered a delay', 10),
      ], 1.2, 'Imagine the first payment arrives two months later than expected.'),
      Q('c_i1', 'I', 'What examples could you give of a skill people would pay you for?', [
        O('proven', 'Several projects with clear results', 100),
        O('strong', 'A work sample or positive feedback', 75),
        O('developing', 'Practice work while I build the skill', 45),
        O('unclear', 'I’m still choosing a skill to develop', 15),
      ], 1.3, 'Include experience from study, volunteering or your own projects.'),
      Q('c_i2', 'I', 'What opportunities do you see to grow your earnings over the next year?', [
        O('strong', 'A clear route with specific milestones', 100),
        O('moderate', 'At least one realistic opportunity', 75),
        O('limited', 'Few options in my current role', 35),
        O('stalled', 'I haven’t found a route yet', 10),
      ], 1.2, 'A route might involve new responsibilities or a new type of work.'),
      Q('c_i3', 'I', 'How far have you compared ways to earn in your chosen field?', [
        O('evaluated', 'I’ve compared the time, costs and risks', 100),
        O('options', 'I’ve researched a shortlist', 75),
        O('broad', 'I have a few ideas to explore', 40),
        O('unclear', 'I haven’t chosen a direction yet', 15),
      ], 1.2, 'Examples include salaried work, commission and running a business.'),
      Q('c_i4', 'I', 'How much time have you set aside to learn what your next role needs?', [
        O('ready', 'I’ve scheduled regular time for a learning plan', 100),
        O('mostly', 'I’ve set aside some time', 75),
        O('unsure', 'I’m still checking the time required', 40),
        O('notready', 'I can’t set aside time right now', 15),
      ], 1.1, 'Think about study, practice or training over the next month.'),
      Q('c_s1', 'S', 'What routine do you follow to find new work or opportunities?', [
        O('documented', 'I follow a written routine most weeks', 100),
        O('regular', 'I have a regular informal routine', 75),
        O('ad_hoc', 'I take opportunities as they come', 35),
        O('none', 'I haven’t started a routine', 10),
      ], 1.4, 'Think about identifying projects, contacting potential clients or applying for roles.'),
      Q('c_s2', 'S', 'How do you track whether your work is moving you towards your goal?', [
        O('review', 'I review results and adjust my actions regularly', 100),
        O('some', 'I track a few activities or results', 70),
        O('rare', 'I occasionally check the outcome', 35),
        O('none', 'I don’t track progress yet', 10),
      ], 1.2, 'For example, you might compare applications with interview invitations.'),
      Q('c_s3', 'S', 'How often have you kept in touch with professional contacts over the past three months?', [
        O('steady', 'Most weeks', 100),
        O('usually', 'At least once each month', 75),
        O('rarely', 'Once or twice in total', 40),
        O('none', 'I haven’t been in touch', 15),
      ], 1.2, 'Include former colleagues, classmates, clients or people in your field.'),
      Q('c_s4', 'S', 'What would happen to your usual work if you were away for a week?', [
        O('resilient', 'Someone could follow a clear handover plan', 100),
        O('some', 'There’s cover for some tasks', 70),
        O('fragile', 'Most tasks would wait for me', 30),
        O('none', 'I haven’t made any arrangements', 10),
      ], 1.2, 'Think about deadlines, team tasks or commitments to clients.'),
      Q('c_e1', 'E', 'What experience do you have helping a group reach a shared goal?', [
        O('proven', 'I’ve led several projects with clear results', 100),
        O('some', 'I’ve coordinated part of a project', 75),
        O('learning', 'I’m practising how to organise group work', 45),
        O('none', 'I haven’t tried this yet', 20),
      ], 1.2, 'Include informal teams, community work and student projects.'),
      Q('c_e2', 'E', 'How do you organise tasks that come up again and again?', [
        O('system', 'I use a clear process with agreed responsibilities', 100),
        O('partial', 'I use a checklist or system for some tasks', 70),
        O('manual', 'I do most tasks myself from memory', 35),
        O('none', 'I haven’t set up a routine', 15),
      ], 1.2, 'Think about follow-ups, updating records or preparing reports.'),
      Q('c_e3', 'E', 'How often do you help someone else build a skill?', [
        O('coaching', 'I set aside regular time to coach or teach', 100),
        O('informal', 'I share tips from time to time', 70),
        O('rare', 'I help when someone asks', 35),
        O('none', 'I haven’t done this yet', 20),
      ], 1, 'Informal examples count, such as showing a new colleague how to handle a task.'),
    ],
  };

  const MODULES = {
    financial_investing: [
      Q('f_m_property', 'S', 'How much of what you own is tied up in one property, business or investment?', [
        O('diversified', 'No single holding stands out', 100),
        O('significant', 'One holding is large, with other assets available', 65),
        O('dominates', 'Most is in one holding that’s hard to sell', 20),
        O('unsure', 'I’m unsure', null),
        O('na', 'I don’t have these assets', null),
      ], 1, 'Consider how quickly you could access the value of that holding.'),
      Q('f_m_investliquidity', 'S', 'How would the investment you’re considering affect money for household needs?', [
        O('protected', 'Bills and emergency savings would be covered', 100),
        O('reduced', 'I’d have less in reserve but still cover bills', 65),
        O('strained', 'I’d struggle to cover some commitments', 20),
        O('essential', 'I’d need to use essential money or borrow', 0),
        O('na', 'I’m not considering an investment', null),
      ], 1, 'Imagine the money is unavailable for the next year.'),
    ],
    financial_business: [
      Q('f_b_capital', 'I', 'Where would money for your next business expense come from?', [
        O('surplus', 'Money already set aside for the business', 100),
        O('mixed', 'A mix of spare income and other savings', 65),
        O('essential', 'Money needed for bills or emergencies', 0),
        O('borrow', 'A loan with repayments I haven’t checked', 0),
        O('unsure', 'I’m unsure', null),
        O('na', 'I have no new business costs in mind', null),
      ], 1, 'If you’re considering several sources, choose the one that would put the most pressure on your household.'),
      Q('f_b_feasibility', 'S', 'How far have you tested whether the business could cover its costs?', [
        O('tested', 'I’ve checked figures for normal and slow months', 100),
        O('some', 'I’ve made some early estimates', 65),
        O('idea', 'I’ve thought through the idea without figures', 25),
        O('none', 'I haven’t explored it yet', 10),
        O('na', 'This doesn’t apply to my situation', null),
      ], 1, 'For a preschool, for example, think about enrolment and staffing costs.'),
      Q('f_b_operator', 'E', 'Who would run the business day to day?', [
        O('verified', 'An experienced person with regular reviews in place', 100),
        O('likely', 'I have someone in mind', 65),
        O('self', 'Most of the work would depend on me', 30),
        O('unknown', 'I haven’t considered who would do it', 10),
        O('na', 'This doesn’t apply to my situation', null),
      ], 1, 'Think about who would manage staff, customers and daily problems.'),
    ],
    career_industry: [
      Q('c_m_authorisation', 'I', 'What have you done about any approvals your chosen role needs?', [
        O('registered', 'I’ve confirmed I hold the approvals I need', 100),
        O('preparing', 'I’m checking requirements or applying', 45),
        O('unknown', 'I’m unsure what’s required', null),
        O('none', 'I haven’t started the process', 15),
      ], 1, 'Consider the exact role you want, such as life insurance or unit trust sales.'),
      Q('c_m_clientfit', 'S', 'How prepared are you to understand a client’s needs before discussing options?', [
        O('trained', 'I have training and a process I follow', 100),
        O('learning', 'I’m learning or arranging support', 65),
        O('none', 'I haven’t started yet', 15),
      ], 1, 'Think about the questions you would ask in a first meeting.'),
    ],
    career_switch: [
      Q('c_m_switch', 'R', 'How are you thinking of moving into your next role?', [
        O('gradual', 'Gradually, while keeping my current income', 100),
        O('researched', 'After testing the opportunity and planning the move', 75),
        O('immediate', 'Right away, with uncertain income', 15),
        O('undecided', 'I haven’t decided yet', null),
      ], 1, 'Think about the timing of your last payment and your first new one.'),
      Q('c_m_offer', 'I', 'What have you checked about potential earnings in the new role?', [
        O('verified', 'I’ve checked typical pay, costs and responsibilities', 100),
        O('some', 'I’ve checked some details independently', 60),
        O('claims', 'I’ve mainly heard examples of what people earn', 15),
        O('none', 'I haven’t checked yet', 10),
      ], 1, 'Include unpaid training time and costs you would cover yourself.'),
    ],
    career_business: [
      Q('c_m_unit', 'S', 'How well do you know what’s left from each sale after costs?', [
        O('measured', 'I track the figures, including shared costs', 100),
        O('estimates', 'I have a rough estimate', 65),
        O('unclear', 'I haven’t worked it out yet', 20),
        O('na', 'This doesn’t apply to my work', null),
      ], 1, 'Use the measure that fits your business, such as one client, order or student.'),
      Q('c_m_team', 'E', 'How much could your business deliver if you took two weeks off?', [
        O('continues', 'The team could keep up the usual service', 100),
        O('partial', 'Some work could continue', 60),
        O('stops', 'Most work would stop', 15),
        O('na', 'This doesn’t apply to my work', null),
      ], 1, 'Think about regular orders, client care and decisions that need your approval.'),
    ],
  };

  function tier(score) {
    if (score == null) return 'Insufficient information';
    if (score < 40) return 'Needs immediate strengthening';
    if (score < 60) return 'Needs attention';
    return score < 80 ? 'Developing' : 'Strong foundation';
  }

  function modulesFor(profile) {
    if (!profile || !['career', 'financial'].includes(profile.track)) {
      throw new Error('Select a valid scorecard.');
    }
    const { track, goal, role, switchIntent } = profile;
    const business = ['business', 'preschool'].includes(goal);
    const modules = [];
    if (track === 'financial') {
      // A job in property or a business of one's own doesn't imply a planned investment.
      if (['investing', 'property'].includes(goal)) modules.push('financial_investing');
      if (business) modules.push('financial_business');
    } else {
      if (['insurance', 'unit_trust'].includes(goal) || ['insurance_agent', 'property_agent'].includes(role)) {
        modules.push('career_industry');
      }
      if (goal === 'career_change' || switchIntent === 'yes') modules.push('career_switch');
      if (business || role === 'business_owner') modules.push('career_business');
    }
    return modules;
  }

  function questionsFor(profile) {
    const modules = modulesFor(profile);
    return [
      ...QUESTIONS[profile.track].map(q => ({ ...q, module: null })),
      ...modules.flatMap(module => MODULES[module].map(q => ({ ...q, module }))),
    ];
  }

  const plans = {
    financial: {
      R: {
        title: 'Review the household basics',
        toolkit: '30-Day Financial Reset & Family Safety Checklist',
        steps: [
          'List this month’s essential bills and due dates.',
          'Check which costs your available savings could cover.',
          'Note any gaps you want to discuss with a qualified adviser.',
        ],
      },
      I: {
        title: 'Map your monthly income',
        toolkit: 'Second-Income Readiness Planner',
        steps: [
          'List regular payments coming in and their dates.',
          'Compare them with your usual monthly costs.',
          'Circle any weeks when money may be tight.',
        ],
      },
      S: {
        title: 'Match savings to upcoming costs',
        toolkit: 'Property, Unit Trust & Liquidity Comparison Worksheet',
        steps: [
          'Write down your next three major expenses.',
          'Check when you can access the money for each.',
          'List any fees or delays you need to clarify.',
        ],
      },
      E: {
        title: 'Organise your financial records',
        toolkit: 'Family Continuity & Legacy Checklist',
        steps: [
          'List key documents and where you keep them.',
          'Check which details need updating.',
          'Agree on an emergency contact with someone you trust.',
        ],
      },
    },
    career: {
      R: {
        title: 'Plan for a gap between payments',
        toolkit: 'Career Transition Runway Planner',
        steps: [
          'List your regular bills and any costs of moving roles.',
          'Estimate the gap before your first new payment.',
          'Write down what you could do if it arrives late.',
        ],
      },
      I: {
        title: 'Explore your next career step',
        toolkit: 'Income Opportunity & Skills Planner',
        steps: [
          'Choose one skill you could demonstrate.',
          'Find two roles where that skill matters.',
          'Ask about typical pay, costs and training time.',
        ],
      },
      S: {
        title: 'Try a weekly work routine',
        toolkit: 'Opportunity Pipeline & KPI Tracker',
        steps: [
          'Pick one repeatable action, such as a follow-up.',
          'Set a time for it this week.',
          'Review what happened and adjust next week’s plan.',
        ],
      },
      E: {
        title: 'Make one task easier to share',
        toolkit: '5R Leadership Implementation Toolkit',
        steps: [
          'Pick a recurring task you usually handle.',
          'Write a checklist another person could follow.',
          'Ask someone to try it and flag unclear steps.',
        ],
      },
    },
  };

  const moreInformation = {
    title: 'A few more answers would help',
    toolkit: 'Questions to revisit',
    steps: [
      'Pick a section you’d like to understand better.',
      'Check a detail you were unsure about.',
      'Revisit the question when you’re ready.',
    ],
  };

  // A low answer can point to a more useful exercise than the general pillar plan.
  // These exercises never affect the score or take precedence over an alert.
  const exercises = {
    f_e1: {
      title: 'Estimate your later-life budget',
      steps: [
        'List the monthly costs you expect in retirement.',
        'Identify any income you expect to continue.',
        'Try two retirement lengths and compare the estimates.',
      ],
    },
    f_s4: {
      title: 'Write down the risks you want to understand',
      steps: [
        'Write down when you expect to need the money.',
        'Ask what could cause a loss and how large it could be.',
        'Check which fees and restrictions would apply.',
      ],
    },
    f_i3: {
      title: 'Explore backup income',
      steps: [
        'List the bills you’d face if your main income stopped.',
        'Mark the costs other household income could cover.',
        'Identify one alternative source of income to research.',
      ],
    },
    c_i4: {
      title: 'Check how training would fit your week',
      steps: [
        'Ask about the time needed for study and practice.',
        'Map your fixed commitments for a typical week.',
        'Mark any conflicts to discuss with a mentor.',
      ],
    },
    c_e3: {
      title: 'Practise coaching one person',
      steps: [
        'Ask a colleague which skill they want to practise.',
        'Show one example and let them try it.',
        'Discuss what went well and what to try next.',
      ],
    },
  };

  // Entry requirements are a contextual reminder, independent of assessment answers.
  function guidanceFor(profile) {
    if (profile.track !== 'career' || profile.goal !== 'unit_trust' || profile.ageBand !== '18_20') return [];
    return [{
      id: 'unit_trust_age',
      title: 'Check unit trust entry requirements',
      reason: 'Your age group doesn’t affect your score. The organisation can explain its current entry requirements.',
      steps: [
        'Ask which age and training criteria apply.',
        'Confirm when you could apply.',
      ],
    }];
  }

  function guard(severity, pillar, title, reason, steps) {
    return { severity, pillar, title, reason, steps };
  }

  const guards = {
    cash_crisis: guard(3, 'R', 'Review overdue bills',
      'You reported overdue household bills.', [
        'List outstanding bills with their due dates.',
        'Ask providers what support is available.',
        'Write down any agreed dates and amounts.',
      ]),
    debt_arrears: guard(3, 'R', 'Check missed repayments',
      'You reported a missed or late repayment.', [
        'Check the latest statement for the amount due.',
        'Ask the lender about available options.',
        'Note any deadlines and questions for a debt counsellor.',
      ]),
    fragile_buffer: guard(2, 'R', 'Check the gap between bills and income',
      'You reported uncertain income and less than a month of accessible savings.', [
        'List the next month’s essential bills.',
        'Mark expected income dates alongside them.',
        'Identify weeks where a delay could leave a gap.',
      ]),
    dependent_cover: guard(2, 'R', 'Review what your family could rely on',
      'You have dependants and reported missing or unchecked cover.', [
        'List the costs that depend on your income.',
        'Check any existing benefits and exclusions.',
        'Write down questions for a qualified adviser.',
      ]),
    coverage_gap: guard(2, 'R', 'Review the gap you identified',
      'You identified a gap in your insurance or takaful cover that matters to you.', [
        'Write down the situation you want to understand.',
        'Check how your current benefits would apply.',
        'Ask a qualified adviser about anything still unclear.',
      ]),
    investing_essential: guard(3, 'R', 'Check the impact on household bills',
      'You said this idea could involve essential funds or borrowing.', [
        'List the money needed for upcoming bills.',
        'Check what would be tied up or owed.',
        'Work through a scenario where the idea earns nothing.',
      ]),
    investing_strain: guard(3, 'R', 'Check which commitments could be affected',
      'You said this investment could make it hard to meet some commitments.', [
        'List the amounts and due dates of those commitments.',
        'Check what money would remain available for each one.',
        'Identify any gap if you could not access the investment for a year.',
      ]),
    concentration: guard(2, 'S', 'Check when money would be available',
      'Much of your money sits in one hard-to-sell asset, with pressure on available cash.', [
        'Estimate how much is tied up in that asset.',
        'List bills that might depend on selling it.',
        'Check how long a sale could take.',
      ]),
    business_feasibility: guard(2, 'S', 'Test the business figures',
      'You’re still exploring the idea without detailed figures.', [
        'List expected monthly costs.',
        'Estimate how many sales would cover them.',
        'Repeat the calculation for a slow month.',
      ]),
    career_arrears: guard(3, 'R', 'Check overdue commitments',
      'You reported payments that are still overdue.', [
        'Confirm the amounts and due dates.',
        'Ask providers about available support.',
        'Map upcoming bills against expected pay dates.',
      ]),
    switch_runway: guard(3, 'R', 'Plan for a possible gap in pay',
      'You’re considering a move with less than three months of accessible savings.', [
        'List bills due before the first new payment.',
        'Check the likely timing and costs of the move.',
        'Write down a backup plan in case pay is delayed.',
      ]),
    sales_authorisation: guard(2, 'I', 'Check requirements for the role',
      'You’re exploring work where you haven’t confirmed the necessary approvals.', [
        'Write down the tasks you expect to do.',
        'Ask the organisation which approvals apply.',
        'Confirm the training, timing and costs involved.',
      ]),
    client_training: guard(2, 'S', 'Explore training for client conversations',
      'You said you haven’t started preparing to understand a client’s needs.', [
        'Ask how the team teaches a first client conversation.',
        'Practise asking open questions with a mentor.',
        'Ask for feedback on what you heard and what you missed.',
      ]),
    unverified_earnings: guard(2, 'I', 'Check what you could earn after costs',
      'You haven’t independently checked typical earnings for the new role.', [
        'Ask for written details of how and when pay is calculated.',
        'List any costs you would cover yourself.',
        'Compare a slower month with your usual commitments.',
      ]),
    business_continuity: guard(2, 'E', 'Plan for a break from the business',
      'You said most work would stop if you took two weeks off.', [
        'List the commitments due during a two-week absence.',
        'Identify the decisions that depend on you.',
        'Write a handover note for one essential task.',
      ]),
    weak_business_model: guard(2, 'S', 'Work out the cost of one sale',
      'You haven’t worked out what each sale leaves after costs.', [
        'Pick one typical sale and record its price.',
        'List direct costs and a share of overheads.',
        'Compare what remains in a busy and a slow month.',
      ]),
  };

  // Unknown responses count towards the information needed. N/A drops out entirely.
  function answerFor(q, key) {
    if (key == null || key === '__skip__') return null;
    const option = q.options.find(o => o.key === key);
    if (!option) throw new Error('Invalid answer for ' + q.id);
    return option.score === null && key !== 'na' ? null : option;
  }

  function selectedAlerts(profile, answers, modules) {
    const a = answers;
    const alerts = [];
    function add(condition, id, ...responseIds) {
      if (condition) alerts.push({ id, ...guards[id], responseIds });
    }
    if (profile.track === 'financial') {
      add(a.f_r1 === 'overdue', 'cash_crisis', 'f_r1');
      add(a.f_r3 === 'missed', 'debt_arrears', 'f_r3');
      add(['none', 'under_one'].includes(a.f_r2) && ['irregular', 'none'].includes(a.f_i1),
          'fragile_buffer', 'f_r2', 'f_i1');
      add(profile.dependants === 'yes' && ['gap', 'none', 'unsure'].includes(a.f_r4), 'dependent_cover', 'f_r4');
      add(profile.dependants !== 'yes' && a.f_r4 === 'gap', 'coverage_gap', 'f_r4');
      const investing = modules.includes('financial_investing');
      const business = modules.includes('financial_business');
      const essential = investing && a.f_m_investliquidity === 'essential';
      add(essential || (business && ['essential', 'borrow'].includes(a.f_b_capital)),
          'investing_essential', essential ? 'f_m_investliquidity' : 'f_b_capital');
      add(investing && a.f_m_investliquidity === 'strained', 'investing_strain', 'f_m_investliquidity');
      const limited = ['limited', 'illiquid'].includes(a.f_s3);
      add(investing && a.f_m_property === 'dominates' &&
          (limited || ['reduced', 'strained', 'essential'].includes(a.f_m_investliquidity)),
          'concentration', 'f_m_property', limited ? 'f_s3' : 'f_m_investliquidity');
      add(business && ['idea', 'none'].includes(a.f_b_feasibility), 'business_feasibility', 'f_b_feasibility');
    } else {
      add(a.c_r2 === 'overdue', 'career_arrears', 'c_r2');
      add(modules.includes('career_switch') && ['one_two', 'under_one', 'none'].includes(a.c_r1) &&
          ['researched', 'immediate'].includes(a.c_m_switch), 'switch_runway', 'c_r1', 'c_m_switch');
      if (modules.includes('career_industry')) {
        // An explicit uncertainty can prompt a check. A blank questionnaire cannot.
        const unsure = ['unknown', '__skip__'].includes(a.c_m_authorisation);
        const check = ['preparing', 'none'].includes(a.c_m_authorisation) ||
          (unsure && questionsFor(profile).some(q =>
            q.options.some(o => o.key === a[q.id] && o.score !== null)));
        add(check, 'sales_authorisation', 'c_m_authorisation');
        add(a.c_m_clientfit === 'none', 'client_training', 'c_m_clientfit');
      }
      add(modules.includes('career_switch') && ['none', 'claims'].includes(a.c_m_offer),
          'unverified_earnings', 'c_m_offer');
      add(modules.includes('career_business') && a.c_m_unit === 'unclear', 'weak_business_model', 'c_m_unit');
      add(modules.includes('career_business') && a.c_m_team === 'stops', 'business_continuity', 'c_m_team');
    }
    return alerts.sort((x, y) => y.severity - x.severity ||
      order.indexOf(x.pillar) - order.indexOf(y.pillar) || x.id.localeCompare(y.id));
  }

  function alertsFor(profile, answers) {
    return selectedAlerts(profile, answers || {}, modulesFor(profile));
  }

  const goalPriority = {
    investing: 'S', property: 'S', income: 'I', insurance: 'I', unit_trust: 'I', career_change: 'I',
    business: 'E', preschool: 'E', leadership: 'E', legacy: 'E', security: 'R',
  };

  function assess(profile, answers) {
    const modules = modulesFor(profile);
    const track = profile.track;
    const base = QUESTIONS[track];
    const a = answers || {};
    const byPillar = {};
    const unknown = [];
    const responses = [];
    let fullEligible = 0;
    let fullAnswered = 0;
    let scoreTotal = 0;

    // Work in tenths for question weights, and hundredths for pillar weights.
    // This keeps exact cut-offs and half-point rounding predictable.
    for (const pillar of order) {
      let eligible = 0;
      let eligibleWeight = 0;
      let answered = 0;
      let answeredWeight = 0;
      let sum = 0;
      for (const q of base) {
        if (q.pillar !== pillar) continue;
        const option = answerFor(q, a[q.id]);
        if (option && option.key === 'na') continue;
        const weight = Math.round(10 * q.weight);
        eligible++;
        eligibleWeight += weight;
        if (!option) {
          unknown.push(q.id);
          continue;
        }
        answered++;
        answeredWeight += weight;
        sum += weight * option.score;
        responses.push({ q, option });
      }
      fullEligible += eligibleWeight;
      fullAnswered += answeredWeight;
      const coverage = eligibleWeight ? Math.round(1000 * answeredWeight / eligibleWeight) / 10 : 0;
      const score = answered >= 2 && 100 * answeredWeight >= 60 * eligibleWeight
        ? Math.round(sum / answeredWeight) : null;
      if (score !== null) scoreTotal += score * Math.round(100 * WEIGHTS[track][pillar]);
      byPillar[pillar] = { name: PILLARS[pillar], score, coverage, answered, eligible, level: tier(score) };
    }

    // Follow-ups can change the suggested next step but never the core score.
    const moduleResults = modules.map(module => {
      const questions = MODULES[module];
      let answered = 0;
      let notApplicable = 0;
      for (const q of questions) {
        const option = answerFor(q, a[q.id]);
        if (!option) {
          // Keep the visitor’s uncertainty visible if it prompted a specific check.
          if (q.id === 'c_m_authorisation' && ['unknown', '__skip__'].includes(a[q.id])) {
            responses.push({ q, option: q.options.find(o => o.key === 'unknown') });
          }
          continue;
        }
        if (option.key === 'na') {
          notApplicable++;
          continue;
        }
        answered++;
        responses.push({ q, option });
      }
      return { module, answered, total: questions.length, eligible: questions.length - notApplicable, notApplicable };
    });
    const confidence = fullEligible ? Math.round(1000 * fullAnswered / fullEligible) / 10 : 0;
    const scored = order.filter(k => byPillar[k].score !== null);
    const complete = scored.length === order.length && fullEligible > 0 && 100 * fullAnswered >= 70 * fullEligible;
    const overall = complete ? Math.round(scoreTotal / 100) : null;
    const alerts = selectedAlerts(profile, a, modules);
    const concern = alerts[0];
    const allStrong = complete && !concern && scored.every(k => byPillar[k].score >= 80);
    const emptySnapshot = !concern && !scored.length;
    const weakest = scored.sort((x, y) => byPillar[x].score - byPillar[y].score)[0];
    const matched = Object.prototype.hasOwnProperty.call(goalPriority, profile.goal) ? goalPriority[profile.goal] : null;
    const priority = concern ? concern.pillar : !complete ? null : allStrong ? matched : weakest;
    let plan = priority ? plans[track][priority] : moreInformation;
    let priorityReason;
    if (concern) {
      plan = { ...plan, title: concern.title, steps: concern.steps };
      priorityReason = concern.reason;
    } else if (!complete) {
      priorityReason = emptySnapshot
        ? 'There isn’t enough information to score a section yet.'
        : scored.length < order.length
          ? 'Review the sections with missing scores before comparing your four pillars.'
          : 'Your answers cover less than 70% of the eligible core question weight.';
    } else if (allStrong) {
      plan = {
        title: 'Keep building on your strengths',
        toolkit: 'Annual R.I.S.E.™ Progress Review Checklist',
        steps: [
          'Choose one habit that is working well.',
          'Set a goal for the next three months.',
          'Pick a date to review your progress.',
        ],
      };
      priorityReason = 'All four sections scored at least 80 out of 100.' +
        (matched ? ' Your chosen goal points to ' + PILLARS[matched] + '.' : '');
    } else {
      const tied = scored.filter(k => byPillar[k].score === byPillar[weakest].score);
      priorityReason = tied.length > 1
        ? 'Several sections share your lowest score. ' + PILLARS[weakest] + ' comes first in the R.I.S.E.™ sequence.'
        : 'This section has your lowest score.';
    }
    const drivers = responses.filter(({ q, option }) => concern
      ? concern.responseIds.includes(q.id)
      : !allStrong && base.includes(q) && q.pillar === priority && option.score < 100)
      .sort((x, y) => x.option.score - y.option.score).slice(0, 2);
    if (!concern && drivers.length && exercises[drivers[0].q.id]) {
      plan = { ...plan, ...exercises[drivers[0].q.id] };
    }
    const reasons = drivers.map(({ q, option }) =>
      ({ id: q.id, question: q.text, response: option.label, score: option.score }));

    return {
      version: '2.1', track, overall, complete, confidence, byPillar, priority,
      priorityName: PILLARS[priority] || (allStrong ? 'Strong across all four areas' : 'More information needed'),
      headline: plan.title, priorityReason, severity: concern ? concern.severity : 0,
      alerts, guidance: guidanceFor(profile), plan, steps: plan.steps, reasons, modules: moduleResults, unknown, emptySnapshot, allStrong,
      disclaimer: 'This educational self-assessment reflects your answers. It provides no financial advice or product recommendations.',
    };
  }

  function templateAnswers(profile, key) {
    const answers = {};
    for (const q of questionsFor(profile)) {
      const choices = q.options.filter(o => o.score !== null).sort((a, b) => a.score - b.score);
      answers[q.id] = key === 'high' ? choices[choices.length - 1].key : key === 'low' ? choices[0].key : '__skip__';
    }
    return answers;
  }

  return { goal, moduleTitles, profileQuestions, responseOptions, reflection, PILLARS, QUESTIONS, MODULES, WEIGHTS, modulesFor, questionsFor, assess, alertsFor, templateAnswers, tier, plans };
});
