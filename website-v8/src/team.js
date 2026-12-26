(()=>{
'use strict';
const roles={
  editor:'Marketing editor',
  publisher:'Publisher',
  inbox:'Leads only',
  'editor+inbox':'Editor and leads',
  'publisher+inbox':'Publisher and leads',
  disabled:'Disabled',
  none:'No access'
};
const content={
  editor:'Draft articles and events, edit pages, upload photos and see aggregate analytics. A publisher or owner releases changes.',
  publisher:'Edit and publish website content, manage comments and see aggregate analytics.',
  inbox:'Work in the lead inbox without website editing or publishing rights.'
};
const accessText=role=>{
  const [level,extra]=role.split('+');
  return content[level]+(extra?' Also manage the lead inbox.':'');
};
const dateTime=s=>new Date(s.replace(' ','T')+'Z').toLocaleString('en-MY',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true});
function mount(ctx){
  const {panel,html,icon,request,report,confirmAction,setDirty,owner}=ctx;
  if(!owner){panel.textContent='Only the Studio owner can manage team access.';return}
  const wrap=document.createElement('div');
  wrap.className='wb td-team';
  panel.replaceChildren(wrap);
  const find=s=>wrap.querySelector(s);
  let state,busy=false;
  function changes(flag){setDirty(flag)}
  async function refresh(){
    busy=true;
    wrap.innerHTML='<p role="status">Checking access…</p>';
    try{
      const data=await request('team');
      if(!wrap.isConnected)return;
      state=data;
      draw();
    }catch{
      if(wrap.isConnected)wrap.innerHTML='<div class="td-section"><h2>Access list unavailable</h2><p>Check your owner sign-in and connection, then refresh.</p><button data-retry>Try again</button></div>';
    }finally{busy=false}
  }
  function draw(){
    const {members,history}=state;
    const active=members.filter(m=>m.role!=='disabled').length;
    const list=members.map((m,i)=>`<div class="td-row">
      <div><strong>${html(m.email)}</strong><small>${m.revision?'Updated '+html(dateTime(m.created_at))+' MYT':'From server settings'}</small></div>
      <span class="td-pill ${m.role==='disabled'?'td-off':''}">${html(roles[m.role])}</span>
      <div class="td-tools"><button type="button" data-edit="${i}" aria-label="${m.role==='disabled'?'Restore':'Edit'} ${html(m.email)}">${m.role==='disabled'?'Restore':'Edit'}</button>
        ${m.role==='disabled'?'':'<button type="button" class="danger" data-disable="'+i+'" aria-label="Disable '+html(m.email)+'">Disable</button>'}</div>
    </div>`).join('');
    const log=history.map(h=>`<li><div><strong>${html(h.email)}</strong><span>${html(roles[h.previous])} to ${html(roles[h.role])}</span></div><div><small>${html(dateTime(h.created_at))} MYT</small><small>By ${html(h.actor)}</small></div></li>`).join('');
    wrap.innerHTML=`<header class="w-head"><div><h1>Team access</h1><p>Give each person their own sign-in and just the tools they need.</p></div>
      <button type="button" class="save" data-add>${icon('add')}Add member</button></header>
      <div class="td-grid"><div class="td-main">
        <section class="td-section"><div class="td-title"><h2>Members</h2><small>${active} active · ${members.length-active} disabled</small></div>
        <div class="td-owner"><div class="td-lock">${icon('person')}</div><div><strong>${html(state.owner)}</strong><small>Owner · Set in server settings</small></div></div>
        ${list||'<div class="td-empty"><strong>Start with a marketing editor</strong><p>They can prepare articles, events and photos. Publishing and private lead details stay separate.</p></div>'}
        </section>
        <details class="td-section td-history"><summary>Recent access changes</summary>
          <p>Latest 40 Studio changes in Malaysia time. Initial server assignments and identity provider settings are separate.</p>
          ${log?'<ol>'+log+'</ol>':'<p>No changes made in Studio yet.</p>'}</details>
      </div>
      <div class="td-side">
        <section class="td-section td-intro"><div class="td-title"><h2>Sign-in checklist</h2>${icon('score')}</div>
          <ol><li>In Cloudflare Access, allow the person’s exact work email for this site’s Studio application. Require multi-factor authentication through your identity provider.</li>
          <li>Assign a role here using that same email. Studio saves the permission without sending an invitation.</li>
          <li>Give them the <a href="/login/" target="_blank" rel="noopener">Studio link</a> privately. Have them sign in with their own account.</li></ol>
          <p>When someone leaves, disable them here, remove their Cloudflare Access entry and revoke their sessions.</p></section>
        <section class="td-section"><div class="td-title"><h2>Email delivery</h2></div>
          <strong>${state.delivery?.configured?'Settings present':'Setup incomplete'}</strong>
          <p>From ${html(state.delivery?.from||'an address to be set')}<br>Alerts to ${html(state.delivery?.to||'an address to be set')}</p>
          <p>${state.delivery?.configured?'Confirm domain verification in Resend and check a test notification in your mailbox.':'Check the Resend key, sending domain, site URL and alert address with your site administrator.'} This status does not verify delivery.</p></section>
        <details class="td-section"><summary>What can each role do?</summary>
          <dl>${Object.entries(content).map(([k,s])=>'<dt>'+roles[k]+'</dt><dd>'+s+'</dd>').join('')}</dl>
          <p>Only add leads access for people who need customer details. The owner alone manages this list.</p></details>
      </div></div>
      <dialog aria-labelledby="td-form-heading" class="td-dialog"></dialog>`;
    changes(false);
  }
  function openEditor(member=null){
    const changing=member&&member.role!=='disabled';
    const initial=changing?member.role:'editor';
    const title=changing?'Change access':member?'Restore access':'Add a member';
    const dialog=find('dialog');
    dialog.innerHTML=`<form><div class="td-title"><h2 id="td-form-heading">${title}</h2><button type="button" aria-label="Close" data-cancel class="quiet">${icon('close')}</button></div>
      <label>Work email<input required name="email" type="email" maxlength="254" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="name@example.com" value="${html(member?.email||'')}" ${member?'readonly':'autofocus'}></label>
      <label>Access level<select name="grant">${Object.entries(roles).filter(([k])=>!['disabled','none'].includes(k)).map(([k,s])=>'<option value="'+k+'" '+(k===initial?'selected':'')+'>'+s+'</option>').join('')}</select></label>
      <div aria-live="polite" class="td-summary"></div>
      <p class="td-error" role="alert"></p>
      <div class="td-actions"><button type="button" data-cancel>Cancel</button><button class="save" type="submit">Review access</button></div></form>`;
    const form=dialog.querySelector('form'),{email,grant}=form.elements;
    const explain=()=>{
      const leads=grant.value.includes('inbox');
      find('.td-summary').innerHTML='<p>'+html(accessText(grant.value))+'</p>'+(leads?
        '<strong>Includes private contact details. Detailed results are owner-only. Grant only to trusted staff.</strong>':'<strong>No lead contact details or individual results.</strong>')+
        (grant.value.startsWith('publisher')?'<strong>Includes permission to publish live.</strong>':'');
      find('.td-error').textContent='';
      form.querySelector('[type=submit]').disabled=member?.role===grant.value;
    };
    form.oninput=()=>{changes(true);explain()};
    grant.onchange=explain;explain();
    dialog.onclose=()=>changes(false);
    dialog.showModal();
    form.onsubmit=e=>{
      e.preventDefault();
      const address=email.value.trim().toLowerCase();
      if(address===state.owner||(!member&&state.members.some(m=>m.email===address))){
        find('.td-error').textContent='This address is already listed. Use its existing entry.';
        return;
      }
      const next=grant.value;
      const record=member||{email:address,revision:0,role:'none'};
      const extra=next.includes('inbox')?' This includes private contact details. Only Balla can see reports.':'';
      confirmAction('Confirm '+roles[next].toLowerCase()+' access?',address+' · '+accessText(next)+extra+' No invitation will be sent.',member?'Save access':'Add member',()=>{
        dialog.close();save(record,next);
      });
    };
  }
  async function save(member,next){
    if(busy||!wrap.isConnected)return;
    busy=true;wrap.inert=true;
    const previous=member.role;
    const disabled=next==='disabled';
    try{
      await request('team',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:member.email,previous,revision:member.revision,role:next})});
      if(wrap.isConnected)report(disabled?'Access disabled for future requests. Revoke their Cloudflare session as well.':'Access saved. Check that Cloudflare Access allows the same email.');
    }catch(e){
      if(wrap.isConnected)report(e.message||'Could not confirm this change. Check the current access list.',true);
    }finally{
      if(wrap.isConnected){await refresh();wrap.inert=false}
    }
  }
  wrap.onclick=e=>{
    const b=e.target.closest('button');
    if(!b||busy)return;
    if(b.hasAttribute('data-retry'))refresh();
    if(b.hasAttribute('data-add'))openEditor();
    if(b.hasAttribute('data-cancel'))find('dialog').close();
    if(b.hasAttribute('data-edit'))openEditor(state.members[Number(b.dataset.edit)]);
    if(b.hasAttribute('data-disable')){
      const member=state.members[Number(b.dataset.disable)];
      confirmAction('Disable access?',member.email+' will lose all Studio access on the next request. This also overrides older server permissions.','Disable access',()=>save(member,'disabled'));
    }
  };
  refresh();
  return ()=>{wrap.onclick=null};
}
window.Team={mount};
})();
