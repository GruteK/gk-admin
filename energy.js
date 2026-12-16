// Energi: flikarna Solceller (Victron VRM) och Elpris (Tibber).
// Backend (Apps Script, adminOp 'energy' / 'setEnergy') hämtar datan med nycklar som bara finns i
// skriptets egenskaper. Nycklarna skrivs in här men skickas aldrig tillbaka till sidan.
(function(){
  let EN = null, EN_BUSY = false, EN_TIMER = null;
  const sv = (x, d) => x == null || isNaN(x) ? '–' : Number(x).toLocaleString('sv-SE', { maximumFractionDigits: d == null ? 1 : d, minimumFractionDigits: d == null ? 0 : d });
  const W = x => x == null ? '–' : Math.abs(x) >= 1000 ? sv(x / 1000, 1) + ' kW' : Math.round(x) + ' W';
  const kwh = (x, d) => x == null ? '–' : sv(x, d == null ? 1 : d) + ' kWh';
  const ore = x => x == null ? '–' : Math.round(x * 100) + ' öre';
  const hm = t => new Date(t).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
  const LEVEL = { VERY_CHEAP: 'Mycket billigt', CHEAP: 'Billigt', NORMAL: 'Normalt', EXPENSIVE: 'Dyrt', VERY_EXPENSIVE: 'Mycket dyrt' };
  const STATE = { Off: 'av', Bulk: 'bulk', Absorption: 'absorption', Float: 'underhåll', Storage: 'lagring', Equalize: 'utjämning' };

  function tile(ic, n, l, s){ return `<div class="kpi"><span class="ic">${window.ICON ? ICON(ic) : ic}</span><div><div class="n">${n}</div><div class="l">${esc(l)}</div>${s ? `<div class="s">${esc(s)}</div>` : ''}</div></div>`; }

  // Stapeldiagram: en serie, en färg. Markerad stapel (nu) i full accent, passerade dämpade.
  // Hover visar värdet i raden ovanför. Tabellvy under "Visa som tabell".
  function chart(id, title, rows, fmt, unitLabel, opts){
    opts = opts || {};
    if (!rows.length) return `<div class="card"><h2>${esc(title)}</h2><div class="empty">Ingen data än</div></div>`;
    const max = Math.max(...rows.map(r => Math.abs(r.v || 0)), 1e-9);
    const step = Math.max(1, Math.ceil(rows.length / 8));
    const bars = rows.map((r, i) => {
      const h = Math.max(2, Math.round(Math.abs(r.v || 0) / max * 100));
      const cls = r.cur ? 'cur' : r.past ? 'past' : '';
      return `<div class="enb ${cls}" data-i="${i}"><i style="height:${h}%"></i>${i % step === 0 ? `<span>${esc(r.l)}</span>` : ''}</div>`;
    }).join('');
    const table = '<table class="entable"><tr><th>Tid</th><th>' + esc(unitLabel) + '</th></tr>' + rows.map(r => `<tr><td>${esc(r.full || r.l)}</td><td>${fmt(r.v)}</td></tr>`).join('') + '</table>';
    return `<div class="card"><div class="enhead"><h2>${esc(title)}</h2><span class="muted enread" id="${id}Read">${opts.hint ? esc(opts.hint) : 'Peka på en stapel'}</span></div>
      <div class="enchart" id="${id}" data-rows='${esc(JSON.stringify(rows.map(r => [r.full || r.l, fmt(r.v)])))}'>${bars}</div>
      <details class="entbl"><summary class="muted">Visa som tabell</summary>${table}</details></div>`;
  }
  function wireCharts(root){
    root.querySelectorAll('.enchart').forEach(c => {
      const rows = JSON.parse(c.dataset.rows), out = $(c.id + 'Read');
      const show = e => { const b = e.target.closest('.enb'); if (!b) return; c.querySelectorAll('.enb.hov').forEach(x => x.classList.remove('hov')); b.classList.add('hov'); const r = rows[b.dataset.i]; out.textContent = r[0] + ' · ' + r[1]; };
      c.addEventListener('mouseover', show); c.addEventListener('click', show);
    });
  }

  function keyCard(kind){
    const vrm = kind === 'vrm', has = EN && EN.keys && EN.keys[kind];
    const help = vrm
      ? 'Skapa en åtkomsttoken i VRM: din profil → Preferences → Integrations → Access tokens.'
      : 'Hämta din token på <a href="https://developer.tibber.com/settings/access-token" target="_blank" rel="noopener" style="color:var(--acc)">developer.tibber.com</a>.';
    return `<div class="card"><h2><span class="ic">${window.ICON ? ICON('key') : ''}</span>${vrm ? 'VRM-nyckel' : 'Tibber-nyckel'}</h2>
      <p class="muted" style="margin-top:-8px">${has && EN.keys[kind + 'Phone'] ? 'Använder nyckeln från telefonens inställningar. Klistra in en här om webben ska ha en egen.' : has ? 'Nyckeln är sparad i backend och visas aldrig här. Klistra in en ny för att byta, eller ta bort den.' : help + ' Nyckeln sparas bara i backend (skriptets egenskaper) och skickas aldrig tillbaka hit.'}</p>
      <div class="row"><input id="${kind}Key" type="password" autocomplete="off" placeholder="${has ? 'Ny nyckel…' : 'Klistra in nyckeln'}" style="flex:1;min-width:220px">
        <button class="accent pill" onclick="enSaveKey('${kind}')">Spara</button>
        ${has && !EN.keys[kind + 'Phone'] ? `<button class="pill" onclick="if(confirm('Ta bort nyckeln?'))enSaveKey('${kind}','')">Ta bort</button>` : ''}</div></div>`;
  }

  function stamp(part){ return part && part.fetched ? 'Hämtat ' + ago(part.fetched) : ''; }
  function topRow(part, extra){
    return `<div class="row" style="justify-content:flex-end;margin:-6px 0 14px;gap:10px"><span class="muted">${esc(stamp(part))}</span>${extra || ''}
      <button class="pill" onclick="enRefresh(true)" ${EN_BUSY ? 'disabled' : ''}>${EN_BUSY ? 'Hämtar…' : 'Uppdatera'}</button></div>`;
  }

  function renderSolar(){
    const el = $('solarBody'); if (!el) return;
    if (!EN) { el.innerHTML = '<div class="card"><div class="empty">Hämtar…</div></div>'; return; }
    if (EN.unsupported) { el.innerHTML = '<div class="card"><p class="muted" style="margin:0">Backend behöver publiceras först: Inställningar → Versioner → Publicera till live.</p></div>'; return; }
    const d = EN.vrm;
    if (!EN.keys.vrm) { el.innerHTML = keyCard('vrm'); return; }
    if (!d || d.error) { el.innerHTML = `<div class="card"><p class="muted" style="margin:0">Kunde inte hämta från VRM: ${esc(d && d.error || 'okänt fel')}</p></div>` + keyCard('vrm'); return; }
    const n = d.now, t = d.today, bp = n.batteryW;
    const batt = bp == null ? '' : bp > 5 ? 'laddas ' + W(bp) : bp < -5 ? 'urladdas ' + W(-bp) + (n.batteryHours > 0 ? ' · räcker ' + Math.round(n.batteryHours) + ' h' : '') : 'vilar';
    const grid = n.gridW == null ? '' : n.gridW < -5 ? 'säljer till nätet' : n.gridW > 5 ? 'köper från nätet' : 'ingen ström från nätet';
    const nowH = new Date(); nowH.setMinutes(0, 0, 0);
    const hrs = (d.hours || []).map(h => ({ l: hm(h.t).slice(0, 2), full: hm(h.t), t: h.t, solar: h.solar, used: h.used, cur: h.t === nowH.getTime() }));
    const siteSel = (d.sites || []).length > 1 ? `<select onchange="enSaveSite(this.value)">${d.sites.map(s => `<option value="${s.id}" ${s.id === d.site.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : `<span class="muted">${esc(d.site.name || '')}</span>`;
    el.innerHTML = topRow(d, siteSel + `<a class="muted" href="${esc(d.url)}" target="_blank" rel="noopener">Öppna VRM</a>`) +
      '<div class="kpis enkpis">' +
        tile('☀️', W(n.pvW), 'Solel nu', n.chargeState ? 'laddning: ' + (STATE[n.chargeState] || n.chargeState) : '') +
        tile('🔋', n.soc == null ? '–' : Math.round(n.soc) + ' %', 'Batteri', batt) +
        tile('🏠', W(n.loadW), 'Förbrukning nu', n.dcW != null ? 'DC-system ' + W(n.dcW) : '') +
        tile('⚡', W(n.gridW == null ? null : Math.abs(n.gridW)), 'Elnät nu', grid) +
      '</div><div class="kpis enkpis">' +
        tile('📈', kwh(t.yieldKwh, 2), 'Solel idag', t.yesterdayKwh != null ? 'igår ' + kwh(t.yesterdayKwh, 2) : '') +
        tile('⤒', W(t.maxW), 'Max idag', 'högsta soleffekt') +
        tile('🔌', kwh(t.gridKwh, 2), 'Från nätet idag', '') +
        tile('🏠', kwh(t.usedKwh, 2), 'Förbrukat idag', '') +
      '</div><div class="engrid">' +
        chart('enSolarH', 'Solel per timme idag', hrs.map(h => Object.assign({}, h, { v: h.solar })), x => kwh(x, 2), 'Solel') +
        chart('enUsedH', 'Förbrukning per timme idag', hrs.map(h => Object.assign({}, h, { v: h.used })), x => kwh(x, 2), 'Förbrukning') +
      '</div>' + keyCard('vrm');
    wireCharts(el);
  }

  function renderPrice(){
    const el = $('priceBody'); if (!el) return;
    if (!EN) { el.innerHTML = '<div class="card"><div class="empty">Hämtar…</div></div>'; return; }
    if (EN.unsupported) { el.innerHTML = '<div class="card"><p class="muted" style="margin:0">Backend behöver publiceras först: Inställningar → Versioner → Publicera till live.</p></div>'; return; }
    const d = EN.tibber;
    if (!EN.keys.tibber) { el.innerHTML = keyCard('tibber'); return; }
    if (!d || d.error) { el.innerHTML = `<div class="card"><p class="muted" style="margin:0">Kunde inte hämta från Tibber: ${esc(d && d.error || 'okänt fel')}</p></div>` + keyCard('tibber'); return; }
    const now = Date.now(), len = d.quarter ? 15 * 60e3 : 60 * 60e3;
    const all = (d.today || []).concat(d.tomorrow || []);
    const ahead = all.filter(p => p.t + len > now);
    const min = ahead.reduce((a, p) => !a || p.total < a.total ? p : a, null);
    const max = (d.today || []).reduce((a, p) => !a || p.total > a.total ? p : a, null);
    const next = all.find(p => p.t > now);
    const rows = list => list.map(p => ({ l: hm(p.t).slice(0, 2), full: hm(p.t) + (p.level ? ' · ' + (LEVEL[p.level] || p.level) : ''), v: p.total, cur: p.t <= now && now < p.t + len, past: p.t + len <= now }));
    // Etikett bara på hela timmar för kvartspriser.
    const lab = r => r.map(x => Object.assign(x, { l: x.full.slice(3, 5) === '00' ? x.full.slice(0, 2) : '' }));
    el.innerHTML = topRow(d, d.home ? `<span class="muted">${esc(d.home)} · ${d.quarter ? 'kvartspriser' : 'timpriser'}</span>` : '') +
      '<div class="kpis enkpis">' +
        tile('💡', d.now ? ore(d.now.total) : '–', 'Elpris nu', [d.now && LEVEL[d.now.level], next && 'nästa ' + ore(next.total)].filter(Boolean).join(' · ')) +
        tile('🕒', min ? ore(min.total) : '–', 'Billigast framåt', min ? 'kl ' + hm(min.t) + (max ? ' · dyrast idag ' + ore(max.total) + ' kl ' + hm(max.t) : '') : '') +
        tile('🏠', d.usedToday ? kwh(d.usedToday.kwh) : '–', 'Förbrukat idag', d.usedToday ? sv(d.usedToday.kr, 2) + ' kr' : '') +
        tile('📅', d.usedMonth ? kwh(d.usedMonth.kwh, 0) : '–', 'Denna månad', d.usedMonth ? sv(d.usedMonth.kr, 0) + ' kr' : '') +
      '</div><div class="engrid">' +
        chart('enPriceToday', 'Pris idag (öre/kWh, inkl. skatt)', lab(rows(d.today || [])), ore, 'Pris', { hint: 'Peka på en stapel · nuvarande är markerad' }) +
        ((d.tomorrow || []).length ? chart('enPriceTomorrow', 'Pris i morgon', lab(rows(d.tomorrow)), ore, 'Pris')
          : '<div class="card"><h2>Pris i morgon</h2><div class="empty">Kommer runt kl 13</div></div>') +
        chart('enUseH', 'Förbrukning per timme, senaste dygnet', (d.hours || []).map(h => ({ l: hm(h.t).slice(0, 2), full: hm(h.t) + (h.kr != null ? ' · ' + sv(h.kr, 2) + ' kr' : ''), v: h.kwh })), x => kwh(x, 2), 'Förbrukning') +
      '</div>' + keyCard('tibber');
    wireCharts(el);
  }

  function render(){ renderSolar(); renderPrice(); }

  window.enRefresh = async function(force){
    EN_BUSY = true; render();
    try { EN = (await api('adminOp', { op: 'energy', force: !!force })).energy; }
    catch (e) {
      if (/Okänd åtgärd/.test(e.message)) EN = { unsupported: true };
      else { toast(e.message, true); if (!EN) EN = { keys: (DATA && DATA.energyKeys) || {}, vrm: { error: e.message }, tibber: { error: e.message } }; }
    }
    EN_BUSY = false; render();
    clearTimeout(EN_TIMER);
    if (VIEW === 'solceller' || VIEW === 'elpris') EN_TIMER = setTimeout(() => { if (VIEW === 'solceller' || VIEW === 'elpris') enRefresh(false); }, 5 * 60e3);
  };
  window.enSaveKey = async function(kind, value){
    const v = value !== undefined ? value : ($(kind + 'Key').value || '').trim();
    if (value === undefined && !v) return toast('Klistra in nyckeln först', true);
    const body = { op: 'setEnergy' }; body[kind === 'vrm' ? 'vrmToken' : 'tibberToken'] = v;
    try { EN = (await api('adminOp', body)).energy; toast(v ? 'Nyckeln är sparad' : 'Nyckeln är borttagen'); }
    catch (e) { toast(e.message, true); }
    render();
  };
  window.enSaveSite = async function(id){
    try { EN = (await api('adminOp', { op: 'setEnergy', vrmSite: Number(id) })).energy; } catch (e) { toast(e.message, true); }
    render();
  };
  window.enShow = function(){ render(); enRefresh(false); };
})();
