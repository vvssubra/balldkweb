import {readFileSync,readdirSync} from 'node:fs';
import {tag, button, more, esc, score} from './shared.mjs';
import {icon} from './graphics.mjs';
const sequence=['monthly-money-review','questions-before-joining-a-financial-agency-in-malaysia','how-to-talk-about-money-as-a-couple','how-to-coach-a-sales-rep-after-a-difficult-call','questions-to-ask-a-financial-mentor','how-to-talk-about-shared-household-expenses'];
export const posts=readdirSync('src/posts').filter(f=>f.endsWith('.json')).map(f=>{
  const p=JSON.parse(readFileSync('src/posts/'+f,'utf8'));
  if(!['/financial/','/career/','/rise/'].includes(p.relatedPath)||!p.category||!p.alt||!p.intro||!p.sections?.every(s=>s.title&&s.paragraphs?.length))throw Error('Check text and relatedPath in '+f);
  if(p.published&&(!/^\d{4}-\d{2}-\d{2}$/.test(p.published)||new Date(p.published).toISOString().slice(0,10)!==p.published))throw Error('Invalid published date in '+f);
  if(!/^[a-z0-9-]+$/.test(p.slug)||p.slug+'.json'!==f||!p.title||!p.description||!p.sections.length||!/^[a-z0-9-]+\.(jpg|webp)$/.test(p.image)) throw Error('Invalid post '+f);
  const words=[p.intro,...p.sections.flatMap(s=>s.paragraphs)].join(' ').trim().split(/\s+/).length;
  return {...p,readTime:Math.ceil(words/200),url:'/blog/'+p.slug+'/'};
}).sort((a,b)=>(b.published||'').localeCompare(a.published||'')||sequence.indexOf(a.slug)-sequence.indexOf(b.slug));

function picture(p,lazy=true){
  return `<img ${lazy?'loading="lazy"':'fetchpriority="high"'} src="/assets/${p.image}" alt="${esc(p.alt)}" class="${p.image.split('.')[0]}">`;
}
const info=p=>`<span class="meta"><b>${esc(p.category)}</b><span>${p.readTime} min read</span></span>`;
const date=p=>p.published?`<time datetime="${p.published}">${new Date(p.published).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}</time>`:'';
function teasers(items, heading='h3', lazy=true){
  return `<div class="posts">${items.map(p=>`<a class="story" href="${p.url}" data-topic="${esc(p.category)}">
    <div class="visual">${picture(p,lazy)}</div>${info(p)}<${heading}>${esc(p.title)}</${heading}><p>${esc(p.description)}</p>
  </a>`).join('')}</div>`;
}
export function picks(items=posts.slice(0,3),title='From the blog'){
  items=items.filter(Boolean);
  if(!items.length)return '';
  return `<section class="wrap pad picks"><div class="row"><h2>${title}</h2>${more('/blog/','View all articles')}</div>${teasers(items)}</section>`;
}
export function blog(){
  const topics = [...new Set(posts.map(p=>p.category))];
  return `<section class="wrap pad blog">
    ${tag('Balla DK blog')}<h1>Money talk, <em>Malaysian style.</em></h1>
    <p class="intro">From sharing the household bills to asking how an agency pays you. Here are the conversations worth having before you decide.</p>
    <div class="toolbar" hidden><div role="group" aria-label="Article topics">${['All',...topics].map(t=>`<button data-filter="${esc(t)}" aria-pressed="${t==='All'}">${esc(t)}</button>`).join('')}</div>
    <label>${icon('search')}<input placeholder="Search articles" aria-label="Search articles" type="search"></label></div>
    <div role="status" class="sr" id="count"></div>
    ${teasers(posts,'h2',false)}
    <div id="empty" hidden><h2>No matching articles</h2><p>Try a different topic or search term.</p><button class="btn forest" id="reset">Show all articles</button></div>
    </section>`;
}
export function article(p){
 const moneyTool = ['monthly-money-review','how-to-talk-about-money-as-a-couple','how-to-talk-about-shared-household-expenses'].includes(p.slug);
 const target={'/rise/':'Explore the R.I.S.E.™ framework','/career/':'Explore agency careers','/financial/':'Explore financial guidance'}[p.relatedPath];
 const others = posts.filter(x=>p!==x).sort((a,b)=>Number(b.relatedPath===p.relatedPath)-Number(a.relatedPath===p.relatedPath)).slice(0,3);
 return `<article class="reader wrap">
   <div class="article-top"><a href="/blog/">Blog</a><span>/</span>${info(p)}</div>
   <h1>${esc(p.title)}</h1>
   <div class="byline"><img src="/assets/portrait-hero.jpg" alt=""><div><a href="/#balla">Balla DK</a>${date(p)}</div>
   <button id="copy" hidden>${icon('link')}<span aria-live="polite">Copy link</span></button></div>
   <input id="copyText" hidden readonly aria-label="Article URL">
   <figure>${picture(p,false)}${p.credit&&p.credit.startsWith('https://unsplash.com/photos/')?`<figcaption>Photo by <a href="${esc(p.credit)}" rel="noopener noreferrer" target="_blank">${esc(p.by)} on Unsplash</a></figcaption>`:''}</figure>
   <div class="reading"><p class="first">${esc(p.intro)}</p>
   ${p.sections.map(s=>`<h2>${esc(s.title)}</h2>${s.paragraphs.map(t=>`<p>${esc(t)}</p>`).join('')}`).join('')}
   <div class="actions">${score(p.relatedPath==='/career/'?'career':'financial',p.relatedPath==='/career/'?'Take the career Scorecard':'Take the financial Scorecard')}${moneyTool?more('/resources/cash-flow/','Make a household budget'):more(p.relatedPath==='/rise/'?'/#rise':p.relatedPath,target)}</div>
   </div></article><div class="tint">${picks(others,'Keep reading')}</div>`;
}
