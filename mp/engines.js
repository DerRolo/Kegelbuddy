// KegelBuddy – Spiel-Module für den Multiplayer.
//
// Prinzip: In der Datenbank stehen nur Ereignisse (Würfe, Aktionen). Der Spielstand wird hier
// deterministisch daraus berechnet – auf jedem Gerät mit demselben Ergebnis.
// Die Wertung folgt wörtlich den Regeltexten im Spielearchiv (SEED_GAMES in index.html).
// Wo der Regeltext etwas offenlässt, ist es eine Host-Einstellung (settingsSpec).
// Ungültige Ereignisse (z. B. zu viele Würfe) werden ignoriert und in `ignored` gemeldet.
import { PINS, assignRanks, sortRows, minCount, nextPlayer } from './engine-utils.js';
import { MORE_ENGINES } from './engines-more.js';
export { BOAT_ORDER } from './engines-more.js';

// ---------------------------------------------------------------------------
// In die Vollen: pro Spieler 3 Würfe, alle Punkte werden addiert.
// ---------------------------------------------------------------------------
const indievollen = {
  id: 's_indievollen',
  name: 'In die Vollen',
  input: 'number',
  defaults: { throws: 3 },
  accept(list, p, ctx) {
    if (list.length >= ctx.settings.throws) return 'Alle Würfe bereits eingetragen';
    return null;
  },
  evaluate({ players, settings, accepted }) {
    const total = settings.throws;
    const rows = players.map((p, i) => {
      const list = accepted.get(p.id);
      const score = list.reduce((s, t) => s + t.v, 0);
      return { id: p.id, seat: i, score, display: String(score), detail: list.map(t => t.v).join(' · '), thrown: list.length };
    });
    const done = rows.every(r => r.thrown >= total);
    const m = minCount(players, accepted);
    return {
      rows: assignRanks(rows, 'high'), dir: 'high', totalRounds: total,
      round: Math.min(m + 1, total), done, next: nextPlayer(players, accepted, total),
    };
  },
};

// ---------------------------------------------------------------------------
// Berg- und Talbahn: Durchgang 1–5 addieren, 6–10 abziehen. Pudel: Berg 0, Tal 10.
// ---------------------------------------------------------------------------
const bergtal = {
  id: 's_bergtal',
  name: 'Berg- und Talbahn',
  input: 'number',
  defaults: {},
  rounds: 10,
  accept(list) {
    if (list.length >= 10) return 'Alle 10 Durchgänge bereits eingetragen';
    return null;
  },
  evaluate({ players, accepted }) {
    const rows = players.map((p, i) => {
      const list = accepted.get(p.id);
      let score = 0;
      const parts = list.map((t, k) => {
        if (k < 5) { score += t.v; return `+${t.v}`; }
        const sub = t.v === 0 ? 10 : t.v; // Pudel zählt bei der Talfahrt 10
        score -= sub; return `−${sub}`;
      });
      return { id: p.id, seat: i, score, display: String(score), detail: parts.join(' '), thrown: list.length };
    });
    const m = minCount(players, accepted);
    return {
      rows: assignRanks(rows, 'high'), dir: 'high', totalRounds: 10,
      round: Math.min(m + 1, 10), phase: m < 5 ? 'Bergfahrt' : 'Talfahrt',
      done: rows.every(r => r.thrown >= 10), next: nextPlayer(players, accepted, 10),
    };
  },
};

// ---------------------------------------------------------------------------
// Hohe / Niedrige Hausnummer: drei Würfe, Stelle (vorne/Mitte/hinten) nach dem Wurf wählen.
// Gosse zählt als 0 (hoch) bzw. 9 (niedrig).
// ---------------------------------------------------------------------------
const PLACES = ['h', 'z', 'e'];
const PLACE_LABEL = { h: 'Vorne', z: 'Mitte', e: 'Hinten' };

function makeHausnummer(id, name, low) {
  return {
    id, name, input: 'number+place', defaults: {}, places: PLACES, placeLabel: PLACE_LABEL,
    accept(list, payload) {
      if (!PLACES.includes(payload.place)) return 'Stelle fehlt';
      if (list.some(t => t.place === payload.place)) return 'Stelle bereits belegt';
      return null;
    },
    evaluate({ players, accepted }) {
      const rows = players.map((p, i) => {
        const list = accepted.get(p.id);
        const digit = {};
        for (const t of list) digit[t.place] = (t.v === 0 && low) ? 9 : t.v;
        const complete = PLACES.every(pl => digit[pl] !== undefined);
        const display = PLACES.map(pl => (digit[pl] === undefined ? '–' : digit[pl])).join('');
        const score = complete ? digit.h * 100 + digit.z * 10 + digit.e : null;
        return { id: p.id, seat: i, score, display, detail: '', thrown: list.length, free: PLACES.filter(pl => digit[pl] === undefined) };
      });
      const m = minCount(players, accepted);
      return {
        rows: assignRanks(rows, low ? 'low' : 'high'), dir: low ? 'low' : 'high', totalRounds: 3,
        round: Math.min(m + 1, 3), done: rows.every(r => r.thrown >= 3), next: nextPlayer(players, accepted, 3),
      };
    },
  };
}
const hohehaus = makeHausnummer('s_hohehaus', 'Hohe Hausnummer', false);
const niedrighaus = makeHausnummer('s_niedrighaus', 'Niedrige Hausnummer', true);

// ---------------------------------------------------------------------------
// Miteinander: so viele Durchgänge wie Teilnehmer. Wer im selben Durchgang dieselbe
// Zahl wirft wie andere, ist Partner – die Punkte der Gruppe werden zusammengezählt
// (6+6 → je 12, 5+5+5 → je 15). Ein Durchgang zählt erst, wenn alle geworfen haben.
// ---------------------------------------------------------------------------
const miteinander = {
  id: 's_miteinander',
  name: 'Miteinander (Freundschaftsspiel)',
  input: 'number',
  defaults: {},
  accept(list, _p, ctx) {
    if (list.length >= ctx.players.length) return 'Alle Durchgänge bereits eingetragen';
    return null;
  },
  evaluate({ players, accepted }) {
    const n = players.length;
    const points = new Map(players.map(p => [p.id, []]));
    let complete = 0;
    for (let r = 0; r < n; r++) {
      if (!players.every(p => accepted.get(p.id)[r])) break;
      complete++;
      const vals = players.map(p => accepted.get(p.id)[r].v);
      players.forEach((p, i) => {
        const group = vals.reduce((s, v) => s + (v === vals[i] ? v : 0), 0);
        points.get(p.id).push(group);
      });
    }
    const rows = players.map((p, i) => {
      const pts = points.get(p.id);
      const score = pts.reduce((s, x) => s + x, 0);
      return { id: p.id, seat: i, score, display: String(score), detail: pts.join(' · '), thrown: accepted.get(p.id).length };
    });
    const m = minCount(players, accepted);
    // Durchgang r wird von Spieler r (0-basiert, im Kreis) eröffnet.
    const opener = Math.min(m, n - 1) % n;
    const order = players.slice(opener).concat(players.slice(0, opener));
    return {
      rows: assignRanks(rows, 'high'), dir: 'high', totalRounds: n,
      round: Math.min(m + 1, n), done: complete >= n, next: nextPlayer(players, accepted, n, order),
    };
  },
};

export const ENGINES = {};
for (const e of [indievollen, bergtal, hohehaus, niedrighaus, miteinander, ...MORE_ENGINES]) {
  e.settingsSpec = e.settingsSpec || [];
  ENGINES[e.id] = e;
}

export function hasEngine(gameId) { return Object.prototype.hasOwnProperty.call(ENGINES, gameId); }

/** Einstellungen mit Standardwerten des Spiels auffüllen. */
export function withDefaults(gameId, settings) {
  const eng = ENGINES[gameId];
  return Object.assign({}, eng ? eng.defaults : {}, settings || {});
}

/**
 * Spielstand berechnen.
 * players:  [{id, name}] in Sitzreihenfolge
 * events:   [{id, player_id, type, payload, voided, confirmed}] – beliebige Reihenfolge, wird nach id sortiert
 */
export function compute(gameId, players, settings, events) {
  const eng = ENGINES[gameId];
  if (!eng) throw new Error('Kein Multiplayer-Modul für ' + gameId);
  const st = withDefaults(gameId, settings);
  const ignored = [];
  const ordered = events.slice().sort((a, b) => a.id - b.id);
  const known = new Set(players.map(p => p.id));
  let res;
  if (eng.run) {
    const valid = [];
    for (const ev of ordered) {
      if (ev.voided || ev.confirmed === false) continue;
      const p = ev.payload || {};
      if (!known.has(ev.player_id)) { ignored.push(ev.id); continue; }
      if (ev.type === 'throw' && !(Number.isInteger(p.v) && p.v >= 0 && p.v <= PINS)) { ignored.push(ev.id); continue; }
      if (ev.type !== 'throw' && ev.type !== 'action') { ignored.push(ev.id); continue; }
      valid.push({ id: ev.id, player_id: ev.player_id, type: ev.type, payload: p });
    }
    res = eng.run({ players, settings: st, events: valid, ignored });
  } else {
    const accepted = new Map(players.map(p => [p.id, []]));
    const ctx = { players, settings: st };
    for (const ev of ordered) {
      if (ev.voided || ev.confirmed === false) continue;
      if (ev.type !== 'throw') continue;
      const list = accepted.get(ev.player_id);
      const p = ev.payload || {};
      if (!list || !Number.isInteger(p.v) || p.v < 0 || p.v > PINS) { ignored.push(ev.id); continue; }
      const err = eng.accept(list, p, ctx);
      if (err) { ignored.push(ev.id); continue; }
      list.push({ id: ev.id, v: p.v, place: p.place });
    }
    res = eng.evaluate({ players, settings: st, accepted });
  }
  if (!res.fixedRanks) { /* Ränge kommen aus dem Modul */ }
  res.rows.forEach(r => {
    if (!r.label) { const p = players.find(x => x.id === r.id); r.label = p ? p.name : String(r.id); }
  });
  res.rows = sortRows(res.rows);
  res.ignored = ignored;
  res.input = res.input || eng.input;
  res.places = res.places || eng.places;
  res.placeLabel = res.placeLabel || eng.placeLabel;
  res.actionsFor = res.actionsFor || (() => []);
  res.winners = res.done ? res.rows.filter(r => r.rank === 1).map(r => r.id) : [];
  return res;
}

/** Vorab-Prüfung für die Eingabemaske (spiegelt compute). Liefert Fehlertext oder null. */
export function checkEvent(gameId, players, settings, events, playerId, type, payload) {
  const eng = ENGINES[gameId];
  if (!eng) return 'Unbekanntes Spiel';
  if (type === 'throw' && !(Number.isInteger(payload.v) && payload.v >= 0 && payload.v <= PINS)) return 'Ungültiger Wurf';
  const probeId = Number.MAX_SAFE_INTEGER;
  const probe = events.concat([{ id: probeId, player_id: playerId, type, payload, voided: false, confirmed: true }]);
  const res = compute(gameId, players, settings, probe);
  return res.ignored.includes(probeId) ? 'Das ist jetzt nicht möglich (alle Würfe schon eingetragen, Stelle belegt oder Spiel vorbei).' : null;
}
export const checkThrow = (gameId, players, settings, events, playerId, payload) =>
  checkEvent(gameId, players, settings, events, playerId, 'throw', payload);

export const PLACE_NAMES = PLACE_LABEL;
export const PLACE_KEYS = PLACES;
