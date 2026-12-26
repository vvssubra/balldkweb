import {sendBallaEmail,emailOrigin} from './enquiries.mjs';

// Cloudflare runs this once at 00:00 UTC. Use the scheduled clock even on a
// delayed run. D1 timestamps are UTC, Malaysia's calendar starts at 16:00 UTC.
export async function sendDigests(event,env){
  const tick = event?.scheduledTime;
  const clock = new Date(tick);
  if(!Number.isSafeInteger(tick) || !Number.isFinite(clock.getTime()) ||
      clock.getUTCHours()!==0 || clock.getUTCMinutes()!==0) {
    return {daily:'not-due',weekly:'not-due'};
  }
  const monday = clock.getUTCDay()===1;
  const {DB,RESEND_API_KEY:key,EMAIL_FROM:from,EMAIL_OWNER:to,EMAIL_SITE_URL:host} = env || {};
  const origin = emailOrigin(host);
  const valid = addr => typeof addr==='string' && addr.length<=254 &&
    /^[a-z0-9_+.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(addr);
  if(!origin || typeof key!=='string' || !/^[\x21-\x7e]+$/.test(key) || !valid(from) || !valid(to))
    return {daily:'disabled',weekly:monday?'disabled':'not-due'};

  const day = 86400000;
  const today = Date.UTC(clock.getUTCFullYear(),clock.getUTCMonth(),clock.getUTCDate());
  const date = t => new Date(t).toISOString().slice(0,10);
  const bound = t => date(t-8*3600000)+' 16:00:00';
  const referrals={instagram:'Instagram',facebook:'Facebook',tiktok:'TikTok',youtube:'YouTube',direct:'Direct',other:'Other'};
  // No names, contact addresses, answers or scores leave D1. Include requests
  // already answered, so the totals don't change after a follow-up.
  const query = `
    SELECT kind, path, source, count(*) AS total FROM (
      SELECT 'email' AS kind, path, source FROM enquiries
      WHERE requested_at >= ? AND requested_at < ?
        AND consent_scope = 'one_email_follow_up_v1' AND lower(email) NOT LIKE '%@example.invalid'
      UNION ALL
      SELECT 'whatsapp', path, source FROM rise_whatsapp
      WHERE requested_at >= ? AND requested_at < ?
        AND consent_scope = 'one_whatsapp_follow_up_with_score_v1'
      UNION ALL
      SELECT 'guide', path, source FROM email_guides
      WHERE requested_at >= ? AND requested_at < ?
        AND consent_scope = 'one_email_guide_v1' AND lower(email) NOT LIKE '%@example.invalid'
    ) GROUP BY kind,path,source`;
  async function report(kind,days){
    try {
      const start = today-days*day;
      const window=[bound(start),bound(today)];
      const result=await DB.prepare(query).bind(...window,...window,...window).all();
      if(!result?.success||!Array.isArray(result.results)) return 'unavailable';
      const counts={financial:0,career:0,whatsapp:0,email:0,guide:0};
      const channels=Object.fromEntries(Object.keys(referrals).map(k=>[k,0]));
      for(const row of result.results){
        if(!['email','whatsapp','guide'].includes(row.kind)||!['financial','career'].includes(row.path)||
            !Object.hasOwn(referrals,row.source)||!Number.isSafeInteger(row.total)||row.total<0) return 'unavailable';
        counts[row.kind]+=row.total;
        if(row.kind==='guide')continue;
        channels[row.source]+=row.total;
        counts[row.path]+=row.total;
      }
      const leads=counts.financial+counts.career;
      if(!leads && kind==='daily')return 'empty';
      const range=date(start)+(days===1?'':' to '+date(today-day));
      const label=days===1?'Daily':'Weekly';
      const bySource=Object.keys(channels).filter(k=>channels[k]).map(k=>referrals[k]+' '+channels[k]).join(' · ')||'No referrals';
      const subject='Balla DK · '+label+' enquiries · '+range;
      const lines=[
        range+' · Malaysia time',
        leads+' personal follow-up '+(leads===1?'request':'requests'),
        'Financial advice · '+counts.financial+'     |     Join my team · '+counts.career,
        'WhatsApp · '+counts.whatsapp+'     |     Email · '+counts.email,
        'Where requests came from',bySource,
        'Checklist requests · '+counts.guide,
        'Checklists are counted separately. A checklist request alone gives no permission for follow-up.',
        'This report counts requests received, including those already answered. One person may make more than one request.'
      ];
      const link=origin+'/inbox/';
      const text=lines.join('\n\n')+'\n\nOpen the private inbox\n'+link;
      const html='<main style="max-width:540px;margin:auto;font:16px/1.5 Arial,sans-serif;color:#0b1933">'+
        '<header style="background:#0b1933;color:#fff;padding:24px"><b style="color:#f0cd8b">Balla DK · '+label+' enquiries</b>'+
        '<p>'+lines[0]+'</p><h1 style="font:normal 30px Georgia;margin:0">'+lines[1]+'</h1></header>'+
        '<section style="padding:12px 24px 28px;background:#f7f5ee">'+lines.slice(2).map((s,i)=>
          i===2||i===4?'<h2 style="font-size:18px">'+s+'</h2>':'<p>'+s+'</p>').join('')+
        '<a href="'+link+'" style="color:#174473;font-weight:bold">Open the private inbox</a></section></main>';
      return await sendBallaEmail(key,from,to,'balladk-'+kind+'/'+date(start),{subject,text,html});
    } catch {
      return 'unavailable';
    }
  }
  const daily=await report('daily',1);
  return {daily,weekly:monday?await report('weekly',7):'not-due'};
}
