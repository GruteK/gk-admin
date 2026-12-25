// Inställningsdesign (Niklas 2026-12-25): möblera om launcherns inställningar genom att dra dem, en flik för mobil och en
// för tablet. Inget skickas förrän Spara trycks. Katalogen över alla inställningar är installningskatalog.js, som skapas
// ur launcherns kod. Sparas med adminOp setSettingsDesign, aldrig med adminSave: designen får inte höja revisionen, för
// då skriver telefonerna över sin egen appsortering. Formatet beskrivs i launcherns Moblering.kt.
(function(){
  const KAT = window.INST_KATALOG;
  const vy = document.querySelector('section[data-view="installningsdesign"]');
  if (!KAT || !vy) return;

  const MIN_BYGGE = 266; // första bygget som visar möbleringen
  const MIN_BYGGE_PROFIL = 267; // … och som döljer efter profil och ritar avgränsare
  const FORMER = { mobil: 'Mobil', tablet: 'Tablet' };
  const LOOK_STD = { stil: 'lista', info: true, oftast: true, snabbval: true };
  const SIDA = Object.fromEntries(KAT.sidor.map(s => [s.id, s]));
  const RAD = {}; // "SIDA/namn" → { n, u, l, k, sid, nr }
  KAT.sidor.forEach(s => { let nr = 0; s.grupper.forEach(g => g.r.forEach(r => { RAD[s.id + '/' + r.n] = Object.assign({ sid: s.id, nr: nr++ }, r); })); });

  // Tabletmode finns bara på plattan. KAT.mobil = plattans kort som även är widgetar på mobilen, under Widgetar.
  const finns = (form, sid) => !!SIDA[sid] && (form === 'tablet' || SIDA[sid].kat !== 'PLATTA' || KAT.mobil.includes(sid));
  const hemKat = (form, s) => form === 'mobil' && KAT.mobil.includes(s.id) ? 'WIDGETAR' : s.kat;
  const sidorFor = form => KAT.sidor.filter(s => finns(form, s.id));

  const kopia = o => JSON.parse(JSON.stringify(o));
  const ikon = (n, k) => `<svg class="id-ik ${k || ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${KAT.ikoner[n] || KAT.ikoner.LISTA}"/></svg>`;
  const UI = {
    grepp: '<svg class="id-ui" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01"/></svg>',
    mer: '<svg class="id-ui" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>',
    pil: '<svg class="id-ui id-pil" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    angra: '<svg class="id-ui" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    om: '<svg class="id-ui" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/></svg>',
  };

  // ---------- Modell ----------
  // { k:[{i,n,t,c,p,s:[sid]}], sidor:{sid:{n,c,g:[{n,r:[rid]}]}}, d:[sid|rid], a:{aid:rubrik}, u }
  // En avgränsare (aid, "AVD_…") ligger bland sidorna i en kategori eller bland inställningarna i en grupp.
  const arAvd = id => id.startsWith('AVD_');
  const utanAvd = lista => lista.filter(id => !arAvd(id));
  /** Det i listan som syns, med avgränsaren före: [{id, avd}]. Samma regel som i launchern: följs den av inget syns den inte. */
  function medAvd(m, lista, syns){
    const ut = []; let avd = null;
    lista.forEach(id => { if (arAvd(id)) avd = m.a[id] || ''; else if (syns(id)) { ut.push({ id, avd: avd === '' && !ut.length ? null : avd }); avd = null; } });
    return ut;
  }

  const stdGrupper = sid => SIDA[sid] ? SIDA[sid].grupper.map(g => ({ n: g.n, r: g.r.map(r => sid + '/' + r.n) })) : [];
  const stdSida = sid => ({ n: SIDA[sid] ? SIDA[sid].namn : 'Egen sida', c: SIDA[sid] ? SIDA[sid].ikon : 'LISTA', g: stdGrupper(sid) });
  function stdKategorier(form){
    const egna = k => ({ i: k.id, n: k.namn, t: k.info || '', c: k.ikon, p: false, s: [] });
    if (form !== 'tablet') return KAT.kategorier.map(k => Object.assign(egna(k), { s: sidorFor(form).filter(s => hemKat(form, s) === k.id).map(s => s.id) })).filter(k => k.s.length);
    const iPanel = new Set(KAT.panel.flatMap(p => p.sidor));
    return KAT.panel.map(p => Object.assign(egna(p), { p: true, s: p.sidor.slice() }))
      .concat(KAT.kategorier.map(k => Object.assign(egna(k), { s: KAT.sidor.filter(s => s.kat === k.id && !iPanel.has(s.id)).map(s => s.id) })).filter(k => k.s.length));
  }
  function standard(form){
    return { k: stdKategorier(form), sidor: Object.fromEntries(sidorFor(form).map(s => [s.id, stdSida(s.id)])), d: [], a: {}, u: Object.assign({}, LOOK_STD) };
  }
  const allaStdKat = form => Object.fromEntries(standard(form).k.concat(KAT.kategorier.map(k => ({ i: k.id, n: k.namn, t: k.info, c: k.ikon, p: false, s: [] }))).reverse().map(k => [k.i, k]));

  /** Den sparade designen till modell. Det launchern fått sedan dess läggs på sin vanliga plats, som i launchern. */
  function las(design, form){
    if (!design) return standard(form);
    const stdK = allaStdKat(form), m = { k: [], sidor: {}, d: [], a: {}, u: Object.assign({}, LOOK_STD, design.u) };
    const S = design.s || {}, anvandS = new Set(), anvandR = new Set();
    const finnsSida = sid => SIDA[sid] ? finns(form, sid) : S[sid], finnsRad = rid => RAD[rid] && finns(form, RAD[rid].sid);
    const A = design.a || {}, nyAvd = id => arAvd(id) && !(id in m.a) && (m.a[id] = A[id] || '', true);
    (design.d || []).forEach(id => {
      if (id.includes('/') ? finnsRad(id) && !anvandR.has(id) : finns(form, id) && !anvandS.has(id)) { m.d.push(id); (id.includes('/') ? anvandR : anvandS).add(id); }
    });
    (design.k || []).filter(k => form === 'tablet' || k.i !== 'PLATTA').forEach(k => {
      const std = stdK[k.i];
      m.k.push({ i: k.i, n: k.n || (std ? std.n : 'Egen kategori'), t: k.t != null ? k.t : std ? std.t : '', c: k.c || (std ? std.c : 'LISTA'), p: form === 'tablet' && !!k.p,
        s: (k.s || []).filter(sid => nyAvd(sid) || finnsSida(sid) && !anvandS.has(sid) && anvandS.add(sid)) });
    });
    Object.keys(S).concat(Object.keys(SIDA)).forEach(sid => {
      if (m.sidor[sid] || !finnsSida(sid)) return;
      const e = S[sid] || {}, std = stdSida(sid);
      m.sidor[sid] = { n: e.n || std.n, c: e.c || std.c, g: e.g ? e.g.map(g => ({ n: g.n || '',
        r: (g.r || []).flatMap(r => arAvd(r[0]) ? [r[0]] : r.slice(1).map(n => r[0] + '/' + n)).filter(rid => nyAvd(rid) || finnsRad(rid) && !anvandR.has(rid) && anvandR.add(rid)) })) : null };
    });
    Object.keys(m.sidor).forEach(sid => {
      const s = m.sidor[sid], orord = !s.g, nya = stdGrupper(sid);
      if (orord) { s.g = nya.map(g => ({ n: g.n, r: g.r.filter(r => !anvandR.has(r)) })); s.g.forEach(g => g.r.forEach(r => anvandR.add(r))); }
      else { const kvar = nya.flatMap(g => g.r).filter(r => !anvandR.has(r)); if (kvar.length) { s.g.push({ n: '', r: kvar }); kvar.forEach(r => anvandR.add(r)); } }
      if (!SIDA[sid] && !anvandS.has(sid)) delete m.sidor[sid];
    });
    sidorFor(form).filter(s => !anvandS.has(s.id)).forEach(s => {
      const hem = stdKategorier(form).find(k => k.s.includes(s.id));
      let k = m.k.find(x => x.i === hem.i);
      if (!k) m.k.push(k = Object.assign({}, hem, { s: [] }));
      k.s.push(s.id);
    });
    return m;
  }

  /** Modellen till det som sparas: bara det som skiljer sig från launcherns standard. */
  function skriv(m, form){
    const stdK = allaStdKat(form), ut = { v: 1, k: [], s: {}, d: m.d.slice(), u: m.u };
    m.k.forEach(k => {
      const std = stdK[k.i] || {}, o = { i: k.i, s: k.s.slice() };
      if (k.n !== std.n) o.n = k.n;
      if (k.t !== std.t) o.t = k.t;
      if (k.c !== std.c) o.c = k.c;
      if (k.p) o.p = true;
      ut.k.push(o);
    });
    Object.keys(m.sidor).forEach(sid => {
      const s = m.sidor[sid], std = stdSida(sid), o = {}, egen = !SIDA[sid];
      if (egen || s.n !== std.n) o.n = s.n;
      if (egen || s.c !== std.c) o.c = s.c;
      if (egen || JSON.stringify(s.g) !== JSON.stringify(std.g)) o.g = s.g.map(g => ({ n: g.n, r: stracken(g.r) }));
      if (Object.keys(o).length) ut.s[sid] = o;
      // En tömd sida ska inte ligga kvar i menyn på enheten.
      if (!egen && !m.d.includes(sid) && !antalSida(s)) { ut.d.push(sid); ut.k.forEach(k => { k.s = k.s.filter(x => x !== sid); }); }
    });
    if (Object.keys(m.a).length) ut.a = m.a;
    return ut;
  }
  // Launchern ritar rader från samma sida i kodens ordning, så varje avvikelse blir en ny sträcka.
  function stracken(rider){
    const ut = []; let forra = null;
    rider.forEach(rid => {
      if (arAvd(rid)) { ut.push([rid, '-']); forra = null; return; }
      const r = RAD[rid];
      if (forra && forra.sid === r.sid && forra.nr < r.nr) ut[ut.length - 1].push(r.n); else ut.push([r.sid, r.n]);
      forra = r;
    });
    return ut;
  }

  // ---------- Profiler ----------
  // En enhet kan ha en profil, och en inställning kan visas för bara vissa profiler. Gäller oavsett möblering, och bara
  // om den syns: värden och synk fortsätter. En enhet utan profil ser allt.
  // SYN = { p:[{i,n}], e:{enhet:profil}, r:{"SIDA" eller "SIDA/namn": [profiler som ser den]} }

  const PROFILER = [{ i: 'ADMIN', n: 'Admin' }, { i: 'ANVANDARE', n: 'Användare' }];
  let SYN = null, SYN_BAS = '', SYN_AT = 0;
  const profilKlar = () => backendKlar() && 'settingsVisibility' in DATA;
  const sorterad = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
  const synText = s => JSON.stringify({ p: s.p, e: sorterad(s.e), r: sorterad(s.r) });
  function lasSyn(){
    if (SYN) return SYN;
    const v = (profilKlar() && DATA.settingsVisibility) || {};
    SYN = kopia({ p: v.p || PROFILER, e: v.e || {}, r: v.r || {} });
    SYN_BAS = synText(SYN); SYN_AT = v.at || 0;
    try { const u = JSON.parse(store.get(utkastId('profiler')) || 'null'); if (u && u.at === SYN_AT) SYN = u.d; } catch (e) { /* trasigt utkast */ }
    return SYN;
  }
  const synOsparad = () => !!SYN && synText(SYN) !== SYN_BAS;
  function sparaSynUtkast(){ if (synOsparad()) store.set(utkastId('profiler'), JSON.stringify({ at: SYN_AT, d: SYN })); else store.del(utkastId('profiler')); }
  function andraSyn(fn){
    const fore = JSON.stringify(lasSyn());
    fn(SYN);
    if (JSON.stringify(SYN) === fore) return rita();
    const l = nu(); l.bak.push(JSON.stringify({ syn: JSON.parse(fore) })); l.fram = [];
    sparaSynUtkast(); rita();
  }
  const profilNamn = id => (lasSyn().p.find(p => p.i === id) || { n: '?' }).n;
  const serText = id => { const r = lasSyn().r[id]; return !r ? '' : r.length ? 'Syns för ' + r.map(profilNamn).join(' och ') : 'Syns inte för någon profil'; };
  const doltFor = (id, profil) => { const r = profil && lasSyn().r[id]; return !!r && !r.includes(profil); };
  /** Grupperna på sidor där enskilda inställningar har en regel, så att launchern vet när en rubrik blir tom. */
  function synGrupper(){
    const ut = {};
    new Set(Object.keys(SYN.r).filter(x => x.includes('/') && RAD[x]).map(x => RAD[x].sid)).forEach(sid =>
      SIDA[sid].grupper.forEach(g => { ut[sid + '#' + g.n] = g.r.map(r => sid + '/' + r.n); }));
    return ut;
  }
  function synsFor(ids, titel){
    const S = lasSyn(), pa = id => ids.every(x => !S.r[x] || S.r[x].includes(id));
    dialog('Syns för', `<p class="muted">${esc(titel)}. Det som är dolt fungerar som förut på enheten, det syns bara inte i inställningarna. Enheter utan profil ser allt.</p>
      ${S.p.map(p => `<label class="id-bock"><input type="checkbox" value="${esc(p.i)}" ${pa(p.i) ? 'checked' : ''}>${esc(p.n)}</label>`).join('')}
      <input type="hidden" data-falt value="ok"><div class="row id-slut"><button class="primary pill" value="ok">Klar</button></div>`, (v, d) => {
      const val = [...d.querySelectorAll('input[type=checkbox]:checked')].map(x => x.value);
      andraSyn(S => ids.forEach(x => { if (val.length === S.p.length) delete S.r[x]; else S.r[x] = val; }));
    });
  }
  function ritaProfiler(){
    const S = lasSyn(), alla = typeof PHONES !== 'undefined' ? PHONES : [];
    vy.querySelector('#idProfiler').innerHTML = `<details class="card id-profiler" ${PROFIL_OPPEN ? 'open' : ''}><summary>Profiler <span class="id-antal">${alla.filter(p => S.e[p.id]).map(p => esc(phoneName(p.id)) + ': ' + esc(profilNamn(S.e[p.id]))).join(', ') || 'ingen vald, alla ser allt'}</span></summary>
      <p class="muted">Ge varje enhet en profil. Välj sedan Syns för i menyn (tre punkter) på en kategori, sida, grupp eller inställning.</p>
      ${alla.map(p => `<label class="id-enhetsrad"><span>${esc(phoneName(p.id))}</span><select data-profil="${esc(p.id)}"><option value="">Ingen profil, ser allt</option>${S.p.map(x => `<option value="${esc(x.i)}" ${S.e[p.id] === x.i ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label>`).join('')}
      <div class="row id-proflista">${S.p.map(x => `<button class="pill" data-gor="profil" data-id="${esc(x.i)}">${esc(x.n)}</button>`).join('')}<button class="pill" data-gor="nyprofil">Ny profil</button></div></details>`;
  }
  function profilVal(id){
    const anvands = Object.values(lasSyn().e).includes(id);
    dialog(profilNamn(id), `<div class="id-platser"><button type="button" data-val="namn"><span>Byt namn</span></button>${anvands ? '' : '<button type="button" data-val="bort"><span>Ta bort</span></button>'}</div>${anvands ? '<p class="muted">Profilen används av en enhet och går inte att ta bort.</p>' : ''}`, v => {
      if (v === 'namn') fraga('Profilens namn', profilNamn(id), n => andraSyn(S => { S.p.find(p => p.i === id).n = n.slice(0, 40); }));
      if (v === 'bort') andraSyn(S => {
        S.p = S.p.filter(p => p.i !== id);
        // En regel som därmed gäller alla kvarvarande profiler behövs inte längre.
        Object.keys(S.r).forEach(x => { S.r[x] = S.r[x].filter(p => p !== id); if (S.r[x].length === S.p.length) delete S.r[x]; });
      });
    });
  }

  // ---------- Läget ----------

  const LAGEN = {};            // "mobil:<enhet>" → { m, bas, folj, bak:[], fram:[] }
  let FORM = 'mobil', GALLER = { mobil: null, tablet: null };
  let OPPNA = new Set(), SOK = '', SAVING = false, TITTA = {}, DOLDA_OPPEN = null, PROFIL_OPPEN = false;
  const DESIGNER = () => (typeof DATA !== 'undefined' && DATA && DATA.settingsDesigns) || {};
  const backendKlar = () => typeof DATA !== 'undefined' && DATA && 'settingsDesigns' in DATA;
  const enheter = form => (typeof PHONES !== 'undefined' ? PHONES : []).filter(p => (window.arPlatta && arPlatta(p.id)) === (form === 'tablet'));
  const enhetNyckel = (form, id) => id ? form + ':' + id : form;
  const alla = form => form === 'tablet' ? 'Alla plattor' : 'Alla mobiler';
  const gallerNamn = (form, id) => id ? phoneName(id) : alla(form);

  function galler(form){
    const lista = enheter(form);
    if (GALLER[form] !== null && (GALLER[form] === '' || lista.some(p => p.id === GALLER[form]))) return GALLER[form];
    // Mobil börjar på den egna telefonen, så att ingen annans telefon ändras av misstag.
    const vip = form === 'mobil' && vipPhone();
    return GALLER[form] = vip && lista.some(p => p.id === vip.id) ? vip.id : '';
  }
  const nyckel = (form, id) => form + ':' + id;
  const utkastId = n => 'gkDesign:' + n;

  /** Det som skulle sparas som text. null = ingen egen design. */
  function resultat(l, form, id){
    if (l.folj) return 'null';
    const text = JSON.stringify(skriv(l.m, form));
    const arStd = text === JSON.stringify(skriv(standard(form), form));
    return arStd && (!id || !DESIGNER()[form]) ? 'null' : text;
  }
  function lage(form, id){
    const n = nyckel(form, id);
    if (LAGEN[n]) return LAGEN[n];
    const egen = DESIGNER()[enhetNyckel(form, id)], delad = DESIGNER()[form];
    const l = LAGEN[n] = { m: las(egen || delad, form), folj: !!id && !egen, bak: [], fram: [] };
    l.bas = resultat(l, form, id);
    l.at = (egen && egen.at) || 0;
    // Osparat arbete från ett tidigare besök, om inget sparats därefter.
    try {
      const u = JSON.parse(store.get(utkastId(n)) || 'null');
      if (u && u.at === l.at) { l.m = las(u.d, form); l.folj = false; l.utkast = true; }
    } catch (e) { /* trasigt utkast */ }
    return l;
  }
  const nu = () => lage(FORM, galler(FORM));
  const osparad = n => { const i = n.indexOf(':'); return LAGEN[n] && resultat(LAGEN[n], n.slice(0, i), n.slice(i + 1)) !== LAGEN[n].bas; };
  const osparade = () => Object.keys(LAGEN).filter(osparad);
  window.idOsparat = () => osparade().length > 0 || synOsparad();

  function sparaUtkast(){
    const id = galler(FORM), n = nyckel(FORM, id), l = LAGEN[n];
    if (osparad(n) && !l.folj) store.set(utkastId(n), JSON.stringify({ at: l.at, d: skriv(l.m, FORM) })); else store.del(utkastId(n));
  }
  /** Alla ändringar går hit, så att Ångra alltid fungerar. */
  function andra(fn){
    const l = nu(), fore = JSON.stringify({ m: l.m, folj: l.folj });
    l.folj = false;
    if (fn(l.m) === false) { const o = JSON.parse(fore); l.m = o.m; l.folj = o.folj; return; }
    if (JSON.stringify(l.m) === JSON.stringify(JSON.parse(fore).m)) { l.folj = JSON.parse(fore).folj; return rita(); }
    l.bak.push(fore); if (l.bak.length > 100) l.bak.shift();
    l.fram = [];
    sparaUtkast(); rita();
  }
  function hoppa(fran, till){
    const l = nu(); if (!l[fran].length) return;
    const s = JSON.parse(l[fran][l[fran].length - 1]);
    if (s.syn) { l[fran].pop(); l[till].push(JSON.stringify({ syn: SYN })); SYN = s.syn; sparaSynUtkast(); return rita(); }
    l[till].push(JSON.stringify({ m: l.m, folj: l.folj }));
    Object.assign(l, JSON.parse(l[fran].pop()));
    sparaUtkast(); rita();
  }

  // ---------- Flytta ----------

  const varRad = (m, rid) => { for (const sid in m.sidor) { const g = m.sidor[sid].g; for (let i = 0; i < g.length; i++) { const j = g[i].r.indexOf(rid); if (j >= 0) return { sid, gi: i, ri: j, g: g[i] }; } } return null; };
  const katFor = (m, sid) => m.k.find(k => k.s.includes(sid));
  const nyttId = (slag = 'EGEN_') => slag + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase();

  function lossaRad(m, rid){
    m.d = m.d.filter(x => x !== rid);
    const v = varRad(m, rid); if (!v) return;
    v.g.r.splice(v.ri, 1);
    if (!v.g.r.length) m.sidor[v.sid].g.splice(v.gi, 1);
  }
  function lossaSida(m, sid){ m.d = m.d.filter(x => x !== sid); m.k.forEach(k => { k.s = k.s.filter(x => x !== sid); }); }
  function nySida(m, kid, namn, c, grupper){
    const sid = nyttId(), k = m.k.find(x => x.i === kid);
    m.sidor[sid] = { n: namn, c: c || 'LISTA', g: grupper || [] };
    k.s.push(sid); OPPNA.add(sid);
    return sid;
  }
  /** mal: { fore:rid } | { efter:rid } | { sid, g:gruppobjekt } | { sid } | { kid } */
  function flyttaRad(m, rid, mal){
    if (mal.fore === rid || mal.efter === rid) return false;
    if (mal.kid) { lossaRad(m, rid); nySida(m, mal.kid, RAD[rid].n, SIDA[RAD[rid].sid].ikon, [{ n: '', r: [rid] }]); return; }
    if (mal.sid && mal.gi == null) {
      const v = varRad(m, rid);
      if (v && v.sid === mal.sid && v.g.r.length === 1 && v.gi === m.sidor[v.sid].g.length - 1) return false;
      lossaRad(m, rid);
      const g = m.sidor[mal.sid].g;
      if (mal.ny || !g.length) g.push({ n: mal.ny ? 'Ny grupp' : '', r: [rid] }); else g[g.length - 1].r.push(rid);
      return;
    }
    // Gruppen hålls som objekt, eftersom en tömd grupp före den tas bort och ändrar numreringen.
    const v = mal.sid ? { sid: mal.sid, g: m.sidor[mal.sid].g[mal.gi] } : varRad(m, mal.fore || mal.efter);
    if (!v || !v.g) return false;
    const g = v.g, ensam = g.r.length === 1 && g.r[0] === rid;
    if (ensam) return false;
    lossaRad(m, rid);
    g.r.splice(mal.sid ? g.r.length : g.r.indexOf(mal.fore || mal.efter) + (mal.efter ? 1 : 0), 0, rid);
  }
  function flyttaGrupp(m, sid, gi, mal){
    const g = m.sidor[sid].g[gi];
    if (mal.kid) { m.sidor[sid].g.splice(gi, 1); nySida(m, mal.kid, g.n || m.sidor[sid].n, m.sidor[sid].c, [g]); return; }
    const ref = mal.gi != null ? m.sidor[mal.sid].g[mal.gi] : null;
    if (ref === g) return false;
    m.sidor[sid].g.splice(gi, 1);
    const ut = m.sidor[mal.sid].g;
    ut.splice(ref ? ut.indexOf(ref) + (mal.efter ? 1 : 0) : ut.length, 0, g);
  }
  /** Allt på sidan blir grupper sist på en annan sida. Den tömda sidan syns inte på enheten. */
  function slaIhop(m, sid, till){
    const s = m.sidor[sid];
    m.sidor[till].g.push(...s.g.filter(g => g.r.length).map((g, i) => ({ n: g.n || (i ? '' : s.n), r: g.r })));
    s.g = [];
    OPPNA.add(till); OPPNA.delete(sid);
    if (!SIDA[sid]) { lossaSida(m, sid); delete m.sidor[sid]; }
  }
  function flyttaSida(m, sid, mal){
    if (mal.fore === sid || mal.efter === sid) return false;
    lossaSida(m, sid);
    const ref = mal.fore || mal.efter, k = mal.kid ? m.k.find(x => x.i === mal.kid) : katFor(m, ref);
    k.s.splice(ref ? k.s.indexOf(ref) + (mal.efter ? 1 : 0) : k.s.length, 0, sid);
  }
  // En avgränsare flyttas fritt mellan kategorier och sidor.
  const listaMed = (m, id) => { const k = katFor(m, id), v = !k && varRad(m, id); return k ? k.s : v ? v.g.r : null; };
  const lossaAvd = (m, id) => { const l = listaMed(m, id); if (l) l.splice(l.indexOf(id), 1); };
  function flyttaAvd(m, id, mal){
    const ref = mal.fore || mal.efter;
    if (ref === id) return false;
    if (mal.sid && !m.sidor[mal.sid].g.length) m.sidor[mal.sid].g.push({ n: '', r: [] });
    const g = mal.sid && m.sidor[mal.sid].g, lista = ref ? listaMed(m, ref) : mal.kid ? m.k.find(k => k.i === mal.kid).s : g[mal.gi != null ? mal.gi : g.length - 1].r;
    if (!lista) return false;
    lossaAvd(m, id);
    lista.splice(ref ? lista.indexOf(ref) + (mal.efter ? 1 : 0) : lista.length, 0, id);
  }
  function nyAvdelare(mal){
    const id = nyttId('AVD_');
    andra(m => { m.a[id] = ''; return flyttaAvd(m, id, mal); });
    const falt = vy.querySelector(`[data-avd="${id}"] input`); if (falt) falt.focus({ preventScroll: true });
  }
  function flyttaKat(m, kid, mal){
    if (mal.fore === kid || mal.efter === kid) return false;
    const k = m.k.splice(m.k.findIndex(x => x.i === kid), 1)[0], ref = m.k.find(x => x.i === (mal.fore || mal.efter));
    if (ref) { k.p = ref.p; m.k.splice(m.k.indexOf(ref) + (mal.efter ? 1 : 0), 0, k); }
    else { k.p = !!mal.panel; m.k.push(k); }
  }
  const rensaAvd = (m, lista) => lista.filter(arAvd).forEach(id => { delete m.a[id]; });
  function doljRad(m, rid){ lossaRad(m, rid); m.d.push(rid); }
  function doljSida(m, sid){
    const s = m.sidor[sid], avd = s.g.flatMap(g => g.r).filter(arAvd);
    // Inställningar som hör till andra sidor följer inte med: de läggs för sig bland de dolda.
    s.g.forEach(g => { g.r = g.r.filter(r => { if (arAvd(r)) return !!SIDA[sid]; if (RAD[r].sid === sid) return true; m.d.push(r); return false; }); });
    s.g = s.g.filter(g => g.r.length);
    if (!SIDA[sid]) rensaAvd(m, avd);
    lossaSida(m, sid);
    if (SIDA[sid]) m.d.push(sid); else delete m.sidor[sid];
  }
  function doljKat(m, kid){ const s = m.k.find(k => k.i === kid).s; utanAvd(s).forEach(sid => doljSida(m, sid)); rensaAvd(m, s); m.k = m.k.filter(k => k.i !== kid); }
  function visaIgen(m, id){
    if (!id.includes('/')) {
      const hem = stdKategorier(FORM).find(k => k.s.includes(id));
      lossaSida(m, id);
      let k = m.k.find(x => x.i === hem.i);
      if (!k) m.k.push(k = Object.assign({}, hem, { s: [] }));
      k.s.push(id);
      if (!m.sidor[id].g.length) m.sidor[id].g = stdGrupper(id).map(g => ({ n: g.n, r: g.r.filter(r => !varRad(m, r) && !m.d.includes(r)) })).filter(g => g.r.length);
      return;
    }
    const r = RAD[id], s = m.sidor[r.sid];
    m.d = m.d.filter(x => x !== id);
    if (m.d.includes(r.sid)) visaIgen(m, r.sid);
    if (varRad(m, id)) return;
    const namn = SIDA[r.sid].grupper.find(g => g.r.some(x => x.n === r.n)).n;
    let g = s.g.find(x => x.n === namn);
    if (!g) s.g.push(g = { n: namn, r: [] });
    let plats = 0; g.r.forEach((x, i) => { if (!arAvd(x) && RAD[x].sid === r.sid && RAD[x].nr < r.nr) plats = i + 1; });
    g.r.splice(plats, 0, id);
  }

  // ---------- Rita ----------

  const antalSida = s => s.g.reduce((n, g) => n + utanAvd(g.r).length, 0);
  const traff = (m, sid, s) => {
    if (!SOK) return null;
    const q = SOK.toLowerCase(), har = t => String(t || '').toLowerCase().includes(q);
    const rader = new Set(s.g.flatMap(g => har(g.n) ? g.r : utanAvd(g.r).filter(r => har(RAD[r].n) || (RAD[r].u || []).some(har))));
    return har(s.n) ? new Set(s.g.flatMap(g => g.r)) : rader.size ? rader : false;
  };

  const ritaAvd = (m, id) => `<div class="id-avd" data-avd="${esc(id)}"><span class="id-grepp" title="Dra för att flytta avgränsaren">${UI.grepp}</span>
      <input class="id-namn" data-namn="avd" value="${esc(m.a[id])}" placeholder="Avgränsare, skriv en rubrik om du vill" aria-label="Avgränsarens rubrik" maxlength="60"><button class="id-mer" data-gor="meny" aria-label="Fler val för avgränsaren">${UI.mer}</button></div>`;
  function ritaRad(rid, sid){
    const r = RAD[rid], fran = r.sid !== sid ? SIDA[r.sid].namn : '';
    const under = [r.u ? r.u.join(', ') : '', r.l ? 'Genväg' : '', fran ? 'Från ' + fran : '', serText(rid)].filter(Boolean).join(' · ');
    return `<div class="id-rad" data-rad="${esc(rid)}"><span class="id-grepp" title="Dra för att flytta">${UI.grepp}</span>
      <span class="id-txt"><b>${esc(r.n)}</b>${under ? `<small>${esc(under)}</small>` : ''}</span>
      <button class="id-mer" data-gor="meny" aria-label="Fler val för ${esc(r.n)}">${UI.mer}</button></div>`;
  }
  function ritaSida(m, sid){
    const s = m.sidor[sid], t = traff(m, sid, s);
    if (t === false) return '';
    const oppen = t ? true : OPPNA.has(sid), n = antalSida(s);
    const grupper = !oppen ? '' : `<div class="id-grupper">${s.g.map((g, gi) => {
      const rader = t ? g.r.filter(r => t.has(r)) : g.r;
      return t && !rader.length ? '' : `<div class="id-grupp" data-grupp="${esc(sid)}|${gi}"><div class="id-ghuv"><span class="id-grepp" title="Dra för att flytta gruppen">${UI.grepp}</span>
        <input class="id-namn" data-namn="grupp" value="${esc(g.n)}" placeholder="Utan rubrik" aria-label="Gruppens rubrik" maxlength="60"><button class="id-mer" data-gor="meny" aria-label="Fler val för gruppen">${UI.mer}</button></div>
        ${rader.map(r => arAvd(r) ? ritaAvd(m, r) : ritaRad(r, sid)).join('') || '<div class="id-tomt">Dra hit inställningar</div>'}</div>`;
    }).join('')}<div class="id-nygrupp" data-nygrupp="${esc(sid)}"><button data-gor="nygrupp">Ny grupp</button><button data-gor="nyavd">Avgränsare</button></div></div>`;
    return `<div class="id-sida ${oppen ? 'oppen' : ''}" data-sida="${esc(sid)}"><div class="id-shuv"><span class="id-grepp" title="Dra för att flytta sidan">${UI.grepp}</span>
      <button class="id-vik" data-gor="vik" aria-expanded="${oppen}">${ikon(s.c)}<b>${esc(s.n)}${serText(sid) ? `<small>${esc(serText(sid))}</small>` : ''}</b><span class="id-antal">${n || 'tom, visas inte'}</span>${UI.pil}</button>
      <button class="id-mer" data-gor="meny" aria-label="Fler val för ${esc(s.n)}">${UI.mer}</button></div>${grupper}</div>`;
  }
  function ritaKat(m, k){
    const sidor = (SOK ? utanAvd(k.s) : k.s).map(sid => arAvd(sid) ? ritaAvd(m, sid) : ritaSida(m, sid)).join('');
    if (SOK && !sidor) return '';
    return `<article class="id-kat" data-kat="${esc(k.i)}"><header><span class="id-grepp" title="Dra för att flytta kategorin">${UI.grepp}</span>${ikon(k.c, 'stor')}
      <input class="id-namn" data-namn="kat" value="${esc(k.n)}" aria-label="Kategorins namn" maxlength="60"><button class="id-mer" data-gor="meny" aria-label="Fler val för ${esc(k.n)}">${UI.mer}</button></header>
      <div class="id-sidor">${sidor || '<div class="id-tomt">Tom kategori, visas inte. Dra hit en sida.</div>'}</div><div class="id-nytt"><button class="id-ny" data-gor="nysida">Ny sida</button><button class="id-ny" data-gor="nyavd">Avgränsare</button></div></article>`;
  }
  // Fasta kolumner i stället för CSS columns, så att korten inte hoppar mellan kolumnerna när en sida viks ut.
  function ritaBrada(m, katter, panel){
    const bredd = vy.querySelector('.id-bradyta').clientWidth || 900, antal = Math.max(1, Math.min(3, Math.floor((bredd + 16) / 326)));
    const kort = katter.map(k => ritaKat(m, k)).filter(Boolean), kol = Array.from({ length: antal }, () => []);
    kort.forEach((h, i) => kol[i % antal].push(h));
    return `<div class="id-brada" data-zon="${panel ? 'panel' : 'vanlig'}">${kol.map(c => `<div class="id-kol">${c.join('')}</div>`).join('')}</div>`;
  }

  function stomme(){
    vy.innerHTML = `<div class="pagehead"><h1>Inställningsdesign</h1></div>
      <div class="id-list card"><div class="id-rad1">
        <div class="seg id-flikar" role="tablist">${Object.keys(FORMER).map(f => `<button role="tab" data-form="${f}">${FORMER[f]}<i class="dirty hidden"></i></button>`).join('')}</div>
        <label class="id-galler"><span class="lbl">Gäller</span><select id="idGaller"></select></label>
        <span class="grow"></span>
        <div class="id-knappar"><button class="ibtn" data-gor="angra" title="Ångra" aria-label="Ångra">${UI.angra}</button><button class="ibtn" data-gor="gorom" title="Gör om" aria-label="Gör om">${UI.om}</button>
        <button class="pill" data-gor="aterstall">Återställ</button>
        <button class="primary pill" id="idSpara" data-gor="spara">Spara</button><button class="pill id-visaknapp" data-gor="visning">Förhandsvisa</button></div></div>
        <div class="id-status" id="idStatus" aria-live="polite"></div></div>
      <div class="id-yta"><div class="id-bradyta">
        <div class="id-verktyg"><input id="idSok" type="search" placeholder="Sök inställning" aria-label="Sök inställning"><button class="pill" data-gor="allt">Visa allt</button><button class="pill" data-gor="nykat">Ny kategori</button></div>
        <div id="idProfiler"></div><div id="idBrada"></div><div id="idDolda"></div></div>
        <aside class="id-sidospalt"><div class="id-utseende card" id="idUtseende"></div><div id="idVisning"></div></aside></div>`;
    vy.querySelector('#idSok').addEventListener('input', e => { SOK = e.target.value.trim(); ritaTavla(); });
    vy.querySelector('#idGaller').addEventListener('change', e => { GALLER[FORM] = e.target.value; TITTA = {}; VISA_VAL = null; rita(); });
  }

  function rita(){
    if (!vy.firstChild) stomme();
    ritaList(); ritaProfiler(); ritaTavla(); ritaUtseende(); ritaVisning();
  }
  function ritaList(){
    const id = galler(FORM), l = nu(), o = osparade(), syn = synOsparad();
    vy.querySelectorAll('[data-form]').forEach(b => {
      b.classList.toggle('on', b.dataset.form === FORM); b.setAttribute('aria-selected', b.dataset.form === FORM);
      b.querySelector('i').classList.toggle('hidden', !o.some(n => n.startsWith(b.dataset.form + ':')));
    });
    const D = DESIGNER();
    vy.querySelector('#idGaller').innerHTML = [''].concat(enheter(FORM).map(p => p.id)).map(x =>
      `<option value="${esc(x)}" ${x === id ? 'selected' : ''}>${esc(gallerNamn(FORM, x))}${x && D[enhetNyckel(FORM, x)] ? ' (egen design)' : ''}</option>`).join('');
    vy.querySelector('[data-gor="angra"]').disabled = !l.bak.length;
    vy.querySelector('[data-gor="gorom"]').disabled = !l.fram.length;
    const knapp = vy.querySelector('#idSpara');
    knapp.disabled = SAVING || !(o.length || syn) || !backendKlar() || (syn && !profilKlar()); knapp.textContent = SAVING ? 'Sparar …' : 'Spara';
    const rader = [];
    if (o.length || syn) rader.push('<b>Osparat: ' + o.map(n => { const i = n.indexOf(':'); return esc(gallerNamn(n.slice(0, i), n.slice(i + 1))); }).concat(syn ? ['Profiler'] : []).join(' och ') + '.</b> Inget ändras på enheterna förrän du trycker på Spara.');
    else rader.push('Dra inställningar, grupper, sidor och kategorier dit du vill ha dem. Inget ändras på enheterna förrän du trycker på Spara.');
    if (!backendKlar()) rader.push('<span class="id-varn">Backend behöver publiceras innan det går att spara: Inställningar, Versioner, Publicera till live. Ladda sedan om sidan.</span>');
    else if (!profilKlar()) rader.push('<span class="id-varn">Profiler går att spara när backend har publicerats igen: Inställningar, Versioner, Publicera till live. Ladda sedan om sidan.</span>');
    const utanProfil = (typeof PHONES !== 'undefined' ? PHONES : []).filter(p => lasSyn().e[p.id] && p.versionCode && p.versionCode < MIN_BYGGE_PROFIL);
    if (utanProfil.length) rader.push(`<span class="id-varn">${utanProfil.map(p => esc(phoneName(p.id)) + ' (bygge ' + esc(p.versionCode) + ' vid senaste synken)').join(' och ')} följer sin profil först efter uppdatering till bygge ${MIN_BYGGE_PROFIL}.</span>`);
    const gamla = (id ? enheter(FORM).filter(p => p.id === id) : enheter(FORM)).filter(p => p.versionCode && p.versionCode < MIN_BYGGE);
    if (gamla.length) rader.push(`<span class="id-varn">${gamla.map(p => esc(phoneName(p.id)) + ' (bygge ' + esc(p.versionCode) + ' vid senaste synken)').join(' och ')} visar möbleringen först efter uppdatering till bygge ${MIN_BYGGE}.</span>`);
    const utanAvdelare = Object.keys(l.m.a).length ? (id ? enheter(FORM).filter(p => p.id === id) : enheter(FORM)).filter(p => p.versionCode >= MIN_BYGGE && p.versionCode < MIN_BYGGE_PROFIL) : [];
    if (utanAvdelare.length) rader.push(`<span class="id-varn">${utanAvdelare.map(p => esc(phoneName(p.id)) + ' (bygge ' + esc(p.versionCode) + ' vid senaste synken)').join(' och ')} visar avgränsarna först efter uppdatering till bygge ${MIN_BYGGE_PROFIL}.</span>`);
    const egna = !id ? enheter(FORM).filter(p => D[enhetNyckel(FORM, p.id)]) : [];
    if (egna.length) rader.push(egna.map(p => esc(phoneName(p.id))).join(' och ') + ' har en egen design och påverkas inte här.');
    vy.querySelector('#idStatus').innerHTML = rader.map(r => `<p>${r}</p>`).join('');
  }
  function ritaTavla(){
    const m = nu().m;
    let html;
    if (FORM === 'tablet') {
      const zon = (p, rub, txt) => `<div class="id-zon"><h2>${rub}</h2><p class="muted">${txt}</p></div>` + ritaBrada(m, m.k.filter(k => !!k.p === p), p);
      html = zon(true, 'Panelens inställningar', 'Syns när du trycker på kugghjulet i panelen.') + zon(false, 'Övriga inställningar', 'Launcherns inställningar, bakom Övriga inställningar i panelen.');
    } else html = ritaBrada(m, m.k, false);
    vy.querySelector('#idBrada').innerHTML = html;
    if (SOK && !vy.querySelector('#idBrada .id-kat')) vy.querySelector('#idBrada').innerHTML = '<div class="empty">Ingen inställning matchar.</div>';
    vy.querySelector('[data-gor="allt"]').textContent = OPPNA.size ? 'Fäll ihop' : 'Visa allt';
    const d = m.d, namn = x => x.includes('/') ? RAD[x].n : m.sidor[x].n;
    vy.querySelector('#idDolda').innerHTML = `<details class="id-dolda card" data-dolda ${(DOLDA_OPPEN === null ? d.length : DOLDA_OPPEN) ? 'open' : ''}><summary>Dolda <span class="id-antal">${d.length}</span></summary>
      <p class="muted">Dra hit det du inte vill se i menyerna. Det går fortfarande att hitta med sökningen i launchern.</p>
      ${d.map(x => `<div class="id-rad" ${x.includes('/') ? 'data-rad' : 'data-doldsida'}="${esc(x)}"><span class="id-grepp">${UI.grepp}</span><span class="id-txt"><b>${esc(namn(x))}</b><small>${x.includes('/') ? 'Från ' + esc(SIDA[RAD[x].sid].namn) : 'Hel sida'}</small></span><button class="pill" data-gor="visaigen" data-id="${esc(x)}">Visa igen</button></div>`).join('')}</details>`;
  }
  function ritaUtseende(){
    const u = nu().m.u;
    const bock = (k, t) => `<label class="id-bock"><input type="checkbox" data-u="${k}" ${u[k] ? 'checked' : ''}>${t}</label>`;
    vy.querySelector('#idUtseende').innerHTML = `<h2>Utseende</h2><div class="row"><span>Kategorierna som</span><div class="seg">${[['lista', 'Lista'], ['rutor', 'Rutor']].map(([v, t]) => `<button data-stil="${v}" class="${u.stil === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      ${bock('info', 'Beskrivningar under namnen')}${bock('oftast', 'Används oftast överst')}${bock('snabbval', 'Snabbval längst ner')}`;
  }

  // ---------- Förhandsvisning ----------

  function visaRad(rid){
    const r = RAD[rid];
    return `<div class="v-rad"><span>${esc(r.n)}</span>${r.l ? '<i class="v-pil">›</i>' : r.k === 's' ? '<i class="v-sw"></i>' : r.k === 'r' ? '' : '<i class="v-val"></i>'}</div>${r.k === 'r' ? '<i class="v-reg"></i>' : ''}`;
  }
  const visaAvd = (avd, forst) => avd == null ? '' : `<div class="v-avd ${forst ? 'forst' : ''}">${esc(avd)}</div>`;
  const visaSida = (m, s) => s.g.map(g => ({ n: g.n, r: medAvd(m, g.r, r => !doltFor(r, VISA)) })).filter(g => g.r.length).map(g => `${g.n ? `<h5>${esc(g.n)}</h5>` : ''}<div class="v-grupp">${g.r.map((r, i) => visaAvd(r.avd, !i) + visaRad(r.id)).join('')}</div>`).join('') || '<p class="v-tom">Sidan är tom.</p>';
  const visaNav = (ic, namn, info, attr) => `<button class="v-nav" ${attr}>${ikon(ic)}<span>${esc(namn)}${info ? `<small>${esc(info)}</small>` : ''}</span><i class="v-pil">›</i></button>`;
  const synligMedAvd = (m, k) => medAvd(m, k.s, sid => !doltFor(sid, VISA) && m.sidor[sid].g.some(g => utanAvd(g.r).some(r => !doltFor(r, VISA))));
  const synligaSidor = (m, k) => synligMedAvd(m, k).map(x => x.id);
  let VISA = '', VISA_VAL = null; // profilen som förhandsvisas, null = enhetens egen

  function visaLauncher(m, katter){
    const s = TITTA.sida && m.sidor[TITTA.sida], k = TITTA.kat && katter.find(x => x.i === TITTA.kat);
    const huv = (namn, over) => `<div class="v-huv">${namn === 'Inställningar' ? '' : '<button data-titta="tillbaka" aria-label="Tillbaka">‹</button>'}<div>${over && over !== namn ? `<small>${esc(over)}</small>` : ''}<h4>${esc(namn)}</h4></div><b>Klar</b></div>`;
    if (s) { const kk = katFor(m, TITTA.sida); return huv(s.n, kk && kk.n) + visaSida(m, s); }
    if (k) return huv(k.n) + `<div class="v-grupp">${synligMedAvd(m, k).map(({ id: sid, avd }, i) => visaAvd(avd, !i) + visaNav(m.sidor[sid].c, m.sidor[sid].n, m.u.info ? m.sidor[sid].g.map(g => g.n).filter(Boolean).join(' · ') : '', `data-titta="sida" data-id="${esc(sid)}"`)).join('')}</div>`;
    const lista = katter.filter(x => synligaSidor(m, x).length), a = x => `data-titta="kat" data-id="${esc(x.i)}"`;
    return huv('Inställningar') + '<div class="v-falt">Sök inställningar</div>'
      + (m.u.oftast ? `<h5>Används oftast</h5><div class="v-chip">${['BAKGRUND', 'LADA', 'WIDGETAR', 'FLODE'].filter(x => !doltFor(x, VISA)).map(x => `<i>${esc(m.sidor[x].n)}</i>`).join('')}</div>` : '')
      + '<h5>Kategorier</h5>' + (m.u.stil === 'rutor'
        ? `<div class="v-rutor">${lista.map(x => `<button ${a(x)}>${ikon(x.c)}<span>${esc(x.n)}</span>${m.u.info && x.t ? `<small>${esc(x.t)}</small>` : ''}</button>`).join('')}</div>`
        : `<div class="v-grupp">${lista.map(x => visaNav(x.c, x.n, m.u.info ? x.t : '', a(x))).join('')}</div>`)
      + (m.u.snabbval ? `<h5>Snabbval</h5><div class="v-grupp">${['Färger efter bakgrunden', 'Notisprickar', 'Små vibrationer'].map(x => `<div class="v-rad"><span>${x}</span><i class="v-sw"></i></div>`).join('')}</div>` : '');
  }
  function ritaVisning(){
    VISA = VISA_VAL !== null && (!VISA_VAL || lasSyn().p.some(p => p.i === VISA_VAL)) ? VISA_VAL : lasSyn().e[galler(FORM)] || '';
    if (TITTA.sida && doltFor(TITTA.sida, VISA)) TITTA = { zon: TITTA.zon };
    const m = nu().m, ruta = vy.querySelector('#idVisning'), forra = ruta.querySelector('.v-skroll'), topp = forra ? forra.scrollTop : 0;
    const paneler = m.k.filter(k => k.p && synligaSidor(m, k).length);
    let inne;
    if (FORM === 'tablet' && TITTA.zon !== 'ovriga' && paneler.length) {
      const sidor = paneler.flatMap(k => synligaSidor(m, k)), vald = sidor.includes(TITTA.sida) ? TITTA.sida : sidor[0];
      inne = `<div class="v-panel"><div class="v-vanster"><h4>Tabletmode</h4><div class="v-lista">${paneler.map(k => `<h6>${esc(k.n)}</h6>${synligMedAvd(m, k).map(({ id: sid, avd }, i) => `${visaAvd(avd, !i)}<button class="${sid === vald ? 'on' : ''}" data-titta="sida" data-id="${esc(sid)}">${ikon(m.sidor[sid].c)}${esc(m.sidor[sid].n)}</button>`).join('')}`).join('')}</div>
        <button class="v-ovriga" data-titta="ovriga">Övriga inställningar ›</button></div><div class="v-hoger v-skroll"><h4>${esc(m.sidor[vald].n)}</h4>${visaSida(m, m.sidor[vald])}</div></div>`;
    } else inne = `<div class="v-skroll v-hel">${FORM === 'tablet' ? '<button class="v-till" data-titta="panel">‹ Till panelen</button>' : ''}${visaLauncher(m, m.k.filter(k => !k.p))}</div>`;
    ruta.innerHTML = `<label class="id-visasom"><span>Visa som</span><select data-visasom><option value="">Utan profil</option>${lasSyn().p.map(p => `<option value="${esc(p.i)}" ${p.i === VISA ? 'selected' : ''}>${esc(p.n)}</option>`).join('')}</select></label><div class="id-enhet ${FORM}">${inne}</div><p class="muted id-bildtext">Så blir ordningen på ${FORM === 'tablet' ? 'plattan' : 'mobilen'}. Tryck dig runt för att se sidorna. Färger och värden är exempel.</p>`;
    const s = ruta.querySelector('.v-skroll'); if (s) s.scrollTop = topp;
  }
  function titta(sid){ const k = katFor(nu().m, sid); TITTA = { sida: sid, zon: k && !k.p ? 'ovriga' : 'panel' }; ritaVisning(); const s = vy.querySelector('#idVisning .v-skroll'); if (s) s.scrollTop = 0; }

  // ---------- Dialog, meny ----------

  function dialog(titel, html, vid){
    const d = document.createElement('dialog');
    d.className = 'id-dialog';
    d.innerHTML = `<form method="dialog"><header><h2>${esc(titel)}</h2><button class="ibtn" value="" aria-label="Stäng">×</button></header>${html}</form>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d) d.close(); const b = e.target.closest('[data-val]'); if (b) { e.preventDefault(); d.close(); vid(b.dataset.val, d); } });
    d.querySelector('form').addEventListener('submit', e => { const f = d.querySelector('[data-falt]'); if (f && e.submitter && e.submitter.value === 'ok') vid(f.value.trim(), d); });
    d.showModal();
    return d;
  }
  const fraga = (titel, varde, vid) => { const d = dialog(titel, `<input data-falt value="${esc(varde)}" maxlength="60"><div class="row id-slut"><button class="primary pill" value="ok">Klar</button></div>`, v => { if (v) vid(v); }); const f = d.querySelector('[data-falt]'); f.focus(); f.select(); f.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); d.querySelector('[value="ok"]').click(); } }); };
  const valjIkon = vid => dialog('Välj ikon', `<div class="id-ikoner">${Object.keys(KAT.ikoner).map(n => `<button type="button" data-val="${n}" aria-label="${n.toLowerCase().replace(/_/g, ' ')}">${ikon(n, 'stor')}</button>`).join('')}</div>`, vid);
  function valjPlats(titel, val, vid){
    const d = dialog(titel, `<input type="search" placeholder="Sök plats" aria-label="Sök plats"><div class="id-platser">${val.map((v, i) => `<button type="button" data-val="${i}" class="${v.niva || ''}">${v.c ? ikon(v.c) : ''}<span>${esc(v.t)}</span></button>`).join('')}</div>`, i => vid(val[i].mal));
    d.querySelector('input').addEventListener('input', e => { const q = e.target.value.toLowerCase(); d.querySelectorAll('.id-platser button').forEach((b, i) => { b.hidden = !!q && !val[i].sok.toLowerCase().includes(q); }); });
  }
  function platser(m, slag){
    const ut = [];
    m.k.forEach(k => {
      const zon = FORM === 'tablet' ? (k.p ? 'Panelen › ' : 'Övriga › ') : '';
      ut.push({ t: slag === 'sida' || slag === 'avd' ? zon + k.n : 'Ny sida i ' + zon + k.n, c: k.c, mal: { kid: k.i }, sok: k.n, niva: 'kat' });
      if (slag !== 'sida') utanAvd(k.s).forEach(sid => {
        const s = m.sidor[sid];
        ut.push({ t: s.n, c: s.c, mal: { sid }, sok: k.n + ' ' + s.n, niva: 'sid' });
        if (slag === 'rad' || slag === 'avd') s.g.forEach((g, gi) => { if (g.n) ut.push({ t: g.n, mal: { sid, gi }, sok: k.n + ' ' + s.n + ' ' + g.n, niva: 'gru' }); });
      });
    });
    return ut;
  }

  function vad(el){
    const e = el.closest('[data-avd],[data-rad],[data-doldsida],[data-grupp],[data-sida],[data-kat]'); if (!e) return null;
    if (e.dataset.avd) return { slag: 'avd', id: e.dataset.avd, el: e };
    if (e.dataset.rad) return { slag: 'rad', id: e.dataset.rad, el: e };
    if (e.dataset.doldsida) return { slag: 'sida', id: e.dataset.doldsida, el: e };
    if (e.dataset.grupp) { const i = e.dataset.grupp.lastIndexOf('|'); return { slag: 'grupp', id: e.dataset.grupp.slice(0, i), gi: Number(e.dataset.grupp.slice(i + 1)), el: e }; }
    if (e.dataset.sida) return { slag: 'sida', id: e.dataset.sida, el: e };
    return { slag: 'kat', id: e.dataset.kat, el: e };
  }
  function flytta(m, v, mal){
    return v.slag === 'avd' ? flyttaAvd(m, v.id, mal) : v.slag === 'rad' ? flyttaRad(m, v.id, mal) : v.slag === 'grupp' ? flyttaGrupp(m, v.id, v.gi, mal) : v.slag === 'sida' ? flyttaSida(m, v.id, mal) : flyttaKat(m, v.id, mal);
  }
  const dolj = (m, v) => v.slag === 'avd' ? (lossaAvd(m, v.id), rensaAvd(m, [v.id])) : v.slag === 'rad' ? doljRad(m, v.id) : v.slag === 'sida' ? doljSida(m, v.id) : v.slag === 'kat' ? doljKat(m, v.id) : doljGrupp(m, m.sidor[v.id].g.splice(v.gi, 1)[0]);
  function doljGrupp(m, g){ m.d.push(...utanAvd(g.r)); rensaAvd(m, g.r); }
  /** Ett steg upp eller ner i sin egen lista. */
  function steg(m, v, d){
    const lista = v.slag === 'avd' ? listaMed(m, v.id) : v.slag === 'rad' ? varRad(m, v.id).g.r : v.slag === 'grupp' ? m.sidor[v.id].g : v.slag === 'sida' ? katFor(m, v.id).s : null;
    if (lista) { const i = v.slag === 'grupp' ? v.gi : lista.indexOf(v.id), j = i + d; if (j < 0 || j >= lista.length) return false; [lista[i], lista[j]] = [lista[j], lista[i]]; return; }
    const samma = m.k.filter(k => k.p === m.k.find(x => x.i === v.id).p), i = samma.findIndex(k => k.i === v.id), ref = samma[i + d];
    return ref ? flyttaKat(m, v.id, d < 0 ? { fore: ref.i } : { efter: ref.i }) : false;
  }
  let MENY = null, MENY_TID = 0;
  function stangMeny(){ if (MENY) { MENY.remove(); MENY = null; } }
  function meny(knapp, v){
    stangMeny();
    const m = nu().m, k = v.slag === 'kat' && m.k.find(x => x.i === v.id), s = v.slag === 'sida' && m.sidor[v.id];
    const synIds = v.slag === 'avd' ? [] : v.slag === 'kat' ? utanAvd(k.s) : v.slag === 'grupp' ? utanAvd(m.sidor[v.id].g[v.gi].r) : [v.id];
    const synNamn = k ? k.n + ', alla sidor' : s ? s.n : v.slag === 'grupp' ? m.sidor[v.id].g[v.gi].n || 'Gruppen' : v.slag === 'rad' ? RAD[v.id].n : '';
    const val = [
      synIds.length && ['Syns för …', () => synsFor(synIds.slice(), synNamn)],
      v.slag !== 'kat' && ['Flytta till …', () => valjPlats('Flytta till', platser(m, v.slag), mal => andra(m => flytta(m, v, mal)))],
      k && FORM === 'tablet' && [k.p ? 'Flytta till Övriga inställningar' : 'Flytta till panelen', () => andra(m => flyttaKat(m, v.id, { panel: !k.p }))],
      ['Flytta upp', () => andra(m => steg(m, v, -1))], ['Flytta ner', () => andra(m => steg(m, v, 1))],
      (s || v.slag === 'rad') && !nu().m.d.includes(v.id) && ['Avgränsare ovanför', () => nyAvdelare({ fore: v.id })],
      s && antalSida(s) && ['Lägg in i sidan …', () => valjPlats('Lägg in ' + s.n + ' i', platser(m, 'grupp').filter(p => p.mal.sid && p.mal.sid !== v.id), mal => andra(m => slaIhop(m, v.id, mal.sid)))],
      s && ['Byt namn', () => fraga('Sidans namn', s.n, n => andra(m => { m.sidor[v.id].n = n; }))],
      k && ['Ändra beskrivning', () => dialogText(k)],
      (s || k) && ['Byt ikon', () => valjIkon(n => andra(m => { (s ? m.sidor[v.id] : m.k.find(x => x.i === v.id)).c = n; }))],
      [v.slag === 'avd' || (k && !synIds.length) || (s && !SIDA[v.id] && !antalSida(s)) ? 'Ta bort' : 'Dölj', () => andra(m => { dolj(m, v); })],
    ].filter(Boolean);
    MENY = document.createElement('div'); MENY_TID = Date.now();
    MENY.className = 'id-meny'; MENY.setAttribute('role', 'menu');
    val.forEach(([t, f]) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('role', 'menuitem'); b.onclick = () => { stangMeny(); f(); }; MENY.appendChild(b); });
    document.body.appendChild(MENY);
    const r = knapp.getBoundingClientRect(), h = MENY.offsetHeight, b = MENY.offsetWidth;
    MENY.style.left = Math.max(8, Math.min(r.right - b, innerWidth - b - 8)) + 'px';
    MENY.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
    MENY.firstChild.focus({ preventScroll: true });
  }
  function dialogText(k){
    dialog('Beskrivning', `<input data-falt value="${esc(k.t)}" maxlength="120"><div class="row id-slut"><button class="primary pill" value="ok">Klar</button></div>`, v => andra(m => { m.k.find(x => x.i === k.i).t = v; })).querySelector('[data-falt]').focus();
  }
  document.addEventListener('pointerdown', e => { if (MENY && !MENY.contains(e.target)) stangMeny(); }, true);
  // Skrollen som kan följa direkt på trycket ska inte stänga menyn.
  addEventListener('scroll', () => { if (Date.now() - MENY_TID > 250) stangMeny(); }, { passive: true });
  document.addEventListener('keydown', e => {
    if (VIEW !== 'installningsdesign') return;
    if (e.key === 'Escape') { stangMeny(); if (DRAG) slappt(false); }
    if ((e.ctrlKey || e.metaKey) && !/INPUT|TEXTAREA/.test(e.target.tagName) && !document.querySelector('dialog[open]')) {
      const t = e.key.toLowerCase();
      if (t === 'z') { e.preventDefault(); e.shiftKey ? hoppa('fram', 'bak') : hoppa('bak', 'fram'); }
      if (t === 'y') { e.preventDefault(); hoppa('fram', 'bak'); }
    }
  });

  // ---------- Dra ----------

  let DRAG = null, linje = null, KLICKSTOPP = 0;
  vy.addEventListener('pointerdown', e => {
    if (e.button || DRAG || e.target.closest('input,.id-mer,.pill,.id-ny,.id-nygrupp,.id-sidospalt,.id-list')) return;
    // Med fingret drar man i greppet, så att sidan går att skrolla. Med mus går hela raden.
    if (e.pointerType !== 'mouse' && !e.target.closest('.id-grepp')) return;
    const v = vad(e.target); if (!v) return;
    DRAG = { v, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, igang: false, mal: null };
  });
  function borja(){
    const d = DRAG, r = d.v.el.getBoundingClientRect();
    d.igang = true;
    d.skugga = d.v.el.cloneNode(true);
    d.skugga.className += ' id-skugga'; d.skugga.style.width = r.width + 'px';
    d.dx = d.x0 - r.left; d.dy = Math.min(d.y0 - r.top, 60);
    linje = document.createElement('div'); linje.className = 'id-linje';
    document.body.append(d.skugga, linje);
    document.body.classList.add('id-drar'); vy.dataset.drar = d.v.slag;
    d.v.el.classList.add('id-dras');
    d.slinga = requestAnimationFrame(rulla);
  }
  function rulla(){
    if (!DRAG) return;
    // Överst börjar rullningen vid sidans list, nederst under rutan Dolda.
    const y = DRAG.y, tak = Math.max(80, vy.querySelector('.id-list').getBoundingClientRect().bottom) + 30, golv = innerHeight - 60;
    const fart = y < tak ? Math.max(-32, (y - tak) / 5) : y > golv ? Math.min(32, (y - golv) / 2) : 0;
    if (fart) { window.scrollBy(0, fart); sikta(); }
    DRAG.slinga = requestAnimationFrame(rulla);
  }
  function sikta(){
    const d = DRAG, el = document.elementFromPoint(d.x, d.y), t = d.v.slag;
    d.mal = null;
    let r = null, sort = '', text = '';
    const halva = x => { const b = x.getBoundingClientRect(); return d.y > b.top + b.height / 2; };
    const nara = s => el && el.closest(s);
    const stall = (e, lage, tt) => { r = e.getBoundingClientRect(); sort = lage; text = tt || ''; };
    if (el && vy.contains(el)) {
      const dolda = nara('[data-dolda]'), avd = nara('[data-avd]'), rad = nara('[data-rad]'), grupp = nara('[data-grupp]'), ny = nara('[data-nygrupp]'), sida = nara('[data-sida]'), kat = nara('[data-kat]'), zon = nara('[data-zon]');
      if (dolda) { d.mal = { dolj: true }; stall(dolda, 'ruta', t === 'avd' ? 'Ta bort' : 'Dölj'); }
      else if (avd && (t === 'avd' || (t === 'rad' && grupp) || (t === 'sida' && !grupp))) { const e = halva(avd); d.mal = e ? { efter: avd.dataset.avd } : { fore: avd.dataset.avd }; stall(avd, e ? 'under' : 'over'); }
      else if (t === 'avd' && sida && !rad && !grupp && !ny) { const e = halva(sida.querySelector('.id-shuv')); d.mal = e ? { efter: sida.dataset.sida } : { fore: sida.dataset.sida }; stall(sida, e ? 'under' : 'over'); }
      else if (t === 'rad' || t === 'avd') {
        if (rad) { const e = halva(rad); d.mal = e ? { efter: rad.dataset.rad } : { fore: rad.dataset.rad }; stall(rad, e ? 'under' : 'over'); }
        else if (ny) { d.mal = { sid: ny.dataset.nygrupp, ny: true }; stall(ny, 'ruta', t === 'avd' ? 'Sist på sidan' : 'Ny grupp'); }
        else if (grupp) { const g = vad(grupp); if (nara('.id-ghuv') && g.gi >= 0 && grupp.querySelector('[data-rad],[data-avd]')) { const f = grupp.querySelector('[data-rad],[data-avd]'); d.mal = { fore: f.dataset.rad || f.dataset.avd }; stall(f, 'over'); } else { d.mal = { sid: g.id, gi: g.gi }; stall(grupp, 'ruta'); } }
        else if (sida) { d.mal = { sid: sida.dataset.sida }; stall(sida, 'ruta', 'Sist på sidan'); }
        else if (kat) { d.mal = { kid: kat.dataset.kat }; stall(kat, 'ruta', t === 'avd' ? 'Sist i kategorin' : 'Ny sida här'); }
      } else if (t === 'grupp') {
        if (grupp) { const g = vad(grupp), e = halva(grupp); d.mal = { sid: g.id, gi: g.gi, efter: e }; stall(grupp, e ? 'under' : 'over'); }
        else if (sida) { d.mal = { sid: sida.dataset.sida }; stall(sida, 'ruta', 'Sist på sidan'); }
        else if (kat) { d.mal = { kid: kat.dataset.kat }; stall(kat, 'ruta', 'Ny sida här'); }
      } else if (t === 'sida') {
        if (sida) { const e = halva(sida.classList.contains('oppen') && !d.v.el.contains(sida) ? sida : sida.querySelector('.id-shuv')); d.mal = e ? { efter: sida.dataset.sida } : { fore: sida.dataset.sida }; stall(sida, e ? 'under' : 'over'); }
        else if (kat) { d.mal = { kid: kat.dataset.kat }; stall(kat, 'ruta'); }
      } else if (kat) { const e = halva(kat); d.mal = e ? { efter: kat.dataset.kat } : { fore: kat.dataset.kat }; stall(kat, e ? 'under' : 'over'); }
      else if (zon) { d.mal = { panel: zon.dataset.zon === 'panel' }; stall(zon, 'ruta'); }
      // Håll still över en stängd sida så öppnas den.
      const stangd = (t === 'rad' || t === 'grupp' || t === 'avd') && sida && !sida.classList.contains('oppen') ? sida.dataset.sida : null;
      if (stangd !== d.over) { d.over = stangd; clearTimeout(d.klocka); if (stangd) d.klocka = setTimeout(() => { if (!DRAG) return; OPPNA.add(stangd); ritaTavla(); markeraDragen(); sikta(); }, 600); }
    }
    linje.className = 'id-linje ' + (d.mal ? sort : 'hidden'); linje.dataset.text = text;
    if (r) Object.assign(linje.style, sort === 'ruta' ? { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }
      : { left: r.left + 'px', top: (sort === 'under' ? r.bottom : r.top) - 1.5 + 'px', width: r.width + 'px', height: '3px' });
  }
  function markeraDragen(){
    const v = DRAG.v, a = v.slag === 'grupp' ? ['grupp', v.id + '|' + v.gi] : [v.slag, v.id];
    const el = [...vy.querySelectorAll(`[data-${a[0]}]`)].find(x => x.dataset[a[0]] === a[1]);
    if (el) { el.classList.add('id-dras'); v.el = el; }
  }
  addEventListener('pointermove', e => {
    if (!DRAG || e.pointerId !== DRAG.id) return;
    DRAG.x = e.clientX; DRAG.y = e.clientY;
    if (!DRAG.igang) { if (Math.hypot(DRAG.x - DRAG.x0, DRAG.y - DRAG.y0) < 6) return; borja(); }
    e.preventDefault();
    DRAG.skugga.style.transform = `translate(${DRAG.x - DRAG.dx}px, ${DRAG.y - DRAG.dy}px)`;
    sikta();
  }, { passive: false });
  function slappt(ja){
    const d = DRAG; DRAG = null; if (!d) return;
    clearTimeout(d.klocka); cancelAnimationFrame(d.slinga);
    if (!d.igang) return;
    KLICKSTOPP = Date.now() + 50;
    d.skugga.remove(); linje.remove(); document.body.classList.remove('id-drar'); delete vy.dataset.drar; d.v.el.classList.remove('id-dras');
    if (ja && d.mal) andra(m => d.mal.dolj ? (m.d.includes(d.v.id) ? false : void dolj(m, d.v)) : flytta(m, d.v, d.mal)); else ritaTavla();
  }
  addEventListener('pointerup', e => { if (DRAG && e.pointerId === DRAG.id) slappt(true); });
  addEventListener('pointercancel', e => { if (DRAG && e.pointerId === DRAG.id) slappt(false); });
  vy.addEventListener('dragstart', e => e.preventDefault());

  // ---------- Klick ----------

  vy.addEventListener('change', e => {
    if ('profil' in e.target.dataset) return andraSyn(S => { if (e.target.value) S.e[e.target.dataset.profil] = e.target.value; else delete S.e[e.target.dataset.profil]; });
    if ('visasom' in e.target.dataset) { VISA_VAL = e.target.value; return ritaVisning(); }
    const n = e.target.dataset.namn, v = n && vad(e.target);
    if (n === 'grupp') andra(m => { m.sidor[v.id].g[v.gi].n = e.target.value.trim(); });
    if (n === 'avd') andra(m => { m.a[v.id] = e.target.value.trim(); });
    if (n === 'kat') andra(m => { m.k.find(k => k.i === v.id).n = e.target.value.trim() || m.k.find(k => k.i === v.id).n; });
    if (e.target.dataset.u) andra(m => { m.u[e.target.dataset.u] = e.target.checked; });
  });
  vy.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.namn) e.target.blur(); });
  vy.addEventListener('toggle', e => { if (e.target.matches('[data-dolda]')) DOLDA_OPPEN = e.target.open; if (e.target.matches('.id-profiler')) PROFIL_OPPEN = e.target.open; }, true);
  vy.addEventListener('click', e => {
    if (Date.now() < KLICKSTOPP) return e.preventDefault();
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.form) { FORM = b.dataset.form; TITTA = {}; VISA_VAL = null; return rita(); }
    if (b.dataset.stil) return andra(m => { m.u.stil = b.dataset.stil; });
    if (b.dataset.titta) return titta2(b);
    switch (b.dataset.gor) {
      case 'vik': { const id = vad(b).id; if (OPPNA.has(id)) OPPNA.delete(id); else { OPPNA.add(id); titta(id); } return ritaTavla(); }
      case 'allt': if (OPPNA.size) OPPNA.clear(); else Object.keys(nu().m.sidor).forEach(s => OPPNA.add(s)); return ritaTavla();
      case 'meny': return meny(b, vad(b));
      case 'nygrupp': { const sid = b.parentNode.dataset.nygrupp; return fraga('Gruppens rubrik', '', n => andra(m => { m.sidor[sid].g.push({ n, r: [] }); })); }
      case 'nyavd': { const ny = b.closest('[data-nygrupp]'); return nyAvdelare(ny ? { sid: ny.dataset.nygrupp } : { kid: vad(b).id }); }
      case 'nysida': { const kid = vad(b).id; return fraga('Sidans namn', '', n => andra(m => { nySida(m, kid, n); })); }
      case 'nykat': return fraga('Kategorins namn', '', n => andra(m => { m.k.push({ i: nyttId(), n, t: '', c: 'LISTA', p: false, s: [] }); }));
      case 'profil': return profilVal(b.dataset.id);
      case 'nyprofil': return fraga('Profilens namn', '', n => andraSyn(S => { S.p.push({ i: nyttId(), n: n.slice(0, 40) }); }));
      case 'visaigen': return andra(m => visaIgen(m, b.dataset.id));
      case 'angra': return hoppa('bak', 'fram');
      case 'gorom': return hoppa('fram', 'bak');
      case 'aterstall': return aterstall();
      case 'spara': return spara();
      case 'visning': vy.classList.toggle('id-visar'); b.textContent = vy.classList.contains('id-visar') ? 'Möblera' : 'Förhandsvisa'; window.scrollTo(0, 0); return ritaTavla();
    }
  });
  function titta2(b){
    const t = b.dataset.titta, id = b.dataset.id;
    if (t === 'sida') TITTA = { sida: id, zon: TITTA.zon };
    else if (t === 'kat') { const s = synligaSidor(nu().m, nu().m.k.find(k => k.i === id)); TITTA = s.length === 1 ? { sida: s[0], zon: TITTA.zon } : { kat: id, zon: TITTA.zon }; }
    else if (t === 'ovriga') TITTA = { zon: 'ovriga' };
    else if (t === 'panel') TITTA = {};
    else { const k = TITTA.sida && katFor(nu().m, TITTA.sida); TITTA = k && synligaSidor(nu().m, k).length > 1 ? { kat: k.i, zon: TITTA.zon } : { zon: TITTA.zon }; }
    ritaVisning(); const s = vy.querySelector('#idVisning .v-skroll'); if (s) s.scrollTop = 0;
  }
  function aterstall(){
    const id = galler(FORM), l = nu();
    const val = [['sparat', 'Till det senast sparade'], ['standard', 'Till launcherns vanliga ordning']];
    if (id) val.push(['folj', 'Samma som ' + alla(FORM)]);
    dialog('Återställ ' + gallerNamn(FORM, id), `<p class="muted">Går att ångra. Enheten ändras först när du trycker på Spara.</p><div class="id-platser">${val.map(([v, t]) => `<button type="button" data-val="${v}"><span>${esc(t)}</span></button>`).join('')}</div>`, v => {
      const D = DESIGNER(), egen = D[enhetNyckel(FORM, id)];
      l.bak.push(JSON.stringify({ m: l.m, folj: l.folj })); l.fram = [];
      l.m = v === 'standard' ? standard(FORM) : las(v === 'folj' ? D[FORM] : egen || D[FORM], FORM);
      l.folj = !!id && (v === 'folj' || (v === 'sparat' && !egen));
      sparaUtkast(); rita();
    });
  }

  // ---------- Spara ----------

  async function spara(){
    const lista = osparade(); if (!(lista.length || synOsparad()) || SAVING) return;
    SAVING = true; ritaList();
    const klara = [];
    try {
      for (const n of lista) {
        const i = n.indexOf(':'), form = n.slice(0, i), id = n.slice(i + 1), l = LAGEN[n], text = resultat(l, form, id);
        const r = await api('adminOp', { op: 'setSettingsDesign', form, device: id, design: JSON.parse(text) });
        if (!r.settingsDesigns) throw new Error('Servern är för gammal, publicera backend först');
        DATA.settingsDesigns = r.settingsDesigns;
        const egen = DESIGNER()[enhetNyckel(form, id)];
        l.bas = text; l.at = (egen && egen.at) || 0; store.del(utkastId(n));
        klara.push(gallerNamn(form, id));
        // Enheter som följer den gemensamma designen ska visa den nya.
        if (!id) Object.keys(LAGEN).forEach(x => { if (x !== n && x.startsWith(form + ':') && LAGEN[x].folj) delete LAGEN[x]; });
      }
      if (synOsparad()) {
        const text = synText(SYN), r = await api('adminOp', { op: 'setSettingsVisibility', visibility: Object.assign({}, SYN, { g: synGrupper() }) });
        if (!r.settingsVisibility) throw new Error('Publicera backend först');
        DATA.settingsVisibility = r.settingsVisibility;
        SYN_BAS = text; SYN_AT = r.settingsVisibility.at || 0; store.del(utkastId('profiler'));
        klara.push('profilerna');
      }
      toast('Sparat för ' + klara.join(' och ') + '. Ändringen kommer vid nästa synk.');
    } catch (e) {
      toast((klara.length ? 'Sparat för ' + klara.join(' och ') + ', men resten gick inte: ' : 'Kunde inte spara: ') + (e.message || 'okänt fel'), true);
      if (e.loggedOut) showLogin();
    }
    SAVING = false; rita();
  }

  // ---------- Kopplingen till sidan ----------

  /** Anropas av render(): nya data från servern. Osparat arbete ligger kvar. */
  window.idRefresh = () => {
    const o = new Set(osparade());
    Object.keys(LAGEN).forEach(n => { if (!o.has(n)) delete LAGEN[n]; });
    if (!synOsparad()) SYN = null;
    if (VIEW === 'installningsdesign' && !DRAG && !vy.contains(document.activeElement && document.activeElement.dataset.namn ? document.activeElement : null)) rita();
  };
  window.idVisa = v => { document.body.classList.toggle('id-lage', v === 'installningsdesign'); stangMeny(); if (v === 'installningsdesign') { vackUtkast(); rita(); } };
  // Osparat arbete i båda flikarna ska synas och följa med när man trycker på Spara.
  const vackUtkast = () => lasSyn() && Object.keys(FORMER).forEach(f => [''].concat(enheter(f).map(p => p.id)).forEach(id => { if (store.get(utkastId(nyckel(f, id)))) lage(f, id); }));
  let bredd = 0;
  addEventListener('resize', () => { if (VIEW === 'installningsdesign' && innerWidth !== bredd && vy.firstChild && !DRAG) { bredd = innerWidth; ritaTavla(); } });
  window.idTest = { las, skriv, standard, RAD, SIDA };
})();
