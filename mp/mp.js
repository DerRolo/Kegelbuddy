// KegelBuddy – Multiplayer-Oberfläche (Tab „Multiplayer“).
// Wird als Modul geladen; bleibt inaktiv, bis der Tab geöffnet wird.
import * as api from './api.js';
import { t, translateTree } from '../js/i18n.js';
import { icon, gameIconKey } from '../js/icons.js';
import { confirmDialog } from '../js/ui.js';
import { ENGINES, compute, checkEvent, PLACE_NAMES, BOAT_ORDER } from './engines.js';
import { PUBLIC_URL } from './config.js';

const $ = id => document.getElementById(id);
const esc = s => (window.KB_BRIDGE ? window.KB_BRIDGE.esc(s) : String(s ?? ''));
const LS_NAME = 'kegelbuddy_mp_name';
const LS_LOBBY = 'kegelbuddy_mp_lobby';
const ONLINE_MS = 75000;
const PLACE_TEXT = { alle9: 'Alle Neune', kranz: 'Kranz', koenig: 'Königsstraße', steht: 'Vorderkegel steht', faellt: 'Vorderkegel fällt' };
const ACTION_TEXT = { log: 'loggt', joker: 'Joker', ungueltig: 'ungültiger Wurf', ok: 'Kegel gefallen', daneben: 'daneben', zweiter_fehl: '2. Wurf: Rest steht', abgeraeumt: 'abgeräumt', vollen: 'auf die Vollen' };
const BOAT_PATH = {
  mast: 'M135 35L135 160', segel_oben: 'M135 35L210 82', segel_unten: 'M210 82L135 125',
  rumpf_links: 'M45 160L68 215', rumpf_rechts: 'M235 160L188 213', rumpf_unten: 'M68 215L188 213', balken: 'M45 160L235 160',
};
function boatSvg(b) {
  const left = BOAT_ORDER.slice(Math.min(b.hits, BOAT_ORDER.length));
  return `<svg class="mp-boat${b.dead ? ' dead' : ''}" viewBox="0 0 320 250" aria-label="Segelboot">${left.map(k => `<path d="${BOAT_PATH[k]}"/>`).join('')}</svg>`;
}
const rnd = () => (window.crypto ? crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 : Math.random());
const fv = (id, def) => (S.form[id] !== undefined ? S.form[id] : def);

const S = {
  ready: false, fatal: '', user: null,
  lobbyId: null, lobby: null, members: [], sessions: [], events: [], eventsFor: null,
  hist: {}, openHist: null,
  pick: null, pendingV: null, form: {},
  notice: '', error: '', conn: '', busy: false, dirty: false,
  unsub: null, timers: [], refreshTimer: null,
};

const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignorieren */ } };
const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { /* ignorieren */ } };

// ------------------------------------------------------------------ Hilfen
const cards = () => (window.KB_BRIDGE && window.KB_BRIDGE.games()) || [];
const card = id => cards().find(g => g.id === id) || null;
const gameName = id => (card(id) && card(id).name) || (ENGINES[id] && ENGINES[id].name) || id;
const gameIcon = (id, size = 22) => icon(card(id) ? gameIconKey(card(id)) : 'ball', { size });
const me = () => S.user && S.user.id;
const isHost = () => S.lobby && S.lobby.host_id === me();
const running = () => S.sessions.find(s => s.status === 'running') || null;
const finished = () => S.sessions.filter(s => s.status === 'finished');
const member = id => S.members.find(m => m.user_id === id);
const isOnline = m => m && m.state === 'active' && (Date.now() - Date.parse(m.last_seen)) < ONLINE_MS;
const isSessionHost = s => isHost() || (s && s.host_id === me());

function nameOf(id, session) {
  const m = member(id);
  if (m) return m.name;
  const p = session && session.players.find(x => x.id === id);
  return p ? p.name : 'Unbekannt';
}
function playersOf(session) {
  return session.players.map(p => ({ id: p.id, name: nameOf(p.id, session) }));
}
function winnerText(res) {
  return res.rows.filter(r => res.winners.includes(r.id)).map(r => r.label).join(' & ');
}

// ------------------------------------------------------------------ Aktionen
async function act(fn, { keepError = false } = {}) {
  if (S.busy) return;
  S.busy = true; if (!keepError) S.error = ''; S.notice = '';
  try { await fn(); } catch (e) { S.error = e.message || String(e); }
  S.busy = false;
  render();
}

function scheduleRefresh() {
  clearTimeout(S.refreshTimer);
  S.refreshTimer = setTimeout(refresh, 250);
}

async function refresh() {
  if (!S.lobbyId || !S.user) return;
  try {
    const d = await api.fetchLobby(S.lobbyId);
    if (!d.lobby) { leaveLocal('Du bist nicht mehr Teil dieser Runde (entfernt oder Runde nicht mehr vorhanden).'); return; }
    S.lobby = d.lobby; S.members = d.members; S.sessions = d.sessions;
    const run = running();
    if (run) { S.events = await api.fetchEvents(run.id); S.eventsFor = run.id; }
    else { S.events = []; S.eventsFor = null; }
    const last = finished().slice(-1)[0];
    if (!run && last && !S.openHist) S.openHist = last.id;
    if (S.openHist && !S.hist[S.openHist]) {
      const s = S.sessions.find(x => x.id === S.openHist);
      if (s && s.status === 'finished') S.hist[s.id] = await api.fetchEvents(s.id);
    }
    if (S.error && /Verbindung/.test(S.error)) S.error = '';
  } catch (e) { S.error = e.message || String(e); }
  render();
}

async function enterLobby(lobby) {
  S.lobbyId = lobby.id; S.lobby = lobby; S.members = []; S.sessions = []; S.events = [];
  S.hist = {}; S.openHist = null; S.pick = null; S.pendingV = null;
  lsSet(LS_LOBBY, lobby.id);
  stopLive();
  S.unsub = await api.subscribe(lobby.id, scheduleRefresh, st => {
    S.conn = st === 'SUBSCRIBED' ? 'live' : (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') ? 'offline' : 'connecting';
    render();
  });
  S.timers.push(setInterval(() => { api.heartbeat(S.lobbyId).catch(() => {}); }, 25000));
  S.timers.push(setInterval(refresh, 20000));      // Sicherheitsnetz, falls Live-Nachrichten ausbleiben
  S.timers.push(setInterval(render, 15000));       // Online-Anzeige aktualisieren
  api.heartbeat(lobby.id).catch(() => {});
  await refresh();
}

function stopLive() {
  if (S.unsub) { try { S.unsub(); } catch (e) { /* ignorieren */ } S.unsub = null; }
  S.timers.forEach(clearInterval); S.timers = [];
  clearTimeout(S.refreshTimer);
}

function leaveLocal(msg) {
  stopLive(); lsDel(LS_LOBBY);
  S.lobbyId = null; S.lobby = null; S.members = []; S.sessions = []; S.events = [];
  S.hist = {}; S.openHist = null; S.notice = msg || '';
  render();
}

async function init() {
  if (S.ready || !api.configured()) return;
  S.fatal = ''; render();
  try {
    S.user = await api.ensureUser();
    S.ready = true;
    const saved = lsGet(LS_LOBBY);
    if (saved && !S.form.joinCode) {
      const d = await api.fetchLobby(saved);
      if (d.lobby && d.lobby.status !== 'finished') { await enterLobby(d.lobby); return; }
      lsDel(LS_LOBBY);
    }
  } catch (e) {
    if (!S.user) S.fatal = e.message || String(e);
    else S.error = e.message || String(e);
  }
  render();
}

// ------------------------------------------------------------------ Eingabe (Würfe)
function inputCtx() {
  const s = running(); if (!s) return null;
  const players = playersOf(s);
  const res = compute(s.game_id, players, s.settings, S.events);
  const host = isSessionHost(s);
  let allowed = [];
  if (host) allowed = players.map(p => p.id);
  else if (s.input_mode === 'self' && !s.locked && players.some(p => p.id === me())) allowed = [me()];
  let pick = S.pick;
  if (!allowed.includes(pick)) pick = allowed.includes(res.next) ? res.next : allowed[0] || null;
  return { s, players, res, host, allowed, pick };
}

async function submitEvent(type, payload) {
  const c = inputCtx(); if (!c || !c.pick) return;
  const err = checkEvent(c.s.game_id, c.players, c.s.settings, S.events, c.pick, type, payload);
  if (err) { S.error = err; render(); return; }
  await act(async () => {
    const ev = await api.addEvent(c.s.id, c.pick, type, payload);
    if (ev && ev.id && !S.events.some(e => e.id === ev.id)) S.events = S.events.concat([ev]);
    S.pick = null; S.pendingV = null;
  });
}

// ------------------------------------------------------------------ Darstellung
function setupNotice() {
  return `<div class="panel"><h2>Multiplayer ist noch nicht eingerichtet</h2>
  <p>Trage in <code>mp/config.js</code> die Supabase-Adresse und den öffentlichen anon-Key ein und führe <code>supabase/schema.sql</code> aus. Anleitung: <code>SETUP-MULTIPLAYER.md</code>.</p>
  <div class="notice">Alle anderen Bereiche der App funktionieren unabhängig davon weiter wie bisher – lokal und ohne Konto.</div></div>`;
}

function startView() {
  const name = S.form.mpName ?? lsGet(LS_NAME) ?? '';
  return `<div class="panel"><label>Dein Name</label><input id="mpName" maxlength="24" placeholder="z. B. Jens" value="${esc(name)}"></div>
  <div class="grid">
    <div class="panel"><h2>Neue Runde</h2><label>Name der Runde</label><input id="mpLobbyName" maxlength="40" placeholder="z. B. Kegelabend Freitag" value="${esc(S.form.mpLobbyName || '')}">
      <div class="actions"><button class="primary" data-act="create">${icon('plus', { size: 20 })} Runde erstellen</button></div></div>
    <div class="panel"><h2>Beitreten</h2><label>Beitrittscode</label><input id="mpJoinCode" maxlength="10" autocapitalize="characters" placeholder="z. B. K7P4QD" value="${esc(S.form.joinCode || '')}">
      <div class="actions"><button class="primary" data-act="join">Beitreten</button></div></div>
  </div>`;
}

function statusPill(l) {
  const t = { lobby: 'Lobby', running: 'Spiel läuft', finished: 'Beendet' }[l.status] || l.status;
  return `<span class="pill mp-status ${esc(l.status)}">${t}</span>`;
}
function connPill() {
  if (S.conn === 'live') return '<span class="pill mp-live">● live</span>';
  if (S.conn === 'offline') return '<span class="pill mp-off">● getrennt – lade nach</span>';
  return '<span class="pill">● verbinde …</span>';
}

function joinLink() { return (PUBLIC_URL || (location.origin + location.pathname)) + '#join=' + S.lobby.code; }

function membersPanel() {
  const rows = S.members.filter(m => m.state === 'active').map(m => {
    const host = m.user_id === S.lobby.host_id;
    const self = m.user_id === me();
    const ctl = isHost() && !self
      ? `<button class="small" data-act="makeHost" data-id="${esc(m.user_id)}">${icon('crown', { size: 20 })} Host machen</button> <button class="small danger" data-act="kick" data-id="${esc(m.user_id)}">Entfernen</button>` : '';
    return `<div class="game row between"><div class="row"><span class="mp-dot ${isOnline(m) ? 'on' : 'off'}" title="${isOnline(m) ? 'online' : 'offline'}"></span><b>${esc(m.name)}</b>${host ? ` <span class="pill mp-hostpill">${icon('crown', { size: 16 })} Host</span>` : ''}${self ? ' <span class="muted">(du)</span>' : ''}</div><div class="row">${ctl}</div></div>`;
  }).join('');
  const hostM = member(S.lobby.host_id);
  const stale = !isHost() && !isOnline(hostM);
  return `<div class="panel"><div class="row between"><h2>Teilnehmer (${S.members.filter(m => m.state === 'active').length})</h2>${connPill()}</div>${rows}
  ${stale ? '<div class="notice" style="margin-top:10px">Der Host scheint offline zu sein. <button class="small primary" data-act="claimHost">Host übernehmen</button></div>' : ''}
  <label>Mein Name</label><div class="row"><input id="mpMyName" maxlength="24" value="${esc(S.form.mpMyName ?? (member(me()) || {}).name ?? '')}" style="max-width:260px"><button class="small" data-act="rename">Ändern</button></div></div>`;
}

function pickerPanel() {
  const ids = Object.keys(ENGINES);
  const gid = ENGINES[S.form.mpGame] ? S.form.mpGame : ids[0];
  const eng = ENGINES[gid];
  const act = S.members.filter(m => m.state === 'active');
  const opts = ids.map(id => `<option value="${esc(id)}" ${gid === id ? 'selected' : ''}>${esc(gameName(id))}</option>`).join('');
  const players = act.map((m, i) => `<div class="row between checkline"><label class="checkline"><input type="checkbox" class="mpPl" id="pl_${esc(m.user_id)}" value="${esc(m.user_id)}" ${fv('pl_' + m.user_id, true) ? 'checked' : ''}> ${esc(m.name)}</label>${eng.teamGame ? `<select id="team_${esc(m.user_id)}" style="max-width:130px"><option value="0" ${String(fv('team_' + m.user_id, i % 2)) === '0' ? 'selected' : ''}>Team 1</option><option value="1" ${String(fv('team_' + m.user_id, i % 2)) === '1' ? 'selected' : ''}>Team 2</option></select>` : ''}</div>`).join('');
  const fields = eng.settingsSpec.map(sp => {
    const id = 'set_' + sp.key, val = fv(id, sp.default);
    if (sp.type === 'checkbox') return `<label class="checkline"><input type="checkbox" id="${id}" ${val ? 'checked' : ''}> ${esc(sp.label)}</label>`;
    if (sp.type === 'number') return `<label>${esc(sp.label)}</label><input id="${id}" type="number" inputmode="numeric" ${sp.min !== undefined ? `min="${sp.min}"` : ''} ${sp.max !== undefined ? `max="${sp.max}"` : ''} value="${esc(val)}" ${sp.required ? 'placeholder="erforderlich"' : ''}>`;
    if (sp.type === 'player') return `<label>${esc(sp.label)}</label><select id="${id}">${act.map(m => `<option value="${esc(m.user_id)}" ${fv(id, act[0] && act[0].user_id) === m.user_id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>`;
    return `<label>${esc(sp.label)}</label><select id="${id}">${sp.options.map(o => `<option value="${esc(o.v)}" ${String(val) === String(o.v) ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}</select>`;
  }).join('');
  return `<div class="panel"><h2>Spiel starten</h2>
  <label>Spiel</label><select id="mpGame">${opts}</select>
  ${fields ? `<div class="mp-settings">${fields}</div>` : ''}
  <label>Ergebnis-Eingabe</label><select id="mpStartMode"><option value="host" ${S.form.mpStartMode !== 'self' ? 'selected' : ''}>Host trägt alle Ergebnisse ein</option><option value="self" ${S.form.mpStartMode === 'self' ? 'selected' : ''}>Jeder trägt seine eigenen ein</option></select>
  <label class="checkline"><input type="checkbox" id="mpReqConfirm" ${fv('mpReqConfirm', false) ? 'checked' : ''}> Host muss Einträge der Mitspieler bestätigen</label>
  <label>Mitspieler${eng.teamGame ? ' und Teams' : ''}</label>${players}
  <div class="actions"><button class="primary" data-act="startGame">${icon('play', { size: 20 })} Spiel starten</button></div></div>`;
}

function board(res) {
  return '<div class="mp-board">' + res.rows.map(r => {
    const nr = res.nextRow !== undefined ? res.nextRow : res.next;
    const next = nr !== null && nr !== undefined && !res.done && nr === r.id;
    return `<div class="mp-row${r.rank === 1 && res.done ? ' win' : ''}${next ? ' next' : ''}">
      <div class="mp-rank">${r.rank === null || r.rank === undefined ? '–' : r.rank}</div>
      <div class="mp-who"><b>${esc(r.label)}</b>${S.lobby && r.id === S.lobby.host_id ? ' ' + icon('crown', { size: 16 }) : ''}${r.id === me() ? ' <span class="muted">(du)</span>' : ''}${next ? ' <span class="pill mp-next">dran</span>' : ''}<div class="muted mp-detail">${esc(r.detail || '')}</div>${r.boat ? boatSvg(r.boat) : ''}</div>
      <div class="mp-score">${esc(r.display)}</div></div>`;
  }).join('') + '</div>';
}

function rulesBox(id) {
  const c = card(id);
  if (!c || !c.rules) return '';
  return `<details class="panel"><summary><b>Spielregeln</b></summary><p style="white-space:pre-wrap" data-nt>${esc(c.rules)}</p></details>`;
}

function historyPanel() {
  const list = finished();
  if (!list.length) return '';
  const items = list.slice().reverse().map(s => {
    const open = S.openHist === s.id;
    let body = '';
    if (open && S.hist[s.id]) {
      const res = compute(s.game_id, playersOf(s), s.settings, S.hist[s.id]);
      body = `<div style="margin-top:10px">${board(res)}</div>${res.done ? `<p>${icon('trophy', { size: 20 })} Sieger: <b>${esc(winnerText(res))}</b></p>` : '<p class="muted">Vorzeitig beendet.</p>'}`;
    }
    return `<div class="game"><div class="row between"><b>${gameIcon(s.game_id)} ${esc(gameName(s.game_id))}</b><button class="small" data-act="toggleHist" data-id="${esc(s.id)}">${open ? 'Ausblenden' : 'Ergebnis'}</button></div>${body}</div>`;
  }).join('');
  return `<div class="panel"><h2>Bisherige Spiele</h2>${items}</div>`;
}

function lobbyView() {
  const l = S.lobby;
  const finishedLobby = l.status === 'finished';
  return `<div class="panel"><div class="row between"><div><h1 style="margin:0">${esc(l.name)}</h1><div class="row" style="margin-top:6px">${statusPill(l)}<span class="muted">Host: ${esc((member(l.host_id) || {}).name || '–')}</span></div></div>
    <div style="text-align:right"><div class="muted">Beitrittscode</div><div class="mp-code">${esc(l.code)}</div></div></div>
    ${finishedLobby ? '' : `<div class="actions"><button data-act="copyLink">${icon('link', { size: 20 })} Link kopieren</button>${navigator.share ? '<button data-act="shareLink">Teilen …</button>' : ''}<button data-act="leave" class="danger">Runde verlassen</button>${isHost() ? '<button data-act="finishLobby" class="danger">Runde beenden</button>' : ''}</div>`}
  </div>
  ${finishedLobby ? '<div class="notice">Diese Runde wurde beendet.</div><div class="actions"><button class="primary" data-act="leave">Zurück</button></div>' : membersPanel() + (isHost() ? pickerPanel() : '<div class="panel"><p style="margin:0">Warte, bis der Host ein Spiel startet …</p></div>')}
  ${historyPanel()}`;
}

function gameView(s) {
  const c = inputCtx();
  const { res, host } = c;
  const hostName = (member(S.lobby.host_id) || {}).name || '–';
  const gh = s.host_id ? nameOf(s.host_id, s) : null;
  let head = `<div class="panel"><div class="row between"><div><h1 style="margin:0">${gameIcon(s.game_id, 26)} ${esc(gameName(s.game_id))}</h1>
    <div class="row" style="margin-top:6px"><span class="pill mp-hostpill">${icon('crown', { size: 16 })} Host: ${esc(hostName)}</span>${gh ? `<span class="pill mp-hostpill">Spiel-Host: ${esc(gh)}</span>` : ''}${s.locked ? `<span class="pill mp-off">${icon('lock', { size: 16 })} Eingabe gesperrt</span>` : ''}<span class="pill">${s.input_mode === 'self' ? 'Selbsteingabe' : 'Host trägt ein'}</span>${connPill()}</div></div>
    <div style="text-align:right"><div class="muted">${esc(S.lobby.name)}</div><div class="mp-round">${res.totalRounds ? `Runde ${res.round}/${res.totalRounds}` : (res.round ? `Runde ${res.round}` : '')}${res.phase ? (res.totalRounds || res.round ? ' · ' : '') + esc(res.phase) : ''}</div></div></div></div>`;

  const done = res.done
    ? `<div class="notice mp-done">${icon('trophy', { size: 20 })} Das Spiel ist entschieden. Sieger: <b>${esc(winnerText(res))}</b>${host ? ' <button class="small primary" data-act="finishGame">Spiel beenden &amp; speichern</button>' : ''}</div>` : '';

  return head + done + `<div class="panel">${board(res)}</div>` + gridsHtml(res) + inputPanel(c) + eventLog(c) + (host ? hostPanel(s) : `<div class="panel"><button class="small" data-act="leave">Runde verlassen</button></div>`) + rulesBox(s.game_id);
}

function gridsHtml(res) {
  if (!res.grids) return '';
  return '<div class="panel"><div class="mp-grids">' + res.grids.map(g => `<div><div class="muted">${esc(g.title)}</div><div class="mp-bingo">${g.cells.map(cell => `<div class="${cell.m ? 'hit' : ''}">${esc(cell.t)}${typeof cell.m === 'string' && cell.m ? `<small>${esc(cell.m)}</small>` : ''}</div>`).join('')}</div></div>`).join('') + '</div></div>';
}

function inputPanel(c) {
  const { s, res, allowed, pick } = c;
  if (res.setupError) return `<div class="panel"><p style="margin:0">${icon('alert', { size: 20 })} ${esc(res.setupError)} Das Spiel muss neu gestartet werden.</p></div>`;
  if (res.done) return '';
  if (!allowed.length) {
    const why = s.locked ? 'Die Eingabe ist vom Host gesperrt.' : (s.input_mode === 'host' ? 'Der Host trägt die Ergebnisse ein.' : 'Du spielst in diesem Spiel nicht mit.');
    return `<div class="panel"><p style="margin:0">${why}</p></div>`;
  }
  const input = res.input;
  const chips = allowed.length > 1
    ? `<div class="pills mp-chips">${c.players.map(p => `<button class="small${p.id === pick ? ' primary' : ''}" data-act="pickPlayer" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>` : '';
  const row = res.rows.find(r => r.id === pick);
  const label = allowed.length > 1 ? `Eintrag für <b>${esc(nameOf(pick, s))}</b>` : 'Dein Eintrag';
  let pad = '';
  if (input !== 'none') {
    pad = '<div class="mp-pad">';
    for (let v = 0; v <= 9; v++) {
      pad += input === 'number'
        ? `<button data-act="throw" data-v="${v}">${v}</button>`
        : `<button data-act="selV" data-v="${v}" class="${S.pendingV === v ? 'primary' : ''}">${v}</button>`;
    }
    pad += '</div>';
  }
  let places = '';
  if (input === 'number+place') {
    const free = row && row.free ? row.free : res.places;
    places = `<div class="mp-places"><div class="muted">${S.pendingV === null ? 'Erst die gekegelte Zahl wählen, dann die Stelle bzw. Art:' : `Zahl ${S.pendingV} – wohin damit?`}</div><div class="actions">${res.places.map(p =>
      `<button data-act="place" data-p="${esc(p)}" ${S.pendingV === null || !free.includes(p) ? 'disabled' : ''}>${esc(placeText(res, p))}</button>`).join('')}</div></div>`;
  }
  const acts = pick ? res.actionsFor(pick) : [];
  const actHtml = acts.length ? `<div class="mp-actions actions">${acts.map((a, i) => `<button data-act="doAction" data-i="${i}">${esc(a.label)}</button>`).join('')}</div>` : '';
  const complete = row && row.thrown !== undefined && res.totalRounds && row.thrown >= res.totalRounds;
  return `<div class="panel"><h2>${label}</h2>${chips}${complete ? '<p class="muted">Dieser Spieler hat bereits alle Würfe.</p>' : ''}${pad}${places}${actHtml}</div>`;
}

function placeText(res, pl) {
  return (res && res.placeLabel && res.placeLabel[pl]) || PLACE_NAMES[pl] || PLACE_TEXT[pl] || pl;
}

function eventLog(c) {
  const { s, res, host } = c;
  const list = S.events.filter(e => e.type === 'throw' || e.type === 'action').slice().sort((a, b) => b.id - a.id).slice(0, 40);
  if (!list.length) return '';
  const rows = list.map(e => {
    const ign = res.ignored.includes(e.id);
    const pending = e.confirmed === false && !e.voided;
    const mine = e.actor_id === me() && e.player_id === me() && !s.locked && s.input_mode === 'self';
    const nm = esc(nameOf(e.player_id, s));
    let txt;
    if (e.type === 'action') txt = `${nm}: <b>${esc((ACTION_TEXT[e.payload.a] || e.payload.a) + (e.payload.a === 'joker' ? ' → ' + e.payload.n : ''))}</b>`;
    else txt = `${nm}: <b>${esc(e.payload.v)}</b>${e.payload.place ? ' → ' + esc(placeText(res, e.payload.place)) : ''}`;
    let btn = '';
    if (pending && host) btn = `<span class="row"><button class="small primary" data-act="confirm" data-id="${e.id}" data-ok="1">${icon('check', { size: 20 })} Bestätigen</button><button class="small danger" data-act="confirm" data-id="${e.id}" data-ok="0">${icon('x', { size: 20 })} Ablehnen</button></span>`;
    else if (pending) btn = '<span class="pill">wartet auf Host</span>' + (mine ? ` <button class="small" data-act="void" data-id="${e.id}" data-to="1">${icon('undo', { size: 20 })} Zurückziehen</button>` : '');
    else if (host || mine) btn = `<button class="small" data-act="void" data-id="${e.id}" data-to="${e.voided ? '0' : '1'}">${e.voided ? 'Wiederherstellen' : icon('undo', { size: 20 }) + ' Rückgängig'}</button>`;
    return `<div class="game row between" style="${e.voided ? 'opacity:.5;text-decoration:line-through' : ''}"><span>${txt}${ign && !e.voided && !pending ? ' <span class="pill mp-off">ignoriert</span>' : ''}</span>${btn}</div>`;
  }).join('');
  return `<div class="panel"><h2>Verlauf</h2>${rows}</div>`;
}

function hostPanel(s) {
  const act = S.members.filter(m => m.state === 'active');
  return `<div class="panel"><h2>Host-Steuerung</h2>
  <div class="actions" style="margin-top:0"><button class="small${s.input_mode === 'host' ? ' primary' : ''}" data-act="mode" data-m="host">Host trägt ein</button><button class="small${s.input_mode === 'self' ? ' primary' : ''}" data-act="mode" data-m="self">Selbsteingabe</button><button class="small" data-act="lock">${s.locked ? icon('unlock', { size: 20 }) + ' Eingabe freigeben' : icon('lock', { size: 20 }) + ' Eingabe sperren'}</button><button class="small${s.require_confirm ? ' primary' : ''}" data-act="reqConfirm">${s.require_confirm ? icon('check', { size: 20 }) + ' Bestätigung ist an' : 'Bestätigung verlangen'}</button></div>
  ${isHost() ? `<label>Host nur für dieses Spiel</label><div class="row"><select id="mpSessHost" style="max-width:260px"><option value="">Lobby-Host (Standard)</option>${act.map(m => `<option value="${esc(m.user_id)}" ${s.host_id === m.user_id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select><button class="small" data-act="sessHost">Setzen</button></div>` : ''}
  <div class="actions"><button class="danger" data-act="finishGame">Spiel beenden</button></div></div>`;
}

function render() {
  const root = $('mpRoot'); if (!root) return;
  const a = document.activeElement;
  if (root.contains(a) && a.matches && a.matches('input,textarea,select')) { S.dirty = true; return; }
  S.dirty = false;
  let html;
  if (!api.configured()) html = setupNotice();
  else if (S.fatal) html = `<div class="panel"><h2>Verbindung nicht möglich</h2><p>${esc(S.fatal)}</p><div class="actions"><button class="primary" data-act="retry">Erneut versuchen</button></div></div>`;
  else if (!S.ready) html = '<div class="empty">Verbinde …</div>';
  else if (!S.lobbyId) html = startView();
  else if (!S.lobby) html = '<div class="empty">Lade Runde …</div>';
  else { const run = running(); html = run ? gameView(run) : lobbyView(); }
  root.innerHTML =
    (S.notice ? `<div class="notice">${esc(S.notice)}</div>` : '') +
    (S.error ? `<div class="notice err mp-err">${esc(S.error)}</div>` : '') + html;
  translateTree(root);
}

// ------------------------------------------------------------------ Ereignisse
const H = {
  retry: () => { S.fatal = ''; S.ready = false; init(); },
  create: () => {
    const player = ($('mpName').value || '').trim(), name = ($('mpLobbyName').value || '').trim();
    if (!player) { S.error = 'Bitte zuerst deinen Namen eingeben.'; render(); return; }
    lsSet(LS_NAME, player);
    return act(async () => { await enterLobby(await api.createLobby(name || 'Kegelrunde', player)); });
  },
  join: () => {
    const player = ($('mpName').value || '').trim(), code = ($('mpJoinCode').value || '').trim();
    if (!player) { S.error = 'Bitte zuerst deinen Namen eingeben.'; render(); return; }
    if (!code) { S.error = 'Bitte den Beitrittscode eingeben.'; render(); return; }
    lsSet(LS_NAME, player); S.form.joinCode = '';
    return act(async () => { await enterLobby(await api.joinLobby(code, player)); });
  },
  leave: async () => {
    if (!(await confirmDialog({ title: t('Runde wirklich verlassen?'), confirmLabel: t('Verlassen'), danger: true }))) return;
    return act(async () => { await api.leaveLobby(S.lobbyId); leaveLocal(''); });
  },
  finishLobby: async () => {
    if (!(await confirmDialog({ title: t('Die ganze Runde für alle beenden?'), confirmLabel: t('Runde beenden'), danger: true }))) return;
    return act(async () => { await api.finishLobby(S.lobbyId); await refresh(); });
  },
  copyLink: async () => {
    try { await navigator.clipboard.writeText(joinLink()); S.notice = 'Link kopiert: ' + joinLink(); }
    catch (e) { S.notice = 'Link: ' + joinLink(); }
    render();
  },
  shareLink: () => navigator.share({ title: 'KegelBuddy', text: t('Komm in meine Kegelrunde: ') + S.lobby.name, url: joinLink() }).catch(() => {}),
  rename: () => act(async () => { await api.setName(S.lobbyId, ($('mpMyName').value || '').trim()); S.form.mpMyName = undefined; await refresh(); }),
  makeHost: async b => {
    const m = member(b.id);
    if (!(await confirmDialog({ title: t('Host-Rolle an {name} übergeben?', { name: m ? m.name : t('diesen Teilnehmer') }), confirmLabel: t('Übergeben') }))) return;
    return act(async () => { await api.transferHost(S.lobbyId, b.id); await refresh(); });
  },
  kick: async b => {
    const m = member(b.id);
    if (!(await confirmDialog({ title: t('{name} aus der Runde entfernen?', { name: m ? m.name : t('Teilnehmer') }), confirmLabel: t('Entfernen'), danger: true }))) return;
    return act(async () => { await api.kickMember(S.lobbyId, b.id); await refresh(); });
  },
  claimHost: () => act(async () => { await api.claimHost(S.lobbyId); await refresh(); }),
  startGame: () => {
    const game = $('mpGame').value, mode = $('mpStartMode').value, eng = ENGINES[game];
    const ids = [...document.querySelectorAll('.mpPl:checked')].map(x => x.value);
    if (!ids.length) { S.error = 'Bitte mindestens einen Mitspieler auswählen.'; render(); return; }
    let settings = {};
    for (const sp of eng.settingsSpec) {
      const el = $('set_' + sp.key); if (!el) continue;
      let v;
      if (sp.type === 'checkbox') v = el.checked;
      else if (sp.type === 'number') {
        v = el.value === '' ? NaN : Number(el.value);
        if (Number.isNaN(v)) { if (sp.required) { S.error = 'Bitte ausfüllen: ' + sp.label; render(); return; } continue; }
        if ((sp.min !== undefined && v < sp.min) || (sp.max !== undefined && v > sp.max)) { S.error = `${sp.label}: Wert zwischen ${sp.min} und ${sp.max} eingeben.`; render(); return; }
      } else if (typeof sp.default === 'number') v = Number(el.value);
      else v = el.value;
      settings[sp.key] = v;
    }
    if (eng.needsFox) {
      if (ids.length < 2) { S.error = 'Fuchsjagd braucht mindestens 2 Spieler (Fuchs und Jäger).'; render(); return; }
      if (!ids.includes(settings.fox)) { S.error = 'Der Fuchs muss mitspielen.'; render(); return; }
    }
    if (eng.teamGame) {
      settings.teams = {};
      ids.forEach(id => { const el = $('team_' + id); settings.teams[id] = el ? Number(el.value) : 0; });
      const n0 = ids.filter(id => settings.teams[id] === 0).length;
      if (n0 === 0 || n0 === ids.length) { S.error = 'Beide Teams brauchen mindestens einen Spieler.'; render(); return; }
    }
    if (eng.prepare) settings = eng.prepare(settings, ids, rnd);
    const rc = $('mpReqConfirm').checked;
    return act(async () => { S.pick = null; S.pendingV = null; await api.startSession(S.lobbyId, game, settings, mode, ids, rc); await refresh(); });
  },
  pickPlayer: b => { S.pick = b.id; S.pendingV = null; render(); },
  throw: b => submitEvent('throw', { v: parseInt(b.v, 10) }),
  selV: b => { S.pendingV = parseInt(b.v, 10); render(); },
  place: b => { if (S.pendingV === null) return; return submitEvent('throw', { v: S.pendingV, place: b.p }); },
  doAction: b => {
    const c = inputCtx(); if (!c || !c.pick) return;
    const a = c.res.actionsFor(c.pick)[parseInt(b.i, 10)]; if (!a) return;
    return submitEvent(a.type, a.payload);
  },
  confirm: b => act(async () => {
    await api.confirmEvent(parseInt(b.id, 10), b.ok === '1');
    const e = S.events.find(x => x.id === parseInt(b.id, 10));
    if (e) { if (b.ok === '1') e.confirmed = true; else e.voided = true; }
  }),
  reqConfirm: () => { const s = running(); return act(async () => { await api.setRequireConfirm(s.id, !s.require_confirm); await refresh(); }); },
  void: b => act(async () => {
    await api.voidEvent(parseInt(b.id, 10), b.to === '1');
    const e = S.events.find(x => x.id === parseInt(b.id, 10)); if (e) e.voided = b.to === '1';
  }),
  mode: b => { const s = running(); return act(async () => { await api.setInputMode(s.id, b.m); await refresh(); }); },
  lock: () => { const s = running(); return act(async () => { await api.setLocked(s.id, !s.locked); await refresh(); }); },
  sessHost: () => { const s = running(); return act(async () => { await api.setSessionHost(s.id, $('mpSessHost').value || null); await refresh(); }); },
  finishGame: async () => {
    if (!(await confirmDialog({ title: t('Spiel jetzt beenden?'), message: t('Das Ergebnis bleibt in der Runde gespeichert.'), confirmLabel: t('Spiel beenden') }))) return;
    const s = running();
    return act(async () => { S.openHist = s.id; delete S.hist[s.id]; await api.finishSession(s.id); await refresh(); });
  },
  toggleHist: b => act(async () => {
    if (S.openHist === b.id) { S.openHist = null; return; }
    S.openHist = b.id;
    if (!S.hist[b.id]) S.hist[b.id] = await api.fetchEvents(b.id);
  }),
};

function bind() {
  const root = $('mpRoot'); if (!root || root.dataset.bound) return;
  root.dataset.bound = '1';
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled || !H[b.dataset.act]) return;
    H[b.dataset.act](b.dataset);
  });
  const keep = e => {
    if (!e.target.id) return;
    S.form[e.target.id] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  };
  root.addEventListener('input', keep);
  root.addEventListener('change', e => {
    keep(e);
    if (e.target.id === 'mpGame') { e.target.blur(); S.dirty = false; render(); }
  });
  root.addEventListener('focusout', () => { setTimeout(() => { if (S.dirty) render(); }, 150); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.lobbyId) refresh(); });
}

window.KBMP = {
  onShow() { bind(); render(); init(); },
};

(function checkHash() {
  const m = location.hash.match(/^#join=([A-Za-z0-9]{4,10})$/);
  if (!m) return;
  S.form.joinCode = m[1].toUpperCase();
  history.replaceState(null, '', location.pathname + location.search);
  if (typeof showTab === 'function') showTab('mp');
})();
