import {channels} from './config.mjs';
import {icon} from './graphics.mjs';
import {esc, tag} from './shared.mjs';

const clips = [
  ['7iyQolDT944','2:22','Borrowing','What does your CCRIS report tell you?'],
  ['46Oy6g-ux9M','1:18','Cash flow','Belum beli, bayar dulu?'],
  ['doqcXSaopZs','1:03','Debt','Save first or pay off debt?'],
  ['IRgyulPDGDw','0:55','Career','Could your skills earn you a second income?'],
  ['IEkec82bztU','0:59','Sales','How can sales skills give you more flexibility?'],
  ['wLgaWT0zNTQ','0:48','Leadership','How do you get your team to follow through?']
];
const play = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.3a1 1 0 0 1 1.54-.84l12 7.7a1 1 0 0 1 0 1.68l-12 7.7A1 1 0 0 1 7 19.7Z" fill="currentColor"/></svg>';
const external = 'target="_blank" rel="noopener noreferrer"';

function short([id,time,topic,title]) {
  return `<li><a class="watch-clip" href="https://www.youtube.com/shorts/${id}" data-short="${id}" ${external}>
    <span class="watch-art">
      <img loading="lazy" decoding="async" width="360" height="640" src="/assets/watch/${id}.jpg" alt="">
      <span class="watch-play">${play}</span>
      <span class="watch-duration">${time}</span>
    </span>
    <span class="watch-topic">${esc(topic)}</span>
    <span class="watch-title">${esc(title)}</span>
    <span class="sr">Watch on YouTube</span>
  </a></li>`;
}

export function gallery() {
  const links = ['YouTube','TikTok'].map(name => {
    const url = channels.find(([label])=>label === name)?.[1];
    return url ? `<a href="${esc(url)}" ${external} aria-label="Balla DK on ${name}">${icon(name.toLowerCase())}${name}</a>` : '';
  }).join('');
  return `<section class="watch-gallery" id="watch" aria-labelledby="watch-heading">
    <div class="wrap">
      <div class="watch-heading">
        <div>${tag('Watch Balla DK')}<h2 id="watch-heading">Money, careers <em>&amp; life in Malaysia.</em></h2></div>
        <div class="watch-channels">${links}</div>
      </div>
      <ul class="watch-clips" aria-label="Short videos by Balla DK">${clips.map(short).join('')}</ul>
      <div class="watch-pages" role="group" aria-label="Choose a video to bring into view" hidden>
        ${clips.map(([, , ,title],i)=>`<button type="button" aria-label="Show video ${i+1}. ${esc(title)}"></button>`).join('')}
      </div>
    </div>
    <dialog class="watch-dialog" aria-labelledby="watch-now">
      <div class="watch-caption"><h3 id="watch-now"></h3>
        <button type="button" autofocus aria-label="Close video">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M5 19 19 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
      </div>
      <div class="watch-player"></div>
      <a href="https://www.youtube.com/@balla_dk" class="watch-direct" ${external}>${icon('youtube')}Watch on YouTube</a>
    </dialog>
  </section>`;
}
