/* GK Launcher – förhandsvisning av plattan (Tabletmode).
 * Niklas 2026-12-19: när man redigerar en platta ska previewn visa plattans panel, inte telefonen.
 * En förenklad kopia av appens ui/TabletHome.kt: stil (sidomeny/väggpanel), menyrad med musik och klocka,
 * rutnät med mörka kort och glöd, dynamisk bakgrund med sex färger och notifikationsfältet.
 * Korten på varje sida är plattans förval; egna ändringar på plattan sparas bara där och syns inte här.
 * NÄR APPEN ÄNDRAS: uppdatera här och höj ?v= i index.html.
 */
(function () {
'use strict';

const TW = 1280, TH = 800;
const SEKTIONER = [['hem', 'Hem'], ['lampor', 'Lampor'], ['kameror', 'Kameror'], ['el', 'El'], ['sol', 'Sol'], ['musik', 'Musik'], ['bujjo', 'Bujjo'], ['ekonomi', 'Ekonomi'], ['recept', 'Recept']];
// Ekonomi och Recept ligger under Övrigt, längst till höger i plattans meny (Niklas 2026-12-29).
const OVRIGT = ['ekonomi', 'recept'];
const STD_FARGER = ['#1E3A8A', '#0E7C7B', '#5B3FA8', '#9D3C72', '#B7791F', '#2F6B3A'];
const TAL = {
  EL_IDAG: ['Gårdens el idag', '#9D8CFF', '18,4', 'kWh'], ELPRIS_NU: ['Elpris nu', '#3CC8B4', '142', 'öre/kWh'],
  ELKOSTNAD_MANAD: ['Elkostnad i månaden', '#FF9F5A', '1 284', 'kr'], SOL_IDAG: ['Sol idag (Victron)', '#F5B83D', '2,1', 'kWh'],
  SMART_EFFEKT: ['Smarta hem just nu', '#F5B83D', '63', 'W'], BUDGET_KVAR: ['Budget kvar', '#6BD66B', '4 120', 'kr'],
};
const W_NAMN = { styrning: 'Styrning', forbrukning: 'Förbrukning', kamera: 'Kameror', solar: 'Solceller', tibber: 'Elpris', besttime: 'Bästa elstunden',
  forecast: 'Månadsprognos el', budget: 'Budget', day: 'Dagen', energy: 'Månadsanalys', lampor: 'Lampor och uttag', recept: 'Recept' };
const W_GLOD = { styrning: '#3CC8B4', forbrukning: '#3CC8B4', solar: '#F5B83D', tibber: '#3CC8B4', besttime: '#3CC8B4', forecast: '#9D8CFF', energy: '#9D8CFF', budget: '#6BD66B', lampor: '#F5B83D' };
// Plattans förval per sida (defaultTabletCards i TabletHome.kt): [typ, bredd, höjd]
const FORVAL = {
  hem: [['tal:EL_IDAG', 1, 1], ['tal:ELPRIS_NU', 1, 1], ['tal:SOL_IDAG', 1, 1], ['tal:SMART_EFFEKT', 1, 1], ['styrning', 2, 2], ['day', 1, 2], ['budget', 1, 2]],
  lampor: [['lampor', 3, 3], ['tal:SMART_EFFEKT', 1, 1], ['forbrukning', 1, 2]],
  kameror: [['kamera', 4, 3]],
  el: [['tal:ELPRIS_NU', 1, 1], ['tal:EL_IDAG', 1, 1], ['tal:ELKOSTNAD_MANAD', 1, 1], ['tal:SOL_IDAG', 1, 1], ['tibber', 2, 2], ['solar', 1, 2], ['besttime', 1, 2]],
  ekonomi: [['tal:BUDGET_KVAR', 1, 1], ['tal:ELKOSTNAD_MANAD', 1, 1], ['forecast', 2, 1], ['budget', 4, 2]],
  recept: [['recept', 4, 3]],
  sol: [['Solceller nu', 2, 1], ['Sol idag', 2, 1], ['Prognos', 2, 1], ['Sparat', 2, 1], ['Dagar', 2, 1], ['Analys', 1, 1], ['Likström', 1, 1]],
  musik: [['Musik', 4, 3]],
  bujjo: [['Bujjo', 4, 3]],
};
/** Enkla toningar i samma färger som appens målade bakgrunder (ui/MaladeScener.kt). */
const BG_BILD = {
  garden: 'linear-gradient(180deg,#2B6CB0 0%,#C4DFEE 70%,#5C7F3C 72%,#26351A 100%)',
  flode: 'radial-gradient(circle at 35% 52%,rgba(44,110,155,.5),transparent 45%),linear-gradient(180deg,#060A14,#122A40 65%,#0A1420)',
  landskap: 'linear-gradient(180deg,transparent 55%,rgba(0,0,0,.75)),linear-gradient(90deg,#2FC488,#E8B93E 35%,#2FC488 52%,#E5483C 75%,#2FC488)',
};
const STD = { plattStil: 'vaggpanel', plattSidor: '', plattStart: '', plattKol: 0, plattRader: 3, plattMorker: 90, plattRam: true, plattRundning: 18, plattKortGlod: false, plattKnappGlod: true, plattGlodStyrka: 100,
  plattMusik: true, plattKlocka: true, plattDoljStatus: true, plattBakgrund: 'dynamisk', plattBgFart: 3 };

let SEK = null, timer = null, start = Date.now();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rgba = (hex, a) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };

function varden(){
  const t = (window.mobEffective && window.mobEffective()) || {};
  const v = {}; Object.keys(STD).forEach(k => { v[k] = t[k] === undefined || t[k] === null ? STD[k] : t[k]; });
  v.farger = [1, 2, 3, 4, 5, 6].map(n => /^#?[0-9a-fA-F]{6}$/.test(t['plattFarg' + n] || '') ? '#' + String(t['plattFarg' + n]).replace('#', '') : STD_FARGER[n - 1]);
  // Tema (Niklas 2026-12-19): ett valt tema ger sina egna färger
  const TEMAN = { midnatt: STD_FARGER, lila: ['#3B1F6E', '#6D28D9', '#9333EA', '#C026D3', '#4C1D95', '#7E22CE'], jessi: ['#7C3AED', '#A78BFA', '#C561D6', '#E08AC8', '#5B4BD6', '#8E2F9E'], jessi2: ['#7C3AED', '#A78BFA', '#C561D6', '#E08AC8', '#5B4BD6', '#8E2F9E'], grafit: ['#4C4E52', '#141516', '#1C1D1F', '#56585D', '#0C0D0E', '#222326'], skiffer: ['#3A4F64', '#0F161D', '#16202A', '#42596F', '#090E13', '#1B2733'], dyn2: ['#00E5FF', '#2F6BFF', '#9B3DFF', '#FF2E93', '#FF8A1F', '#00E5FF'], glod: ['#7C2D12', '#B45309', '#9F1239', '#C2410C', '#78350F', '#BE123C'] };
  if (t.plattTema && TEMAN[t.plattTema]) v.farger = TEMAN[t.plattTema];
  v.yta = t.plattTema === 'grafit' ? '40,41,43' : t.plattTema === 'skiffer' ? '31,42,53' : '11,14,19'; // kortens grundfärg, som PlattYta i appen
  return v;
}
/** Plattan visas på Betatest när en platta (eller Alla plattor) är vald, i stället för telefonen (Niklas 2026-12-20). */
function plattaVald(){ return typeof VIEW !== 'undefined' && VIEW === 'mobil' && !!(window.mobIsPlatta && window.mobIsPlatta()); }

function packa(kort, cols){
  const upp = []; const ledig = (r, c, w, h) => { for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if ((upp[y] || [])[x]) return false; return true; };
  return kort.map(k => {
    const w = Math.min(k[1], cols);
    for (let r = 0; ; r++) for (let c = 0; c + w <= cols; c++) if (ledig(r, c, w, k[2])) {
      for (let y = r; y < r + k[2]; y++) { upp[y] = upp[y] || []; for (let x = c; x < c + w; x++) upp[y][x] = 1; }
      return { k, c, r, w };
    }
  });
}

function kortHtml(typ, v){
  const tal = typ.startsWith('tal:') && TAL[typ.slice(4)];
  const glodF = v.plattKortGlod ? (tal ? tal[1] : W_GLOD[typ]) : null, s = (v.plattGlodStyrka || 100) / 100;
  const bg = `rgba(${v.yta},${(v.plattMorker ?? 90) / 100})`;
  const ram = `border-radius:${v.plattRundning ?? 18}px;` + (v.plattRam === false && !glodF ? 'border-color:transparent;' : '');
  const glod = glodF ? `background-image:linear-gradient(135deg,${rgba(glodF, Math.min(1, 0.2 * s))},${rgba(glodF, 0.05 * s)} 45%,transparent 75%);border-color:${rgba(glodF, 0.45)};` : '';
  let inner;
  if (tal) inner = `<div class="tp-tl" style="color:${tal[1]}">● <span>${esc(tal[0])}</span></div><div class="tp-tal">${tal[2]}<small> ${tal[3]}</small></div>
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" class="tp-kurva"><path d="M0 24 C15 20 25 26 40 18 S70 8 100 12 L100 30 L0 30Z" fill="${rgba(tal[1], 0.25)}"/><path d="M0 24 C15 20 25 26 40 18 S70 8 100 12" fill="none" stroke="${tal[1]}" stroke-width="1.5"/></svg>`;
  else inner = `<div class="tp-tl">${esc(W_NAMN[typ] || typ)}</div><div class="tp-fyll"></div>`;
  return `<div class="tp-kort" style="background-color:${bg};${ram}${glod}">${inner}</div>`;
}

function rita(){
  const slot = document.querySelector('section[data-view="mobil"] .pv-slot'); if (!slot) return;
  const stage = document.getElementById('pvStage'), wrap = slot.closest('.pv-wrap');
  let box = document.getElementById('pvTablet');
  if (!plattaVald()) { if (box) box.remove(); if (stage) stage.style.display = ''; if (wrap) wrap.classList.remove('platt'); stopp(); return; }
  if (!box) { box = document.createElement('div'); box.id = 'pvTablet'; slot.appendChild(box); }
  if (stage) stage.style.display = 'none';
  if (wrap) wrap.classList.add('platt');
  const v = varden();
  const sidor = SEKTIONER.filter(([id]) => !v.plattSidor || String(v.plattSidor).split(',').includes(id));
  const synliga = sidor.length ? sidor : SEKTIONER;
  if (!SEK || !synliga.some(s => s[0] === SEK)) SEK = (synliga.find(s => s[0] === v.plattStart) || synliga[0])[0];
  if (v.plattStil === 'android') {
    box.innerHTML = `<p class="muted" style="margin:8px 0">Stil Android: plattan visar vanliga hemskärmen med egna widgetar. Hemskärmens, dockans och lådans flikar finns därför med här.</p>`;
    stopp(); return;
  }
  const vagg = v.plattStil === 'vaggpanel';
  const ytaW = vagg ? TW - 24 : TW - 24 - 92 - 12, statusH = v.plattDoljStatus ? 0 : 26;
  const ytaH = TH - 24 - statusH - (vagg ? 56 + 12 : 0);
  const cols = v.plattKol >= 2 ? v.plattKol : (ytaW >= 900 ? 4 : 3), rader = Math.max(2, Math.min(5, v.plattRader || 3)), gap = 12;
  const cw = (ytaW - gap * (cols - 1)) / cols, rh = Math.max(120, (ytaH - gap * (rader - 1)) / rader);
  const kort = packa(FORVAL[SEK] || [], cols).map(p => `<div class="tp-pos" style="left:${p.c * (cw + gap)}px;top:${p.r * (rh + gap)}px;width:${cw * p.w + gap * (p.w - 1)}px;height:${rh * p.k[2] + gap * (p.k[2] - 1)}px">${kortHtml(p.k[0], v)}</div>`).join('');
  const panelBg = `rgba(${v.yta},${Math.max(0.6, (v.plattMorker ?? 90) / 100)})`;
  const klocka = v.plattKlocka ? `<div class="tp-klocka"><b>${new Date().toTimeString().slice(0, 5)}</b><span>${new Date().toLocaleDateString('sv-SE', { weekday: 'short', day: 'numeric', month: 'numeric' })}</span></div>` : '';
  const musik = v.plattMusik ? (vagg ? `<div class="tp-musik"><i></i><div><b>Brothers in Arms</b><span>Dire Straits</span></div><em>⏮</em><em class="p">⏸</em><em>⏭</em></div>` : `<div class="tp-musik k"><i></i><em class="p">⏸</em></div>`) : '';
  // Förhandsvisningen har ingen lista: tryck på Övrigt växlar mellan sidorna under den.
  const ovr = synliga.map(([id]) => id).filter(id => OVRIGT.includes(id));
  const knappar = synliga.filter(([id]) => !ovr.includes(id)).concat(ovr.length ? [[ovr[(ovr.indexOf(SEK) + 1) % ovr.length], 'Övrigt ▾', ovr]] : [])
    .map(([id, n, grupp]) => `<button class="${id === SEK || (grupp && grupp.includes(SEK)) ? 'on' : ''}" onclick="pvTabletSek('${id}')">${n}</button>`).join('');
  const meny = vagg
    ? `<div class="tp-top" style="background:${panelBg}">${knappar}${musik}<span style="flex:1"></span>${klocka}<em>✎</em><em>⋮⋮</em><em>⚙</em></div>`
    : `<div class="tp-rail" style="background:${panelBg}">${klocka}${knappar}<span style="flex:1"></span>${musik}<em>✎</em><em>⋮⋮</em><em>⚙</em></div>`;
  const status = statusH ? `<div class="tp-status"><span>${new Date().toTimeString().slice(0, 5)}</span><span>▾ 48 %</span></div>` : '';
  box.innerHTML = `
    <div class="tp-clip"><div class="tp-skarm" id="tpSkarm">
      <div class="tp-bg" id="tpBg" style="${v.plattBakgrund === 'dynamisk' ? '' : (BG_BILD[v.plattBakgrund] ? 'background:' + BG_BILD[v.plattBakgrund] : v.plattBakgrund === 'grasmark' ? 'background:linear-gradient(180deg,#1E3A5F 0%,#4A7BA8 55%,#3F6B2A 82%,#1F3A14 100%)' : v.plattBakgrund === 'lilagras' ? 'background:linear-gradient(180deg,#1E1040 0%,#6C308E 48%,#DD9ACB 87%,#000 88%)' : 'background:linear-gradient(180deg,#0D4A5A,#020A0E)')}">${v.plattBakgrund === 'dynamisk' ? '<i></i><i></i><i></i><b></b>' : ''}</div>
      ${status}
      <div class="tp-ram ${vagg ? 'vagg' : ''}" style="top:${statusH + 12}px">${meny}<div class="tp-grid" style="height:${ytaH}px">${kort}</div></div>
    </div></div>
    <p class="muted" style="margin:8px 0 0;font-size:12px">Plattans förval för sidan visas. Korten du själv flyttat eller lagt till på plattan sparas bara där.</p>`;
  skala();
  if (v.plattBakgrund === 'dynamisk') kor(v); else stopp();
}
function skala(){
  const clip = document.querySelector('#pvTablet .tp-clip'), sk = document.getElementById('tpSkarm'); if (!clip || !sk) return;
  // Lagom stor: får plats i bredd och tar högst knappt halva fönstrets höjd, så att inställningarna syns under.
  const k = Math.min(1, ((clip.parentElement.clientWidth || 800) - 12) / TW, Math.max(260, window.innerHeight * 0.48) / TH);
  sk.style.transform = `scale(${k})`; clip.style.height = TH * k + 'px'; clip.style.width = TW * k + 'px';
}
// Bakgrunden: tre mjuka färgfält som pendlar mellan de sex färgerna (samma som PlattBakgrund i appen).
function kor(v){
  stopp();
  const steg = 60000 / Math.max(1, Math.min(10, v.plattBgFart || 3)), f = v.farger.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  const farg = x => { const n = f.length, y = ((x % n) + n) % n, i = Math.floor(y), r = y - i, e = r * r * (3 - 2 * r), a = f[i], b = f[(i + 1) % n]; return a.map((c, j) => Math.round(c + (b[j] - c) * e)); };
  const pos = [[22, 25, 85], [80, 30, 75], [55, 85, 90]], off = [0, 2, 4];
  const tick = () => {
    const bg = document.getElementById('tpBg'); if (!bg) return stopp();
    if (document.hidden || !bg.getClientRects().length) return; // syns inte: räkna inte
    const t = Date.now() - start, p = t / steg;
    bg.querySelectorAll('i').forEach((el, n) => {
      const a = t / (steg * 3.1) + n * 2.1, c = farg(p + off[n]).join(',');
      el.style.left = (pos[n][0] + 8 * Math.sin(a)) + '%'; el.style.top = (pos[n][1] + 8 * Math.cos(a * 0.8)) + '%';
      el.style.width = el.style.height = pos[n][2] * 2 * TW / 100 + 'px';
      el.style.background = `radial-gradient(circle, rgba(${c},.55), rgba(${c},.18) 45%, transparent 70%)`;
    });
  };
  tick(); timer = setInterval(tick, 80);
}
function stopp(){ if (timer) clearInterval(timer); timer = null; }

window.pvTabletSek = id => { SEK = id; rita(); };
window.pvTabletRefresh = rita;
window.addEventListener('resize', skala);
})();
