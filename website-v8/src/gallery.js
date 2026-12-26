(() => {
  'use strict';
  const section = document.getElementById('watch');
  if (!section) return;
  const strip = section.querySelector('.watch-clips');
  if (!strip) return;
  const clips = [...strip.querySelectorAll('[data-short]')];
  const pager = section.querySelector('.watch-pages');
  const buttons = [...pager.querySelectorAll('button')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const offsets = [];
  let frame;
  function markPosition() {
    frame = 0;
    const nearest = offsets.reduce((best, pos, n) =>
      Math.abs(pos - strip.scrollLeft) < Math.abs(offsets[best] - strip.scrollLeft) ? n : best, 0);
    buttons.forEach((b, i) => {
      if (i === nearest) b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    });
  }
  function measure() {
    const end = strip.scrollWidth - strip.clientWidth;
    pager.hidden = end < 2;
    const start = clips[0].getBoundingClientRect().left;
    clips.forEach((clip, i) => {
      offsets[i] = Math.min(end, clip.getBoundingClientRect().left - start);
      buttons[i].hidden = i > 0 && offsets[i] - offsets[i-1] < 2;
    });
    markPosition();
  }
  function show(i, animate) {
    strip.scrollTo({left:offsets[i], behavior:animate && !reduced.matches ? 'smooth' : 'instant'});
  }
  buttons.forEach((button,i) => button.addEventListener('click', () => show(i,true)));
  strip.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(markPosition);
  },{passive:true});
  strip.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const i = clips.indexOf(event.target);
    if (i < 0) return;
    const next = {ArrowRight:i+1, ArrowLeft:i-1, Home:0, End:clips.length-1}[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    const index = Math.max(0,Math.min(clips.length-1,next));
    clips[index].focus({preventScroll:true});
    if (!pager.hidden) show(index,false);
  });
  window.addEventListener('resize',measure);
  measure();

  // Without an HTTP origin or native modal support, each card remains a direct Shorts link.
  const dialog = section.querySelector('dialog');
  if (!/^https?:$/.test(location.protocol) || !dialog?.showModal) return;
  const viewport = dialog.querySelector('.watch-player');
  const direct = dialog.querySelector('.watch-direct');
  const heading = dialog.querySelector('h3');
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => viewport.replaceChildren());
  window.addEventListener('pagehide', () => {
    if (dialog.open) dialog.close();
    viewport.replaceChildren();
  });
  for (const link of clips) {
    if (!link.dataset.short) continue;
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const id = link.dataset.short;
      if (!/^[\w-]{11}$/.test(id)) return;
      heading.textContent = link.querySelector('.watch-title').textContent;
      direct.href = link.href;
      const player = document.createElement('iframe');
      player.title = heading.textContent + ' | Balla DK on YouTube';
      player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';
      dialog.showModal();
      event.preventDefault();
      viewport.replaceChildren(player);
    });
  }
})();
