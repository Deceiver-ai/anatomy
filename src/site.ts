// All dimensions in the skyline use the same 400 × 460 elevation as the crane.
function skyline() {
  let city = '';
  for (let i = 0; i < 18; i++) {
    const x = i * 25 - 20;
    const y = 282 + (i * 43) % 106;
    city += `<path fill="#464f89" d="M${x} 426V${y}h9v-9h13v9h8V426Z"/>`;
  }
  for (let i = 0; i < 11; i++) {
    const x = i * 41 - 20;
    const y = 325 + (i * 37 + 8) % 66;
    city += `<rect x="${x}" y="${y}" width="39" height="115" fill="#222f5d"/>`;
    for (let j = 0; j < 20; j++) {
      if ((j * 17 + i * 3) % 7 < 3) continue;
      city += `<rect x="${x + 5 + j % 4 * 8}" y="${y + 6 + Math.floor(j/4) * 13}" width="4" height="7" fill="${j % 3 ? '#607fb0' : '#ffc386'}"/>`;
    }
  }
  return city;
}

const backdrop = `<svg class="bt-sky" viewBox="0 0 400 460" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="bt-night" x2="0" y2="1">
      <stop stop-color="#121e46"/><stop offset=".52" stop-color="#37589b"/><stop offset=".84" stop-color="#ed977d"/>
    </linearGradient>
    <pattern id="bt-truss" width="22" height="28" patternUnits="userSpaceOnUse" x="347">
      <path d="M0 0L22 28M0 28L22 0M0 0H22" stroke="#d78237" stroke-width="2.8"/>
    </pattern>
    <pattern id="bt-boom" width="32" height="14" patternUnits="userSpaceOnUse" y="58">
      <path d="M0 14L16 0L32 14" stroke="#ffb945" stroke-width="3" fill="none"/>
    </pattern>
    <pattern id="bt-stripe" width="20" height="18" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)">
      <rect width="10" height="18" fill="#ffb840"/>
    </pattern>
  </defs>
  <rect width="400" height="460" fill="url(#bt-night)"/>
  ${Array.from({ length: 42 }, (_, i) => `<circle cx="${(17+i*103)%400}" cy="${(25+i*i*41)%252}" r="${i%5 ? 1 : 1.8}" fill="#bce9ff" opacity=".8"/>`).join('')}
  <path d="M53 28A22 22 0 1 0 75 54A24 24 0 0 1 53 28" fill="#fff2c7"/>
  <path fill="#b2cbff" opacity=".16" d="M-20 177q20 -30 39 -14q24 -42 50 0q28 -8 42 14ZM234 223q5 -17 26 -18q30 -43 64 -4q24 -24 42 4q32 -24 57 18Z"/>
  ${skyline()}
  <g class="bt-crane" stroke-linejoin="round">
    <path d="M122 59L357 14L390 58M265 58L357 14L373 59" stroke="#f3bf72" stroke-width="1.7" fill="none"/>
    <path d="M347 424V56L357 14L369 56V424Z" fill="url(#bt-truss)" stroke="#ffb33f" stroke-width="4"/>
    <rect x="113" y="58" width="280" height="14" fill="url(#bt-boom)" stroke="#ffca54" stroke-width="3.5"/>
    <path fill="#ffb33f" d="M315 73h56v29h-58Z"/><path fill="#1c355a" d="M319 77h14v16h-15ZM337 77h8v16h-8Z"/>
    <path fill="#516180" stroke="#9ba0b0" stroke-width="2" d="M375 73h20v34h-20Z"/>
    <rect x="169" y="71" width="32" height="10" rx="3" fill="#ffb231"/>
    <circle cx="357" cy="12" r="5" fill="#ff6c70"/><circle cx="357" cy="12" r="2" fill="#fff7c0"/>
  </g>
  <path fill="#0c152f" d="M0 423h400v38H0Z"/><path stroke="#8194b4" stroke-width="3" d="M0 423H400"/>
  <path fill="#435574" d="M20 418l12 -8h299l12 8v14H20Z"/>
  <path fill="url(#bt-stripe)" d="M20 420H343V428H20Z"/>
  <path stroke="#d1dcff" opacity=".45" stroke-width="3" stroke-dasharray="27 23" d="M0 449H400"/>
</svg>`;

const roof = `<svg class="bt-roof" viewBox="0 0 280 72" preserveAspectRatio="none" aria-hidden="true">
  <path fill="#ffe59a" d="M66 14l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM97 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM230 17l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>
  <path d="M140 5V48" stroke="#fff9cd" stroke-width="3"/>
  <path d="M142 6Q155 -1 172 6T203 6L195 15L203 25Q189 31 171 25T142 25Z" fill="#ff6866"/>
  <path d="M0 72V63H16L140 30L264 63H280V72Z" fill="#f3a342" stroke="#ffdc7f" stroke-width="3"/>
  <path d="M77 62L140 43L203 62Z" fill="#734550"/>
</svg>`;

interface Floor { name: string; parent: number | null }

export function siteHtml(steps: Floor[], built: number, focus: number, placed: boolean, index: number) {
  const parent = steps[focus].parent;
  const complete = built === steps.length;
  const floors = steps.map(({ name }, i) => {
    const classes = ['bt-floor', i ? '' : 'bt-base', i === parent ? 'bt-origin' : '',
      placed && i === built - 1 ? 'bt-drop' : '', i === focus ? 'bt-focus' : ''].join(' ');
    if (i < built) return `<button class="${classes}" data-act="floor" data-index="${i}" title="Повторить пояснение">
      <b>${i || '◆'}</b><span class="${name.length > 35 ? 'bt-long' : ''}">${name}</span></button>`;
    if (i > built) return '';
    return `<div class="bt-slab"><div class="bt-rope"></div>
      <svg viewBox="0 0 240 31" preserveAspectRatio="none" aria-hidden="true">
        <path d="M26 31L120 10L214 31" stroke="#fce4b5" stroke-width="2" fill="none"/>
        <path d="M112 1H128V9L120 16L112 9Z" fill="#ffbd41" stroke="#29314a" stroke-width="2"/>
      </svg>${i ? 'Этаж ' + i : 'Фундамент'}</div>`;
  }).reverse().join('');
  return `<div class="bt-site" style="--units:${steps.length};--built:${built};--tint:${[200, 245, 169, 214, 265][index % 5]}">
    ${backdrop}
    <div class="bt-elevation"><div class="bt-tower" aria-label="Здание" role="group">
      ${complete ? roof : ''}${floors}
      ${parent === null ? '' : `<i class="bt-link" style="bottom:calc((${parent} + .5)*var(--floor));height:calc(${focus - parent}*var(--floor))"></i>`}
    </div></div>
  </div>`;
}
