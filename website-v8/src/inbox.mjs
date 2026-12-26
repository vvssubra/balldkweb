import {ownerMail} from './enquiries.mjs';
import {whatsappSender} from './whatsapp.mjs';
import {guideText} from './enquiries.mjs';
import {studioRole} from './studio.mjs';
// Optional comma-separated addresses with inbox access. Studio access is granted separately through CMS_EDITORS.
function inboxStaff(env, email) {
  return !!email && String(env?.INBOX_STAFF || '').toLowerCase().split(',').some(entry => entry.trim() === email);
}
// Private Worker route only. Sites supplies both identity headers at the trusted edge.
export async function inbox(request, env) {
  function respond(status, body, extra = {}) {
    return new Response(request.method === 'HEAD' ? null : body, {status, headers: {
      'Content-Type': status === 200 ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8',
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
      // Native forms need a real Origin header. External links still receive no referrer.
      'Referrer-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'none'; style-src 'self'; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      ...extra
    }});
  }
  const headers = request.headers;
  const owner = typeof env?.INBOX_OWNER === 'string' ? env.INBOX_OWNER.trim().toLowerCase() : '';
  const email = headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  const userId = headers.get('oai-authenticated-user-id')?.trim();
  const denied = () => respond(403, 'Access denied.');
  const validEmail = /^[^\s,@]+@[^\s,@]+$/;
  if (!userId || userId.includes(',') || !validEmail.test(owner) || !validEmail.test(email || '')) return denied();
  const isOwner = email === owner;
  if (!isOwner && !inboxStaff(env, email)) return denied();

  const url = new URL(request.url);
  const labels = {pending:'Pending', financial:'Financial', career:'Career', whatsapp:'WhatsApp', guides:'Checklists', sent:'Sent checklists', replied:'Replied', tests:'Test leads'};
  const filter = url.searchParams.get('filter') || 'pending';
  const page = url.searchParams.get('page') || '1';
  const invalid = () => respond(400, 'Invalid inbox request.');
  if (!Object.hasOwn(labels, filter) || !/^[1-9]\d{0,5}$/.test(page)) return invalid();
  const location = (key, number = 1) => {
    const params = new URLSearchParams();
    if (key !== 'pending') params.set('filter', key);
    if (number > 1) params.set('page', number);
    return '/inbox/' + (params.size ? '?' + params : '');
  };
  const unavailable = () => respond(503, 'The inbox is unavailable. Please try again.');
  // Isolate the two owner-requested dry runs. They remain available for review.
  const isTest="email IN ('balladk-financial-test@example.invalid','balladk-career-test@example.invalid')";
  if (request.method === 'POST') {
    const site = headers.get('Sec-Fetch-Site');
    if (headers.get('Origin') !== url.origin || (site && site !== 'same-origin')) return denied();
    if (url.pathname === '/inbox/test' && !isOwner) return denied();
    if (!/^application\/x-www-form-urlencoded(?:;\s*charset=utf-8)?$/i.test(headers.get('Content-Type') || '') ||
        headers.has('Content-Encoding')) return respond(415, 'Use the inbox form.');
    if (!request.body || filter === 'replied' || filter === 'tests'||filter==='sent') return invalid();
    if (Number(headers.get('Content-Length')) > 24) return respond(413, 'Form too large.');
    // A native form submits only a decimal record id. Enforce the limit on the actual bytes too.
    let form = '';
    try {
      const reader = request.body.getReader();
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        if (form.length + value.byteLength > 24) {
          await reader.cancel();
          return respond(413, 'Form too large.');
        }
        form += String.fromCharCode(...value);
      }
    } catch { return invalid(); }
    if(url.pathname==='/inbox/test'){
      if(!/^test=(financial|career)$/.test(form))return invalid();
      const send=ownerMail(env)||whatsappSender(env);
      if(!send)return respond(503,'Connect a verified sender first.');
      const path=form.slice(5);
      const status=await send(path==='financial'?{name:'TEST Aina',phone:'+447700900123',score:66,path}:{name:'TEST Kumar',phone:'+447700900124',score:74,path});
      return respond(303,null,{Location:'/inbox/?tested='+path+'&state='+status+'#test-status'});
    }
    const match = /^(id|wa|guide)=([1-9]\d{0,15})$/.exec(form);
    if (!match || (filter==='whatsapp' && match[1]!=='wa') || (filter==='guides')!==(match[1]==='guide')) return invalid();
    const id = Number(match[2]);
    if (!Number.isSafeInteger(id)) return invalid();
    try {
      const result = await env.DB.prepare(match[1]==='guide' ?
        'UPDATE email_guides SET contacted_at = CURRENT_TIMESTAMP WHERE id = ? AND contacted_at IS NULL' :
        match[1]==='wa' ?
        'UPDATE rise_whatsapp SET contacted_at = CURRENT_TIMESTAMP WHERE id = ? AND contacted_at IS NULL' :
        'UPDATE enquiries SET contacted_at = CURRENT_TIMESTAMP WHERE id = ? AND contacted_at IS NULL AND NOT ('+isTest+')'
      ).bind(id).run();
      if (!result?.success) return unavailable();
      if (!result.meta?.changes) return respond(409, 'That request is no longer pending. Refresh the inbox.');
      return respond(303, null, {Location: location(filter, Number(page))});
    } catch { return unavailable(); }
  }
  if(url.pathname==='/inbox/test')return respond(405,'Submit the owner test form.',{Allow:'POST'});
  if (!['GET','HEAD'].includes(request.method)) return respond(405, 'Method not allowed.', {Allow:'GET, HEAD, POST'});
  if (request.method === 'HEAD') return respond(200, null);

  const testing=filter==='tests';
  const guideList=filter==='guides'||filter==='sent';
  const replied = filter === 'replied'||filter==='sent';
  const pathFilter = filter === 'financial' || filter === 'career';
  const limit = 50;
  const offset = (Number(page) - 1) * limit;
  let rows;
  try {
    const emails='SELECT id, name, email, path, COALESCE(new_tool,resource) AS resource, source, requested_at, contacted_at, NULL AS phone, NULL AS score, owner_alert AS status FROM enquiries WHERE ';
    const scores='SELECT id, name, NULL AS email, path, resource, source, requested_at, contacted_at, phone, score, status FROM rise_whatsapp';
    const guides='SELECT id, name, email, path, resource, source, requested_at, contacted_at, NULL AS phone, NULL AS score, status FROM email_guides';
    const combined=guideList ? guides : testing ? emails+isTest : filter==='whatsapp' ? scores :
      emails+'NOT ('+isTest+') UNION ALL '+scores;
    const query = 'SELECT * FROM ('+combined+') WHERE '+
      (testing?'1 ': 'contacted_at IS '+(replied?'NOT ':'')+'NULL ') +
      (pathFilter ? 'AND path = ? ' : '') +
      (replied ? 'ORDER BY contacted_at DESC, id DESC ' : 'ORDER BY requested_at DESC, id DESC ') +
      'LIMIT ? OFFSET ?';
    const result = await env.DB.prepare(query).bind(...(pathFilter ? [filter] : []), limit + 1, offset).all();
    if (!result?.success || !Array.isArray(result.results)) return unavailable();
    rows = result.results;
  } catch { return unavailable(); }

  const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const formatter = new Intl.DateTimeFormat('en-MY', {
    timeZone:'Asia/Kuala_Lumpur', day:'numeric', month:'short', year:'numeric',
    hour:'numeric', minute:'2-digit', hour12:true
  });
  function time(value) {
    const date = new Date(value.replace(' ', 'T') + 'Z');
    return '<time datetime="' + date.toISOString() + '">' + esc(formatter.format(date)) + '</time>';
  }
  const resources = {rise:'R.I.S.E.™ Scorecard', 'insurance-gap':'Insurance gap', investment:'Investment',
    education:'Education', retirement:'Retirement', estate:'Estate planning','cash-flow':'Cash flow and savings','income-growth':'Growing your income'};
  const channels = {direct:'Direct', facebook:'Facebook', instagram:'Instagram', tiktok:'TikTok', youtube:'YouTube', other:'Other'};
  const link = (key, number) => esc(location(key, number));
  const tabs = Object.entries(labels).map(([key,label]) =>
    `<a href="${link(key)}"${key === filter ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  const cards = rows.slice(0,limit).map(row => {
    const viaWhatsApp = !!row.phone;
    const address = encodeURIComponent(row.email||'').replace('%40','@');
    const alert = {stored:'Saved to inbox only · Owner alerts offline',failed:'Owner alert declined · Follow up here',uncertain:'Owner alert unconfirmed · Check before replying',accepted:'Owner alert accepted · Delivery unconfirmed'};
    const guideStatus={stored:'Email sender offline · Ready for manual delivery',failed:'Email declined · Check before sending manually',uncertain:'Unconfirmed · Check Resend before sending again',accepted:'Accepted by Resend · Delivery unconfirmed'};
    const alertStatus={stored:'Owner email alert offline',failed:'Owner email alert declined',uncertain:'Owner email alert unconfirmed',accepted:'Owner alert accepted by Resend'};
    const makeGuide=()=>{
      const body=guideText(row.path,row.resource,row.name,url.origin.startsWith('https:')?url.origin:undefined);
      const href='mailto:'+address+'?subject='+encodeURIComponent('Balla DK · '+resources[row.resource]+' checklist')+'&body='+encodeURIComponent(body);
      const display='<p>'+esc(row.email)+'</p>';
      if(replied)return display+'<p class="small">'+(row.status==='accepted'?guideStatus.accepted:'Marked sent manually')+'</p>';
      return display+'<p class="guide-only">'+esc(guideStatus[row.status])+'</p>'+
        (row.status==='uncertain'?'<p class="small">After checking provider logs, use the text below only if the first email failed.</p>':'<a class="under" href="'+esc(href)+'">Draft the requested checklist</a>')+
        '<details><summary>Read the checklist</summary><p class="guide-body">'+esc(body)+'</p></details>';
    };
    const detail=guideList?makeGuide():viaWhatsApp ?
      '<p class="lead-score">'+esc(row.path==='career'?'Join my team':'Financial advice')+' · '+esc(row.score)+'/100</p>'+
      '<a class="under" target="_blank" rel="noopener noreferrer" href="https://wa.me/'+esc(row.phone.slice(1))+'">WhatsApp '+esc(row.phone)+'</a>'+
      '<p class="small">'+esc(alert[row.status]||'Check alert status')+'</p>' :
      testing?'<p>'+esc(row.email)+'</p>':'<a class="under" href="mailto:'+esc(address)+'">'+esc(row.email)+'</a><p class="small">'+esc(alertStatus[row.status])+'</p>';
    return `<article><div>
      <p class="eyebrow">${esc(labels[row.path])} · ${esc(resources[row.resource])}</p>
      <h2>${esc(row.name)}</h2>
      ${detail}
      <p>Requested ${time(row.requested_at)} · ${esc(channels[row.source])}</p>
      </div>${testing?'<strong>Test only · No reply needed</strong>':replied ? `<p>${guideList?'Processed':'Replied'} ${time(row.contacted_at)}</p>` :
        `<form method="post" action="${link(filter, Number(page))}">
         <input type="hidden" name="${guideList?'guide':viaWhatsApp?'wa':'id'}" value="${esc(row.id)}">
         <button class="btn primary" type="submit" aria-label="Mark ${guideList?'sent':'replied'} for ${esc(row.name)}">Mark ${guideList?'sent':'replied'}</button></form>`}
    </article>`;
  }).join('');
  const configured=(...keys)=>keys.every(key=>!!env[key]?.trim());
  const mailReady=!!ownerMail(env), waReady=mailReady||!!whatsappSender(env);
  const state=url.searchParams.get('state'), tested=url.searchParams.get('tested');
  const testLabel={accepted:'Submission accepted. Check the receiving inbox for delivery.',failed:'Submission declined. Check the sender settings.',uncertain:'No confirmation. Check the provider before trying again.'};
  const testStatus=['financial','career'].includes(tested)&&Object.hasOwn(testLabel,state)?'<p id="test-status" class="service-state">'+labels[tested]+' test · '+testLabel[state]+'</p>':'';
  const emailReady=configured('RESEND_API_KEY','EMAIL_FROM');
  return respond(200, `<!doctype html><html lang="en-MY"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex,nofollow"><title>Private inbox | Balla DK</title>
    <link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/identity.css">
    </head><body class="private"><main class="wrap pad">
    <p class="eyebrow">Balla DK · Private</p><h1>Contact requests</h1>
    <p>${guideList?'These visitors asked for a single checklist only. Check for withdrawals first. Never use this list for a sales follow-up.':testing?'These two fictional requests tested your lead capture. They are excluded from your working lists.':'Each person agreed to one reply on their chosen channel. Check for withdrawals first. After replying, select “Mark replied”. WhatsApp scores are self-reported.'} All times are Malaysian time.</p>
    <div class="service-state"><span>Callbacks · ${mailReady?'Email alerts':waReady?'WhatsApp alerts':'Inbox only'}</span><span>Checklists · ${emailReady?'Configured':'Manual'}</span><span>Owner emails · ${mailReady?'Configured':'Off'}</span>${studioRole(request,env)?'<a class="under" href="/studio/">Content studio</a>':''}${isOwner?'<a class="under" href="/studio/#leads">Lead dashboard</a>':''}</div>
    <nav aria-label="Inbox filters">${tabs}</nav>
    ${cards || '<p>No requests here.</p>'}
    <div class="actions">
    ${offset ? `<a class="btn secondary" href="${link(filter,Number(page)-1)}">Newer requests</a>` : ''}
    ${rows.length > limit ? `<a class="btn secondary" href="${link(filter,Number(page)+1)}">Older requests</a>` : ''}
    </div>
    ${testStatus}
    ${isOwner?`<details class="ledger"><summary>Test my notifications</summary>
    <p>${mailReady?'Test your owner email alerts for WhatsApp requests. Only the selected path and inbox link are sent.':'Direct WhatsApp chats go straight to your phone when the visitor presses Send. Only submitted callback requests appear here.'} Tests never appear as leads.</p>
    ${waReady?['financial','career'].map(key=>'<form method="post" action="/inbox/test"><button class="btn primary" name="test" value="'+key+'">Send test · '+labels[key]+'</button></form>').join(''):'<p class="missing">Connect your email sender and owner address to enable both tests.</p>'}
    <p>Provider acceptance does not confirm delivery. Check for both messages before launch.</p></details>`:''}</main></body></html>`);
}
