/* GK Launcher – förhandsvisning.
 * En interaktiv webbkopia av launchern (appens ui/HomeScreen.kt, AppDrawerSheet.kt, AppMenu.kt,
 * PageOverview.kt, PageTransition.kt och theme/Theme.kt). Mått i dp som i appen.
 * Läser admin-sidans tillstånd (S, LAYOUTS, SHARED, EDITS, PHONES, DATA, THUMBS) inklusive osparade
 * ändringar, och telefonens senaste säkerhetskopia för hemskärmar, docka, widgetar och rörelse.
 * Det man ändrar inne i telefonen (flytta appar, lägga till skärmar) sparas inte.
 * NÄR APPEN ÄNDRAS: uppdatera motsvarande del här och höj PAGE_VERSION + ?v= i index.html.
 */
(function () {
'use strict';

const W = 360, H = 780, ST = 28, NAV = 24;
let OPEN_Y = 96;   // app 0.9.71: drawerTopNoBg när lådan saknar bakgrund
const CATS = [['FAVORITER', 'Favoriter'], ['JOBB', 'Jobb'], ['OVRIGA', 'Övriga']];

// ---------- Teman (theme/Theme.kt) ----------
const argb = h => { const a = parseInt(h.slice(0, 2), 16) / 255, r = parseInt(h.slice(2, 4), 16), g = parseInt(h.slice(4, 6), 16), b = parseInt(h.slice(6, 8), 16); return { r, g, b, a }; };
const THEMES = {
  glas: { name:'Glas', bg:'linear-gradient(180deg,#0D4A5A 0%,#06222B 40%,#020A0E 100%)',
    card:'12FFFFFF', cardBorder:'38FFFFFF', cardRadius:24, sheet:'8C0E1E24', sheetBorder:'38FFFFFF', sheetRadius:28,
    field:'14FFFFFF', iconRadius:16, tabSelectedFill:'2E5FD0C8', tabSelectedBorder:'FF5FD0C8', tabSelectedText:'FFFFFFFF',
    tabBorder:'29FFFFFF', tabRadius:18, text:'FFFFFFFF', textSecondary:'FFB9CDD2', accent:'FF5FD0C8', onAccent:'FF04181D', surface:'FF14272E', blur:true, defTr:70 },
  grafit: { name:'Grafit', bg:'#16181A',
    card:'FF212427', cardBorder:'FF363B40', cardRadius:12, sheet:'FF1C1F22', sheetBorder:'FF363B40', sheetRadius:12,
    field:'FF212427', iconRadius:10, tabSelectedFill:'FF2A2E32', tabSelectedBorder:'FF5A6168', tabSelectedText:'FFE6E8EA',
    tabBorder:'FF363B40', tabRadius:8, text:'FFE6E8EA', textSecondary:'FF9AA1A6', accent:'FFA9C7D0', onAccent:'FF16181A', surface:'FF212427', blur:false, defTr:0 },
  jessi: { name:'Jessis tema', bg:'radial-gradient(ellipse 80% 45% at 20% 15%,rgba(124,58,237,.75),transparent),radial-gradient(ellipse 75% 45% at 90% 35%,rgba(197,97,214,.6),transparent),radial-gradient(ellipse 90% 45% at 40% 85%,rgba(91,75,214,.6),transparent),#150A2B',
    card:'1AE6D4FF', cardBorder:'47DCC4FF', cardRadius:24, sheet:'991C1033', sheetBorder:'47DCC4FF', sheetRadius:28,
    field:'1FE6D4FF', iconRadius:16, tabSelectedFill:'38C9A6FF', tabSelectedBorder:'FFC9A6FF', tabSelectedText:'FFFFFFFF',
    tabBorder:'33DCC4FF', tabRadius:18, text:'FFFFFFFF', textSecondary:'FFD3C5E8', accent:'FFC9A6FF', onAccent:'FF1F0F38', surface:'FF24173A', blur:true, defTr:70 },
};
const css = (c, mul) => `rgba(${c.r},${c.g},${c.b},${+(Math.max(0, Math.min(1, c.a * (mul == null ? 1 : mul)))).toFixed(3)})`;
// App 0.9.39 Glasglans: svag vit diagonal reflex + mjukt ljussken som följer lutningen (här musen, --sx/--sy på skärmen).
function sheenBg(){
  const ui = PV.m && PV.m.ui; if (!ui || !ui.sheenOn || !ui.sheenStrength) return '';
  const k = ui.sheenStrength / 100;
  return `linear-gradient(135deg, rgba(255,255,255,${(0.16 * k).toFixed(3)}) 0%, rgba(255,255,255,0) 38%), radial-gradient(circle at var(--sx,30%) var(--sy,12%), rgba(255,255,255,${(0.14 * k).toFixed(3)}), rgba(255,255,255,0) 55%), `;
}
function hexColor(h){ h = String(h).replace('#', ''); if (h.length === 6) h = 'FF' + h; return argb(h.toUpperCase()); }

const ENUMS = {
  homeTransition: [['GLID','Glid'],['TONA','Tona'],['DJUP','Djup'],['STAPEL','Stapel'],['KUB','Kub'],['KARUSELL','Karusell'],['ROTERA','Rotera'],['ZOOM','Zoom']],
  swipeAnimation: [['GLID','Glid'],['TONA','Tona'],['SKALA','Skala'],['DJUP','Djup'],['INGEN','Ingen']],
  appOpenAnimation: [['SKALA','Väx ur ikonen'],['BALLONG','Ikonen växer'],['AVSLOJA','Avslöja från ikonen'],['SYSTEM','Systemets'],['INGEN','Ingen']],
  returnAnimation: [['EKO','Eko (strimmor)'],['ZOOMA','Zooma in'],['TONA','Tona in'],['GLID','Glid upp'],['INGEN','Ingen']],
  swipeDown: [['SOK','Snabbsök'],['NOTISER','Öppna notiser'],['INGEN','Ingenting']],
  background: [['TEMA','Temats bakgrund'],['BAKGRUNDSBILD','Bakgrundsbild'],['LEVANDE','Levande bakgrund']],
};
const SPEEDS = [0.5, 0.75, 1, 1.5, 2];
const PV_ACCENTS = [[null,'Temats'],['#5FD0C8','Turkos'],['#7FB3FF','Blå'],['#B69CFF','Lila'],['#FF9E7A','Korall'],['#E8C468','Guld'],['#8BD88B','Grön']];

// ---------- Tillstånd ----------
const PV = {
  wedit: false, wmoved: {}, anOpenK: null, chargeLevel: 40,   // widgetredigering från webben: på/av och ändrade positioner (id → "x,y,w,h,page")
  shownOnly: new Set(),   // provade värden som bara visas (temats egna värden), skickas inte
  phone: null,          // vald telefon (id) eller '' = delad layout
  backups: {},          // telefon-id → { loading, data, error, meta }
  tryUi: {},            // provade inställningar (bara i previewn)
  m: null,              // modellen som visas
  sig: '',              // ändras när admin-datan ändras → bygg om modellen
  pos: 0,               // hemskärmsläge (sida + bråkdel)
  stackIdx: {},          // widgetstapel → visad widget
  dockSwipe: {},         // telefon-id → { dockpaket: svep-appens paket }
  sheetY: H,            // lådans läge
  tabPos: 0,            // lådans flikläge
  query: '',
  collapsed: new Set(),
  overlay: null,        // 'menu' | 'folder' | 'overview' | 'launch' | 'shade' | 'settings'
  anims: {},
  built: false,
  launchRet: 1,
};
window.PV_STATE = PV;

// ---------- Hjälpare ----------
function E(tag, cls, style, html){ const e = document.createElement(tag); if (cls) e.className = cls; if (style) e.style.cssText = style; if (html != null) e.innerHTML = html; return e; }
function hash(s){ let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
function bez(x1, y1, x2, y2){
  return function (t) {
    let lo = 0, hi = 1, x;
    for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; x = 3*(1-m)*(1-m)*m*x1 + 3*(1-m)*m*m*x2 + m*m*m; if (x < t) lo = m; else hi = m; }
    const m = (lo + hi) / 2; return 3*(1-m)*(1-m)*m*y1 + 3*(1-m)*m*m*y2 + m*m*m;
  };
}
const FOS = bez(0.4, 0, 0.2, 1);
function animate(name, from, to, ms, fn, done, ease){
  cancelAnimationFrame(PV.anims[name]);
  if (ms <= 0 || from === to) { fn(to); if (done) done(); return; }
  const t0 = performance.now();
  const step = now => {
    const p = Math.min(1, (now - t0) / ms);
    fn(from + (to - from) * (ease || FOS)(p));
    if (p < 1) PV.anims[name] = requestAnimationFrame(step); else { delete PV.anims[name]; if (done) done(); }
  };
  PV.anims[name] = requestAnimationFrame(step);
}
function stopAnim(name){ cancelAnimationFrame(PV.anims[name]); delete PV.anims[name]; }

// Ikonfärger för vanliga appar, annars en färg ur paketnamnet.
const BRAND = {
  'com.whatsapp':'#25D366', 'com.spotify.music':'#1DB954', 'com.google.android.youtube':'#FF0000', 'com.google.android.gm':'#EA4335',
  'com.android.chrome':'#4285F4', 'com.google.android.apps.maps':'#34A853', 'com.facebook.katana':'#1877F2', 'com.instagram.android':'#E1306C',
  'com.google.android.dialer':'#1A73E8', 'com.samsung.android.dialer':'#2DB34A', 'com.google.android.apps.messaging':'#1A73E8', 'com.samsung.android.messaging':'#3E91FF',
  'com.sec.android.app.camera':'#5B5B5B', 'com.google.android.GoogleCamera':'#5B5B5B', 'com.google.android.calendar':'#4285F4', 'com.microsoft.teams':'#5B5FC7',
  'com.microsoft.office.outlook':'#0078D4', 'com.google.android.apps.photos':'#FBBC04', 'com.netflix.mediaclient':'#E50914', 'se.bankid.mobilebankid':'#235971',
  'com.swish.android':'#E8484F', 'se.grutek.launcher':'#5FD0C8', 'com.android.settings':'#607D8B', 'com.sec.android.app.myfiles':'#F2A33A',
};
function iconColor(pkg){
  if (BRAND[pkg]) return BRAND[pkg];
  const h = hash(pkg) % 360; return `hsl(${h},55%,45%)`;
}

// ---------- Modell ----------
function prefsOf(backup){
  // Säkerhetskopians prefs: { nyckel: { t, v } }. Kopian kan ligga i olika nivåer beroende på hur den hämtades.
  let d = backup; for (let i = 0; i < 4 && d && !d.prefs; i++) d = d.data;
  const p = (d && d.prefs) || {};
  const out = {}; Object.keys(p).forEach(k => out[k] = p[k] && typeof p[k] === 'object' && 'v' in p[k] ? p[k].v : p[k]);
  return out;
}
const lines = s => String(s || '').split('\n').filter(x => x.trim());
const pkgOfKey = k => String(k).split('/')[0].split('#')[0];
function profOfKey(k, workHashes){ const h = String(k).split('#')[1]; return h && workHashes.has(h) ? 'work' : 'personal'; }

function currentPhone(){
  // Bredvid inställningarna visas telefonen som inställningarna gäller.
  const scoped = VIEW === 'mobil' && window.mobScopeId ? window.mobScopeId() : VIEW === 'utseende' ? LOOK : '';
  if (scoped && phone(scoped)) return scoped;
  if (PV.phone === null) PV.phone = (PHONES[0] && PHONES[0].id) || '';
  if (PV.phone && !phone(PV.phone)) PV.phone = (PHONES[0] && PHONES[0].id) || '';
  return PV.phone;
}

function effectiveTheme(id){
  const own = id ? phonePref(id, 'theme') : null;
  const t = own || SHARED.theme;
  return t ? Object.assign(themeDefaults(t.themeId), t, { grid: Object.assign(themeDefaults().grid, t.grid || {}) }) : null;
}
function effectiveWall(id){ return (id && phonePref(id, 'wallpaper')) || SHARED.wallpaper || null; }

// Widget-id → temafält för positionen. Negativa id (inbyggda widgetar) blir w_n1 osv.
function wKey(id){ return 'w_' + (Number(id) < 0 ? 'n' + (-Number(id)) : String(id).replace(/[^0-9a-zA-Z_]/g, '')); }
function buildModel(){
  const id = currentPhone();
  const bk = id && PV.backups[id] && PV.backups[id].data;
  const P = prefsOf(bk);
  const hasP = Object.keys(P).length > 0;

  // Utseende: webbens tema går före telefonens eget, provade värden går före allt.
  const web = effectiveTheme(id);
  const rawWeb = (id && phonePref(id, 'theme')) || SHARED.theme || {};
  const W_ = k => k.split('.').reduce((x, p) => x == null ? undefined : x[p], rawWeb);
  const themeId = (web && web.themeId) || P.theme || 'glas';
  const ad = themeDefaults(themeId);
  const pAcc = P.accent != null ? '#' + (Number(P.accent) >>> 0).toString(16).padStart(8, '0').slice(2).toUpperCase() : null;
  const ui = {
    themeId,
    // Senast ändrad styr: fält som webben inte har satt visar telefonens egna värden (kopian), sedan standard.
    accent: 'accent' in rawWeb ? rawWeb.accent : pAcc,
    transparency: W_('transparency') ?? P[themeId + '.transparency'] ?? ad.transparency,
    blurDp: W_('blurDp') ?? P[themeId + '.blur_dp'] ?? ad.blurDp,
    fadeTop: W_('fadeTop') ?? P[themeId + '.fade_top'] ?? ad.fadeTop,
    fadeTopStrength: W_('fadeTopStrength') ?? P[themeId + '.fade_top_strength'] ?? ad.fadeTopStrength,
    fadeBottom: W_('fadeBottom') ?? P[themeId + '.fade_bottom'] ?? ad.fadeBottom,
    fadeBottomStrength: W_('fadeBottomStrength') ?? P[themeId + '.fade_bottom_strength'] ?? ad.fadeBottomStrength,
    textScale: W_('textScale') ?? P.text_scale ?? 1,
    iconScale: W_('iconScale') ?? P.icon_scale ?? 1,
    homeCols: W_('grid.homeCols') ?? P.home_cols ?? 4, homeRows: W_('grid.homeRows') ?? P.home_rows ?? 5,
    drawerCols: W_('grid.drawerCols') ?? P.drawer_cols ?? 4, drawerRows: W_('grid.drawerRows') ?? P.drawer_rows ?? 6,
    homeLabels: W_('grid.homeLabels') ?? P.home_labels ?? false, drawerLabels: W_('grid.drawerLabels') ?? P.drawer_labels ?? true,
    homeTransition: (W_('homeTransition') || P.home_transition || 'GLID').toUpperCase(),
    swipeAnimation: (W_('swipeAnimation') || P.swipe_anim || 'GLID').toUpperCase(),
    appOpenAnimation: (W_('appOpenAnimation') || P.app_open_anim || 'SKALA').toUpperCase(),
    returnAnimation: (W_('returnAnimation') || P.return_anim || 'EKO').toUpperCase(),
    animationSpeed: W_('animationSpeed') ?? P.anim_speed ?? 1, swipeDown: (W_('swipeDown') || P.swipe_down || 'SOK').toUpperCase(),
    // App 0.9.39: fjädrande rörelser, glasglans och snabbsök.
    springOn: W_('springOn') ?? P.spring_on ?? true, springBounce: W_('springBounce') ?? P.spring_bounce ?? 50,
    sheenOn: W_('sheenOn') ?? P.sheen_on ?? true, sheenStrength: W_('sheenStrength') ?? P.sheen_strength ?? 40,
    // App 0.9.44: inställningsvyn, mappar och widgetstaplar.
    settingsTint: W_('settingsTint') ?? null, settingsIconSize: W_('settingsIconSize') ?? 26, settingsTextWhite: W_('settingsTextWhite') ?? true,
    folderPreviewDensity: W_('folderPreviewDensity') ?? 100, folderGapDp: W_('folderGapDp') ?? 18, folderMaxHeight: W_('folderMaxHeight') ?? 80, folderShadow: W_('folderShadow') ?? 50,
    widgetWebEdit: W_('widgetWebEdit') ?? true, widgetWebSnap: (W_('widgetWebSnap') || 'fin').toLowerCase(),
    stackTransition: (W_('stackTransition') || 'same').toUpperCase(), widgetSwipeGuardMs: W_('widgetSwipeGuardMs') ?? 700,
    // App 0.9.47 Mitt Flöde: panel från vänster på första sidan.
    // App 0.9.61: Victron VRM + Tibber i flödet, sol- och elpriswidget. Tokens visas aldrig här.
    vrmOn: W_('vrmOn') ?? true, vrmSolar: W_('vrmSolar') ?? true, vrmBattery: W_('vrmBattery') ?? true, vrmLoad: W_('vrmLoad') ?? true, vrmYield: W_('vrmYield') ?? true, vrmGrid: W_('vrmGrid') ?? true,
    feedColumns: Number(W_('feedColumns') ?? 2), feedTextSize: W_('feedTextSize') ?? 85, feedIconStyle: (W_('feedIconStyle') || 'linje').toLowerCase(),
    feedExpand: W_('feedExpand') ?? true, feedCollapsible: W_('feedCollapsible') ?? true, feedCollapsed: W_('feedCollapsed') ?? '', feedAnalysisOnly: W_('feedAnalysisOnly') ?? true, smhiOn: W_('smhiOn') ?? true, smhiMessages: W_('smhiMessages') ?? false, smhiInterval: W_('smhiInterval') ?? 15, feedWidgetsOn: W_('feedWidgetsOn') ?? true, feedWidgetsFirst: W_('feedWidgetsFirst') ?? false, feedVrmGroup: W_('feedVrmGroup') ?? true, feedWidgetHandle: W_('feedWidgetHandle') ?? true, feedWidgetStep: W_('feedWidgetStep') ?? 20, feedTibberGroup: W_('feedTibberGroup') ?? true, feedDetailOpacity: W_('feedDetailOpacity') ?? 96, feedDetailBlur: W_('feedDetailBlur') ?? 14,
    vrmAnalysis: W_('vrmAnalysis') ?? true, tibberAnalysis: W_('tibberAnalysis') ?? true,
    vrmFirst: W_('vrmFirst') ?? true, vrmInterval: W_('vrmInterval') ?? 5,
    tibberOn: W_('tibberOn') ?? true, tibberQuarter: W_('tibberQuarter') ?? true, tibberPrice: W_('tibberPrice') ?? true, tibberCheap: W_('tibberCheap') ?? true, tibberUsage: W_('tibberUsage') ?? true, tibberMonth: W_('tibberMonth') ?? true, tibberInterval: W_('tibberInterval') ?? 15,
    solarAnim: W_('solarAnim') ?? true, solarShowMax: W_('solarShowMax') ?? true, solarShowGrid: W_('solarShowGrid') ?? true, solarShowUsage: W_('solarShowUsage') ?? true, tibberAnim: W_('tibberAnim') ?? true,
    overtidOn: W_('overtidOn') ?? true, overtidWidget: W_('overtidWidget') ?? true, overtidStamp: W_('overtidStamp') ?? true, overtidRound: Number(W_('overtidRound') ?? 1), overtidSync: W_('overtidSync') ?? true, overtidStart: Number(W_('overtidStart') ?? 420), overtidEnd: Number(W_('overtidEnd') ?? 960), overtidLunch: Number(W_('overtidLunch') ?? 60),
    energyAnim: W_('energyAnim') ?? true, elTipHours: Number(W_('elTipHours') ?? 3), elTipAvoid: W_('elTipAvoid') ?? true, elTipBattery: W_('elTipBattery') ?? true, elTipAnim: W_('elTipAnim') ?? true, elTextBelow: Number(W_('elTextBelow') ?? 200), elTextRareDays: Number(W_('elTextRareDays') ?? 3), elTextCheapPct: Number(W_('elTextCheapPct') ?? 50), elTextWarn: W_('elTextWarn') ?? true, elTextSuggest: W_('elTextSuggest') ?? 'Passa på att tvätta.', elTextSize: Number(W_('elTextSize') ?? 17), elTextWind: W_('elTextWind') ?? true, elTextWindMs: Number(W_('elTextWindMs') ?? 9), elTextMaxTips: Number(W_('elTextMaxTips') ?? 2), elTextSun: W_('elTextSun') ?? true, elTextSunHours: Number(W_('elTextSunHours') ?? 4), elTextSunMinTemp: Number(W_('elTextSunMinTemp') ?? 5), elTextCal: W_('elTextCal') ?? true, elTextCalMin: Number(W_('elTextCalMin') ?? 60), elTextAurora: W_('elTextAurora') ?? true, elTextAuroraKp: Number(W_('elTextAuroraKp') ?? 4), elTextSnow: W_('elTextSnow') ?? true, widgetAdaptive: W_('widgetAdaptive') ?? true, widgetAdaptiveAt: W_('widgetAdaptiveAt') ?? 100, energyShowSolar: W_('energyShowSolar') ?? true, energyShowGrid: W_('energyShowGrid') ?? true, energyShowCost: W_('energyShowCost') ?? true, energyShowForecast: W_('energyShowForecast') ?? true,
    // App 0.9.59: mest använda appar ovanför dockan.
    recentOn: W_('recentOn') ?? true, recentCount: Number(W_('recentCount') ?? 6), recentZoneDp: W_('recentZoneDp') ?? 80,
    // App 0.9.56: övergångar (tydlighet + mjukhet).
    transOn: W_('transOn') ?? true, transStrength: W_('transStrength') ?? 60, transSoftness: W_('transSoftness') ?? 60,
    // App 0.9.54: rörelseeffekter.
    sharedOn: W_('sharedOn') ?? true, sharedStrength: W_('sharedStrength') ?? 60,
    cascadeOn: W_('cascadeOn') ?? true, cascadeDelay: W_('cascadeDelay') ?? 30, cascadeRise: W_('cascadeRise') ?? 16,
    depthOn: W_('depthOn') ?? true, depthStrength: W_('depthStrength') ?? 50,
    parallaxOn: W_('parallaxOn') ?? true, parallaxStrength: W_('parallaxStrength') ?? 40,
    elasticOn: W_('elasticOn') ?? true, elasticStrength: W_('elasticStrength') ?? 50,
    clockAnim: (W_('clockAnim') || 'rulla').toLowerCase(), clockAnimMs: W_('clockAnimMs') ?? 450,
    lightOn: W_('lightOn') ?? true, lightStrength: W_('lightStrength') ?? 40, lightSize: W_('lightSize') ?? 140,
    unlockOn: W_('unlockOn') ?? true, unlockStrength: W_('unlockStrength') ?? 50,
    // App 0.9.51–0.9.53: popup-widgetar och automatisk synk.
    popupOn: W_('popupOn') ?? true, popupWidth: W_('popupWidth') ?? 90, popupHeight: W_('popupHeight') ?? 200,
    popupAnimation: (W_('popupAnimation') || 'vaxa').toLowerCase(), popupGesture: (W_('popupGesture') || 'svep').toLowerCase(), autoSync: W_('autoSync') ?? true,
    feedOn: W_('feedOn') ?? true, feedDim: W_('feedDim') ?? 60, feedGradient: W_('feedGradient') ?? true, feedDimRight: W_('feedDimRight') ?? 0, feedGradientWidth: W_('feedGradientWidth') ?? 100, feedTitle: W_('feedTitle') || 'Mitt Flöde',
    dotStyle: (W_('dotStyle') || P.dot_style || 'antal').toLowerCase(), dotSize: W_('dotSize') ?? P.dot_size ?? 100,
    chargeGlow: W_('chargeGlow') ?? P.charge_glow ?? true, chargeGlowHeight: W_('chargeGlowHeight') ?? P.charge_glow_height ?? 80,
    chargeGlowIntensity: W_('chargeGlowIntensity') ?? P.charge_glow_intensity ?? 70, chargeGlowSeconds: W_('chargeGlowSeconds') ?? P.charge_glow_seconds ?? 6,
    chargeGlowAlways: W_('chargeGlowAlways') ?? true, chargeColorByLevel: W_('chargeColorByLevel') ?? true, chargeBgFollow: W_('chargeBgFollow') ?? true, chargeBgStrength: W_('chargeBgStrength') ?? 100, chargeInfo: W_('chargeInfo') ?? true, chargeInfoAmps: W_('chargeInfoAmps') ?? true, chargeInfoWatts: W_('chargeInfoWatts') ?? false, chargeInfoTemp: W_('chargeInfoTemp') ?? true, chargeInfoEta: W_('chargeInfoEta') ?? true, chargeInfoAlways: W_('chargeInfoAlways') ?? false, chargeInfoColor: W_('chargeInfoColor') ?? true, chargeInfoSize: W_('chargeInfoSize') ?? 100, chargeGlowIdle: W_('chargeGlowIdle') ?? 45, recentFlash: W_('recentFlash') ?? 70,
    searchContacts: W_('searchContacts') ?? P.search_contacts ?? true, searchSensitivity: W_('searchSensitivity') ?? P.search_sensitivity ?? 5,
    blur: W_('blur') ?? P.blur ?? true,
    // Dockans kort (app 0.9.11): ingen | webb | lada. Låda dras då upp ur dockans kort.
    dockStyle: (W_('dockStyle') || P.dock_style || 'ingen').toLowerCase(), dockOpacity: W_('dockOpacity') ?? P.dock_opacity ?? 95, dockBlurDp: W_('dockBlurDp') ?? P.dock_blur_dp ?? 20,
    drawerColor: W_('drawerColor') || null, drawerTransparency: W_('drawerTransparency') ?? null,
    drawerBg: W_('drawerBg') ?? true, drawerGradColor: W_('drawerGradColor') || '#000000', drawerGradBottom: W_('drawerGradBottom') ?? 80, drawerGradTop: W_('drawerGradTop') ?? 0, drawerTopNoBg: W_('drawerTopNoBg') ?? 44,
    folderColor: W_('folderColor') || null, folderTransparency: W_('folderTransparency') ?? null,
    folderShape: (W_('folderShape') || 'rundad').toLowerCase(), folderPreview: (W_('folderPreview') || 'fyra').toLowerCase(), folderColumns: W_('folderColumns') ?? null, folderBlurDp: W_('folderBlurDp') ?? P.folder_blur_dp ?? 0,
    notificationDots: W_('notificationDots') ?? P.notification_dots ?? true,
    weatherPlace: W_('weatherPlace') || P.weather_place || 'Väddö', weatherLat: W_('weatherLat') ?? P.weather_lat ?? 59.98, weatherLon: W_('weatherLon') ?? P.weather_lon ?? 18.85,
    liveBgStrength: W_('liveBgStrength') ?? P.live_bg_strength ?? 18, liveBgHue: W_('liveBgHue') ?? P.live_bg_hue ?? 0, liveBgSpeed: W_('liveBgSpeed') ?? P.live_bg_speed ?? 3,
    background: (W_('background') || P.background || (effectiveWall(id) ? 'BAKGRUNDSBILD' : 'TEMA')).toUpperCase(),
  };
  const webCtl = !!web;

  // Appar: admin-sidans layout för telefonen (med osparade ändringar).
  const layout = (id && LAYOUTS[id]) || LAYOUTS[''] || { apps:[], folders:[] };
  const installed = id ? DEVICES.filter(d => d.device === id) : DEVICES;
  const inst = new Set(installed.map(d => d.package + '|' + d.profile));
  const instPkgs = new Set(installed.map(d => d.package));
  const nameOf = {}; installed.forEach(d => { if (!nameOf[d.package]) nameOf[d.package] = d.name; });
  const tabOf = t => { const s = String(t || '').toLowerCase(); return s.startsWith('fav') ? 'FAVORITER' : s.startsWith('jobb') ? 'JOBB' : s.startsWith('öv') || s.startsWith('ov') ? 'OVRIGA' : null; };
  const apps = [];
  layout.apps.forEach(a => {
    if (installed.length && !(inst.has(a.package + '|' + a.profile) || (a.profile === 'any' && instPkgs.has(a.package)))) return;
    const profile = a.profile === 'work' ? 'work' : 'personal';
    const key = a.package + '|' + profile;
    if (apps.some(x => x.key === key)) return;
    apps.push({ key, pkg:a.package, profile, label:a.name || nameOf[a.package] || a.package.split('.').pop(),
      tab: tabOf(a.tab) || (profile === 'work' ? 'JOBB' : 'OVRIGA'), dock: a.dock || null, hidden: !!a.hidden,
      group: a.group || null, folder: a.folder || null });
  });
  // Exempelappar om inget finns än.
  if (!apps.length) ['Telefon','Meddelanden','Kamera','Chrome','Gmail','Kartor','Spotify','YouTube','Kalender','Foton','WhatsApp','Inställningar']
    .forEach((n, i) => apps.push({ key:'demo' + i, pkg:'demo.' + n.toLowerCase(), profile:'personal', label:n, tab: i < 4 ? 'FAVORITER' : 'OVRIGA', dock: i < 5 ? i + 1 : null, hidden:false, group:null, folder:null }));
  apps.sort((a, b) => a.label.localeCompare(b.label, 'sv'));
  const byPkg = {}; apps.forEach(a => { if (!byPkg[a.pkg] || a.profile === 'personal') byPkg[a.pkg] = a; });
  const fromKeys = list => lines(list).map(k => byPkg[pkgOfKey(k)]).filter(Boolean);

  // Dockan: admin-sidans dockplatser, annars telefonens egen.
  // App 0.9.23: fasta platser (theme.dockSlots 3–7). Admin-sidans dock-nummer = plats 1..n, tomma platser blir luft.
  const nSlots = Math.max(3, Math.min(7, W_('dockSlots') ?? P.dock_slots ?? 5));
  const dock = Array(nSlots).fill(null);
  // App 0.9.26: dockmappar ("dockfolder:<id>" på en plats, data i prefs dock_folders).
  let dfs = []; try { dfs = typeof P.dock_folders === 'string' ? JSON.parse(P.dock_folders || '[]') : (P.dock_folders || []); } catch (_) {}
  const dfolder = id => { const f = dfs.find(x => String(x.id) === String(id)); return f ? { key:'dockfolder:' + f.id, pkg:'dockfolder:' + f.id, dfolder:true, id:f.id, label:f.name || 'Mapp', apps:(f.apps || []).map(k => byPkg[pkgOfKey(k)]).filter(Boolean) } : null; };
  const dockItem = k => String(k).startsWith('dockfolder:') ? dfolder(String(k).slice(11)) : byPkg[pkgOfKey(k)];
  // App 0.9.27: icon_override "invisible" = osynlig ikon som går att trycka på.
  let ov = {}; try { ov = typeof P.icon_override === 'string' ? (P.icon_override.trim().startsWith('{') ? JSON.parse(P.icon_override) : Object.fromEntries(lines(P.icon_override).map(l => l.split('=')))) : (P.icon_override || {}); } catch (_) {}
  const invisible = new Set(Object.keys(ov).filter(k => String(ov[k]).trim() === 'invisible').map(k => k.startsWith('dockfolder:') ? k : pkgOfKey(k)));
  const fill = list => list.forEach((a, i) => { const at = a && a.slot != null ? a.slot : i; if (a && at < nSlots && !dock[at]) dock[at] = a; });
  const fromAdmin = apps.filter(a => a.dock);
  if (fromAdmin.length) fromAdmin.forEach(a => { const at = a.dock - 1; if (at >= 0 && at < nSlots && !dock[at]) dock[at] = a; });
  else if (typeof phoneDockFor === 'function' && phoneDockFor(id)) fill(phoneDockFor(id).dock.map(d => { const it = String(d.package).startsWith('dockfolder:') ? dfolder(String(d.package).slice(11)) : byPkg[d.package]; return it && Object.assign(it, { slot: d.slot != null ? d.slot : null }); }));
  if (!dock.some(Boolean)) fill(lines(P.dock).map(dockItem));
  if (!dock.some(Boolean) && !hasP) fill(apps.slice(0, Math.min(5, nSlots)));
  // App 0.9.17: svep upp på en dockikon öppnar en annan app. Från telefonens rapport, ändras bara i previewn.
  const pdk = typeof phoneDockFor === 'function' && phoneDockFor(id);
  const sw = PV.dockSwipe[id || ''] = PV.dockSwipe[id || ''] || {};
  if (pdk && !sw.__seeded) { pdk.dock.forEach(d => { if (d.swipe && d.swipe.package && !(d.package in sw)) sw[d.package] = d.swipe.package; }); sw.__seeded = true; }
  dock.filter(Boolean).forEach(a => { if (invisible.has(a.pkg)) a.invisible = true; a.swipe = sw[a.pkg] ? byPkg[sw[a.pkg]] || null : null; });
  const home = fromKeys(P.home);
  let widgets = []; try { widgets = JSON.parse(P.widgets || '[]'); } catch (_) {}
  if (!hasP) widgets = [{ id:1, kind:'weather', x:0, y:0, w:4, h:1.25, page:0, stack:1 }, { id:2, x:0, y:0, w:4, h:1.25, page:0, stack:1, demo:true, title:'Kalender', sub:'Inga fler händelser i dag' }];
  // Previewn: "Visa exempel" lägger sol- och elpriswidgeten på en extra sida (sparas aldrig).
  if (PV.energyDemo && !widgets.some(w => w.kind === 'solar' || w.kind === 'tibber' || w.kind === 'energy' || w.kind === 'eltips' || w.kind === 'eltext' || /analysis$/.test(w.kind || ''))) {
    const pg = Math.max(P.home_pages || 1, ...widgets.map(w => (w.page || 0) + 1), 1);
    widgets.push({ id:'demo-solar', kind:'solar', x:0, y:0, w:4, h:2, page:pg, demo:true }, { id:'demo-tibber', kind:'tibber', x:0, y:2.25, w:4, h:2, page:pg, demo:true }, { id:'demo-energy', kind:'energy', x:0, y:0, w:4, h:2.25, page:pg + 1, demo:true }, { id:'demo-vrman', kind:'vrmanalysis', x:0, y:0, w:4, h:2.75, page:pg + 2, demo:true }, { id:'demo-tibman', kind:'tibberanalysis', x:0, y:0, w:4, h:2.75, page:pg + 3, demo:true }, { id:'demo-eltips', kind:'eltips', x:0, y:0, w:4, h:1.75, page:pg + 4, demo:true }, { id:'demo-eltips2', kind:'eltips', x:0, y:1.9, w:4, h:3.1, page:pg + 4, demo:true }, { id:'demo-eltext', kind:'eltext', x:0, y:0.5, w:4, h:2, page:pg + 5, demo:true });
  }
  const pages = Math.max(P.home_pages || 1, ...widgets.map(w => (w.page || 0) + 1), 1);
  const homeIndex = Math.min(P.home_index || 0, pages - 1);
  const folders = (layout.folders || []).map((f, i) => ({ name:f.name, tab: tabOf(f.tab) || 'FAVORITER', order: f.order || i + 1, color: f.color || null, hidden: !!f.hidden }));

  // App 0.9.19: klockan är en widget (kind "clock", negativt id), inlagd en gång där den satt.
  if (!widgets.some(w => w.kind === 'clock')) widgets.push({ id:-1, kind:'clock', x:0, y:2.1, w:ui.homeCols, h:1.75, page:homeIndex, padding:0 });
  // Widgetpositioner från webben (telefonens tema, fält w_<id> = "x,y,w,h,page"): ligger ovanpå kopians.
  const phTheme = (id && phonePref(id, 'theme')) || {};
  widgets.forEach(w => { const v = phTheme[wKey(w.id)]; if (typeof v !== 'string') return;
    const [x, y, ww, hh, pg] = v.split(',').map(Number); if ([x, y, ww, hh].some(n => !isFinite(n))) return;
    Object.assign(w, { x, y, w:ww, h:hh }); if (isFinite(pg)) w.page = pg; });
  apps.forEach(a => { if (invisible.has(a.pkg)) a.invisible = true; });
  return { id, ui: Object.assign({}, ui, VIEW === 'preview' ? PV.tryUi : {}), baseUi: ui, webCtl, apps, dock, home, widgets, pages, homeIndex, folders, hasBackup: hasP, P };
}

function theme(){
  const ui = PV.m.ui;
  const b = THEMES[ui.themeId] || THEMES.glas;
  const T = {}; Object.keys(b).forEach(k => T[k] = typeof b[k] === 'string' && /^[0-9A-F]{8}$/.test(b[k]) ? argb(b[k]) : b[k]);
  if (ui.accent) { T.accent = hexColor(ui.accent); T.tabSelectedBorder = T.accent; }
  const factor = (1 - ui.transparency / 100) / Math.max(0.05, 1 - b.defTr / 100);
  T.card = Object.assign({}, T.card, { a: Math.max(0, Math.min(1, T.card.a * factor)) });
  const dFactor = ui.drawerTransparency != null ? (1 - ui.drawerTransparency / 100) / Math.max(0.05, 1 - b.defTr / 100) : factor;
  const dc = ui.drawerColor ? hexColor(ui.drawerColor) : T.sheet;
  T.sheet = { r:dc.r, g:dc.g, b:dc.b, a: Math.max(0.1, Math.min(1, T.sheet.a * dFactor)) };
  const fFactor = ui.folderTransparency != null ? (1 - ui.folderTransparency / 100) / Math.max(0.05, 1 - b.defTr / 100) : factor;
  const fc = ui.folderColor ? hexColor(ui.folderColor) : argb(b.card);
  T.folder = { r:fc.r, g:fc.g, b:fc.b, a: Math.max(0, Math.min(1, argb(b.card).a * fFactor)) };
  T.dockCard = ui.dockStyle === 'webb' || ui.dockStyle === 'lada';
  if (T.dockCard) {
    const da = T.sheet.a;   // Niklas 2026-12-12: lådans genomskinlighet styr även dockkortet (ett reglage)
    T.sheet = ui.dockStyle === 'webb' ? { r:0x16, g:0x16, b:0x17, a:da } : Object.assign({}, T.sheet, { a:da });
    if (ui.dockStyle === 'webb') T.sheetBorder = { r:0x2A, g:0x2A, b:0x2D, a:1 };
  }
  // App 0.9.71: lådan utan bakgrund = inget kort, ingen kant, ingen glans, bara en toning fäst vid skärmen.
  T.noBg = ui.drawerBg === false;
  OPEN_Y = T.noBg ? Math.max(24, Math.min(160, Number(ui.drawerTopNoBg) || 44)) : 96;
  if (T.noBg) { const gc = hexColor(ui.drawerGradColor || '#000000'), bt = (ui.drawerGradBottom ?? 80) / 100, tp = (ui.drawerGradTop ?? 0) / 100;
    T.drawerGrad = `linear-gradient(to bottom, ${css(gc, tp)} 0%, ${css(gc, 0)} 28%, ${css(gc, 0)} 38%, ${css(gc, bt)} 100%)`; }
  T.blurPx = T.dockCard ? ui.dockBlurDp : ui.blurDp;
  T.blurOn = ui.blur && T.blurPx > 0;
  T.ts = ui.textScale; T.is = ui.iconScale; T.speed = ui.animationSpeed || 1;
  return T;
}

// ---------- Mått (samma formler som appen) ----------
function iconSizeFor(cellH, cellW, labels, is){
  const labelH = labels ? 24 : 0;
  const raw = Math.min(cellH - labelH - 8, cellW * 0.72, 64) * is;
  return Math.max(28, Math.min(raw, Math.max(28, Math.min(cellH - labelH - 4, cellW - 8))));
}

// ---------- Rendering ----------
let root, scr, T;
function appIcon(a, size, opts){
  opts = opts || {};
  const el = E('div', 'pv-app');
  el.dataset.app = a.key;
  if (opts.where) el.dataset.where = opts.where;
  if (a.dfolder) {
    // Dockmapp: kortfärg, 1dp kant, de fyra första apparna i 2×2 (app 0.9.40: 46 % av ikonen, 1 dp mellanrum).
    const mini = size * 0.46, gap = 1;
    const box = E('div', 'pv-ic', `width:${size}px;height:${size}px;border-radius:${T.iconRadius * size / 54}px;background:${css(Object.assign({}, T.card, { a:Math.max(0.35, T.card.a) }))};border:1px solid ${css(T.cardBorder)};display:grid;grid-template-columns:${mini}px ${mini}px;gap:${gap}px;place-content:center`);
    a.apps.slice(0, 4).forEach(x => box.appendChild(E('div', '', `width:${mini}px;height:${mini}px;border-radius:${T.iconRadius * mini / 54}px;background:${iconColor(x.pkg)}`)));
    if (a.invisible) box.style.opacity = 0;
    el.appendChild(box); return el;
  }
  const ic = E('div', 'pv-ic', `width:${size}px;height:${size}px;border-radius:${T.iconRadius * size / 54}px;background:${iconColor(a.pkg)};font-size:${size * 0.42}px`, `<span>${esc((a.label || '?').trim().charAt(0).toUpperCase())}</span>`);
  if (a.profile === 'work') ic.insertAdjacentHTML('beforeend', `<b style="position:absolute;right:${size*.06}px;bottom:${size*.06}px;width:${size*.3}px;height:${size*.3}px;border-radius:50%;background:#1a73e8;border:2px solid #fff;z-index:2;font-size:${size*.17}px;display:grid;place-items:center">💼</b>`);
  if (PV.m.ui.notificationDots && NOTIF.has(a.pkg)) {
    // App 0.9.41: dotStyle prick | antal (rund bricka i accentfärg, antal i onAccent, max 99+), dotSize 50..150 %.
    const ui = PV.m.ui, k = (ui.dotSize || 100) / 100, w = E('div', 'pv-icw'); w.appendChild(ic);
    if (ui.dotStyle === 'antal') {
      const n = notifCount(a.pkg), t = n > 99 ? '99+' : String(n), d = Math.max(14, size * 0.32) * k;
      w.insertAdjacentHTML('beforeend', `<b class="pv-ndot" style="min-width:${d}px;height:${d}px;padding:0 ${d * 0.22}px;border-radius:${d / 2}px;background:${css(T.accent)};color:${css(T.onAccent)};font-size:${d * 0.62}px;font-weight:700;line-height:${d}px;text-align:center;top:${-d * 0.25}px;right:${-d * 0.25}px">${t}</b>`);
    } else { const d = Math.max(9, Math.min(14, size * 0.22)) * k; w.insertAdjacentHTML('beforeend', `<b class="pv-ndot" style="width:${d}px;height:${d}px;background:${css(T.accent)};border:1.5px solid rgba(0,0,0,.55)"></b>`); }
    el.appendChild(w);
  }
  else el.appendChild(ic);
  if (a.invisible) ic.style.opacity = 0;
  if (opts.label) el.appendChild(E('div', 'pv-lbl', `font-size:${12 * T.ts}px;color:${css(T.text)};max-width:${size + 24}px`, esc(a.label)));
  return el;
}

// App 0.9.54 ljus under fingret: ett accentfärgat sken följer fingret (musen) medan man håller/drar.
function fingerLight(p){
  const ui = PV.m.ui; let el = document.getElementById('pvLight');
  if (!p || !ui.lightOn || !ui.lightStrength) { if (el) { el.style.opacity = 0; } return; }
  if (!el) { el = E('div', 'pv-light'); el.id = 'pvLight'; scr.appendChild(el); }
  const s = ui.lightSize;
  el.style.width = el.style.height = s + 'px';
  el.style.background = `radial-gradient(circle, ${css(T.accent, 0.55 * ui.lightStrength / 100)}, transparent 70%)`;
  el.style.transform = `translate(${p.x - s / 2}px, ${p.y - s / 2}px)`; el.style.opacity = 1;
}
// App 0.9.54 upplåsning: ikoner och widgetar glider upp. Testa-knappen visar det.
window.pvUnlock = () => {
  if (!scr || !PV.m) return; const ui = PV.m.ui; if (PV.sheetY < H) openSheet(false); if (PV.overlay) closeOverlay();
  const k = ui.unlockOn ? ui.unlockStrength / 100 : 0;
  const els = Array.from(scr.querySelectorAll('#pvPager .pv-page:not([style*="hidden"]) .pv-app, #pvPager .pv-page:not([style*="hidden"]) .pv-widget, #pvPager .pv-page:not([style*="hidden"]) .pv-stack, #pvDockRow > *'));
  els.forEach(e => { const y = e.getBoundingClientRect().top; e.animate([{ opacity:0, transform:`translateY(${(40 + 80 * k).toFixed(0)}px) scale(${(1 - 0.08 * k).toFixed(3)})` }, { opacity:1, transform:'none' }], { duration:(420 + 300 * k) / T.speed, delay:Math.max(0, (H - y) * 0.15 * k) / T.speed, easing:'cubic-bezier(.2,.8,.2,1)', fill:'backwards' }); });
};

// App 0.9.39: ikonen trycks ihop (upp till 14 %) och studsar tillbaka.
function pressIcon(el, down){
  const ui = PV.m.ui, ic = el && el.querySelector('.pv-ic'); if (!ic || !ui.springOn) return;
  const b = ui.springBounce / 100;
  if (down) { ic.style.transition = 'transform .12s ease-out'; ic.style.transform = `scale(${(1 - 0.14 * Math.max(0.3, b)).toFixed(3)})`; }
  else { ic.style.transition = `transform ${(0.28 + 0.25 * b).toFixed(2)}s cubic-bezier(.3,${(1 + 1.4 * b).toFixed(2)},.5,1)`; ic.style.transform = ''; }
}
function findItem(key){ return PV.m.apps.find(x => x.key === key) || PV.m.dock.find(x => x && x.key === key); }
function openDockFolder(df, anchor){
  const ui = PV.m.ui, D = drawerMetrics(), cols = Math.min(4, Math.max(2, df.apps.length));
  const fBlur = ui.blur && ui.folderBlurDp > 0 ? ui.folderBlurDp : 0;
  const box = E('div', 'pv-folder', `background:${sheenBg()}${css(T.surface, 0.94)};border:1px solid ${css(T.sheetBorder)};border-radius:${T.cardRadius}px;top:220px;color:${css(T.text)};${fBlur ? `backdrop-filter:blur(${fBlur}px);-webkit-backdrop-filter:blur(${fBlur}px);` : ''}`);
  box.innerHTML = `<div class="ttl" style="font-size:${18*T.ts}px">${esc(df.label)}</div>`;
  const g = E('div', '', `display:grid;grid-template-columns:repeat(${cols},1fr);gap:10px 0`);
  df.apps.forEach(a => { const ic = appIcon(a, D.size, { label:true }); ic.addEventListener('click', () => { closeOverlay(); launch(a, null); }); g.appendChild(ic); });
  if (!df.apps.length) g.appendChild(E('div', '', `color:${css(T.textSecondary)}`, 'Tom mapp'));
  box.appendChild(g);
  openOverlay('folder', box, { dim:0.45 });
}

function homeLayout(){
  const m = PV.m, ui = m.ui;
  const dockH = m.dock.length ? 54 * T.is + 4 + (T.dockCard ? 14 : 0) : 0;   // +14dp luft upptill i dockans kort
  const dotsH = 6;   // app 0.9.24: inga sidprickar, 6dp luft ovanför dockan
  const bottom = NAV + 16 + dockH;
  const pagerTop = ST, pagerH = H - ST - bottom - dotsH;
  const cell = (W - 24) / ui.homeCols;
  return { dockH, dotsH, bottom, pagerTop, pagerH, cell };
}
// Där lådan börjar när den dras upp: dockans överkant om dockan har kort, annars skärmens nederkant.
function closedY(){ return T && T.dockCard && PV.m && PV.m.dock.length ? H - homeLayout().bottom : H; }

function renderAll(){
  if (!scr) return;
  T = theme();
  const m = PV.m, ui = m.ui;
  scr.innerHTML = '';
  scr.style.fontSize = (14 * T.ts) + 'px';
  scr.style.color = css(T.text);

  // Bakgrund
  const bg = E('div', 'pv-bg');
  const wall = effectiveWall(m.id);
  let wid = null;
  if (wall) {
    if (wall.mode === 'schedule' && (wall.schedule || []).length) {
      const now = new Date(), hm = now.getHours() * 60 + now.getMinutes();
      const s = wall.schedule.slice().sort((a, b) => a.from.localeCompare(b.from));
      const toMin = x => { const p = String(x).split(':'); return +p[0] * 60 + +(p[1] || 0); };
      wid = (s.filter(x => toMin(x.from) <= hm).pop() || s[s.length - 1]).fileId;
    } else wid = wall.fileId;
  }
  if (ui.background === 'BAKGRUNDSBILD' && wid && THUMBS[wid]) bg.style.backgroundImage = `url(${THUMBS[wid]})`;
  else if (ui.background === 'BAKGRUNDSBILD') bg.style.background = '#101418';
  else if (ui.background === 'LEVANDE') {
    // App 0.9.28 "Levande blå": gradient + radiell glöd, färgtonen vrids ±strength° med perioden 240 s / speed.
    bg.style.background = `radial-gradient(circle ${W * 0.75}px at 95% 12%, rgba(14,84,112,.55), rgba(14,84,112,0)), linear-gradient(#083042 0%, #0A3E53 12%, #072D3D 30%, #051C26 45%, #030F16 60%, #020A0E 100%)`;
    bg.style.setProperty('--hue', (ui.liveBgStrength || 0) + 'deg');
    bg.style.setProperty('--base', (ui.liveBgHue || 0) + 'deg');   // app 0.9.29: färgförskjutning från blått
    bg.style.animation = `pvLiveHue ${240 / Math.max(1, ui.liveBgSpeed) / 2}s ease-in-out infinite alternate`;
  }
  else bg.style.background = T.bg;
  scr.appendChild(bg);
  if (ui.fadeTop) scr.appendChild(E('div', 'pv-fadeT', `background:linear-gradient(rgba(0,0,0,${ui.fadeTopStrength / 100}),transparent)`));
  if (ui.fadeBottom) scr.appendChild(E('div', 'pv-fadeB', `background:linear-gradient(transparent,rgba(0,0,0,${ui.fadeBottomStrength / 100}))`));

  // Hemskärmen
  const L = homeLayout();
  const home = E('div', 'pv-home'); home.id = 'pvHome';
  const pager = E('div', 'pv-pager', `top:${L.pagerTop}px;height:${L.pagerH}px`); pager.id = 'pvPager';
  for (let p = 0; p < m.pages; p++) pager.appendChild(renderPage(p, L));
  home.appendChild(pager);
  if (m.dock.length && T.dockCard) {
    home.appendChild(E('div', 'pv-dockcard', `top:${H - L.bottom}px;background:${css(T.sheet)};border:1px solid ${css(T.sheetBorder)};border-bottom:0;border-radius:${T.sheetRadius}px ${T.sheetRadius}px 0 0`));
  }
  if (m.dock.length) {
    const dock = E('div', 'pv-dock', `bottom:${NAV + 16}px;height:${L.dockH}px;padding-bottom:4px;padding-top:${T.dockCard ? 14 : 0}px;box-sizing:border-box`);
    m.dock.forEach(a => { if (!a) { dock.appendChild(E('div', 'pv-dockgap', `width:${54 * T.is}px;height:${54 * T.is}px`)); return; }
      const ic = appIcon(a, 54 * T.is, { where:'dock' }); ic.style.padding = '0'; ic.style.position = 'relative';
      dock.appendChild(ic); });
    dock.id = 'pvDockRow';
    home.appendChild(dock);
  }
  scr.appendChild(home);
  if (ui.feedOn) scr.appendChild(renderFeed());

  scr.appendChild(E('div', 'pv-dim')).id = 'pvDim';
  const sheet = renderSheet(); scr.appendChild(sheet);
  // App 0.9.13: med dockkort följer en kopia av dockikonerna med lådkortet upp och tonar ut.
  if (m.dock.length && T.dockCard) {
    const ghost = E('div', 'pv-dock', `top:0;height:${L.dockH}px;padding-bottom:4px;padding-top:14px;box-sizing:border-box;z-index:6;pointer-events:none;display:none;transform-origin:50% 0`);
    ghost.id = 'pvDockGhost';
    m.dock.forEach(a => { if (!a) { ghost.appendChild(E('div', 'pv-dockgap', `width:${54 * T.is}px;height:${54 * T.is}px`)); return; } const ic = appIcon(a, 54 * T.is); ic.style.padding = '0'; ghost.appendChild(ic); });
    scr.appendChild(ghost);
  }

  const st = E('div', 'pv-status', `color:${css(T.text)}`, `<span id="pvStTime"></span><span class="r">▾ ▴ <span>📶</span> <span>🔋 ${esc(batteryText())}</span></span>`);
  scr.appendChild(st);
  scr.appendChild(E('div', 'pv-navbar', '', '<i></i>'));
  const layer = E('div', 'pv-layer', 'pointer-events:none'); layer.id = 'pvLayer'; scr.appendChild(layer);

  tickClock();
  PV.pos = Math.max(0, Math.min(m.pages - 1, PV.pos));
  setPos(PV.pos);
  setSheet(PV.sheetY);
  setTab(PV.tabPos);
}

function batteryText(){ const p = PV.m.id && phone(PV.m.id); const b = p && p.status && p.status.battery; return b != null ? b + ' %' : '82 %'; }

const LIVE_HUES = [[0,'Blå'],[-25,'Turkos'],[-60,'Grön'],[60,'Indigo'],[80,'Lila'],[130,'Rosa'],[165,'Röd'],[-165,'Orange']];
// ---------- Väder (app 0.9.19, Open-Meteo) ----------
const WMO = c => c === 0 ? ['☀️','Klart'] : c <= 2 ? ['🌤️','Lätt molnighet'] : c === 3 ? ['☁️','Mulet'] : c <= 48 ? ['🌫️','Dimma'] : c <= 57 ? ['🌦️','Duggregn'] : c <= 67 ? ['🌧️','Regn'] : c <= 77 ? ['🌨️','Snö'] : c <= 82 ? ['🌧️','Regnskurar'] : c <= 86 ? ['🌨️','Snöbyar'] : ['⛈️','Åska'];
function weatherHtml(){
  const ui = PV.m.ui, wx = PV.weather && PV.weather.key === ui.weatherLat + ',' + ui.weatherLon ? PV.weather : null;
  const [emo, desc] = wx ? WMO(wx.code) : ['⛅', 'Hämtar väder…'];
  const t = wx ? Math.round(wx.temp) + '°' : '–°', mm = wx ? ` · ${Math.round(wx.max)}°/${Math.round(wx.min)}°` : '';
  return `<div class="wx"><span class="e" style="font-size:${30*T.ts}px">${emo}</span><span class="t" style="font-size:${28*T.ts}px">${t}</span></div><div class="s" style="font-size:${12*T.ts}px;color:${css(T.textSecondary)}">${esc(ui.weatherPlace)} · ${esc(desc)}${mm}</div>`;
}
function loadWeather(){
  const ui = PV.m.ui, key = ui.weatherLat + ',' + ui.weatherLon;
  if (PV.weatherLoading === key || (PV.weather && PV.weather.key === key)) return;
  PV.weatherLoading = key;
  fetch(`https://api.open-meteo.com/v1/forecast?latitude=${ui.weatherLat}&longitude=${ui.weatherLon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`)
    .then(r => r.json()).then(d => {
      PV.weather = { key, temp:d.current.temperature_2m, code:d.current.weather_code, max:d.daily.temperature_2m_max[0], min:d.daily.temperature_2m_min[0] };
      document.querySelectorAll('#pvPager .pv-weather').forEach(e => (e.querySelector('.pv-wmain') || e).innerHTML = weatherHtml());
    }).catch(() => {}).finally(() => { PV.weatherLoading = null; });
}

// Notisprickar (app 0.9.18): previewn har inga riktiga notiser, så några vanliga appar får en prick.
const NOTIF_COUNTS = { 'com.whatsapp':3, 'com.google.android.gm':128, 'com.google.android.apps.messaging':1, 'com.microsoft.teams':7 };
function notifCount(pkg){ return NOTIF_COUNTS[pkg] || (pkg.length % 9) + 1; }
const NOTIF = new Set(['com.whatsapp','com.google.android.gm','com.google.android.apps.messaging','com.samsung.android.messaging','com.microsoft.teams','com.microsoft.office.outlook','com.facebook.katana','com.instagram.android']);
// Snabbåtgärder (app 0.9.18): exempel för vanliga appar, telefonen visar appens riktiga genvägar.
const SHORTCUTS = {
  'com.android.chrome':['Ny flik','Ny inkognitoflik'], 'com.whatsapp':['Ny chatt','Kamera'], 'com.google.android.gm':['Skriv'],
  'com.spotify.music':['Sök','Ditt bibliotek'], 'com.google.android.apps.maps':['Hem','Jobb'], 'com.google.android.dialer':['Ny kontakt'],
  'com.google.android.youtube':['Sök','Prenumerationer'], 'com.google.android.calendar':['Ny händelse'], 'com.google.android.apps.messaging':['Ny konversation'],
};

function makeWidget(w, L){
    const pad = w.padding != null ? w.padding : 4;
    const el = E('div', 'pv-widget', `left:${12 + L.cell * w.x + pad}px;top:${16 + L.cell * w.y + pad}px;width:${L.cell * w.w - pad * 2}px;height:${L.cell * w.h - pad * 2}px;
      background:${css(T.card)};border:1px solid ${css(T.cardBorder)};border-radius:${T.cardRadius}px;${T.blurOn && T.card.a < 1 ? 'backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);' : ''}`);
    el.dataset.widget = w.id;
    // App 0.9.69: större widget = mer innehåll. Extra visas när höjden når basen × widgetAdaptiveAt/100 + 70 dp.
    const hpx = L.cell * w.h - pad * 2, wpx = L.cell * w.w - pad * 2, ad = adaptBase(w.kind, hpx);
    if (ad) { const r = adaptWidget(el, w, wpx, hpx, ad); if (r) return r; }
    if (w.kind === 'clock') {
      el.style.background = 'none'; el.style.border = '0'; el.style.backdropFilter = el.style.webkitBackdropFilter = '';
      const wd = L.cell * w.w, ht = L.cell * w.h, ts = Math.min(ht * 0.62, wd * 0.36);
      el.classList.add('pv-clock'); el.style.color = css(T.text); el.dataset.kind = 'clock';
      el.innerHTML = `<div class="pv-time" style="font-size:${ts}px;line-height:1.05">--:--</div><div class="pv-date" style="font-size:${ts * 0.21}px">&nbsp;</div>`;
      return el;
    }
    if (w.kind === 'solar') { el.dataset.kind = 'solar'; el.innerHTML = solarHtml(L.cell * w.w - pad * 2, L.cell * w.h - pad * 2); return el; }
    if (w.kind === 'vrmanalysis' || w.kind === 'tibberanalysis') { el.dataset.kind = w.kind; el.innerHTML = analysisWidgetHtml(w.kind, hpx); return el; }
    if (w.kind === 'energy') { el.dataset.kind = 'energy'; el.innerHTML = energyHtml(L.cell * w.w - pad * 2, L.cell * w.h - pad * 2); if (PV.m.ui.energyAnim) countUp(el); return el; }
    if (w.kind === 'eltext') {   // app 0.9.73: bara text, inget kort; inget tips = syns inte alls
      el.style.background = 'none'; el.style.border = '0'; el.style.backdropFilter = el.style.webkitBackdropFilter = ''; el.dataset.kind = 'eltext';
      el.innerHTML = eltextHtml(); return el; }
    if (w.kind === 'eltips') { el.dataset.kind = 'eltips'; el.innerHTML = eltipsHtml(L.cell * w.w - pad * 2, L.cell * w.h - pad * 2); return el; }
    if (w.kind === 'tibber') { el.dataset.kind = 'tibber'; el.innerHTML = tibberHtml(L.cell * w.w - pad * 2, L.cell * w.h - pad * 2); return el; }
    if (w.kind === 'weather') {
      el.classList.add('pv-weather'); el.dataset.kind = 'weather';
      el.innerHTML = weatherHtml();
      loadWeather(); return el;
    }
    el.innerHTML = w.demo ? (w.title ? `<div class="t" style="font-size:${15*T.ts}px">${esc(w.title)}</div><div class="s" style="font-size:${12*T.ts}px">${esc(w.sub || '')}</div>` : `<div class="t" style="font-size:${15*T.ts}px">Väddö · 3°</div><div class="s" style="font-size:${12*T.ts}px">Mulet, svag vind</div>`)
      : `<div class="t" style="font-size:${13*T.ts}px">Widget</div><div class="s" style="font-size:${11*T.ts}px">${String(w.w).replace('.', ',')} × ${String(w.h).replace('.', ',')} rutor · visas på telefonen</div>`;
    return el;
}
const ADAPT_BASE = { clock:150, weather:110, solar:180, tibber:160, energy:210, eltips:170 };
function adaptBase(kind, hpx){
  const ui = PV.m.ui, b = ADAPT_BASE[kind]; if (!ui.widgetAdaptive || !b) return 0;
  const base = b * ui.widgetAdaptiveAt / 100; return hpx >= base + 70 ? base : 0;
}
function adaptWidget(el, w, wpx, hpx, base){
  const k = T.ts * 0.9, sec = css(T.textSecondary), acc = css(T.accent);
  const row = (a, b) => `<div class="pv-xr"><span>${esc(a)}</span><b>${esc(b)}</b></div>`;
  const bars = (vals, col, labels) => { const mx = Math.max(...vals); return `<div class="pv-xbars">${vals.map((v, i) => `<div><i style="height:${(12 + 88 * v / mx).toFixed(0)}%;background:${col}"></i><small>${labels ? labels[i] : ''}</small></div>`).join('')}</div>`; };
  let main = '', extra = '';
  const days5 = ['fre', 'lör', 'sön', 'mån', 'i dag'];
  switch (w.kind) {
    case 'solar': main = solarHtml(wpx, base);
      extra = `<div class="pv-xt">Solel senaste 5 dagarna</div>${bars([11.2, 6.4, 13.8, 9.1, 14.2], '#FFC94D', days5)}${row('Snitt', '10,9 kWh')}${row('Bästa dag', 'sön 13,8 kWh')}${row('Totalt', '54,7 kWh')}${row('Förbrukat · nät · batteri', '71 · 18 · 22 kWh')}`; break;
    case 'tibber': main = tibberHtml(wpx, base);
      extra = `<div class="pv-xt">I morgon per timme</div>${bars(Array.from({ length:24 }, (_, h) => 40 + 30 * Math.sin((h - 8) / 24 * 6.28) + 15 * Math.exp(-Math.pow(h - 18, 2) / 4)), acc)}${row('December', '212 kWh · 198 kr')}${row('Prognos', '1 850 kr')}`; break;
    case 'eltips': main = eltipsHtml(wpx, base); extra = eltipsExtra(); break;
    case 'energy': main = energyHtml(wpx, base);
      extra = `${row('Bästa soldag', '13 dec · 15,1 kWh')}${row('Mest köpt', '3 dec · 24 kWh')}${row('Dyraste dag', '7 dec · 61 kr')}${row('Snitt per dag', '17,8 kWh · 52 kr')}`; break;
    case 'weather': main = `<div class="pv-wmain">${weatherHtml()}</div>`;
      extra = `<div class="pv-xdays">${[['tor', '🌧', '3/-1'], ['fre', '⛅', '2/-2'], ['lör', '☀️', '1/-5'], ['sön', '❄️', '-1/-6'], ['mån', '⛅', '0/-3']].map(([d, e, t]) => `<div><small>${d}</small><span>${e}</span><small>${t}°</small></div>`).join('')}</div>${row('Känns som', '−4°')}${row('Vind', '7 m/s SV')}`; break;
    case 'clock': {
      const wk = (() => { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7); })();
      const doy = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 864e5), ts = Math.min(base * 0.62, wpx * 0.36);
      el.style.background = 'none'; el.style.border = '0'; el.style.backdropFilter = el.style.webkitBackdropFilter = '';
      el.classList.add('pv-clock'); el.style.color = css(T.text); el.dataset.kind = 'clock';
      main = `<div class="pv-time" style="font-size:${ts}px;line-height:1.05">--:--</div><div class="pv-date" style="font-size:${ts * 0.21}px">&nbsp;</div>`;
      extra = `<div class="pv-xclock">Vecka ${wk} · dag ${doy} · ⏰ 06:30</div>`; break;
    }
    default: return null;
  }
  if (w.kind !== 'clock') { el.dataset.kind = w.kind; if (w.kind === 'weather') el.classList.add('pv-weather'); }
  el.innerHTML = `<div class="pv-amain" style="height:${w.kind === 'clock' || /analysis$/.test(w.kind) ? 'auto' : base + 'px'}">${main}</div><div class="pv-extra" style="font-size:${11 * k}px;color:${css(T.text)};--sec:${sec};border-top:1px solid ${css(T.cardBorder)}">${extra}</div>`;
  if (w.kind === 'weather') loadWeather();
  if (w.kind === 'energy' && PV.m.ui.energyAnim) countUp(el);
  return el;
}
function layoutStack(box, off, anim){
  const n = +box.dataset.n, idx = PV.stackIdx[box.dataset.stack] || 0, bw = box.clientWidth || parseFloat(box.style.width);
  const pos = idx - off / bw;
  // App 0.9.30: staplar bläddrar med samma animation som skärmbytet (homeTransition).
  // App 0.9.44: stackTransition, SAME = som skärmbyten.
  const st = PV.m.ui.stackTransition, bh = box.clientHeight || parseFloat(box.style.height), t = !st || st === 'SAME' ? PV.m.ui.homeTransition : st;
  box.querySelectorAll('.pv-widget').forEach(el => {
    const i = +el.dataset.si, f = i - pos, fx = pageFx(t, f), k = bw / W;
    el.style.transition = anim ? 'transform .28s cubic-bezier(.2,.8,.2,1), opacity .28s' : 'none';
    el.style.transformOrigin = `${fx.px * k}px ${t === 'ROTERA' ? bh * 1.3 : bh / 2}px`;
    el.style.transform = `translateX(${f * bw + fx.tx * k}px) scale(${fx.scale}) rotateY(${fx.rotY}deg) rotate(${fx.rotZ}deg)`;
    el.style.opacity = Math.abs(f) >= 0.999 ? 0 : Math.max(0, Math.min(1, fx.alpha));
    el.style.zIndex = t === 'STAPEL' ? (f > 0 ? 1 : 2) : 1;
  });
  box.querySelectorAll('.pv-stdots i').forEach((d, i) => d.style.opacity = i === Math.round(Math.max(0, Math.min(n - 1, pos))) ? 0.9 : 0.35);
}

// ---------- Flytta dockikoner (app 0.9.24) ----------
function dockSlotsEls(){ return Array.from(document.querySelectorAll('#pvDockRow > *')); }
function slotCenter(el){ const r = el.getBoundingClientRect(), s = scr.getBoundingClientRect(), k = W / s.width; return (r.left + r.width / 2 - s.left) * k; }
function startDockDrag(g){
  const els = dockSlotsEls(); g.slots = els; g.centers = els.map(slotCenter); g.from = els.indexOf(g.app); g.to = g.from;
  g.mode = 'dockdrag'; g.axis = 'd'; g.app.style.zIndex = 5;
  moveDockDrag(g, { x:g.x, y:g.y });
}
function moveDockDrag(g, p){
  const dx = p.x - g.x0, dy = Math.max(-40, Math.min(12, p.y - g.y0));   // y begränsad
  g.app.style.transition = 'none'; g.app.style.transform = `translate(${dx}px,${dy}px) scale(1.12)`;
  const x = g.centers[g.from] + dx; let to = 0, best = 1e9;
  g.centers.forEach((c, i) => { if (Math.abs(c - x) < best) { best = Math.abs(c - x); to = i; } });
  // Inom 35 % av ikonbredden från en annan app/mapps mitt = släpp i mapp (målet växer till 1,15).
  const iw = 54 * T.is, near = to !== g.from && PV.m.dock[to] && !(findItem(g.app.dataset.app) || {}).dfolder && best < iw * 0.35;
  if (near !== (g.merge === to)) {
    if (g.merge != null) { const o = g.slots[g.merge]; o.style.transition = 'transform .15s'; o.style.transform = ''; }
    g.merge = near ? to : null; if (!near) g.to = g.from;
    if (near) { const t = g.slots[to]; t.style.transition = 'transform .15s'; t.style.transform = 'scale(1.15)'; g.to = to; return; }
  }
  if (g.merge != null) return;
  if (to !== g.to) {
    if (g.to !== g.from) { const o = g.slots[g.to]; o.style.transition = 'transform .2s'; o.style.transform = ''; }
    if (to !== g.from) { const t = g.slots[to]; t.style.transition = 'transform .2s'; t.style.transform = `translateX(${g.centers[g.from] - g.centers[to]}px)`; }
    g.to = to;
  }
}
// Släpp en dockapp på en annan app/mapp = dockmapp (som appen: dragen app lämnar sin plats).
function dockMerge(dragged, target){
  const d = PV.m.dock, from = d.indexOf(dragged), at = d.indexOf(target);
  if (target.dfolder) { if (!target.apps.includes(dragged)) target.apps.push(dragged); }
  else { const id = 'p' + Date.now(); d[at] = { key:'dockfolder:' + id, pkg:'dockfolder:' + id, dfolder:true, id, label:'Mapp', apps:[target, dragged] }; }
  if (from >= 0) d[from] = null;
}
function endDockDrag(g){
  if (g.merge != null) { const t = PV.m.dock[g.merge], a = findItem(g.app.dataset.app); if (t && a && !a.dfolder) { dockMerge(a, t); rerender(); toast(t.dfolder ? 'Lagd i ' + t.label : 'Mapp skapad (bara i previewn)'); return; } }
  const d = PV.m.dock;
  if (g.to !== g.from) { const t = d[g.to]; d[g.to] = d[g.from]; d[g.from] = t; }
  rerender();
}

function renderPage(p, L){
  const m = PV.m, ui = m.ui;
  const page = E('div', 'pv-page'); page.dataset.page = p;
  if (p === m.homeIndex) {
    const col = E('div', 'pv-homecol');
    col.appendChild(E('div', '', `height:${L.cell * 1.75 + 24}px;flex:none`));
    col.appendChild(E('div', '', `height:${(104 + 22) * T.ts * 1.17 - 4}px;flex:none`));   // klockans plats hålls tom (klockan är en widget)
    col.appendChild(E('div', '', 'height:24px;flex:none'));
    const clockH = (104 + 22) * T.ts * 1.17 - 4;
    const gridH = Math.max(40, L.pagerH - 16 - 8 - (L.cell * 1.75 + 24) - clockH - 24);
    const g = E('div', 'pv-grid', `height:${gridH}px;flex:none`);
    const cellH = gridH / ui.homeRows, cellW = (W - 24) / ui.homeCols;
    const size = iconSizeFor(cellH, cellW, ui.homeLabels, T.is);
    const vis = m.home.slice(0, ui.homeCols * ui.homeRows);
    for (let r = 0; r * ui.homeCols < vis.length; r++) {
      const row = E('div', 'pv-row', `height:${cellH}px`);
      for (let c = 0; c < ui.homeCols; c++) {
        const a = vis[r * ui.homeCols + c]; const cell = E('div', 'pv-cell');
        if (a) cell.appendChild(appIcon(a, size, { label: ui.homeLabels, where:'home' }));
        row.appendChild(cell);
      }
      g.appendChild(row);
    }
    col.appendChild(g);
    page.appendChild(col);
  }
  // Widgetstaplar (app 0.9.21): widgets med samma stack delar ruta, sidsvep byter widget.
  const ws = m.widgets.filter(w => (w.page || 0) === p), seen = new Set();
  ws.forEach(w => {
    if (w.stack == null) { const el = makeWidget(w, L); el.dataset.wid = w.id; if (PV.wedit) el.appendChild(E('div', 'pv-wh')); page.appendChild(el); return; }
    if (seen.has(w.stack)) return; seen.add(w.stack);
    const members = ws.filter(x => x.stack === w.stack);
    const pad = w.padding != null ? w.padding : 4, bw = L.cell * w.w - pad * 2, bh = L.cell * w.h - pad * 2;
    const box = E('div', 'pv-stack', `left:${12 + L.cell * w.x + pad}px;top:${16 + L.cell * w.y + pad}px;width:${bw}px;height:${bh}px`);
    box.dataset.stack = w.stack; box.dataset.n = members.length; box.dataset.wid = w.id;
    members.forEach((x, i) => { const el = makeWidget(Object.assign({}, x, { x:w.x, y:w.y, w:w.w, h:w.h, padding:w.padding }), L); el.style.left = '0'; el.style.top = '0'; el.dataset.si = i; box.appendChild(el); });
    const dots = E('div', 'pv-stdots'); members.forEach(() => dots.appendChild(E('i', '', `background:${css(T.text)}`))); box.appendChild(dots);
    if (PV.wedit) box.appendChild(E('div', 'pv-wh'));
    page.appendChild(box); layoutStack(box, 0);
  });
  return page;
}

function renderSheet(){
  const m = PV.m, ui = m.ui;
  const sh = E('div', 'pv-sheet', T.noBg ? `height:${H - OPEN_Y}px;background:transparent;border:0;padding-bottom:${NAV}px` : `height:${H - OPEN_Y}px;background:${sheenBg()}${css(T.sheet)};border:1px solid ${css(T.sheetBorder)};border-bottom:0;border-radius:${T.sheetRadius}px ${T.sheetRadius}px 0 0;padding-bottom:${NAV}px;box-shadow:0 60px 0 ${css(T.sheet)}`);   // skuggan fyller under kortet när fjädern svänger över
  sh.id = 'pvSheet';
  const head = E('div', 'pv-shead'); head.id = 'pvSheetHead';
  head.appendChild(E('div', 'pv-handle', `background:${css(T.text, 0.4)}`));
  const row = E('div', 'pv-srow');
  const inp = E('input', 'pv-search', `color:${css(T.text)};font-size:${15 * T.ts}px;caret-color:${css(T.accent)}`);
  inp.placeholder = 'Sök appar'; inp.id = 'pvSearch'; inp.value = PV.query;
  inp.style.borderBottom = `1px solid ${css(T.accent, 0.85)}`;
  inp.style.boxShadow = `0 3.5px 3.5px -2px ${css(T.accent, 0.14)}, 0 6px 6px -4px ${css(T.accent, 0.08)}, 0 9px 9px -6px ${css(T.accent, 0.05)}`;
  inp.addEventListener('input', () => { PV.query = inp.value; renderDrawerBody(); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const r = searchResults()[0]; if (r) launch(r, null); } if (e.key === 'Escape') { inp.blur(); e.preventDefault(); } e.stopPropagation(); });
  row.appendChild(inp);
  const gear = E('div', 'pv-gear', `background:${css(T.field)};border:1px solid ${css(T.tabBorder)};color:${css(T.text)}`, '⚙');
  gear.dataset.action = 'settings';
  row.appendChild(gear);
  head.appendChild(row);
  const tabs = E('div', 'pv-tabs'); tabs.id = 'pvTabs';
  head.appendChild(tabs);
  head.appendChild(E('div', '', 'height:0'));
  sh.appendChild(head);
  const body = E('div', 'pv-tpager'); body.id = 'pvTabPager';
  sh.appendChild(body);
  const dots = E('div', 'pv-sdots'); dots.id = 'pvSheetDots';
  sh.appendChild(dots);
  // Platshållare: innehållet ritas när lådan finns i DOM.
  setTimeout(renderDrawerBody, 0);
  return sh;
}

function visibleApps(){ return PV.m.apps.filter(a => !a.hidden); }
function searchResults(){ const q = PV.query.trim().toLowerCase(); return q ? visibleApps().filter(a => a.label.toLowerCase().includes(q)) : []; }

function sectionsFor(cat){
  const m = PV.m;
  const apps = visibleApps().filter(a => a.tab === cat);
  const fnames = new Set(m.folders.map(f => f.name));
  const inFolder = {}; apps.forEach(a => { if (a.folder && fnames.has(a.folder)) (inFolder[a.folder] = inFolder[a.folder] || []).push(a); });
  const list = apps.filter(a => !(a.folder && fnames.has(a.folder)));
  const folders = m.folders.filter(f => f.tab === cat && !f.hidden).sort((a, b) => a.order - b.order).map(f => ({ folder:f.name, apps: inFolder[f.name] || [] }));
  const top = folders.concat(list.filter(a => !a.group).map(a => ({ app:a })));
  const out = []; if (top.length) out.push({ name:null, id:cat + '/', items:top });
  const groups = {}; list.filter(a => a.group).forEach(a => (groups[a.group] = groups[a.group] || []).push(a));
  Object.keys(groups).sort((a, b) => a.localeCompare(b, 'sv', { sensitivity:'base' })).forEach(g => out.push({ name:g, id:cat + '/' + g, items: groups[g].map(a => ({ app:a })) }));
  return out;
}

function drawerMetrics(){
  const ui = PV.m.ui;
  const headH = 8 + 4 + 6 + 44 + 6 + (PV.query ? 0 : 40 + 6);
  const gridH = (H - OPEN_Y) - headH - (PV.query ? 0 : 30) - NAV;
  const stable = (H - OPEN_Y) - (8 + 4 + 6 + 44 + 6 + 40 + 6) - 30 - NAV;
  const cellH = (stable - 10 * (ui.drawerRows - 1)) / ui.drawerRows;
  const cellW = (W - 2 - 16) / ui.drawerCols;
  return { gridH, cellH, cellW, size: iconSizeFor(cellH, cellW, ui.drawerLabels, T.is) };
}

function renderGrid(sections, emptyText){
  const ui = PV.m.ui, D = drawerMetrics();
  const sc = E('div', 'pv-scroll');
  if (sections.every(s => !s.items.length)) { sc.appendChild(E('div', 'pv-empty', `color:${css(T.textSecondary)}`, esc(emptyText))); return sc; }
  const g = E('div', 'pv-dgrid', `grid-template-columns:repeat(${ui.drawerCols},1fr)`);
  sections.forEach(s => {
    const col = PV.collapsed.has(s.id);
    if (s.name != null) {
      const h = E('div', 'pv-ghead', '', `<span class="a" style="color:${css(T.textSecondary)};transform:rotate(${col ? -90 : 0}deg)">⌄</span><span class="n" style="font-size:${15*T.ts}px">${esc(s.name)}</span><span style="color:${css(T.textSecondary)};font-size:${13*T.ts}px">${s.items.length}</span>`);
      h.dataset.group = s.id; g.appendChild(h);
    }
    if (!col) s.items.forEach(it => {
      const cell = E('div', 'pv-dcell', `height:${D.cellH}px`);
      if (it.app) cell.appendChild(appIcon(it.app, D.size, { label: ui.drawerLabels, where:'drawer' }));
      else cell.appendChild(folderIcon(it, D.size));
      g.appendChild(cell);
    });
  });
  sc.appendChild(g);
  return sc;
}

function folderBg(name){ const f = PV.m.folders.find(x => x.name === name); return f && f.color ? Object.assign(hexColor(f.color), { a:T.folder.a }) : T.folder; }
function folderIcon(f, size){
  const ui = PV.m.ui, el = E('div', 'pv-app'); el.dataset.folder = f.folder;
  // App 0.9.40: minikonerna trängs, inset 5 % (cirkel 13 %), 1,5 dp mellanrum (1 dp vid 3×3).
  // App 0.9.44 folderPreviewDensity: 0 = luftigt som förr (12 %/20 %, 4/3 dp), 100 = trängs.
  const dn = (ui.folderPreviewDensity ?? 100) / 100, mix = (a, b) => a + (b - a) * dn;
  const shape = ui.folderShape, pad = size * (shape === 'cirkel' ? mix(0.2, 0.13) : mix(0.12, 0.05));
  const radius = shape === 'cirkel' ? size / 2 : shape === 'kvadrat' ? 4 : T.iconRadius * size / 54;
  const n = ui.folderPreview === 'nio' ? 3 : 2, inner = size - pad * 2 - 2, gap = n === 3 ? mix(3, 1) : mix(4, 1.5), mini = (inner - gap * (n - 1)) / n;
  const box = E('div', '', `width:${size}px;height:${size}px;border-radius:${radius}px;background:${css(folderBg(f.folder))};border:1px solid ${css(T.tabBorder)};padding:${pad}px;display:grid;grid-template-columns:repeat(${n},${mini}px);gap:${gap}px;align-content:start;overflow:hidden`);
  if (ui.folderPreview === 'forsta' && f.apps[0]) box.innerHTML = `<div style="grid-column:1/-1;width:${inner}px;height:${inner}px;border-radius:${T.iconRadius * inner / 54}px;background:${iconColor(f.apps[0].pkg)};display:grid;place-items:center;font-weight:700;font-size:${inner*.42}px">${esc(f.apps[0].label.charAt(0).toUpperCase())}</div>`;
  else f.apps.slice(0, n * n).forEach(a => box.appendChild(E('div', '', `width:${mini}px;height:${mini}px;border-radius:${T.iconRadius * mini / 54}px;background:${iconColor(a.pkg)}`)));
  el.appendChild(box);
  if (ui.drawerLabels) el.appendChild(E('div', 'pv-lbl', `font-size:${12*T.ts}px;color:${css(T.text)};max-width:${size + 24}px;margin-top:6px`, esc(f.folder)));
  return el;
}

function renderDrawerBody(){
  const body = document.getElementById('pvTabPager'); if (!body) return;
  const tabs = document.getElementById('pvTabs'), dots = document.getElementById('pvSheetDots');
  body.innerHTML = '';
  if (PV.query.trim()) {
    tabs.style.display = 'none'; dots.style.display = 'none';
    const q = PV.query.trim().toLowerCase();
    const fItems = PV.m.folders.filter(f => !f.hidden && f.name.toLowerCase().includes(q)).map(f => ({ folder:f.name, apps: visibleApps().filter(a => a.folder === f.name) }));
    const pg = E('div', 'pv-tpage', 'left:0;padding:0'); pg.appendChild(renderGrid([{ name:null, id:'sök', items: fItems.concat(searchResults().map(a => ({ app:a }))) }], 'Inga appar matchar.'));
    body.appendChild(pg); return;
  }
  tabs.style.display = ''; dots.style.display = '';
  tabs.innerHTML = ''; dots.innerHTML = '';
  CATS.forEach(([c, l], i) => {
    const t = E('div', 'pv-tab', `font-size:${16*T.ts}px`, esc(l)); t.dataset.tab = i; tabs.appendChild(t);
    dots.appendChild(E('i'));
    const pg = E('div', 'pv-tpage', 'padding:0'); pg.dataset.tpage = i;
    const empty = c === 'FAVORITER' ? 'Inga favoriter än. Håll inne på en app och välj "Flytta till Favoriter".' : c === 'JOBB' ? 'Inga jobbappar. Appar i jobbprofilen hamnar här automatiskt.' : 'Inga appar här.';
    pg.appendChild(renderGrid(sectionsFor(c), empty));
    body.appendChild(pg);
  });
  setTab(PV.tabPos);
}

// ---------- Lägen ----------
function pageFx(t, f){
  const a = Math.min(1, Math.abs(f)), cx = W / 2, h = (document.getElementById('pvPager') || {}).clientHeight || 600, cy = h / 2;
  const cl = Math.max(-1, Math.min(1, f));
  const fx = { tx:0, alpha:1, scale:1, rotY:0, rotZ:0, px:cx, py:cy };
  switch (t) {
    case 'TONA': fx.tx = -f * W; fx.alpha = 1 - a; break;
    case 'DJUP': fx.scale = 1 - 0.2 * a; fx.alpha = 1 - 0.6 * a; break;
    case 'STAPEL': if (f > 0) { fx.tx = -f * W; fx.alpha = 1 - a; fx.scale = 0.75 + 0.25 * (1 - a); } break;
    case 'KUB': fx.rotY = 90 * cl; fx.px = f < 0 ? W : 0; break;
    case 'KARUSELL': fx.tx = -f * W * 0.3; fx.scale = 1 - 0.25 * a; fx.rotY = -35 * cl; fx.alpha = 1 - 0.4 * a; break;
    case 'ROTERA': fx.rotZ = 18 * cl; fx.py = h * 1.3; break;
    case 'ZOOM': fx.tx = -f * W; fx.alpha = 1 - a; fx.scale = f < 0 ? 1 + 0.3 * a : 0.8 + 0.2 * (1 - a); break;
  }
  return fx;
}
// App 0.9.54 elastiska kanter: hemskärmen töjs lite vid första och sista sidan och fjädrar tillbaka.
function elastic(o, release){
  const pg = document.getElementById('pvPager'), ui = PV.m.ui; if (!pg) return;
  if (!ui.elasticOn || !ui.elasticStrength) { pg.style.transform = ''; return; }
  const k = ui.elasticStrength / 100, d = Math.sign(o) * Math.min(1, Math.abs(o)) * 60 * k;
  pg.style.transition = release ? 'transform .45s cubic-bezier(.3,1.5,.5,1)' : 'none';
  pg.style.transformOrigin = o > 0 ? '0 50%' : '100% 50%';
  pg.style.transform = o ? `translateX(${d.toFixed(1)}px) scaleX(${(1 + Math.abs(d) / W * 0.6).toFixed(4)})` : '';
}
// App 0.9.56 övergångar: tid = ms × (1 + 0,45·s) × (0,85 + 0,45·mjukhet), kurva cubic-bezier(0.2, 0, 0, 1).
function trans(){ const ui = PV.m && PV.m.ui; return ui && ui.transOn ? { s: ui.transStrength / 100, soft: ui.transSoftness / 100 } : null; }
function transMs(ms){ const t = trans(); return t ? ms * (1 + 0.45 * t.s) * (0.85 + 0.45 * t.soft) : ms; }
function bezier(x1, y1, x2, y2){
  const B = (t, a, b) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return x => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (B(m, x1, x2) < x) lo = m; else hi = m; } return B((lo + hi) / 2, y1, y2); };
}
const TRANS_EASE = bezier(0.2, 0, 0, 1);
function setPos(pos){
  PV.pos = pos;
  const t = PV.m.ui.homeTransition, ui = PV.m.ui;
  // App 0.9.54 parallax: bakgrunden följer sidbytet långsamt.
  const bg = scr && scr.querySelector('.pv-bg');
  if (bg) bg.style.transform = ui.parallaxOn && ui.parallaxStrength > 0 && PV.m.pages > 1 ? `scale(${1 + 0.12 * ui.parallaxStrength / 100}) translateX(${(-(pos - (PV.m.pages - 1) / 2) * 0.5 * ui.parallaxStrength).toFixed(1)}px)` : '';
  document.querySelectorAll('#pvPager .pv-page').forEach(el => {
    const p = +el.dataset.page, f = p - pos;
    if (Math.abs(f) >= 1.5) { el.style.visibility = 'hidden'; return; }
    el.style.visibility = '';
    const fx = pageFx(t, f);
    el.style.transformOrigin = `${fx.px}px ${fx.py}px`;
    // App 0.9.56: sidan krymper 8 %·s·|f| och tonas 45 %·s·|f| vid sidbyte.
    const tr = trans(), af = Math.min(1, Math.abs(f)), ks = tr ? 1 - 0.08 * tr.s * af : 1, ka = tr ? 1 - 0.45 * tr.s * af : 1;
    el.style.transform = `translateX(${f * W + fx.tx}px) scale(${fx.scale * ks}) rotateY(${fx.rotY}deg) rotate(${fx.rotZ}deg)`;
    el.style.opacity = Math.max(0, Math.min(1, fx.alpha * ka));
    el.style.zIndex = t === 'STAPEL' ? (f > 0 ? 1 : 2) : 1;
  });
  document.querySelectorAll('#pvDots i').forEach((d, i) => {
    const near = Math.max(0, Math.min(1, 1 - Math.abs(pos - i))), s = 6 + 2 * near;
    d.style.cssText = `width:${s}px;height:${s}px;background:${css(T.text, 0.35 + 0.6 * near)}`;
  });
}
// Sken från kanten när man drar förbi första eller sista skärmen (36–96 dp, α upp till 0,55, tonas på 260 ms).
function edgeGlow(amount, side){
  let el = document.getElementById('pvGlow');
  const pager = document.getElementById('pvPager'); if (!pager) return;
  if (!el) { el = E('div', '', 'position:absolute;top:0;bottom:0;pointer-events:none;z-index:5'); el.id = 'pvGlow'; pager.appendChild(el); }
  if (!amount) { el.style.transition = 'opacity 260ms'; el.style.opacity = 0; return; }
  const k = Math.min(1, amount / 0.25), w = 36 + 60 * k;
  el.style.transition = 'none'; el.style.opacity = 1; el.style.width = w + 'px';
  el.style.left = side === 'l' ? '0' : ''; el.style.right = side === 'r' ? '0' : '';
  el.style.background = `radial-gradient(ellipse ${w}px 55% at ${side === 'l' ? '0%' : '100%'} 50%, ${css(T.accent, 0.55 * k)}, transparent)`;
}
function goPage(target, ms){
  target = Math.max(0, Math.min(PV.m.pages - 1, target));
  animate('page', PV.pos, target, transMs(ms == null ? 300 : ms), setPos, null, trans() ? TRANS_EASE : null);
}

function progress(y){ return Math.max(0, Math.min(1, 1 - (y - OPEN_Y) / (H - OPEN_Y))); }
// App 0.9.39 Fjädrande rörelser: lådan landar med en fjäder, springBounce 0..100 styr översvänget.
function springEase(b){
  const z = Math.min(0.95, 1 - 0.4 * b / 100), w = 11, wd = w * Math.sqrt(1 - z * z);
  return t => t >= 1 ? 1 : 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
}
function setSheet(y, over){
  PV.sheetY = Math.max(OPEN_Y - (over ? 60 : 0), Math.min(H, y));
  const p = progress(PV.sheetY), ui = PV.m.ui;
  const sh = document.getElementById('pvSheet'), dim = document.getElementById('pvDim'), home = document.getElementById('pvHome');
  if (!sh) return;
  if (PV.sheetY > H - 1) PV.sheetY = H;   // stängd = helt gömd, annars täcker lådan dockans ikoner
  sh.style.display = PV.sheetY < H ? '' : 'none';
  if (T.noBg) { dim.style.background = T.drawerGrad; dim.style.opacity = p; } else { dim.style.background = ''; dim.style.opacity = 0.35 * p; }
  const a = ui.swipeAnimation;
  if (a === 'TONA') { sh.style.transform = `translateY(${OPEN_Y}px)`; sh.style.opacity = p; }
  else if (a === 'SKALA') { sh.style.transform = `translateY(${OPEN_Y}px) scale(${0.9 + 0.1 * p})`; sh.style.opacity = p; }
  else { const pr = PV.sheetY < OPEN_Y ? 1 + (OPEN_Y - PV.sheetY) / (H - OPEN_Y) : p;   // fjäderns översväng
    const tr = trans(), ks = tr ? 1 - 0.06 * tr.s * (1 - Math.min(1, p)) : 1;   // app 0.9.56: lådan växer från 1 − 6 %·s
    sh.style.transformOrigin = '50% 0'; sh.style.transform = `translateY(${OPEN_Y + (1 - pr) * (closedY() - OPEN_Y)}px)${ks < 1 ? ` scale(${ks.toFixed(4)})` : ''}`; sh.style.opacity = 1; }
  if (T.dockCard) {
    const o = Math.min(1, p * 1.6); sh.querySelectorAll(':scope > *').forEach(c => c.style.opacity = o);
    const row = document.getElementById('pvDockRow'), gh = document.getElementById('pvDockGhost'), open = PV.sheetY < H;
    if (row) row.style.visibility = open ? 'hidden' : '';
    if (gh) {
      gh.style.display = open && p < 0.46 ? '' : 'none';
      const cy = closedY(), top = a === 'TONA' || a === 'SKALA' ? cy : OPEN_Y + (1 - p) * (cy - OPEN_Y);
      gh.style.opacity = Math.max(0, Math.min(1, 1 - p * 2.2));
      gh.style.transform = `translateY(${top - 24 * p}px) scale(${1 - 0.06 * p})`;
    }
  }
  const blur = T.blurOn ? `blur(${(p * T.blurPx).toFixed(1)}px)` : '';
  home.style.filter = blur;
  // App 0.9.54 djup: hemskärmen krymper (och suddas) bakom lådan.
  const dk = ui.depthOn ? ui.depthStrength / 100 : 0;
  home.style.transform = a === 'DJUP' && p > 0 ? `scale(${1 - 0.08 * p})` : dk && p > 0 ? `scale(${(1 - 0.07 * dk * p).toFixed(4)})` : '';
  if (dk && !T.blurOn && p > 0) home.style.filter = `blur(${(p * 6 * dk).toFixed(1)}px)`;
  if (PV.sheetY >= H && document.activeElement && document.activeElement.id === 'pvSearch') document.activeElement.blur();
}
function settleSheet(v){
  const open = v < -1.2 ? true : v > 1.2 ? false : PV.sheetY < (OPEN_Y + H) / 2;
  openSheet(open);
}
// App 0.9.54 kaskad: lådans ikoner tonar in rad för rad när den öppnas.
function cascade(container){
  const ui = PV.m.ui; if (!container || !ui.cascadeOn) return;
  const items = Array.from(container.querySelectorAll('.pv-app, .pv-feed-card')); if (!items.length) return;
  const rows = [...new Set(items.map(e => Math.round(e.getBoundingClientRect().top)))].sort((x, y) => x - y);
  items.forEach(e => { const r = rows.indexOf(Math.round(e.getBoundingClientRect().top));
    e.animate([{ opacity:0, transform:`translateY(${ui.cascadeRise}px)` }, { opacity:1, transform:'none' }], { duration:260 / T.speed, delay:(r * ui.cascadeDelay) / T.speed, easing:'cubic-bezier(.2,.8,.2,1)', fill:'backwards' }); });
}
function openSheet(open){
  const ui = PV.m.ui, target = open ? OPEN_Y : H;
  if (open && PV.sheetY >= H - 1) setTimeout(() => cascade(document.querySelector(`#pvTabPager .pv-tpage[data-tpage="${Math.round(PV.tabPos)}"]`) || document.getElementById('pvTabPager')), 60);
  if (!open && PV.query) { PV.query = ''; const i = document.getElementById('pvSearch'); if (i) i.value = ''; renderDrawerBody(); }
  const instant = ui.swipeAnimation === 'INGEN';
  if (open && ui.springOn && !instant && (ui.swipeAnimation === 'GLID' || ui.swipeAnimation === 'DJUP')) animate('sheet', PV.sheetY, target, 520 / T.speed, y => setSheet(y, true), null, springEase(ui.springBounce));
  else animate('sheet', PV.sheetY, target, instant ? 0 : 320 / T.speed, setSheet);
}

function setTab(pos){
  PV.tabPos = pos;
  const pages = document.querySelectorAll('#pvTabPager .pv-tpage[data-tpage]');
  const w = (W - 2);
  pages.forEach(el => { el.style.transform = `translateX(${(+el.dataset.tpage - pos) * w}px)`; el.style.width = w + 'px'; });
  const sel = Math.round(pos);
  document.querySelectorAll('#pvTabs .pv-tab').forEach((t, i) => {
    t.style.color = i === sel ? css(T.text) : css(T.textSecondary, 0.6);
    t.style.fontWeight = i === sel ? '700' : '400';
  });
  document.querySelectorAll('#pvSheetDots i').forEach((d, i) => { d.style.width = (i === sel ? 18 : 6) + 'px'; d.style.background = i === sel ? css(T.accent) : css(T.text, 0.3); });
}
function goTab(i){ animate('tab', PV.tabPos, Math.max(0, Math.min(CATS.length - 1, i)), 300, setTab); }

function tickClock(){
  const now = new Date();
  const tm = now.toLocaleTimeString('sv-SE', { hour:'2-digit', minute:'2-digit' });
  const dt = now.toLocaleDateString('sv-SE', { weekday:'short', day:'numeric', month:'long' }).replace('.', '');
  // App 0.9.54 clockAnim: siffror som ändras rullar in (eller tonar) vid minutbyte.
  const ca = PV.m && PV.m.ui.clockAnim, cms = PV.m ? PV.m.ui.clockAnimMs / T.speed : 450;
  document.querySelectorAll('#pvPager .pv-time').forEach(e => {
    const old = e.dataset.t || '';
    if (old === tm) return; e.dataset.t = tm;
    if (!old || !ca || ca === 'av' || old.length !== tm.length) { e.textContent = tm; return; }
    e.innerHTML = Array.from(tm).map((c, i) => c === old[i] ? esc(c) : `<span class="pv-dig">${esc(c)}</span>`).join('');
    e.querySelectorAll('.pv-dig').forEach(d => d.animate(ca === 'rulla'
      ? [{ transform:'translateY(-45%)', opacity:0 }, { transform:'none', opacity:1 }] : [{ opacity:0 }, { opacity:1 }], { duration:cms, easing:'cubic-bezier(.2,.8,.2,1)' }));
  });
  document.querySelectorAll('#pvPager .pv-date').forEach(e => e.textContent = dt);
  const s = document.getElementById('pvStTime'); if (s) s.textContent = tm;
}
setInterval(tickClock, 5000);

// ---------- Lager: menyer, mappar, översikt ----------
function layer(){ return document.getElementById('pvLayer'); }
// Tonar hemskärmen (och en öppen låda) bort bakom inställningskortet, och tillbaka när det stängs.
function homeFade(out){
  ['pvHome', 'pvDim', 'pvDockGhost'].map(id => document.getElementById(id)).concat(Array.from(scr.querySelectorAll('.pv-sheet')))
    .forEach(e => { if (!e) return; e.style.transition = `opacity ${200 / T.speed}ms`; e.style.opacity = out ? 0 : ''; });
}
function closeOverlay(){
  const l = layer(); if (!l) return;
  if (PV.overlay === 'settings' || PV.overlay === 'search') homeFade(false);
  const kids = Array.from(l.children);
  PV.overlay = null; l.style.pointerEvents = 'none';
  kids.forEach(k => { k.style.transition = 'opacity .15s, transform .15s'; k.style.opacity = 0; });
  setTimeout(() => kids.forEach(k => k.remove()), 160);
}
function openOverlay(kind, el, opts){
  const l = layer(); l.innerHTML = ''; l.style.pointerEvents = 'auto'; PV.overlay = kind;
  const scrim = E('div', 'pv-abs', opts && opts.dim ? `background:rgba(0,0,0,${opts.dim})` : '');
  scrim.addEventListener('pointerdown', e => { if (e.target === scrim) { e.stopPropagation(); closeOverlay(); } });
  // Oskärpa bakom (app 0.9.16 folderBlurDp): tonas in med scrimmen på 220 ms och ut på 150 ms.
  if (opts && opts.blur) { scrim.style.backdropFilter = `blur(${opts.blur}px)`; scrim.style.webkitBackdropFilter = `blur(${opts.blur}px)`; }
  scrim.appendChild(el); l.appendChild(scrim);
  // App 0.9.56: mappar och menyer startar vid base − (1 − base)·0,9·s (base 0,85) och mjuknar med kurvan.
  const tr = trans(), ms = transMs(220) / T.speed;
  const from = (opts && opts.from) || (tr ? 0.85 - 0.15 * 0.9 * tr.s : 0.85);
  el.animate([{ opacity:0, transform:`scale(${from})` }, { opacity:1, transform:'scale(1)' }], { duration: ms, easing: tr ? 'cubic-bezier(.2,0,0,1)' : 'cubic-bezier(.4,0,.2,1)' });
  if (opts && opts.dim) scrim.animate([{ opacity:0 }, { opacity:1 }], { duration: ms });
}

function toast(msg){
  const old = scr.querySelector('.pv-toast'); if (old) old.remove();
  const t = E('div', 'pv-toast', '', esc(msg)); scr.appendChild(t);
  setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.remove(), 300); }, 1800);
}

function menuBox(){
  return E('div', 'pv-menu', `background:${css(T.surface, T.blur ? 0.96 : 1)};border:1px solid ${css(T.cardBorder)};border-radius:${T.cardRadius * 0.75}px;box-shadow:0 ${T.blur ? 12 : 4}px ${T.blur ? 28 : 10}px rgba(0,0,0,.45);font-size:${15*T.ts}px`);
}
function mi(text, fn, o){
  o = o || {};
  const e = E('div', 'pv-mi', `color:${o.danger ? '#FF8A80' : o.accent ? css(T.accent) : css(T.text)}`, `<span>${esc(text)}</span>${o.trailing ? `<span class="tr" style="color:${css(T.textSecondary)}">${esc(o.trailing)}</span>` : ''}`);
  e.addEventListener('click', ev => { ev.stopPropagation(); fn(); });
  return e;
}
function placeMenu(box, anchor){
  const sr = scr.getBoundingClientRect(), k = sr.width / W;
  const r = anchor.getBoundingClientRect();
  const cx = (r.left + r.width / 2 - sr.left) / k, top = (r.top - sr.top) / k, bottom = (r.bottom - sr.top) / k;
  box.style.visibility = 'hidden'; layer().firstChild.appendChild(box);
  const bw = box.offsetWidth, bh = box.offsetHeight; box.remove(); box.style.visibility = '';
  let x = Math.max(8, Math.min(W - bw - 8, cx - bw / 2));
  let y = bottom + 4 + bh < H - NAV ? bottom + 4 : Math.max(ST, top - bh - 4);
  box.style.left = x + 'px'; box.style.top = y + 'px';
  if (y < top) box.style.transformOrigin = '50% 100%';
}

function appMenu(app, anchor, where){
  const m = PV.m;
  const inDock = m.dock.includes(app), inHome = m.home.includes(app);
  const box = menuBox();
  const render = page => {
    box.innerHTML = '';
    box.appendChild(E('div', 'hd', `color:${css(T.textSecondary)};font-size:${13*T.ts}px`, esc(app.label)));
    const done = (fn, msg) => () => { fn(); closeOverlay(); rerender(); if (msg) toast(msg); };
    if (page === 'main' && app.dfolder) {
      box.appendChild(mi('Öppna', () => { closeOverlay(); openDockFolder(app); }));
      box.appendChild(mi('Ta bort från dockan', done(() => { m.dock[m.dock.indexOf(app)] = null; })));
      box.appendChild(mi('Byt ikon', done(() => {}, 'Ikonen väljs på telefonen')));
      return;
    }
    if (page === 'mkfolder') {
      box.appendChild(mi('‹ Tillbaka', () => render('main'), { accent:true }));
      m.dock.filter(x => x && x !== app).forEach(x => box.appendChild(mi(x.label, done(() => dockMerge(app, x)))));
      return;
    }
    if (page === 'main') {
      const scs = (SHORTCUTS[app.pkg] || []).slice(0, 4);
      if (scs.length) { scs.forEach(t => box.appendChild(mi('↗ ' + t, done(() => {}, t + ' öppnas på telefonen')))); box.appendChild(E('div', 'pv-mdiv', `background:${css(T.cardBorder)}`)); }
      if (where === 'drawer') box.appendChild(mi(app.tab === 'FAVORITER' ? 'Ta bort från favoriter' : 'Lägg till som favorit', done(() => app.tab = app.tab === 'FAVORITER' ? (app.profile === 'work' ? 'JOBB' : 'OVRIGA') : 'FAVORITER')));
      box.appendChild(mi(inDock ? 'Ta bort från dockan' : 'Lägg i dockan', () => {
        const free = m.dock.indexOf(null);
        if (!inDock && free < 0) { closeOverlay(); toast('Dockan är full'); return; }   // som appen: inget händer
        done(() => { if (inDock) m.dock[m.dock.indexOf(app)] = null; else m.dock[free] = app; })();
      }));
      box.appendChild(mi(inHome ? 'Ta bort från hemskärmen' : 'Lägg på hemskärmen', done(() => { if (inHome) m.home.splice(m.home.indexOf(app), 1); else m.home.push(app); })));
      if (where === 'dock' && m.dock.some(x => x && x !== app)) box.appendChild(mi('Skapa mapp med…', () => render('mkfolder'), { trailing:'›' }));
      if (where === 'dock') box.appendChild(mi('Svep upp öppnar', () => render('swipe'), { trailing: (app.swipe ? app.swipe.label : 'Ingen') + ' ›' }));
      if (where === 'drawer') {
        box.appendChild(mi('Byt flik', () => render('tab'), { trailing: (CATS.find(c => c[0] === app.tab) || [0, ''])[1] + ' ›' }));
        box.appendChild(mi('Byt grupp', () => render('group'), { trailing: (app.group || 'Ingen') + ' ›' }));
        box.appendChild(mi('Lägg i mapp', () => render('folder'), { trailing: (app.folder || 'Ingen') + ' ›' }));
      }
      box.appendChild(E('div', 'pv-mdiv', `background:${css(T.cardBorder)}`));
      if (where === 'drawer') box.appendChild(mi('Dölj i lådan', done(() => app.hidden = true, app.label + ' är dold')));
      box.appendChild(mi('Byt ikon', done(() => {}, 'Ikonen väljs på telefonen (ikonpaket)')));
      box.appendChild(mi('Appinfo', done(() => {}, 'Öppnar Appinfo på telefonen')));
      if (where === 'drawer') box.appendChild(mi('Avinstallera', done(() => {}, 'Avinstalleras på telefonen'), { danger:true }));
    } else if (page === 'swipe') {
      const setSw = pkg => { const sw = PV.dockSwipe[m.id || '']; if (pkg) sw[app.pkg] = pkg; else delete sw[app.pkg]; app.swipe = pkg ? m.apps.find(a => a.pkg === pkg) : null; };
      box.appendChild(mi('‹ Tillbaka', () => render('main'), { accent:true }));
      const list = E('div', 'pv-mscroll'); box.appendChild(list);
      list.appendChild(mi('Ingen', done(() => setSw(null)), { trailing: !app.swipe ? '✓' : null }));
      visibleApps().filter(a => a !== app).forEach(a => list.appendChild(mi(a.label, done(() => setSw(a.pkg), 'Svep upp på ' + app.label + ' öppnar ' + a.label), { trailing: app.swipe === a ? '✓' : null })));
    } else if (page === 'tab') {
      box.appendChild(mi('‹ Tillbaka', () => render('main'), { accent:true }));
      CATS.forEach(([c, l]) => box.appendChild(mi(l, done(() => app.tab = c), { trailing: c === app.tab ? '✓' : null })));
    } else if (page === 'group' || page === 'folder') {
      const isF = page === 'folder', field = isF ? 'folder' : 'group';
      const names = isF ? m.folders.map(f => f.name) : Array.from(new Set(m.apps.filter(a => a.tab === app.tab && a.group).map(a => a.group))).sort();
      box.appendChild(mi('‹ Tillbaka', () => render('main'), { accent:true }));
      box.appendChild(mi(isF ? 'Ingen mapp' : 'Ingen grupp', done(() => app[field] = null), { trailing: !app[field] ? '✓' : null }));
      names.forEach(n => box.appendChild(mi(n, done(() => app[field] = n), { trailing: n === app[field] ? '✓' : null })));
      box.appendChild(mi(isF ? '+ Ny mapp…' : '+ Ny grupp…', () => render('new-' + page), { accent:true }));
    } else {
      const isF = page === 'new-folder';
      box.appendChild(mi('‹ Tillbaka', () => render(isF ? 'folder' : 'group'), { accent:true }));
      const inp = E('input', 'pv-minput', `background:${css(T.field)};border:1px solid ${css(T.tabBorder)};border-radius:12px;color:${css(T.text)};font-size:${15*T.ts}px`);
      inp.placeholder = isF ? 'Mappnamn, t.ex. Spel' : 'Gruppnamn, t.ex. Fordon';
      const save = () => { const n = inp.value.trim(); if (!n) return; if (isF) { if (!m.folders.some(f => f.name === n)) m.folders.push({ name:n, tab:app.tab, order:99 }); app.folder = n; } else app.group = n; closeOverlay(); rerender(); };
      inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') save(); });
      inp.addEventListener('pointerdown', e => e.stopPropagation());
      box.appendChild(inp);
      const r = E('div', '', 'padding:12px');
      const b = E('div', 'pv-btn', `border-radius:${T.tabRadius}px;background:${css(T.tabSelectedFill)};border:1px solid ${css(T.tabSelectedBorder)};color:${css(T.tabSelectedText)};font-size:${14*T.ts}px`, 'Spara');
      b.addEventListener('click', save); r.appendChild(b); box.appendChild(r);
      setTimeout(() => inp.focus(), 50);
    }
  };
  render('main');
  openOverlay('menu', box);
  layer().firstChild.removeChild(box);
  placeMenu(box, anchor);
  layer().firstChild.appendChild(box);
}

function folderMenu(name, anchor){
  const f = PV.m.folders.find(x => x.name === name) || { name };
  const box = menuBox();
  box.appendChild(E('div', 'hd', `color:${css(T.textSecondary)};font-size:${13*T.ts}px`, esc(name)));
  box.appendChild(mi('Öppna', () => { closeOverlay(); setTimeout(() => openFolder(name), 170); }));
  box.appendChild(mi('Dölj mappen', () => { f.hidden = true; closeOverlay(); rerender(); toast(name + ' är dold'); }));
  const sw = E('div', '', 'display:flex;gap:8px;padding:10px 16px 12px;flex-wrap:wrap');
  [[null,'Temats']].concat([['#0E1116','Svart'],['#1C2230','Natt'],['#20262B','Grafit'],['#14302E','Skog'],['#2A1F3A','Plommon'],['#3A2620','Kaffe']]).forEach(([c, l]) => {
    const d = E('div', '', `width:24px;height:24px;border-radius:50%;cursor:pointer;background:${c || css(T.folder)};border:2px solid ${(f.color || null) === c ? css(T.accent) : css(T.tabBorder)}`);
    d.title = l; d.addEventListener('click', e => { e.stopPropagation(); f.color = c; closeOverlay(); rerender(); });
    sw.appendChild(d);
  });
  box.appendChild(sw);
  openOverlay('menu', box);
  layer().firstChild.removeChild(box);
  placeMenu(box, anchor);
  layer().firstChild.appendChild(box);
}

function homeMenu(x, y){
  const box = menuBox();
  box.appendChild(mi('Lägg till widget', () => {
    closeOverlay();
    const pg = Math.round(PV.pos), used = PV.m.widgets.filter(w => (w.page || 0) === pg);
    const yy = used.reduce((mx, w) => Math.max(mx, w.y + w.h), 0);
    PV.m.widgets.push({ id: Date.now(), x:0, y:yy, w:PV.m.ui.homeCols, h:2, page:pg }); rerender(); toast('Exempelwidget tillagd (bara i previewn)');
  }));
  box.appendChild(mi('Inställningar', () => { closeOverlay(); settingsInfo(); }));
  openOverlay('menu', box);
  const bw = 220; box.style.left = Math.max(8, Math.min(W - bw - 8, x - bw / 2)) + 'px'; box.style.top = Math.min(H - 200, y) + 'px';
}

// Appens inställningsmeny (SettingsScreen.kt, 0.9.12): samma grupper och flikar som Utseende på webben.
const SETTINGS_MENU = [
  ['Utseende', 'utseende', [['Tema', 'Tema, accent, glasglans, text- och ikonstorlek'], ['Bakgrund och toningar', 'Bakgrund, toningar och bakgrundsbild']]],
  ['Skärmar', 'skarmar', [['Hemskärm', 'Rutnät, appnamn, övergång, svep nedåt, snabbsök'], ['Docka', 'Kort, täckning, oskärpa'], ['Mitt Flöde', 'Panelen till vänster, toning, rubrik'], ['Låda', 'Färg, genomskinlighet, oskärpa, rutnät, flikar'], ['Mappar', 'Mappens ikon, öppen mapp'], ['Widgetar', 'Överlapp, snäpp, staplar, popup'], ['Dolda appar', null], ['Dolda mappar', null]]],
  ['Rörelse', 'rorelse', [['Appar och rörelse', 'Öppna app, tillbaka, fjädring, laddningsglöd']]],
  ['System', 'system', [['Prestanda', 'Oskärpa, bildfrekvens, ikoner, batteri'], ['Uppdateringar och admin', 'Synk, kopplingar och nycklar'], ['Om', null]]],
];
const SET_GROUP = { 'Tema':'tema', 'Bakgrund och toningar':'bakgrund', 'Hemskärm':'hem', 'Docka':'docka', 'Mitt Flöde':'flode', 'Låda':'lada', 'Mappar':'mappar', 'Widgetar':'widgetar', 'Appar och rörelse':'rorelse', 'Prestanda':'prestanda', 'Uppdateringar och admin':'uppdatering' };
const SET_ICONS = { 'Tema':'◐', 'Bakgrund och toningar':'▨', 'Hemskärm':'⌂', 'Docka':'▭', 'Mitt Flöde':'✦', 'Låda':'▦', 'Mappar':'▣', 'Widgetar':'◫', 'Dolda appar':'◌', 'Dolda mappar':'◌', 'Appar och rörelse':'➚', 'Prestanda':'⚡︎', 'Uppdateringar och admin':'⟳', 'Om':'ⓘ' };
function settingsInfo(){
  // App 0.9.35: ingen egen bakgrund. Bakgrunden syns bakom, hemskärmen tonas bort (200 ms) och innehållet ligger
  // på ett kort i lådans stil (T.sheet, sheetBorder, sheetRadius) som börjar 8 dp under statusraden.
  // App 0.9.37: inget kort längre, hela skärmen tonas med T.sheet och innehållet ligger direkt på toningen.
  // App 0.9.44: settingsTint (null = som lådan, annars täckning %), settingsIconSize, settingsTextWhite.
  const ui = PV.m.ui, tint = ui.settingsTint == null ? T.sheet : Object.assign({}, T.sheet, { a: ui.settingsTint / 100 });
  const tx = ui.settingsTextWhite ? '#fff' : css(T.text), tx2 = ui.settingsTextWhite ? '#C8C8CC' : css(T.textSecondary);
  const box = E('div', 'pv-settings', `background:${css(tint)};color:${tx}`);
  let html = `<div class="pv-set-top" style="font-size:${20*T.ts}px">Inställningar</div><div class="pv-set-search" style="background:${css(T.field)};border:1px solid ${css(T.tabBorder)};color:${css(T.textSecondary)};font-size:${14*T.ts}px">Sök inställning</div>`;
  SETTINGS_MENU.forEach(([head, tab, rows]) => {
    html += `<div class="pv-set-h" style="color:${css(T.accent)};font-size:${11*T.ts}px">${esc(head)}</div><div class="pv-set-card" style="border-bottom:1px solid ${css(T.cardBorder)}">`;   // app 0.9.36: inga inre kort, bara en linje under gruppen
    // App 0.9.38 (NavRow): vit ikon 26sp i en 44dp-yta utan ruta, vit rubrik 16sp, undertext och pil i #C8C8CC.
    rows.forEach(([t, sub]) => { html += `<div class="pv-set-row" data-tab="${SET_GROUP[t] || tab}"><div class="pv-set-ic" style="font-size:${ui.settingsIconSize*T.ts}px;color:${tx}">${SET_ICONS[t] || '•'}</div><div class="pv-set-tx"><div style="color:${tx};font-size:${16*T.ts}px">${esc(t)}</div>${sub ? `<div style="color:${tx2};font-size:${12*T.ts}px">${esc(sub)}</div>` : ''}</div><div class="pv-set-ar" style="font-size:${20*T.ts}px;color:${tx2}">›</div></div>`; });
    html += '</div>';
  });
  html += `<div class="pv-set-note" style="color:${css(T.textSecondary)};font-size:${12*T.ts}px">Tryck på en rad för att ändra den på webben (Utseende). Bakåt stänger.</div>`;
  box.innerHTML = html;
  box.addEventListener('click', e => { const r = e.target.closest('.pv-set-row'); if (!r) return; closeOverlay(); if (typeof go === 'function') { go('mobil'); if (window.mobTab) window.mobTab(r.dataset.tab); } });
  openOverlay('settings', box, { from:0.96 });
  homeFade(true);
}

// App 0.9.41 Laddningsglöd: neongrön (#39FF14, kärna #D9FFD0) som flammar längst ner som solens yta,
// med enstaka böjda solflammor som skjuter upp 1,6–3,4 gånger höjden. Startar när laddaren sätts i, här via Testa.
function hsvRgb(h, sat, v){
  const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * sat * Math.max(0, Math.min(k, 4 - k, 1)))); };
  return [f(5), f(3), f(1)];
}
window.pvChargeLevel = v => { PV.chargeLevel = +v; };
function chargeGlow(){
  if (!scr) return;
  const ui = PV.m.ui, h = ui.chargeGlowHeight, I = ui.chargeGlowIntensity / 100, dur = ui.chargeGlowSeconds * 1000;
  const old = scr.querySelector('.pv-glow'); if (old) old.remove();
  const cv = E('canvas', 'pv-glow'); cv.width = W * 2; cv.height = H * 2; scr.appendChild(cv);
  const c = cv.getContext('2d'); c.scale(2, 2);
  const flares = [], t0 = performance.now();
  let nextFlare = 300;
  // App 0.9.68: färg efter batterinivå (färgton 120° × nivå, HSV-mättnad 0,92, ljushet 1), annars neongrön.
  const lvl = PV.chargeLevel, hue = 120 * lvl / 100;
  const [R, G, B] = ui.chargeColorByLevel ? hsvRgb(hue, 0.92, 1) : [57, 255, 20];
  const [r2, g2, b2] = [R, G, B].map(v => Math.round(v + (255 - v) * 0.75));
  const glowCol = `rgb(${R},${G},${B})`, rgba = a2 => `rgba(${R},${G},${B},${a2})`, core = a2 => `rgba(${r2},${g2},${b2},${a2})`;
  // Bakgrunden följer laddningsfärgen (bara den levande): vrid mot samma färgton, tillbaka när laddaren dras ur.
  const bg = scr.querySelector('.pv-bg'), bgOn = ui.chargeBgFollow && ui.background === 'LEVANDE' && bg;
  if (bgOn) {
    let d = ((ui.chargeColorByLevel ? hue : 105) - 197 - (ui.liveBgHue || 0)) % 360; if (d > 180) d -= 360; if (d < -180) d += 360;
    bg.dataset.anim = bg.style.animation; bg.style.animation = 'none'; bg.style.transition = 'filter 1.2s ease';
    bg.style.filter = `hue-rotate(${(ui.liveBgHue || 0) + d * ui.chargeBgStrength / 100}deg) saturate(${1 + 0.6 * ui.chargeBgStrength / 100})`;
  }
  const restoreBg = () => { if (!bgOn || !bg.isConnected) return; bg.style.filter = `hue-rotate(${ui.liveBgHue || 0}deg)`; setTimeout(() => { if (bg.isConnected) { bg.style.transition = ''; bg.style.filter = ''; bg.style.animation = bg.dataset.anim || ''; } }, 1300); };
  // App 0.9.60 chargeGlowAlways: efter utbrottet ligger glöden kvar lugnare (chargeGlowIdle) tills laddaren dras ur.
  // Previewn har ingen laddare: tryck på skärmen (eller vänta 10 s) så "dras den ur".
  const always = ui.chargeGlowAlways, idle = ui.chargeGlowIdle / 100, IDLE_MS = 10000;
  let unplug = 0; if (always) scr.addEventListener('pointerdown', () => { if (!unplug) unplug = performance.now() - t0; }, { once:true, capture:true });
  const end = () => always ? (unplug || dur + IDLE_MS) : dur;
  // App 0.9.75: laddinfo under klockans datum medan glöden syns (chargeInfoAlways: hela tiden medan den laddar).
  const info = chargeInfoShow(lvl);
  let infoUnplug = 0; if (info) scr.addEventListener('pointerdown', () => { if (!infoUnplug) infoUnplug = performance.now() - t0; }, { once:true, capture:true });
  const infoEnd = () => ui.chargeInfoAlways ? (infoUnplug || dur + IDLE_MS) : Math.min(end() + 900, infoUnplug || Infinity);
  if (info) { const tick = now => { if (now - t0 > infoEnd()) { chargeInfoHide(); return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  const frame = now => {
    const t = now - t0, tEnd = end(); if ((always ? t > tEnd + 900 : t > dur) || !cv.isConnected) { cv.remove(); restoreBg(); return; }
    const burst = Math.min(1, t / 500, Math.max(0, (dur - t) / 900));
    const env = always ? Math.min(1, t / 500, Math.max(0, (tEnd + 900 - t) / 900)) * (t < dur ? Math.max(burst, idle) : idle) : Math.min(1, t / 500, (dur - t) / 900);
    const a = I * env, tt = t / (always && t > dur ? 1600 : 1000);
    const calm = always && t > dur;
    c.clearRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    // Ytan: kolumner med vågande höjd, som granulerna på solen.
    for (let x = -12; x < W + 12; x += 5) {
      const n = Math.sin(x * 0.045 + tt * 2.1) * 0.5 + Math.sin(x * 0.11 - tt * 3.3) * 0.3 + Math.sin(x * 0.023 + tt * 1.3) * 0.4;
      const hh = h * (0.55 + 0.3 * n + 0.08 * Math.sin(tt * 9 + x));
      const g = c.createLinearGradient(0, H, 0, H - hh);
      g.addColorStop(0, core(0.9 * a)); g.addColorStop(0.25, rgba(0.55 * a)); g.addColorStop(1, rgba(0));
      c.fillStyle = g; c.fillRect(x, H - hh, 10, hh);
    }
    // Solflammor: böjda bågar som växer upp och klingar av.
    if (t > nextFlare && (calm ? t < end() - 1200 : t < dur - 1200)) { flares.push({ x:20 + Math.random() * (W - 40), t:t, life:(900 + Math.random() * 700) * (calm ? 1.6 : 1), top:h * (calm ? 0.9 + Math.random() * 0.8 : 1.6 + Math.random() * 1.8), bend:(Math.random() - 0.5) * 90, w:20 + Math.random() * 40 }); nextFlare = t + (calm ? 1400 : 500) + Math.random() * 1400; }
    for (let i = flares.length - 1; i >= 0; i--) {
      const f = flares[i], p = (t - f.t) / f.life; if (p >= 1) { flares.splice(i, 1); continue; }
      const grow = Math.min(1, p * 2.2), fade = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4, top = H - f.top * grow;
      c.lineCap = 'round'; c.shadowColor = glowCol; c.shadowBlur = 18;
      c.strokeStyle = rgba(0.55 * a * fade); c.lineWidth = 7;
      c.beginPath(); c.moveTo(f.x - f.w / 2, H - h * 0.3); c.bezierCurveTo(f.x - f.w / 2 + f.bend, top, f.x + f.w / 2 + f.bend, top, f.x + f.w / 2, H - h * 0.3); c.stroke();
      c.strokeStyle = core(0.8 * a * fade); c.lineWidth = 2; c.stroke();
      c.shadowBlur = 0;
    }
    c.globalCompositeOperation = 'source-over';
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
window.pvChargeGlow = chargeGlow;
function chargeInfoShow(lvl){
  const ui = PV.m.ui; if (!ui.chargeInfo || !scr) return false;
  const amps = 2.1 - 1.4 * Math.max(0, lvl - 80) / 20, parts = [`⚡ ${lvl} %`];
  if (ui.chargeInfoAmps) parts.push(`${nf(amps, 2)} A`);
  if (ui.chargeInfoWatts) parts.push(`${nf(amps * 3.85, 1)} W`);
  const [R, G, B] = hsvRgb(120 * lvl / 100, 0.92, 1);
  chargeInfoHide(true);
  scr.querySelectorAll('#pvPager .pv-date').forEach(d => {
    const el = E('div', 'pv-chginfo', `font-size:${parseFloat(d.style.fontSize || 14) * ui.chargeInfoSize / 100}px;${ui.chargeInfoColor ? `color:rgb(${R},${G},${B});text-shadow:0 0 8px rgba(${R},${G},${B},.45)` : ''}`, parts.join('  ·  '));
    d.after(el);
  });
  return true;
}
function chargeInfoHide(now){
  if (!scr) return;
  scr.querySelectorAll('.pv-chginfo').forEach(e => { if (now) e.remove(); else { e.style.opacity = 0; setTimeout(() => e.remove(), 500); } });
}

// App 0.9.39 Snabbsök (svep nedåt): helskärm med T.sheet-toning, sökfält och träffar under APPAR, KONTAKTER, INSTÄLLNINGAR.
const DEMO_CONTACTS = ['Anna Berg', 'Erik Lund', 'Mamma', 'Pappa', 'Sara Holm', 'Johan Ek', 'Jobbet växel', 'Lisa Nord'];
function qsMatch(text, q, sens){
  const t = text.toLowerCase();
  if (t.startsWith(q) || t.split(/\s+/).some(w => w.startsWith(q))) return true;
  if (sens >= 4 && t.includes(q)) return true;
  if (sens >= 7) { let i = 0; for (const c of t) if (c === q[i]) i++; if (i >= q.length) return true; }   // bokstäverna i ordning
  return false;
}
function quickSearch(){
  const ui = PV.m.ui;
  const box = E('div', 'pv-qs', `background:${css(T.sheet)};color:#fff`);
  box.innerHTML = `<input class="pv-qs-in" placeholder="Sök appar${ui.searchContacts ? ', kontakter' : ''} och inställningar" style="background:${css(T.field)};border:1px solid ${css(T.tabBorder)};font-size:${15*T.ts}px"><div class="pv-qs-res"></div>`;
  const inp = box.querySelector('input'), res = box.querySelector('.pv-qs-res');
  const apps = PV.m.apps.filter(a => !a.hidden && !a.dfolder);
  const sets = SETTINGS_MENU.flatMap(([, tab, rows]) => rows.map(([t, sub]) => ({ t, sub, tab: SET_GROUP[t] || tab })));
  const draw = () => {
    const q = inp.value.trim().toLowerCase(), sens = ui.searchSensitivity;
    const A = (q ? apps.filter(a => qsMatch(a.label, q, sens)) : apps).slice(0, q ? 12 : 8);
    const C = ui.searchContacts && q ? DEMO_CONTACTS.filter(c => qsMatch(c, q, sens)) : [];
    const S = q ? sets.filter(x => qsMatch(x.t + ' ' + (x.sub || ''), q, sens)) : [];
    const h = t => `<div class="pv-qs-h" style="font-size:${11*T.ts}px">${t}</div>`;
    let html = '';
    if (A.length) html += h(q ? 'APPAR' : 'FÖRSLAG') + `<div class="pv-qs-apps">${A.map(a => `<div class="pv-qs-app" data-qapp="${esc(a.key)}"><div class="pv-ic" style="width:${46*T.is}px;height:${46*T.is}px;border-radius:${T.iconRadius * 46 / 54}px;background:${iconColor(a.pkg)};font-size:${19*T.is}px"><span>${esc(a.label.charAt(0).toUpperCase())}</span></div><div style="font-size:${12*T.ts}px">${esc(a.label)}</div></div>`).join('')}</div>`;
    if (C.length) html += h('KONTAKTER') + C.map(c => `<div class="pv-qs-row" data-qc="${esc(c)}"><span class="av">${esc(c.charAt(0))}</span><span style="font-size:${15*T.ts}px">${esc(c)}</span></div>`).join('');
    if (S.length) html += h('INSTÄLLNINGAR') + S.map(x => `<div class="pv-qs-row" data-qs="${x.tab}"><div><div style="font-size:${15*T.ts}px">${esc(x.t)}</div>${x.sub ? `<div style="color:#C8C8CC;font-size:${12*T.ts}px">${esc(x.sub)}</div>` : ''}</div></div>`).join('');
    if (q && !html) html = `<div style="color:#C8C8CC;padding:20px 6px;font-size:${14*T.ts}px">Inga träffar för "${esc(inp.value.trim())}"</div>`;
    res.innerHTML = html;
  };
  inp.addEventListener('input', draw);
  inp.addEventListener('keydown', e => { if (e.key === 'Escape') { closeOverlay(); e.preventDefault(); } else if (e.key === 'Enter') { const f = res.querySelector('[data-qapp]'); if (f) f.click(); } });
  box.addEventListener('click', e => {
    const a = e.target.closest('[data-qapp]'), c = e.target.closest('[data-qc]'), st = e.target.closest('[data-qs]');
    if (a) { const x = findItem(a.dataset.qapp); closeOverlay(); if (x) setTimeout(() => launch(x, null), 60); }
    else if (c) { closeOverlay(); toast(c.dataset.qc + ' öppnas i Kontakter på telefonen'); }
    else if (st) { closeOverlay(); if (typeof go === 'function') { go('mobil'); if (window.mobTab) window.mobTab(st.dataset.qs); } }
  });
  draw();
  openOverlay('search', box, { from:1 });
  homeFade(true);
  box.animate([{ transform:'translateY(-24px)' }, { transform:'none' }], { duration:220 / T.speed, easing:'cubic-bezier(.4,0,.2,1)' });
  setTimeout(() => inp.focus(), 30);
}

function openFolder(name){
  const f = sectionsFor(PV.m.apps.find(a => a.folder === name) ? PV.m.apps.find(a => a.folder === name).tab : (PV.m.folders.find(x => x.name === name) || {}).tab || 'FAVORITER')
    .flatMap(s => s.items).find(i => i.folder === name) || { folder:name, apps:[] };
  const ui = PV.m.ui, D = drawerMetrics(), cols = ui.folderColumns || ui.drawerCols;
  const fb = folderBg(name);
  // App 0.9.20: folderBlurDp suddar bara bakom själva mappkortet (frostat glas), inte hela skärmen.
  const fBlur = ui.blur && ui.folderBlurDp > 0 ? ui.folderBlurDp : 0;
  const box = E('div', 'pv-folder', `background:${sheenBg()}${css(Object.assign({}, fb, { a:Math.max(fb.a, T.sheet.a) }))};border:1px solid ${css(T.sheetBorder)};border-radius:${T.cardRadius}px;${fBlur ? `backdrop-filter:blur(${fBlur}px);-webkit-backdrop-filter:blur(${fBlur}px);` : ''}`);
  // App 0.9.44: storlek efter innehållet, högst folderMaxHeight % av skärmen och sedan scroll; folderGapDp och folderShadow.
  const sh = ui.folderShadow / 100;
  box.style.maxHeight = (H * ui.folderMaxHeight / 100) + 'px'; box.style.display = 'flex'; box.style.flexDirection = 'column';
  if (sh > 0) box.style.boxShadow = `0 ${6 + 18 * sh}px ${12 + 40 * sh}px rgba(0,0,0,${(0.7 * sh).toFixed(2)})`;
  box.appendChild(E('div', 'ttl', `font-size:${18*T.ts}px`, esc(f.folder)));
  if (!f.apps.length) box.appendChild(E('div', '', `color:${css(T.textSecondary)};font-size:${14*T.ts}px;padding:4px`, 'Mappen är tom. Lägg till appar på admin-sidan, eller håll inne på en app och välj "Lägg i mapp".'));
  const list = E('div', 'pv-flist', `min-height:0;overflow-y:auto;display:grid;grid-template-columns:repeat(${cols},1fr);gap:${ui.folderGapDp}px 0;scrollbar-width:none`);
  f.apps.forEach(a => { const cell = E('div', 'pv-cell'); cell.appendChild(appIcon(a, D.size, { label: ui.drawerLabels, where:'drawer' })); list.appendChild(cell); });
  box.appendChild(list);
  openOverlay('folder', box, { dim:0.45, from: ui.sharedOn ? 0.15 + 0.5 * (1 - ui.sharedStrength / 100) : undefined });
  box.style.top = Math.max(60, (H - box.offsetHeight) / 2) + 'px';
  // App 0.9.54 delad övergång: mappen växer ut ur mappikonen.
  const fi = ui.sharedOn && scr.querySelector(`[data-folder="${CSS.escape(name)}"]`);
  if (fi) { const sr = scr.getBoundingClientRect(), k = sr.width / W, b = fi.getBoundingClientRect(), bx = box.getBoundingClientRect();
    box.style.transformOrigin = `${((b.left + b.width / 2 - bx.left) / k).toFixed(0)}px ${((b.top + b.height / 2 - bx.top) / k).toFixed(0)}px`; }
}

function openOverview(){
  if (PV.overlay) return;
  const m = PV.m, ui = m.ui;
  const ov = E('div', 'pv-ov');
  ov.innerHTML = `<div class="h1" style="font-size:${22*T.ts}px">Hemskärmar</div><div class="h2" style="font-size:${13*T.ts}px;color:${css(T.textSecondary)}">Tryck för att gå dit, håll inne och dra för att flytta</div>`;
  const row = E('div', 'pv-ovrow');
  const cur = Math.round(PV.pos);
  for (let p = 0; p < m.pages; p++) {
    const card = E('div', 'pv-ovcard');
    const sel = p === cur, isHome = p === m.homeIndex;
    const pg = E('div', 'pv-ovpage', `background:${css(T.card)};border:${sel ? 2 : 1}px solid ${sel ? css(T.accent) : css(T.sheetBorder)}`);
    const cell = (166 - 12) / ui.homeCols;
    if (isHome) pg.insertAdjacentHTML('beforeend', `<div style="padding-top:${cell * 1.9}px;text-align:center"><div style="font-family:'Barlow Condensed';font-weight:300;font-size:${26*T.ts}px;color:${css(T.text, .8)}">12:00</div>
      ${[0,1].map(() => `<div style="display:flex;justify-content:center;gap:${cell*.35}px;margin:8px 0">${Array.from({ length: ui.homeCols }, () => `<i style="display:block;width:${cell*.55}px;height:${cell*.55}px;border-radius:5px;background:${css(T.text, .25)}"></i>`).join('')}</div>`).join('')}</div>`);
    m.widgets.filter(w => (w.page || 0) === p).forEach(w => pg.insertAdjacentHTML('beforeend', `<div style="position:absolute;left:${6 + cell * w.x + 1}px;top:${6 + cell * w.y + 1}px;width:${cell * w.w - 2}px;height:${cell * w.h - 2}px;border-radius:6px;background:${css(T.accent, .25)};border:1px solid ${css(T.accent, .7)}"></div>`));
    pg.addEventListener('click', () => { closeOverlay(); goPage(p); });
    card.appendChild(pg);
    card.appendChild(E('div', '', `margin-top:10px;font-size:${14*T.ts}px`, 'Skärm ' + (p + 1)));
    const chips = E('div', 'pv-chips');
    const chip = (txt, on, danger, fn) => { const c = E('div', 'pv-chip', `border-radius:${T.tabRadius}px;${on ? `background:${css(T.tabSelectedFill)};border:1px solid ${css(T.tabSelectedBorder)};color:${css(T.tabSelectedText)}` : `border:1px solid ${css(T.tabBorder)};color:${danger ? '#FF8A80' : css(T.text)}`}`, txt); c.addEventListener('click', e => { e.stopPropagation(); fn(); }); return c; };
    chips.appendChild(chip(isHome ? '⌂ Hemskärm' : '⌂', isHome, false, () => { m.homeIndex = p; rerender(); closeOverlay(); setTimeout(openOverview, 200); }));
    if (!isHome && !m.widgets.some(w => (w.page || 0) === p) && m.pages > 1) chips.appendChild(chip('Ta bort', false, true, () => {
      m.widgets.forEach(w => { if ((w.page || 0) > p) w.page--; }); if (m.homeIndex > p) m.homeIndex--; m.pages--; rerender(); closeOverlay(); setTimeout(openOverview, 200);
    }));
    card.appendChild(chips);
    row.appendChild(card);
  }
  const add = E('div', 'pv-ovcard');
  const addc = E('div', 'pv-ovpage', `border:2px solid ${css(T.text, .35)};display:grid;place-items:center;text-align:center`, `<div><div style="font-size:42px;font-weight:300">+</div><div style="font-size:${13*T.ts}px;color:${css(T.textSecondary)}">Ny skärm</div></div>`);
  addc.addEventListener('click', () => { m.pages++; rerender(); closeOverlay(); setTimeout(openOverview, 200); });
  add.appendChild(addc); row.appendChild(add);
  ov.appendChild(row);
  ov.appendChild(E('div', '', `font-size:${12*T.ts}px;color:${css(T.textSecondary)};padding:16px;text-align:center`, 'Tomma skärmar som inte är hemskärm kan tas bort.'));
  ov.addEventListener('pointerdown', e => { if (e.target === ov || e.target === row) { e.stopPropagation(); closeOverlay(); } });
  openOverlay('overview', ov, { from:1.12 });
  setTimeout(() => { row.scrollLeft = cur * 182; }, 0);
}

// ---------- Öppna app och kom tillbaka ----------
function launch(app, anchor){
  const ui = PV.m.ui, ms = 360 / T.speed;
  const sr = scr.getBoundingClientRect(), k = sr.width / W;
  let r = { x:W / 2 - 27, y:H / 2 - 27, w:54, h:54 };
  const ic = anchor && anchor.querySelector('.pv-ic');
  if (ic) { const b = ic.getBoundingClientRect(); r = { x:(b.left - sr.left) / k, y:(b.top - sr.top) / k, w:b.width / k, h:b.height / k }; }
  const col = iconColor(app.pkg);
  const el = E('div', 'pv-launch', `left:0;top:0;width:${W}px;height:${H}px;background:linear-gradient(180deg,${col},#0b0d10 75%)`);
  el.innerHTML = `<div style="width:96px;height:96px;border-radius:28px;background:${col};display:grid;place-items:center;font-size:44px;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.4)">${esc(app.label.charAt(0).toUpperCase())}</div>
    <div style="margin-top:18px;font-size:20px;font-weight:600">${esc(app.label)}</div>
    <div style="margin-top:8px;font-size:13px;opacity:.7;text-align:center;padding:0 40px">Appen öppnas på telefonen.<br>Tryck här eller på Hem för att gå tillbaka.</div>`;
  el.style.zIndex = 70;
  el.addEventListener('pointerdown', e => { e.stopPropagation(); goHome(); });
  scr.appendChild(el);
  PV.launchEl = el; PV.overlay = 'launch';
  const a = ui.appOpenAnimation;
  if (a === 'INGEN') return;
  if (a === 'SKALA') el.animate([
    { clipPath:`inset(${r.y}px ${W - r.x - r.w}px ${H - r.y - r.h}px ${r.x}px round ${T.iconRadius}px)`, opacity:0.6 },
    { clipPath:'inset(0px 0px 0px 0px round 36px)', opacity:1 }], { duration:ms, easing:'cubic-bezier(.4,0,.2,1)' });
  else if (a === 'BALLONG') {
    // Som i launchern: själva ikonen växer, gungar till och täcker skärmen. Skärmen får ikonens färg precis innan appen tonar fram.
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, r1 = Math.min(W, H) * 0.6 / r.w, full = Math.max(W, H) * 1.15 / r.w;
    const mx = (W / 2 - cx) * 0.45, my = (H / 2 - cy) * 0.45;
    const lager = E('div', '', 'position:absolute;inset:0;z-index:71;pointer-events:none;overflow:hidden');
    const vaxer = E('div', '', `position:absolute;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`);
    const bild = ic ? ic.cloneNode(true) : E('div', '', `background:${col};border-radius:${r.w * 0.26}px`);
    bild.style.width = r.w + 'px'; bild.style.height = r.h + 'px'; bild.style.margin = '0';
    vaxer.appendChild(bild);
    const farg = E('div', '', `position:absolute;inset:0;background:${col};opacity:0`);
    lager.append(vaxer, farg); scr.appendChild(lager);
    const tid = 460 / T.speed, steg = (x, y, sx, sy) => `translate(${x}px,${y}px) scale(${sx},${sy})`;
    vaxer.animate([
      { transform:steg(0, 0, 1, 1) },
      { transform:steg(mx, my, r1 * 1.05, r1 * 0.95), offset:0.35 },
      { transform:steg(mx, my, r1, r1), offset:0.55, easing:'ease-in' },
      { transform:steg(W / 2 - cx, H / 2 - cy, full, full) }], { duration:tid, fill:'forwards' });
    const an = farg.animate([{ opacity:0 }, { opacity:0, offset:0.7 }, { opacity:1, offset:0.98 }, { opacity:1 }], { duration:tid, fill:'forwards' });
    el.animate([{ opacity:0 }, { opacity:0, offset:0.7 }, { opacity:1 }], { duration:660 / T.speed });
    an.onfinish = () => { lager.animate([{ opacity:1 }, { opacity:0 }], { duration:200 / T.speed, fill:'forwards' }).onfinish = () => lager.remove(); };
  }
  else if (a === 'AVSLOJA') el.animate([{ clipPath:`circle(${r.w / 2}px at ${r.x + r.w / 2}px ${r.y + r.h / 2}px)` }, { clipPath:`circle(${Math.hypot(W, H)}px at ${r.x + r.w / 2}px ${r.y + r.h / 2}px)` }], { duration:ms * 1.1, easing:'cubic-bezier(.4,0,.2,1)' });
  else el.animate([{ transform:'translateY(8%)', opacity:0 }, { transform:'none', opacity:1 }], { duration:280, easing:'cubic-bezier(.4,0,.2,1)' });
  if (PV.sheetY < H) setTimeout(() => openSheet(false), ms);
}
function goHome(){
  if (PV.launchEl) {
    const el = PV.launchEl; PV.launchEl = null; PV.overlay = null;
    el.remove();
    const ui = PV.m.ui, home = document.getElementById('pvHome');
    if (ui.returnAnimation !== 'INGEN') {
      const from = ui.returnAnimation === 'ZOOMA' ? { transform:'scale(.88)', opacity:0 } : ui.returnAnimation === 'GLID' ? { transform:'translateY(120px)', opacity:0 } : { opacity:0 };
      home.animate([from, { transform:'none', opacity:1 }], { duration: 380 / T.speed, easing:'cubic-bezier(.4,0,.2,1)' });
    }
    return;
  }
  if (PV.overlay) closeOverlay();
  if (PV.feed > 0) openFeed(false);
  if (PV.sheetY < H) openSheet(false);
  if (Math.round(PV.pos) !== PV.m.homeIndex || PV.pos % 1) goPage(PV.m.homeIndex);
}
// ---------- Flytta och ändra storlek på widgetar från webben ----------
// Positionen sparas i telefonens tema som w_<id> = "x,y,w,h,page" (rutnätsceller). Backend tidsstämplar fältet,
// så senaste ändringen vinner mot det som görs på telefonen.
const SNAP = { fin:0.25, halv:0.5, hel:1, fri:0.01 };
function weditStart(el, p, resize){
  const id = el.dataset.wid, w = PV.m.widgets.find(x => String(x.id) === String(id)); if (!w) return null;
  const st = w.stack != null ? PV.m.widgets.filter(x => x.stack === w.stack && (x.page || 0) === (w.page || 0)) : [w];
  el.classList.add('pv-wdrag');
  return { mode:'wedit', el, w, group:st, resize, p0:p, x0:w.x, y0:w.y, w0:w.w, h0:w.h,
    l0:parseFloat(el.style.left), t0:parseFloat(el.style.top), wd0:parseFloat(el.style.width), ht0:parseFloat(el.style.height), samples:[] };
}
function weditCalc(g, p){
  const L = homeLayout(), ui = PV.m.ui, s = SNAP[ui.widgetWebSnap] || 0.25, q = v => Math.round(v / s) * s;
  const dx = (p.x - g.p0.x) / L.cell, dy = (p.y - g.p0.y) / L.cell, rows = Math.floor((L.pagerH - 16) / L.cell * 4) / 4;
  let { x0:x, y0:y, w0:w, h0:h } = g;
  if (g.resize) { w = Math.max(s < 0.25 ? 0.5 : s, Math.min(ui.homeCols - x, q(g.w0 + dx))); h = Math.max(s < 0.25 ? 0.5 : s, Math.min(rows - y, q(g.h0 + dy))); }
  else { x = Math.max(0, Math.min(ui.homeCols - w, q(g.x0 + dx))); y = Math.max(0, Math.min(rows - h, q(g.y0 + dy))); }
  const r = v => Math.round(v * 100) / 100;
  return { x:r(x), y:r(y), w:r(w), h:r(h) };
}
function weditMove(g, p){
  const n = weditCalc(g, p), L = homeLayout();
  g.el.style.left = (g.l0 + (n.x - g.x0) * L.cell) + 'px'; g.el.style.top = (g.t0 + (n.y - g.y0) * L.cell) + 'px';
  g.el.style.width = (g.wd0 + (n.w - g.w0) * L.cell) + 'px'; g.el.style.height = (g.ht0 + (n.h - g.h0) * L.cell) + 'px';
  g.n = n;
}
function weditEnd(g){
  g.el.classList.remove('pv-wdrag');
  const n = g.n; if (!n || (n.x === g.x0 && n.y === g.y0 && n.w === g.w0 && n.h === g.h0)) return;
  g.group.forEach(w => { Object.assign(w, n); if (String(w.id).startsWith('demo-')) return; PV.wmoved[w.id] = `${n.x},${n.y},${n.w},${n.h},${w.page || 0}`; });
  renderAll(); renderPanel();
}
window.pvWedit = on => { PV.wedit = on; if (on) { if (PV.sheetY < H) openSheet(false); if (PV.overlay) closeOverlay(); } renderAll(); renderPanel(); };
window.pvWsave = () => {
  const id = PV.m.id, keys = Object.keys(PV.wmoved); if (!id || !keys.length) return;
  const t = clone(phonePref(id, 'theme')) || {};
  keys.forEach(k => { t[wKey(k)] = PV.wmoved[k]; });
  edit(id).theme = t; markDirty('phones');
  PV.wmoved = {}; renderPanel(); toast('Tryck Spara uppe till höger, så flyttas widgetarna på telefonen vid nästa synk');
};
window.pvWundo = () => { PV.wmoved = {}; PV.sig = ''; window.pvRefresh(true); };

// ---------- Mest använda appar (app 0.9.59) ----------
// Liten rad utan etiketter, 44 dp ikoner, 8 dp ovanför dockan, lådans sheet-färg/kant/radie + skugga. Telefonen räknar
// appstarterna själv (synkas inte), så previewn visar de första apparna som inte redan ligger i dockan.
function recentRow(){
  const m = PV.m, ui = m.ui, L = homeLayout();
  const inDock = new Set(m.dock.filter(Boolean).map(a => a.pkg));
  const apps = m.apps.filter(a => !inDock.has(a.pkg)).slice(0, ui.recentCount);
  const box = E('div', 'pv-recent', `position:absolute;left:50%;bottom:${L.bottom + 8}px;transform:translateX(-50%);display:flex;gap:10px;padding:10px 12px;background:${css(T.sheet)};border:1px solid ${css(T.sheetBorder)};border-radius:${Math.min(T.sheetRadius, 32)}px;box-shadow:0 10px 28px rgba(0,0,0,.5);transform-origin:50% 100%`);
  const icons = [];
  apps.forEach(a => { const ic = appIcon(a, 44, {}); ic.style.padding = '0'; ic.addEventListener('click', ev => { ev.stopPropagation(); closeOverlay(); }); box.appendChild(ic); icons.push(ic); });
  const wrap = E('div', 'pv-abs'); wrap.appendChild(box);
  openOverlay('recent', wrap, { from: 1 });
  const f = (ui.recentFlash || 0) / 100, sp = T.speed;
  if (f <= 0) { box.animate([{ opacity:0, transform:'translateX(-50%) translateY(24px) scale(.85)' }, { opacity:1, transform:'translateX(-50%) translateY(0) scale(1)' }], { duration: transMs(240) / sp, easing:'cubic-bezier(.2,0,0,1)' }); return; }
  // App 0.9.60 recentFlash: studsar upp ur dockan (damping 1 − 0,55·f, skala 1 − 0,45·f, 40 dp·f), ljust band sveper
  // vänster→höger på ~560 ms, kanten glöder i accent och tonar ut, ikonerna poppar en i taget (45 ms) från 1 − 0,8·f.
  const s0 = 1 - 0.45 * f, y0 = 40 * f, over = 0.12 * f * (1 - (1 - 0.55 * f)) / 0.55 + 0.02 * f;
  box.animate([
    { opacity:0, transform:`translateX(-50%) translateY(${y0}px) scale(${s0})` },
    { opacity:1, transform:`translateX(-50%) translateY(${-y0 * 0.15}px) scale(${1 + over})`, offset:0.55 },
    { transform:`translateX(-50%) translateY(${y0 * 0.04}px) scale(${1 - over * 0.35})`, offset:0.8 },
    { opacity:1, transform:'translateX(-50%) translateY(0) scale(1)' }], { duration: (380 + 220 * f) / sp, easing:'cubic-bezier(.2,0,0,1)' });
  box.style.overflow = 'hidden';
  const band = E('div', '', `position:absolute;top:0;bottom:0;width:45%;left:0;pointer-events:none;background:linear-gradient(100deg, transparent, rgba(255,255,255,${0.35 * f}), ${css(T.accent, 0.45 * f)}, transparent);mix-blend-mode:screen`);
  box.appendChild(band);
  band.animate([{ transform:'translateX(-110%)' }, { transform:'translateX(240%)' }], { duration: 560 / sp, easing:'cubic-bezier(.4,0,.2,1)', fill:'forwards' });
  box.animate([{ boxShadow:`0 10px 28px rgba(0,0,0,.5), 0 0 ${18 * f}px ${css(T.accent, 0.9 * f)}`, borderColor:css(T.accent, 0.9) }, { boxShadow:'0 10px 28px rgba(0,0,0,.5), 0 0 0 transparent', borderColor:css(T.sheetBorder) }], { duration: 900 / sp, easing:'ease-out' });
  icons.forEach((ic, i) => ic.animate([{ opacity:0, transform:`scale(${1 - 0.8 * f})` }, { opacity:1, transform:`scale(${1 + 0.12 * f})`, offset:0.6 }, { opacity:1, transform:'scale(1)' }], { duration: 320 / sp, delay: (120 + 45 * i) / sp, easing:'cubic-bezier(.2,0,0,1)', fill:'backwards' }));
}
window.pvRecent = () => { if (PV.overlay) closeOverlay(); recentRow(); };

// ---------- Popup-widgetar (app 0.9.52) ----------
// En widget växer upp ur app-ikonen (svep upp eller dubbeltryck). Vilken widget som hör till appen väljs bara på telefonen,
// så previewn visar en ruta med appens namn.
function popupWidget(a, anchor){
  const ui = PV.m.ui; if (!ui.popupOn) return;
  const sr = scr.getBoundingClientRect(), k = sr.width / W;
  let cx = W / 2, cy = H * 0.6;
  const ic = anchor && anchor.querySelector('.pv-ic');
  if (ic) { const b = ic.getBoundingClientRect(); cx = (b.left + b.width / 2 - sr.left) / k; cy = (b.top - sr.top) / k; }
  const w = W * ui.popupWidth / 100, h = ui.popupHeight;
  const left = Math.max(8, Math.min(W - w - 8, cx - w / 2)), top = Math.max(40, Math.min(H - h - 60, cy - h - 12));
  const box = E('div', 'pv-popw', `left:${left}px;top:${top}px;width:${w}px;height:${h}px;background:${sheenBg()}${css(T.card, 1.4)};border:1px solid ${css(T.cardBorder)};border-radius:${T.cardRadius}px;color:${css(T.text)};transform-origin:${cx - left}px ${cy - top + 27}px`);
  box.innerHTML = `<div class="pv-ic" style="width:40px;height:40px;border-radius:${T.iconRadius * 40 / 54}px;background:${iconColor(a.pkg)};font-size:17px"><span>${esc(a.label.charAt(0).toUpperCase())}</span></div>
    <div style="font-size:${15*T.ts}px;font-weight:600;margin-top:10px">${esc(a.label)}</div>
    <div style="font-size:${12*T.ts}px;color:${css(T.textSecondary)};margin-top:4px;text-align:center">Appens widget visas här.<br>Vilken widget väljs på telefonen.</div>`;
  openOverlay('popup', box, { dim:0.25, from: ui.popupAnimation === 'vaxa' ? 0.15 : 1 });
  if (ui.popupAnimation === 'ingen') box.getAnimations().forEach(x => x.finish());
}
window.pvPopupTest = () => {
  if (!scr || !PV.m) return; if (PV.sheetY < H) openSheet(false);
  const el = scr.querySelector('#pvPager [data-where="home"]') || scr.querySelector('#pvDockRow [data-app]');
  const a = el ? findItem(el.dataset.app) : PV.m.apps[0]; if (a) popupWidget(a, el);
};

// ---------- Mitt Flöde (app 0.9.47) ----------
// Kort från config.feed: [{title, value, subtitle, icon, source, updated, url}]. Utan data visas ett platshållarkort.
// ---------- Energi (app 0.9.61): påhittade siffror, telefonen hämtar de riktiga från Victron VRM och Tibber ----------
const ENERGY = { totalMwh:4.3, solarW:2380, maxW:4120, battery:78, loadW:1140, gridW:180, yieldKwh:14.2, usedKwh:9.8, priceOre:84, cheap:'03:15', cheapOre:41, krToday:8.4, monthKwh:212, monthKr:198 };
const nf = (x, d) => Number(x).toLocaleString('sv-SE', { minimumFractionDigits:d || 0, maximumFractionDigits:d || 0 });
function quarterPrices(){
  const out = []; for (let i = 0; i < 96; i++) { const h = i / 4; out.push(Math.round(55 + 30 * Math.sin((h - 9) / 24 * Math.PI * 2) + 22 * Math.exp(-Math.pow(h - 18, 2) / 4) + 14 * Math.exp(-Math.pow(h - 8, 2) / 3) + 4 * Math.sin(i * 1.7))); }
  return out;
}
function solarHtml(w, h){
  const ui = PV.m.ui, E_ = ENERGY, r = Math.min(h * 0.36, w * 0.17), C = 2 * Math.PI * r, anim = ui.solarAnim;
  const rows = [['Solel nu', nf(E_.solarW / 1000, 1) + ' kW'], ['Idag', nf(E_.yieldKwh, 1) + ' kWh']];
  if (ui.solarShowMax) rows.push(['Max idag', nf(E_.maxW) + ' W']);
  if (ui.solarShowGrid) rows.push(['Från nätet', nf(E_.gridW) + ' W']);
  if (ui.solarShowUsage) rows.push(['Förbrukat', nf(E_.usedKwh, 1) + ' kWh']);
  return `<div class="pv-energy" style="color:${css(T.text)}">
    <svg width="${r * 2 + 12}" height="${r * 2 + 12}" viewBox="0 0 ${r * 2 + 12} ${r * 2 + 12}" style="flex:none">
      <circle cx="${r + 6}" cy="${r + 6}" r="${r}" fill="none" stroke="${css(T.text, 0.12)}" stroke-width="7"/>
      <circle class="${anim ? 'pv-ring-anim' : ''}" cx="${r + 6}" cy="${r + 6}" r="${r}" fill="none" stroke="#7CFC6A" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - E_.battery / 100)}" transform="rotate(-90 ${r + 6} ${r + 6})" style="--c:${C}"/>
      <text x="${r + 6}" y="${r + 4}" text-anchor="middle" fill="currentColor" font-size="${r * 0.5}" font-weight="600">${E_.battery}%</text>
      <text x="${r + 6}" y="${r + 6 + r * 0.42}" text-anchor="middle" fill="currentColor" opacity=".6" font-size="${r * 0.26}">batteri</text>
    </svg>
    <div class="pv-energy-rows" style="font-size:${12 * T.ts}px">${rows.map(([k, v], i) => `<div><span style="opacity:.65">${i === 0 ? `<span class="${anim ? 'pv-sun' : ''}">☀</span> ` : ''}${k}</span><b>${v}</b></div>`).join('')}</div></div>`;
}
function tibberHtml(w, h){
  const ui = PV.m.ui, E_ = ENERGY, q = quarterPrices(), now = new Date(), cur = now.getHours() * 4 + Math.floor(now.getMinutes() / 15);
  const mx = Math.max(...q), mn = Math.min(...q), bh = Math.max(24, h - 64 * T.ts);
  const col = v => v <= mn + (mx - mn) * 0.33 ? '#7CFC6A' : v >= mn + (mx - mn) * 0.7 ? '#FF8A65' : css(T.accent);
  return `<div style="display:flex;flex-direction:column;height:100%;padding:10px 12px;box-sizing:border-box;color:${css(T.text)}">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:${22 * T.ts}px;font-weight:600">${E_.priceOre} <small style="font-size:${12 * T.ts}px;opacity:.7">öre/kWh</small></span><span style="font-size:${11 * T.ts}px;opacity:.65">${nf(E_.usedKwh, 1)} kWh · ${nf(E_.krToday, 2)} kr idag</span></div>
    <div class="pv-bars" style="height:${bh}px">${q.map((v, i) => `<i class="${i === cur && ui.tibberAnim ? 'now pulse' : i === cur ? 'now' : ''}" style="height:${(8 + 92 * (v - mn) / (mx - mn)).toFixed(1)}%;background:${col(v)};opacity:${i < cur ? 0.45 : 1};${ui.tibberAnim ? `animation-delay:${(i * 6)}ms` : 'animation:none'}"></i>`).join('')}</div>
    <div style="display:flex;justify-content:space-between;font-size:${9 * T.ts}px;opacity:.5"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div>`;
}
// App 0.9.72: Bästa eltider (kind "eltips"): billigaste N-timmarsfönstret idag och i morgon i grönt, dyraste att undvika i rött,
// tidslinje med en stapel per timme steglöst grön → röd, bästa fönstret vit ram, passerade timmar nedtonade, vit prick = nu.
// Före ca 13:00 finns inga priser för i morgon. Stor widget: tre billigaste fönstren per dag + batteritips från Victron.
const ELT_GREEN = '#39E58C', ELT_RED = '#FF5A5A';
function eltPrices(day){
  return Array.from({ length:24 }, (_, h) => Math.round(52 + 28 * Math.sin((h - 9 + day * 1.3) / 24 * Math.PI * 2) + 26 * Math.exp(-Math.pow(h - 18, 2) / 4) + 15 * Math.exp(-Math.pow(h - 8, 2) / 3) - day * 6 * Math.exp(-Math.pow(h - 3, 2) / 6) + 3 * Math.sin(h * 1.9 + day)));
}
function eltWindows(p, n, from){
  const out = []; for (let s = from || 0; s + n <= 24; s++) out.push({ s, e:s + n, avg: p.slice(s, s + n).reduce((a, x) => a + x, 0) / n });
  return out;
}
function eltPick(p, n, k, from){   // k billigaste fönster som inte överlappar
  const all = eltWindows(p, n, from).sort((a, b) => a.avg - b.avg), got = [];
  all.forEach(w => { if (got.length < k && !got.some(g => w.s < g.e && g.s < w.e)) got.push(w); });
  return got;
}
const eltH = x => String(x % 24).padStart(2, '0');
function eltDays(){
  const n = Math.max(1, Math.min(6, PV.m.ui.elTipHours || 3)), now = new Date(), hr = now.getHours();
  const tom = hr >= 13 || PV.eltTomorrow;
  return [{ lbl:'Idag', p:eltPrices(0), now:hr, n }, { lbl:'I morgon', p:tom ? eltPrices(1) : null, now:-1, n }];
}
function eltipsHtml(w, h){
  const ui = PV.m.ui, anim = ui.elTipAnim, k = T.ts, days = eltDays(), n = days[0].n;
  const tl = Math.max(10, Math.min(26, (h - 40 * k) / 2 - 30 * k));
  const row = (d, di) => {
    if (!d.p) return `<div class="pv-elt-row"><div class="pv-elt-l"><span style="opacity:.75">${d.lbl}</span><span style="opacity:.55">Priserna kommer ca 13:00</span></div></div>`;
    const best = eltPick(d.p, n, 1)[0], worst = eltWindows(d.p, n).sort((a, b) => b.avg - a.avg)[0];
    const mn = Math.min(...d.p), mx = Math.max(...d.p);
    const bars = d.p.map((v, i) => { const f = (v - mn) / Math.max(1, mx - mn); return `<i style="height:${(30 + 70 * f).toFixed(0)}%;background:hsl(${(120 * (1 - f)).toFixed(0)},78%,55%);opacity:${d.now >= 0 && i < d.now ? 0.3 : 1};${anim ? `animation-delay:${di * 120 + i * 12}ms` : 'animation:none'}"></i>`; }).join('');
    return `<div class="pv-elt-row${anim ? ' anim' : ''}" style="animation-delay:${di * 140}ms"><div class="pv-elt-l"><span><span style="opacity:.75">${d.lbl}</span> <b style="color:${ELT_GREEN}">${eltH(best.s)}–${eltH(best.e)}</b> <span style="opacity:.7">${nf(best.avg)} öre</span></span>${ui.elTipAvoid ? `<span style="color:${ELT_RED}">undvik ${eltH(worst.s)}–${eltH(worst.e)}</span>` : ''}</div>
      <div class="pv-elt-tl" style="height:${tl}px"><div class="pv-elt-bars${anim ? '' : ' still'}">${bars}</div><b class="pv-elt-best${anim ? ' glow' : ''}" style="left:${best.s / 24 * 100}%;width:${n / 24 * 100}%"></b>${d.now >= 0 ? `<u class="pv-elt-now${anim ? ' pulse' : ''}" style="left:${(d.now + new Date().getMinutes() / 60) / 24 * 100}%"></u>` : ''}</div></div>`;
  };
  return `<div class="pv-elt" style="color:${css(T.text)};font-size:${11 * k}px"><div class="pv-elt-h"><span style="font-size:${14 * k}px;font-weight:600">Bästa tider för el</span><span style="opacity:.6">${n} h i följd</span></div>${days.map(row).join('')}</div>`;
}
function eltipsExtra(){
  const ui = PV.m.ui, days = eltDays(), n = days[0].n;
  const r = (a, b) => `<div class="pv-xr"><span>${a}</span><b>${b}</b></div>`;
  let out = '';
  days.forEach(d => { out += r(d.lbl + ' · 3 billigaste', d.p ? eltPick(d.p, n, 3).map(x => `<span style="color:${ELT_GREEN}">${eltH(x.s)}–${eltH(x.e)}</span> ${nf(x.avg)}`).join(' · ') : 'ca 13:00'); });
  if (ui.elTipBattery) { const b = ENERGY.battery, best = eltPick(days[0].p, n, 1)[0];
    out += `<div class="pv-elt-bat" style="margin-top:2px">🔋 ${b > 60 ? `Batteriet ${b} %: kör på batteriet nu, ladda ${eltH(best.s)}–${eltH(best.e)}.` : `Batteriet ${b} %: ladda billigt ${eltH(best.s)}–${eltH(best.e)}.`}</div>`; }
  return out;
}
// App 0.9.73: Elråd (text), kind "eltext": en mening i temats textfärg. Previewn visar ett påhittat exempeltips (PV.eltTextDemo).
function eltextTip(){
  const ui = PV.m.ui, d = PV.eltTextDemo || 'pris';
  const kr = o => o % 100 === 0 ? `${o / 100 === 1 ? 'en krona' : o / 100 === 2 ? '2 kronor' : (o / 100) + ' kronor'}` : o >= 100 ? `${nf(o / 100, 2)} kr` : `${o} öre`;
  const span = n => n >= 14 ? 'två veckor' : n >= 7 ? (n === 7 ? 'en vecka' : `${n} dagar`) : `${n} dagar`;
  if (d === 'pris') { const days = Math.max(ui.elTextRareDays, 4); return `I morgon kl 18 går priset under ${kr(ui.elTextBelow)}, första gången på ${span(days)}.${ui.elTextSuggest ? ' ' + ui.elTextSuggest : ''}`; }
  if (d === 'natt') return `I natt kl 3 blir elen den billigaste på två veckor, ${Math.max(5, Math.round(90 * ui.elTextCheapPct / 100))} öre/kWh.`;
  if (d === 'vind') return ui.elTextWind ? `På lördag ser det ut att blåsa, upp till ${ui.elTextWindMs + 3} m/s. Då brukar elpriset bli lågt, så spara gärna tvätten till dess.` : '';
  if (d === 'varning') return ui.elTextWarn ? 'I morgon kl 17–20 blir elen ovanligt dyr, 3,40 kr/kWh. Vänta gärna med tvätt och disk.' : '';
  return '';
}
// App 0.9.74: fler tips (sol, kalender, norrsken, snö), högst elTextMaxTips åt gången. Påhittade exempel.
function eltextTips(){
  const ui = PV.m.ui, d = PV.eltTextDemo || 'pris', out = [];
  const t = eltextTip(); if (t) out.push(t);
  if (d === 'inget') return out;
  if (ui.elTextCal) out.push(`Om ${ui.elTextCalMin >= 60 ? (ui.elTextCalMin % 60 ? nf(ui.elTextCalMin / 60, 1) + ' timmar' : ui.elTextCalMin / 60 === 1 ? 'en timme' : ui.elTextCalMin / 60 + ' timmar') : ui.elTextCalMin + ' minuter'}: Tandläkaren, Norrtälje.`);
  if (ui.elTextSun) out.push(`Mycket sol i morgon, ${Math.max(ui.elTextSunHours, 6)} timmar och ${Math.max(ui.elTextSunMinTemp, 8)}°. Passa på att ladda mobiler och powerbanks.`);
  if (ui.elTextAurora) out.push(`Chans till norrsken i kväll, Kp ${Math.max(ui.elTextAuroraKp, 5)}. Titta norrut efter kl 21.`);
  if (ui.elTextSnow) out.push('SMHI varnar för snö i natt, 10–15 cm. Räkna med längre restid i morgon.');
  return out.slice(0, Math.max(1, Math.min(4, ui.elTextMaxTips || 2)));
}
function eltextTip1(){ return eltextTips()[0] || ''; }
function eltextHtml(){
  const ts = eltextTips(); if (!ts.length) return '';
  return `<div class="pv-eltext" style="color:${css(T.text)};font-size:${PV.m.ui.elTextSize * T.ts * 0.92}px">${ts.map(t => `<p>${esc(t)}</p>`).join('')}</div>`;
}
// App 0.9.65: Månadsanalys (kind "energy"): KPI:er, en stapel per dag (sol + köpt staplat), kommande dagar skuggade
// med snittförbrukningen, kostnadslinje i accent, dagens stapel pulserar. Påhittade siffror.
const MONTHS = ['januari','februari','mars','april','maj','juni','juli','augusti','september','oktober','november','december'];
function energyHtml(w, h){
  const ui = PV.m.ui, now = new Date(), days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), today = now.getDate();
  const SOL = '#FFC94D', GRID = '#6CB8FF', acc = css(T.accent), anim = ui.energyAnim;
  const d = Array.from({ length:days }, (_, i) => { const sol = Math.max(0, 2.5 + 2 * Math.sin(i * 0.9) + (i % 5) * 0.4), grid = 18 + 5 * Math.sin(i * 0.6 + 1) - sol * 0.6; return { sol, grid, cost: grid * 3.3 }; });
  const past = d.slice(0, today), solK = past.reduce((a, x) => a + x.sol, 0), gridK = past.reduce((a, x) => a + x.grid, 0), cost = past.reduce((a, x) => a + x.cost, 0);
  const avg = (solK + gridK) / today, own = Math.round(solK / (solK + gridK) * 100), prog = Math.round(cost / today * days / 10) * 10;
  const mx = Math.max(...d.map(x => (ui.energyShowSolar ? x.sol : 0) + (ui.energyShowGrid ? x.grid : 0)), avg) || 1;
  const kpi = (c, v, l, cls) => `<div class="pv-kpi"><b style="background:${c}"></b><span class="${cls || ''}" data-to="${v}">${anim ? 0 : nf(v)}</span><small>${l}</small></div>`;
  const ch = Math.max(30, h - 78 * T.ts), bw = 100 / days;
  let cum = 0; const cmax = d.reduce((a, x) => a + x.cost, 0);
  const pts = past.map((x, i) => { cum += x.cost; return `${(i + 0.5) * bw},${(100 - cum / cmax * 92).toFixed(1)}`; }).join(' ');
  const bars = d.map((x, i) => {
    const fut = i >= today, cur = i === today - 1, dl = anim ? `animation-delay:${i * 14}ms` : 'animation:none';
    if (fut) return `<i class="fut" style="height:${(avg / mx * 100).toFixed(1)}%;${dl}"></i>`;
    return `<i class="${cur && anim ? 'pulse' : ''}" style="height:${(((ui.energyShowSolar ? x.sol : 0) + (ui.energyShowGrid ? x.grid : 0)) / mx * 100).toFixed(1)}%;${dl}">${ui.energyShowSolar ? `<u style="flex:${x.sol};background:${SOL}"></u>` : ''}${ui.energyShowGrid ? `<u style="flex:${x.grid};background:${GRID}"></u>` : ''}</i>`;
  }).join('');
  return `<div class="pv-month" style="color:${css(T.text)};font-size:${11 * T.ts}px">
    <div class="pv-month-h"><span style="font-size:${15 * T.ts}px;font-weight:600">${MONTHS[now.getMonth()][0].toUpperCase() + MONTHS[now.getMonth()].slice(1)}</span>${ui.energyShowForecast ? `<span style="color:${acc}">prognos <span data-to="${prog}">${anim ? 0 : nf(prog)}</span> kr</span>` : ''}</div>
    <div class="pv-kpis">${ui.energyShowSolar ? kpi(SOL, Math.round(solK), 'Sol kWh') : ''}${ui.energyShowGrid ? kpi(GRID, Math.round(gridK), 'Köpt kWh') : ''}${kpi(acc, Math.round(cost), 'Kostat kr')}${kpi('#9BE89B', own, 'Egen %')}</div>
    <div class="pv-month-ch" style="height:${ch}px"><div class="pv-month-bars">${bars}</div>${ui.energyShowCost ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline class="${anim ? 'draw' : ''}" points="${pts}" fill="none" stroke="${acc}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>` : ''}</div></div>`;
}
function countUp(el){
  const t0 = performance.now(), els = [...el.querySelectorAll('[data-to]')];
  const step = now => { const p = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - p, 3); els.forEach(x => x.textContent = nf(Math.round(+x.dataset.to * e))); if (p < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function vrmAnalysisData(){ return { summary:'Solen täckte 71 % av elen i dag', parts:[['Sol', 10.1, '#FFD54F'], ['Batteri', 2.6, '#7CFC6A'], ['Nät', 1.5, '#90A4AE']], rows:[['Sol idag', '10,1 kWh'], ['Batteri ut', '2,6 kWh'], ['Från nätet', '1,5 kWh'], ['Uppdaterad', 'för 2 min sedan']], points:['Producerat 14,2 kWh, 18 % över veckosnittet', 'Batteriet laddades fullt 13:40', 'Från nätet bara 1,5 kWh, mest i morse', 'Bästa timmen 12–13 med 3,1 kWh'] }; }
function tibberAnalysisData(){ return { summary:'Månaden landar på ca 1 850 kr', parts:[['Hittills', 1120, css(T.accent), '1 120 kr'], ['Prognos resten', 730, css(T.text, 0.3), '730 kr']], rows:[['Hittills i december', '1 120 kr · 1 210 kWh'], ['Prognos resten', '730 kr'], ['Snittpris', '92 öre/kWh'], ['Uppdaterad', 'för 4 min sedan']], points:['Snitt 75 kr per dag, i dag 8,40 kr hittills', 'Dagens takt ger 62 kr, under snittet', 'Pris nu 84 öre, 12 % över dagens snitt', 'Billigaste 3 timmarna framåt: 02–05 (41 öre)', 'Mest förbrukat 3 dec (24 kWh), minst 11 dec (9 kWh)', 'Dyraste dagen 7 dec, 2,10 kr/kWh i snitt', 'I morgon: snitt 68 öre, billigast 03–04'] }; }
// App 0.9.67: analyskorten som egna widgetar (kind vrmanalysis / tibberanalysis), 2.75 rader på hemskärmen, 250 dp i flödet.
// App 0.9.69: kortet fyller widgeten; h = höjd × 100 / widgetAdaptiveAt, punkter = (h − 130) / 26 (0–7),
// nyckelvärden två per rad = ((h − 130 − punkter × 26) / 40) × 2 (0–12).
const AN_KEYS = { vrmanalysis:[['Sol idag', '10,1 kWh'], ['Batteri', '78 %'], ['Från nätet', '1,5 kWh'], ['Förbrukat', '9,8 kWh'], ['Max idag', '4 120 W'], ['Egen andel', '71 %'], ['Vecka', '84 kWh'], ['Månad', '212 kWh'], ['Batteri ut', '2,6 kWh'], ['Till nätet', '0,4 kWh'], ['Bästa timme', '12–13'], ['Totalt', '4,3 MWh']],
  tibberanalysis:[['Pris nu', '84 öre'], ['Dagens snitt', '75 öre'], ['Idag', '8,40 kr'], ['Månaden', '1 120 kr'], ['Prognos', '1 850 kr'], ['Snitt/dag', '75 kr'], ['Billigast', '02–05'], ['Dyrast', '17–19'], ['I morgon', '68 öre'], ['Förbrukat', '1 210 kWh'], ['Snittpris', '92 öre'], ['Dyraste dag', '7 dec']] };
const AN_MORE = ['Solen täckte hela förbrukningen 10–14', 'Batteriet räcker till ca 03:00 i natt', 'Veckan 18 % bättre än förra'];
function analysisWidgetHtml(kind, hpx){
  const ui = PV.m.ui, A = kind === 'tibberanalysis' ? tibberAnalysisData() : vrmAnalysisData(), tot = A.parts.reduce((x, p) => x + p[1], 0) || 1, k = T.ts * 0.9;
  let pts = A.points, keys = [];
  if (hpx && ui.widgetAdaptive) {
    const h = hpx * 100 / ui.widgetAdaptiveAt, n = Math.max(0, Math.min(7, Math.floor((h - 130) / 26)));
    pts = A.points.concat(AN_MORE).slice(0, n);
    keys = AN_KEYS[kind].slice(0, Math.max(0, Math.min(12, Math.floor((h - 130 - n * 26) / 40) * 2)));
  }
  const keyHtml = keys.length ? `<div class="pv-ankeys" style="font-size:${10.5*k}px">${keys.map(([a, b]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div>` : '';
  return `<div class="pv-anw" style="background:linear-gradient(135deg, ${css(T.accent, 0.28)}, transparent 70%);color:${css(T.text)}">
    <div style="color:${css(T.accent)};font-size:${11*k}px;font-weight:600;letter-spacing:.04em">Analys · ${kind === 'tibberanalysis' ? 'Tibber' : 'Victron'}</div>
    <div style="font-size:${15*k}px;font-weight:700;margin:2px 0 6px">${esc(A.summary)}</div>
    <div class="pv-an-bar">${A.parts.map(p => `<i style="flex:${p[1]};background:${p[2]}"></i>`).join('')}</div>
    <div class="pv-an-leg" style="font-size:${10*k}px">${A.parts.map(p => `<span><b style="background:${p[2]}"></b>${esc(p[0])} ${esc(p[3] || Math.round(p[1] / tot * 100) + ' %')}</span>`).join('')}</div>
    ${pts.length ? `<ul class="pv-an-pts" style="font-size:${11*k}px">${pts.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${keyHtml}</div>`;
}
function energySections(){
  const ui = PV.m.ui, E_ = ENERGY, out = [];
  if (ui.vrmOn && ui.feedVrmGroup) {
    const c = [];
    if (ui.vrmAnalysis) c.push({ analysis:vrmAnalysisData() });
    if (ui.vrmSolar) c.push({ icon:'sun', title:'Solel nu', value:nf(E_.solarW / 1000, 1) + ' kW', subtitle:'max idag ' + nf(E_.maxW) + ' W' });
    if (ui.vrmBattery) c.push({ icon:'battery', title:'Batteri', value:E_.battery + ' %', subtitle:'laddar' });
    if (ui.vrmLoad) c.push({ icon:'home', title:'Förbrukning nu', value:nf(E_.loadW / 1000, 2) + ' kW' });
    if (ui.vrmYield) c.push({ icon:'chart', title:'Producerat idag', value:nf(E_.yieldKwh, 1) + ' kWh' });
    if (ui.vrmGrid) c.push({ icon:'bolt', title:'Från nätet', value:nf(E_.gridW) + ' W' });
    if (c.length) out.push({ key:'victron', head:'Solceller · Victron', cards:c });
  }
  if (ui.tibberOn && ui.feedTibberGroup) {
    const c = [];
    if (ui.tibberAnalysis) c.push({ analysis:tibberAnalysisData() });
    if (ui.tibberPrice) c.push({ icon:'bolt', title:'Elpris nu', value:E_.priceOre + ' öre/kWh', subtitle:ui.tibberQuarter ? 'kvartspris' : 'timpris' });
    if (ui.tibberCheap) c.push({ icon:'clock', title:'Billigast idag', value:E_.cheap, subtitle:E_.cheapOre + ' öre/kWh' });
    if (ui.tibberUsage) c.push({ icon:'home', title:'Förbrukat idag', value:nf(E_.usedKwh, 1) + ' kWh', subtitle:nf(E_.krToday, 2) + ' kr' });
    if (ui.tibberMonth) c.push({ icon:'calendar', title:'Denna månad', value:E_.monthKwh + ' kWh', subtitle:E_.monthKr + ' kr' });
    if (c.length) out.push({ key:'tibber', head:'El hemma · Tibber', cards:c });
  }
  return out;
}
window.pvFeedCollapsed = (k, on) => { const set = new Set(String(PV.m.ui.feedCollapsed || '').split(',').map(x => x.trim()).filter(Boolean)); if (on) set.add(k); else set.delete(k); pvTry('feedCollapsed', ['smhi','widgets','victron','tibber','admin'].filter(x => set.has(x)).join(',')); };
window.pvSmhi = lv => {
  const D = { gul:['Gul varning', 'Kraftig vind', 'Sydvästliga vindbyar 23–27 m/s längs kusten.'], orange:['Orange varning', 'Mycket kraftig vind', 'Vindbyar upp till 32 m/s, risk för träd över vägar och elavbrott.'], rod:['Röd varning', 'Extremt kraftig vind', 'Vindbyar över 35 m/s. Undvik att vistas utomhus.'], meddelande:['Meddelande', 'Risk för halka', 'Snöblandat regn som fryser på vägarna under kvällen.'] }[lv];
  PV.smhiDemo = D ? { level:lv, label:D[0], title:D[1], text:D[2], when:'i dag 18:00 – i morgon 06:00' } : null;
  const list = document.querySelector('#pvFeed .pv-feed-list'); if (list) fillFeed(list); renderPanel(); if (D && !(PV.feed > 0)) openFeed(true);
};
window.pvEnergyDemo = on => { PV.energyDemo = on; PV.sig = ''; window.pvRefresh(true); if (on) setTimeout(() => goPage(PV.m.pages - 1), 50); };

function feedCards(){
  const D = typeof DATA !== 'undefined' ? DATA : null, S = typeof SHARED !== 'undefined' ? SHARED : null;
  const f = (D && (D.feed || (D.config && D.config.feed))) || (S && S.feed) || [];
  return Array.isArray(f) ? f : [];
}
// App 0.9.62: grupper (Besparing, Victron, Tibber, admin) med hopfällbara rubriker, 1–3 kolumner, textstorlek,
// tunna linjeikoner, kort som öppnas med detaljrader och staplar.
const FEED_LINE = {
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  battery:'<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 11v2M6 10v4M9 10v4"/>',
  home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  bulb:'<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' };
const FEED_EMOJI = { sun:'☀️', battery:'🔋', home:'🏠', chart:'📊', bolt:'⚡', bulb:'💡', clock:'🕒', calendar:'📅' };
function feedIcon(key, size){
  const st = PV.m.ui.feedIconStyle; if (st === 'av' || !key) return '';
  if (st === 'emoji' || !FEED_LINE[key]) return `<div class="ic" style="font-size:${size}px;width:${size * 1.4}px">${esc(FEED_EMOJI[key] || key)}</div>`;
  return `<div class="ic" style="width:${size * 1.4}px"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${FEED_LINE[key]}</svg></div>`;
}
function feedGroups(){
  const ui = PV.m.ui, E_ = ENERGY, groups = [], energy = energySections(), cards = feedCards();
  // App 0.9.64: besparingskortet är borttaget.
  const adm = cards.length ? { key:'admin', head:'Från admin-sidan', cards } : null;
  // App 0.9.66: SMHI-varning överst (bara när en aktiv varning täcker väderorten; previewn visar ett exempel på knapp).
  if (ui.smhiOn && PV.smhiDemo) groups.push({ key:'smhi', head:'Vädervarning', cards:[{ smhi:PV.smhiDemo }] });
  // Widgetar i flödet: vilka som ligger där sparas bara på telefonen, previewn visar ett exempel.
  const wg = ui.feedWidgetsOn ? { key:'widgets', head:'Widgetar', cards:[!ui.feedVrmGroup && { widget:'vrmanalysis' }, !ui.feedTibberGroup && { widget:'tibberanalysis' }].filter(Boolean).concat(ui.feedVrmGroup && ui.feedTibberGroup ? [{ widget:'tibber' }] : []), edit:true } : null;
  if (wg && ui.feedWidgetsFirst) groups.push(wg);
  if (!ui.vrmFirst && adm) groups.push(adm);
  energy.forEach(g => groups.push(g));
  if (ui.vrmFirst && adm) groups.push(adm);
  if (wg && !ui.feedWidgetsFirst) groups.push(wg);
  return groups;
}
function renderFeed(){
  const ui = PV.m.ui;
  // App 0.9.58: gradient svart(feedDim) → svart(feedDimRight) över feedGradientWidth % av bredden, sedan högervärdet.
  const a = x => `rgba(0,0,0,${(x / 100).toFixed(2)})`;
  const bgc = ui.feedGradient ? `linear-gradient(90deg, ${a(ui.feedDim)} 0%, ${a(ui.feedDimRight)} ${ui.feedGradientWidth}%, ${a(ui.feedDimRight)} 100%)` : a(ui.feedDim);
  const el = E('div', 'pv-feed', `background:${bgc}`); el.id = 'pvFeed';
  el.innerHTML = `<div class="pv-feed-h" style="font-size:${30*T.ts}px">${esc(String(ui.feedTitle).slice(0, 40))}</div><div class="pv-feed-list pv-scroll"></div>`;
  fillFeed(el.querySelector('.pv-feed-list'));
  requestAnimationFrame(() => setFeed(PV.feed || 0));
  return el;
}
// Tryck i flödet (anropas från gesternas tap): rubrik fäller ihop gruppen, Victron/Tibber-kort öppnas.
// Widgetar i flödet (exempel: vilka som ligger där sparas bara på telefonen, prefs feed_widgets med höjd och half).
function feedWidgetItems(){
  const ui = PV.m.ui, sig = [ui.feedVrmGroup, ui.feedTibberGroup].join();
  if (!PV.feedW || PV.feedWSig !== sig) {
    PV.feedWSig = sig;
    PV.feedW = [!ui.feedVrmGroup && { kind:'vrmanalysis', h:250, half:false }, !ui.feedTibberGroup && { kind:'tibberanalysis', h:250, half:false },
      { kind:'eltext', h:90, half:false }, { kind:'eltips', h:180, half:false }, { kind:'tibber', h:150, half:false }, { kind:'solar', h:140, half:true }, { kind:'clock', h:140, half:true }].filter(Boolean);
  }
  return PV.feedW;
}
function feedWidgetHtml(it, w){
  const h = it.h;
  if (/analysis$/.test(it.kind)) return analysisWidgetHtml(it.kind, h);
  if (it.kind === 'tibber') return tibberHtml(w, h);
  if (it.kind === 'eltips') return eltipsHtml(w, h);
  if (it.kind === 'eltext') return eltextHtml();
  if (it.kind === 'solar') return solarHtml(w, h);
  return `<div class="pv-clock" style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:${css(T.text)}"><div style="font-size:${Math.min(h * 0.4, w * 0.3)}px;font-weight:300">${new Date().toTimeString().slice(0, 5)}</div></div>`;
}
function feedWidgetsHtml(k){
  const ui = PV.m.ui, items = feedWidgetItems(), ed = PV.fwEdit, W2 = W - 28;
  const btn = (a, i, l) => `<span class="pv-fwb" data-fwa="${a}" data-i="${i}" style="border:1px solid ${css(T.cardBorder)}">${l}</span>`;
  return `<div class="pv-fw-grid">${items.map((it, i) => it.kind === 'eltext' && !eltextTip1() ? '' : `<div class="pv-fw-cell" style="grid-column:span ${it.half ? 1 : 2}">
      <div class="pv-feed-card pv-feed-widget" data-fwi="${i}" style="padding:0;display:block;position:relative;${it.kind === 'eltext' && !ed ? `min-height:${it.h}px` : `height:${it.h}px`};background:${it.kind === 'eltext' ? 'none' : css(T.card)};border:1px solid ${it.kind === 'eltext' && !ed ? 'transparent' : css(ed ? T.accent : T.cardBorder)};border-radius:${T.cardRadius}px;overflow:hidden">${feedWidgetHtml(it, it.half ? W2 / 2 : W2)}
      ${ed && ui.feedWidgetHandle ? `<div class="pv-fw-handle" data-i="${i}"><i style="background:${css(T.accent)}"></i><span class="pv-fw-lbl">${it.h} dp</span></div>` : ''}</div>
      ${ed ? `<div class="pv-fw-btns" style="font-size:${11*k}px">${btn('minus', i, '−')}${btn('plus', i, '+')}${btn('half', i, it.half ? 'Hel bredd' : 'Halv bredd')}${btn('up', i, '↑')}${btn('down', i, '↓')}${btn('del', i, 'Ta bort')}</div>` : ''}</div>`).join('')}</div>
    <div class="pv-feed-wedit" style="font-size:${12*k}px"><span data-fwedit style="color:${css(T.accent)};cursor:pointer">${ed ? 'Klar' : 'Redigera'}</span><span class="pv-feed-add" data-fwadd style="border:1px dashed ${css(T.cardBorder)};border-radius:${T.cardRadius}px">+ Lägg till widget</span></div>`;
}
// Handtaget i nederkanten: dra upp/ner, fäster i feedWidgetStep, 80–700 dp, etikett "NNN dp" medan man drar.
function feedHandleDrag(e, hd, list){
  e.stopPropagation(); e.preventDefault();
  const i = +hd.dataset.i, it = PV.feedW[i], card = hd.parentElement, lbl = hd.querySelector('.pv-fw-lbl');
  const k = scr.getBoundingClientRect().width / W, y0 = e.clientY, h0 = it.h, st = PV.m.ui.feedWidgetStep || 20;
  hd.classList.add('drag');
  const mv = ev => { const nh = Math.max(80, Math.min(700, Math.round((h0 + (ev.clientY - y0) / k) / st) * st)); card.style.height = nh + 'px'; lbl.textContent = nh + ' dp'; it.h = nh; };
  const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); fillFeed(list); };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
}
function feedTap(t){
  const list = document.querySelector('#pvFeed .pv-feed-list'); if (!list) return false;
  // App 0.9.70: widgetar i flödet, Redigera-läge med knappar (höjd, bredd, ordning, ta bort).
  if (t.closest('[data-fwedit]')) { PV.fwEdit = !PV.fwEdit; fillFeed(list); return true; }
  if (t.closest('[data-fwadd]')) { PV.feedW.push({ kind:'solar', h:150, half:false }); fillFeed(list); return true; }
  const fa = t.closest('[data-fwa]');
  if (fa) {
    const i = +fa.dataset.i, W_ = PV.feedW, it = W_[i], st = PV.m.ui.feedWidgetStep || 20;
    switch (fa.dataset.fwa) {
      case 'minus': it.h = Math.max(80, it.h - st); break;
      case 'plus': it.h = Math.min(700, it.h + st); break;
      case 'half': it.half = !it.half; break;
      case 'up': if (i > 0) [W_[i - 1], W_[i]] = [W_[i], W_[i - 1]]; break;
      case 'down': if (i < W_.length - 1) [W_[i + 1], W_[i]] = [W_[i], W_[i + 1]]; break;
      case 'del': W_.splice(i, 1); break;
    }
    fillFeed(list); return true;
  }
  const h = t.closest('[data-fgroup]');
  if (h && PV.m.ui.feedCollapsible) { const k = h.dataset.fgroup; if (PV.feedCollapsed.has(k)) PV.feedCollapsed.delete(k); else PV.feedCollapsed.add(k); fillFeed(list); return true; }
  // App 0.9.64: öppnat kort ligger över flödet (temats surface, mörk dimning, flödet bakom suddas).
  const ov = t.closest('.pv-feed-ov');
  if (ov) {
    const inner = PV.anOpenK && t.closest('[data-fcard]');
    if (inner) { const k = inner.dataset.fcard; PV.feedOpen = PV.feedOpen === k ? null : k; }
    else { PV.anOpenK = null; PV.feedOpen = null; }
    fillFeed(list); return true;
  }
  const c = t.closest('[data-fcard]');
  if (c && PV.m.ui.feedExpand) { PV.anOpenK = null; PV.feedOpen = c.dataset.fcard; fillFeed(list); return true; }
  const an = t.closest('[data-fan]');
  if (an && PV.m.ui.feedExpand) { PV.anOpenK = an.dataset.fan; PV.feedOpen = null; fillFeed(list); return true; }
  return false;
}
function fillFeed(list){
  const ui = PV.m.ui, k = (ui.feedTextSize || 85) / 100 * T.ts, cols = Math.max(1, Math.min(3, ui.feedColumns || 2)), groups = feedGroups();
  if (PV.feedCollapsedSrc !== ui.feedCollapsed) { PV.feedCollapsedSrc = ui.feedCollapsed; PV.feedCollapsed = new Set(String(ui.feedCollapsed || '').split(',').map(x => x.trim()).filter(Boolean)); }
  const iconSize = 22 * k * (cols > 1 ? 0.9 : 1);
  const card = (c, gk, i, ovl) => {
    if (c.smhi) {
      const S = c.smhi, col = { gul:'#FFD43B', orange:'#FF9A3C', rod:'#FF4D4D', meddelande:'#6CB8FF' }[S.level] || '#FFD43B';
      return `<div class="pv-feed-card full pv-smhi" style="background:linear-gradient(135deg, ${col}55, ${css(T.card)} 75%);border:1px solid ${col};border-radius:${T.cardRadius}px;padding:${12*k}px ${14*k}px">
        <div class="ic" style="font-size:${24*k}px;width:${30*k}px;color:${col}">⚠</div><div style="flex:1;min-width:0"><div style="color:${col};font-size:${11*k}px;font-weight:700;letter-spacing:.04em">${esc(S.label)}</div>
        <div style="font-size:${16*k}px;font-weight:700;margin:2px 0">${esc(S.title)}</div><div style="color:#DADADF;font-size:${12*k}px">${esc(S.text)}</div>
        <div style="color:#8A8A90;font-size:${10*k}px;margin-top:4px">SMHI · ${esc(S.when)}</div></div></div>`;
    }
    if (c.widget) {
      const ww = 300, an = /analysis$/.test(c.widget), hh = an ? 250 : 150;
      return `<div class="pv-feed-card full pv-feed-widget" style="padding:0;background:${css(T.card)};border:1px solid ${css(T.cardBorder)};border-radius:${T.cardRadius}px;height:${an ? 'auto' : hh + 'px'};min-height:${an ? hh * 0.75 : 0}px;display:block">${an ? analysisWidgetHtml(c.widget, 250) : c.widget === 'tibber' ? tibberHtml(ww, hh) : solarHtml(ww, hh)}</div>`;
    }
    if (c.analysis) {
      // App 0.9.63: analyskort överst i Victron/Tibber, accenttonad gradient, staplad fördelning och punkter.
      // App 0.9.64: med "Bara analyskorten" visas bara det; tryck öppnar detaljrader och "MER DATA" med gruppens övriga kort.
      const A = c.analysis, tot = A.parts.reduce((x, p) => x + p[1], 0) || 1, only = c.rest, aopen = ovl && only && PV.anOpenK === gk;
      const more = aopen ? `<div class="pv-feed-detail" style="font-size:${11*k}px">${(A.rows || []).map(([a, b]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div>
        <div class="pv-an-more" style="font-size:${10*k}px">MER DATA</div><div class="pv-feed-grid" style="grid-template-columns:repeat(2, minmax(0, 1fr))">${c.rest.map((x, j) => card(x, gk, j + 1, true)).join('')}</div>` : '';
      return `<div class="pv-feed-card full pv-analysis" ${only ? `data-fan="${gk}"` : ''} style="background:linear-gradient(135deg, ${css(T.accent, 0.28)}, ${aopen ? css(T.surface, ui.feedDetailOpacity / 100) : css(T.card)} 70%);border:1px solid ${css(T.accent, 0.5)};border-radius:${T.cardRadius}px;padding:${12*k}px ${14*k}px">
        <div style="flex:1;min-width:0"><div style="color:${css(T.accent)};font-size:${11*k}px;font-weight:600;letter-spacing:.04em">Analys</div>
        <div style="font-size:${16*k}px;font-weight:700;margin:2px 0 8px">${esc(A.summary)}</div>
        <div class="pv-an-bar">${A.parts.map(p => `<i style="flex:${p[1]};background:${p[2]}"></i>`).join('')}</div>
        <div class="pv-an-leg" style="font-size:${10*k}px">${A.parts.map(p => `<span><b style="background:${p[2]}"></b>${esc(p[0])} ${esc(p[3] || Math.round(p[1] / tot * 100) + ' %')}</span>`).join('')}</div>
        <ul class="pv-an-pts" style="font-size:${11.5*k}px">${A.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${only && !aopen ? `<div class="pv-an-hint" style="font-size:${10*k}px">Tryck för mer · ${c.rest.length} kort</div>` : ''}${more}</div></div>`;
    }
    const id = gk + ':' + i, open = ovl && ui.feedExpand && PV.feedOpen === id && (gk === 'victron' || gk === 'tibber'), solo = open && !PV.anOpenK;
    const detail = open ? `<div class="pv-feed-detail" style="font-size:${11*k}px">${(c.rows || [['Senast', 'för 2 min sedan'], ['Källa', gk === 'victron' ? 'Victron VRM' : 'Tibber']]).map(([a, b]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}<div class="pv-mini-bars">${Array.from({ length:24 }, (_, h) => `<i style="height:${(15 + 85 * Math.abs(Math.sin((h + i * 3) / 4))).toFixed(0)}%;background:${css(T.accent)}"></i>`).join('')}</div></div>` : '';
    return `<div class="pv-feed-card${c.full || open ? ' full' : ''}" ${(gk === 'victron' || gk === 'tibber') ? `data-fcard="${id}"` : ''} style="background:${solo ? css(T.surface, ui.feedDetailOpacity / 100) : css(T.card)};border:1px solid ${css(open ? T.accent : T.cardBorder)};border-radius:${T.cardRadius}px;padding:${12*k}px ${14*k}px;flex-wrap:wrap">
      ${feedIcon(c.icon, iconSize)}<div style="flex:1;min-width:0"><div style="color:#C8C8CC;font-size:${11*k}px">${esc(c.title || '')}</div>${c.value != null ? `<div style="font-size:${22*k}px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(String(c.value))}</div>` : ''}${c.subtitle ? `<div style="color:#C8C8CC;font-size:${12*k}px">${esc(c.subtitle)}</div>` : ''}${c.source || c.updated ? `<div style="color:#8A8A90;font-size:${10*k}px;margin-top:4px">${esc([c.source, c.updated ? when(c.updated) : ''].filter(Boolean).join(' · '))}</div>` : ''}</div>${detail}</div>`;
  };
  let html = '';
  if (!groups.length) html += `<div class="pv-feed-card" style="background:${css(T.card)};border:1px solid ${css(T.cardBorder)};border-radius:${T.cardRadius}px">${feedIcon('bulb', iconSize)}<div><div style="font-size:${16*k}px;font-weight:600">Här kommer ditt flöde</div><div style="color:#C8C8CC;font-size:${12*k}px;margin-top:2px">Data från dina andra projekt och API:er landar här.</div></div></div>`;
  groups.forEach(g => {
    const shut = ui.feedCollapsible && PV.feedCollapsed.has(g.key);
    html += `<div class="pv-feed-sec" data-fgroup="${g.key}" style="font-size:${13*k}px;border-bottom:1px solid ${css(T.cardBorder)};cursor:${ui.feedCollapsible ? 'pointer' : 'default'}"><span>${esc(g.head)}</span>${ui.feedCollapsible ? `<span class="pv-feed-arrow">${shut ? `<small>${g.cards.length} kort</small> ▸` : '▾'}</span>` : ''}</div>`;
    let gc = g.cards;
    if (ui.feedAnalysisOnly && gc[0] && gc[0].analysis) gc = [Object.assign({}, gc[0], { rest: gc.slice(1) })];
    if (!shut && g.key === 'widgets') { html += feedWidgetsHtml(k); return; }
    if (!shut) html += `<div class="pv-feed-grid" style="grid-template-columns:repeat(${cols}, minmax(0, 1fr))">${gc.map((c, i) => card(c, g.key, i)).join('')}</div>`;
    if (!shut && g.edit) html += `<div class="pv-feed-wedit" style="font-size:${12*k}px"><span style="color:${css(T.accent)}">Redigera</span><span class="pv-feed-add" style="border:1px dashed ${css(T.cardBorder)};border-radius:${T.cardRadius}px">+ Lägg till widget</span></div>`;
  });
  list.innerHTML = html;
  list.querySelectorAll('.pv-fw-handle').forEach(hd => hd.addEventListener('pointerdown', e => feedHandleDrag(e, hd, list)));
  // Öppnat kort eller öppnad analys: lager över flödet.
  const feed = list.parentElement, old = feed && feed.querySelector('.pv-feed-ov'); if (old) old.remove();
  let ovCard = '';
  if (ui.feedExpand && PV.anOpenK) { const g = groups.find(x => x.key === PV.anOpenK); if (g && g.cards[0] && g.cards[0].analysis) ovCard = card(Object.assign({}, g.cards[0], { rest: g.cards.slice(1) }), g.key, 0, true); else PV.anOpenK = null; }
  else if (ui.feedExpand && PV.feedOpen) { const [gk, ix] = PV.feedOpen.split(':'), g = groups.find(x => x.key === gk); if (g && g.cards[+ix]) ovCard = card(g.cards[+ix], gk, +ix, true); else PV.feedOpen = null; }
  if (ovCard && feed) {
    const ov = E('div', 'pv-feed-ov', `background:rgba(0,0,0,${0.45 + 0.25 * ui.feedDetailOpacity / 100});backdrop-filter:blur(${ui.feedDetailBlur}px);-webkit-backdrop-filter:blur(${ui.feedDetailBlur}px)`);
    ov.innerHTML = `<div class="pv-feed-ov-in pv-scroll">${ovCard}</div>`; feed.appendChild(ov);
    ov.firstChild.animate([{ opacity:0, transform:'scale(.94)' }, { opacity:1, transform:'scale(1)' }], { duration: transMs(220) / T.speed, easing:'cubic-bezier(.2,0,0,1)' });
  }
}
function setFeed(f){
  PV.feed = f < 0.002 ? 0 : f > 0.998 ? 1 : f;
  const el = document.getElementById('pvFeed'), home = document.getElementById('pvHome'); if (!el) return;
  el.style.display = PV.feed > 0 ? 'flex' : 'none';
  el.style.transform = `translateX(${(PV.feed - 1) * 100}%)`;
  if (home) home.style.opacity = PV.feed > 0 ? 1 - PV.feed : '';
}
function openFeed(open){
  if (!PV.m.ui.feedOn) return;
  if (open && !(PV.feed > 0)) setTimeout(() => cascade(document.getElementById('pvFeed')), 40);
  animate('feed', PV.feed || 0, open ? 1 : 0, 300 / T.speed, setFeed);
}

function goBack(){
  if (PV.launchEl) return goHome();
  if (PV.feed > 0 && !PV.overlay) return openFeed(false);
  if (PV.overlay) return closeOverlay();
  if (PV.sheetY < H) return openSheet(false);
}
function shade(){
  const s = E('div', 'pv-shade', '', `<div style="font-size:13px;opacity:.7;margin-bottom:10px">${new Date().toLocaleDateString('sv-SE', { weekday:'long', day:'numeric', month:'long' })}</div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px">${['Wi‑Fi','Bluetooth','Ljud','Ficklampa'].map(x => `<div style="height:56px;border-radius:16px;background:rgba(255,255,255,.1);display:grid;place-items:center;font-size:11px">${x}</div>`).join('')}</div>
    <div style="font-size:13px;opacity:.7">Telefonens notisfält (efterliknat). Tryck för att stänga.</div>`);
  openOverlay('shade', s);
  s.animate([{ transform:'translateY(-100%)' }, { transform:'none' }], { duration:260, easing:'cubic-bezier(.4,0,.2,1)' });
}

// ---------- Gester ----------
function attachGestures(){
  const pts = new Map();
  let g = null, pinch0 = 0;
  const toDp = e => { const r = scr.getBoundingClientRect(), k = r.width / W; return { x:(e.clientX - r.left) / k, y:(e.clientY - r.top) / k }; };

  scr.addEventListener('pointerdown', e => {
    if (PV.overlay || e.button > 0) return;
    if (e.target.closest('input')) return;
    scr.setPointerCapture(e.pointerId);
    const p = toDp(e); pts.set(e.pointerId, p);
    if (pts.size === 2) { const [a, b] = Array.from(pts.values()); pinch0 = Math.hypot(a.x - b.x, a.y - b.y); if (g) clearTimeout(g.lp); g = null; return; }
    // Redigera widgetar från webben: dra = flytta, handtaget nere till höger = ändra storlek.
    const wel = PV.wedit && PV.sheetY >= H && e.target.closest('#pvPager [data-wid]');
    if (wel) { g = weditStart(wel, p, !!e.target.closest('.pv-wh')); return; }
    const inSheet = PV.sheetY < H && p.y >= PV.sheetY;
    const app = e.target.closest('[data-app]'), folder = e.target.closest('[data-folder]');
    g = { x0:p.x, y0:p.y, x:p.x, y:p.y, t0:performance.now(), samples:[{ t:performance.now(), x:p.x, y:p.y }], axis:null, target:e.target, app, folder, inSheet,
      stack: e.target.closest('.pv-stack'), head: !!e.target.closest('#pvSheetHead'), scroller: e.target.closest('.pv-scroll'), pos0:PV.pos, sheet0:PV.sheetY, tab0:PV.tabPos, long:false };
    if (app) pressIcon(app, true);
    fingerLight(p);
    g.lp = setTimeout(() => {
      if (!g || g.axis) return; g.long = true; if (g.app) pressIcon(g.app, false);
      if (g.app) { const a = findItem(g.app.dataset.app); if (a) { if (navigator.vibrate) navigator.vibrate(20); appMenu(a, g.app, g.app.dataset.where); } }
      else if (g.folder) folderMenu(g.folder.dataset.folder, g.folder);
      else if (!g.inSheet) homeMenu(g.x, g.y);
    }, 450);
    ['page','sheet','tab'].forEach(stopAnim);
  });

  scr.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p = toDp(e); pts.set(e.pointerId, p);
    if (pts.size >= 2 && pinch0) {
      const [a, b] = Array.from(pts.values());
      if (Math.hypot(a.x - b.x, a.y - b.y) < pinch0 * 0.7 && PV.sheetY >= H) { pinch0 = 0; openOverview(); }
      return;
    }
    if (!g) return;
    if (g.mode === 'wedit') { weditMove(g, p); return; }
    fingerLight(p);
    const dx = p.x - g.x, dy = p.y - g.y; g.x = p.x; g.y = p.y;
    g.samples.push({ t:performance.now(), x:p.x, y:p.y }); if (g.samples.length > 6) g.samples.shift();
    if (!g.axis) {
      const tx = p.x - g.x0, ty = p.y - g.y0;
      if (Math.hypot(tx, ty) < 8) return;
      clearTimeout(g.lp); if (g.app) pressIcon(g.app, false);
      if (g.long) {
        // App 0.9.24: håll inne på en dockikon och dra vidare > 12dp = flytta den (byter plats med målplatsen).
        if (g.app && g.app.dataset.where === 'dock') { if (Math.hypot(tx, ty) > 12) { closeOverlay(); startDockDrag(g); } return; }
        g = null; return;
      }
      g.axis = Math.abs(tx) > Math.abs(ty) ? 'x' : 'y';
      if (PV.feed > 0 && !g.inSheet) { g.mode = g.axis === 'x' ? 'feed' : (g.scroller ? 'scroll' : 'none'); g.homeDrag = 0; }
      else if (g.inSheet) {
        if (g.axis === 'x') g.mode = PV.query ? 'none' : 'tab';
        else g.mode = g.head || (ty > 0 && (!g.scroller || g.scroller.scrollTop <= 0)) ? 'sheet' : 'scroll';
      } else if (g.axis === 'x' && g.stack && (tx < 0 ? (PV.stackIdx[g.stack.dataset.stack] || 0) < +g.stack.dataset.n - 1 : (PV.stackIdx[g.stack.dataset.stack] || 0) > 0)) {
        g.mode = 'stack'; g.sOff = tx;   // vid första/sista widgeten går svepet vidare till sidorna
      } else if (g.axis === 'y' && ty < 0 && g.app && g.app.dataset.where === 'dock' && (findItem(g.app.dataset.app) || {}).swipe) {
        g.mode = 'dockswipe'; g.dockApp = findItem(g.app.dataset.app);
      } else if (g.axis === 'y' && ty < 0 && g.app && (g.app.dataset.where === 'home' || g.app.dataset.where === 'dock') && PV.m.ui.popupOn && PV.m.ui.popupGesture !== 'dubbel') {
        g.mode = 'popswipe';   // App 0.9.52: svep upp på ikonen öppnar popup-widgeten
      } else g.mode = g.axis === 'x' ? (g.stack && performance.now() < (PV.stackGuard || 0) ? 'none' : 'page') : 'sheet';   // widgetSwipeGuardMs
      g.homeDrag = 0;
    }
    if (g.mode === 'feed') { stopAnim('feed'); setFeed(PV.feed + dx / W); }
    else if (g.mode === 'page') {
      const raw = (g.raw == null ? PV.pos : g.raw) - dx / W; g.raw = raw;
      if (raw < 0 && PV.m.ui.feedOn) { setPos(0); edgeGlow(0); setFeed(-raw); return; }   // Mitt Flöde glider ut från vänster
      if (PV.feed > 0) setFeed(0);
      setPos(Math.max(0, Math.min(PV.m.pages - 1, raw)));
      const over = raw < 0 ? -raw : raw > PV.m.pages - 1 ? raw - (PV.m.pages - 1) : 0;
      edgeGlow(over, raw < 0 ? 'l' : 'r');
      elastic(raw < 0 ? over : -over);
    }
    else if (g.mode === 'stack') { g.sOff += dx; layoutStack(g.stack, g.sOff); }
    else if (g.mode === 'dockdrag') moveDockDrag(g, p);
    else if (g.mode === 'dockswipe' || g.mode === 'popswipe') {
      g.lift = Math.max(0, g.y0 - p.y);
      g.app.style.transition = 'none'; g.app.style.transform = `translateY(${-Math.min(36, g.lift * 0.5)}px)`;
    }
    else if (g.mode === 'sheet') {
      g.homeDrag += dy;
      if (!g.inSheet && PV.sheetY >= H && dy > 0) return;
      setSheet(PV.sheetY + dy);
    } else if (g.mode === 'tab') setTab(Math.max(-0.2, Math.min(CATS.length - 0.8, PV.tabPos - dx / (W - 2))));
    else if (g.mode === 'scroll' && g.scroller) {
      if (g.scroller.scrollTop <= 0 && dy > 0) { g.mode = 'sheet'; setSheet(PV.sheetY + dy); }
      else g.scroller.scrollTop -= dy;
    }
  });

  const end = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size) return;
    pinch0 = 0;
    fingerLight(null);
    if (g && g.mode === 'wedit') { weditEnd(g); g = null; return; }
    if (!g) return;
    clearTimeout(g.lp); if (g.app) pressIcon(g.app, false);
    const s = g.samples, a = s[0], b = s[s.length - 1], dt = Math.max(1, b.t - a.t);
    const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt; // dp per ms
    if (!g.axis && !g.long) tap(g);
    else if (g.mode === 'dockdrag') endDockDrag(g);
    else if (g.mode === 'stack') {
      const id = g.stack.dataset.stack, n = +g.stack.dataset.n, i = PV.stackIdx[id] || 0;
      PV.stackIdx[id] = Math.max(0, Math.min(n - 1, i + (g.sOff < -40 || vx < -0.35 ? 1 : g.sOff > 40 || vx > 0.35 ? -1 : 0)));
      layoutStack(g.stack, 0, true); PV.stackGuard = performance.now() + (PV.m.ui.widgetSwipeGuardMs || 0);
    }
    else if (g.mode === 'dockswipe') {
      const el = g.app; el.style.transition = 'transform .25s cubic-bezier(.3,1.6,.5,1)'; el.style.transform = '';
      if (g.lift > 36) launch(g.dockApp.swipe, el);
    }
    else if (g.mode === 'popswipe') {
      const el = g.app; el.style.transition = 'transform .25s cubic-bezier(.3,1.6,.5,1)'; el.style.transform = '';
      if (g.lift > 30) { const a = findItem(el.dataset.app); if (a && !a.dfolder) popupWidget(a, el); }
    }
    else if (g.mode === 'feed') openFeed(PV.feed > 0.65 && vx > -0.35 || vx > 0.35);
    else if (g.mode === 'page' && PV.feed > 0) openFeed(PV.feed > 0.35 || vx > 0.35);
    else if (g.mode === 'page') {
      edgeGlow(0); elastic(0, true);
      let t = Math.round(PV.pos); if (vx < -0.35) t = Math.ceil(PV.pos); if (vx > 0.35) t = Math.floor(PV.pos);
      goPage(t);
    } else if (g.mode === 'sheet') {
      // App 0.9.59: svep nedåt som börjar inom recentZoneDp ovanför dockan öppnar raden med mest använda appar.
      if (!g.inSheet && g.homeDrag > 30 && PV.sheetY >= H && PV.m.ui.recentOn && PV.m.dock.length) {
        const L = homeLayout(), dockTop = H - L.bottom;
        if (g.y0 >= dockTop - PV.m.ui.recentZoneDp && g.y0 <= dockTop + 8) { g = null; setSheet(H); recentRow(); return; }
      }
      if (!g.inSheet && g.homeDrag > 120 && PV.sheetY >= H && PV.m.ui.swipeDown === 'NOTISER') { g = null; shade(); return; }
      if (!g.inSheet && g.homeDrag > 120 && PV.sheetY >= H && PV.m.ui.swipeDown === 'SOK') { g = null; quickSearch(); return; }
      settleSheet(vy);
    } else if (g.mode === 'tab') {
      let t = Math.round(PV.tabPos); if (vx < -0.35) t = Math.ceil(PV.tabPos); if (vx > 0.35) t = Math.floor(PV.tabPos);
      goTab(t);
    } else if (g.mode === 'scroll' && g.scroller) {
      let v = -vy * 16; const sc = g.scroller;
      const fl = () => { if (Math.abs(v) < 0.5) return; sc.scrollTop += v; v *= 0.94; PV.anims.fling = requestAnimationFrame(fl); };
      fl();
    }
    g = null;
  };
  scr.addEventListener('pointerup', end);
  scr.addEventListener('pointercancel', end);

  function tap(g){
    const t = g.target;
    if (t.closest('[data-action="settings"]')) return settingsInfo();
    const tab = t.closest('[data-tab]'); if (tab) return goTab(+tab.dataset.tab);
    if (t.closest('#pvFeed') && feedTap(t)) return;
    const gh = t.closest('[data-group]'); if (gh) { const id = gh.dataset.group; if (PV.collapsed.has(id)) PV.collapsed.delete(id); else PV.collapsed.add(id); const st = g.scroller && g.scroller.scrollTop; renderDrawerBody(); return; }
    if (g.folder) return openFolder(g.folder.dataset.folder);
    if (g.app) {
      const a = findItem(g.app.dataset.app); if (a && a.dfolder) return openDockFolder(a, g.app);
      const ui = PV.m.ui, dbl = ui.popupOn && (ui.popupGesture === 'dubbel' || ui.popupGesture === 'bada') && g.app.dataset.where !== 'drawer';
      if (a && dbl) {   // App 0.9.52: dubbeltryck öppnar popup-widgeten, ett tryck öppnar appen efter en kort väntan
        const now = performance.now(), el = g.app;
        if (PV.lastTap && PV.lastTap.key === a.key && now - PV.lastTap.t < 300) { clearTimeout(PV.lastTap.timer); PV.lastTap = null; return popupWidget(a, el); }
        PV.lastTap = { key:a.key, t:now, timer: setTimeout(() => { PV.lastTap = null; launch(a, el); }, 300) };
        return;
      }
      if (a) launch(a, g.app); return;
    }
    if (t.closest('#pvSearch')) return;
    if (t.closest('[data-kind="clock"]')) return toast('Alarmet öppnas på telefonen');
  }

  // Klick inne i lager (menyer, mappar) går via vanliga click-händelser.
  scr.addEventListener('click', e => {
    if (!PV.overlay) return;
    const app = e.target.closest('#pvLayer [data-app]');
    if (app && PV.overlay === 'folder') { const a = PV.m.apps.find(x => x.key === app.dataset.app); closeOverlay(); if (a) setTimeout(() => launch(a, null), 60); }
  });
  scr.addEventListener('contextmenu', e => e.preventDefault());
  // Glasglansen följer musen (på telefonen lutningen), eller står still.
  scr.addEventListener('pointermove', e => {
    if (PV.sheenStill) return;
    const r = scr.getBoundingClientRect();
    scr.style.setProperty('--sx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
    scr.style.setProperty('--sy', ((e.clientY - r.top) / r.height * 100 - 20).toFixed(1) + '%');
  });

  // Mus och tangentbord: hjul för låda och sidor, ctrl+hjul (nyp på styrplatta) för översikten.
  let wheelLock = 0;
  scr.addEventListener('wheel', e => {
    e.preventDefault();
    if (PV.overlay) return;
    if (e.ctrlKey) { if (e.deltaY > 2 && PV.sheetY >= H) openOverview(); return; }
    const now = performance.now();
    const sc = e.target.closest('.pv-scroll');
    if (PV.sheetY < H && sc && !(sc.scrollTop <= 0 && e.deltaY < 0)) { sc.scrollTop += e.deltaY; return; }
    if (now < wheelLock) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 15) {
      wheelLock = now + 350;
      if (PV.sheetY < H) goTab(Math.round(PV.tabPos) + Math.sign(e.deltaX));
      else if (PV.feed > 0) { if (e.deltaX > 0) openFeed(false); }
      else if (e.deltaX < 0 && Math.round(PV.pos) === 0 && PV.m.ui.feedOn) openFeed(true);
      else goPage(Math.round(PV.pos) + Math.sign(e.deltaX));
    } else if (Math.abs(e.deltaY) > 15) {
      wheelLock = now + 400;
      if (e.deltaY > 0 && PV.sheetY >= H) openSheet(true);
      else if (e.deltaY < 0 && PV.sheetY < H) openSheet(false);
    }
  }, { passive:false });
}

document.addEventListener('keydown', e => {
  if (typeof VIEW === 'undefined' || VIEW !== 'preview' || !scr) return;
  if (e.target.closest && e.target.closest('input, select, textarea') && e.target.id !== 'pvSearch') return;
  if (e.key === 'Escape') { goBack(); e.preventDefault(); }
  else if (e.target.id === 'pvSearch') return;
  else if (e.key === 'ArrowLeft' && PV.sheetY >= H && Math.round(PV.pos) === 0 && !PV.feed) openFeed(true);
  else if (e.key === 'ArrowRight' && PV.feed > 0) openFeed(false);
  else if (e.key === 'ArrowLeft') { PV.sheetY < H ? goTab(Math.round(PV.tabPos) - 1) : goPage(Math.round(PV.pos) - 1); }
  else if (e.key === 'ArrowRight') { PV.sheetY < H ? goTab(Math.round(PV.tabPos) + 1) : goPage(Math.round(PV.pos) + 1); }
  else if (e.key === 'ArrowUp') openSheet(true);
  else if (e.key === 'ArrowDown') openSheet(false);
});

// ---------- Panelen bredvid ----------
function rerender(){ renderAll(); }

function setTry(k, v){ if (v === undefined) delete PV.tryUi[k]; else PV.tryUi[k] = v; PV.m.ui = Object.assign({}, PV.m.baseUi, PV.tryUi); renderAll(); renderPanel(); }

function renderPanel(){
  const el = document.getElementById('pvPanel'); if (!el || !PV.m) return;
  const m = PV.m, ui = m.ui, tried = Object.keys(PV.tryUi).length;
  const sel = (k, list, v) => `<select onchange="pvTry('${k}', this.value)">${list.map(([x, l]) => `<option value="${x}" ${String(x) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const hmRng = (k, label, v, min, max) => `<label><span class="lbl">${label}</span><div class="slider"><input type="range" min="${min}" max="${max}" step="15" value="${v}" oninput="this.nextElementSibling.textContent=String(Math.floor(this.value/60)).padStart(2,'0')+':'+String(this.value%60).padStart(2,'0');pvTry('${k}', Number(this.value), true)"><output>${hm(v)}</output></div></label>`;
  // App (gk-launcher PR 159): Att göra-widgetens rubrik med ÖVERTID-chip vänster om plus, grön "IN 16:02" när man är instämplad.
  const todoMock = ui => { const inn = PV.otIn, g = '#39E58C';
    const chip = ui.overtidOn && ui.overtidWidget ? `<span onclick="pvOtToggle()" style="cursor:pointer;font-size:11px;font-weight:600;letter-spacing:.06em;padding:3px 8px;border-radius:999px;border:1px solid ${inn ? g : css(T.textSecondary)};color:${inn ? g : css(T.textSecondary)}">${inn ? 'IN ' + inn : 'ÖVERTID'}</span>` : '';
    return `<div class="full" style="background:${css(T.card)};border:1px solid ${css(T.cardBorder)};border-radius:${T.cardRadius}px;padding:12px 14px;color:${css(T.text)};max-width:360px"><div style="display:flex;align-items:center;gap:8px"><b style="flex:1;font-size:15px">Att göra</b>${chip}<span style="font-size:20px;line-height:1;color:${css(T.accent)}">+</span></div><div style="margin-top:8px;font-size:13px;opacity:.85">☐ Byta däck på Volvon<br>☐ Ringa leverantören</div></div>`; };
  const rng = (k, label, v, min, max, unit, dis) => `<label><span class="lbl">${label}</span><div class="slider"><input type="range" min="${min}" max="${max}" value="${v}" ${dis ? 'disabled' : ''} oninput="this.nextElementSibling.textContent=this.value+'${unit}';pvTry('${k}', Number(this.value), true)"><output>${v}${unit}</output></div></label>`;
  const chk = (k, label, v) => `<label class="row" style="flex-direction:row;gap:8px"><input type="checkbox" ${v ? 'checked' : ''} onchange="pvTry('${k}', this.checked)"> <span>${label}</span></label>`;
  const num = (k, v, min, max) => `<input type="number" min="${min}" max="${max}" value="${v}" style="width:64px" onchange="pvTry('${k}', Math.max(${min}, Math.min(${max}, Number(this.value) || ${v})))">`;
  const bk = m.id && PV.backups[m.id];
  const bkText = !m.id ? 'Ingen telefon kopplad än. Exempelappar visas.' : bk && bk.loading ? 'Hämtar telefonens senaste säkerhetskopia…'
    : m.hasBackup ? `Hemskärmar, docka och widgetar från kopian ${esc(when(bk.meta && bk.meta.created))}.` : 'Ingen säkerhetskopia från telefonen än, så hemskärmen visas tom. Tryck "Ta säkerhetskopia" under Enheter.';
  const b = (DATA && DATA.build) || {};
  // Niklas 2026-12-13: en stor ruta bredvid previewn med flikar i samma kategorier som appens inställningar.
  const orange = (k, label, v, follow, followText, min, max, unit) => `<label class="full"><span class="lbl"><input type="checkbox" ${v != null ? 'checked' : ''} onchange="pvTry('${k}', this.checked ? ${follow} : null)"> ${label} <span style="text-transform:none;letter-spacing:0;font-weight:400">(annars ${followText})</span></span><div class="slider"><input type="range" min="${min}" max="${max}" step="5" value="${v ?? follow}" ${v != null ? '' : 'disabled'} oninput="this.nextElementSibling.textContent=this.value+'${unit}';pvTry('${k}', Number(this.value), true)"><output>${v ?? follow}${unit}</output></div></label>`;
  const strength = (k, label, on, sk, sv) => `<label>${chk(k, label, on)}<div class="slider"><input type="range" min="0" max="100" step="5" value="${sv}" ${on ? '' : 'disabled'} oninput="this.nextElementSibling.textContent=this.value+' %';pvTry('${sk}', Number(this.value), true)"><output>${sv} %</output></div></label>`;
  const swatches = (k, list, v, any, def) => `<div class="swatches">${list.map(([c, l]) => `<button class="sw ${(v || null) === c ? 'on' : ''}" title="${l}" style="background:${c || any}" onclick="pvTry('${k}', ${c ? `'${c}'` : 'null'})"></button>`).join('')}<input type="color" value="${v || def}" style="width:34px;height:30px;padding:2px" onchange="pvTry('${k}', this.value.toUpperCase())"></div>`;
  const dockCard = ui.dockStyle !== 'ingen';
  const TABS = [
    ['tema', 'Tema', `
      <label><span class="lbl">Tema</span><div class="seg"><button class="${ui.themeId === 'glas' ? 'on' : ''}" onclick="pvTheme('glas')">Glas</button><button class="${ui.themeId === 'grafit' ? 'on' : ''}" onclick="pvTheme('grafit')">Grafit</button><button class="${ui.themeId === 'jessi' ? 'on' : ''}" onclick="pvTheme('jessi')">Jessis tema</button></div></label>
      ${rng('transparency', 'Genomskinlighet på kort', ui.transparency, 0, 100, ' %')}
      <label class="full"><span class="lbl">Accentfärg</span>${swatches('accent', PV_ACCENTS, ui.accent, 'conic-gradient(#5FD0C8,#B69CFF,#FF9E7A,#5FD0C8)', '#5FD0C8')}</label>
      <label><span class="lbl">Textstorlek</span>${sel('textScale', TEXT_SCALES, ui.textScale)}</label>
      <label><span class="lbl">Ikonstorlek</span>${sel('iconScale', ICON_SCALES, ui.iconScale)}</label>
      ${strength('sheenOn', 'Glasglans', ui.sheenOn, 'sheenStrength', ui.sheenStrength)}
      <label class="row" style="flex-direction:row;gap:8px"><input type="checkbox" ${PV.sheenStill ? '' : 'checked'} onchange="pvSheenMouse(this.checked)"> <span>Glansen följer musen</span></label>`],
    ['bakgrund', 'Bakgrund', `
      <label class="full"><span class="lbl">Bakgrund bakom hemskärmen</span>${sel('background', ENUMS.background, ui.background)}</label>
      ${ui.background === 'LEVANDE' ? `<label class="full"><span class="lbl">Levande: färg</span><div class="swatches">${LIVE_HUES.map(([h, l]) => `<button class="sw ${ui.liveBgHue === h ? 'on' : ''}" title="${l}" style="background:linear-gradient(#083042,#051C26);filter:hue-rotate(${h}deg)" onclick="pvTry('liveBgHue', ${h})"></button>`).join('')}</div></label>${rng('liveBgHue', 'Färgton', ui.liveBgHue, -180, 180, '°')}${rng('liveBgStrength', 'Färgskiftning', ui.liveBgStrength, 0, 60, '°')}${rng('liveBgSpeed', 'Hastighet', ui.liveBgSpeed, 1, 10, '')}` : ''}
      ${strength('fadeTop', 'Tona mörkt i överkant', ui.fadeTop, 'fadeTopStrength', ui.fadeTopStrength)}
      ${strength('fadeBottom', 'Tona mörkt i nederkant', ui.fadeBottom, 'fadeBottomStrength', ui.fadeBottomStrength)}`],
    ['instvy', 'Inställningsvyn', `
      ${orange('settingsTint', 'Egen toning', ui.settingsTint, ui.drawerTransparency ?? ui.transparency, 'som lådan', 0, 100, ' %')}
      ${rng('settingsIconSize', 'Ikonstorlek i menyn', ui.settingsIconSize, 16, 40, ' sp')}
      <label>${chk('settingsTextWhite', 'Vit text', ui.settingsTextWhite)}</label>
      <label><button class="pill" onclick="pvOpenSettings()">Visa inställningarna</button></label>`],
    ['hem', 'Hemskärm', `
      <label><span class="lbl">Kolumner × rader</span><div class="row">${num('homeCols', ui.homeCols, 3, 6)} × ${num('homeRows', ui.homeRows, 3, 7)}</div></label>
      <label>${chk('homeLabels', 'Visa appnamn', ui.homeLabels)}</label>
      <label><span class="lbl">Övergång mellan skärmar</span>${sel('homeTransition', ENUMS.homeTransition, ui.homeTransition)}</label>
      <label><span class="lbl">Svep nedåt</span>${sel('swipeDown', ENUMS.swipeDown, ui.swipeDown)}</label>
      ${ui.swipeDown === 'SOK' ? `<label>${chk('searchContacts', 'Snabbsök: kontakter', ui.searchContacts)}</label>${rng('searchSensitivity', 'Snabbsök: känslighet', ui.searchSensitivity, 1, 10, '')}` : ''}
      <label>${chk('notificationDots', 'Notisprickar', ui.notificationDots)}</label>
      <label><span class="lbl">Notisprickar: stil</span>${sel('dotStyle', [['antal','Antal i bricka'],['prick','Prick']], ui.dotStyle)}</label>
      ${rng('dotSize', 'Notisprickar: storlek', ui.dotSize, 50, 150, ' %')}`],
    ['docka', 'Docka', `
      <div class="full pv-sub">Mest använda appar</div>
      <label>${chk('recentOn', 'Mest använda appar', ui.recentOn)}${ui.recentOn ? `<button class="pill" style="margin-top:6px" onclick="pvRecent()">Testa</button>` : ''}</label>
      ${ui.recentOn ? `<label><span class="lbl">Antal appar</span>${sel('recentCount', [[5,'5'],[6,'6'],[7,'7']], ui.recentCount)}</label>${rng('recentZoneDp', 'Svepzon ovanför dockan', ui.recentZoneDp, 40, 160, ' dp')}${rng('recentFlash', 'Flashig öppning', ui.recentFlash, 0, 100, ' %')}` : ''}
      <p class="pv-note full">Svep nedåt strax ovanför dockan. Telefonen räknar själv vilka appar du använder mest, så previewn visar exempelappar.</p>
      <div class="full pv-sub">Kort bakom dockan</div>
      <label><span class="lbl">Kort bakom dockan</span>${sel('dockStyle', [['ingen','Inget kort'],['webb','Mörkt kort'],['lada','Lådans färg']], ui.dockStyle)}</label>
      ${dockCard ? rng('dockBlurDp', 'Oskärpa bakom lådan', ui.dockBlurDp, 0, 40, ' dp') : ''}
      <p class="pv-note full">Platser och vilka appar som ligger i dockan väljs under Mobilinställningar och Appar.</p>`],
    ['flode', 'Mitt Flöde', `
      <label>${chk('feedOn', 'Mitt Flöde', ui.feedOn)}</label>
      ${ui.feedOn ? `<label><button class="pill" onclick="pvFeed()">Visa flödet</button></label><label>${chk('feedGradient', 'Toning som gradient', ui.feedGradient)}</label>${rng('feedDim', ui.feedGradient ? 'Toning vänster' : 'Svart toning', ui.feedDim, 0, 100, ' %')}${ui.feedGradient ? rng('feedDimRight', 'Toning höger', ui.feedDimRight, 0, 100, ' %') + rng('feedGradientWidth', 'Gradientens bredd', ui.feedGradientWidth, 20, 100, ' %') : ''}` : ''}
      <p class="pv-note full">Svep åt höger på första sidan för att dra ut panelen.</p>
      ${ui.feedOn ? `<div class="full pv-sub">Utseende i flödet</div>
      <label><span class="lbl">Kolumner</span>${sel('feedColumns', [[1,'1'],[2,'2'],[3,'3']], ui.feedColumns)}</label>
      ${rng('feedTextSize', 'Textstorlek', ui.feedTextSize, 60, 130, ' %')}
      <label><span class="lbl">Ikoner</span>${sel('feedIconStyle', [['linje','Tunna linjer'],['emoji','Emoji'],['av','Inga']], ui.feedIconStyle)}</label>
      <label>${chk('feedExpand', 'Öppna kort vid tryck', ui.feedExpand)}</label>${ui.feedExpand ? rng('feedDetailOpacity', 'Öppnat kort, täckning', ui.feedDetailOpacity, 50, 100, ' %') + rng('feedDetailBlur', 'Sudda flödet bakom', ui.feedDetailBlur, 0, 30, ' dp') : ''}
      <label>${chk('feedAnalysisOnly', 'Bara analyskorten', ui.feedAnalysisOnly)}</label>
      <label>${chk('feedCollapsible', 'Hopfällbara grupper', ui.feedCollapsible)}</label>
      ${ui.feedCollapsible ? `<label class="full"><span class="lbl">Dolda från start</span><span class="row" style="justify-content:flex-start;gap:14px;flex-wrap:wrap">${[['smhi','Vädervarning'],['widgets','Widgetar'],['victron','Victron'],['tibber','Tibber'],['admin','Admin-sidans kort']].map(([k, l]) => { const on = String(ui.feedCollapsed || '').split(',').includes(k); return `<label class="row" style="flex-direction:row;gap:6px"><input type="checkbox" ${on ? 'checked' : ''} onchange="pvFeedCollapsed('${k}', this.checked)"> ${l}</label>`; }).join('')}</span></label>` : ''}
      <div class="full pv-sub">SMHI-varningar</div>
      <label>${chk('smhiOn', 'Visa vädervarningar', ui.smhiOn)}</label>
      ${ui.smhiOn ? `<label>${chk('smhiMessages', 'Ta med meddelanden', ui.smhiMessages)}</label>${rng('smhiInterval', 'Hämta var', ui.smhiInterval, 5, 120, ' min')}
      <label class="full"><span class="lbl">Exempel i previewn</span><span class="row" style="justify-content:flex-start;gap:6px;flex-wrap:wrap">${[['', 'Ingen'], ['gul','Gul'], ['orange','Orange'], ['rod','Röd']].concat(ui.smhiMessages ? [['meddelande','Meddelande']] : []).map(([v, l]) => `<button class="pill ${((PV.smhiDemo && PV.smhiDemo.level) || '') === v ? 'accent' : ''}" onclick="pvSmhi('${v}')">${l}</button>`).join('')}</span></label>` : ''}
      <p class="pv-note full">Kortet visas bara när SMHI har en aktiv varning som täcker väderorten.</p>
      <div class="full pv-sub">Widgetar i flödet</div>
      <label>${chk('feedWidgetsOn', 'Widgetar i flödet', ui.feedWidgetsOn)}</label>${ui.feedWidgetsOn ? `<label>${chk('feedWidgetsFirst', 'Widgetar före korten', ui.feedWidgetsFirst)}</label>` : ''}<label>${chk('feedVrmGroup', 'Visa Victron-gruppen', ui.feedVrmGroup)}</label><label>${chk('feedTibberGroup', 'Visa Tibber-gruppen', ui.feedTibberGroup)}</label>${ui.feedWidgetsOn ? `<label>${chk('feedWidgetHandle', 'Handtag för att ändra höjd', ui.feedWidgetHandle)}</label>${rng('feedWidgetStep', 'Steg för höjden', ui.feedWidgetStep, 5, 60, ' dp')}` : ''}
      <p class="pv-note full">Vilka widgetar som ligger i flödet väljs på telefonen (Redigera, + Lägg till widget) och synkas inte. Previewn visar ett exempel.</p>
      <div class="full pv-sub">Ordning</div>
      <label class="full">${chk('vrmFirst', 'Victron och Tibber före admin-sidans kort', ui.vrmFirst)}</label>
      <div class="full pv-sub">Victron VRM (solceller)</div>
      <label>${chk('vrmOn', 'Victron VRM', ui.vrmOn)}</label>${ui.vrmOn ? `<label>${chk('vrmAnalysis', 'Analys överst', ui.vrmAnalysis)}</label>` : ''}
      ${ui.vrmOn ? `${rng('vrmInterval', 'Hämta var', ui.vrmInterval, 1, 60, ' min')}<label>${chk('vrmSolar', 'Solel nu', ui.vrmSolar)}</label><label>${chk('vrmBattery', 'Batteri', ui.vrmBattery)}</label><label>${chk('vrmLoad', 'Förbrukning', ui.vrmLoad)}</label><label>${chk('vrmYield', 'Producerat idag', ui.vrmYield)}</label><label>${chk('vrmGrid', 'Från nätet', ui.vrmGrid)}</label>` : ''}
      <div class="full pv-sub">Tibber (el hemma)</div>
      <label>${chk('tibberOn', 'Tibber', ui.tibberOn)}</label>${ui.tibberOn ? `<label>${chk('tibberAnalysis', 'Analys överst', ui.tibberAnalysis)}</label>` : ''}
      ${ui.tibberOn ? `${rng('tibberInterval', 'Hämta var', ui.tibberInterval, 5, 60, ' min')}<label>${chk('tibberQuarter', 'Kvartspriser (av = timpriser)', ui.tibberQuarter)}</label><label>${chk('tibberPrice', 'Pris nu', ui.tibberPrice)}</label><label>${chk('tibberCheap', 'Billigaste tiden', ui.tibberCheap)}</label><label>${chk('tibberUsage', 'Förbrukning idag', ui.tibberUsage)}</label><label>${chk('tibberMonth', 'Denna månad', ui.tibberMonth)}</label>` : ''}
      <p class="pv-note full">Siffrorna här är påhittade. Tokens och installationens id läggs in under Utseende → Mitt Flöde med en telefon vald, och de sparas bara på den telefonen.</p>` : ''}`],
    ['lada', 'Låda', `
      <label class="full"><span class="lbl">Färg</span>${swatches('drawerColor', [[null,'Temats'],['#0E1116','Svart'],['#1C2230','Natt'],['#20262B','Grafit'],['#14302E','Skog'],['#2A1F3A','Plommon'],['#3A2620','Kaffe']], ui.drawerColor, 'conic-gradient(#0D4A5A,#16181A,#0D4A5A)', '#0E1E24')}</label>
      ${orange('drawerTransparency', 'Egen genomskinlighet', ui.drawerTransparency, ui.transparency, 'som korten', 0, 100, ' %')}
      <label class="full">${chk('drawerBg', 'Bakgrund på lådan', ui.drawerBg)}</label>
      ${ui.drawerBg ? '' : `<label class="full"><span class="lbl">Toningens färg</span>${swatches('drawerGradColor', [['#000000','Svart'],['#1C2230','Natt'],['#20262B','Grafit'],['#14302E','Skog'],['#2A1F3A','Plommon'],['#3A2620','Kaffe']], ui.drawerGradColor, '#000', '#000')}</label>
      ${rng('drawerGradBottom', 'Toning i botten', ui.drawerGradBottom, 0, 100, ' %')}${rng('drawerGradTop', 'Toning upptill', ui.drawerGradTop, 0, 100, ' %')}
      ${rng('drawerTopNoBg', 'Lådans överkant', ui.drawerTopNoBg, 24, 160, ' dp')}`}
      ${dockCard ? '' : rng('blurDp', 'Oskärpa bakom lådan', ui.blurDp, 0, 40, ' dp')}
      <label><span class="lbl">Kolumner × rader</span><div class="row">${num('drawerCols', ui.drawerCols, 3, 6)} × ${num('drawerRows', ui.drawerRows, 4, 8)}</div></label>
      <label>${chk('drawerLabels', 'Visa appnamn', ui.drawerLabels)}</label>
      <label><span class="lbl">Animation när den öppnas</span>${sel('swipeAnimation', ENUMS.swipeAnimation, ui.swipeAnimation)}</label>`],
    ['mappar', 'Mappar', `
      <div class="full pv-sub">Mappens ikon</div>
      <label><span class="lbl">Form</span>${sel('folderShape', [['rundad','Rundad'],['cirkel','Cirkel'],['kvadrat','Kvadrat']], ui.folderShape)}</label>
      <label><span class="lbl">Ikon</span>${sel('folderPreview', [['fyra','2 × 2'],['nio','3 × 3'],['forsta','Första appen']], ui.folderPreview)}</label>
      ${rng('folderPreviewDensity', 'Täthet', ui.folderPreviewDensity, 0, 100, ' %')}
      <div class="full pv-sub">Öppen mapp</div>
      ${rng('folderGapDp', 'Avstånd mellan ikonerna', ui.folderGapDp, 4, 40, ' dp')}
      ${rng('folderMaxHeight', 'Högsta höjd', ui.folderMaxHeight, 40, 95, ' %')}
      ${rng('folderShadow', 'Skugga', ui.folderShadow, 0, 100, ' %')}
      ${rng('folderBlurDp', 'Oskärpa bakom', ui.folderBlurDp, 0, 40, ' dp')}`],
    ['widgetar', 'Widgetar', `
      <div class="full pv-sub">Storlek och innehåll</div>
      <label>${chk('widgetAdaptive', 'Mer innehåll i större widgetar', ui.widgetAdaptive)}</label>${ui.widgetAdaptive ? rng('widgetAdaptiveAt', 'Visa extra från storlek', ui.widgetAdaptiveAt, 70, 150, ' %') : ''}
      <p class="pv-note full">Gör en widget högre med Redigera widgetar så syns extrainnehållet. Lägre värde = extra visas tidigare.</p>
      <div class="full pv-sub">Solcellswidget</div>
      <label>${chk('solarAnim', 'Animation', ui.solarAnim)}</label><label>${chk('solarShowMax', 'Visa max W', ui.solarShowMax)}</label><label>${chk('solarShowGrid', 'Visa från nätet', ui.solarShowGrid)}</label><label>${chk('solarShowUsage', 'Visa förbrukat', ui.solarShowUsage)}</label>
      <div class="full pv-sub">Elpriswidget</div>
      <label>${chk('tibberAnim', 'Animation', ui.tibberAnim)}</label>
      <div class="full pv-sub">Bästa eltider</div>
      ${rng('elTipHours', 'Fönstrets längd', ui.elTipHours, 1, 6, ' h')}<label>${chk('elTipAvoid', 'Visa tider att undvika', ui.elTipAvoid)}</label><label>${chk('elTipBattery', 'Batteritips från Victron', ui.elTipBattery)}</label><label>${chk('elTipAnim', 'Animationer', ui.elTipAnim)}</label>
      <label class="full">${chk('eltTomorrowDemo', 'Previewn: visa morgondagens priser (som efter 13:00)', !!PV.eltTomorrow)}</label>
      <div class="full pv-sub">Elråd (text)</div>
      ${rng('elTextBelow', 'Prisgräns', ui.elTextBelow, 50, 500, ' öre')}${rng('elTextRareDays', 'Tipsa om gränsen inte nåtts på', ui.elTextRareDays, 1, 14, ' dagar')}
      ${rng('elTextCheapPct', 'Billigt = under', ui.elTextCheapPct, 10, 90, ' % av snittet')}${rng('elTextSize', 'Textstorlek', ui.elTextSize, 12, 32, ' sp')}
      <label>${chk('elTextWarn', 'Varna för ovanligt dyrt', ui.elTextWarn)}</label><label>${chk('elTextWind', 'Tipsa om blåsiga dagar', ui.elTextWind)}</label>
      ${ui.elTextWind ? rng('elTextWindMs', 'Blåsigt från', ui.elTextWindMs, 5, 20, ' m/s') : ''}
      <div class="full pv-sub" style="opacity:.8">Elråd · fler tips</div>
      ${rng('elTextMaxTips', 'Antal tips samtidigt', ui.elTextMaxTips, 1, 4, '')}
      <label>${chk('elTextSun', 'Soliga dagar', ui.elTextSun)}</label>${ui.elTextSun ? rng('elTextSunHours', 'Minst soltimmar', ui.elTextSunHours, 1, 12, ' h') + rng('elTextSunMinTemp', 'Minst maxtemp', ui.elTextSunMinTemp, -10, 20, ' °C') : ''}
      <label>${chk('elTextCal', 'Nästa kalenderhändelse', ui.elTextCal)}</label>${ui.elTextCal ? rng('elTextCalMin', 'Visa före', ui.elTextCalMin, 10, 240, ' min') : ''}
      <label>${chk('elTextAurora', 'Norrsken i kväll', ui.elTextAurora)}</label>${ui.elTextAurora ? rng('elTextAuroraKp', 'Minst Kp', ui.elTextAuroraKp, 2, 8, '') : ''}
      <label>${chk('elTextSnow', 'Snövarningar från SMHI', ui.elTextSnow)}</label>
      <div class="full pv-sub">Att göra · övertid</div>
      ${todoMock(ui)}
      <label>${chk('overtidOn', 'Logga övertid', ui.overtidOn)}</label>${ui.overtidOn ? `<label>${chk('overtidWidget', 'ÖVERTID-knapp i widgeten', ui.overtidWidget)}</label><label>${chk('overtidStamp', 'Stämpla in/ut-knapp', ui.overtidStamp)}</label>${ui.overtidStamp ? rng('overtidRound', 'Avrunda stämplingar till', ui.overtidRound, 1, 30, ' min') : ''}<label>${chk('overtidSync', 'Skicka passen till arket "Övertid – jobb"', ui.overtidSync)}</label>
      ${hmRng('overtidStart', 'Arbetsdagen börjar', ui.overtidStart, 240, 660)}${hmRng('overtidEnd', 'Arbetsdagen slutar', ui.overtidEnd, 720, 1320)}${rng('overtidLunch', 'Lunch', ui.overtidLunch, 0, 120, ' min')}
      <p class="pv-note full">Start, slut och lunch används bara för appens uppskattning. Klicka på ÖVERTID i rutan ovan för att se instämplat läge.</p>` : ''}
      <p class="pv-note full">Kalendern kräver behörighet på telefonen, så härifrån kan den bara slås av och på.</p>
      <label><span class="lbl">Förslag efter tipset</span><input type="text" maxlength="80" value="${esc(ui.elTextSuggest || '')}" onchange="pvTry('elTextSuggest', this.value)"></label>
      <label class="full"><span class="lbl">Exempeltips i previewn</span>${sel('eltTextDemo', [['pris','Under prisgränsen'],['natt','Billigaste natten'],['vind','Blåsig dag'],['varning','Ovanligt dyrt'],['inget','Inget tips (dold)']], PV.eltTextDemo || 'pris')}</label>
      <div class="full pv-sub">Månadsanalys</div>
      <label>${chk('energyAnim', 'Animationer', ui.energyAnim)}</label><label>${chk('energyShowSolar', 'Visa solel', ui.energyShowSolar)}</label><label>${chk('energyShowGrid', 'Visa köpt el', ui.energyShowGrid)}</label><label>${chk('energyShowCost', 'Kostnadslinje', ui.energyShowCost)}</label><label>${chk('energyShowForecast', 'Prognos för månaden', ui.energyShowForecast)}</label>
      <label class="full"><button class="pill" onclick="pvEnergyDemo(${!PV.energyDemo})">${PV.energyDemo ? 'Dölj exemplen' : 'Visa energiwidgetarna på extra sidor'}</button></label>
      <p class="pv-note full">Widgetarna läggs till på telefonen som vanliga widgetar. Siffrorna i previewn är påhittade.</p>
      <div class="full pv-sub">Redigera från webben</div>
      <label>${chk('widgetWebEdit', 'Flytta och ändra storlek här', ui.widgetWebEdit)}</label>
      <label><span class="lbl">Fäst mot rutnätet</span>${sel('widgetWebSnap', [['fin','Fin ¼ ruta'],['halv','Halv ruta'],['hel','Hel ruta'],['fri','Fritt']], ui.widgetWebSnap)}</label>
      ${ui.widgetWebEdit ? `<div class="full row" style="gap:8px;flex-wrap:wrap">${PV.wedit ? `<button class="pill accent" onclick="pvWedit(false)">Klar</button>` : `<button class="pill" onclick="pvWedit(true)">Redigera widgetar</button>`}
        ${Object.keys(PV.wmoved).length ? `<button class="pill accent" onclick="pvWsave()" ${m.id ? '' : 'disabled'}>Spara ${Object.keys(PV.wmoved).length} widget${Object.keys(PV.wmoved).length > 1 ? 'ar' : ''} till telefonen</button><button class="pill" onclick="pvWundo()">Ångra</button>` : ''}</div>
      <p class="pv-note full">${PV.wedit ? 'Dra en widget för att flytta den, dra i hörnet nere till höger för att ändra storlek.' : 'Tryck Redigera widgetar för att flytta dem på telefonen till vänster.'} ${m.id ? 'Senaste ändringen vinner: ändrar du samma widget på telefonen efteråt gäller telefonens.' : 'Välj en telefon under Visa som för att kunna spara.'}</p>` : ''}
      <div class="full pv-sub">Staplar</div>
      <label><span class="lbl">Bläddring i staplar</span>${sel('stackTransition', [['SAME','Som skärmbyten']].concat(ENUMS.homeTransition), ui.stackTransition)}</label>
      ${rng('widgetSwipeGuardMs', 'Spärr mot sidbyte', ui.widgetSwipeGuardMs, 0, 1500, ' ms')}
      <div class="full pv-sub">Popup-widgetar</div>
      <label>${chk('popupOn', 'Popup-widgetar', ui.popupOn)}${ui.popupOn ? `<button class="pill" style="margin-top:6px" onclick="pvPopupTest()">Testa</button>` : ''}</label>
      ${ui.popupOn ? `<label><span class="lbl">Öppnas med</span>${sel('popupGesture', [['svep','Svep upp på ikonen'],['dubbel','Dubbeltryck'],['bada','Båda']], ui.popupGesture)}</label>
      <label><span class="lbl">Animation</span>${sel('popupAnimation', [['vaxa','Växer ur ikonen'],['tona','Tona in'],['ingen','Ingen']], ui.popupAnimation)}</label>
      ${rng('popupWidth', 'Bredd', ui.popupWidth, 50, 100, ' %')}${rng('popupHeight', 'Höjd', ui.popupHeight, 100, 450, ' dp')}` : ''}`],
    ['rorelse', 'Rörelse', `
      <div class="full pv-sub">Övergångar</div>
      <label>${chk('transOn', 'Tydliga, mjuka övergångar', ui.transOn)}</label>
      ${rng('transStrength', 'Tydlighet', ui.transStrength, 0, 100, ' %', !ui.transOn)}${rng('transSoftness', 'Mjukhet', ui.transSoftness, 0, 100, ' %', !ui.transOn)}
      <div class="full pv-sub">Appar</div>
      <label><span class="lbl">När en app öppnas</span>${sel('appOpenAnimation', ENUMS.appOpenAnimation, ui.appOpenAnimation)}</label>
      <label><span class="lbl">Tillbaka till hem</span>${sel('returnAnimation', ENUMS.returnAnimation, ui.returnAnimation)}</label>
      <label><span class="lbl">Animationshastighet</span>${sel('animationSpeed', SPEEDS.map(s => [s, String(s).replace('.', ',') + '×']), ui.animationSpeed)}</label>
      ${strength('springOn', 'Fjädrande rörelser', ui.springOn, 'springBounce', ui.springBounce)}
      <div class="full pv-sub">Rörelseeffekter</div>
      ${strength('sharedOn', 'Mappar flyger ut', ui.sharedOn, 'sharedStrength', ui.sharedStrength)}
      <label>${chk('cascadeOn', 'Kaskad', ui.cascadeOn)}</label>
      ${ui.cascadeOn ? rng('cascadeDelay', 'Kaskad: ms per rad', ui.cascadeDelay, 0, 100, ' ms') + rng('cascadeRise', 'Kaskad: glider upp', ui.cascadeRise, 0, 48, ' dp') : ''}
      ${strength('depthOn', 'Djup bakom', ui.depthOn, 'depthStrength', ui.depthStrength)}
      ${strength('parallaxOn', 'Parallax', ui.parallaxOn, 'parallaxStrength', ui.parallaxStrength)}
      ${strength('elasticOn', 'Elastiska kanter', ui.elasticOn, 'elasticStrength', ui.elasticStrength)}
      <label><span class="lbl">Klockans siffror</span>${sel('clockAnim', [['rulla','Rullar'],['tona','Tonar'],['av','Av']], ui.clockAnim)}</label>
      ${ui.clockAnim !== 'av' ? rng('clockAnimMs', 'Klocka: tid', ui.clockAnimMs, 150, 1000, ' ms') : ''}
      ${strength('lightOn', 'Ljus under fingret', ui.lightOn, 'lightStrength', ui.lightStrength)}
      ${ui.lightOn ? rng('lightSize', 'Ljus: storlek', ui.lightSize, 60, 300, ' dp') : ''}
      <label>${chk('unlockOn', 'Upplåsning', ui.unlockOn)}<div class="slider"><input type="range" min="0" max="100" step="5" value="${ui.unlockStrength}" ${ui.unlockOn ? '' : 'disabled'} oninput="this.nextElementSibling.textContent=this.value+' %';pvTry('unlockStrength', Number(this.value), true)"><output>${ui.unlockStrength} %</output></div><button class="pill" style="margin-top:6px" onclick="pvUnlock()">Testa</button></label>
      <div class="full pv-sub">Laddningsglöd</div>
      <label class="full">${chk('chargeGlow', 'Laddningsglöd', ui.chargeGlow)} <button class="pill" style="margin-top:6px" onclick="pvChargeGlow()">Testa</button></label>
      ${ui.chargeGlow ? `${rng('chargeGlowHeight', 'Glöd: höjd', ui.chargeGlowHeight, 30, 200, ' dp')}${rng('chargeGlowIntensity', 'Glöd: styrka', ui.chargeGlowIntensity, 10, 100, ' %')}${rng('chargeGlowSeconds', ui.chargeGlowAlways ? 'Utbrottets längd' : 'Glöd: sekunder', ui.chargeGlowSeconds, 2, 20, ' s')}
      <label>${chk('chargeColorByLevel', 'Färg efter batterinivå', ui.chargeColorByLevel)}</label>
      <label>${chk('chargeBgFollow', 'Bakgrunden följer laddningsfärgen', ui.chargeBgFollow)}</label>${ui.chargeBgFollow ? rng('chargeBgStrength', 'Hur mycket bakgrunden färgas', ui.chargeBgStrength, 10, 100, ' %') : ''}
      <div class="full pv-sub" style="opacity:.8">Laddinfo under klockan</div>
      <label>${chk('chargeInfo', 'Laddinfo under klockan', ui.chargeInfo)}</label>${ui.chargeInfo ? `<label>${chk('chargeInfoAmps', 'Visa ampere', ui.chargeInfoAmps)}</label><label>${chk('chargeInfoWatts', 'Visa watt (A × batterispänning)', ui.chargeInfoWatts)}</label><label>${chk('chargeInfoAlways', 'Hela tiden medan den laddar', ui.chargeInfoAlways)}</label><label>${chk('chargeInfoColor', 'Text i nivåns färg', ui.chargeInfoColor)}</label>${rng('chargeInfoSize', 'Storlek (av datumets)', ui.chargeInfoSize, 50, 200, ' %')}` : ''}
      ${ui.chargeColorByLevel ? `<label><span class="lbl">Påhittad nivå i previewn</span><div class="slider"><input type="range" min="0" max="100" step="5" value="${PV.chargeLevel}" oninput="this.nextElementSibling.textContent=this.value+' %';pvChargeLevel(this.value)"><output>${PV.chargeLevel} %</output></div></label>` : ''}
      <label>${chk('chargeGlowAlways', 'Lys hela tiden medan den laddar', ui.chargeGlowAlways)}</label>${ui.chargeGlowAlways ? rng('chargeGlowIdle', 'Styrka medan den laddar', ui.chargeGlowIdle, 10, 100, ' %') + '<p class="pv-note full">I previewn ligger glöden kvar i 10 s efter utbrottet, eller tills du trycker på skärmen.</p>' : ''}` : ''}`],
    ['prestanda', 'Prestanda', `
      <label>${chk('blur', 'Oskärpa', ui.blur)}</label>
      <p class="pv-note full">Bildfrekvens, förladdade ikoner och batterisparläge märks bara på telefonen. De ställs in under Mobilinställningar → System.</p>`],
    ['uppdatering', 'Uppdatering', `
      <label>${chk('autoSync', 'Synka automatiskt', ui.autoSync)}</label>
      <p class="pv-note full">Av betyder att telefonen bara synkar när du trycker på en synkknapp i appen (Allt, Status, Inställningar, Bara appar). Kopplingar och nycklar finns bara på telefonen.</p>`],
  ];
  if (!TABS.find(t => t[0] === PV.ptab)) PV.ptab = 'tema';
  const cur = TABS.find(t => t[0] === PV.ptab);
  el.innerHTML = `
  <div class="card pv-big">
    <div class="pv-bighead">
      <label><span class="lbl">Visa som</span><select onchange="pvPhone(this.value)">${PHONES.length ? '' : '<option value="">Delad layout</option>'}${PHONES.map(p => `<option value="${esc(p.id)}" ${p.id === m.id ? 'selected' : ''}>${esc(phoneName(p.id))}</option>`).join('')}</select></label>
      <div class="row">${m.id ? `<button class="pill" onclick="pvReloadBackup()">Hämta kopian igen</button>` : ''}<button class="pill" onclick="pvReset()">Återställ previewn</button></div>
    </div>
    <p class="pv-note">Lådan visar appar, flikar, grupper och mappar från admin-sidan, även osparade ändringar. ${bkText}</p>
    <div class="pv-ptabs">${TABS.map(([id, l]) => `<button class="${id === PV.ptab ? 'on' : ''}" onclick="pvPTab('${id}')">${l}</button>`).join('')}</div>
    <div class="setgrid pv-ptbody">${cur[2]}</div>
    <div class="pv-bigfoot">
      <p class="pv-note">${tried ? `Du provar ${tried} ändring${tried > 1 ? 'ar' : ''} som bara syns här.` : 'Ändringar här syns bara i previewn.'}</p>
      ${tried ? `<div class="row" style="margin-top:8px"><button class="pill" onclick="pvClearTry()">Ångra provade</button><button class="pill accent" onclick="pvApplyTheme()">Spara till telefonen${m.id && phonePref(m.id, 'theme') ? ' (' + esc(phoneName(m.id)) + ')' : ''}</button></div>
      <p class="pv-note">"Spara till telefonen" lägger det du provat i Mobilinställningar${m.id && phonePref(m.id, 'theme') ? ' för ' + esc(phoneName(m.id)) : ' för alla telefoner'}. Tryck sedan Spara uppe till höger, så hämtar telefonen det vid nästa synk.</p>` : ''}
    </div>
    <div class="pv-bigbuild">
      <div class="pv-build"><span class="st" id="pvBuildSt">${buildText(b)}</span><button class="pv-buildbtn" onclick="pvBuild()" ${b.hasToken === false ? 'disabled' : ''}>Bygg APK</button></div>
      ${window.pendingList ? window.pendingList(b) : ''}
    </div>
  </div>`;
}

function buildText(b){
  if (!b || b.hasToken === undefined) return 'Status hämtas…';
  if (!b.hasToken) return 'GitHub-nyckel saknas. Lägg in den under Versioner.';
  if (!('run' in b)) return 'Status hämtas…';
  const r = b.run, rel = b.latestRelease;
  if (r && r.status && r.status !== 'completed') return `Bygger nu (bygge ${r.number || ''})… startat ${esc(when(r.created))}`;
  let s = rel ? `Senaste APK: ${esc(rel.name || rel.tag)}` : 'Ingen APK byggd än.';
  if (r && r.conclusion && r.conclusion !== 'success') s += ` · senaste bygget misslyckades`;
  s += b.ahead ? ` · ${b.ahead} ändring${b.ahead > 1 ? 'ar' : ''} väntar på att byggas${b.devVersion ? ' (version ' + esc(b.devVersion) + ')' : ''}` : ' · inget nytt att bygga';
  return s;
}
let buildPoll = null;
async function refreshBuild(){
  try {
    const r = await api('adminOp', { op:'buildStatus' });
    DATA.build = r.build; renderPanel();
    clearTimeout(buildPoll);
    if (r.build && r.build.run && r.build.run.status && r.build.run.status !== 'completed' && (VIEW === 'preview' || VIEW === 'mobil')) buildPoll = setTimeout(refreshBuild, 15000);
  } catch (e) {
    const st = document.getElementById('pvBuildSt'); if (st) st.textContent = /okänd|unknown|op/i.test(e.message) ? 'Bygg-knappen kopplas in i nästa version av admin-backend.' : e.message;
  }
}

// Globala funktioner som panelens HTML anropar.
window.pvTry = (k, v, live) => {
  if (k === 'eltTextDemo') { PV.eltTextDemo = v; PV.sig = ''; renderAll(); renderPanel(); return; }
  if (k === 'eltTomorrowDemo') { PV.eltTomorrow = !!v; renderAll(); renderPanel(); return; }
  PV.shownOnly.delete(k);   // ändrar man själv värdet efter ett temabyte skickas det
  if (k === 'accent' && v === null) v = null;
  else if (['textScale', 'iconScale', 'animationSpeed', 'recentCount', 'feedColumns', 'elTipHours', 'elTextBelow', 'elTextRareDays', 'elTextCheapPct', 'elTextSize', 'elTextWindMs', 'elTextMaxTips', 'elTextSunHours', 'elTextSunMinTemp', 'elTextCalMin', 'elTextAuroraKp'].includes(k)) v = Number(v);
  if (v === PV.m.baseUi[k]) { delete PV.tryUi[k]; } else PV.tryUi[k] = v;
  PV.m.ui = Object.assign({}, PV.m.baseUi, PV.tryUi);
  renderAll();
  if (!live) renderPanel();
  else { clearTimeout(window.pvTry._t); window.pvTry._t = setTimeout(renderPanel, 600); }
};
window.pvOtToggle = () => { if (PV.otIn) PV.otIn = null; else { const d = new Date(), r = PV.m.ui.overtidStamp ? PV.m.ui.overtidRound : 1, m = Math.round((d.getHours() * 60 + d.getMinutes()) / r) * r; PV.otIn = String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); } renderPanel(); };
window.pvPTab = id => { PV.ptab = id; renderPanel(); };
window.pvOpenSettings = () => { if (PV.overlay) closeOverlay(); settingsInfo(); };
window.pvBaseUi = () => PV.m && PV.m.baseUi;
window.pvBaseThemeId = () => PV.m && PV.m.baseUi && PV.m.baseUi.themeId;
window.pvFeed = () => { if (PV.sheetY < H) openSheet(false); goPage(0); openFeed(true); };
window.pvSheenMouse = on => { PV.sheenStill = !on; if (!on && scr) { scr.style.removeProperty('--sx'); scr.style.removeProperty('--sy'); } };
// Temabyte: appen läser själv in sina sparade värden per tema, så previewn visar telefonens värden för temat
// (från kopian, annars standard), men "Spara till telefonen" skickar bara themeId (appens tråd 2026-12-13).
const THEME_SHOWN = ['transparency', 'blurDp', 'fadeTop', 'fadeTopStrength', 'fadeBottom', 'fadeBottomStrength'];
window.pvTheme = id => {
  const d = themeDefaults(id), P = PV.m.P || {};
  const pk = { transparency:'transparency', blurDp:'blur_dp', fadeTop:'fade_top', fadeTopStrength:'fade_top_strength', fadeBottom:'fade_bottom', fadeBottomStrength:'fade_bottom_strength' };
  THEME_SHOWN.forEach(k => { PV.tryUi[k] = P[id + '.' + pk[k]] ?? d[k]; PV.shownOnly.add(k); });
  window.pvTry('themeId', id);
};
window.pvClearTry = () => { PV.tryUi = {}; PV.shownOnly.clear(); PV.m.ui = Object.assign({}, PV.m.baseUi); renderAll(); renderPanel(); };
window.pvReset = () => { PV.tryUi = {}; PV.shownOnly.clear(); PV.sig = ''; PV.pos = -1; PV.sheetY = H; PV.query = ''; PV.collapsed.clear(); window.pvRefresh(true); };
window.pvPhone = id => { PV.phone = id; PV.pos = -1; window.pvRefresh(true); };
window.pvReloadBackup = () => { const id = PV.m && PV.m.id; if (id) { delete PV.backups[id]; window.pvRefresh(true); } };
window.pvApplyTheme = () => {
  const u = PV.m.ui, b = PV.m.baseUi, id = PV.m.id;
  const own = id && phonePref(id, 'theme');
  // Niklas 2026-12-13: senast ändrad inställning styr. Skicka bara de fält som provats nu, aldrig standardvärden
  // eller previewns kopia av telefonens övriga val (backend tidsstämplar ändrade fält och appen tar bara nyare).
  const t = clone(own || SHARED.theme) || {};
  const MAP = { homeCols:'grid.homeCols', homeRows:'grid.homeRows', drawerCols:'grid.drawerCols', drawerRows:'grid.drawerRows', homeLabels:'grid.homeLabels', drawerLabels:'grid.drawerLabels' };
  const LOWER = ['widgetWebSnap', 'clockAnim', 'popupAnimation', 'popupGesture', 'stackTransition', 'homeTransition', 'swipeAnimation', 'appOpenAnimation', 'returnAnimation', 'swipeDown', 'background'];
  Object.keys(PV.tryUi).filter(k => !PV.shownOnly.has(k)).forEach(k => {
    let v = u[k]; if (LOWER.includes(k)) v = String(v).toLowerCase();
    if (k === 'accent') v = v || null;
    const path = (MAP[k] || k).split('.');
    let x = t; for (let i = 0; i < path.length - 1; i++) x = x[path[i]] = x[path[i]] || {};
    if (v == null && k !== 'accent') delete x[path[path.length - 1]]; else x[path[path.length - 1]] = v;
  });
  const prevLook = LOOK;
  LOOK = own ? id : '';
  setLookTheme(t);
  LOOK = prevLook;
  PV.tryUi = {};
  render();
  window.toast('Sparat i Mobilinställningar. Tryck Spara uppe till höger.');
};
window.pvBuild = async () => {
  if (!window.confirm('Bygga en ny APK av det som finns i previewn nu?')) return;
  const st = document.getElementById('pvBuildSt'); if (st) st.textContent = 'Startar bygget…';
  try { const r = await api('adminOp', { op:'buildApk' }); DATA.build = r.build; renderPanel(); window.toast('Bygget har startat. Det tar några minuter.'); clearTimeout(buildPoll); buildPoll = setTimeout(refreshBuild, 15000); }
  catch (e) { window.toast(e.message, true); refreshBuild(); }
};
const toastAdmin = window.toast;
window.pvKey = k => { if (k === 'home') goHome(); else if (k === 'back') goBack(); else if (k === 'pinch') { if (PV.sheetY < H) openSheet(false); setTimeout(openOverview, PV.sheetY < H ? 330 : 0); } else if (k === 'drawer') openSheet(PV.sheetY >= H); };

// ---------- Ingång ----------
function fit(){
  const clip = document.getElementById('pvClip'); if (!clip || !scr) return;
  const availH = Math.max(420, window.innerHeight - 190), availW = Math.max(260, (clip.closest('.pv-slot') || document.body).clientWidth - 30);
  const k = Math.min(1, availH / H, availW / W);
  scr.style.transform = `scale(${k})`;
  clip.style.width = W * k + 'px'; clip.style.height = H * k + 'px';
}
window.addEventListener('resize', fit);

function ensureDom(){
  const sec = document.querySelector('section[data-view="preview"]'); if (!sec) return false;
  if (sec.dataset.built) return true;
  sec.dataset.built = '1';
  sec.innerHTML = `<div class="pagehead"><h1>Betatest</h1></div>
    <div class="pv-wrap">
      <div class="pv-slot" id="pvHomeSlot"><div class="pv-stage" id="pvStage">
        <div class="pv-device"><div class="pv-clip" id="pvClip"><div class="pv-screen" id="pvScreen"></div></div></div>
        <div class="pv-keys"><button onclick="pvKey('back')">◁ Bakåt</button><button onclick="pvKey('home')">○ Hem</button><button onclick="pvKey('drawer')">▴ Låda</button><button onclick="pvKey('pinch')">⤡ Nyp</button></div>
        <div class="pv-hint"><b>Svep</b> åt sidan mellan skärmar, <b>upp</b> för lådan, <b>ner</b> för notiser. <b>Håll inne</b> på en app eller tom yta för menyn. <b>Nyp</b> med två fingrar (eller ctrl + scroll) för översikten. Med mus: scrollhjul och piltangenter, Esc = bakåt.<br>App-ikonerna är bokstäver i färg och widgetar visas som rutor: riktiga ikoner och widgetar finns bara på telefonen.</div>
      </div></div>
      <div class="pv-panel" id="pvPanel"></div>
    </div>`;
  if (!document.getElementById('pvFonts')) {
    const l = document.createElement('link'); l.id = 'pvFonts'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@300;400&family=Inter:wght@400;600;700&display=swap';
    document.head.appendChild(l);
  }
  scr = document.getElementById('pvScreen');
  attachGestures();
  return true;
}

async function loadBackup(id){
  if (!id || PV.backups[id]) return;
  const list = ((DATA && DATA.backups) || []).filter(b => b.deviceId === id).sort((a, b) => String(b.created).localeCompare(String(a.created)));
  if (!list.length) { PV.backups[id] = { data:null }; return; }
  PV.backups[id] = { loading:true, meta:list[0] };
  try {
    const r = await api('adminFile', undefined, { params:{ id:list[0].id } });
    let d = r.data !== undefined ? r.data : r;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (_) { try { d = JSON.parse(decodeURIComponent(escape(atob(d)))); } catch (__) { d = null; } } }
    PV.backups[id] = { data:d, meta:list[0] };
  } catch (e) { PV.backups[id] = { data:null, error:e.message, meta:list[0] }; }
  if (LIVE_VIEWS.includes(VIEW)) window.pvRefresh(true);
}

const LIVE_VIEWS = ['preview', 'mobil', 'utseende'];
/** Telefonen flyttas till vyn som visas: Betatest, eller bredvid Mobilinställningar och Utseende. */
function mountStage(){
  const stage = document.getElementById('pvStage'); if (!stage) return;
  let slot;
  if (VIEW === 'preview') slot = document.getElementById('pvHomeSlot');
  else {
    const sec = document.querySelector(`section[data-view="${VIEW}"]`); if (!sec) return;
    slot = sec.querySelector('.pv-slot');
    if (!slot) {
      // Utseende: lägg sidans kort till höger och telefonen till vänster.
      const wrap = E('div', 'pv-wrap live'), right = E('div', 'pv-right');
      slot = E('div', 'pv-slot');
      Array.from(sec.children).filter(c => c.tagName !== 'H1' && !c.classList.contains('scopebar') && !c.classList.contains('pagehead')).forEach(c => right.appendChild(c));
      wrap.append(slot, right); sec.appendChild(wrap);
    }
  }
  if (stage.parentNode !== slot) slot.appendChild(stage);
  stage.classList.toggle('compact', VIEW !== 'preview');
}
/** Anropas av admin-sidan efter varje render() och när vyn öppnas. */
window.pvRefresh = function (force) {
  if (typeof VIEW === 'undefined' || !LIVE_VIEWS.includes(VIEW) || !S) return;
  if (!ensureDom()) return;
  mountStage();
  const id = currentPhone();
  loadBackup(id);
  const sig = JSON.stringify([VIEW, id, LAYOUTS[id] || LAYOUTS[''], SHARED, EDITS[id], !!(PV.backups[id] && PV.backups[id].data), Object.keys(THUMBS).length]);
  if (!force && sig === PV.sig && PV.m) return;
  PV.sig = sig;
  PV.m = buildModel();
  T = theme();
  if (PV.pos < 0 || PV.pos >= PV.m.pages) PV.pos = PV.m.homeIndex;
  renderAll(); renderPanel(); fit();
};
// Utseende ändrar bakgrundsbilden utan att anropa render(): uppdatera telefonen då också.
['renderLook', 'renderThumbs'].forEach(n => {
  const orig = window[n]; if (typeof orig !== 'function') return;
  window[n] = function () { const r = orig.apply(this, arguments); if ((VIEW === 'utseende' || VIEW === 'mobil') && window.pvRefresh) window.pvRefresh(); return r; };
});
window.pvShow = function () {
  if (typeof loadThumbs === 'function') Promise.resolve(loadThumbs()).then(() => window.pvRefresh());
  window.pvRefresh(true);
  if (VIEW === 'preview' || VIEW === 'mobil') { if (!DATA.build || !('run' in DATA.build)) refreshBuild(); else renderPanel(); }
  setTimeout(fit, 0);
};
})();
