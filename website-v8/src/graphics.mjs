const glyphs={
  award:'<circle cx="12" cy="8.5" r="6.5"/><path d="M8 14 5.5 22l6.5-3 6.5 3-2.5-8M9.3 8.6l1.8 1.8 3.6-3.8"/>',
  menu:'<path d="M3 7h18M3 16h18"/>',
  shield:'<path d="M12 2 3 5v6q0 7 9 11 9-4 9-11V5Z"/><path d="m8 12 3 3 5-6"/>',
  case:'<rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V5q0-2 2-2h4q2 0 2 2v2M2 12q10 4 20 0M12 13v3"/>',
  chart:'<path d="M4 20V13h3v7zM11 20V9h3v11zM18 20V4h3v16z"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  facebook:'<path stroke="none" fill="currentColor" d="M14 22v-9h3l.5-3.5H14V7c0-1.4.55-2 2-2h2V2.2A24 24 0 0 0 15 2c-3 0-5 1.8-5 5v2.5H7V13h3v9Z"/>',
  instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.3" cy="6.8" r="1" stroke="none" fill="currentColor"/>',
  tiktok:'<path stroke="none" fill="currentColor" d="M13 2h3.4a5.7 5.7 0 0 0 5.3 5.2v3.5a9 9 0 0 1-5.4-1.8v6.7A6.5 6.5 0 1 1 10.7 9v3.6a3 3 0 1 0 2.3 3Z"/>',
  youtube:'<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M2 6Q3 4.5 12 4.5T22 6q1 1 1 6t-1 6q-1 1.5-10 1.5T2 18q-1-1-1-6t1-6M10 8.7V15.3L16 12Z"/>',
  linkedin:'<rect x="2" y="2" rx="3" width="20" height="20"/><path d="M7 10v7m4-7v7m0-4a3 3 0 0 1 6 0v4M7 7h.1" stroke-width="2.2"/>',
  whatsapp:'<path d="M3 21l1.4-5A9.3 9.3 0 1 1 8 19.6Z"/><path d="M8.3 7.5c-1.4 1.5.1 4.2 2.1 6.2s4.9 3.2 6.1 1.7l.5-1.5-3-1.4-1 1c-1.2-.5-2.2-1.6-2.8-2.8l.9-1.1-1.3-2.8Z" stroke-width="1.2" fill="currentColor"/>',
  checklist:'<path d="M8 5H5a1 1 0 0 0-1 1v14q0 1 1 1h14q1 0 1-1V6q0-1-1-1h-3"/><rect x="8" y="2" width="8" height="5" rx="1.5"/><path d="m8.5 13.5 2.4 2.4 4.9-5.2"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  link:'<path d="m10 14 4-4m-7.8 1L4 13.2A4.8 4.8 0 1 0 10.8 20l2.5-2.5m4.5-4.5 2.3-2.3A4.8 4.8 0 1 0 13.3 4l-2.5 2.5"/>',
  down:'<path d="m5 9 7 7 7-7"/>',
  plus:'<path d="M4 12h16m-8-8v16"/>'
};
export const icon = name => `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;

// Slanted, open-counter B and K share the upright of the D.
export const monogram = `<svg viewBox="0 0 90 56" fill="currentColor" aria-hidden="true" class="monogram">
<g transform="translate(10 3) skewX(-10)">
<path fill-rule="evenodd" d="M0 0H20C35 0 41 14 31 23C44 31 36 50 21 50H0V28L10 20V40H20C28 40 28 29 20 29H12V19H20C27 19 27 10 20 10H0Z"/>
<path d="M35 0H41A25 25 0 0 1 41 50H35Q40 45 40 40A15 15 0 0 0 40 10Q40 5 35 0Z"/>
<path fill="#b78742" d="M61 5 66 0H80L67 17Q65 10 61 5ZM67 33 80 50H66L61 45Q65 40 67 33Z"/>
</g></svg>`;
export const dial=`<svg aria-hidden="true" viewBox="0 0 148 108" class="dial">
<defs><linearGradient id="dialblue" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#bf8c40"/><stop offset="1" stop-color="#f6dda4"/></linearGradient></defs>
<path d="M12 80a62 62 0 0 1 124 0" fill="none" stroke="#ffffff30" stroke-width="12"/>
<path d="M12 80a62 62 0 0 1 124 0" pathLength="100" stroke-dasharray="77 100" fill="none" stroke="url(#dialblue)" stroke-width="12"/>
${Array.from({length:26},(_,n)=>`<path d="M74 31v${n%5?5:10}" transform="rotate(${n*7.2-90} 74 80)" stroke="#fff" opacity=".65" stroke-width="1.5"/>`).join('')}
<path fill="#fff" d="M69 75 109 47 79 85Z"/><circle cx="74" cy="80" r="8" fill="#fff"/><circle cx="74" cy="80" r="3.5" fill="#3152ed"/>
</svg>`;

// A shared set of etched financial symbols for the shortcuts, directory and home page.
const subjects={
 'cash-flow':'<path d="M39 18V12H10a5 5 0 0 0-5 5v19a5 5 0 0 0 5 5h29V32M5 17a5 5 0 0 1 4-5L31 5l2 7"/><path class="accent" d="M44 21H31a5 5 0 0 0 0 10h13Z"/><circle cx="32" cy="26" r="1"/>',
 'income-growth':'<path d="M6 30h14a5 5 0 0 1 5 5H14m11 0 12-7c5-3 8 2 5 5l-15 10H18L6 39Z"/><circle cx="24" cy="15" r="10"/><path class="accent" d="M19 15h10M24 10v10"/>',
 'insurance-gap':'<path d="M24 4 41 11V21C41 31 35 38 24 44 13 38 7 31 7 21V11Z"/><path class="accent" d="M24 32 15.7 23.8A5.8 5.8 0 0 1 24 15.7a5.8 5.8 0 0 1 8.3 8.1Z"/>',
 investment:'<path d="M8 37V25h7v12m5 0V17h7v20m5 0V9h7v28M4 42h39"/><path class="accent" d="M8 18C17 17 23 11 26 5"/>',
 education:'<path d="M3 17 24 7 45 17 24 27ZM11 22V33Q24 44 37 33V22"/><path class="accent" d="M24 17 43 23V33M41 37l2-4 2 4"/>',
 retirement:'<path d="M3 29H45M8 35H40M15 41H33M12 29a12 12 0 0 1 24 0"/><path class="accent" d="M24 5V11M11.5 9l3.2 5.2M36.5 9l-3.2 5.2M4 19l4.5 2.6M44 19l-4.5 2.6"/>',
 estate:'<path d="M31 41H8V5H30L39 14V27M29 5V15H39M15 15h7M15 22h16M15 29h8"/><circle cx="36" cy="33" r="6.5" class="accent"/><path class="accent" d="M32 38l-1 7 5-3 5 3-1-7"/>',
 calculator:'<rect x="9" y="4" width="30" height="40" rx="5"/><path d="M15 11h18v7H15ZM16 25h1m6 0h1m7 0h1m-16 6h1m6 0h1m7 0h1m-16 6h1m6 0h1m7 0h1"/>'
};
export function financialIcon(key) {
 if(!Object.hasOwn(subjects,key))throw new Error('Unknown financial tool '+key);
 return `<svg class="fin-icon" aria-hidden="true" viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">${subjects[key]}</svg>`;
}
export const signature='<img class="autograph" aria-hidden="true" alt="" src="/assets/balla-dk-signature.svg" width="366" height="120">';
export const aureole=`<svg class="gold-arc" viewBox="0 0 480 600" aria-hidden="true" fill="none">
<defs>
 <linearGradient id="brushed" gradientUnits="userSpaceOnUse" x1="310" y1="42" x2="425" y2="460">
  <stop stop-color="#b98436" stop-opacity="0"/><stop offset=".25" stop-color="#f3ca86"/><stop offset=".42" stop-color="#fff2c4"/><stop offset=".65" stop-color="#c79148"/><stop offset="1" stop-color="#9d6729" stop-opacity="0"/>
 </linearGradient>
 <path id="arcLine" pathLength="100" d="M171 33A267 267 0 0 1 171 567"/>
</defs>
<g stroke="url(#brushed)"><use href="#arcLine" stroke-width="1.4"/><path d="M171 22A278 278 0 0 1 171 578" opacity=".55" stroke-width=".8"/>
<path d="M171 12A288 288 0 0 1 171 588" opacity=".65" stroke-dasharray=".8 8" stroke-width="3"/></g>
<use class="arc-spark" href="#arcLine" stroke="#fff2c0" stroke-dasharray="5 95" stroke-linecap="round" stroke-width="2.7"/>
</svg>`;
