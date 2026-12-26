import {sharedResult} from './results.mjs';
import {ownerMail} from './enquiries.mjs';

function normalise(raw, owner = false) {
  if (typeof raw !== 'string' || raw.length > 40 || !/^\+?[\d ()-]+$/.test(raw.trim())
      || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(raw)) return null;
  let n = raw.trim().replace(/[ ()-]/g, '');
  if (n.startsWith('00')) n = '+' + n.slice(2);
  if (/^01\d{8,9}$/.test(n)) n = '+60' + n.slice(1);
  if (/^60\d+$/.test(n) || (owner && /^[1-9]\d+$/.test(n))) n = '+' + n;
  if (n.startsWith('+60') && !/^\+601\d{8,9}$/.test(n)) return null;
  return /^\+[1-9]\d{7,14}$/.test(n) ? n : null;
}

export function whatsappSender(env) {
  const {
    WHATSAPP_ACCESS_TOKEN: token, WHATSAPP_PHONE_NUMBER_ID: sender,
    WHATSAPP_TEMPLATE_NAME: template, WHATSAPP_TEMPLATE_LANG: language,
    WHATSAPP_OWNER_NUMBER: owner, WHATSAPP_GRAPH_VERSION: version
  } = env || {};
  const recipient = normalise(owner, true);
  const configured = [token, sender, template, language, version].every(x => typeof x === 'string')
    && recipient && /^[\x21-\x7e]+$/.test(token) && /^[1-9]\d{0,29}$/.test(sender)
    && /^[a-z0-9_]{1,512}$/.test(template) && /^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language)
    && /^v[1-9]\d{0,2}\.\d{1,2}$/.test(version);

  async function notifyOwner({name,phone,score,path}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const fields = [name, phone, String(score), path === 'financial' ? 'Financial advice' : 'Join my team'];
      const res = await fetch('https://graph.facebook.com/' + version + '/' + sender + '/messages', {
        method:'POST', redirect:'error', signal:controller.signal,
        headers:{Authorization:'Bearer ' + token, 'Content-Type':'application/json'},
        body:JSON.stringify({
          messaging_product:'whatsapp', to:recipient.slice(1), type:'template',
          template:{name:template, language:{code:language}, components:[
            {type:'body', parameters:fields.map(text => ({type:'text', text}))}
          ]}
        })
      });
      if (res.status >= 400 && res.status < 500 && res.status !== 408) return 'failed';
      if (!res.ok) return 'uncertain';
      const body = await res.json();
      const message = body?.messages?.[0];
      if (body?.error || typeof message?.id !== 'string' || !/^wamid\.\S+$/.test(message.id)
          || (message.message_status !== undefined && message.message_status !== 'accepted')) return 'uncertain';
      // Meta acceptance is not a delivery receipt.
      return 'accepted';
    } catch {
      return 'uncertain';
    } finally {
      clearTimeout(timer);
    }
  }

  return configured ? notifyOwner : null;
}

// The owner gets a private inbox link by email. Legacy Cloud API is only used if explicitly configured without email.
// A score-only callback is self-reported. A shared report must match the recomputed score.
export async function whatsapp(request, env) {
  function reply(status, error) {
    // Keep send outcomes and the existence of a pending request private.
    return Response.json(error ? {ok:false, error} : {ok:true, status:'stored'}, {
      status, headers:{
        'Cache-Control':'private, no-store',
        'X-Content-Type-Options':'nosniff',
        ...(status === 405 ? {Allow:'POST'} : {}),
        ...(status === 429 ? {'Retry-After':'600'} : {})
      }
    });
  }
  if (request.method !== 'POST') return reply(405, 'Please use the WhatsApp request form.');
  const headers = request.headers;
  const site = headers.get('Sec-Fetch-Site');
  if (headers.get('Origin') !== new URL(request.url).origin || (site && site !== 'same-origin')) {
    return reply(403, 'Please use the form on this website.');
  }
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(headers.get('Content-Type') || '')
      || headers.has('Content-Encoding')) return reply(415, 'Please submit the form again.');

  const limit = 2048;
  const invalid = () => reply(400, 'Please check the form and try again.');
  const oversized = () => reply(413, 'Your submission is too large.');
  const unavailable = () => reply(503, 'We couldn’t confirm your request. Please try again later.');
  if (Number(headers.get('Content-Length')) > limit) return oversized();
  if (!request.body) return invalid();
  let data;
  try {
    const reader = request.body.getReader();
    const bytes = new Uint8Array(limit);
    let size = 0;
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) {
        void reader.cancel().catch(() => {});
        return oversized();
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
    data = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(0, size)));
  } catch {
    return invalid();
  }

  const fields = ['name', 'phone', 'score', 'path', 'source', 'consent', 'website'];
  if (data && Object.hasOwn(data,'result')) fields.push('result');
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length !== fields.length
      || !fields.every(key => Object.hasOwn(data, key)) || data.website !== '') return invalid();
  if (data.consent !== true) return reply(400, 'Please agree to share your score and receive one WhatsApp reply.');
  if (!Number.isInteger(data.score) || data.score < 0 || data.score > 100
      || !['financial','career'].includes(data.path)
      || !['direct','facebook','instagram','youtube','tiktok','other'].includes(data.source)) return invalid();
  if (typeof data.name !== 'string' || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(data.name)) return invalid();
  const name = data.name.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (!/^\p{L}[\p{L}\p{M} '.’/·-]{0,79}$/u.test(name)) return reply(400, 'Enter a name of up to 80 characters.');

  // Format validation only. No attempt to verify a visitor's account or ownership.
  const phone = normalise(data.phone);
  if (!phone) return reply(400, 'Enter a Malaysian mobile number or an international number starting with + and the country code.');

  const report = sharedResult(data,'rise');
  if (report === false) return reply(400, 'Please review your results or untick the optional report before submitting.');
  const notifyOwner=ownerMail(env)||whatsappSender(env);
  const configured=!!notifyOwner;

  // SQLite serialises the rate checks and insert in a single write statement.
  // The unique pending index is the send gate. Never retry an uncertain attempt.
  // The cooldown also covers a replay shortly after the owner marks a row replied.
  let id;
  try {
    const saved = await env.DB.prepare(
      "INSERT INTO rise_whatsapp (name, phone, score, path, source, consent_scope, status, result_json) " +
      "SELECT ?, ?, ?, ?, ?, 'one_whatsapp_follow_up_with_score_v1', ?, ? " +
      "WHERE NOT EXISTS (SELECT 1 FROM rise_whatsapp WHERE phone = ? AND path = ? " +
      "AND contacted_at >= datetime('now','-10 minutes')) " +
      "AND (SELECT count(*) FROM rise_whatsapp WHERE phone = ? AND requested_at >= datetime('now','-1 day')) < 3 " +
      "AND (SELECT count(*) FROM rise_whatsapp WHERE requested_at >= datetime('now','-10 minutes')) < 30 " +
      "AND (SELECT count(*) FROM rise_whatsapp WHERE requested_at >= datetime('now','-1 day')) < 250 " +
      "ON CONFLICT DO NOTHING"
    ).bind(name, phone, data.score, data.path, data.source,
      configured ? 'uncertain' : 'stored', report, phone, data.path, phone).run();
    if (!saved?.success) return unavailable();
    if (saved.meta?.changes === 0) {
      // Under a site-wide throttle, fail uniformly even for known pending requests.
      const pending = await env.DB.prepare(
        "SELECT 1 AS pending FROM rise_whatsapp WHERE phone = ? AND path = ? AND (result_json IS NOT NULL) = ? AND contacted_at IS NULL AND report_erased_at IS NULL " +
        "AND (SELECT count(*) FROM rise_whatsapp WHERE requested_at >= datetime('now','-10 minutes')) < 30 " +
        "AND (SELECT count(*) FROM rise_whatsapp WHERE requested_at >= datetime('now','-1 day')) < 250"
      ).bind(phone, data.path, report ? 1 : 0).first();
      if (pending?.pending === 1) return reply(200);
      return reply(429, 'We can’t take another request right now. Please try again later.');
    }
    if (saved.meta?.changes !== 1) return unavailable();
    if (!configured) return reply(200);
    id = saved.meta.last_row_id;
    // Never dispatch unless the successful insert has a unique, addressable row.
    if (!Number.isSafeInteger(id) || id < 1) return reply(200);
  } catch {
    return unavailable();
  }

  const status = await notifyOwner({id,name,phone,score:data.score,path:data.path});
  if (status !== 'uncertain') {
    try {
      await env.DB.prepare("UPDATE rise_whatsapp SET status = ? WHERE id = ? AND status = 'uncertain'")
        .bind(status, id).run();
    } catch {
      // The already-stored uncertain state is safe if the update cannot be confirmed.
    }
  }
  return reply(200);
}
