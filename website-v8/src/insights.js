(()=>{
'use strict';
const fmt=n=>Number(n).toLocaleString('en-MY');
const date=(v,long=false)=>new Date(v+'T00:00:00+08:00').toLocaleDateString('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',...(long?{year:'numeric'}:{})});
const instant=v=>new Date(v.replace(' ','T')+'Z').toLocaleString('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true});
const streams={direct:'Direct',facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube',search:'Search',other:'Other'};
const paths={financial:'Financial advice',career:'Join my team'};
const topics={rise:'R.I.S.E.™ Scorecard','insurance-gap':'Protection gap','income-growth':'Income growth','cash-flow':'Cash flow and savings',investment:'Investment',education:'Education',retirement:'Retirement',estate:'Estate'};
const labels={visits:'Visits',views:'Page views',leads:'Leads',clicks:'WhatsApp taps',starts:'RISE starts',finishes:'RISE results',downloads:'Download taps',registrations:'RSVP taps',shares:'Share taps',nextsteps:'Next step taps',guides:'Checklists'};
const groupLabels={all:'All pages',blog:'Articles',resources:'Calculators',events:'Events'};
const gate={pending:'To reply',priority:'Priority',due:'Due now',replied:'Replied',all:'All requests'};
const choose=(key,items,current,label)=>'<select aria-label="'+label+'" data-scope="'+key+'">'+Object.entries(items).map(([v,s])=>'<option value="'+v+'" '+(v==current?'selected':'')+'>'+s+'</option>').join('')+'</select>';
const top=(title,info,tools)=>'<div class="is-top"><div><h2>'+title+'</h2><p>'+info+'</p></div><div class="is-tools">'+tools+'</div></div>';
const cta=(id,label,cls='')=>'<button type="button" class="'+cls+'" data-run="'+id+'">'+label+'</button>';
const zero=(title,body)=>'<div class="is-empty"><b>'+title+'</b><p>'+body+'</p></div>';
function mount({panel,request,html,owner,tab,param,report,go,setDirty}){
  const root=document.createElement('div');root.className='is-work';panel.replaceChildren(root);
  const $=s=>root.querySelector(s);
  let serial=0,reading,crm,person,busy=false,changed=false;
  const [period,metric]=param.split('-');
  const opts={days:['7','14','30','90'].includes(period)?period:'30',metric:['views','leads','clicks','shares','nextsteps','finishes'].includes(metric)?metric:'visits',section:['shares','nextsteps'].includes(metric)?'blog':'all'};
  const filter={stage:Object.hasOwn(gate,param)?param:'pending',path:Object.hasOwn(paths,param)?param:'all',source:'all',via:'all',term:'',page:1};
  const update=flag=>{changed=flag;setDirty?.(flag)};
  const post=data=>request('insights/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const leads=tab==='leads';
  const isLive=()=>root.isConnected;
  function cycle(){
    const id=++serial;
    if(!root.innerHTML)root.innerHTML='<p role="status">Loading '+(leads?'requests':'website activity')+'…</p>';
    root.setAttribute('aria-busy','true');
    const source=leads?post({...filter,action:'list'}):request('insights?days='+opts.days);
    return source.then(data=>{
      if(!isLive()||id!==serial)return;
      if(leads){crm=data;leadList()}else{reading=data;analytics()}
    }).catch(e=>{
      if(!isLive()||id!==serial)return;
      root.innerHTML=zero('This view could not load',html(e.message))+cta('refresh','Try again');
    }).finally(()=>{if(isLive()&&id===serial)root.removeAttribute('aria-busy')});
  }
  function trend(){
    const {daily}=reading,key=opts.metric,values=daily.map(d=>d[key]),peak=Math.max(...values,0);
    const ticks=peak<4?Math.max(1,peak):4,limit=ticks*Math.max(1,Math.ceil(peak/ticks));
    const line=values.map((v,i)=>[i*800/(values.length-1),172-166*v/limit].join(',')).join(' ');
    const tooltip=d=>date(d.date)+' · '+fmt(d[key])+' '+labels[key].toLowerCase();
    return '<div class="is-trend"><div class="is-legend"><h3>'+labels[key]+' by day</h3><span data-stat>'+tooltip(daily.at(-1))+'</span></div>'+
      '<div class="is-graph"><div class="is-scale">'+Array.from({length:ticks+1},(_,i)=>'<span>'+fmt(limit-i*limit/ticks)+'</span>').join('')+'</div><div>'+
      '<svg viewBox="0 0 800 175" preserveAspectRatio="none" role="img" aria-label="'+labels[key]+' by day. Open Daily figures for exact counts.">'+
      '<defs><linearGradient id="is-tint" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#2d6796" stop-opacity=".18"/><stop offset="100%" stop-color="#2d6796" stop-opacity=".02"/></linearGradient></defs>'+
      Array.from({length:ticks+1},(_,i)=>'<path d="M0 '+(6+166*i/ticks)+'h800" stroke="#e2e6ed" stroke-dasharray="5 4"/>').join('')+
      '<polygon fill="url(#is-tint)" points="0,172 '+line+' 800,172"/><polyline fill="none" points="'+line+'" stroke="#194469" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'+
      daily.map((d,i)=>'<rect x="'+((i-.5)*800/(values.length-1))+'" width="'+(800/(values.length-1))+'" height="175" data-day="'+i+'"><title>'+tooltip(d)+'</title></rect>').join('')+'</svg>'+
      '<div class="is-x">'+[0,.33,.66,1].map(i=>'<span>'+date(daily[Math.round((daily.length-1)*i)].date)+'</span>').join('')+'</div></div></div>'+
      (peak?'':'<p class="is-info">No '+labels[key].toLowerCase()+' recorded in this period.</p>')+'</div>';
  }
  function table(head,rows){return '<div class="is-table" tabindex="0"><table><thead><tr>'+head.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
  function pages(){
    const pages=reading.pages.filter(p=>opts.section==='all'||p.path.startsWith('/'+opts.section+'/')&&p.path!=='/'+opts.section+'/');
    return '<div class="is-pad is-spread"><h3>Page performance</h3>'+choose('section',groupLabels,opts.section,'Page type')+'</div>'+
      (pages.length?table(['Page','Views','Visits',...(opts.section==='blog'?['Share taps','Next steps']:['WhatsApp','Downloads'])],pages.map(p=>{
        const label=p.path==='/'?'Home':p.path.split('/').filter(Boolean).at(-1).replaceAll('-',' ');
        return ['<a target="_blank" rel="noopener" href="'+html(p.path)+'">'+html(label)+'</a>',fmt(p.views),fmt(p.visits),...(opts.section==='blog'?[fmt(p.shares),fmt(p.nextsteps)]:[fmt(p.clicks),fmt(p.downloads)])]
      })):zero('No page activity yet','Opted-in page views appear here as readers explore the site.'));
  }
  function analytics(){
    const {totals:t,previous:prior,daily,sources,from,to}=reading;
    const keys=['visits','views','leads','clicks'];
    root.innerHTML=top('Analytics',date(from)+' – '+date(to,true)+' · Malaysia time',choose('days',{7:'Last 7 days',14:'Last 14 days',30:'Last 30 days',90:'Last 90 days'},opts.days,'Report period')+cta('refresh','Refresh')+cta('csv','Export CSV','save'))+
    '<section class="is-card"><div class="is-kpis">'+keys.map(k=>{
      const diff=t[k]-prior[k];
      return '<button type="button" data-series="'+k+'" aria-pressed="'+(opts.metric===k)+'"><span>'+labels[k]+'</span><strong>'+fmt(t[k])+'</strong><small>'+(diff?(diff>0?'+':'')+fmt(diff)+' vs prior period':'Unchanged')+'</small></button>';
    }).join('')+'</div><div class="is-extra">'+['finishes','shares','nextsteps'].map(k=>'<button class="quiet" data-series="'+k+'" aria-pressed="'+(opts.metric===k)+'">'+labels[k]+' · '+fmt(t[k])+'</button>').join('')+'</div>'+trend()+'</section>'+
    '<div class="is-grid"><section class="is-card is-pad"><div class="is-spread"><h3>RISE engagement</h3><small>By visit</small></div>'+
    [['starts','Started a scorecard'],['finishes','Viewed a result']].map(([k,title])=>'<div class="is-quantity"><span>'+title+'</span><b>'+fmt(t[k])+'</b></div><progress value="'+t[k]+'" max="'+Math.max(1,t.starts,t.finishes)+'"></progress>').join('')+
    '<p class="is-muted">'+fmt(t.downloads)+' download taps · '+fmt(t.registrations)+' RSVP taps</p></section>'+
    '<section class="is-card is-pad"><div class="is-spread"><h3>Lead mix</h3>'+(owner?cta('leads','View leads','quiet'):'')+'</div>'+
    Object.keys(paths).map(k=>'<div class="is-quantity"><span>'+paths[k]+'</span><b>'+fmt(t[k])+'</b></div><progress value="'+t[k]+'" max="'+Math.max(1,t.leads)+'"></progress>').join('')+
    '<p class="is-muted">'+fmt(t.guides)+' checklist requests counted separately</p></section></div>'+
    '<section class="is-card"><div class="is-pad"><h3>Acquisition channels</h3></div>'+
    (sources.length?table(['Source','Visits','Views','Leads','WhatsApp','Checklists'],sources.map(s=>[streams[s.source],...['visits','views','leads','clicks','guides'].map(k=>fmt(s[k]))])):zero('Waiting for referrals','Tagged social links identify the channels behind visits and requests.'))+'</section>'+
    '<section class="is-card is-pad"><div class="is-spread"><h3>Article actions</h3><button data-run="articles" class="quiet">View articles</button></div><div class="is-quantity"><span>Share or copy taps</span><b>'+fmt(t.shares)+'</b></div><div class="is-quantity"><span>Scorecard or calculator taps</span><b>'+fmt(t.nextsteps)+'</b></div><p class="is-muted">These taps show interest. They don’t confirm a share or a completed assessment.</p></section>'+
    '<section class="is-card" data-page-list>'+pages()+'</section>'+
    '<details class="is-card"><summary>Daily figures</summary>'+table(['Date',...Object.values(labels)],daily.slice().reverse().map(d=>[date(d.date),...Object.keys(labels).map(k=>fmt(d[k]))]))+'</details>'+
    '<div class="is-caption"><b>How to read these figures</b><p>Visits count opted-in browser tabs, resetting after 30 minutes of inactivity or at midnight MYT. One visitor can make several visits. Traffic uses the first referral in each visit. Leads count submitted requests for a personal reply, including requests from people who declined analytics. Their source comes from the website form. WhatsApp and RSVP taps indicate interest only. Today is still in progress.</p></div>';
    $('svg[role="img"]')?.addEventListener('pointermove',e=>{
      const d=daily[e.target.dataset.day];
      if(d)$('[data-stat]').textContent=date(d.date)+' · '+fmt(d[opts.metric])+' '+labels[opts.metric].toLowerCase();
    });
  }
  function toCsv(){
    const keys=Object.keys(labels),rows=[['Malaysia date',...Object.values(labels),'Financial advice','Join my team'],...reading.daily.map(d=>[d.date,...keys.map(k=>d[k]),d.financial,d.career])];
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([rows.map(a=>a.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    link.download='Balla-DK-activity-'+reading.from+'-'+reading.to+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  }
  const channel=r=>r.via==='email'?'Email':'WhatsApp';
  const initial=r=>html([...r.name][0]?.toUpperCase());
  function leadList(){
    const {stats,rows,page,size}=crm;
    person=null;
    const max=Math.ceil(stats[filter.stage]/size);
    root.innerHTML=top('Lead inbox','Private to you · One reply per request',cta('refresh','Refresh')+'<a class="button" href="/inbox/?filter=guides">Checklists</a>')+
      '<section class="is-card"><div class="is-stages">'+Object.keys(gate).map(k=>'<button type="button" data-stage="'+k+'" aria-pressed="'+(k===filter.stage)+'">'+gate[k]+' <span>'+fmt(stats[k])+'</span></button>').join('')+'</div>'+
      '<div class="is-controls"><div><input type="search" aria-label="Search requests" placeholder="Name, email or number" maxlength="100" value="'+html(filter.term)+'">'+cta('search','Search')+'</div>'+
      choose('path',{all:'Both paths',...paths},filter.path,'Path')+choose('via',{all:'All contacts',whatsapp:'WhatsApp',email:'Email'},filter.via,'Requested contact')+choose('source',{all:'All sources',...streams},filter.source,'Referral channel')+'</div>'+
      (rows.length?'<div class="is-records">'+rows.map((r,i)=>'<button type="button" data-row="'+i+'"><span class="is-id">'+initial(r)+'</span><span><b>'+html(r.name)+'</b><small>'+channel(r)+' · '+streams[r.source]+'</small></span><span>'+paths[r.path]+'<small>'+html(topics[r.resource]||r.resource)+(r.score!==null?' · '+r.score+'/100':'')+'</small></span><span>'+(r.contacted_at?'Replied':r.flagged?'Priority':'To reply')+'<small>'+(!r.contacted_at&&r.due?'Due '+date(r.due,true):instant(r.requested_at))+'</small></span></button>').join('')+'</div>':
        zero(filter.stage==='pending'?'No requests awaiting a reply':'No matching requests','Try another filter or check back after your next campaign.'))+
      '<div class="is-pad is-spread">'+cta('clear','Clear filters','quiet')+'<div class="is-tools">'+(page>1?cta('prev','Previous'):'')+(max>1?'Page '+page+' of '+max:'')+(page<max?cta('next','Next'):'')+'</div></div></section>'+
      '<p class="is-caption">Select a request to set a priority, add a private note or reply. Times are in Malaysia time. Direct WhatsApp conversations stay on your phone. Checklist requests and event registrations are managed separately.</p>';
  }
  function readPerson(row){
    person=row;
    const via=row.via==='email'?'mailto:'+encodeURIComponent(row.contact).replace('%40','@'):'https://wa.me/'+row.contact.slice(1);
    const item=(title,value)=>'<div><dt>'+title+'</dt><dd>'+html(value)+'</dd></div>';
    root.innerHTML='<div class="is-detail">'+cta('back','Back to requests')+
      '<section class="is-card is-pad"><div class="is-person"><span class="is-id">'+initial(row)+'</span><div><h2>'+html(row.name)+'</h2><p>'+html(row.contact)+'</p></div></div>'+
      '<dl>'+item('Request',paths[row.path])+item('Source',streams[row.source])+item('Resource',topics[row.resource]||row.resource)+item('Requested',instant(row.requested_at)+' MYT')+
      item('Owner alert',({stored:'Inbox only',accepted:'Provider accepted',failed:'Declined',uncertain:'Unconfirmed'})[row.delivery])+(row.score!==null?item('Self-reported score',row.score+'/100'):'')+'</dl>'+
      (row.contacted_at?'<p>Marked replied on '+instant(row.contacted_at)+' MYT.</p>'+(row.team_note?'<p class="is-note">'+html(row.team_note)+'</p>':''):
      '<div class="is-call"><b>Consent for one '+channel(row)+' reply</b><p>Check for withdrawals before contacting this person. No marketing permission.</p><div class="is-tools"><a class="button save" href="'+html(via)+'" target="_blank" rel="noopener noreferrer">Open '+channel(row)+'</a>'+cta('mark','Mark replied')+'</div><div data-confirm hidden><p>Confirm you have already replied. This closes the request and sends nothing.</p>'+cta('cancel','Cancel')+cta('replied','Confirm reply','save')+'</div></div>'+
      '<div class="is-edit"><label><input type="checkbox" data-field="flagged" '+(row.flagged?'checked':'')+'> Priority</label><label>Reply by · MYT<input type="date" data-field="due" value="'+html(row.due||'')+'"></label><label>Private note<textarea data-field="note" rows="3" maxlength="500" placeholder="Next step only. Leave out sensitive information.">'+html(row.team_note||'')+'</textarea></label>'+cta('edit','Save follow-up','save')+'</div>')+
      '</section></div>';
    $('h2').tabIndex=-1;$('h2').focus();
  }
  function changePage(){
    filter.page=1;cycle();
  }
  root.addEventListener('input',e=>{if(e.target.dataset.field)update(true)});
  root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.type==='search'){e.preventDefault();filter.term=e.target.value;changePage()}});
  root.addEventListener('change',e=>{
    const field=e.target.dataset.scope;
    if(!field)return;
    if(leads){filter[field]=e.target.value;filter.term=$('input[type=search]').value;changePage()}
    else if(field==='section'){opts.section=e.target.value;$('[data-page-list]').innerHTML=pages()}
    else {opts.days=e.target.value;cycle()}
  });
  root.addEventListener('click',async e=>{
    const button=e.target.closest('button');
    if(!button||busy)return;
    const {run,stage,row,series}=button.dataset;
    if(series){opts.metric=series;analytics();$('[data-series="'+series+'"]').focus({preventScroll:true});return}
    if(stage){filter.stage=stage;changePage();return}
    if(row!==undefined){readPerson(crm.rows[Number(row)]);return}
    if(run==='refresh')return cycle();
    if(run==='csv')return toCsv();
    if(run==='articles'){opts.section='blog';$('[data-page-list]').innerHTML=pages();$('[data-page-list]').scrollIntoView({block:'start'});return}
    if(run==='leads')return go('leads');
    if(run==='back'){
      if(changed&&!confirm('Discard unsaved follow-up changes?'))return;
      update(false);cycle();return;
    }
    if(run==='search'){filter.term=$('input[type=search]').value;changePage();return}
    if(run==='clear'){Object.assign(filter,{term:'',path:'all',via:'all',source:'all'});changePage();return}
    if(run==='next'||run==='prev'){filter.page+=run==='next'?1:-1;cycle();return}
    if(run==='mark'||run==='cancel'){
      if(run==='mark'&&changed)return report('Save your follow-up changes first.',true);
      $('[data-confirm]').hidden=run==='cancel';return;
    }
    if(['replied','edit'].includes(run)){
      if(run==='replied'&&changed)return report('Save your follow-up changes first.',true);
      const {id,via,crm_revision}=person;
      const body={action:run,id,via,revision:crm_revision};
      if(run==='edit')Object.assign(body,{flagged:$('[data-field=flagged]').checked,due:$('[data-field=due]').value,note:$('[data-field=note]').value});
      busy=true;root.inert=true;
      try{
        await post(body);
        if(!isLive())return;
        update(false);report(run==='edit'?'Follow-up saved.':'Marked replied.');
        if(run==='edit'){readPerson({...person,flagged:body.flagged,due:body.due,team_note:body.note,crm_revision:crm_revision+1});}
        else await cycle();
      }catch(e){if(isLive())report(e.message,true)}
      finally{busy=false;root.inert=false}
    }
  });
  if(leads&&!owner){root.textContent='The lead inbox is private to the owner.';return}
  return cycle();
}
window.Insights={mount};
})();
