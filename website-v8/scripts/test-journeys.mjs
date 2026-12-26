import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {cases} from '../src/journeys.mjs';
import RISE from '../src/score-engine.js';
import {origin,phone} from '../src/config.mjs';

const read=file=>readFileSync(file,'utf8');
const home=read('preview/index.html');
const career=read('preview/career/index.html');
const client=read('preview/financial/index.html');

test('Vercel-style links resolve to the canonical paths with the referral intact',async()=>{
 const input=Buffer.from(read('dist/server/index.js')).toString('base64');
 const worker=(await import('data:text/javascript;base64,'+input)).default;
 for(const [alias,destination] of [['clients','financial'],['agents','career']]){
  for(const suffix of ['','/']){
   const res=await worker.fetch(new Request(origin+'/'+alias+suffix+'?utm_source=tiktok'),{});
   assert.equal(res.status,301);
   assert.equal(res.headers.get('location'),origin+'/'+destination+'/?utm_source=tiktok');
  }
 }
});
test('Both fictional reports use valid answers and match the actual engine',()=>{
 for(const {profile,answers} of cases){
  const r=RISE.assess(profile,answers);
  assert.equal(Object.keys(answers).length,RISE.questionsFor(profile).length);
  assert.ok(r.complete);
  const sheet=home.split('id="example-'+profile.track+'"')[1].split('</section>')[0];
  assert.ok(sheet.includes('<strong>'+r.overall+'</strong>'));
  assert.ok(sheet.includes(r.priorityName+' first'));
  for(const step of r.steps)assert.ok(sheet.includes(step));
  assert.ok(sheet.includes('/scorecard/?path='+profile.track));
 }
});
test('Five financial choices and four agent stages have real destinations',()=>{
 assert.equal(client.match(/name="topics"/g).length,5);
 assert.ok(client.includes('id="first-chat"'));
 assert.ok(career.includes('id="career-path"'));
 for(const [i,stage] of ['Start','Develop','Grow','Lead'].entries()){
  assert.ok(career.includes('id="stage-'+i+'"'));
  assert.ok(career.includes('aria-controls="stage-'+i+'"'));
  assert.ok(career.includes('the%20'+stage+'%20stage'));
 }
 for(const page of [client,career,home]){
  assert.ok(page.includes('id="scorecard"'));
  assert.doesNotMatch(page,/INSERT VERIFIED|12 questions|3 minutes|wa\.me\/\?/i);
  for(const match of page.matchAll(/https:\/\/wa\.me\/(\d*)/g))assert.equal(match[1],phone);
 }
});
test('Both paths show optional priority sharing with safe defaults and editable drafts',()=>{
 for (const {profile,answers} of cases) {
  const result=RISE.assess(profile,answers);
  const box={innerHTML:'',querySelector(s){return s==='[data-draft]'?link:s==='.include-priority input'?check:null},addEventListener(type,fn){this.click=fn}};
  const link={},check={checked:false,addEventListener(type,fn){this.change=fn}};
  const doc={querySelector:q=>q==='#assessment'?box:{dataset:{phone:'https://wa.me/'+phone}}};
  const context={document:doc,location:{search:'?path='+profile.track,protocol:'https:'},URLSearchParams,RISE,leadForm:()=>'',channel:'facebook'};
  vm.runInNewContext(read('src/assessment.js'),context);
  const click=dataset=>box.click({target:{closest:()=>({dataset})}});
  for (const value of Object.values(profile).slice(1).concat(Object.values(answers))){
   assert.ok(box.innerHTML.includes('data-key="'+value+'"'),value);
   click({key:value});
  }
  assert.match(box.innerHTML,/See my result/);
  click({action:'finish'});
  const href=box.innerHTML.match(/data-draft href="([^"]+)"/)[1];
  assert.ok(!decodeURIComponent(href).includes(result.priorityName));
  assert.doesNotMatch(box.innerHTML,/type="checkbox"[^>]*checked/);
  check.checked=true;check.change();
  assert.ok(decodeURIComponent(link.href).includes('My priority is '+result.priorityName+'.'));
  const draft=new URL(link.href).searchParams.get('text');
  assert.ok(!draft.includes(String(result.overall)));
  assert.ok(!draft.includes('facebook'));
  check.checked=false;check.change();
  assert.equal(link.href,href);
  click({action:'startover'});
  assert.equal(box.innerHTML,'');
 }
});

test('Owner dry run reproduces both reports, skips and bills before investing',async()=>{
 const standard=[0,0,0,1,2,2,2,...Array(11).fill(1)];
 const examples=[
  ['financial',standard,'66 / 100','resources/insurance-gap','Check first · Restore'],
  ['career',[0,0,1,...Array(17).fill(1)],'74 / 100','blog/questions-before-joining-a-financial-agency-in-malaysia','Check first · Income'],
  ['financial',[2,0,0,4,...Array(16).fill(0)],null,'resources/cash-flow','Check first · Restore'],
  ['financial',[0,0,0,...Array(15).fill(-1)],'Partial','resources/insurance-gap','More information needed']
 ];
 for(const [track,indices,score,resource,priority] of examples){
  let file,download;
  const box={innerHTML:'',querySelector:()=>null,addEventListener(_,fn){this.click=fn}};
  const doc={querySelector:q=>q==='#assessment'?box:{dataset:{phone:'https://wa.me/'+phone}},
   createElement:()=>({click(){download=this.download}})};
  const context={document:doc,location:{search:'?path='+track,protocol:'https:'},URLSearchParams,RISE,
    leadForm:(p,t)=>'Request '+p+' '+t,channel:'instagram',Blob,setTimeout:()=>{},
    URL:{createObjectURL(blob){file=blob;return 'blob:test'}}};
  vm.runInNewContext(read('src/assessment.js'),context);
  const click=dataset=>box.click({target:{closest:()=>({dataset})}});
  for(const i of indices){
   const keys=[...box.innerHTML.matchAll(/data-key="([^"]+)"/g)].map(m=>m[1]);
   assert.ok(keys.at(i),'Expected a choice on the '+track+' path');
   click({key:keys.at(i)});
  }
  assert.match(box.innerHTML,/See my result/);
  click({action:'finish'});
  assert.ok(box.innerHTML.includes('Request '+track+' rise'));
  assert.ok(box.innerHTML.includes('/'+resource+'/?utm_source=instagram'));
  assert.ok(box.innerHTML.includes(priority));
  if(score==='Partial')assert.doesNotMatch(box.innerHTML,/<meter|include-priority/);
  if(score==='Partial')assert.doesNotMatch(box.innerHTML,/data-wa-request/);
  else {
   assert.ok(box.innerHTML.includes('data-wa-request data-path="'+track+'"'));
   assert.match(box.innerHTML,/name="consent" required/);
   if(score)assert.ok(box.innerHTML.includes('data-score="'+score.split(' ')[0]+'"'));
  }
  click({action:'save'});
  assert.equal(download,'Balla-DK-RISE-'+track+'.txt');
  const report=await file.text();
  if(score)assert.ok(report.includes('Core score · '+score));
  assert.ok(report.includes(priority));
  assert.ok(report.includes('Method 2.1'));
  assert.ok(report.includes('Three things to do next'));
  assert.doesNotMatch(report,/utm_source|@example|undefined|NaN/);
 }
});

test('Public pages use consistent symbols, six genuine video links and the custom signature',()=>{
 assert.equal(home.match(/data-short=/g)?.length,6);
 assert.equal(home.match(/class="autograph"/g)?.length,2);
 assert.doesNotMatch(home,/id="instalment"|Try a monthly instalment/);
 for(const path of read('preview/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)){
  const page=read('preview'+new URL(path[1]).pathname+'index.html');
  assert.doesNotMatch(page,/<details\b[^>]*\bopen\b/i);
  assert.doesNotMatch(page,/[↗↘→←↓↑⟶]|&[rl]arr;|class="calc-arrow"/);
 }
 assert.equal(client.match(/class="fin-icon"/g)?.length,5);
 assert.match(client,/href="\/resources\/cash-flow\/"/);
 assert.match(client,/href="\/resources\/income-growth\/"/);
 assert.match(home,/youtube\.com\/watch\?v=EGebyaJ3JoU/);
 assert.doesNotMatch(home,/champions\.zurich\.com\.my\/2023\//);
 assert.equal(home.match(/class="fin-seal"/g)?.length,7);
});

test('Direct WhatsApp sharing uses the consented preview for both tracks, online and offline',()=>{
 for(const protocol of ['https:','file:'])for(const {profile,answers} of cases){
  const result=RISE.assess(profile,answers);
  const consent={checked:false}, preview={}, first={value:'',addEventListener(_,fn){this.edit=fn;}};
  const form={querySelector:s=>({'[data-first-name]':first,'[data-message]':preview,'[data-share-consent]':consent})[s],
    addEventListener(_,fn){this.submit=fn;},reportValidity:()=>consent.checked};
  const box={innerHTML:'',querySelector:s=>s==='[data-share-result]'?form:null,addEventListener(_,fn){this.click=fn;}};
  const links=[];
  const doc={querySelector:s=>s==='#assessment'?box:{dataset:{phone:'https://wa.me/'+phone+'?text=discard'}},
    createElement:()=>({click(){links.push(new URL(this.href));}})};
  vm.runInNewContext(read('src/assessment.js'),{document:doc,location:{search:'?path='+profile.track,protocol},URLSearchParams,RISE,leadForm:()=>'',channel:'tiktok'});
  const click=dataset=>box.click({target:{closest:()=>({dataset})}});
  for(const key of Object.values(profile).slice(1).concat(Object.values(answers)))click({key});
  click({action:'finish'});
  assert.match(box.innerHTML,/Share my result on WhatsApp/);
  assert.equal(box.innerHTML.includes('data-wa-request'),protocol==='https:');
  assert.doesNotMatch(box.innerHTML,/type="checkbox"[^>]*checked/);
  if(protocol==='https:')assert.ok(box.innerHTML.indexOf('data-wa-request')<box.innerHTML.indexOf('data-share-result'));
  assert.doesNotMatch(box.innerHTML,/<details\b[^>]*\bopen\b/i);
  const submit=()=>form.submit({preventDefault(){}});
  submit();
  assert.equal(links.length,0);
  consent.checked=true;
  first.value='  Nur &   Aina  ';first.edit();
  assert.equal(consent.checked,false);
  submit();
  assert.equal(links.length,0);
  consent.checked=true;submit();
  assert.equal(consent.checked,false);
  assert.equal(links.length,1);
  assert.equal(links[0].origin+links[0].pathname,'https://wa.me/'+phone);
  assert.deepEqual([...links[0].searchParams.keys()],['text']);
  assert.equal(links[0].searchParams.get('text'),preview.textContent);
  assert.ok(preview.textContent.includes('Nur & Aina'));
  assert.ok(preview.textContent.includes(result.overall+'/100'));
  assert.ok(preview.textContent.includes(profile.track==='career'?'joining your team':'financial advice'));
  assert.doesNotMatch(preview.textContent,/tiktok|priority|Restore|Income|Sustain|Empire/);
 }
});
