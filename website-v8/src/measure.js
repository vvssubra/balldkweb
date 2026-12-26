(() => {
  'use strict';
  const path=location.pathname;
  if(!/^https?:$/.test(location.protocol)||!path.endsWith('/')||/^\/(?:api|studio|inbox)(\/|$)/.test(path)||
    new URLSearchParams(location.search).has('studio')||!document.querySelector('footer'))return;
  const pref='bdk-metrics-choice-v1', key='bdk-metrics-tab-v1';
  const protectedMode=()=>navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';
  const get=()=>{try{return localStorage.getItem(pref)}catch{return 'no'}};
  function forget(){try{sessionStorage.removeItem(key)}catch{}}
  if(protectedMode()){forget();return}
  const footer=document.querySelector('footer .fine')||document.querySelector('footer');
  const choice=document.createElement('button');
  choice.type='button';choice.className='bdk-measure-privacy';choice.textContent='Analytics settings';
  const ask=document.createElement('aside');
  ask.id='bdk-measure';ask.setAttribute('aria-label','Optional analytics');
  ask.innerHTML='<div><b>Help us improve this site?</b><p>Allow visits, sources, pages and taps to be counted using a temporary tab ID? Answers and contacts stay out. Change this in the footer.</p></div><div><button type="button" value="no">No thanks</button><button type="button" value="yes">Allow analytics</button></div>';
  const was=get();
  ask.hidden=!!was;
  footer.append(choice);document.body.append(ask);
  let viewed=false,started=false;
  function source(){
    const tag=new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
    if(tag)return ['facebook','instagram','youtube','tiktok'].includes(tag)?tag:'other';
    const host=document.referrer?new URL(document.referrer).hostname:'';
    if(!host||host===location.hostname)return 'direct';
    for(const site of ['facebook','instagram','youtube','tiktok'])
      if(host===site+'.com'||host.endsWith('.'+site+'.com'))return site;
    return /(^|\.)(google\.(com|com\.my)|bing\.com|duckduckgo\.com)$/.test(host)?'search':'other';
  }
  function send(action){
    if(!viewed&&action!=='views')return;
    if(protectedMode()||get()!=='yes'){forget();return}
    try{
      const now=Date.now();
      const day=new Date(now+28800000).toISOString().slice(0,10);
      let tab=JSON.parse(sessionStorage.getItem(key)||'null');
      if(!tab||tab.day!==day||tab.time<now-1800000){
        tab={visit:crypto.randomUUID(),day,source:source()};
      }
      tab.time=now;
      sessionStorage.setItem(key,JSON.stringify(tab));
      viewed=true;
      fetch('/api/measure',{method:'POST',referrerPolicy:'origin',keepalive:true,redirect:'error',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action,path,consent:true,visit:tab.visit,source:tab.source})}).catch(()=>{});
    }catch{}
  }
  choice.onclick=()=>{ask.hidden=false;ask.querySelector('button').focus()};
  ask.onclick=e=>{
    const value=e.target.closest('button')?.value;
    if(!value)return;
    ask.hidden=true;
    try{localStorage.setItem(pref,value)}catch{return}
    if(value==='yes'&&!viewed)send('views');
    if(value==='no'){forget();viewed=false;started=false}
  };
  window.addEventListener('storage',e=>{
    if(e.key!==pref)return;
    ask.hidden=!!e.newValue;
    if(e.newValue!=='yes'){forget();viewed=false;started=false}
    else if(!viewed)send('views');
  });
  if(was==='yes')send('views');
  document.addEventListener('click',e=>{
    const el=e.target;
    if(el.closest('.social-row a,.social-row button,#copy'))send('shares');
    else if(el.closest('a[href^="https://wa.me/"]'))send('clicks');
    if(el.closest('.reader .reading .actions a[href^="/scorecard/"],.reader .reading .actions a[href^="/resources/"]'))send('nextsteps');
    if(el.closest('#assessment .answers [data-key]')&&viewed&&!started){started=true;send('starts')}
    if(el.closest('#assessment [data-action="finish"]'))send('finishes');
    if(el.closest('[data-save-result],[data-save-gap],#assessment [data-action="save"]'))send('downloads');
    if(el.closest('a.ev-rsvp'))send('registrations');
  },true);
  document.addEventListener('submit',e=>{
    if(e.target.matches('[data-share-result]')&&e.target.querySelector('[data-share-consent]')?.checked)send('clicks');
    if(e.target.matches('.ev-rsvp'))send('registrations');
  },true);
})();
