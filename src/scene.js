/* ---------- The valley: one drawing whose colours run from blue hour to sunrise as the foundations fill ---------- */
const TINTS = {   // [night, first light, daybreak, sunrise]
  a: ['#0a2c43', '#17335c', '#1f4877', '#24567f'], b: ['#125269', '#454f84', '#82678f', '#b9738c'], c: ['#2f8193', '#94719b', '#dc8a8e', '#f29a86'], d: ['#7cc0bd', '#e3a29c', '#fbc494', '#ffd79b'],
  far: ['#3f8698', '#7a779f', '#b98598', '#cf8e98'], far2: ['#327589', '#686a96', '#a47392', '#bb7a90'], lit: ['#e3f4f3', '#ece2ec', '#fdebe0', '#fff4e6'], shade: ['#6aa9b9', '#8f93b8', '#af8aaa', '#c08ba3'],
  rock: ['#3f7f94', '#63709b', '#836793', '#94678c'], snow: ['#9ccbd2', '#c3bfd6', '#f2d4cd', '#ffe3cf'], snow2: ['#6fa9b7', '#9a9bbf', '#d3a8b0', '#eab6ab'], river: ['#2c7389', '#7374a3', '#cf8f97', '#ee9f8c'], river2: ['#8fd0cf', '#e6b3b4', '#fdd3ab', '#ffe6b4'],
  wood: ['#1d566b', '#414f7c', '#6f5479', '#8a5c78'], wood2: ['#174a5e', '#38456f', '#5e496d', '#764c6b'], tent: ['#ffd98c', '#ffe0a3', '#ffeccf', '#fff6ea'], tent2: ['#e39a4b', '#dc9d6c', '#dcaf96', '#dcb9ab'], door: ['#fff3c9', '#ffeec4', '#d9a59a', '#a8707a'],
  smoke: ['#cfe8ea', '#dcd8ea', '#f5e3e2', '#fff0e4'], fore: ['#0c3040', '#1d2b4c', '#332a4c', '#40294a'], fore2: ['#0a2836', '#172341', '#2a2141', '#351f3f'], cap: ['#2c6377', '#46517e', '#66507a', '#7b5273'], plate: ['#1b4356', '#33406a', '#4b3e66', '#5b3f63']
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function tint(p) {                                               // p: 0 (no cards up) to 1 (won)
  const x = p * 3, i = Math.min(2, x | 0), f = x - i, st = $('scene').style;
  for (const k in TINTS) { const u = rgb(TINTS[k][i]), v = rgb(TINTS[k][i + 1]); st.setProperty('--' + k, `rgb(${u.map((c, j) => Math.round(c + (v[j] - c) * f))})`); }
  document.querySelector('meta[name=theme-color]').content = st.getPropertyValue('--a');       // a phone's own bar takes the color of the sky
  for (const id of ['hud', 'tools']) $(id).style.setProperty('--plate', st.getPropertyValue('--plate')); st.setProperty('--n', Math.max(0, 1 - p * 1.9).toFixed(3)); st.setProperty('--g', Math.min(1, Math.max(0, p * 1.6 - .25)).toFixed(3)); st.setProperty('--y', Math.round((1 - p) * 230) + 'px');
}
function valley() {
  const pine = (x, y, s, f, cap) => `<g transform="translate(${x} ${y}) scale(${s})"><path fill="var(--${f})" d="M0-120L15-88L8-90L24-58L13-61L33-24L5-29V0H-5V-29L-33-24L-13-61L-24-58L-8-90L-15-88Z"/>${cap ? '<path fill="var(--cap)" d="M0-120L15-88L8-90L4-98L0-92L-3-99L-8-90L-15-88ZM8-90L24-58L13-61L9-70L4-64Z"/>' : ''}</g>`;
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  const row = (y, f, n, s0, s1) => Array.from({ length: n }, (_, i) => { const t = rnd(); return pine((i + .5 + (t - .5) * .7) * 1200 / n | 0, y + (t * 14 | 0), +(s0 + (s1 - s0) * rnd()).toFixed(2), f); }).join('');
  const stars = Array.from({ length: 90 }, () => { const y = rnd() * 430; return `<circle cx="${rnd() * 1200 | 0}" cy="${y | 0}" r="${(.8 + rnd()).toFixed(1)}" opacity="${(.9 - y / 620).toFixed(2)}"/>`; }).join('');
  const firs = [[312, 800, 1.5], [250, 806, 1.15], [404, 812, 1.22], [806, 806, 1.42], [912, 806, 1.6], [1010, 804, 1.2], [1110, 806, 1.7], [150, 804, 1.7], [60, 806, 1.3]].map(a => pine(...a, 'fore', 1)).join('') + [[362, 816, .86], [846, 816, 1.06], [768, 812, .7]].map(a => pine(...a, 'fore2', 1)).join('');
  const stop = (o, c, a) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`;
  return `<svg viewBox="0 0 1200 900" preserveAspectRatio="xMidYMax slice" focusable="false">
<defs><linearGradient id="sk" x2="0" y2="1">${stop(0, 'var(--a)') + stop(.34, 'var(--b)') + stop(.58, 'var(--c)') + stop(.78, 'var(--d)')}</linearGradient>
<linearGradient id="rv" x2="0" y2="1">${stop(0, 'var(--river2)') + stop(1, 'var(--river)')}</linearGradient><linearGradient id="gr" x2="0" y2="1">${stop(0, 'var(--snow)') + stop(1, 'var(--snow2)')}</linearGradient>
<linearGradient id="au" x2="0" y2="1">${stop(0, '#7df5c6', 0) + stop(.62, '#7df5c6', .3) + stop(1, '#a8ffe0', 0)}</linearGradient><radialGradient id="gl">${stop(0, '#fff6d8') + stop(.3, '#ffe9ae', .75) + stop(1, '#ffd48a', 0)}</radialGradient></defs>
<path fill="url(#sk)" d="M0 0H1200V900H0Z"/>
<g style="opacity:var(--n)"><g fill="#eafcff">${stars}</g><path fill="url(#au)" d="M-20 60C220 150 330 30 520 120S820 190 960 60S1140 20 1220 60V330C1120 270 1060 300 960 350S700 430 520 350S240 330-20 390Z"/><path fill="url(#au)" opacity=".8" d="M-20 10C300 90 470 60 620 70S900 60 1220 0V230C1000 270 860 240 700 290S320 260-20 310Z"/></g>
<g style="opacity:var(--g);transform:translateY(var(--y))"><circle cx="694" cy="430" r="230" fill="url(#gl)"/><circle cx="694" cy="430" r="46" fill="#fffbe9"/></g>
<path fill="var(--far)" d="M0 560L70 500L120 540L190 480L262 560L330 470L372 512L402 494L520 640L640 600L742 500L776 528L812 462L880 540L930 510L1000 566L1072 486L1130 548L1200 500V760H0Z"/>
<path fill="var(--far2)" opacity=".75" d="M330 470L372 512L352 540L366 580L330 640L460 700H200L300 560ZM812 462L880 540L930 620L1010 700H740L836 590L806 530ZM1072 486L1130 548L1200 640V700H1010L1080 580ZM190 480L262 560L300 700H80L196 560Z"/>
<path fill="var(--lit)" d="M556 388L590 432L616 444L664 512L698 526L764 600L880 716H232L352 608L420 536L450 520L498 452L520 440Z"/>
<path fill="var(--shade)" d="M556 388L566 440L544 486L580 548L556 604L604 660L590 716H232L352 608L420 536L450 520L498 452L520 440Z"/>
<path fill="var(--shade)" opacity=".55" d="M664 512L650 556L676 600L664 640L716 716H640L622 640L640 596L616 552L630 508L616 444ZM764 600L752 650L800 716H752L730 660Z"/>
<path fill="var(--rock)" opacity=".55" d="M232 716L352 608L380 640L420 604L452 660L500 628L540 690L600 650L640 700L700 652L744 690L786 622L880 716Z"/>
<path fill="var(--wood2)" d="M0 690C120 664 240 676 360 690S560 712 640 704S860 676 960 684S1120 690 1200 676V760H0Z"/>${row(706, 'wood2', 46, .34, .52)}${row(716, 'wood', 38, .4, .62)}
<path fill="url(#gr)" d="M0 722C160 700 330 716 480 712S820 700 960 712S1120 716 1200 706V900H0Z"/>
<path fill="url(#rv)" d="M596 712C704 716 726 728 642 742C548 758 452 768 372 822H748C722 790 752 768 800 752C858 732 796 714 700 709Z"/>
<path fill="var(--smoke)" opacity=".42" d="M529 690C516 676 540 664 528 646C518 630 540 618 534 598C552 618 536 632 545 648C556 666 536 676 537 690Z"/><path fill="var(--wood)" d="M530 688H536V716H530Z"/>
<path fill="var(--tent2)" d="M498 704L548 700L572 750H520Z"/><path fill="var(--tent)" d="M498 702L526 752H466Z"/><path fill="var(--door)" d="M497 716L508 752H486Z"/><path fill="var(--tent2)" d="M498 700L500 702L470 752H464Z"/><ellipse cx="497" cy="756" rx="52" ry="7" fill="#ffe3a0" style="opacity:calc(var(--n)*.55)"/>
${firs}<path fill="var(--fore)" d="M0 796C150 778 300 794 420 800S680 792 820 788S1080 776 1200 794V900H0Z"/></svg>`;
}
