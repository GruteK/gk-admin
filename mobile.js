/* GK Launcher – Betatest: inställningar och förhandsvisning för alla enheter (tidigare Mobilinställningar).
 * Telefonens inställningar (appens SettingsScreen.kt) som styrs från webben. Allt sparas i samma
 * theme-objekt som Utseende använder (SHARED.theme eller telefonens prefs.theme) och skickas till
 * telefonen i config.theme. Fält som saknas i objektet = telefonen bestämmer själv.
 * Enum-värden skrivs med små bokstäver (som homeTransition).
 */
(function () {
'use strict';

// Alla inställningar. core = finns alltid när webben styr (Utseendes fält), annars valfria.
const DRAWER_COLORS = [['#0E1116','Svart'],['#1C2230','Natt'],['#20262B','Grafit'],['#14302E','Skog'],['#2A1F3A','Plommon'],['#3A2620','Kaffe']];
// Färgförslag till plattans dynamiska bakgrund (förvalet är de sex första).
const PLATT_FARGER = [['#1E3A8A','Djupblå'],['#0E7C7B','Turkos'],['#5B3FA8','Lila'],['#9D3C72','Rosa'],['#B7791F','Bärnsten'],['#2F6B3A','Skog'],['#7A1F2B','Vinröd'],['#0B4F8A','Havsblå'],['#3A3F58','Skiffer'],['#C2410C','Orange']];
const GROUPS = [
  { id:'tema', title:'Tema', ic:'◐', items:[
    { k:'themeId', label:'Tema', type:'seg', core:true, opts:[['glas','Glas'],['grafit','Grafit'],['jessi','Jessis tema']] },
    { k:'accent', label:'Accentfärg', type:'accent', core:true },
    { k:'transparency', label:'Genomskinlighet på kort och widgetar', type:'range', core:true, min:0, max:100, step:5, unit:' %' },
    { k:'textScale', label:'Textstorlek', type:'sel', core:true, num:true, opts:[[0.85,'Liten'],[1,'Normal'],[1.15,'Stor'],[1.3,'Störst']] },
    { k:'iconScale', label:'Ikonstorlek', type:'sel', core:true, num:true, opts:[[0.85,'Liten'],[1,'Normal'],[1.15,'Stor']] },
    { k:'sheenOn', label:'Glasglans', type:'bool', strength:'sheenStrength', hint:'Reflex på lådan och mapparna' },
    { k:'iconPack', label:'Ikonpaket', type:'text', placeholder:'paketnamn, t.ex. com.example.icons', hint:'tomt = appens egna' },
  ]},
  { id:'bakgrund', title:'Bakgrund och toningar', ic:'▨', items:[
    { k:'background', label:'Bakgrund bakom hemskärmen', type:'sel', opts:[['tema','Temats bakgrund'],['bakgrundsbild','Telefonens bakgrundsbild'],['levande','Skiftande blå, batterifärg vid laddning'],['grasmark','Gräsmark (gräs bakom dockan)'],['lilagras','Gräsmark i lila'],['himmel','Himmel efter tid och väder'],['fargfalt','Långsamma färgfält'],['elpris','Elpris-aura'],['natt','Norrsken och stjärnor'],['metall','Åska och stål (metal)'],['garden','Gården (ljus, väder och lampor)'],['flode','Energiflöde'],['landskap','Elpriset som landskap']] },
    { k:'clockDate', label:'Visa datum under klockan', type:'bool', hint:'Av som standard' },
    { k:'weatherBg', label:'Vädret på bakgrunden', type:'bool', hint:'Regn, snö, åska och dimma efter aktuellt väder' },
    { k:'weatherHdr', label:'HDR-ljus i vädret', type:'bool', hint:'Sol, måne och blixt lyser starkare på HDR-skärmar (Android 14+)' },
    { k:'liveBgHue', label:'Levande: färg', type:'hue', min:-180, max:180, step:5, unit:'°' },
    { k:'liveBgStrength', label:'Levande: färgskiftning', type:'range', min:0, max:60, step:2, unit:'°' },
    { k:'liveBgSpeed', label:'Levande: hastighet', type:'range', min:1, max:10, step:1, unit:'' },
    { k:'fadeTop', label:'Tona mörkt i överkant', type:'bool', core:true, strength:'fadeTopStrength' },
    { k:'fadeBottom', label:'Tona mörkt i nederkant', type:'bool', core:true, strength:'fadeBottomStrength' },
  ], note:'Vilken bild telefonen har väljs i Bakgrundsbild längre ner.' },
  { id:'installningsvy', title:'Inställningsvyn', ic:'⚙', items:[
    { k:'settingsTint', label:'Toning bakom inställningarna', type:'orange', min:0, max:100, step:5, unit:' %', follow:'drawerTransparency', followText:'Som lådan' },
    { k:'settingsIconSize', label:'Ikonstorlek i menyn', type:'range', min:16, max:40, step:1, unit:' sp' },
    { k:'settingsTextWhite', label:'Vit text', type:'bool', hint:'av = temats textfärger' },
    { k:'settingsStartTop', label:'Börja längst upp', type:'bool', hint:'varje inställningssida öppnas scrollad överst' },
  ]},
  { id:'hem', title:'Hemskärm', ic:'⌂', items:[
    { k:'grid.homeCols', label:'Kolumner', type:'num', core:true, min:3, max:6 },
    { k:'grid.homeRows', label:'Rader', type:'num', core:true, min:3, max:7 },
    { k:'grid.homeLabels', label:'Visa appnamn', type:'bool' },
    { k:'homeTransition', label:'Övergång mellan skärmar', type:'sel', opts:[['glid','Glid'],['tona','Tona'],['djup','Djup'],['stapel','Stapel'],['kub','Kub'],['karusell','Karusell'],['rotera','Rotera'],['zoom','Zoom']] },
    { k:'notificationDots', label:'Notisprickar', type:'bool' },
    { k:'dotStyle', label:'Notisprickar: stil', type:'sel', opts:[['antal','Antal i bricka'],['prick','Prick']] },
    { k:'dotSize', label:'Notisprickar: storlek', type:'range', min:50, max:150, step:5, unit:' %' },
    { k:'swipeDown', label:'Svep nedåt', type:'sel', opts:[['sok','Snabbsök'],['notiser','Öppna notiser'],['ingen','Ingenting']] },
    { k:'searchContacts', label:'Snabbsök: sök bland kontakter', type:'bool' },
    { k:'searchSensitivity', label:'Snabbsök: känslighet', type:'range', min:1, max:10, step:1, unit:'' },
  ], note:'Dockans appar väljs under Appar.' },
  { id:'docka', title:'Docka', ic:'▭', items:[
    { k:'dockSlots', label:'Platser', type:'sel', num:true, opts:[[3,'3'],[4,'4'],[5,'5'],[6,'6'],[7,'7']] },
    { sub:'Mest använda appar' },
    { k:'recentOn', label:'Mest använda appar', type:'bool', hint:'svep nedåt strax ovanför dockan' },
    { k:'recentCount', label:'Antal appar', type:'sel', num:true, opts:[[5,'5'],[6,'6'],[7,'7']] },
    { k:'recentZoneDp', label:'Svepzon ovanför dockan', type:'range', min:40, max:160, step:5, unit:' dp' },
    { k:'recentFlash', label:'Flashig öppning', type:'range', min:0, max:100, step:5, unit:' %', hint:'studs, ljusband och glöd, 0 = lugn' },
    { sub:'Kort bakom dockan' },
    { k:'dockStyle', label:'Kort bakom dockan', type:'sel', opts:[['ingen','Inget kort'],['webb','Mörkt kort'],['lada','Lådans färg']] },
    { k:'dockBlurDp', label:'Oskärpa bakom lådan', type:'range', min:0, max:40, step:2, unit:' dp' },
  ], note:'Med ett kort bakom dockan dras lådan upp ur kortet. Kortet får lådans genomskinlighet (under Låda). Oskärpan här ersätter då lådans. Kräver appversion 0.9.11.' },
  { id:'flode', title:'Mitt Flöde', ic:'✦', items:[
    { k:'feedOn', label:'Mitt Flöde', type:'bool', hint:'svep åt höger på första sidan' },
    { k:'feedGradient', label:'Toning som gradient', type:'bool', hint:'svart till genomskinligt, färgen blir inte ljusare' },
    { k:'feedDim', label:'Svart toning', labelOn:['feedGradient','Toning vänster'], type:'range', min:0, max:100, step:5, unit:' %' },
    { k:'feedDimRight', label:'Toning höger', type:'range', min:0, max:100, step:5, unit:' %' },
    { k:'feedGradientWidth', label:'Gradientens bredd', type:'range', min:20, max:100, step:5, unit:' %' },
    { k:'feedTitle', label:'Rubrik', type:'text', maxLen:40, placeholder:'Mitt Flöde', hint:'högst 40 tecken' },
    { sub:'Utseende i flödet' },
    { k:'feedColumns', label:'Kolumner', type:'sel', num:true, opts:[[1,'1'],[2,'2'],[3,'3']] },
    { k:'feedTextSize', label:'Textstorlek', type:'range', min:60, max:130, step:5, unit:' %' },
    { k:'feedIconStyle', label:'Ikoner', type:'sel', opts:[['linje','Tunna linjer'],['emoji','Emoji'],['av','Inga']] },
    { k:'feedExpand', label:'Öppna kort vid tryck', type:'bool', hint:'Victron/Tibber visar detaljer och staplar' },
    { k:'feedDetailOpacity', label:'Öppnat kort, täckning', type:'range', min:50, max:100, step:2, unit:' %' },
    { k:'feedDetailBlur', label:'Sudda flödet bakom', type:'range', min:0, max:30, step:1, unit:' dp' },
    { k:'feedAnalysisOnly', label:'Bara analyskorten', type:'bool', hint:'Victron och Tibber visar bara analysen, tryck för mer data' },
    { k:'feedCollapsible', label:'Hopfällbara grupper', type:'bool', hint:'tryck på rubriken' },
    { k:'feedCollapsed', label:'Dolda från start', type:'csvset', opts:[['smhi','Vädervarning'],['widgets','Widgetar'],['victron','Victron'],['tibber','Tibber'],['admin','Admin-sidans kort']] },
    { sub:'SMHI-varningar' },
    { k:'smhiOn', label:'Visa vädervarningar', type:'bool', hint:'kort överst när en aktiv varning täcker väderorten' },
    { k:'smhiMessages', label:'Ta med meddelanden', type:'bool' },
    { k:'smhiInterval', label:'Hämta var', type:'range', min:5, max:120, step:5, unit:' min' },
    { sub:'Widgetar i flödet' },
    { k:'feedWidgetsOn', label:'Widgetar i flödet', type:'bool', hint:'vilka som ligger där väljs på telefonen' },
    { k:'feedWidgetsFirst', label:'Widgetar före korten', type:'bool' },
    { k:'feedVrmGroup', label:'Visa Victron-gruppen', type:'bool', hint:'av = använd analyswidgeten i stället' },
    { k:'feedTibberGroup', label:'Visa Tibber-gruppen', type:'bool', hint:'av = använd analyswidgeten i stället' },
    { k:'feedWidgetHandle', label:'Handtag för att ändra höjd', type:'bool', hint:'i Redigera-läget' },
    { k:'feedWidgetStep', label:'Steg för höjden', type:'range', min:5, max:60, step:5, unit:' dp' },
    { sub:'Ordning' },
    { k:'vrmFirst', label:'Victron och Tibber före admin-sidans kort', type:'bool' },
    { sub:'Victron VRM (solceller)' },
    { k:'vrmOn', label:'Victron VRM', type:'bool', hint:'solceller och batteri i flödet' },
    { k:'vrmAnalysis', label:'Analys överst', type:'bool', hint:'sammanfattning, fördelning sol/batteri/nät och punkter' },
    { k:'vrmToken', label:'VRM-token', type:'secret', hint:'sparas bara på vald telefon' },
    { k:'vrmInterval', label:'Hämta var', type:'range', min:1, max:60, step:1, unit:' min' },
    { k:'vrmSite', label:'Installation (site-id)', type:'num', min:0, max:99999999, hint:'0 = första installationen' },
    { k:'vrmSolar', label:'Kort: solel nu', type:'bool' },
    { k:'vrmBattery', label:'Kort: batteri', type:'bool' },
    { k:'vrmLoad', label:'Kort: förbrukning', type:'bool' },
    { k:'vrmYield', label:'Kort: producerat idag', type:'bool' },
    { k:'vrmGrid', label:'Kort: från nätet', type:'bool' },
    { sub:'Tibber (el hemma)' },
    { k:'tibberOn', label:'Tibber', type:'bool', hint:'elpris och förbrukning i flödet' },
    { k:'tibberAnalysis', label:'Analys överst', type:'bool', hint:'månadsprognos, fördelning och punkter' },
    { k:'tibberToken', label:'Tibber-token', type:'secret', hint:'sparas bara på vald telefon' },
    { k:'tibberInterval', label:'Hämta var', type:'range', min:5, max:60, step:5, unit:' min' },
    { k:'tibberQuarter', label:'Kvartspriser', type:'bool', hint:'av = timpriser' },
    { k:'tibberPrice', label:'Kort: pris nu', type:'bool' },
    { k:'tibberCheap', label:'Kort: billigaste tiden', type:'bool' },
    { k:'tibberUsage', label:'Kort: förbrukning idag', type:'bool' },
    { k:'tibberMonth', label:'Kort: denna månad', type:'bool' },
  ], note:'Panelen glider ut över hemskärmen från vänster. Korten kommer från admin-sidan (data från dina projekt och API:er).' },
  { id:'lada', title:'Låda', ic:'▤', items:[
    { k:'drawerColor', label:'Färg', type:'color', opts:DRAWER_COLORS },
    { k:'drawerTransparency', label:'Genomskinlighet', type:'orange', min:0, max:100, step:5, unit:' %', follow:'transparency', followText:'Som korten' },
    { k:'drawerBg', label:'Bakgrund på lådan', type:'bool', hint:'av = inget kort, bara en toning' },
    { k:'drawerGradColor', label:'Toningens färg', type:'color', opts:[['#000000','Svart']].concat(DRAWER_COLORS.slice(1)), onlyIf:['drawerBg', false] },
    { k:'drawerGradBottom', label:'Toning i botten', type:'range', min:0, max:100, step:5, unit:' %', onlyIf:['drawerBg', false] },
    { k:'drawerGradTop', label:'Toning upptill', type:'range', min:0, max:100, step:5, unit:' %', onlyIf:['drawerBg', false] },
    { k:'drawerTopNoBg', label:'Lådans överkant utan bakgrund', type:'range', min:24, max:160, step:4, unit:' dp', onlyIf:['drawerBg', false] },
    { k:'blurDp', label:'Oskärpa bakom lådan', lockDock:'dockans oskärpa', type:'range', core:true, min:0, max:40, step:2, unit:' dp' },
    { k:'grid.drawerCols', label:'Kolumner', type:'num', core:true, min:3, max:6 },
    { k:'grid.drawerRows', label:'Rader', type:'num', core:true, min:4, max:8 },
    { k:'grid.drawerLabels', label:'Visa appnamn', type:'bool' },
    { k:'swipeAnimation', label:'Animation när den öppnas', type:'sel', opts:[['glid','Glid'],['tona','Tona'],['skala','Skala'],['djup','Djup'],['ingen','Ingen']] },
  ]},
  { id:'mappar', title:'Mappar', ic:'▣', items:[
    { sub:'Mappens ikon' },
    { k:'folderColor', label:'Färg', type:'color', opts:DRAWER_COLORS },
    { k:'folderTransparency', label:'Genomskinlighet', type:'orange', min:0, max:100, step:5, unit:' %', follow:'transparency', followText:'Som korten' },
    { k:'folderShape', label:'Form', type:'sel', opts:[['rundad','Rundad'],['cirkel','Cirkel'],['kvadrat','Kvadrat']] },
    { k:'folderPreview', label:'Mappens ikon', type:'sel', opts:[['fyra','2 × 2 appar'],['nio','3 × 3 appar'],['forsta','Första appens ikon']] },
    { k:'folderPreviewDensity', label:'Täthet', type:'range', min:0, max:100, step:5, unit:' %', hint:'0 = luftigt, 100 = trängs' },
    { sub:'Öppen mapp' },
    { k:'folderColumns', label:'Kolumner', type:'sel', num:true, opts:[[2,'2'],[3,'3'],[4,'4'],[5,'5'],[6,'6']] },
    { k:'folderGapDp', label:'Avstånd mellan ikonerna', type:'range', min:4, max:40, step:1, unit:' dp' },
    { k:'folderMaxHeight', label:'Högsta höjd', type:'range', min:40, max:95, step:5, unit:' %', hint:'av skärmen, sedan scroll' },
    { k:'folderShadow', label:'Skugga', type:'range', min:0, max:100, step:5, unit:' %' },
    { k:'folderBlurDp', label:'Oskärpa bakom', type:'range', min:0, max:40, step:2, unit:' dp' },
  ], note:'"Telefonen bestämmer" på kolumner betyder samma som lådan. En egen färg per mapp sätts på telefonen (håll inne på mappen).' },
  { id:'widgetar', title:'Widgetar', ic:'▣', items:[
    { sub:'Storlek och innehåll' },
    { k:'widgetAdaptive', label:'Mer innehåll i större widgetar', type:'bool', hint:'launcherns egna widgetar visar extra när de görs större' },
    { k:'widgetAdaptiveAt', label:'Visa extra från storlek', type:'range', min:70, max:150, step:5, unit:' %', hint:'lägre = extra visas tidigare' },
    { sub:'Solcellswidget' },
    { k:'solarAnim', label:'Animation', type:'bool', hint:'batteriringen och solen rör sig' },
    { k:'solarShowMax', label:'Visa max W', type:'bool' },
    { k:'solarShowGrid', label:'Visa från nätet', type:'bool' },
    { k:'solarShowUsage', label:'Visa förbrukat', type:'bool' },
    { sub:'Elpriswidget' },
    { k:'tibberAnim', label:'Animation', type:'bool', hint:'prisstaplarna växer fram, aktuell stapel pulserar' },
    { sub:'Bästa eltider' },
    { k:'elTipHours', label:'Fönstrets längd', type:'range', min:1, max:6, step:1, unit:' h' },
    { k:'elTipAvoid', label:'Visa tider att undvika', type:'bool' },
    { k:'elTipBattery', label:'Batteritips från Victron', type:'bool', hint:'visas när widgeten är stor' },
    { k:'elTipAnim', label:'Animationer', type:'bool' },
    { sub:'Elråd (text)' },
    { k:'elTextBelow', label:'Prisgräns', type:'range', min:50, max:500, step:10, unit:' öre' },
    { k:'elTextRareDays', label:'Tipsa om gränsen inte nåtts på', type:'range', min:1, max:14, step:1, unit:' dagar' },
    { k:'elTextCheapPct', label:'Billigt = under', type:'range', min:10, max:90, step:5, unit:' % av snittet' },
    { k:'elTextWarn', label:'Varna för ovanligt dyrt', type:'bool' },
    { k:'elTextSuggest', label:'Förslag efter tipset', type:'text', maxLen:80, placeholder:'Passa på att tvätta.' },
    { k:'elTextSize', label:'Textstorlek', type:'range', min:12, max:32, step:1, unit:' sp' },
    { k:'elTextWind', label:'Tipsa om blåsiga dagar', type:'bool' },
    { k:'elTextWindMs', label:'Blåsigt från', type:'range', min:5, max:20, step:1, unit:' m/s', onlyIf:['elTextWind', true] },
    { sub:'Elråd · fler tips' },
    { k:'elTextMaxTips', label:'Antal tips samtidigt', type:'range', min:1, max:4, step:1, unit:'' },
    { k:'elTextSun', label:'Soliga dagar', type:'bool', hint:'ladda mobiler och powerbanks' },
    { k:'elTextSunHours', label:'Minst soltimmar', type:'range', min:1, max:12, step:1, unit:' h', onlyIf:['elTextSun', true] },
    { k:'elTextSunMinTemp', label:'Minst maxtemp', type:'range', min:-10, max:20, step:1, unit:' °C', onlyIf:['elTextSun', true] },
    { k:'elTextCal', label:'Nästa kalenderhändelse', type:'bool', hint:'kräver behörighet på telefonen' },
    { k:'elTextCalMin', label:'Visa före', type:'range', min:10, max:240, step:10, unit:' min', onlyIf:['elTextCal', true] },
    { k:'elTextAurora', label:'Norrsken i kväll', type:'bool' },
    { k:'elTextAuroraKp', label:'Minst Kp', type:'range', min:2, max:8, step:1, unit:'', onlyIf:['elTextAurora', true] },
    { k:'elTextSnow', label:'Snövarningar från SMHI', type:'bool', hint:'vind och storm räknas inte' },
    { sub:'Att göra · övertid' },
    { k:'overtidOn', label:'Logga övertid', type:'bool' },
    { k:'overtidWidget', label:'ÖVERTID-knapp i widgeten', type:'bool', hint:'grön "IN 16:02" medan du är instämplad', onlyIf:['overtidOn', true] },
    { k:'overtidStamp', label:'Stämpla in/ut-knapp', type:'bool', onlyIf:['overtidOn', true] },
    { k:'overtidRound', label:'Avrunda stämplingar till', type:'range', min:1, max:30, step:1, unit:' min', onlyIf:['overtidStamp', true] },
    { k:'overtidSync', label:'Skicka passen till arket "Övertid – jobb"', type:'bool', hint:'via hubben', onlyIf:['overtidOn', true] },
    { k:'overtidStart', label:'Arbetsdagen börjar', type:'range', time:true, min:240, max:660, step:15, unit:'', onlyIf:['overtidOn', true] },
    { k:'overtidEnd', label:'Arbetsdagen slutar', type:'range', time:true, min:720, max:1320, step:15, unit:'', onlyIf:['overtidOn', true] },
    { k:'overtidLunch', label:'Lunch', type:'range', min:0, max:120, step:5, unit:' min', hint:'start, slut och lunch används bara för appens uppskattning', onlyIf:['overtidOn', true] },
    { sub:'Månadsanalys' },
    { k:'energyAnim', label:'Animationer', type:'bool', hint:'siffror räknas upp, staplar växer fram' },
    { k:'energyShowSolar', label:'Visa solel', type:'bool' },
    { k:'energyShowGrid', label:'Visa köpt el', type:'bool' },
    { k:'energyShowCost', label:'Kostnadslinje', type:'bool' },
    { k:'energyShowForecast', label:'Prognos för månaden', type:'bool' },
    { sub:'Allmänt' },
    { k:'allowOverlappingWidgets', label:'Tillåt överlappande widgetar', type:'bool' },
    { k:'weatherPlace', label:'Väder: plats', type:'place' },
    { k:'widgetSnap', label:'Snäpp för nya widgetar', type:'sel', opts:[['fin','Fin ¼'],['halv','Halv ½'],['hel','Hel ruta'],['fri','Fri']] },
    { sub:'Redigera från webben' },
    { k:'widgetWebEdit', label:'Flytta och ändra storlek från webben', type:'bool', hint:'av = telefonen tar inte emot positioner från sidan' },
    { k:'widgetWebSnap', label:'Fäst mot rutnätet', type:'sel', opts:[['fin','Fin ¼ ruta'],['halv','Halv ruta'],['hel','Hel ruta'],['fri','Fritt']] },
    { sub:'Staplar' },
    { k:'stackTransition', label:'Bläddring i widgetstaplar', type:'sel', opts:[['same','Som skärmbyten'],['glid','Glid'],['tona','Tona'],['djup','Djup'],['stapel','Stapel'],['kub','Kub'],['karusell','Karusell'],['rotera','Rotera'],['zoom','Zoom']] },
    { k:'widgetSwipeGuardMs', label:'Spärr mot sidbyte efter bläddring', type:'range', min:0, max:1500, step:50, unit:' ms' },
    { sub:'Popup-widgetar' },
    { k:'popupOn', label:'Popup-widgetar', type:'bool', hint:'widget som växer upp ur en app-ikon', test:'pvPopupTest' },
    { k:'popupGesture', label:'Öppnas med', type:'sel', opts:[['svep','Svep upp på ikonen'],['dubbel','Dubbeltryck'],['bada','Båda']] },
    { k:'popupAnimation', label:'Animation', type:'sel', opts:[['vaxa','Växer ur ikonen'],['tona','Tona in'],['ingen','Ingen']] },
    { k:'popupWidth', label:'Bredd', type:'range', min:50, max:100, step:5, unit:' %' },
    { k:'popupHeight', label:'Höjd', type:'range', min:100, max:450, step:10, unit:' dp' },
  ]},
  { id:'rorelse', title:'Appar och rörelse', ic:'↹', items:[
    { sub:'Övergångar' },
    { k:'transOn', label:'Tydliga, mjuka övergångar', type:'bool', hint:'sidbyten, mappar, menyer, lådan och flödet' },
    { k:'transStrength', label:'Tydlighet', type:'range', min:0, max:100, step:5, unit:' %' },
    { k:'transSoftness', label:'Mjukhet', type:'range', min:0, max:100, step:5, unit:' %' },
    { sub:'Appar' },
    { k:'appOpenAnimation', label:'När en app öppnas', type:'sel', opts:[['skala','Väx ur ikonen'],['ballong','Ikonen växer'],['avsloja','Avslöja från ikonen'],['system','Systemets'],['ingen','Ingen']] },
    { k:'returnAnimation', label:'Tillbaka till hemskärmen', type:'sel', opts:[['eko','Eko (strimmor)'],['zooma','Zooma in'],['tona','Tona in'],['glid','Glid upp'],['ingen','Ingen']] },
    { k:'folderAnimation', label:'Mappar öppnas', type:'sel', opts:[['zoom','Väx ur ikonen'],['klassisk','Tona och skala']] },
    { k:'animationSpeed', label:'Animationshastighet', type:'sel', num:true, opts:[[0.5,'0,5×'],[0.75,'0,75×'],[1,'1×'],[1.5,'1,5×'],[2,'2×']] },
    { k:'springOn', label:'Fjädrande rörelser', type:'bool', strength:'springBounce', hint:'Ikoner studsar, lådan landar med fjäder' },
    { sub:'Rörelseeffekter' },
    { k:'sharedOn', label:'Mappar flyger ut', type:'bool', strength:'sharedStrength', hint:'ikonerna flyger ut ur mappikonen och landar igen' },
    { k:'cascadeOn', label:'Kaskad', type:'bool', hint:'lådans ikoner och flödets kort tonar in rad för rad' },
    { k:'cascadeDelay', label:'Kaskad: fördröjning per rad', type:'range', min:0, max:100, step:5, unit:' ms' },
    { k:'cascadeRise', label:'Kaskad: glider upp', type:'range', min:0, max:48, step:2, unit:' dp' },
    { k:'depthOn', label:'Djup bakom', type:'bool', strength:'depthStrength', hint:'hemskärmen krymper och blir suddig bakom lådan, mappar och flödet' },
    { k:'parallaxOn', label:'Parallax', type:'bool', strength:'parallaxStrength', hint:'bakgrunden rör sig långsammare än sidorna' },
    { k:'elasticOn', label:'Elastiska kanter', type:'bool', strength:'elasticStrength', hint:'hemskärmen töjs vid första och sista sidan' },
    { k:'clockAnim', label:'Klockans siffror', type:'sel', opts:[['rulla','Rullar'],['tona','Tonar'],['av','Av']] },
    { k:'clockAnimMs', label:'Klockans siffror: tid', type:'range', min:150, max:1000, step:50, unit:' ms' },
    { k:'lightOn', label:'Ljus under fingret', type:'bool', strength:'lightStrength', hint:'accentfärgat sken där du drar' },
    { k:'lightSize', label:'Ljus: storlek', type:'range', min:60, max:300, step:10, unit:' dp' },
    { k:'unlockOn', label:'Upplåsning', type:'bool', strength:'unlockStrength', hint:'ikoner och widgetar glider upp när du låser upp', test:'pvUnlock' },
    { sub:'Laddningsglöd' },
    { k:'chargeGlow', label:'Laddningsglöd', type:'bool', hint:'Neongrön glöd när laddaren sätts i', test:'pvChargeGlow' },
    { k:'chargeGlowHeight', label:'Laddningsglöd: höjd', type:'range', min:30, max:200, step:5, unit:' dp' },
    { k:'chargeGlowIntensity', label:'Laddningsglöd: styrka', type:'range', min:10, max:100, step:5, unit:' %' },
    { k:'chargeGlowSeconds', label:'Laddningsglöd: sekunder', labelOn:['chargeGlowAlways','Utbrottets längd'], type:'range', min:2, max:20, step:1, unit:' s' },
    { k:'chargeGlowAlways', label:'Lys hela tiden medan den laddar', type:'bool', hint:'lugnare flammor tills laddaren dras ur' },
    { k:'chargeGlowIdle', label:'Styrka medan den laddar', type:'range', min:10, max:100, step:5, unit:' %' },
    { k:'chargeColorByLevel', label:'Bakgrunden färgas efter batterinivå', type:'bool', hint:'rött vid 0 %, grönt vid 100 %; glöden längst ner är alltid grön' },
    { k:'chargeBgFollow', label:'Bakgrunden följer laddningsfärgen', type:'bool', hint:'levande bakgrund vrids mot glödens färg' },
    { k:'chargeBgAlways', label:'Bakgrunden visar alltid batterinivån', type:'bool', hint:'även utan laddare: rött vid 0 %, grönt vid 100 %' },
    { k:'chargeBgStrength', label:'Hur mycket bakgrunden färgas', type:'range', min:10, max:100, step:5, unit:' %' },
    { sub:'Laddinfo under klockan' },
    { k:'chargeInfo', label:'Laddinfo under klockan', type:'bool', hint:'batteri %, laddström, medan glöden syns' },
    { k:'chargeInfoAmps', label:'Visa ampere', type:'bool', onlyIf:['chargeInfo', true] },
    { k:'chargeInfoWatts', label:'Visa watt', type:'bool', hint:'A × batterispänning', onlyIf:['chargeInfo', true] },
    { k:'chargeInfoTemp', label:'Visa batteritemperatur', type:'bool', hint:'°C', onlyIf:['chargeInfo', true] },
    { k:'chargeInfoEta', label:'Visa tid kvar till 100 %', type:'bool', hint:'Telefonens uppskattning eller takten hittills', onlyIf:['chargeInfo', true] },
    { k:'chargeInfoAlways', label:'Hela tiden medan den laddar', type:'bool', hint:'av = bara medan glöden syns', onlyIf:['chargeInfo', true] },
    { k:'chargeInfoColor', label:'Text i nivåns färg', type:'bool', hint:'av = klockans färg', onlyIf:['chargeInfo', true] },
    { k:'chargeInfoSize', label:'Storlek', type:'range', min:50, max:200, step:10, unit:' % av datumet', onlyIf:['chargeInfo', true] },
  ]},
  // Tablet mode (Niklas 2026-12-20): egen sida i menyn, skild från telefonens inställningar. platta:true = visas bara där.
  { id:'platta', title:'Läge', ic:'▭', platta:true, items:[
    { k:'plattStil', label:'Stil på plattan', type:'sel', opts:[['sidomeny','Sidomeny (meny till vänster)'],['vaggpanel','Väggpanel (flikar överst, runda lampknappar)'],['android','Android (vanliga hemskärmen)']] },
    { k:'plattVisa', label:'Visa panelen även om enheten inte räknas som platta', type:'bool', hint:'Välj plattan som enhet ovan, annars gäller det alla enheter' },
    { k:'plattTand', label:'Skärmen tänd vid laddning', type:'bool', hint:'Bra när plattan sitter på väggen' },
    { k:'plattDoljStatus', label:'Dölj notifikationsfältet', type:'bool', hint:'svep ner från överkanten för att se det en stund (app b146+)' },
  ]},
  { id:'platta-bg', title:'Tema och bakgrund', ic:'▨', platta:true, items:[
    { k:'plattTema', label:'Tema', type:'sel', opts:[['midnatt','Midnatt'],['lila','Lila skymning'],['jessi','Jessis tema'],['glod','Glöd'],['egen','Egna färger']], hint:'temat byter bakgrundens färger och accentfärgen' },
    { k:'plattBakgrund', label:'Bakgrund på plattan', type:'sel', opts:[['dynamisk','Dynamisk (sex färger)'],['grasmark','Gräsmark (med vädret)'],['lilagras','Gräsmark i lila (med vädret)'],['himmel','Himmel efter tid och väder'],['fargfalt','Långsamma färgfält'],['elpris','Elpris-aura'],['natt','Norrsken och stjärnor'],['metall','Åska och stål (metal)'],['garden','Gården (ljus, väder och lampor)'],['flode','Energiflöde'],['landskap','Elpriset som landskap'],['launcher','Launcherns bakgrund']] },
    { k:'plattBakgrundTryck', label:'Tryck på bakgrunden', type:'bool', hint:'Gården, Energiflöde och Elpriset: tryck mellan korten för att se mer' },
    { k:'plattBgFart', label:'Hur fort färgerna byts', type:'range', min:1, max:10, step:1, unit:'', onlyIf:['plattBakgrund', 'dynamisk'] },
    { k:'plattFarg1', label:'Färg 1', type:'color', opts:PLATT_FARGER, onlyIf:['plattBakgrund', 'dynamisk'] },
    { k:'plattFarg2', label:'Färg 2', type:'color', opts:PLATT_FARGER, onlyIf:['plattBakgrund', 'dynamisk'] },
    { k:'plattFarg3', label:'Färg 3', type:'color', opts:PLATT_FARGER, onlyIf:['plattBakgrund', 'dynamisk'] },
    { k:'plattFarg4', label:'Färg 4', type:'color', opts:PLATT_FARGER, onlyIf:['plattBakgrund', 'dynamisk'] },
    { k:'plattFarg5', label:'Färg 5', type:'color', opts:PLATT_FARGER, onlyIf:['plattBakgrund', 'dynamisk'] },
    { k:'plattFarg6', label:'Färg 6', type:'color', opts:PLATT_FARGER, onlyIf:['plattBakgrund', 'dynamisk'] },
  ]},
  { id:'platta-sidor', title:'Sidor', ic:'☰', platta:true, items:[
    { k:'plattSidor', label:'Sidor i menyn', type:'csvset', opts:[['hem','Hem'],['lampor','Lampor'],['kameror','Kameror'],['el','El'],['ekonomi','Ekonomi'],['recept','Recept']], hint:'inga valda = alla' },
    { k:'plattStart', label:'Börja på', type:'sel', opts:[['','Senast valda sidan'],['hem','Hem'],['lampor','Lampor'],['kameror','Kameror'],['el','El'],['ekonomi','Ekonomi'],['recept','Recept']] },
    { k:'plattTillbaka', label:'Tillbaka till startsidan efter', type:'range', min:0, max:60, step:1, unit:' min', hint:'utan tryck, 0 = aldrig' },
  ]},
  { id:'platta-kort', title:'Kort', ic:'▦', platta:true, items:[
    { k:'plattKol', label:'Kolumner', type:'sel', num:true, opts:[[0,'Efter skärmen'],[2,'2'],[3,'3'],[4,'4'],[5,'5'],[6,'6']] },
    { k:'plattRader', label:'Rader per skärm', type:'sel', num:true, opts:[[2,'2'],[3,'3'],[4,'4'],[5,'5']] },
    { k:'plattMorker', label:'Kortens opacitet', type:'range', min:0, max:100, step:5, unit:' %', hint:'0 = helt genomskinliga kort' },
    { k:'plattRam', label:'Kortram', type:'bool', hint:'tunn kant runt korten' },
    { k:'plattRundning', label:'Rundade hörn', type:'range', min:0, max:40, step:2, unit:' dp' },
    { k:'plattStapelAuto', label:'Staplar växlar kort', type:'sel', num:true, opts:[[0,'Av'],[5,'Var 5 s'],[10,'Var 10 s'],[20,'Var 20 s'],[30,'Var 30 s'],[60,'Varje minut']], hint:'kort kan ha eget val' },
    { k:'plattAnim', label:'Animation när en sida visas', type:'sel', opts:[['ingen','Ingen'],['tona','Tona in'],['glid','Glid upp'],['sida','Glid in från sidan'],['zoom','Zooma'],['studs','Studs'],['vand','Vänd']], hint:'standard; varje kort kan ha en egen' },
    { k:'plattKnappGlod', label:'Glöd på knapparna', type:'bool', hint:'knappar och reglage lyser när enheten är på' },
    { k:'plattKortGlod', label:'Glöd på korten', type:'bool', hint:'färgat ljus på hela kortet, där det passar' },
    { k:'plattGlodStyrka', label:'Glödens styrka', type:'range', min:20, max:200, step:10, unit:' %' },
    { k:'plattLampor', label:'Lampor visas som', type:'sel', opts:[['auto','Efter stilen'],['rutor','Rutor'],['kapslar','Runda kapslar']] },
  ]},
  { id:'platta-appar', title:'Appar och analyser', ic:'▤', platta:true, items:[
    { k:'plattApparSida', label:'Alla appar som egen sida', type:'bool', hint:'av = telefonens låda' },
    { k:'plattApparMest', label:'Mest använda överst', type:'bool', onlyIf:['plattApparSida', true] },
    { k:'plattApparIkon', label:'Ikonstorlek', type:'range', min:36, max:80, step:2, unit:' dp', onlyIf:['plattApparSida', true] },
    { k:'plattAnalysTryck', label:'Tryck öppnar analysen', type:'bool', hint:'Månadsanalys, Budget och solcellskorten' },
  ]},
  { id:'platta-meny', title:'Menyraden', ic:'▭', platta:true, items:[
    { k:'plattMusik', label:'Musikspelare i menyn', type:'bool', hint:'föregående, spela/pausa, nästa; tryck för stor spelare' },
    { k:'plattKlocka', label:'Klocka i menyn', type:'bool' },
  ]},
  { id:'uppdatering', title:'Uppdateringar och admin', ic:'⟳', items:[
    { k:'autoSync', label:'Synka automatiskt', type:'bool', hint:'av = telefonen synkar bara när du trycker' },
  ], note:'Kopplingar och nycklar (GitHub, admin-URL) och synkknapparna (Allt, Status, Inställningar, Bara appar) finns bara på telefonen.' },
  { id:'prestanda', title:'Prestanda', ic:'⚡', items:[
    { k:'blur', label:'Oskärpa', type:'bool', hint:'Android 12+' },
    { k:'highFrameRate', label:'Hög bildfrekvens', type:'bool', hint:'Skärmens högsta Hz' },
    { k:'preloadIcons', label:'Förladda ikoner', type:'bool', hint:'Snabbare låda' },
    { k:'autoBatterySaver', label:'Spara batteri automatiskt', type:'bool', hint:'Av med oskärpa och animationer i energisparläge' },
  ]},
];
window.MOBILE_SETTINGS = GROUPS;
const OPTIONAL_DEFAULTS = { overtidOn:true, overtidWidget:true, overtidStamp:true, overtidRound:1, overtidSync:true, overtidStart:420, overtidEnd:960, overtidLunch:60, plattStil:'sidomeny', plattVisa:false, plattTand:true, plattSidor:'', plattStart:'', plattTillbaka:0, plattKol:0, plattRader:3, plattMorker:90, plattRam:true, plattRundning:18, plattAnim:'tona', plattStapelAuto:10, plattApparSida:true, plattApparMest:true, plattApparIkon:54, plattAnalysTryck:true, plattKnappGlod:true, plattKortGlod:false, plattGlodStyrka:100, plattLampor:'auto', plattMusik:true, plattKlocka:true, plattDoljStatus:true, plattTema:'midnatt', plattBakgrund:'dynamisk', plattBakgrundTryck:true, plattBgFart:3, chargeInfo:true, chargeInfoAmps:true, chargeInfoWatts:false, chargeInfoTemp:true, chargeInfoEta:true, chargeInfoAlways:false, chargeInfoColor:true, chargeInfoSize:100, elTextMaxTips:2, elTextSun:true, elTextSunHours:4, elTextSunMinTemp:5, elTextCal:true, elTextCalMin:60, elTextAurora:true, elTextAuroraKp:4, elTextSnow:true, elTextBelow:200, elTextRareDays:3, elTextCheapPct:50, elTextWarn:true, elTextSuggest:'Passa på att tvätta.', elTextSize:17, elTextWind:true, elTextWindMs:9, elTipHours:3, elTipAvoid:true, elTipBattery:true, elTipAnim:true, drawerBg:true, weatherBg:true, weatherHdr:true, clockDate:false, drawerGradColor:'#000000', drawerGradBottom:80, drawerGradTop:0, drawerTopNoBg:44, liveBgHue:0, liveBgStrength:18, liveBgSpeed:3, dockSlots:5, iconPack:'', notificationDots:true, weatherPlace:'Väddö', folderBlurDp:0, dockStyle:'ingen', dockOpacity:95, dockBlurDp:20, folderColor:null, folderShape:'rundad', folderPreview:'fyra', folderColumns:null, drawerColor:null, background:'tema', 'grid.homeLabels':false, 'grid.drawerLabels':true, allowOverlappingWidgets:false, widgetSnap:'fin',
  swipeAnimation:'glid', homeTransition:'glid', appOpenAnimation:'skala', returnAnimation:'eko', folderAnimation:'zoom', animationSpeed:1, swipeDown:'sok', springOn:true, springBounce:50, sheenOn:true, sheenStrength:40, searchContacts:true, searchSensitivity:5, dotStyle:'antal', dotSize:100, chargeGlow:true, chargeGlowHeight:80, chargeGlowIntensity:70, chargeGlowSeconds:6, chargeGlowAlways:true, chargeGlowIdle:45, chargeColorByLevel:true, chargeBgFollow:true, chargeBgAlways:false, chargeBgStrength:100, recentFlash:70, settingsTint:null, settingsIconSize:26, settingsTextWhite:true, settingsStartTop:true, folderPreviewDensity:100, folderGapDp:18, folderMaxHeight:80, folderShadow:50, stackTransition:'same', widgetSwipeGuardMs:700, feedColumns:2, feedTextSize:85, feedIconStyle:'linje', feedExpand:true, feedCollapsible:true, feedCollapsed:'', feedAnalysisOnly:true, smhiOn:true, smhiMessages:false, smhiInterval:15, feedWidgetsOn:true, feedWidgetsFirst:false, feedVrmGroup:true, feedTibberGroup:true, feedWidgetHandle:true, feedWidgetStep:20, feedDetailOpacity:96, feedDetailBlur:14, vrmAnalysis:true, tibberAnalysis:true, vrmOn:true, vrmInterval:5, vrmSite:0, vrmSolar:true, vrmBattery:true, vrmLoad:true, vrmYield:true, vrmGrid:true, vrmFirst:true, tibberOn:true, tibberInterval:15, tibberQuarter:true, tibberPrice:true, tibberCheap:true, tibberUsage:true, tibberMonth:true, solarAnim:true, solarShowMax:true, solarShowGrid:true, solarShowUsage:true, tibberAnim:true, energyAnim:true, widgetAdaptive:true, widgetAdaptiveAt:100, energyShowSolar:true, energyShowGrid:true, energyShowCost:true, energyShowForecast:true, recentOn:true, recentCount:6, recentZoneDp:80, feedOn:true, feedDim:60, feedGradient:true, feedDimRight:0, feedGradientWidth:100, autoSync:true, widgetWebEdit:true, widgetWebSnap:'fin', transOn:true, transStrength:60, transSoftness:60, sharedOn:true, sharedStrength:60, cascadeOn:true, cascadeDelay:30, cascadeRise:16, depthOn:true, depthStrength:50, parallaxOn:true, parallaxStrength:40, elasticOn:true, elasticStrength:50, clockAnim:'rulla', clockAnimMs:450, lightOn:true, lightStrength:40, lightSize:140, unlockOn:true, unlockStrength:50, popupOn:true, popupWidth:90, popupHeight:200, popupAnimation:'vaxa', popupGesture:'svep', feedTitle:'Mitt Flöde',
  blur:true, highFrameRate:true, preloadIcons:true, autoBatterySaver:true };

const TABS = [['utseende','Utseende',['tema','bakgrund','installningsvy']],['skarmar','Skärmar',['hem','docka','flode','lada','mappar','widgetar']],['rorelse','Rörelse',['rorelse']],['system','System',['prestanda','uppdatering']]];
const PLATT_IDS = GROUPS.filter(g => g.platta).map(g => g.id);
// Niklas 2026-12-13: en stor ruta med en flik per kategori (samma som appens inställningar).
// Niklas 2026-12-20: EN betatestare för alla enheter (vyn 'mobil', i menyn "Betatest"). Väljer man en platta visas
// plattans förhandsvisning och bara plattans inställningar + de gemensamma launcherinställningarna; väljer man en
// telefon visas telefonen och telefonens inställningar. Allt skrivs i samma theme-objekt som förut.
const GEMENSAMMA = ['tema', 'installningsvy', 'prestanda', 'uppdatering'];   // samma oavsett format
const TELEFON_IDS = TABS.flatMap(x => x[2]).filter(id => !GEMENSAMMA.includes(id));
let TAB = 'tema';
let MOB = '';   // '' = delat, annars enhetens id
let PDELAD = false;   // MOB '' + true = "Alla plattor (delat)": samma delade tema, men plattans vy
let OPEN = null;
/** Plattor känns igen på namnet (samma regel som plattans förhandsvisning). */
// Typ per enhet: valet under Enheter (sparas i den här webbläsaren) går före gissningen på namnet.
// Gissningen känner igen ord som Pad/Tab/Platta och modellkoder som OnePlus OPD2304 (Pad Go), Samsung SM-T/SM-X och Lenovo TB.
const PLATT_RE = /pad|tab|platta|surf|\bopd\d{3,4}|\bsm-[tx]\d|\btb-?[a-z]?\d{3}|mediapad/i;
let ENHET_TYP = {}; try { ENHET_TYP = JSON.parse(localStorage.getItem('gkEnhetTyp') || '{}') || {}; } catch (e) {}
const gissaPlatta = id => { const p = typeof phone === 'function' ? phone(id) : null; return PLATT_RE.test([typeof phoneName === 'function' ? phoneName(id) : '', p && p.name, p && p.model, id].filter(Boolean).join(' ')); };
const arPlatta = id => ENHET_TYP[id] ? ENHET_TYP[id] === 'platta' : gissaPlatta(id);
window.enhetTyp = id => ENHET_TYP[id] || '';
window.enhetGissning = id => gissaPlatta(id) ? 'platta' : 'telefon';
window.setEnhetTyp = (id, v) => {
  if (v === 'platta' || v === 'telefon') ENHET_TYP[id] = v; else delete ENHET_TYP[id];
  try { localStorage.setItem('gkEnhetTyp', JSON.stringify(ENHET_TYP)); } catch (e) {}
  if (typeof render === 'function') render();
};
window.arPlatta = arPlatta;
const arPlattaNu = () => MOB ? arPlatta(MOB) : PDELAD;
window.mobIsPlatta = arPlattaNu;
/** Flikarna för vald enhet. Plattan med stil Android visar vanliga hemskärmen, då gäller telefonens flikar också. */
function flikar(t){
  if (!arPlattaNu()) return TABS.flatMap(x => x[2]);
  const v = (k) => (t && t[k] !== undefined ? t[k] : OPTIONAL_DEFAULTS[k]);
  const extra = v('plattStil') === 'android' ? TELEFON_IDS : (v('plattApparSida') === false ? ['lada'] : []);
  return [...PLATT_IDS, ...extra, ...GEMENSAMMA];
}
function forstaPlatta(){ const p = (typeof PHONES !== 'undefined' ? PHONES : []).find(x => arPlatta(x.id)); return p ? p.id : '__platta'; }
window.mobTab = t => {
  const old = TABS.find(x => x[0] === t), id = old ? old[2][0] : (GROUPS.some(g => g.id === t) ? t : (t === 'platta' ? PLATT_IDS[0] : 'tema'));
  // En plattflik när en telefon är vald: byt till plattan. En telefonflik när plattan är vald: byt till telefonerna.
  if (PLATT_IDS.includes(id) && !arPlattaNu()) setScope_(forstaPlatta());
  else if (TELEFON_IDS.includes(id) && arPlattaNu() && !flikar(own() || {}).includes(id)) setScope_('');
  TAB = id;
  if (typeof VIEW !== 'undefined' && VIEW !== 'mobil') { go('mobil'); return; }
  renderMobile();
};
function setScope_(v){ const fore = arPlattaNu(); PDELAD = v === '__platta'; MOB = PDELAD ? '' : v; LOOK = MOB; if (fore !== arPlattaNu()) TAB = arPlattaNu() ? PLATT_IDS[0] : 'tema'; }

const getK = (o, k) => k.split('.').reduce((x, p) => x == null ? undefined : x[p], o);
function setK(o, k, v){ const ps = k.split('.'); let x = o; for (let i = 0; i < ps.length - 1; i++) x = x[ps[i]] = x[ps[i]] || {}; if (v === undefined) delete x[ps[ps.length - 1]]; else x[ps[ps.length - 1]] = v; }

function withScope(fn){ const prev = LOOK; LOOK = MOB; try { return fn(); } finally { LOOK = prev; } }
function own(){ return withScope(() => lookTheme()); }
function inherited(){ return MOB ? SHARED.theme : null; }
function put(t){ withScope(() => setLookTheme(t)); render(); }

window.mobSet = (k, v) => {
  const t = clone(own()); if (!t) return;
  // Temabyte skickar bara themeId: appen har egna sparade värden per tema (appens tråd 2026-12-13).
  setK(t, k, v);
  put(t);
};
// Under dragning: uppdatera bara telefonen, inte hela sidan (annars tappar reglaget greppet).
window.mobLive = (k, v) => { const t = clone(own()); if (!t) return; setK(t, k, v); withScope(() => setLookTheme(t)); if (window.pvRefresh) window.pvRefresh(); if (window.pvTabletRefresh) window.pvTabletRefresh(); };
window.mobScopeId = () => MOB;
// Plattans förhandsvisning (tablet-preview.js): vilken flik som är öppen och vilka värden som gäller nu.
window.mobTabNow = () => TAB;
window.mobEffective = () => Object.assign({}, (MOB && SHARED && SHARED.theme) || {}, own() || {});
window.mobCsv = (k, x, on, order) => { const t = own() || {}; const set = new Set(String(getK(t, k) ?? OPTIONAL_DEFAULTS[k] ?? '').split(',').map(v => v.trim()).filter(Boolean)); if (on) set.add(x); else set.delete(x); mobSet(k, order.split(',').filter(v => set.has(v)).join(',')); };
// Tokens (vrmToken, tibberToken): skrivs bara i vald telefons eget tema. Tomt fält skickar ingenting.
const SECRET_RE = /^[^<>"`\\\s]{1,80}$/;
window.mobSecret = (k, v) => setTimeout(() => secretSet(k, v), 0);   // efter blur, så omritningen inte krockar
function secretSet(k, v){
  if (!MOB) return;
  if (v === null) { const t = clone(own()); if (!t) return; delete t[k]; put(t); toast('Nyckeln tas bort från telefonen när du trycker Spara'); return; }
  v = String(v || '').trim(); if (!v) return;
  if (!SECRET_RE.test(v)) { toast('Nyckeln får vara högst 80 tecken, utan mellanslag eller < > " ` \\'); return; }
  const t = clone(own()) || {}; t[k] = v; put(t); toast('Nyckeln skickas till telefonen när du trycker Spara');
}
// Väderplats: sök med Open-Meteos geokodning (samma källa som appen), spara plats + koordinater.
window.mobPlace = hit => { const t = clone(own()); if (!t) return; if (hit) { t.weatherPlace = hit.name; t.weatherLat = Math.round(hit.latitude * 100) / 100; t.weatherLon = Math.round(hit.longitude * 100) / 100; } else { delete t.weatherPlace; delete t.weatherLat; delete t.weatherLon; } put(t); };
window.mobPlaceSearch = () => {
  const q = (document.getElementById('mobPlaceQ') || {}).value || ''; const box = document.getElementById('mobPlaceHits'); if (!q.trim() || !box) return;
  box.textContent = 'Söker…';
  fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=sv&name=' + encodeURIComponent(q.trim())).then(r => r.json()).then(d => {
    const hits = d.results || []; window._mobHits = hits;
    box.innerHTML = hits.length ? hits.map((h, i) => `<button class="pill" onclick="mobPlace(window._mobHits[${i}])">${esc(h.name)}${h.admin1 ? ', ' + esc(h.admin1) : ''}${h.country_code && h.country_code !== 'SE' ? ' (' + esc(h.country_code) + ')' : ''}</button>`).join('') : 'Ingen plats hittades.';
  }).catch(() => { box.textContent = 'Kunde inte söka just nu.'; });
};
window.mobScope = v => { setScope_(v); renderLook(); renderMobile(); };
window.mobControl = on => {
  // Senast ändrad styr: börja med bara temats namn, inte en kopia av alla värden. Det man sedan ändrar här skickas.
  if (on) put(clone(own()) || { themeId: (inherited() || {}).themeId || (window.pvBaseThemeId && window.pvBaseThemeId()) || 'glas' });
  else put(null);
};

function field(it, t){
  const v = getK(t, it.k);
  const has = v !== undefined;
  // Kärnfält som webben inte satt: visa telefonens eget värde (från kopian) i stället för standard.
  const pu = window.pvBaseUi && window.pvBaseUi(), pk = it.k.replace('grid.', '');
  const cur = has ? v : (it.core ? (pu && pu[pk] !== undefined ? pu[pk] : getK(themeDefaults(t.themeId), it.k)) : OPTIONAL_DEFAULTS[it.k]);
  const arg = x => typeof x === 'string' ? `'${x}'` : x;
  const lbl = it.labelOn && (t[it.labelOn[0]] ?? OPTIONAL_DEFAULTS[it.labelOn[0]]) ? it.labelOn[1] : it.label;
  const phoneOpt = it.core ? '' : `<option value="__" ${has ? '' : 'selected'}>Telefonen bestämmer</option>`;
  const onSel = `mobSet('${it.k}', this.value==='__' ? undefined : ${it.num || it.type === 'num' ? 'Number(this.value)' : it.type === 'bool' ? "this.value==='1'" : 'this.value'})`;
  if (it.onlyIf && (t[it.onlyIf[0]] ?? OPTIONAL_DEFAULTS[it.onlyIf[0]]) !== it.onlyIf[1]) return '';
  if (it.lockDock && t.dockStyle && t.dockStyle !== 'ingen') return `<label><span class="lbl">${esc(lbl)}</span><span class="muted">Styrs av ${esc(it.lockDock)} under Docka, eftersom dockan har kort.</span></label>`;
  let ctl;
  switch (it.type) {
    case 'seg': ctl = `<div class="seg">${it.opts.map(([x, l]) => `<button class="${cur === x ? 'on' : ''}" onclick="mobSet('${it.k}', ${arg(x)})">${l}</button>`).join('')}</div>`; break;
    case 'accent': ctl = `<div class="swatches">${ACCENTS.map(([c, l]) => `<button class="sw ${cur === c ? 'on' : ''}" title="${l}" style="background:${c || 'conic-gradient(#5FD0C8,#B69CFF,#FF9E7A,#5FD0C8)'}" onclick="mobSet('accent', ${c ? `'${c}'` : 'null'})"></button>`).join('')}<input type="color" value="${cur || '#5FD0C8'}" style="width:34px;height:30px;padding:2px" oninput="mobLive('accent', this.value.toUpperCase())" onchange="mobSet('accent', this.value.toUpperCase())"></div>`; break;
    case 'range': if (it.time) { const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      ctl = `<div class="slider"><input type="range" min="${it.min}" max="${it.max}" step="${it.step}" value="${cur}" oninput="this.nextElementSibling.textContent=String(Math.floor(this.value/60)).padStart(2,'0')+':'+String(this.value%60).padStart(2,'0');mobLive('${it.k}', Number(this.value))" onchange="mobSet('${it.k}', Number(this.value))"><output>${hm(cur)}</output></div>`; break; }
      ctl = `<div class="slider"><input type="range" min="${it.min}" max="${it.max}" step="${it.step}" value="${cur}" oninput="this.nextElementSibling.textContent=this.value+'${it.unit}';mobLive('${it.k}', Number(this.value))" onchange="mobSet('${it.k}', Number(this.value))"><output>${cur}${it.unit}</output></div>`; break;
    case 'color': {
      const sw = (c, l) => `<button class="sw ${String(cur||'').toUpperCase() === String(c||'').toUpperCase() && has === !!c ? 'on' : ''}" title="${l}" style="background:${c || 'conic-gradient(#0D4A5A,#16181A,#0D4A5A)'}" onclick="mobSet('${it.k}', ${c ? `'${c}'` : 'undefined'})"></button>`;
      ctl = `<div class="swatches">${sw(null, 'Temats färg')}${it.opts.map(([c, l]) => sw(c, l)).join('')}<input type="color" value="${cur || '#0E1E24'}" style="width:34px;height:30px;padding:2px" oninput="mobLive('${it.k}', this.value.toUpperCase())" onchange="mobSet('${it.k}', this.value.toUpperCase())"></div>`;
      break;
    }
    case 'orange': {
      const fv = getK(t, it.follow) ?? (pu || {})[it.follow] ?? getK(t, 'transparency') ?? (pu || {}).transparency ?? 50, shown = has ? cur : fv;
      ctl = `<span class="row" style="justify-content:flex-start;margin-bottom:6px"><input type="checkbox" ${has ? 'checked' : ''} onchange="mobSet('${it.k}', this.checked ? ${fv} : undefined)"> Eget värde <span class="muted">(annars ${esc(it.followText.toLowerCase())})</span></span>
        <div class="slider"><input type="range" min="${it.min}" max="${it.max}" step="${it.step}" value="${shown}" ${has ? '' : 'disabled'} oninput="this.nextElementSibling.textContent=this.value+'${it.unit}';mobLive('${it.k}', Number(this.value))" onchange="mobSet('${it.k}', Number(this.value))"><output>${shown}${it.unit}</output></div>`;
      break;
    }
    case 'place': {
      const lat = getK(t, 'weatherLat') ?? 59.98, lon = getK(t, 'weatherLon') ?? 18.85;
      ctl = `<div class="row" style="justify-content:flex-start;gap:6px"><input id="mobPlaceQ" value="${esc(cur)}" style="flex:1;min-width:0" onkeydown="if(event.key==='Enter')mobPlaceSearch()"><button class="pill" onclick="mobPlaceSearch()">Sök</button>${has ? `<button class="pill" onclick="mobPlace(null)">Telefonen bestämmer</button>` : ''}</div>
        <div class="muted" style="margin-top:4px">${has ? '' : 'Telefonen bestämmer · '}${esc(cur)} (${Number(lat).toFixed(2)}, ${Number(lon).toFixed(2)})</div><div id="mobPlaceHits" class="row" style="justify-content:flex-start;flex-wrap:wrap;gap:6px;margin-top:6px"></div>`;
      break;
    }
    case 'text': ctl = `<div class="row" style="justify-content:flex-start;gap:6px"><input value="${has ? esc(cur) : ''}" ${it.maxLen ? `maxlength="${it.maxLen}"` : ''} placeholder="${esc(it.placeholder || '')}" style="flex:1;min-width:0" onchange="mobSet('${it.k}', this.value.trim() || undefined)"></div>`; break;
    case 'hue': {
      const P = [[0,'Blå'],[-25,'Turkos'],[-60,'Grön'],[60,'Indigo'],[80,'Lila'],[130,'Rosa'],[165,'Röd'],[-165,'Orange']];
      ctl = `<div class="swatches">${P.map(([h, l]) => `<button class="sw ${has && cur === h ? 'on' : ''}" title="${l}" style="background:linear-gradient(#0A3E53,#051C26);filter:hue-rotate(${h}deg)" onclick="mobSet('${it.k}', ${h})"></button>`).join('')}</div>
        <div class="slider" style="margin-top:6px"><input type="range" min="${it.min}" max="${it.max}" step="${it.step}" value="${cur}" oninput="this.nextElementSibling.textContent=this.value+'${it.unit}';mobLive('${it.k}', Number(this.value))" onchange="mobSet('${it.k}', Number(this.value))"><output>${cur}${it.unit}</output></div>`;
      break;
    }
    case 'csvset': {
      // Kommaseparerad lista (feedCollapsed): en kryssruta per nyckel. Orörd = telefonen bestämmer.
      const set = new Set(String(cur || '').split(',').map(x => x.trim()).filter(Boolean)), order = it.opts.map(o => o[0]);
      ctl = `<span class="row" style="justify-content:flex-start;gap:14px;flex-wrap:wrap">${it.opts.map(([x, l]) => `<label class="row" style="flex-direction:row;gap:6px"><input type="checkbox" ${set.has(x) ? 'checked' : ''} onchange="mobCsv('${it.k}', '${x}', this.checked, '${order.join(',')}')"> ${l}</label>`).join('')}${has ? `<button class="pill" onclick="mobSet('${it.k}', undefined)">Telefonen bestämmer</button>` : ''}</span>`;
      break;
    }
    case 'secret': {
      // Token: bara telefonens EGET tema, skickas bara när något skrivits in, värdet visas aldrig igen.
      const saved = MOB && typeof getK(own() || {}, it.k) === 'string';
      ctl = !MOB ? `<span class="muted">Välj en telefon under Gäller. Nyckeln sparas bara på den telefonen, aldrig för alla.</span>`
        : `<div class="row" style="justify-content:flex-start;gap:6px"><input type="password" autocomplete="new-password" maxlength="80" placeholder="${saved ? '•••••••• sparad, skriv in en ny för att byta' : 'klistra in token'}" style="flex:1;min-width:0" onchange="mobSecret('${it.k}', this.value)">${saved ? `<button class="pill" onclick="mobSecret('${it.k}', null)">Ta bort</button>` : ''}</div>`;
      break;
    }
    case 'num': ctl = `<input type="number" min="${it.min}" max="${it.max}" value="${cur}" style="width:80px" onchange="mobSet('${it.k}', Math.max(${it.min}, Math.min(${it.max}, Number(this.value) || ${cur})))">`; break;
    case 'sel': ctl = `<select onchange="${onSel}">${phoneOpt}${it.opts.map(([x, l]) => `<option value="${x}" ${(has || it.core) && String(cur) === String(x) ? 'selected' : ''}>${l}</option>`).join('')}</select>`; break;
    case 'bool':
      if (it.core) ctl = `<span class="row" style="justify-content:flex-start"><input type="checkbox" ${cur ? 'checked' : ''} onchange="mobSet('${it.k}', this.checked)"> På</span>`;
      else ctl = `<select onchange="${onSel}">${phoneOpt}<option value="1" ${has && cur ? 'selected' : ''}>På</option><option value="0" ${has && !cur ? 'selected' : ''}>Av</option></select>`;
      if (it.test) ctl += `<button class="pill" style="margin-top:6px;align-self:flex-start" onclick="event.preventDefault();window.${it.test} && window.${it.test}()">Testa</button>`;
      if (it.strength) { const s = getK(t, it.strength) ?? (pu || {})[it.strength] ?? OPTIONAL_DEFAULTS[it.strength] ?? 40; ctl += `<div class="slider" style="margin-top:6px"><input type="range" min="0" max="100" step="5" value="${s}" ${cur ? '' : 'disabled'} oninput="this.nextElementSibling.textContent=this.value+' %';mobLive('${it.strength}', Number(this.value))" onchange="mobSet('${it.strength}', Number(this.value))"><output>${s} %</output></div>`; }
      break;
  }
  return `<label><span class="lbl">${esc(lbl)}${it.hint ? ` <span style="text-transform:none;letter-spacing:0;font-weight:400;color:var(--dim)">· ${esc(it.hint)}</span>` : ''}</span>${ctl}</label>`;
}

function renderMobile(){
  const sec = document.querySelector('section[data-view="mobil"]'); if (!sec || !SHARED) return;
  if (MOB && !PHONES.some(p => p.id === MOB)) MOB = '';
  const platt = arPlattaNu(), namn = platt ? 'plattan' : 'telefonen';
  const t0 = own();
  const opt = p => `<option value="${esc(p.id)}" ${p.id === MOB ? 'selected' : ''}>${esc(phoneName(p.id))}</option>`;
  const tel = PHONES.filter(p => !arPlatta(p.id)), pl = PHONES.filter(p => arPlatta(p.id));
  const scope = `<div class="scopebar"><span class="lbl">Enhet</span><select onchange="mobScope(this.value)">
      <optgroup label="Telefoner"><option value="" ${!MOB && !PDELAD ? 'selected' : ''}>Alla telefoner (delat)</option>${tel.map(opt).join('')}</optgroup>
      <optgroup label="Plattor"><option value="__platta" ${!MOB && PDELAD ? 'selected' : ''}>Alla plattor (delat)</option>${pl.map(opt).join('')}</optgroup></select>
    <span class="muted">${MOB ? `Gäller bara ${esc(phoneName(MOB))} och går före det delade.` : platt ? 'Delat: plattinställningarna används bara av enheter som visar plattpanelen. De gemensamma gäller alla enheter.' : 'Gäller alla enheter som inte har egna inställningar.'}</span></div>`;
  let head;
  if (MOB) head = `<label class="row" style="margin-bottom:16px"><input type="checkbox" ${t0 ? 'checked' : ''} onchange="mobControl(this.checked)"> Egna inställningar för ${esc(phoneName(MOB))}</label>`;
  else head = `<div class="row" style="margin-bottom:16px"><div class="seg"><button class="${t0 ? '' : 'on'}" onclick="mobControl(false)">Enheten bestämmer</button><button class="${t0 ? 'on' : ''}" onclick="mobControl(true)">Styr från webben</button></div></div>`;
  let body;
  if (!t0) body = `<div class="card"><p class="muted" style="margin:0">${MOB ? `Följer ${SHARED.theme ? 'de delade inställningarna' : 'enhetens egna val'}.` : `Inställningarna ändras bara på ${namn}.`} Slå på ovan för att styra dem härifrån.</p></div>`;
  else {
    // Bara det webben faktiskt satt räknas som satt; resten visar telefonens värden (senast ändrad styr).
    const t = Object.assign(clone(t0), { grid: Object.assign({}, t0.grid || {}) });
    // Valfria fält ska inte fyllas i med standardvärden: läs dem från t0.
    GROUPS.forEach(g => g.items.forEach(it => { if (it.k && !it.core) setK(t, it.k, getK(t0, it.k)); }));
    const groups = flikar(t0).map(id => GROUPS.find(g => g.id === id)).filter(Boolean);
    const g = groups.find(x => x.id === TAB) || groups[0]; TAB = g.id;
    const knapp = x => `<button class="${x.id === g.id ? 'on' : ''}" onclick="mobTab('${x.id}')">${x.title}</button>`;
    const egna = groups.filter(x => !GEMENSAMMA.includes(x.id)), gem = groups.filter(x => GEMENSAMMA.includes(x.id));
    body = `<div class="card pv-big mob-big"><div class="pv-ptabs">${egna.map(knapp).join('')}<span class="mob-skiljare">Alla enheter</span>${gem.map(knapp).join('')}</div>
      <div class="setgrid pv-ptbody">${g.items.map(it => it.sub ? `<div class="full mob-sub">${esc(it.sub)}</div>` : field(it, t)).join('')}</div>${g.note ? `<p class="muted" style="margin:14px 0 0">${g.note}</p>` : ''}</div>`;
  }
  if (!sec.querySelector('.mob-body')) {
    sec.innerHTML = `<div class="mob-top"></div><div class="pv-wrap live"><div class="pv-slot"></div><div class="pv-right"><div class="mob-body"></div><div id="mobWall" class="grid2"></div></div></div>`;
    // Bakgrundsbild och bilderna i Drive (från den gamla Utseende-sidan) hamnar här, så allt finns på ett ställe.
    ['wallpaper', 'thumbs'].forEach(id => { const el = document.getElementById(id); const card = el && el.closest('.card'); if (card) document.getElementById('mobWall').appendChild(card); });
  }
  sec.querySelector('.mob-top').innerHTML = `<div class="pagehead"><h1>Betatest</h1></div>${scope}${head}
    <p class="muted" style="margin:-4px 0 18px">Välj enhet ovan. ${platt ? 'Plattan' : 'Telefonen'} visar ändringarna direkt, och flikarna visar bara det som finns på ${namn}. Flikarna efter "Alla enheter" är launcherns gemensamma inställningar. Tryck Spara uppe till höger, så hämtar ${namn} inställningarna vid nästa synk. ${platt ? 'Korten på varje sida ändras på plattan (pennan).' : '"Enheten bestämmer" betyder att telefonens eget val ligger kvar.'}</p>`;
  sec.querySelector('.mob-body').innerHTML = body;
  document.getElementById('mobWall').classList.toggle('hidden', platt || (!!t0 && TAB !== 'bakgrund'));
  if (window.pvRefresh) window.pvRefresh();
  if (window.pvTabletRefresh) window.pvTabletRefresh();
}
window.renderMobile = renderMobile;

// Den gamla Utseende-sidan är ihopslagen med den här.
// Utseende, Telefon, Tablet mode och den gamla Betatest-sidan är nu samma sida.
(function () { const og = window.go; window.go = v => {
  if (v === 'platta' && !arPlattaNu()) setScope_(forstaPlatta());
  const ny = ['utseende', 'platta', 'preview'].includes(v) ? 'mobil' : v;
  og(ny); if (ny === 'mobil' && typeof SHARED !== 'undefined' && SHARED) renderMobile(); }; })();

// Utseendes temakort pekar hit, så att temat bara redigeras på ett ställe.
window.renderTheme = function () {
  const el = document.getElementById('theme'); if (!el) return;
  const t = LOOK ? phonePref(LOOK, 'theme') : SHARED && SHARED.theme;
  el.innerHTML = `<p class="muted" style="margin-top:-6px">${t ? `Tema ${esc(({ grafit:'Grafit', jessi:'Jessis tema' })[t.themeId] || 'Glas')} styrs från webben.` : 'Telefonen bestämmer temat.'} Tema, färger, lådan, rutnät och animationer ställs in under Betatest.</p>
    <button class="pill" onclick="mobScope(LOOK);go('mobil')">Öppna Betatest →</button>`;
};
if (typeof SHARED !== "undefined" && SHARED) { renderMobile(); window.renderTheme(); }
})();
