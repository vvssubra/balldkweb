import {sharedResult} from './results.mjs';

// Only the requested topic and name affect the checklist. Answers, scores,
// contact details and tracking parameters never appear in the return URLs.
const checklistTopics = {
  financial: [
    'Your R.I.S.E.™ family money check',
    'Which decision would make the next payday easier?',
    'Put your last payslip beside one month of bank and e-wallet statements. Circle the cost that surprised you most.',
    'Look at the first area highlighted in your Scorecard. Write one question about it that you can discuss at home.',
    'Choose one small change for your next payday and set a date to see if it worked.'
  ],
  career: [
    'Your R.I.S.E.™ career check',
    'What would a working week as an agent really look like?',
    'Block out a realistic week for learning, client meetings, travel and family commitments.',
    'Ask which exams or approvals apply, what they cost and what support is available in the first month.',
    'Compare a slower month with your household bills. Ask for written commission terms and how cancellations affect pay.'
  ],
  'insurance-gap': [
    'Your family protection checklist',
    'If your pay stopped, which bills would still come in?',
    'Add up groceries, utilities, school costs and support for parents. Deduct only the income your family could still count on.',
    'Check the death benefit on each life policy or family takaful certificate. A medical card’s annual limit is a different figure.',
    'If you include a loan balance to clear in full, leave its instalment out of the monthly budget. Confirm any loan cover before deducting it.'
  ],
  'cash-flow': [
    'Your payday checklist',
    'What is left after the month’s commitments?',
    'Start with the pay that lands in your account. For variable income, check a slower month too.',
    'Review housing, groceries, petrol, tolls, family support and e-wallet spending. Count a purchase once, even if you later pay the card bill.',
    'Divide yearly bills by 12. For example, RM1,200 for insurance and road tax comes to RM100 a month. Check what remains for savings.'
  ],
  'income-growth': [
    'Your extra income checklist',
    'What would a second income be worth after costs?',
    'Choose a take-home target and count the hours you can spare, including time spent travelling and finding work.',
    'Estimate the costs of doing the work, including petrol, tolls, materials and any platform fees. Allow for unpaid hours.',
    'Try a month with fewer bookings. Write down one skill you could test on a small job before making a bigger commitment.'
  ],
  investment: [
    'Your investment comparison checklist',
    'How much comes from your contributions and how much depends on returns?',
    'Write down the goal, the date you need the money and what you can set aside monthly.',
    'Try a lower return and then zero. Keep the dates and deposits the same so you can see the difference.',
    'Check fees, access rules and possible losses. Compare the result in today’s ringgit. An illustration cannot guarantee a return.'
  ],
  education: [
    'Your education savings checklist',
    'What might the whole course cost?',
    'Get the full course fee from the college. Add accommodation, meals, equipment and travel home.',
    'Count the years until enrolment. Try a higher cost estimate and compare it with savings already set aside for this child.',
    'Compare saving monthly with setting aside a lump sum. Check whether the first payment is due before enrolment.'
  ],
  retirement: [
    'Your retirement planning checklist',
    'Which expenses will still be there when you stop work?',
    'Sketch a month of retirement in today’s ringgit. Include groceries, medical costs, transport and help for family.',
    'Check your latest EPF statement. Count each balance and monthly contribution once, including the employer’s share.',
    'Try five extra years of spending and a lower return. Note which change makes the biggest difference.'
  ],
  estate: [
    'Your household records checklist',
    'What would your family need to find first?',
    'List assets, ownership shares, debts and where to find the records. Leave passwords and PINs out.',
    'Separate what the family owns from money they can access immediately. Mark uncertain amounts for checking.',
    'Ask a qualified Malaysian estate professional to review ownership, nominations and who can handle each step.'
  ]
};

export function emailOrigin(value) {
  if (!value) return 'https://staging.example.com';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password &&
        url.pathname === '/' && !url.search && !url.hash) return url.origin;
  } catch {}
  return null;
}

function checklistContent(path, resource, name, siteURL) {
  const topic = resource === 'rise' ? path : resource;
  const base = emailOrigin(siteURL);
  if (!base || !Object.hasOwn(checklistTopics, topic)) throw Error('Unknown guide');
  const [title, question, ...steps] = checklistTopics[topic];
  const url = base + (resource === 'rise' ? '/scorecard/?path=' + path : '/resources/' + resource + '/');
  const greeting = 'Hi ' + name + ',';
  const note = 'You requested this one-off checklist. Your answers and figures stay private. No mailing list.';
  const label = resource === 'rise' ? 'Revisit the Scorecard' : 'Revisit the calculator';
  const text = [greeting, title, question, ...steps.map((s,i) => (i+1) + '. ' + s), label + ' · ' + url,
    'Balla DK', note].join('\n\n');
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const html = `<!doctype html><html lang="en-MY"><body style="margin:0;background:#f7f5ee;color:#0b1933">
  <main style="max-width:560px;margin:auto;background:#fff;font:16px/1.55 Arial,sans-serif">
    <header style="padding:24px;background:#0b1933;color:#fff">
      <strong style="font-size:22px">Balla<span style="color:#edcb90">DK</span></strong>
      <h1 style="font:normal 28px/1.2 Georgia,serif;margin:14px 0 0">${escape(title)}</h1>
    </header>
    <section style="padding:12px 24px 24px">
      <p>${escape(greeting)}</p><p><strong>${escape(question)}</strong></p>
      <ol style="padding-left:22px">${steps.map(s=>'<li style="padding-bottom:12px">'+escape(s)+'</li>').join('')}</ol>
      <a href="${escape(url)}" style="background:#edcb90;color:#0b1933;text-decoration:none;border-radius:7px;padding:12px 16px;display:inline-block;font-weight:bold">${label}</a>
      <p style="font-size:14px;color:#47536b;margin:24px 0 0">${escape(note)}</p>
    </section></main></body></html>`;
  return {subject:title + ' · Balla DK', text, html};
}

export function guideText(path, resource, name, siteURL) {
  return checklistContent(path, resource, name, siteURL).text;
}

// The provider accepts messages for delivery. The response is never a receipt.
export async function sendBallaEmail(key, from, recipient, idempotency, content) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method:'POST', redirect:'error', signal:controller.signal,
      headers:{Authorization:'Bearer ' + key, 'Content-Type':'application/json', 'Idempotency-Key':idempotency},
      body:JSON.stringify({from:'Balla DK <' + from + '>', to:[recipient], ...content})
    });
    if (res.status >= 400 && res.status < 500 && ![408,409].includes(res.status)) return 'failed';
    if (!res.ok) return 'uncertain';
    const body = await res.json();
    return !body?.error && typeof body?.id === 'string' && /^[a-zA-Z0-9-]{1,128}$/.test(body.id)
      ? 'accepted' : 'uncertain';
  } catch {
    return 'uncertain';
  } finally {
    clearTimeout(timer);
  }
}

function validAddress(address) {
  if (typeof address !== 'string' || address.length > 254 || /[\s\p{Cc}\p{Cf}]/u.test(address)) return false;
  const [local, domain, extra] = address.split('@');
  const labels = domain?.split('.') || [];
  return extra === undefined && local && local.length <= 64 &&
    /^[a-z0-9.!#$%&'*+/=?^_{}|~-]+$/i.test(local) && !local.startsWith('.') &&
    !local.endsWith('.') && !local.includes('..') && labels.length >= 2 &&
    labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) &&
    !/^\d+$/.test(labels.at(-1));
}

export function ownerMail(env) {
  const {RESEND_API_KEY:key, EMAIL_FROM:from, EMAIL_OWNER:owner, EMAIL_SITE_URL:host}=env||{};
  const origin=emailOrigin(host);
  if(typeof key!=='string'||!/^[\x21-\x7e]+$/.test(key)||!validAddress(from)||!validAddress(owner)||!origin)return null;
  return async ({path,id})=>{
    const test = id === undefined;
    const label = path==='career' ? 'Join my team' : 'Financial advice';
    const prefix=test?'TEST · ':'';
    const text=test?'This is a test of the owner email for a WhatsApp callback. No visitor record was created.':'Someone has asked for one WhatsApp reply. Review the score and contact details in your private Studio inbox.';
    const keyId=test?'test/'+path+'/'+Math.floor(Date.now()/60000):'callback/'+id;
    return sendBallaEmail(key,from,owner,'balladk-'+keyId,{
      subject:prefix+'Balla DK · WhatsApp reply requested · '+label,
      text:prefix+label+'\n\n'+text+'\n\n'+origin+'/studio/#leads/whatsapp'
    });
  };
}

// One chosen action per request. Optional snapshot permission is independent of a reply.
export async function enquiry(request, env) {
  function reply(status, error, guide) {
    return Response.json(error ? {ok: false, error} : guide ? {ok: true, guide} : {ok: true}, {
      status,
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        ...(status === 405 ? {Allow: 'POST'} : {})
      }
    });
  }
  if (request.method !== 'POST') return reply(405, 'Use the contact form to request a reply.');
  const headers = request.headers;
  const site = headers.get('Sec-Fetch-Site');
  if (headers.get('Origin') !== new URL(request.url).origin || (site && site !== 'same-origin')) {
    return reply(403, 'Please use the contact form on this website.');
  }
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(headers.get('Content-Type') || '')
      || headers.has('Content-Encoding')) {
    return reply(415, 'Please submit the contact form again.');
  }

  // Enforce the byte limit even when the request has no declared size.
  const limit = 2048;
  const oversized = () => reply(413, 'Your submission is too large.');
  if (Number(headers.get('Content-Length')) > limit) return oversized();
  const invalid = () => reply(400, 'Please check the form and try again.');
  if (!request.body) return invalid();
  let data;
  try {
    const reader = request.body.getReader();
    const bytes = new Uint8Array(limit);
    let size = 0;
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) {
        await reader.cancel();
        return oversized();
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
    data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes.subarray(0, size)));
  } catch {
    return invalid();
  }

  const fields = ['name', 'email', 'path', 'source', 'consent', 'website'];
  for (const field of ['resource','intent','result']) if (data && Object.hasOwn(data,field)) fields.push(field);
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length !== fields.length
      || !fields.every(field => Object.hasOwn(data, field)) || data.website !== '') return invalid();
  const resource = data.resource === undefined ? 'rise' : data.resource;
  const intent = data.intent === undefined ? 'reply' : data.intent;
  const guide = intent === 'guide';
  const {path,source} = data;
  if (!['guide','reply'].includes(intent) || !['financial','career'].includes(path) ||
      !['facebook', 'instagram', 'tiktok', 'youtube', 'direct', 'other'].includes(source)) return invalid();
  if (resource !== 'rise' && (path !== 'financial' || typeof resource !== 'string' ||
      ['financial','career'].includes(resource) || !Object.hasOwn(checklistTopics,resource))) return invalid();
  if (data.consent !== true) return reply(400, 'Please agree to the selected email option to continue.');
  if (typeof data.name !== 'string' || typeof data.email !== 'string' ||
      /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(data.name + data.email)) return invalid();
  const name = data.name.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (!/^\p{L}[\p{L}\p{M} '.’/·-]{0,79}$/u.test(name)) {
    return reply(400, 'Please enter your name in up to 80 characters.');
  }
  const email = data.email.trim().toLowerCase();
  if (!validAddress(email)) return reply(400, 'Please enter a valid email address.');

  const report = sharedResult(data,resource);
  if (report === false) return reply(400, 'Please review your results or untick the optional report before submitting.');
  const {RESEND_API_KEY:key, EMAIL_FROM:from, EMAIL_OWNER:owner, EMAIL_SITE_URL:siteURL} = env || {};
  const base = emailOrigin(siteURL);
  const configured = typeof key === 'string' && /^[\x21-\x7e]+$/.test(key) &&
    validAddress(from) && !!base && (guide || validAddress(owner));
  const initial = configured ? 'uncertain' : 'stored';
  const unavailable = () => reply(503, 'Your request could not be confirmed. Please try again later.');
  // Hide recipient existence on successful retries. The private inbox keeps
  // the delivery status. The browser never learns whether an address is known.
  const complete = (state) => reply(200, null, guide ? (state === 'accepted' ? 'recorded' : state) : null);
  const table = guide ? 'email_guides' : 'enquiries';
  const days = "datetime('now','-1 day')";
  const burst = "datetime('now','-10 minutes')";
  const withinCapacity =
    '(SELECT count(*) FROM ' + table + ' WHERE requested_at >= ' + burst + ') < 30 ' +
    'AND (SELECT count(*) FROM ' + table + ' WHERE requested_at >= ' + days + ') < 250';
  const currentGuide = 'email = ? AND path = ? AND resource = ? AND (contacted_at IS NULL OR requested_at >= ' + days + ')';
  const newTool = ['cash-flow','income-growth'].includes(resource) ? resource : null;
  let id;
  try {
    // Rate checks and insert are a single SQLite write. Only the first writer
    // sends an email. Each distinct checklist has its own deduplication key.
    const stmt = guide ? env.DB.prepare(
      "INSERT INTO email_guides (name,email,path,source,resource,consent_scope,status) " +
      "SELECT ?,?,?,?,?, 'one_email_guide_v1', ? " +
      "WHERE NOT EXISTS (SELECT 1 FROM email_guides WHERE " + currentGuide + ") AND " + withinCapacity +
      " ON CONFLICT(email,path,resource) WHERE contacted_at IS NULL DO NOTHING"
    ).bind(name,email,path,source,resource,initial,email,path,resource) : env.DB.prepare(
      "INSERT INTO enquiries (name,email,path,source,resource,new_tool,consent_scope,owner_alert,result_json) " +
      "SELECT ?,?,?,?,?,?, 'one_email_follow_up_v1', ?, ? " +
      "WHERE (SELECT count(*) FROM enquiries WHERE email = ? AND requested_at >= " + days + ") < 4 " +
      "AND " + withinCapacity +
      " ON CONFLICT DO NOTHING"
    ).bind(name,email,path,source,newTool ? 'rise' : resource,newTool,initial,report,email);
    const saved = await stmt.run();
    if (!saved?.success) return unavailable();
    if (saved.meta?.changes === 0) {
      const duplicate = await env.DB.prepare('SELECT 1 AS found FROM ' + table + ' WHERE ' +
        (guide ? currentGuide : 'email = ? AND path = ? AND COALESCE(new_tool,resource) = ? AND (result_json IS NOT NULL) = ? AND contacted_at IS NULL AND report_erased_at IS NULL') +
        ' AND ' + withinCapacity + ' LIMIT 1').bind(email,path,resource,...(guide ? [] : [report ? 1 : 0])).first();
      if (duplicate?.found === 1) return complete(configured ? 'recorded' : 'stored');
      return reply(429, 'We can’t accept another request just now. Please try again later.');
    }
    if (saved.meta?.changes !== 1) return unavailable();
    if (!configured) return complete('stored');
    id = saved.meta.last_row_id;
    if (!Number.isSafeInteger(id) || id < 1) return complete('uncertain');
  } catch {
    return unavailable();
  }

  // A request for a personal reply alerts the owner only. Each message has
  // one recipient. Visitors receive a checklist only by choosing that option.
  const topic = path === 'career' ? 'Join my team' : 'Financial advice';
  const content = guide ? checklistContent(path,resource,name,base) : {
    subject:'Balla DK · New email request · ' + topic,
    text:'Someone has asked for one personal email reply. Review the request in your private Studio inbox.\n\n' +
         base + '/studio/#leads'
  };
  const status = await sendBallaEmail(key,from,guide ? email : owner,
    'balladk-' + intent + '/' + id,content);
  if (status !== 'uncertain') {
    try {
      if (guide) {
        await env.DB.prepare(
          "UPDATE email_guides SET status = ?, contacted_at = CASE WHEN ? = 'accepted' THEN CURRENT_TIMESTAMP ELSE contacted_at END " +
          "WHERE id = ? AND status = 'uncertain' AND contacted_at IS NULL"
        ).bind(status,status,id).run();
      } else {
        await env.DB.prepare("UPDATE enquiries SET owner_alert = ? WHERE id = ? AND owner_alert = 'uncertain'")
          .bind(status,id).run();
      }
    } catch {
      // The initial state is uncertain. Leave it for review without resending.
    }
  }
  return complete(status);
}
