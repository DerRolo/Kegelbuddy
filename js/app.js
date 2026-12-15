// KegelBuddy – Hauptprogramm (Navigation, Seiten, Daten). Reines JavaScript ohne Build-Schritt.
import { t, getLang, setLang, plural } from './i18n.js';
import { icon, IC, GAME_ICON_KEYS, KEY_EMOJI, gameIconKey, groupIconKey } from './icons.js';
import { esc, $, openOverlay, openMenu, closeAndThen, confirmDialog, alertDialog, promptDialog, toast, removeWithUndo, enableSwipe, closeAllOverlays, hasOverlay } from './ui.js';
import { getTheme, setTheme } from './theme.js';
import { SEED_GAMES, SEED_ICONS } from './seed-games.js';

const APP_VERSION = 'v0.15';
const STORE_KEY = 'kegelbuddy_v1';
const DEV_KEY = 'kegelbuddy_dev';
const { groups: SOUND_GROUPS, sounds: BUILTIN_SOUNDS } = window.KB_SOUNDS;
const DEFAULT_CATS = ['Teamspiele', 'Gegeneinander', 'Schnelle Spiele', 'Geschicklichkeit / Strategie'];

let db = { categories: DEFAULT_CATS.map((n, i) => ({ id: 'c' + i, name: n })), games: [], sounds: [], seeded: [], patches: [] };
let drawPool = [], drawn = [], drawLast = null, drawCat = '', drawNames = 'all', drawMeta = '', rolls = [], rollLast = null, rollMeta = '', bingoHtml = '', playing = [];
let gameQuery = '', gameCat = '', gameNamesOnly = false, zTab = 'draw', soloMode = true, storageFull = false;
let appInfo = null;

const uid = () => Math.random().toString(36).slice(2, 10);
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignorieren */ } } };

// ================================================================ Daten
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) { const x = JSON.parse(raw); db = { categories: x.categories || [], games: x.games || [], sounds: x.sounds || [], seeded: x.seeded || [], patches: x.patches || [] }; }
  } catch (e) { console.warn(e); }
}
function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); storageFull = false; return true; }
  catch (e) { storageFull = true; toast(t('Speicher voll – bitte sichern'), { ms: 6000 }); return false; }
}
const catName = id => (db.categories.find(c => c.id === id) || {}).name || t('Unbekannt');
const gameById = id => db.games.find(g => g.id === id);
function ensureCat(name) { let c = db.categories.find(x => x.name.toLowerCase() === name.toLowerCase()); if (!c) { c = { id: uid(), name }; db.categories.push(c); } return c.id; }

function seedGames() {
  db.seeded = db.seeded || []; db.patches = db.patches || []; let ch = false;
  if (!db.patches.includes('names-v0.06')) { ['s_login_team', 's_tannenbaum'].forEach(id => { const g = gameById(id); if (g) g.names = 'no'; }); db.patches.push('names-v0.06'); ch = true; }
  if (!db.patches.includes('fuchs-v0.07')) { const s = SEED_GAMES.find(x => x.id === 's_fuchsjagd'), g = gameById('s_fuchsjagd'); if (g && s) { g.desc = s.desc; g.rules = s.rules; } db.patches.push('fuchs-v0.07'); ch = true; }
  if (!db.patches.includes('bingo-merge-v0.09')) { db.games = db.games.filter(g => g.id !== 's_bingo_gemeinsam' && g.id !== 's_bingo_eigen'); db.patches.push('bingo-merge-v0.09'); ch = true; }
  SEED_GAMES.forEach(s => {
    if (db.seeded.includes(s.id)) { const g = gameById(s.id); if (g && !g.rules && s.rules) { g.desc = s.desc; g.rules = s.rules; g.categories = s.cats.map(ensureCat); ch = true; } return; }
    db.seeded.push(s.id);
    if (!db.games.some(g => g.id === s.id)) db.games.push({ id: s.id, name: s.name, desc: s.desc, rules: s.rules, categories: s.cats.map(ensureCat), names: s.names, duration: '', icon: SEED_ICONS[s.id] || '' });
    ch = true;
  });
  SEED_GAMES.forEach(s => { const g = gameById(s.id); if (g && !g.icon && SEED_ICONS[s.id]) { g.icon = SEED_ICONS[s.id]; ch = true; } });
  if (ch) persist();
}

// ================================================================ Navigation
const TAB_OF = { start: 'start', games: 'games', gameDetail: 'games', gameEdit: 'games', zufall: 'zufall', sounds: 'sounds', online: 'online', more: 'more', settings: 'more', categories: 'more', backup: 'more', about: 'more', dev: 'more' };
const TABS = [['start', 'home', 'Start'], ['games', 'book', 'Spiele'], ['zufall', 'dice', 'Zufall'], ['sounds', 'speaker', 'Sounds'], ['online', 'users', 'Online'], ['more', 'grid', 'Mehr']];
let cur = { page: 'start', params: {}, seq: 0 }, seqCounter = 0;
const scrollMap = new Map();

function go(page, params = {}, { replace = false } = {}) {
  scrollMap.set(cur.seq, window.scrollY);
  const state = { page, params, seq: ++seqCounter };
  if (replace) history.replaceState(state, ''); else history.pushState(state, '');
  renderPage(state, 0);
}
function goTab(tab) {
  if (TAB_OF[cur.page] === tab && ['start', 'games', 'zufall', 'sounds', 'online', 'more'].includes(cur.page)) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (TAB_OF[cur.page] === tab) { go(tab); return; }
  go(tab);
}
const back = () => history.back();
window.addEventListener('popstate', ev => {
  const s = ev.state;
  if (!s || !s.page || s.seq === cur.seq) return;       // nur ein Fenster wurde geschlossen
  renderPage(s, scrollMap.get(s.seq) || 0);
});

function renderPage(state, scroll) {
  cur = state;
  const def = PAGES[state.page] || PAGES.start;
  const out = def(state.params || {});
  $('app').innerHTML = out.html;
  renderTabbar();
  if (out.after) out.after();
  window.scrollTo(0, scroll || 0);
}
function rerender() { const y = window.scrollY; renderPage(cur, y); }

function renderTabbar() {
  const active = TAB_OF[cur.page];
  $('tabbar').innerHTML = '<div class="tabbar-in">' + TABS.map(([id, ic, label]) =>
    `<button class="tab" data-tab="${id}"${id === active ? ' aria-current="page"' : ''}><span class="pillbg">${icon(ic, { sw: id === active ? 2.1 : 1.75 })}</span><span class="lbl">${esc(t(label))}</span></button>`).join('') + '</div>';
}

// ---------------------------------------------------------------- Seitenkopf
function head({ title, sub = '', back: hasBack = false, info = true, menu = true, brand = false }) {
  return `<header class="page-head">${hasBack ? `<button class="icon-btn" data-act="back" aria-label="${esc(t('Zurück'))}">${icon('back')}</button>` : ''}
    <div class="title${brand ? ' brand' : ''}">${brand ? 'Kegel<b>Buddy</b>' : esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>
    ${info ? `<button class="icon-btn" data-act="info" aria-label="${esc(t('Hilfe zu dieser Seite'))}">${icon('info')}</button>` : ''}
    ${menu ? `<button class="icon-btn" data-act="menu" aria-label="${esc(t('Menü'))}">${icon('dots_v')}</button>` : ''}</header>`;
}
const INFO = {
  start: 'Dein Werkzeugkasten für den Kegelabend: Spiele nachschlagen, zufällig ziehen, würfeln und passende Sounds abfeuern. Deine Daten bleiben lokal in diesem Gerät. Nutze unter Mehr → Teilen & Sichern den Export als Sicherung.',
  games: 'Anleitungen und Regeln – keine Spielergebnisse oder Spielstände. Tippe ein Spiel an, um alle Regeln zu lesen. Wische ein Spiel nach links oder nutze die drei Punkte, um es zu löschen. Gelöschtes lässt sich direkt zurückholen.',
  zufall: 'Spiele werden ohne Zurücklegen gezogen: Ein bereits gezogenes Spiel kommt in dieser Runde nicht erneut. Bei Zahlen sind „Von“ und „Bis“ jeweils eingeschlossen. Das Bingo-Feld mischt die Zahlen 1–9 in ein 3×3-Feld; für ein gemeinsames Feld „1“ wählen, sonst eins pro Spieler.',
  sounds: 'Mitgelieferte Sounds in Gruppen, dazu eigene Audiodateien. Eigene Dateien bleiben auf diesem Gerät gespeichert. Im Sound-Mix werden mehrere Sounds gleichzeitig abgespielt.',
  online: 'Mehrere Geräte, ein gemeinsamer Spielstand: Der Host erstellt eine Runde, die anderen treten per Code oder Link bei. Ohne Einrichtung bleibt die App rein lokal.',
  more: 'Einstellungen, Kategorien, Sicherung und Informationen zur App.',
  settings: 'Sprache und Design der App.',
  categories: 'Kategorien sind frei erweiterbar. Ein Spiel kann mehreren Kategorien zugeordnet sein.',
  backup: 'Ein Link enthält nur Spiele und Kategorien, keine Sounds. Eigene Sounds lassen sich nur über die Datei weitergeben. Beim Import wählst du aus, was übernommen wird; vorhandene Spiele werden nur auf Wunsch überschrieben.',
  about: 'Version, Update-Suche und Hinweise zu dieser App.',
  gameDetail: 'Alle Angaben zu diesem Spiel.',
  gameEdit: 'Name und Regeln sind frei wählbar. Das Bild wird in Listen und beim Ziehen angezeigt.',
  dev: 'Zusätzliche Verwaltungs- und Diagnosefunktionen. Änderungen können Auswirkungen auf die gesamte App haben.',
};
function appMenuItems() {
  return ['-',
    { icon: 'gear', label: t('Einstellungen'), onClick: () => go('settings') },
    { icon: 'download', label: t('Alles als Datei sichern'), onClick: () => exportFile() },
    { icon: 'info', label: t('Über KegelBuddy'), onClick: () => go('about') }];
}
let pageMenu = () => [];
function openPageMenu() { openMenu(pageMenu().concat(appMenuItems()).filter((x, i, a) => !(x === '-' && (i === 0 || a[i - 1] === '-'))), t('Menü')); }
function openInfo() {
  const msg = INFO[cur.page];
  openOverlay(`<h2>${esc(t('Hilfe'))}</h2><p style="color:var(--text)">${esc(t(msg || INFO.start))}</p><div class="actions"><button class="btn primary" data-close>${esc(t('Verstanden'))}</button></div>`, { label: t('Hilfe') })
    .el.addEventListener('click', e => { if (e.target.closest('[data-close]')) history.back(); });
}

// ================================================================ Seiten
const PAGES = {};

// ---------------------------------------------------------------- Start
PAGES.start = () => {
  pageMenu = () => [];
  const tiles = [['shuffle', 'Spiel ziehen', () => openZufall('draw')], ['dice', 'Würfeln', () => openZufall('numbers')], ['plus', 'Spiel anlegen', () => go('gameEdit', {})], ['speaker', 'Soundboard', () => goTab('sounds')], ['users', 'Multiplayer', () => goTab('online')], ['download', 'Alles sichern', () => exportFile()]];
  startTiles = tiles;
  return { html: head({ title: 'KegelBuddy', brand: true, sub: t('Dein Werkzeugkasten für den Kegelabend'), back: false }) + `<main class="page">
    <div class="grid three">
      <div class="stat">${icon('book')}<span class="muted">${esc(t('Spiele'))}</span><b>${db.games.length}</b></div>
      <div class="stat">${icon('tag')}<span class="muted">${esc(t('Kategorien'))}</span><b>${db.categories.length}</b></div>
      <div class="stat">${icon('speaker')}<span class="muted">${esc(t('Sounds'))}</span><b>${BUILTIN_SOUNDS.length + db.sounds.length}</b></div>
    </div>
    <div class="panel" style="margin-top:16px"><h2>${esc(t('Schnellzugriff'))}</h2><div class="tiles">${tiles.map((x, i) => `<button class="tile" data-act="tile" data-i="${i}">${icon(x[0], { size: 28 })}<span>${esc(t(x[1]))}</span></button>`).join('')}</div></div>
  </main>` };
};
let startTiles = [];
function openZufall(tab) { zTab = tab; goTab('zufall'); if (cur.page === 'zufall') rerender(); }

// ---------------------------------------------------------------- Spiele
function filteredGames() {
  const q = gameQuery.toLowerCase();
  return db.games.filter(g => (!q || (g.name + ' ' + (g.desc || '') + ' ' + (g.rules || '')).toLowerCase().includes(q)) && (!gameCat || (g.categories || []).includes(gameCat)) && (!gameNamesOnly || g.names === 'yes'));
}
function gameRow(g) {
  const sub = (g.categories || []).map(catName).join(' · ') || t('Ohne Kategorie');
  return `<div class="swipe" data-id="${esc(g.id)}"><div class="swipe-bg">${icon('trash', { size: 28 })}</div>
    <div class="swipe-fg"><div class="item" data-act="openGame" data-id="${esc(g.id)}"><div class="lead">${icon(gameIconKey(g), { size: 26 })}</div>
    <div class="body"><div class="name">${esc(g.name)}</div><div class="sub">${esc(sub)}</div></div>
    <button class="icon-btn" data-act="gameMenu" data-id="${esc(g.id)}" aria-label="${esc(t('Aktionen'))}">${icon('dots_h')}</button></div></div></div>`;
}
function gameListHtml() {
  const list = filteredGames();
  return list.length ? `<div class="list" id="gameSwipe">${list.map(gameRow).join('')}</div>` : `<div class="empty">${esc(t('Keine passenden Spiele vorhanden. Lege dein erstes Spiel an.'))}</div>`;
}
function wireGameList() { const el = $('gameSwipe'); if (el) swipeGuard = enableSwipe(el, id => deleteGame(id)); }
let swipeGuard = () => false;

PAGES.games = () => {
  pageMenu = () => [{ icon: 'link', label: t('Alle Spiele als Link teilen'), onClick: () => shareGames() }, { icon: 'plus', label: t('Spiel anlegen'), onClick: () => go('gameEdit', {}) }];
  return { html: head({ title: t('Spiele') }) + `<main class="page">
    <button class="btn primary hero" data-act="newGame">${icon('plus')}${esc(t('Spiel anlegen'))}</button>
    <div style="height:14px"></div>
    <label class="hidden" for="gameSearch">${esc(t('Suche'))}</label><input id="gameSearch" type="search" placeholder="${esc(t('Spielname oder Text suchen …'))}" value="${esc(gameQuery)}">
    <div class="hscroll" id="catChips" style="margin-top:10px">${catChipsHtml()}</div>
    <div id="gameList">${gameListHtml()}</div></main>`, after: wireGameList };
};
function catChipsHtml() {
  return `<button class="chip" data-act="catFilter" data-id="" aria-pressed="${!gameCat}">${esc(t('Alle'))}</button>` +
    db.categories.map(c => `<button class="chip" data-act="catFilter" data-id="${esc(c.id)}" aria-pressed="${gameCat === c.id}">${esc(c.name)}</button>`).join('') +
    `<button class="chip" data-act="namesFilter" aria-pressed="${gameNamesOnly}">${icon('users', { size: 18 })}${esc(t('Mit Namensliste'))}</button>`;
}
function refreshGameList() { const l = $('gameList'); if (l) { l.innerHTML = gameListHtml(); wireGameList(); } const c = $('catChips'); if (c) c.innerHTML = catChipsHtml(); }

PAGES.gameDetail = ({ id }) => {
  const g = gameById(id);
  if (!g) return { html: head({ title: t('Spiel'), back: true, menu: false }) + `<main class="page"><div class="empty">${esc(t('Dieses Spiel gibt es nicht mehr.'))}</div></main>` };
  pageMenu = () => [{ icon: 'edit', label: t('Bearbeiten'), onClick: () => go('gameEdit', { id }) }, { icon: 'link', label: t('Als Link teilen'), onClick: () => shareGames([id]) }, { icon: 'file', label: t('Als Datei teilen'), onClick: () => exportFile([id]) }, '-', { icon: 'trash', label: t('Löschen'), danger: true, onClick: () => { deleteGame(id); history.back(); } }];
  return { html: head({ title: g.name, back: true }) + `<main class="page">
    <div class="panel"><div class="row"><div class="item" style="padding:0;cursor:default;min-height:0"><div class="lead">${icon(gameIconKey(g), { size: 28 })}</div></div>
      <div class="pills" style="margin:0">${(g.categories || []).map(c => `<span class="pill">${esc(catName(c))}</span>`).join('')}<span class="pill">${esc(g.names === 'yes' ? t('Mit Namensliste') : t('Ohne Namensliste'))}</span>${g.duration ? `<span class="pill">${esc(t(g.duration))}</span>` : ''}</div></div>
      ${g.desc ? `<p style="margin-top:14px;color:var(--text)">${esc(g.desc)}</p>` : ''}</div>
    ${g.rules ? `<div class="panel"><h2>${esc(t('Regeln / Ablauf'))}</h2><div class="rules">${esc(g.rules)}</div></div>` : ''}
    <button class="btn primary hero" data-act="editGame" data-id="${esc(g.id)}">${icon('edit')}${esc(t('Bearbeiten'))}</button></main>` };
};

PAGES.gameEdit = ({ id }) => {
  const g = id ? gameById(id) : null;
  pageMenu = () => [];
  editIcon = g ? (g.iconKey && IC[g.iconKey] ? g.iconKey : (g.icon ? gameIconKey(g) : '')) : '';
  const checks = db.categories.map(c => `<label class="checkline"><input type="checkbox" value="${esc(c.id)}" ${g && (g.categories || []).includes(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('') || `<span class="muted">${esc(t('Noch keine Kategorien vorhanden.'))}</span>`;
  return { html: head({ title: g ? t('Spiel bearbeiten') : t('Neues Spiel'), back: true, menu: false }) + `<main class="page"><div class="panel">
    <div id="editErr"></div>
    <label for="gName">${esc(t('Spielname'))}</label><input id="gName" maxlength="120" placeholder="${esc(t('z. B. Fuchsjagd'))}" value="${esc(g ? g.name : '')}">
    <label for="gDesc">${esc(t('Beschreibung'))}</label><textarea id="gDesc" placeholder="${esc(t('Worum geht es bei dem Spiel?'))}">${esc(g ? g.desc || '' : '')}</textarea>
    <label for="gRules">${esc(t('Spielregeln / Ablauf'))}</label><textarea id="gRules" style="min-height:200px" placeholder="${esc(t('Regeln Schritt für Schritt erklären …'))}">${esc(g ? g.rules || '' : '')}</textarea>
    <label>${esc(t('Bild'))}</label><div class="iconpicker" id="iconPicker">${iconPickerHtml()}</div>
    <label>${esc(t('Kategorien'))}</label><div id="gameCategoryChecks">${checks}</div>
    <label for="gNames">${esc(t('Namensliste'))}</label><select id="gNames"><option value="yes" ${!g || g.names === 'yes' ? 'selected' : ''}>${esc(t('Wird verwendet'))}</option><option value="no" ${g && g.names === 'no' ? 'selected' : ''}>${esc(t('Nicht erforderlich'))}</option></select>
    <label for="gDuration">${esc(t('Spieldauer (optional)'))}</label><select id="gDuration">${[['', 'Nicht festgelegt'], ['Kurz', 'Kurz'], ['Mittel', 'Mittel'], ['Lang', 'Lang']].map(([v, l]) => `<option value="${v}" ${g && (g.duration || '') === v ? 'selected' : ''}>${esc(t(l))}</option>`).join('')}</select>
    <div class="actions"><button class="btn primary hero" data-act="saveGame" data-id="${esc(id || '')}">${icon('check')}${esc(t('Speichern'))}</button></div></div></main>` };
};
let editIcon = '';
function iconPickerHtml() {
  return `<button type="button" class="iconbtn" data-act="pickIcon" data-key="" aria-pressed="${!editIcon}" title="${esc(t('Kein Bild'))}">${icon('x')}</button>` +
    GAME_ICON_KEYS.map(k => `<button type="button" class="iconbtn" data-act="pickIcon" data-key="${k}" aria-pressed="${editIcon === k}">${icon(k, { size: 26 })}</button>`).join('');
}

// ---------------------------------------------------------------- Zufall
PAGES.zufall = () => {
  pageMenu = () => [];
  const seg = `<div class="seg" role="tablist">${[['draw', 'Spiel ziehen'], ['numbers', 'Zahlen'], ['bingo', 'Bingo']].map(([k, l]) => `<button role="tab" data-act="zTab" data-k="${k}" aria-selected="${zTab === k}">${esc(t(l))}</button>`).join('')}</div>`;
  const body = zTab === 'draw' ? drawHtml() : zTab === 'numbers' ? numbersHtml() : bingoViewHtml();
  return { html: head({ title: t('Zufall') }) + `<main class="page">${seg}${body}</main>` };
};
function catOptions(sel) { return `<option value="">${esc(t('Alle Kategorien'))}</option>` + db.categories.map(c => `<option value="${esc(c.id)}" ${sel === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join(''); }
function drawHtml() {
  const g = drawLast ? gameById(drawLast) : null;
  return `<div class="panel">
    <label for="drawCategory">${esc(t('Kategorie'))}</label><select id="drawCategory">${catOptions(drawCat)}</select>
    <label for="drawNames">${esc(t('Namensliste'))}</label><select id="drawNames">${[['all', 'Beliebig'], ['yes', 'Mit Namensliste'], ['no', 'Ohne Namensliste']].map(([v, l]) => `<option value="${v}" ${drawNames === v ? 'selected' : ''}>${esc(t(l))}</option>`).join('')}</select>
    <div class="actions"><button class="btn" data-act="startDraw">${icon('refresh')}${esc(t('Lostopf neu füllen'))}</button></div>
    <div class="big-number" id="drawResult">${g ? `<span class="item" style="padding:0;cursor:default;min-height:0"><span class="lead" style="width:72px;height:72px">${icon(gameIconKey(g), { size: 40 })}</span></span><span>${esc(g.name)}</span>` : icon('shuffle', { cls: 'xl' })}</div>
    <div style="text-align:center"><div id="drawMeta" class="muted">${esc(drawMeta || t('Filter auswählen und Lostopf füllen.'))}</div></div>
    <div class="actions" style="justify-content:center">${g ? `<button class="btn" data-act="openGame" data-id="${esc(g.id)}">${icon('book')}${esc(t('Regeln ansehen'))}</button>` : ''}</div>
    <button class="btn primary hero" data-act="drawGame" style="margin-top:12px">${icon('shuffle')}${esc(t('Nächstes Spiel ziehen'))}</button>
    <div class="row between" style="margin-top:18px"><b>${esc(t('Verbleibend'))}: ${drawPool.length}</b><span class="muted">${esc(plural(drawn.length, '{n} bereits gezogen', '{n} bereits gezogen'))}</span></div>
    <div class="pills">${drawn.map(id => { const x = gameById(id); return `<span class="pill">${esc(x ? x.name : t('Gelöscht'))}</span>`; }).join('')}</div></div>`;
}
function startDraw() {
  drawPool = db.games.filter(g => (!drawCat || (g.categories || []).includes(drawCat)) && (drawNames === 'all' || g.names === drawNames)).map(g => g.id);
  drawn = []; drawLast = null;
  drawMeta = drawPool.length ? t('Lostopf ist bereit.') : t('Keine Spiele passen zu diesen Filtern.');
  rerender();
}
function drawGame() {
  if (!drawPool.length && !drawn.length) { drawPool = db.games.filter(g => (!drawCat || (g.categories || []).includes(drawCat)) && (drawNames === 'all' || g.names === drawNames)).map(g => g.id); }
  if (!drawPool.length) { drawMeta = t('Lostopf leer. Bitte eine neue Runde starten oder Filter ändern.'); rerender(); return; }
  const idx = Math.floor(Math.random() * drawPool.length), id = drawPool.splice(idx, 1)[0], g = gameById(id);
  drawn.push(id); drawLast = id;
  drawMeta = [(g ? g.categories || [] : []).map(catName).join(' · '), g && g.names === 'yes' ? t('Mit Namensliste') : t('Ohne Namensliste')].filter(Boolean).join(' | ');
  rerender();
}
function numbersHtml() {
  const v = k => esc(String(numState[k]));
  return `<div class="panel"><div class="grid three">
    <div><label for="rFrom">${esc(t('Von'))}</label><input id="rFrom" type="number" step="1" value="${v('from')}"></div>
    <div><label for="rTo">${esc(t('Bis'))}</label><input id="rTo" type="number" step="1" value="${v('to')}"></div>
    <div><label for="rCount">${esc(t('Anzahl'))}</label><input id="rCount" type="number" min="1" max="50" step="1" value="${v('count')}"></div></div>
    <label class="checkline"><input type="checkbox" id="rUnique" ${numState.unique ? 'checked' : ''}> ${esc(t('Keine doppelten Zahlen innerhalb eines Wurfs'))}</label>
    <div class="hscroll">${[[1, 6, 'W6'], [1, 20, 'W20'], [1, 100, 'W100'], [1, 9, 'Kegel 1–9']].map(([a, b, l]) => `<button class="chip" data-act="range" data-a="${a}" data-b="${b}">${esc(t(l))}</button>`).join('')}</div>
    <div class="big-number${rollLast && rollLast.length > 1 ? ' multi' : ''}" id="rResult">${rollLast ? esc(rollLast.join(' · ')) : icon('dice', { cls: 'xl' })}</div>
    <div style="text-align:center"><div class="muted">${esc(rollMeta || t('Bereich wählen und würfeln.'))}</div></div>
    <button class="btn primary hero" data-act="roll" style="margin-top:12px">${icon('dice')}${esc(t('Würfeln'))}</button>
    <div class="row between" style="margin-top:18px"><b>${esc(t('Verlauf'))}</b><button class="btn ghost" data-act="clearRolls">${icon('broom')}${esc(t('Verlauf leeren'))}</button></div>
    <div class="pills">${rolls.length ? rolls.map(r => `<span class="pill">[${esc(r.range)}] ${esc(r.res.join(', '))}</span>`).join('') : `<span class="muted">${esc(t('Noch keine Würfe.'))}</span>`}</div></div>`;
}
const numState = { from: 1, to: 6, count: 1, unique: false };
function readNum() {
  numState.from = $('rFrom').value; numState.to = $('rTo').value; numState.count = $('rCount').value; numState.unique = $('rUnique').checked;
}
const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
function rollDice() {
  readNum();
  const a = parseInt(numState.from, 10), b = parseInt(numState.to, 10); let n = parseInt(numState.count, 10);
  if (!Number.isFinite(a) || !Number.isFinite(b)) { toast(t('Bitte gültige Ganzzahlen für „Von“ und „Bis“ eingeben.')); return; }
  if (!Number.isFinite(n) || n < 1) n = 1; n = Math.min(n, 50); numState.count = n;
  const lo = Math.min(a, b), hi = Math.max(a, b), range = hi - lo + 1, unique = numState.unique;
  if (unique && n > range) { toast(t('Ohne Doppelte sind höchstens {n} Würfe möglich.', { n: range })); return; }
  const res = [];
  if (unique) { const pool = Array.from({ length: range }, (_, i) => lo + i); for (let i = 0; i < n; i++) res.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); }
  else for (let i = 0; i < n; i++) res.push(randInt(lo, hi));
  rollLast = res; rollMeta = `${t('Bereich')} ${lo}–${hi}${n > 1 ? ` · ${t('Summe')} ${res.reduce((s, x) => s + x, 0)}` : ''}`;
  rolls.unshift({ range: `${lo}–${hi}`, res }); rolls = rolls.slice(0, 30);
  rerender();
}
function bingoViewHtml() {
  return `<div class="panel"><label for="bCount">${esc(t('Anzahl Felder'))}</label><input id="bCount" type="number" min="1" max="12" step="1" value="${bingoCount}">
    <button class="btn primary hero" data-act="bingo" style="margin-top:14px">${icon('grid')}${esc(t('Feld erzeugen'))}</button><div>${bingoHtml}</div></div>`;
}
let bingoCount = 1;
function makeBingo() {
  let n = parseInt($('bCount').value, 10); if (!Number.isFinite(n) || n < 1) n = 1; n = Math.min(n, 12); bingoCount = n;
  let html = '';
  for (let k = 0; k < n; k++) { const a = [1, 2, 3, 4, 5, 6, 7, 8, 9]; for (let i = 8; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } html += `<div class="bingo">${a.map(x => `<div>${x}</div>`).join('')}</div>`; }
  bingoHtml = html; rerender();
}

// ---------------------------------------------------------------- Sounds
const allSounds = () => BUILTIN_SOUNDS.map(s => ({ ...s, builtin: true })).concat(db.sounds.map(s => ({ ...s, group: s.group || 'Eigene Sounds' })));
function soundGroups() { const names = SOUND_GROUPS.map(g => g.name); db.sounds.forEach(s => { const n = s.group || 'Eigene Sounds'; if (!names.includes(n)) names.push(n); }); return names; }
const groupIcon = n => groupIconKey((SOUND_GROUPS.find(g => g.name === n) || {}).icon || '📁');
const groupLabel = n => (SOUND_GROUPS.some(g => g.name === n) || n === 'Eigene Sounds') ? t(n) : n;

PAGES.sounds = () => {
  pageMenu = () => [{ icon: 'plus', label: t('Sound hinzufügen'), onClick: addSoundSheet }, { icon: 'play', label: t('Sound-Mix'), onClick: mixSheet }];
  const all = allSounds(), groups = soundGroups().filter(n => all.some(s => s.group === n));
  const body = groups.map(n => { const list = all.filter(s => s.group === n);
    return `<div class="sgroup"><h3>${icon(groupIcon(n), { size: 24 })}<span>${esc(groupLabel(n))}</span> <span class="muted">${list.length}</span></h3><div class="soundgrid">${list.map(s =>
      `<div class="soundcell"><button class="soundbtn${playingIds().includes(s.id) ? ' on' : ''}" data-act="play" data-id="${esc(s.id)}">${icon(playingIds().includes(s.id) ? 'stop' : 'play', { size: 26 })}<span>${esc(s.name)}</span></button>${s.builtin ? '' : `<button class="more" data-act="soundMenu" data-id="${esc(s.id)}" aria-label="${esc(t('Aktionen'))}">${icon('dots_h', { size: 22 })}</button>`}</div>`).join('')}</div></div>`; }).join('');
  return { html: head({ title: t('Sounds'), sub: t('{n} Sounds in {g} Gruppen', { n: all.length, g: groups.length }) }) + `<main class="page">
    <div class="stopbar"><button class="btn${playing.length ? ' active' : ''}" id="stopBtn" data-act="stop">${icon('stop')}<span>${esc(playing.length ? t('Stopp ({n})', { n: playing.length }) : t('Stopp'))}</span></button>
    <label class="checkline"><input type="checkbox" id="soloMode" ${soloMode ? 'checked' : ''}> ${esc(t('Neuer Sound beendet den vorherigen'))}</label></div>
    <div class="actions" style="margin:0 0 6px"><button class="btn" data-act="addSound">${icon('plus')}${esc(t('Sound hinzufügen'))}</button><button class="btn" data-act="mix">${icon('play')}${esc(t('Sound-Mix'))}</button></div>
    ${body || `<div class="empty">${esc(t('Noch keine Sounds vorhanden.'))}</div>`}</main>` };
};
const playingIds = () => playing.map(a => a._id);
function playSound(id, mix) {
  const s = BUILTIN_SOUNDS.find(x => x.id === id) || db.sounds.find(x => x.id === id); if (!s) return;
  if (playingIds().includes(id) && !mix) { stopAll(); return; }
  if (!mix && soloMode) stopAll();
  const a = new Audio(s.data); a._id = id; playing.push(a);
  const done = () => { playing = playing.filter(x => x !== a); refreshPlaying(); };
  a.addEventListener('ended', done); a.addEventListener('error', done);
  a.play().then(refreshPlaying).catch(() => { done(); toast(t('Audio konnte nicht abgespielt werden.')); });
}
function stopAll() { playing.forEach(a => { try { a.pause(); a.currentTime = 0; } catch (e) { /* ignorieren */ } }); playing = []; refreshPlaying(); }
function refreshPlaying() {
  if (cur.page !== 'sounds') return;
  const b = $('stopBtn'); if (b) { b.classList.toggle('active', playing.length > 0); b.querySelector('span').textContent = playing.length ? t('Stopp ({n})', { n: playing.length }) : t('Stopp'); }
  document.querySelectorAll('.soundbtn').forEach(el => { const on = playingIds().includes(el.dataset.id); el.classList.toggle('on', on); el.querySelector('svg').outerHTML = icon(on ? 'stop' : 'play', { size: 26 }); });
}
function groupOptions(sel) {
  const names = soundGroups(); if (!names.includes('Eigene Sounds')) names.push('Eigene Sounds');
  return names.map(n => `<option value="${esc(n)}" ${n === sel ? 'selected' : ''}>${esc(groupLabel(n))}</option>`).join('') + `<option value="__new">${esc(t('Neue Gruppe …'))}</option>`;
}
function addSoundSheet() {
  const ctl = openOverlay(`<h2>${esc(t('Sound hinzufügen'))}</h2>
    <label for="sName">${esc(t('Name'))}</label><input id="sName" maxlength="80" placeholder="${esc(t('z. B. Wah wah waaaah'))}">
    <label for="sFile">${esc(t('Audiodatei'))}</label><input id="sFile" type="file" accept="audio/*">
    <label for="sGroup">${esc(t('Gruppe'))}</label><select id="sGroup">${groupOptions('Eigene Sounds')}</select>
    <div id="sErr"></div><div class="actions"><button class="btn primary" data-s="save">${esc(t('Sound speichern'))}</button><button class="btn" data-s="cancel">${esc(t('Abbrechen'))}</button></div>`, { label: t('Sound hinzufügen') });
  ctl.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    if (b.dataset.s === 'cancel') { ctl.close(); return; }
    const name = $('sName').value.trim(), file = $('sFile').files[0];
    if (!name || !file) { $('sErr').innerHTML = `<div class="notice err">${esc(t('Bitte Namen und Audiodatei auswählen.'))}</div>`; return; }
    let group = $('sGroup').value;
    if (group === '__new') { group = await promptDialog({ title: t('Neue Gruppe'), label: t('Name der neuen Gruppe') }); if (!group) return; }
    const reader = new FileReader();
    reader.onload = () => { db.sounds.push({ id: uid(), name, type: file.type, data: reader.result, group }); persist(); ctl.close(); setTimeout(() => { if (cur.page === 'sounds') rerender(); toast(t('Sound gespeichert.')); }, 60); };
    reader.readAsDataURL(file);
  });
}
function mixSheet() {
  const all = allSounds(), groups = soundGroups().filter(n => all.some(s => s.group === n));
  const ctl = openOverlay(`<h2>${esc(t('Sound-Mix'))}</h2><p>${esc(t('Wähle mehrere Sounds aus. Sie werden gleichzeitig abgespielt.'))}</p>${groups.map(n => `<div class="sgroup"><b>${esc(groupLabel(n))}</b><div class="mixgroup">${all.filter(s => s.group === n).map(s => `<label class="checkline"><input type="checkbox" value="${esc(s.id)}"> ${esc(s.name)}</label>`).join('')}</div></div>`).join('')}
    <div class="actions"><button class="btn primary" data-s="play">${icon('play')}${esc(t('Mix abspielen'))}</button></div>`, { label: t('Sound-Mix') });
  ctl.el.addEventListener('click', e => {
    if (!e.target.closest('[data-s="play"]')) return;
    const ids = [...ctl.el.querySelectorAll('input:checked')].map(x => x.value);
    if (!ids.length) { toast(t('Bitte mindestens einen Sound auswählen.')); return; }
    ctl.close(); setTimeout(() => { stopAll(); ids.forEach(id => playSound(id, true)); }, 80);
  });
}
function soundMenu(id) {
  const s = db.sounds.find(x => x.id === id); if (!s) return;
  openMenu([{ icon: 'folder', label: t('In andere Gruppe verschieben'), onClick: () => moveSound(id) }, '-', { icon: 'trash', label: t('Entfernen'), danger: true, onClick: () => deleteSound(id) }], s.name);
}
async function moveSound(id) {
  const s = db.sounds.find(x => x.id === id); if (!s) return;
  const n = await promptDialog({ title: t('In welche Gruppe verschieben?'), label: t('Bestehenden oder neuen Namen eingeben. Gruppen: {list}', { list: soundGroups().map(groupLabel).join(', ') }), value: s.group || 'Eigene Sounds' });
  if (n) { s.group = n; persist(); rerender(); }
}
function deleteSound(id) {
  const i = db.sounds.findIndex(x => x.id === id); if (i < 0) return; const s = db.sounds[i];
  removeWithUndo(t('Sound „{name}“ entfernt', { name: s.name }), () => { db.sounds.splice(i, 1); persist(); if (cur.page === 'sounds') rerender(); }, () => { db.sounds.splice(Math.min(i, db.sounds.length), 0, s); persist(); if (cur.page === 'sounds') rerender(); });
}

// ---------------------------------------------------------------- Online (Multiplayer-Modul füllt #mpRoot)
PAGES.online = () => { pageMenu = () => []; return { html: head({ title: t('Multiplayer') }) + '<main class="page"><div id="mpRoot"></div></main>', after: () => { if (window.KBMP) window.KBMP.onShow(); } }; };

// ---------------------------------------------------------------- Mehr
let devTaps = 0, devTimer = null;
const devOn = () => ls.get(DEV_KEY) === '1';
PAGES.more = () => {
  pageMenu = () => [];
  const tiles = [['gear', t('Einstellungen'), t('Sprache und Design'), 'settings'], ['tag', t('Kategorien'), t('{n} Kategorien', { n: db.categories.length }), 'categories'], ['share', t('Teilen & Sichern'), t('Link, Datei, Import'), 'backup'], ['info', t('Über KegelBuddy'), APP_VERSION, 'about']];
  if (devOn()) tiles.push(['gear', t('Entwickler'), t('Diagnose'), 'dev']);
  return { html: head({ title: t('Mehr') }) + `<main class="page"><div class="tiles">${tiles.map(x => `<button class="tile" data-act="goPage" data-p="${x[3]}">${icon(x[0], { size: 28 })}<span>${esc(x[1])}</span><small>${esc(x[2])}</small></button>`).join('')}</div>
    <p class="muted" style="text-align:center;margin-top:22px" data-act="verTap">KegelBuddy ${esc(APP_VERSION)}</p></main>` };
};
PAGES.settings = () => {
  pageMenu = () => [];
  const th = getTheme(), lg = getLang();
  return { html: head({ title: t('Einstellungen'), back: true, menu: false }) + `<main class="page"><div class="panel"><h2>${icon('globe')} ${esc(t('Sprache'))}</h2>
    <div class="seg" style="margin:0">${[['de', 'Deutsch'], ['en', 'English']].map(([k, l]) => `<button data-act="lang" data-k="${k}" aria-selected="${lg === k}">${l}</button>`).join('')}</div></div>
    <div class="panel"><h2>${icon('moon')} ${esc(t('Design'))}</h2>
    <div class="seg" style="margin:0">${[['system', 'System'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([k, l]) => `<button data-act="theme" data-k="${k}" aria-selected="${th === k}">${esc(t(l))}</button>`).join('')}</div></div></main>` };
};
PAGES.categories = () => {
  pageMenu = () => [];
  const rows = db.categories.map(c => `<div class="swipe" data-id="${esc(c.id)}"><div class="swipe-bg">${icon('trash', { size: 28 })}</div><div class="swipe-fg"><div class="item" data-act="renameCat" data-id="${esc(c.id)}"><div class="lead">${icon('tag', { size: 24 })}</div><div class="body"><div class="name">${esc(c.name)}</div><div class="sub">${esc(t('{n} Spiele', { n: db.games.filter(g => (g.categories || []).includes(c.id)).length }))}</div></div>
    <button class="icon-btn" data-act="catMenu" data-id="${esc(c.id)}" aria-label="${esc(t('Aktionen'))}">${icon('dots_h')}</button></div></div></div>`).join('');
  return { html: head({ title: t('Kategorien'), back: true, menu: false }) + `<main class="page"><div class="panel"><label for="newCategory" style="margin-top:0">${esc(t('Neue Kategorie'))}</label>
    <div class="field-row"><input id="newCategory" maxlength="60" placeholder="${esc(t('Neue Kategorie …'))}"><button class="btn primary" data-act="addCat" style="flex:none">${icon('plus')}${esc(t('Hinzufügen'))}</button></div></div>
    ${rows ? `<div class="list" id="catSwipe">${rows}</div>` : `<div class="empty">${esc(t('Noch keine Kategorien angelegt.'))}</div>`}</main>`, after: () => { const el = $('catSwipe'); if (el) swipeGuard = enableSwipe(el, id => deleteCategory(id)); } };
};
PAGES.backup = () => {
  pageMenu = () => [];
  return { html: head({ title: t('Teilen & Sichern'), back: true, menu: false }) + `<main class="page"><div class="panel">
    <button class="btn primary hero" data-act="shareAll">${icon('link')}${esc(t('Alle Spiele & Kategorien als Link teilen'))}</button>
    <div style="height:10px"></div>
    <button class="btn hero" data-act="exportAll">${icon('download')}${esc(t('Alles als Datei sichern (inkl. eigener Sounds)'))}</button>
    <div style="height:10px"></div>
    <label class="btn hero" for="importFile" style="cursor:pointer">${icon('upload')}${esc(t('Import aus Datei'))}</label><input type="file" id="importFile" accept=".json,application/json" class="hidden"></div></main>` };
};
PAGES.about = () => {
  pageMenu = () => [];
  const info = appInfo ? `<p>${esc(t('Build {code} · {name}', { code: appInfo.buildCode, name: appInfo.buildName }))}</p>` : '';
  return { html: head({ title: t('Über KegelBuddy'), back: true, menu: false }) + `<main class="page"><div class="panel"><h2>KegelBuddy ${esc(APP_VERSION)}</h2>${info}
    <p style="color:var(--text)">${esc(t('Dein Werkzeugkasten für den Kegelabend. Alle Daten bleiben auf diesem Gerät, außer du nutzt den Multiplayer.'))}</p>
    <div class="actions"><button class="btn primary" data-act="update">${icon('refresh')}${esc(t('Nach Update suchen'))}</button></div></div>
    <div class="panel"><h3>${esc(t('Icons'))}</h3><p style="margin-top:6px">${esc(t('Eigene Strichgrafiken, mitgeliefert mit der App.'))}</p></div></main>` };
};
PAGES.dev = () => {
  pageMenu = () => [];
  const info = JSON.stringify({ version: APP_VERSION, categories: db.categories.length, games: db.games.length, sounds: db.sounds.length, storageKey: STORE_KEY, language: getLang(), theme: getTheme() }, null, 2);
  return { html: head({ title: t('Entwickler'), back: true, menu: false }) + `<main class="page"><div class="panel"><div class="notice">${esc(t('Erweiterte Funktionen. Änderungen können Auswirkungen auf die gesamte App haben.'))}</div>
    <h3 style="margin-top:14px">${esc(t('Datenübersicht'))}</h3><pre class="muted">${esc(info)}</pre>
    <div class="actions"><button class="btn" data-act="validate">${esc(t('Daten prüfen'))}</button><button class="btn danger" data-act="resetAll">${icon('trash')}${esc(t('Alle lokalen Daten löschen'))}</button><button class="btn" data-act="devOff">${esc(t('Entwicklermodus ausschalten'))}</button></div><p id="devMessage" class="muted" style="margin-top:12px"></p></div></main>` };
};

// ================================================================ Aktionen
function newGameAction() { go('gameEdit', {}); }
function saveGame(id) {
  const name = $('gName').value.trim();
  if (!name) { $('editErr').innerHTML = `<div class="notice err">${esc(t('Bitte einen Spielnamen eingeben.'))}</div>`; $('gName').focus(); return; }
  const categories = [...$('gameCategoryChecks').querySelectorAll('input:checked')].map(x => x.value);
  const old = id ? gameById(id) : null;
  const game = { ...(old || {}), id: id || uid(), name, desc: $('gDesc').value.trim(), rules: $('gRules').value.trim(), categories, names: $('gNames').value, duration: $('gDuration').value };
  if (editIcon) { game.iconKey = editIcon; game.icon = KEY_EMOJI[editIcon] || ''; } else { game.iconKey = ''; game.icon = ''; }
  const i = db.games.findIndex(g => g.id === game.id);
  if (i >= 0) db.games[i] = game; else db.games.push(game);
  persist(); toast(t('Gespeichert.'));
  if (id) history.back(); else { history.replaceState({ page: 'gameDetail', params: { id: game.id }, seq: ++seqCounter }, ''); renderPage(history.state, 0); }
}
function deleteGame(id) {
  const i = db.games.findIndex(g => g.id === id); if (i < 0) return; const g = db.games[i];
  removeWithUndo(t('Spiel „{name}“ gelöscht', { name: g.name }), () => { db.games.splice(i, 1); persist(); if (cur.page === 'games') refreshGameList(); }, () => { db.games.splice(Math.min(i, db.games.length), 0, g); persist(); if (cur.page === 'games') refreshGameList(); });
}
function gameMenu(id) {
  const g = gameById(id); if (!g) return;
  openMenu([{ icon: 'book', label: t('Regeln lesen'), onClick: () => go('gameDetail', { id }) }, { icon: 'link', label: t('Als Link teilen'), onClick: () => shareGames([id]) }, { icon: 'file', label: t('Als Datei teilen'), onClick: () => exportFile([id]) }, { icon: 'edit', label: t('Bearbeiten'), onClick: () => go('gameEdit', { id }) }, '-', { icon: 'trash', label: t('Löschen'), danger: true, onClick: () => deleteGame(id) }], g.name);
}
async function addCategory() {
  const name = $('newCategory').value.trim(); if (!name) return;
  if (db.categories.some(c => c.name.toLowerCase() === name.toLowerCase())) { toast(t('Diese Kategorie gibt es bereits.')); return; }
  db.categories.push({ id: uid(), name }); persist(); rerender();
}
async function renameCategory(id) {
  const c = db.categories.find(x => x.id === id); if (!c) return;
  const n = await promptDialog({ title: t('Kategorie umbenennen'), label: t('Neuer Kategoriename'), value: c.name });
  if (!n) return;
  if (db.categories.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) { toast(t('Name bereits vorhanden.')); return; }
  c.name = n; persist(); rerender();
}
function deleteCategory(id) {
  const c = db.categories.find(x => x.id === id); if (!c) return;
  const ci = db.categories.indexOf(c), affected = db.games.filter(g => (g.categories || []).includes(id)).map(g => g.id);
  removeWithUndo(t('Kategorie „{name}“ gelöscht', { name: c.name }), () => {
    db.categories.splice(ci, 1); db.games.forEach(g => { g.categories = (g.categories || []).filter(x => x !== id); }); persist(); if (cur.page === 'categories') rerender();
  }, () => {
    db.categories.splice(Math.min(ci, db.categories.length), 0, c); affected.forEach(gid => { const g = gameById(gid); if (g && !(g.categories || []).includes(id)) g.categories = (g.categories || []).concat([id]); }); persist(); if (cur.page === 'categories') rerender();
  });
}
function catMenu(id) {
  const c = db.categories.find(x => x.id === id); if (!c) return;
  openMenu([{ icon: 'edit', label: t('Umbenennen'), onClick: () => renameCategory(id) }, '-', { icon: 'trash', label: t('Löschen'), danger: true, onClick: () => deleteCategory(id) }], c.name);
}

// ---------------------------------------------------------------- Teilen / Export / Import (Format unverändert, iconKey ergänzt)
const EXPORT_FORMAT = 'kegelbuddy-export';
const b64u = { enc(bytes) { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, dec(x) { x = x.replace(/-/g, '+').replace(/_/g, '/'); while (x.length % 4) x += '='; return Uint8Array.from(atob(x), c => c.charCodeAt(0)); } };
async function packLink(payload) { const raw = new TextEncoder().encode(JSON.stringify(payload)); if (typeof CompressionStream !== 'undefined') { const out = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw')); return 'z' + b64u.enc(new Uint8Array(await new Response(out).arrayBuffer())); } return 'r' + b64u.enc(raw); }
async function unpackLink(x) { const bytes = b64u.dec(x.slice(1)); let raw = bytes; if (x[0] === 'z') { const out = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); raw = new Uint8Array(await new Response(out).arrayBuffer()); } return JSON.parse(new TextDecoder().decode(raw)); }
const cleanId = v => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v)) ? v : uid();
const str = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
const gameToExport = g => ({ id: g.id, name: g.name, desc: g.desc || '', rules: g.rules || '', cats: (g.categories || []).map(catName), names: g.names, duration: g.duration || '', icon: g.icon || '', iconKey: g.iconKey || '' });
function buildPayload(games, withCats, withSounds) { const p = { format: EXPORT_FORMAT, version: APP_VERSION, games: games.map(gameToExport) }; if (withCats) p.categories = db.categories.map(c => c.name); if (withSounds) p.sounds = db.sounds; return p; }
function normalizeImport(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.games)) return null;
  let games, cats;
  if (x.format === EXPORT_FORMAT) { games = x.games.map(g => ({ ...g, cats: Array.isArray(g && g.cats) ? g.cats : [] })); cats = Array.isArray(x.categories) ? x.categories : []; }
  else if (Array.isArray(x.categories)) { const map = {}; x.categories.forEach(c => { if (c && c.id) map[c.id] = c.name; }); games = x.games.map(g => ({ ...g, cats: ((g && g.categories) || []).map(id => map[id]).filter(Boolean) })); cats = x.categories.map(c => c && c.name); }
  else return null;
  const out = { games: [], categories: [], sounds: [] };
  games.forEach(g => { if (!g || typeof g.name !== 'string' || !g.name.trim()) return; out.games.push({ id: cleanId(g.id), name: str(g.name, 120).trim(), desc: str(g.desc, 5000), rules: str(g.rules, 20000), cats: g.cats.filter(c => typeof c === 'string' && c.trim()).map(c => str(c, 60).trim()).slice(0, 20), names: g.names === 'no' ? 'no' : 'yes', duration: ['Kurz', 'Mittel', 'Lang'].includes(g.duration) ? g.duration : '', icon: str(g.icon, 8), iconKey: IC[g.iconKey] ? g.iconKey : '' }); });
  out.categories = cats.filter(c => typeof c === 'string' && c.trim()).map(c => str(c, 60).trim()).slice(0, 100);
  if (Array.isArray(x.sounds)) x.sounds.forEach(s => { if (s && typeof s.name === 'string' && typeof s.data === 'string' && /^data:audio\//.test(s.data)) out.sounds.push({ id: cleanId(s.id), name: str(s.name, 80), type: str(s.type, 40), data: s.data, group: str(s.group, 60).trim() || 'Eigene Sounds' }); });
  return out;
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }
const slug = x => x.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '') || 'spiel';
async function shareGames(ids) {
  const all = !ids, games = all ? db.games : db.games.filter(g => ids.includes(g.id));
  if (!games.length) { toast(t('Keine Spiele zum Teilen vorhanden.')); return; }
  const code = await packLink(buildPayload(games, all, false)), url = location.href.split('#')[0] + '#i=' + code;
  if (location.protocol === 'file:') await alertDialog(t('Hinweis'), t('Du hast die App als lokale Datei geöffnet. Der Link funktioniert für andere erst, wenn die App im Internet veröffentlicht ist (z. B. GitHub Pages).'));
  if (url.length > 8000 && !(await confirmDialog({ title: t('Link sehr lang'), message: t('Dieser Link ist sehr lang ({n} Zeichen) und wird in manchen Apps abgeschnitten. Besser „Alles als Datei sichern“ nutzen.', { n: url.length }), confirmLabel: t('Trotzdem teilen') }))) return;
  const title = games.length === 1 ? games[0].name : 'KegelBuddy Spiele';
  if (navigator.share) { try { await navigator.share({ title: 'KegelBuddy: ' + title, text: games.length === 1 ? t('KegelBuddy – Spiel „{name}“. Link öffnen zum Importieren:', { name: title }) : t('KegelBuddy – {n} Spiele. Link öffnen zum Importieren:', { n: games.length }), url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast(t('Link kopiert. Jetzt z. B. in WhatsApp einfügen.')); }
  catch (e) { await promptDialog({ title: t('Link zum Kopieren'), value: url, okLabel: t('OK') }); }
}
async function exportFile(ids) {
  const full = !ids, games = full ? db.games : db.games.filter(g => ids.includes(g.id));
  if (!games.length) { toast(t('Keine Spiele zum Exportieren vorhanden.')); return; }
  const blob = new Blob([JSON.stringify(buildPayload(games, full, full))], { type: 'application/json' }), date = new Date().toISOString().slice(0, 10);
  const fn = full ? `kegelbuddy-komplett-${date}.json` : games.length === 1 ? `kegelbuddy-${slug(games[0].name)}.json` : `kegelbuddy-spiele-${date}.json`;
  if (!full && navigator.canShare) { const file = new File([blob], fn, { type: 'application/json' }); if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'KegelBuddy: ' + games[0].name }); return; } catch (e) { if (e.name === 'AbortError') return; } } }
  download(blob, fn); toast(t('Datei gespeichert: {name}', { name: fn }));
}
let pendingImport = null;
const findTarget = g => db.games.find(x => x.id === g.id) || db.games.find(x => x.name.toLowerCase() === g.name.toLowerCase());
const sameGame = (a, g) => a.name === g.name && (a.desc || '') === g.desc && (a.rules || '') === g.rules && a.names === g.names && (a.icon || '') === g.icon && (a.duration || '') === g.duration && (a.categories || []).map(catName).sort().join('|') === [...g.cats].sort().join('|');
function showImport(n, label) {
  pendingImport = n;
  const rows = n.games.map((g, i) => { const tg = findTarget(g), same = tg && sameGame(tg, g), st = !tg ? t('neu') : same ? t('identisch') : t('vorhanden – nur überschreiben, wenn angekreuzt'); return `<label class="checkline"><input type="checkbox" data-g="${i}" ${!tg ? 'checked' : ''} ${same ? 'disabled' : ''}> <span>${icon(gameIconKey(g), { size: 20 })} ${esc(g.name)}</span> <span class="pill">${esc(st)}</span></label>`; }).join('');
  const srows = n.sounds.map((s, i) => { const ex = db.sounds.some(x => x.id === s.id); return `<label class="checkline"><input type="checkbox" data-s="${i}" ${ex ? 'disabled' : 'checked'}> <span>${icon('speaker', { size: 20 })} ${esc(s.name)} <span class="muted">(${esc(s.group)})</span></span> <span class="pill">${ex ? t('identisch') : t('neu')}</span></label>`; }).join('');
  const ctl = openOverlay(`<h2>${esc(t('Import'))}</h2><p>${esc(label)}</p>${n.games.length ? `<h3>${esc(t('Spiele ({n})', { n: n.games.length }))}</h3>${rows}` : ''}${n.sounds.length ? `<h3>${esc(t('Eigene Sounds ({n})', { n: n.sounds.length }))}</h3>${srows}` : ''}${n.categories.length ? `<p>${esc(t('Enthält {n} Kategorien, die bei Bedarf angelegt werden.', { n: n.categories.length }))}</p>` : ''}
    <div class="actions"><button class="btn primary" data-s="apply">${esc(t('Importieren'))}</button><button class="btn" data-s="cancel">${esc(t('Abbrechen'))}</button></div>`, { center: true, label: t('Import'), onClose: () => { pendingImport = null; } });
  ctl.el.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b || (b.dataset.s !== 'apply' && b.dataset.s !== 'cancel')) return; if (b.dataset.s === 'cancel') { ctl.close(); return; } applyImport(ctl); });
}
function applyImport(ctl) {
  const n = pendingImport; if (!n) return; let added = 0, replaced = 0, snd = 0;
  ctl.el.querySelectorAll('input[data-g]:checked').forEach(cb => { const g = n.games[+cb.dataset.g], tg = findTarget(g), cats = g.cats.map(ensureCat);
    if (tg) { Object.assign(tg, { name: g.name, desc: g.desc, rules: g.rules, names: g.names, duration: g.duration, icon: g.icon, iconKey: g.iconKey, categories: cats }); replaced++; }
    else { db.games.push({ id: g.id, name: g.name, desc: g.desc, rules: g.rules, categories: cats, names: g.names, duration: g.duration, icon: g.icon, iconKey: g.iconKey }); added++; } });
  ctl.el.querySelectorAll('input[data-s]:checked').forEach(cb => { const s = n.sounds[+cb.dataset.s]; if (!db.sounds.some(x => x.id === s.id)) { db.sounds.push(s); snd++; } });
  if (added + replaced + snd) n.categories.forEach(ensureCat);
  const ok = persist(); ctl.close();
  setTimeout(() => { goTab('games'); if (cur.page === 'games') rerender(); toast(t('Import fertig: {a} Spiel(e) neu, {r} überschrieben, {s} Sound(s) neu.', { a: added, r: replaced, s: snd }) + (ok ? '' : ' ' + t('Speicher voll – nicht alles konnte gespeichert werden.')), { ms: 6000 }); }, 80);
}
function importFile(e) { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const r = new FileReader(); r.onload = () => { try { const n = normalizeImport(JSON.parse(r.result)); if (!n) throw 0; showImport(n, t('Datei: {name}', { name: f.name })); } catch (err) { alertDialog(t('Import nicht möglich'), t('Die Datei ist kein gültiger KegelBuddy-Export.')); } }; r.readAsText(f); }
async function handleHash() {
  const m = location.hash.match(/^#i=(.+)$/); if (!m) return;
  history.replaceState(history.state, '', location.pathname + location.search);
  try { const n = normalizeImport(await unpackLink(m[1])); if (!n || !n.games.length) throw 0; showImport(n, t('Geteilter Link – wähle aus, was übernommen werden soll.')); }
  catch (e) { alertDialog(t('Link nicht lesbar'), t('Der Link konnte nicht gelesen werden. Wurde er vollständig kopiert?')); }
}
window.addEventListener('hashchange', handleHash);

// ---------------------------------------------------------------- Update-Suche (APK: GitHub-Releases; Web: Service Worker)
async function loadAppInfo() { const native = Boolean(window.Capacitor) || (location.protocol === 'https:' && location.hostname === 'localhost'); if (!native) return; try { const r = await fetch('app-info.json', { cache: 'no-store' }); if (r.ok) appInfo = await r.json(); } catch (e) { appInfo = null; } }
async function checkUpdate() {
  if (!appInfo || !appInfo.repo) {
    try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) { /* ignorieren */ }
    const go = await confirmDialog({ title: t('Web-App'), message: t('Die Web-App aktualisiert sich selbst. Mit „Neu laden“ holst du die neueste Version sofort.'), confirmLabel: t('Neu laden') });
    if (go) location.reload(); return;
  }
  try {
    const r = await fetch(`https://api.github.com/repos/${appInfo.repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(r.status);
    const rel = await r.json(), m = /Build-Code:\s*(\d+)/i.exec(rel.body || ''), code = m ? +m[1] : 0;
    if (code > Number(appInfo.buildCode)) {
      const apk = (rel.assets || []).find(a => /\.apk$/i.test(a.name));
      const ok = await confirmDialog({ title: t('Update verfügbar'), message: `${rel.name || rel.tag_name}\n\n${(rel.body || '').replace(/Build-Code:\s*\d+/i, '').trim().slice(0, 800)}`, confirmLabel: t('Herunterladen') });
      if (ok && apk) window.open(apk.browser_download_url, '_blank');
    } else toast(t('Du hast die neueste Version.'));
  } catch (e) { toast(t('Update-Suche nicht möglich. Bitte später erneut versuchen.')); }
}

// ================================================================ Ereignisse
const ACT = {
  back, info: openInfo, menu: openPageMenu,
  tile: d => startTiles[+d.i][2](),
  newGame: newGameAction,
  openGame: d => { if (!swipeGuard(window.__lastClick)) go('gameDetail', { id: d.id }); },
  gameMenu: d => gameMenu(d.id), editGame: d => go('gameEdit', { id: d.id }),
  catFilter: d => { gameCat = d.id; refreshGameList(); }, namesFilter: () => { gameNamesOnly = !gameNamesOnly; refreshGameList(); },
  pickIcon: d => { editIcon = d.key; $('iconPicker').innerHTML = iconPickerHtml(); },
  saveGame: d => saveGame(d.id),
  zTab: d => { zTab = d.k; rerender(); },
  startDraw, drawGame, roll: rollDice, clearRolls: () => { rolls = []; rollLast = null; rollMeta = ''; rerender(); }, bingo: makeBingo,
  range: d => { numState.from = d.a; numState.to = d.b; readCount(); rerender(); },
  play: d => playSound(d.id), stop: stopAll, addSound: addSoundSheet, mix: mixSheet, soundMenu: d => soundMenu(d.id),
  goPage: d => go(d.p),
  verTap: () => { devTaps++; clearTimeout(devTimer); devTimer = setTimeout(() => { devTaps = 0; }, 2500); if (devTaps >= 7) { devTaps = 0; ls.set(DEV_KEY, devOn() ? '0' : '1'); toast(devOn() ? t('Entwicklermodus ist an.') : t('Entwicklermodus ist aus.')); rerender(); } },
  lang: d => { setLang(d.k); rerender(); renderTabbar(); }, theme: d => { setTheme(d.k); rerender(); },
  addCat: addCategory, renameCat: d => { if (!swipeGuard(window.__lastClick)) renameCategory(d.id); }, catMenu: d => catMenu(d.id),
  shareAll: () => shareGames(), exportAll: () => exportFile(), update: checkUpdate,
  validate: () => { const bad = db.games.filter(g => !g.name || !Array.isArray(g.categories) || g.categories.some(c => !db.categories.some(x => x.id === c))); $('devMessage').textContent = bad.length ? t('{n} Spiel(e) mit fehlenden oder ungültigen Angaben gefunden.', { n: bad.length }) : t('Datenprüfung abgeschlossen: keine Zuordnungsfehler gefunden.'); },
  devOff: () => { ls.set(DEV_KEY, '0'); history.back(); },
  resetAll: async () => {
    if (!(await confirmDialog({ title: t('Alle lokalen Daten löschen?'), message: t('Alle Spiele, Kategorien und Sounds auf diesem Gerät werden entfernt. Du kannst es direkt danach noch rückgängig machen.'), confirmLabel: t('Alles löschen'), danger: true }))) return;
    const snapshot = JSON.parse(JSON.stringify(db));
    removeWithUndo(t('Alle lokalen Daten gelöscht'), () => { db = { categories: [], games: [], sounds: [], seeded: snapshot.seeded, patches: snapshot.patches }; drawPool = []; drawn = []; persist(); if (cur.page === 'dev') rerender(); }, () => { db = snapshot; persist(); if (cur.page === 'dev') rerender(); });
  },
};
function readCount() { numState.count = $('rCount') ? $('rCount').value : numState.count; numState.unique = $('rUnique') ? $('rUnique').checked : numState.unique; }

document.addEventListener('click', e => {
  window.__lastClick = e;
  const tab = e.target.closest('.tab'); if (tab) { goTab(tab.dataset.tab); return; }
  const el = e.target.closest('[data-act]');
  if (!el || !$('app').contains(el)) return;
  const f = ACT[el.dataset.act]; if (f) f(el.dataset, e);
});
document.addEventListener('input', e => {
  if (e.target.id === 'gameSearch') { gameQuery = e.target.value; refreshGameList(); }
});
document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'drawCategory') { drawCat = e.target.value; startDraw(); } else if (id === 'drawNames') { drawNames = e.target.value; startDraw(); }
  else if (id === 'soloMode') soloMode = e.target.checked;
  else if (id === 'importFile') importFile(e);
});

// ================================================================ Start
window.KB_BRIDGE = { games: () => db.games, esc, t, icon };
window.showTab = name => { const map = { home: 'start', games: 'games', draw: 'zufall', random: 'zufall', sounds: 'sounds', mp: 'online', settings: 'more' }; if (name === 'draw') zTab = 'draw'; if (name === 'random') zTab = 'numbers'; goTab(map[name] || 'start'); };
load(); seedGames();
const first = { page: 'start', params: {}, seq: 0 };
history.replaceState(first, '');
renderPage(first, 0);
handleHash();
loadAppInfo();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
