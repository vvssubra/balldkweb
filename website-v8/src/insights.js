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
const gate={pending:'To reply',priority:'Priority',due:'Due now',replied:'Replied',all:'All requests',guides:'Checklists',sent:'Processed',shared:'Reports',tests:'Test records',events:'Events',withdrawn:'Withdrawn'};
const choose=(key,items,current,label)=>'<select aria-label="'+label+'" data-scope="'+key+'">'+Object.entries(items).map(([v,s])=>'<option value="'+v+'" '+(v==current?'selected':'')+'>'+s+'</option>').join('')+'</select>';
const top=(title,info,tools)=>'<div class="is-top"><div><h2>'+title+'</h2><p>'+info+'</p></div><div class="is-tools">'+tools+'</div></div>';
const cta=(id,label,cls='')=>'<button type="button" class="'+cls+'" data-run="'+id+'">'+label+'</button>';
const zero=(title,body)=>'<div class="is-empty"><b>'+title+'</b><p>'+body+'</p></div>';
function mount({panel,request,html,owner,canLeads=owner,tab,param,report,go,setDirty,confirmAction}){
  const root=document.createElement('div');root.className='is-work';panel.replaceChildren(root);
  const $=s=>root.querySelector(s);
  let serial=0,reading,crm,person,busy=false,changed=false,expanded=false;
  const [period,metric]=param.split('-');
  const opts={days:['7','14','30','90'].includes(period)?period:'30',metric:['views','leads','clicks','shares','nextsteps','finishes'].includes(metric)?metric:'visits',section:['shares','nextsteps'].includes(metric)?'blog':'all'};
  const filter={stage:Object.hasOwn(gate,param)&&(owner||!['events','shared','tests'].includes(param))?param:'pending',path:Object.hasOwn(paths,param)?param:'all',source:'all',via:param==='whatsapp'?'whatsapp':'all',resource:'all',term:'',page:1};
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
    '<section class="is-card is-pad"><div class="is-spread"><h3>Lead mix</h3>'+(canLeads?cta('leads','View leads','quiet'):'')+'</div>'+
    Object.keys(paths).map(k=>'<div class="is-quantity"><span>'+paths[k]+'</span><b>'+fmt(t[k])+'</b></div><progress value="'+t[k]+'" max="'+Math.max(1,t.leads)+'"></progress>').join('')+
    '<p class="is-muted">'+fmt(t.guides)+' checklist requests counted separately</p></section></div>'+
    '<section class="is-card"><div class="is-pad"><h3>Lead magnets</h3><p class="is-muted">Submitted requests by resource. A person can make several requests.</p></div>'+
    (reading.resources?.length?table(['Resource','Financial advice','Join my team','Checklists'],reading.resources.map(x=>[html(topics[x.resource]||x.resource),fmt(x.financial),fmt(x.career),fmt(x.guides)])):zero('No requests yet','Submitted requests will appear against the matching resource.'))+'</section>'+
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
  const channel=r=>({email:'Email',whatsapp:'WhatsApp',guide:'Checklist',event:'Event',test:'Test'})[r.via];
  const replyChannel=r=>r.via==='email'?'email':channel(r);
  const initial=r=>html([...r.name][0]?.toUpperCase());
  const booking={confirmed:'Confirmed',checked:'Checked in',waitlist:'Waitlisted',cancelled:'Cancelled'};
  const statusText=r=>r.withdrawn_at?'Withdrawn':r.via==='guide'?(r.contacted_at?'Processed':'To send'):
    r.via==='event'?booking[r.delivery]:r.via==='test'?'Test only':r.contacted_at?'Replied':r.flagged?'Priority':'To reply';
  const topicOf=r=>r.via==='event'?r.event_title:topics[r.resource]||r.resource;
  const badge=(text,kind='')=>'<span class="crm-pill '+kind+'">'+html(text)+'</span>';
  const identity=r=>'<span class="is-id">'+initial(r)+'</span>';
  const when=r=>r.withdrawn_at||r.contacted_at||r.requested_at;
  const busyAction=value=>{busy=value;root.inert=value;root.setAttribute('aria-busy',String(value))};
  function ownerTests(){
    if(!owner)return '';
    return '<details class="is-card crm-tests"><summary>Owner notifications · '+(crm.alertChannel?html(crm.alertChannel)+' settings present':'Sender offline')+'</summary>'+
      '<div class="is-pad"><h3>Test callback notifications</h3>'+
      '<p>Each test sends one fictional request to your configured owner destination. No visitor is contacted or added to the inbox.</p>'+
      (crm.alertChannel?'<div class="is-tools">'+cta('test-financial','Test financial advice')+cta('test-career','Test joining the team')+'</div>':
        '<p>Connect a verified sender and owner address to enable test messages. New requests still appear here.</p>')+
      '<p role="status" data-alert-result></p>'+cta('tests','Review historical test records','quiet')+'</div></details>';
  }
  function leadList(){
    const {stats,rows,page,size}=crm;
    filter.page=page;
    person=null;
    const tests=filter.stage==='tests',max=Math.ceil(stats[filter.stage]/size);
    const views={pending:'To reply',due:'Due now',priority:'Priority',...(owner?{shared:'Reports'}:{}),guides:'To send',sent:'Processed',replied:'Replied',...(owner?{events:'Events'}:{}),withdrawn:'Withdrawn',all:'All'};
    const tab=(key,label)=>'<button type="button" data-stage="'+key+'" aria-pressed="'+(key===filter.stage)+'">'+label+' <span>'+fmt(stats[key])+'</span></button>';
    const note={
      pending:'One personal reply requested. Priorities and due dates appear first.',
      priority:'Requests marked for priority attention.',
      due:'Open requests with a reply date of today or earlier in Malaysia.',
      shared:'Results shared with Balla, including requests already answered.',
      guides:'Checklist delivery only. Verify pending provider activity before sending manually.',
      sent:'Completed checklist requests. Provider acceptance does not confirm delivery.',
      replied:'Completed personal replies. These requests give no permission for further messages.',
      withdrawn:'Do not contact. Each withdrawal covers the selected request only.',
      events:'Booking permission only. Manage attendance in Events.',
      all:'All website requests in order of activity, with each permission kept separate.'
    };
    const kind={all:'All types',whatsapp:'WhatsApp',email:'Email reply',guide:'Checklist',...(owner?{event:'Event'}:{})};
    const applied=[filter.path,filter.source,filter.via,filter.resource].filter(v=>v!=='all').length;
    const clear=applied||filter.term;
    root.innerHTML=top(tests?'Test requests':'Lead inbox',tests?'Fictional checks only. No follow-up is required.':'Website requests · Malaysia time',cta('refresh','Refresh')+(tests?cta('clear','Back to inbox','save'):''))
    +'<section class="is-card">'+(tests?'':'<div class="is-stages">'+Object.entries(views).map(([k,l])=>tab(k,l)).join('')+'</div>'+
      '<div class="is-controls"><div><input type="search" aria-label="Search requests" placeholder="Name, email or phone" maxlength="100" autocapitalize="none" autocomplete="off" value="'+html(filter.term)+'">'+cta('search','Search')+'</div>'+
      '<button type="button" class="crm-refine" aria-expanded="'+expanded+'" data-run="refine">'+(expanded?'Hide filters':'Filters')+(applied?' · '+applied:'')+'</button>'+
      choose('path',{all:'Both paths',...paths},filter.path,'Path')+choose('resource',{all:'All resources',...topics},filter.resource,'Resource')+
      choose('via',kind,filter.via,'Request type')+choose('source',{all:'All sources',...streams},filter.source,'Referral channel')+'</div>'+
      '<div class="crm-reminder"><span>'+note[filter.stage]+'</span>'+(clear?cta('clear','Clear filters','quiet'):'')+'</div>')+
      (rows.length?'<div class="is-records">'+rows.map((r,i)=>{
        const isDue=!r.contacted_at&&r.due&&r.due<=new Date(Date.now()+28800000).toISOString().slice(0,10);
        const state=r.withdrawn_at?'priority':r.contacted_at?'done':isDue||r.flagged?'priority':'';
        const path=r.via==='event'?'Event booking':paths[r.path];
        return '<button type="button" data-row="'+i+'">'+identity(r)+
        '<span><b>'+html(r.name)+'</b><small>'+channel(r)+' · '+html(streams[r.source]||'Other')+'</small></span>'+
        '<span>'+path+'<small>'+html(topicOf(r))+(r.score!==null?' · '+r.score+'/100':'')+'</small>'+(r.shared?badge('Report shared','shared'):'')+'</span>'+
        '<span>'+badge(statusText(r),state)+'<small>'+(!r.contacted_at&&r.due?'Due '+date(r.due,true):instant(when(r)))+'</small></span></button>';
      }).join('')+'</div>':
        zero(filter.stage==='pending'?'No requests awaiting a reply':'No matching requests',tests?'Past financial and career test records appear here.':'Try another filter or check back after your next campaign.'))+
      '<div class="is-pad is-spread"><span class="is-muted">'+(rows.length?fmt((page-1)*size+1)+'–'+fmt((page-1)*size+rows.length)+' of ':'')+fmt(stats[filter.stage])+' requests</span><div class="is-tools">'+(page>1?cta('prev','Previous'):'')+(max>1?'Page '+page+' of '+max:'')+(page<max?cta('next','Next'):'')+'</div></div></section>'+
      (!tests?'<p class="is-caption">Only submitted forms create records. Direct WhatsApp chats stay on your phone. “To send” is for one-off checklists. A checklist or booking never grants sales permission.</p>':'')+ownerTests();
  }
  function info(title,value){return '<div><dt>'+html(title)+'</dt><dd>'+html(value)+'</dd></div>'}
  function summary(row){
    const source=streams[row.source]||'Other';
    const status={stored:'Inbox only',accepted:'Provider accepted',failed:'Declined',uncertain:'Unconfirmed'};
    return '<div class="is-person">'+identity(row)+'<div><h2>'+html(row.name)+'</h2><p>'+html(row.withdrawn_at?'Contact hidden':row.contact)+'</p></div>'+badge(statusText(row),row.contacted_at?'done':'')+'</div>'+
      '<dl>'+info('Request',row.via==='event'?'Event booking':paths[row.path])+info('Source',source)+
      info(row.via==='event'?'Event':'Resource',topicOf(row))+info('Requested',instant(row.requested_at)+' MYT')+
      (row.withdrawn_at?info('Withdrawn',instant(row.withdrawn_at)+' MYT'):['guide','test','event'].includes(row.via)?'':info('Owner alert',status[row.delivery])+
      info('Contact permission',row.contacted_at?'Reply complete':'One '+replyChannel(row)+' reply'))+'</dl>';
  }
  const prompts={
    financial:'Which money decision would you like to feel clearer about by your next payday?',
    career:'What would you want to know about a real working week before deciding whether to join?',
    'insurance-gap':'If one income stopped, which monthly commitment would you want to protect first?',
    'cash-flow':'What usually changes between an ordinary month and one with school fees or road tax?',
    'income-growth':'How much time could you set aside each week without affecting your current work?',
    investment:'What would you like this money to do, and when might you need it?',
    education:'When do you expect the first fee, and which costs would you like to include?',
    retirement:'What would an ordinary month in retirement look like for you?',
    estate:'Who would your family call first if they had to find your important records?'
  };
  function resultPanel(r){
    const result=r.result;
    if(!owner)return '<p class="is-caption">Shared reports are private to Balla.</p>';
    const header='<div class="crm-print-only"><b>Balla DK</b> · Private assessment record · '+channel(r)+' #'+r.id+'<p>'+instant(r.requested_at)+' MYT · '+paths[r.path]+'</p></div>';
    if(!result){
      return '<section class="is-card is-pad crm-report">'+header+'<h3>'+html(topicOf(r))+'</h3>'+
        (r.score!==null?'<p class="crm-line"><strong>'+r.score+'/100</strong> · Self-reported score</p>':'')+
        '<p class="is-muted">'+(r.shared?'The shared report could not be read. Avoid drawing conclusions from missing information.':
        'No detailed result is on file. Earlier requests, reports past their retention period and requests without sharing permission have no saved answers.')+'</p></section>';
    }
    const score=result.score!==null?'<div class="crm-score"><strong>'+result.score+'</strong><span>/100</span></div>':'';
    const metrics=result.metrics.map(m=>info(m.label,m.value)).join('');
    const pillars=result.pillars.map(p=>'<div class="crm-pillar"><div><b>'+html(p.name)+'</b><span>'+(p.score===null?'Unscored':p.score+'/100')+'</span></div>'+
      (p.score===null?'':'<progress aria-label="'+html(p.name)+'" max="100" value="'+p.score+'"></progress>')+'</div>').join('');
    const count=result.answers.filter(a=>a.focus).length;
    const focus=count&&count<result.answers.length?'<button type="button" class="quiet" aria-pressed="false" data-run="focus">Discuss first · '+count+'</button>':'';
    const questions=result.answers.map((a,index)=>'<li class="'+(a.focus?'crm-focus':'')+'">'+
      '<small>'+html(a.section)+' · '+(index+1)+(a.focus?' · Discuss first':'')+'</small>'+
      '<div>'+html(a.question)+'</div><b>'+html(a.answer)+'</b></li>').join('');
    const steps=result.steps.map(t=>'<li>'+html(t)+'</li>').join('');
    return '<div class="crm-report">'+header+'<section class="is-card is-pad crm-scorecard"><div class="crm-highlight"><div><small>Shared with Balla · '+instant(r.requested_at)+' MYT</small>'+
      '<h3>'+html(result.title)+'</h3><p>'+html(result.summary)+'</p></div>'+score+'</div>'+
      (pillars?'<div class="crm-pillars">'+pillars+'</div>':'')+(metrics?'<dl>'+metrics+'</dl>':'')+'</section>'+
      '<section class="is-card is-pad crm-focusbox"><small>Where to start</small><h3>'+html(result.priority)+'</h3><p>'+html(result.reason)+'</p>'+
      (steps?'<h4>Suggested next steps</h4><ol>'+steps+'</ol>':'')+'</section>'+
      (questions?'<section class="is-card is-pad crm-answers"><div class="is-spread"><h3>Shared responses · '+result.answers.length+'</h3>'+focus+'</div><ol>'+questions+'</ol></section>':'')+
      '<p class="is-caption">'+html(result.disclaimer)+'</p></div>';
  }
  function replyPanel(r){
    const via=cta('draft','Open '+replyChannel(r),'save');
    const question=r.result?.opener||prompts[r.resource]||prompts[r.path];
    return (r.contacted_at?'<section class="is-card is-pad"><h3>Reply complete</h3><p class="is-muted">Marked replied on '+instant(r.contacted_at)+' MYT. No further contact permission.</p>'+(r.team_note?'<p class="is-note">'+html(r.team_note)+'</p>':'')+'</section>':
      '<section class="is-card is-pad crm-advice"><h3>Open the conversation</h3><blockquote>'+html(question)+'</blockquote>'+
      '<p>Personalise your reply. Check for withdrawals and any earlier response first. Permission covers one '+replyChannel(r)+' reply only.</p>'+
      '<div class="is-tools">'+via+cta('replied','Mark replied')+'</div>'+
      '<small>Opens a blank draft. No results are sent.</small></section>'+
      '<section class="is-card is-pad"><h3>Plan the reply</h3><div class="is-edit"><label><input type="checkbox" data-field="flagged" '+(r.flagged?'checked':'')+'> Priority</label>'+
      '<label>Reply by · MYT<input type="date" data-field="due" value="'+html(r.due||'')+'"></label>'+
      '<label>Inbox note<textarea data-field="note" rows="4" maxlength="500" placeholder="Record the next step. Keep financial details out of notes.">'+html(r.team_note||'')+'</textarea></label>'+
      '<small>Visible to authorised inbox staff. Leave out scores, responses and sensitive details.</small>'+cta('edit','Save follow-up','save')+'</div></section>')+
      (owner&&r.shared?'<details class="is-card"><summary>Report privacy</summary><div class="is-pad"><p class="is-caption">Remove only this report if the visitor withdraws permission to share results. The original request, any basic WhatsApp score and the inbox note remain. To stop contact too, use Contact permission.</p>'+cta('removeReport','Remove shared report','danger')+'</div></details>':'');
  }
  function checklist(r){
    const status={accepted:'Provider accepted. Delivery unconfirmed.',stored:'Manual delivery needed.',uncertain:'Unconfirmed. Check provider logs before confirming or sending again.',failed:'Provider declined. Verify the address before sending manually.'};
    return '<section class="is-card is-pad"><h3>One checklist only</h3><p class="is-muted">Check for withdrawals first. No personal reply or marketing permission.</p>'+
      (r.contacted_at?'<p>Processed '+instant(r.contacted_at)+' MYT · '+(r.delivery==='accepted'?status.accepted:'Marked sent manually')+'</p>':
        '<p>'+html(status[r.delivery])+'</p><div class="is-tools">'+(r.delivery==='uncertain'?'':cta('draft','Draft checklist email','save'))+cta('sent','Mark sent')+'</div>')+
      '<p class="is-note">'+html(r.checklist)+'</p></section>';
  }
  function withdrawal(row){
    if(row.withdrawn_at||!['email','whatsapp','guide'].includes(row.via))return '';
    if(!owner)return '<p class="is-caption">If the visitor withdraws permission, stop and ask Balla to close this request.</p>';
    return '<details class="is-card crm-tests"><summary>Contact permission</summary><div class="is-pad">'+
      '<p>If the visitor withdraws permission, close this request and remove any shared report and note. Verify other requests separately.</p>'+
      cta('withdraw','Do not contact','danger')+'</div></details>';
  }
  function readPerson(row){
    person=row;
    const print=owner&&(row.result||row.score!==null);
    root.innerHTML='<div class="is-detail"><div class="is-spread">'+cta('back','Back to inbox')+(print?cta('print','Print or save PDF','save'):'')+'</div>'+
      '<section class="is-card is-pad">'+summary(row)+'</section>'+
      (row.withdrawn_at?'<section class="is-card is-pad"><h3>Do not contact</h3><p>This request is closed. Its shared report and note have been removed. Other requests are separate.</p></section>':
       row.via==='guide'?checklist(row):row.via==='test'?'<p>Fictional record. No reply is needed.</p>':
       row.via==='event'?'<section class="is-card is-pad"><h3>Event booking only</h3><p class="is-muted">Contact this guest only to manage their booking. No permission for marketing or financial follow-up.</p>'+cta('guests','Manage guest list')+'</section>':
       '<div class="crm-columns">'+resultPanel(row)+'<div class="crm-sidebar">'+replyPanel(row)+'</div></div>')+
      withdrawal(row)+(print?'<p class="is-caption">Print includes the saved result and request reference. Contact details and inbox notes are excluded. Keep exported reports private.</p>':'')+'</div>';
    $('h2').tabIndex=-1;$('h2').focus();
  }
  function changePage(){filter.page=1;cycle()}
  function resetFilters(stage='pending'){
    Object.assign(filter,{stage,term:'',path:'all',via:'all',resource:'all',source:'all'});changePage();
  }
  async function loadDetail({id,via}){
    const seq=++serial;
    busyAction(true);
    try{
      const {record}=await post({action:'detail',id,via});
      if(!isLive()||seq!==serial)return;
      readPerson(record);
      window.scrollTo({top:0,behavior:'instant'});
    }catch(e){if(isLive())report(e.message,true)}
    finally{busyAction(false)}
  }
  async function openDraft(){
    if(changed)return report('Save your follow-up changes first.',true);
    // Recheck consent after a tab has sat open or another staff member has replied.
    const {id,via}=person;
    busyAction(true);
    try{
      const {record}=await post({action:'detail',id,via});
      if(!isLive())return;
      if(!record.contact||record.contacted_at||record.withdrawn_at||record.crm_revision!==person.crm_revision||
         (via==='guide'&&record.delivery==='uncertain')){
        readPerson(record);
        report('The request changed. Check its status before contacting anyone.',true);
        return;
      }
      const draft=via==='whatsapp'?'https://wa.me/'+record.contact.slice(1):
        'mailto:'+encodeURIComponent(record.contact).replace('%40','@')+(via==='guide'?
        '?subject='+encodeURIComponent('Balla DK · '+topicOf(record)+' checklist')+'&body='+encodeURIComponent(record.checklist):'');
      location.assign(draft);
    }catch(e){if(isLive())report(e.message,true)}
    finally{busyAction(false)}
  }
  async function save(action){
    if(!isLive()||busy||!person)return;
    if(changed&&action!=='edit'&&action!=='withdraw')return report('Save your follow-up changes first.',true);
    const {id,via,crm_revision:revision}=person;
    const body={action,id,via,revision};
    if(action==='edit')Object.assign(body,{flagged:$('[data-field=flagged]').checked,due:$('[data-field=due]').value,note:$('[data-field=note]').value});
    if(action==='removeReport'||action==='withdraw')body.confirm=true;
    busyAction(true);
    try{
      await post(body);
      if(!isLive())return;
      update(false);
      report(({edit:'Follow-up saved.',replied:'Marked replied.',sent:'Checklist marked sent.',removeReport:'Shared report removed.',withdraw:'Request closed. Contact permission withdrawn.'})[action]);
      if(action==='edit')readPerson({...person,flagged:body.flagged,due:body.due,team_note:body.note,crm_revision:revision+1});
      else {
        root.replaceChildren();
        person=null;
        await cycle();
      }
    }catch(e){if(isLive())report(e.message,true)}
    finally{busyAction(false)}
  }
  async function testAlert(path){
    if(!isLive()||busy||!owner)return;
    busyAction(true);
    try{
      const {status}=await post({action:'testAlert',path,confirm:true});
      if(!isLive())return;
      const statusText={accepted:'Provider accepted. Check the receiving inbox for delivery.',failed:'Sender declined the test. Review your sender configuration.',uncertain:'No confirmation. Check the provider before testing again.'};
      $('[data-alert-result]').textContent=paths[path]+' · '+(statusText[status]||'Unknown state');
    }catch(e){if(isLive())report(e.message,true)}
    finally{busyAction(false)}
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
    if(stage){
      // Switch from a queue-specific channel filter without hiding the new queue.
      if(['guides','sent','events','shared'].includes(stage)&&filter.via!=='all')filter.via='all';
      if(stage==='events')Object.assign(filter,{resource:'all',path:'all'});
      filter.stage=stage;changePage();return;
    }
    if(row!==undefined)return loadDetail(crm.rows[Number(row)]);
    if(run==='refine'){
      expanded=!expanded;
      button.setAttribute('aria-expanded',String(expanded));
      button.textContent=button.textContent.replace(/^(Hide filters|Filters)/,expanded?'Hide filters':'Filters');
      return;
    }
    if(run==='focus'){
      const active=button.closest('.crm-answers').classList.toggle('crm-only-focus');
      button.setAttribute('aria-pressed',String(active));
      button.textContent=active?'Show all responses':'Discuss first · '+person.result.answers.filter(x=>x.focus).length;
      return;
    }
    if(run==='draft')return openDraft();
    if(run==='refresh')return cycle();
    if(run==='csv')return toCsv();
    if(run==='articles'){opts.section='blog';$('[data-page-list]').innerHTML=pages();$('[data-page-list]').scrollIntoView({block:'start'});return}
    if(run==='leads')return go('leads');
    if(run==='guests')return go('events','guests:'+person.event_id);
    if(run==='back'){
      if(changed&&!confirm('Discard unsaved follow-up changes?'))return;
      update(false);root.replaceChildren();person=null;cycle();return;
    }
    if(run==='print'){
      const {via,id}=person;
      busyAction(true);
      try{
        const {record}=await post({action:'detail',id,via});
        if(!isLive())return;
        if(record.withdrawn_at||record.crm_revision!==person.crm_revision||(!record.result&&record.score===null)){
          update(false);readPerson(record);
          return report('The request has changed. Review it again before printing.',true);
        }
        window.print();
      }catch(e){report('Cannot verify this report. Refresh the request and try again.',true)}
      finally{busyAction(false)}
      return;
    }
    if(run==='search'){filter.term=$('input[type=search]').value;changePage();return}
    if(run==='clear')return resetFilters();
    if(run==='tests')return resetFilters('tests');
    if(run==='next'||run==='prev'){filter.page+=run==='next'?1:-1;cycle();return}
    if(run==='edit')return save('edit');
    if(run==='test-financial'||run==='test-career'){
      const path=run.slice(5);
      return confirmAction('Send a test?','This will send a fictional '+paths[path].toLowerCase()+' request to your configured owner destination.','Send test',()=>testAlert(path));
    }
    if(['replied','sent','removeReport','withdraw'].includes(run)){
      if(changed&&run!=='withdraw')return report('Save follow-up changes first.',true);
      const checks={
        withdraw:['Withdraw contact permission?','Close this request and permanently remove any shared report and inbox note, including unsaved changes. The inbox will hide the contact and any basic score. The original contact and basic score remain in the database. Other requests remain separate. This cannot be undone.','Do not contact'],
        replied:['Already replied?','This closes the request. It sends nothing.','Mark replied'],
        sent:['Checklist already sent?','Only confirm after you have checked delivery or sent the checklist yourself.','Mark sent'],
        removeReport:['Remove this shared report?','The answers and detailed result will be permanently deleted. The callback request and any basic WhatsApp score remain. This cannot be undone.','Remove report']
      };
      return confirmAction(...checks[run],()=>save(run));
    }
  });
  if(leads&&!canLeads){root.textContent='Inbox access is required.';return}
  return cycle();
}
window.Insights={mount};
})();
