import {navigation,contact,channels,offers,businessEmail} from './config.mjs';
import {icon, monogram, dial} from './graphics.mjs';
export const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const brand=`<a class="brand" href="/" aria-label="Balla DK home">${monogram}<span>Balla<span>DK</span></span></a>`;
export const tag=text=>`<p class="eyebrow">${text}</p>`;
export const button=(url,label,style='primary')=>`<a href="${url}" class="btn ${style}">${label}</a>`;
export const more=(url,label)=>`<a class="under" href="${url}">${label}</a>`;
export const talk=(subject,label='Talk to Balla',style='secondary')=>`<a class="btn ${style}" href="${contact(subject)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}${label}</a>`;
export const score=(track='',label='Take the free Scorecard',style='primary')=>button('/scorecard/'+(track?'?path='+track:''),label,style+' score-link');
export const socials=(title='Follow me')=>channels.length?`<div class="socials"><span>${title}</span>${channels.map(([name,url])=>`<a target="_blank" rel="noopener noreferrer" href="${url}" aria-label="Balla DK on ${name}" title="${name}">${icon(name.toLowerCase())}</a>`).join('')}</div>`:'';
export function header(path){
 const links=navigation.map(([url,title])=>`<a href="${url}"${path===url?' aria-current="page"':(url==='/blog/'||url==='/resources/')&&path.startsWith(url)?' class="active"':''}>${title}</a>`).join('');
 return `<a class="skip" href="#main">Skip to content</a>
 <header class="nav"><div class="wrap bar">${brand}<nav aria-label="Main">${links}</nav>
 <div class="head-actions">${talk(undefined,'WhatsApp','chat')}${score('','Free Scorecard')}</div>
 <button class="toggle" aria-expanded="false" aria-label="Open menu" aria-controls="menu"><i></i><i></i></button></div>
 <nav aria-label="Mobile" id="menu" hidden><a href="/">Home</a>${links}<a href="/#questions">FAQ</a><a href="/scorecard/">Free R.I.S.E.™ Scorecard</a>${talk(undefined,'Chat on WhatsApp','primary')}${socials()}</nav>
 </header>`;
}
export const footer=`<footer><div class="wrap"><div class="footer-grid"><div>${brand}<p>Financial mentor, entrepreneur and leadership coach in Malaysia.</p>${socials('Connect')}</div>
 <div><b>Work with me</b>${navigation.slice(1,3).map(([u,t])=>`<a href="${u}">${t}</a>`).join('')}<a href="/#balla">Meet Balla</a><a href="/#speaking">Invite me to speak</a><a href="/#questions">Common questions</a></div>
 <div><b>Learn</b>${offers.filter(o=>o.available).map(o=>`<a href="${o.url}">${o.name}</a>`).join('')}<a href="/resources/">Free calculators</a><a href="/#rise">The R.I.S.E.™ framework</a><a href="/blog/">Blog</a></div>
 <div>${talk(undefined,'WhatsApp me','secondary')}<a href="mailto:${businessEmail}">${businessEmail}</a></div></div>
 <div class="fine"><span>© ${new Date().getFullYear()} Balla DK</span><p>For education only. Personal recommendations require an individual review. Income and career outcomes vary.</p><a href="/scorecard/#privacy">Contact privacy</a></div></div></footer>`;
export const band=(track='')=>`<section class="band" id="scorecard"><div class="wrap"><div class="gauge">${dial}</div>
 <div><h2>${track?'Your '+(track==='career'?'career':'financial')+' R.I.S.E.™ Scorecard':'The R.I.S.E.™ Scorecard'}</h2><p>Find out what to sort out first. Get three steps you can take this week.</p></div>
 <div class="launch">${score(track,track?'Start my Scorecard':'Take the free Scorecard','white')}<span>${icon('clock')}4–7 min <i></i> No sign-up needed</span></div></div></section>`;
export const faq=(items,subject)=>`<section id="questions" class="wrap pad two faq"><div>${tag('Common questions')}<h2>Before you start.</h2>${talk(subject,'Ask me on WhatsApp')}</div>
 <div class="questions">${items.map(([q,a])=>`<details><summary>${q}${icon('plus')}</summary><p>${a}</p></details>`).join('')}</div></section>`;
