// Weitere Spiel-Module (Welle 2 und 3). Wertung strikt nach den Regeltexten im Spielearchiv.
// Wo der Regeltext etwas offenlässt, ist es eine Host-Einstellung (settingsSpec) – siehe SPIELANALYSE.md.
import { PINS, assignRanks, nextAfter, teamInfo, elimScore, gcd } from './engine-utils.js';

const isFail = v => v === 0 || v === 5; // Log In: Gosse oder 5

// =============================================================== Mensch ärgere Dich nicht
const maedn = {
  id: 's_maedn', name: 'Mensch ärgere Dich nicht', input: 'number',
  defaults: { target: 50 },
  settingsSpec: [{ key: 'target', label: 'Zielpunktzahl', type: 'number', default: 50, min: 10, max: 500 }],
  run({ players, settings, events, ignored }) {
    const target = settings.target;
    const tot = new Map(players.map(p => [p.id, 0]));
    let winner = null, last = null;
    for (const ev of events) {
      if (ev.type !== 'throw' || winner) { ignored.push(ev.id); continue; }
      const p = ev.player_id, v = ev.payload.v;
      const n = tot.get(p) + v;
      if (n > target) tot.set(p, 0);                         // über das Ziel hinaus → zurück auf 0
      else if (n === target) { tot.set(p, n); winner = p; }
      else {
        tot.set(p, n);
        if (v > 0) for (const q of players) if (q.id !== p && tot.get(q.id) === n) tot.set(q.id, 0); // rauswerfen
      }
      last = p;
    }
    const rows = players.map((p, i) => ({ id: p.id, seat: i, score: tot.get(p.id), display: String(tot.get(p.id)), detail: winner === p.id ? 'Ziel erreicht' : '' }));
    return { rows: assignRanks(rows, 'high'), dir: 'high', done: Boolean(winner), next: nextAfter(players, last, () => true) };
  },
};

// =============================================================== Log In (Solo & Team)
function loginRun({ players, settings, events, ignored }, team) {
  const ti = team ? teamInfo(players, settings) : null;
  const units = team ? [0, 1] : players.map(p => p.id);
  const keyOf = p => (team ? ti.idx.get(p) : p);
  const base = new Map(units.map(u => [u, 0])), pend = new Map(units.map(u => [u, 0])), cnt = new Map(units.map(u => [u, 0]));
  let winner = null, last = null, turn = 0, allDone = false;
  const sizeOf = u => (team ? Math.max(1, ti.teams[u].length) : 1);
  for (const ev of events) {
    if (winner !== null || allDone) { ignored.push(ev.id); continue; }
    const u = keyOf(ev.player_id);
    if (!base.has(u)) { ignored.push(ev.id); continue; }
    if (ev.type === 'throw') {
      const v = ev.payload.v;
      if (isFail(v)) { pend.set(u, 0); if (team && settings.failEndsTurn) turn = 1 - u; } else pend.set(u, pend.get(u) + v);
      cnt.set(u, cnt.get(u) + 1);
    } else if (ev.type === 'action' && ev.payload.a === 'log') {
      base.set(u, base.get(u) + pend.get(u)); pend.set(u, 0);
      if (team) turn = 1 - u;
      else if (base.get(u) > 0) for (const q of units) if (q !== u && base.get(q) === base.get(u)) { base.set(q, 0); pend.set(q, 0); } // rauswerfen
      if (settings.target > 0 && base.get(u) >= settings.target) winner = u;
    } else { ignored.push(ev.id); continue; }
    last = ev.player_id;
    if (settings.throwsEach > 0 && units.every(x => cnt.get(x) >= settings.throwsEach * sizeOf(x))) allDone = true;
  }
  const rows = units.map((u, i) => {
    const label = team ? ti.label(u) : undefined;
    return { id: team ? 'T' + u : u, seat: i, label, score: base.get(u), display: String(base.get(u)), detail: pend.get(u) ? `+${pend.get(u)} noch nicht gesichert` : '' };
  });
  const done = winner !== null || allDone;
  let next;
  if (team) {
    const t = turn, mem = ti.teams[t];
    next = mem.length ? mem[cnt.get(t) % mem.length].id : null;
  } else next = nextAfter(players, last, () => true);
  const res = { rows: assignRanks(rows, 'high'), dir: 'high', done, next };
  if (team) res.nextRow = 'T' + turn;
  res.actionsFor = pid => {
    const u = keyOf(pid);
    return base.has(u) ? [{ label: `Loggen${pend.get(u) ? ` (+${pend.get(u)} sichern)` : ''}`, type: 'action', payload: { a: 'log' } }] : [];
  };
  return res;
}
const loginSpec = [
  { key: 'target', label: 'Zielpunktzahl (0 = aus)', type: 'number', default: 100, min: 0, max: 2000 },
  { key: 'throwsEach', label: 'Würfe pro Spieler (0 = aus)', type: 'number', default: 0, min: 0, max: 100 },
];
const loginSolo = { id: 's_login_solo', name: 'Log In (Solo)', input: 'number', defaults: { target: 100, throwsEach: 0 }, settingsSpec: loginSpec, run: c => loginRun(c, false) };
const loginTeam = {
  id: 's_login_team', name: 'Log In (Team)', input: 'number', teamGame: true,
  defaults: { target: 100, throwsEach: 0, failEndsTurn: false },
  settingsSpec: loginSpec.concat([{ key: 'failEndsTurn', label: 'Nach Gosse/5 ist das andere Team dran', type: 'checkbox', default: false }]),
  run: c => loginRun(c, true),
};

// =============================================================== Tannenbaum (Team)
const TREE = [1, 2, 3, 4, 5, 4, 3, 2, 1];
const tannenbaum = {
  id: 's_tannenbaum', name: 'Tannenbaum', input: 'number', teamGame: true,
  defaults: { joker: 0 },
  settingsSpec: [{ key: 'joker', label: 'Joker-Zahl', type: 'select', default: 0, options: [{ v: 0, l: 'Kein Joker' }].concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ({ v: n, l: String(n) }))) }],
  run({ players, settings, events, ignored }) {
    const ti = teamInfo(players, settings);
    const rem = [TREE.slice(), TREE.slice()], credit = [0, 0];
    let winner = null, last = null;
    const total = t => rem[t].reduce((s, x) => s + x, 0);
    for (const ev of events) {
      if (winner !== null) { ignored.push(ev.id); continue; }
      const t = ti.idx.get(ev.player_id);
      if (ev.type === 'throw') {
        const v = ev.payload.v;
        if (v >= 1 && rem[t][v - 1] > 0) rem[t][v - 1]--;
        else if (v >= 1 && settings.joker === v && rem[t][v - 1] === 0) credit[t]++;
      } else if (ev.type === 'action' && ev.payload.a === 'joker') {
        const n = ev.payload.n;
        if (!(credit[t] > 0 && Number.isInteger(n) && n >= 1 && n <= 9 && rem[t][n - 1] > 0)) { ignored.push(ev.id); continue; }
        credit[t]--; rem[t][n - 1]--;
      } else { ignored.push(ev.id); continue; }
      last = ev.player_id;
      if (total(t) === 0) winner = t;
    }
    const rows = [0, 1].map(t => ({
      id: 'T' + t, seat: t, label: ti.label(t), score: total(t), display: `${total(t)} offen`,
      detail: rem[t].map((c, i) => `${i + 1}:${c}`).join('  ') + (credit[t] ? `  · Joker ×${credit[t]}` : ''),
    }));
    const lastTeam = last ? ti.idx.get(last) : 1;
    const nt = 1 - lastTeam, mem = ti.teams[nt];
    const res = { rows: assignRanks(rows, 'low'), dir: 'low', done: winner !== null, next: mem.length ? mem[0].id : null };
    res.nextRow = 'T' + nt;
    res.actionsFor = pid => {
      const t = ti.idx.get(pid);
      if (!credit[t]) return [];
      return rem[t].map((c, i) => c > 0 ? { label: `Joker → ${i + 1}`, type: 'action', payload: { a: 'joker', n: i + 1 } } : null).filter(Boolean);
    };
    return res;
  },
};

// =============================================================== Sargspiel
const SARG_BUTTONS = [
  { label: 'Kegel gefallen (nichts passiert)', a: 'ok' },
  { label: 'Daneben (Strich)', a: 'daneben' },
  { label: '2. Wurf: Rest steht (Strich)', a: 'zweiter_fehl' },
  { label: 'Abgeräumt (Vorgänger bekommt Strich)', a: 'abgeraeumt' },
  { label: 'Auf die Vollen (Kringel)', a: 'vollen' },
];
const sarg = {
  id: 's_sarg', name: 'Sargspiel', input: 'none',
  defaults: { limit: 13 },
  settingsSpec: [{ key: 'limit', label: 'Striche bis zum Tod', type: 'number', default: 13, min: 3, max: 30 }],
  run({ players, settings, events, ignored }) {
    const st = new Map(players.map(p => [p.id, { strokes: 0, stars: 0, rings: 0, dead: false, death: null }]));
    let deaths = 0, last = null;
    const alive = () => players.filter(p => !st.get(p.id).dead);
    const stroke = id => { const s = st.get(id); s.strokes++; if (s.strokes >= settings.limit && !s.dead) { s.dead = true; s.death = deaths++; } };
    for (const ev of events) {
      const s = st.get(ev.player_id);
      if (ev.type !== 'action' || !s || s.dead || (players.length > 1 && alive().length <= 1)) { ignored.push(ev.id); continue; }
      const a = ev.payload.a, p = ev.player_id;
      if (a === 'ok') { /* nichts */ }
      else if (a === 'daneben' || a === 'zweiter_fehl') stroke(p);
      else if (a === 'abgeraeumt') {
        s.stars++; if (s.stars >= 3) { s.stars -= 3; s.strokes = Math.max(0, s.strokes - 1); }
        const al = alive(), i = al.findIndex(x => x.id === p);
        if (al.length > 1) stroke(al[(i - 1 + al.length) % al.length].id);
      } else if (a === 'vollen') { s.rings++; if (s.rings >= 3) { s.rings -= 3; stroke(p); } }
      else { ignored.push(ev.id); continue; }
      last = p;
    }
    const rows = players.map((p, i) => {
      const s = st.get(p.id);
      return { id: p.id, seat: i, score: elimScore(!s.dead, s.strokes, s.death), display: s.dead ? '†' : `${s.strokes}/${settings.limit}`, detail: `Striche ${s.strokes} · Sterne ${s.stars} · Kringel ${s.rings}${s.dead ? ' · ausgeschieden' : ''}` };
    });
    const al = alive();
    const done = players.length > 1 && al.length <= 1;
    const res = { rows: assignRanks(rows, 'low'), dir: 'low', done, next: nextAfter(players, last, p => !st.get(p.id).dead) };
    res.actionsFor = pid => (st.get(pid) && !st.get(pid).dead ? SARG_BUTTONS.map(b => ({ label: b.label, type: 'action', payload: { a: b.a } })) : []);
    return res;
  },
};

// =============================================================== Schiffe versenken
// Segelboot mit 7 Strichen (Zeichnung vom Auftraggeber). Bei jedem Treffer wird ein Strich
// vom Mast aus weggenommen: Mast, Segel oben, Segel unten, Rumpf links, Rumpf rechts, Rumpf unten, Balken.
export const BOAT_ORDER = ['mast', 'segel_oben', 'segel_unten', 'rumpf_links', 'rumpf_rechts', 'rumpf_unten', 'balken'];
const schiffe = {
  id: 's_schiffe', name: 'Schiffe versenken', input: 'number',
  defaults: { boatStrokes: 7 },
  settingsSpec: [{ key: 'boatStrokes', label: 'Striche pro Boot (Segelboot = 7)', type: 'number', default: 7, min: 2, max: 30, required: true }],
  run({ players, settings, events, ignored }) {
    const boat = settings.boatStrokes;
    if (!(boat >= 2)) return { rows: players.map((p, i) => ({ id: p.id, seat: i, rank: null, score: null, display: '–' })), done: false, next: null, setupError: 'Striche pro Boot fehlen.' };
    const sinkHits = boat; // Das Boot sinkt, wenn alle Striche weg sind – der Balken fällt zuletzt
    const st = new Map(players.map(p => [p.id, { hits: 0, dead: false, death: null }]));
    let deaths = 0, last = null;
    const alive = () => players.filter(p => !st.get(p.id).dead);
    for (const ev of events) {
      const s = st.get(ev.player_id);
      if (ev.type !== 'throw' || !s || s.dead || (players.length > 1 && alive().length <= 1)) { ignored.push(ev.id); continue; }
      const al = alive(), i = al.findIndex(x => x.id === ev.player_id);
      // v Plätze weiter im Kreis der lebenden Spieler. Gosse (0) und jede Zahl, die im Kreis wieder bei
      // einem selbst landet, ist ein Eigentreffer.
      const target = st.get(al[(i + ev.payload.v) % al.length].id);
      target.hits++;
      if (target.hits >= sinkHits && !target.dead) { target.dead = true; target.death = deaths++; }
      last = ev.player_id;
    }
    const rows = players.map((p, i) => {
      const s = st.get(p.id);
      return {
        id: p.id, seat: i, score: elimScore(!s.dead, s.hits, s.death), display: s.dead ? '†' : `${s.hits}/${sinkHits}`,
        detail: s.dead ? 'Boot versenkt' : `Noch ${sinkHits - s.hits} Treffer bis zum Untergang`,
        boat: boat === 7 ? { hits: s.hits, dead: s.dead } : null,
      };
    });
    return { rows: assignRanks(rows, 'low'), dir: 'low', done: players.length > 1 && alive().length <= 1, next: nextAfter(players, last, p => !st.get(p.id).dead) };
  },
};

// =============================================================== Wie du mir, so ich dir
const wiedumir = {
  id: 's_wiedumir', name: 'Wie du mir, so ich dir', input: 'number',
  defaults: { mode: 'rounds', rounds: 10, limit: 20 },
  settingsSpec: [
    { key: 'mode', label: 'Spielende', type: 'select', default: 'rounds', options: [{ v: 'rounds', l: 'Feste Durchgänge, wenigste Striche gewinnt' }, { v: 'elim', l: 'Ausscheiden bei Strichlimit' }] },
    { key: 'rounds', label: 'Durchgänge (bei fester Zahl)', type: 'number', default: 10, min: 1, max: 100 },
    { key: 'limit', label: 'Striche bis zum Ausscheiden', type: 'number', default: 20, min: 2, max: 100 },
  ],
  run({ players, settings, events, ignored }) {
    const ent = new Map(players.map(p => [p.id, []]));
    const strokes = new Map(players.map(p => [p.id, 0]));
    const dead = new Map(), alive = new Set(players.map(p => p.id));
    let round = 0, done = false, deaths = 0, last = null;
    const order = () => players.filter(p => alive.has(p.id));
    const complete = () => {
      const al = order();
      const val = id => ent.get(id)[round];
      for (const p of al) if (val(p.id).v === null) strokes.set(p.id, strokes.get(p.id) + 1); // ungültig = immer ein Strich
      const n = al.length, pairs = n === 2 ? 1 : n;
      for (let i = 0; i < pairs && n > 1; i++) {
        const a = al[i], b = al[(i + 1) % n], x = val(a.id).v, y = val(b.id).v;
        if (x === null || y === null || x === y) continue;                 // bei Gleichstand entfällt der Strich
        const loser = x > y ? b : a;
        strokes.set(loser.id, strokes.get(loser.id) + 1);
      }
      round++;
      if (settings.mode === 'elim') {
        for (const p of al) if (strokes.get(p.id) >= settings.limit) { alive.delete(p.id); dead.set(p.id, deaths++); }
        if (alive.size <= 1) done = true;
      } else if (round >= settings.rounds) done = true;
    };
    for (const ev of events) {
      const p = ev.player_id;
      const isThrow = ev.type === 'throw', isInvalid = ev.type === 'action' && ev.payload.a === 'ungueltig';
      if (done || !alive.has(p) || (!isThrow && !isInvalid) || ent.get(p).length > round) { ignored.push(ev.id); continue; }
      ent.get(p).push({ v: isThrow ? ev.payload.v : null });
      last = p;
      if (order().every(q => ent.get(q.id).length > round)) complete();
    }
    const rows = players.map((q, i) => {
      const isDead = dead.has(q.id);
      return { id: q.id, seat: i, score: settings.mode === 'elim' ? elimScore(!isDead, strokes.get(q.id), dead.get(q.id)) : strokes.get(q.id), display: isDead ? '†' : `${strokes.get(q.id)}`, detail: isDead ? 'ausgeschieden' : 'Striche' };
    });
    const next = (order().find(q => ent.get(q.id).length === round) || {}).id || null;
    const res = { rows: assignRanks(rows, 'low'), dir: 'low', done, next, round: round + 1, totalRounds: settings.mode === 'rounds' ? settings.rounds : null };
    res.actionsFor = pid => (alive.has(pid) ? [{ label: 'Ungültiger Wurf (Strich)', type: 'action', payload: { a: 'ungueltig' } }] : []);
    return res;
  },
};

// =============================================================== Rechenkette
const OPS = ['+', '−', '×', ':'];
const fr = (n, d = 1n) => { if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; return { k: 'f', n: n / g, d: d / g }; };
function applyOp(op, x, y) {
  const Y = BigInt(y);
  if (x.k === 'nan') return x;
  if (x.k === 'inf') {
    if (op === '+' || op === '−') return x;
    if (op === '×') return y > 0 ? x : y < 0 ? { k: 'inf', s: -x.s } : { k: 'nan' };
    return y === 0 ? x : y > 0 ? x : { k: 'inf', s: -x.s };
  }
  if (op === '+') return fr(x.n + Y * x.d, x.d);
  if (op === '−') return fr(x.n - Y * x.d, x.d);
  if (op === '×') return fr(x.n * Y, x.d);
  if (y === 0) return x.n === 0n ? { k: 'nan' } : { k: 'inf', s: x.n > 0n ? 1 : -1 }; // Division durch 0
  return fr(x.n, x.d * Y);
}
function fmtVal(v) {
  if (v.k === 'nan') return 'nicht definiert';
  if (v.k === 'inf') return v.s > 0 ? '∞' : '−∞';
  if (v.d === 1n) return String(v.n).replace('-', '−');
  const num = Number(v.n) / Number(v.d), s = (Math.round(num * 1000) / 1000).toString().replace('.', ',').replace('-', '−');
  return Math.abs(num * 1000 - Math.round(num * 1000)) > 1e-9 ? '≈ ' + s : s;
}
const rechenkette = {
  id: 's_rechenkette', name: 'Rechenkette', input: 'number',
  defaults: { placement: 'order' },
  settingsSpec: [{ key: 'placement', label: 'Platzierung der Würfe (laut Regeltext noch offen)', type: 'select', default: 'order', options: [{ v: 'order', l: 'Strikt in Wurfreihenfolge' }, { v: 'free', l: 'Frei platzieren' }] }],
  run({ players, settings, events, ignored }) {
    const free = settings.placement === 'free';
    const slots = new Map(players.map(p => [p.id, [null, null, null, null, null]]));
    for (const ev of events) {
      const arr = slots.get(ev.player_id);
      if (ev.type !== 'throw' || !arr) { ignored.push(ev.id); continue; }
      let i;
      if (free) { i = parseInt(ev.payload.place, 10) - 1; if (!(i >= 0 && i < 5) || arr[i] !== null) { ignored.push(ev.id); continue; } }
      else { i = arr.indexOf(null); if (i < 0) { ignored.push(ev.id); continue; } }
      arr[i] = ev.payload.v;
    }
    const rows = players.map((p, i) => {
      const a = slots.get(p.id), filled = a.filter(x => x !== null).length;
      const eq = a.map((x, k) => (k ? OPS[k - 1] + ' ' : '') + (x === null ? '_' : x)).join(' ');
      let score = null, display = '…';
      if (filled === 5) {
        let v = fr(BigInt(a[0]));
        for (let k = 1; k < 5; k++) v = applyOp(OPS[k - 1], v, a[k]);
        display = fmtVal(v);
        score = v.k === 'f' ? Number(v.n) / Number(v.d) : v.k === 'inf' ? v.s * Infinity : null;
      }
      return { id: p.id, seat: i, score, display, detail: eq, thrown: filled, free: a.map((x, k) => (x === null ? String(k + 1) : null)).filter(Boolean) };
    });
    const m = Math.min(...rows.map(r => r.thrown));
    const first = rows.find(r => r.thrown === m);
    const res = { rows: assignRanks(rows, 'high'), dir: 'high', done: rows.every(r => r.thrown >= 5), next: m >= 5 ? null : first.id, round: Math.min(m + 1, 5), totalRounds: 5 };
    if (free) { res.input = 'number+place'; res.places = ['1', '2', '3', '4', '5']; res.placeLabel = { 1: 'Zahl 1', 2: 'Zahl 2', 3: 'Zahl 3', 4: 'Zahl 4', 5: 'Zahl 5' }; }
    return res;
  },
};

// =============================================================== Bingo
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
function shuffled(rnd) { const a = [1, 2, 3, 4, 5, 6, 7, 8, 9]; for (let i = 8; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const bingo = {
  id: 's_bingo', name: 'Bingo', input: 'number',
  defaults: { mode: 'shared', diagonals: true },
  settingsSpec: [
    { key: 'mode', label: 'Felder', type: 'select', default: 'shared', options: [{ v: 'shared', l: 'Ein gemeinsames Feld' }, { v: 'own', l: 'Jeder bekommt ein eigenes Feld' }] },
    { key: 'diagonals', label: 'Diagonalen zählen', type: 'checkbox', default: true },
  ],
  prepare(settings, ids, rnd) {
    const s = Object.assign({}, settings);
    if (s.mode === 'own') { s.boards = {}; ids.forEach(id => { s.boards[id] = shuffled(rnd).join(''); }); }
    else s.board = shuffled(rnd).join('');
    return s;
  },
  run({ players, settings, events, ignored }) {
    const own = settings.mode === 'own';
    const parse = str => (typeof str === 'string' && /^[1-9]{9}$/.test(str) ? str.split('').map(Number) : null);
    const boardOf = id => parse(own ? (settings.boards || {})[id] : settings.board);
    if (players.some(p => !boardOf(p.id))) return { rows: players.map((p, i) => ({ id: p.id, seat: i, rank: null, score: null, display: '–' })), done: false, next: null, setupError: 'Bingo-Feld fehlt.' };
    const marks = new Map(players.map(p => [p.id, new Set()]));
    const lines = settings.diagonals === false ? LINES.slice(0, 6) : LINES;
    let winner = null, last = null;
    for (const ev of events) {
      if (ev.type !== 'throw' || winner) { ignored.push(ev.id); continue; }
      const v = ev.payload.v, b = boardOf(ev.player_id);
      if (v >= 1) { const i = b.indexOf(v); if (own) { if (i >= 0) marks.get(ev.player_id).add(i); } else b.forEach((n, k) => { if (n === v) marks.get(ev.player_id).add(k); }); }
      last = ev.player_id;
      if (lines.some(l => l.every(i => marks.get(ev.player_id).has(i)))) winner = ev.player_id;
    }
    const rows = players.map((p, i) => ({ id: p.id, seat: i, score: marks.get(p.id).size + (winner === p.id ? 100 : 0), display: winner === p.id ? 'BINGO' : `${marks.get(p.id).size}`, detail: 'Felder' }));
    const grids = own
      ? players.map(p => ({ title: p.name, cells: boardOf(p.id).map((n, k) => ({ t: n, m: marks.get(p.id).has(k) })) }))
      : [{ title: 'Gemeinsames Feld', cells: boardOf(players[0].id).map((n, k) => ({ t: n, m: players.filter(p => marks.get(p.id).has(k)).map(p => (p.name[0] || '?').toUpperCase()).join('') })) }];
    return { rows: assignRanks(rows, 'high'), dir: 'high', done: Boolean(winner), next: nextAfter(players, last, () => true), grids };
  },
};

// =============================================================== Fuchsjagd
const BILDER = { alle9: 200, kranz: 300, koenig: 90 };
const fuchsjagd = {
  id: 's_fuchsjagd', name: 'Fuchsjagd', input: 'number', needsFox: true,
  defaults: { target: 100, head: 2, variant: 'normal', overtake: 'single' },
  settingsSpec: [
    { key: 'fox', label: 'Fuchs', type: 'player' },
    { key: 'target', label: 'Ziel des Fuchses (Variante Kegelbilder: 500)', type: 'number', default: 100, min: 10, max: 2000 },
    { key: 'head', label: 'Vorsprung des Fuchses (Würfe)', type: 'select', default: 2, options: [{ v: 2, l: '2 Würfe' }, { v: 3, l: '3 Würfe (Anfänger)' }] },
    { key: 'variant', label: 'Wertung', type: 'select', default: 'normal', options: [{ v: 'normal', l: 'Jeder gefallene Kegel = 1 Punkt' }, { v: 'bilder', l: 'Variante für Geübte (Kegelbilder)' }] },
    { key: 'overtake', label: 'Überholt, wenn …', type: 'select', default: 'single', options: [{ v: 'single', l: 'ein einzelner Jäger mehr hat als der Fuchs' }, { v: 'sum', l: 'alle Jäger zusammen mehr haben' }] },
  ],
  run({ players, settings, events, ignored }) {
    const fox = settings.fox, bilder = settings.variant === 'bilder';
    const hunters = players.filter(p => p.id !== fox);
    const tot = new Map(players.map(p => [p.id, 0]));
    let foxThrows = 0, hunterThrows = 0, result = null;
    const pts = ev => {
      const v = ev.payload.v, pl = ev.payload.place;
      if (!bilder) return v;
      if (BILDER[pl]) return BILDER[pl];
      if (pl === 'steht') return 5 * v;
      if (pl === 'faellt') return 10 * v;
      return null;
    };
    for (const ev of events) {
      const p = ev.player_id;
      const pt = ev.type === 'throw' && tot.has(p) ? pts(ev) : null;
      if (result || pt === null) { ignored.push(ev.id); continue; }
      tot.set(p, tot.get(p) + pt);
      if (p === fox) { foxThrows++; if (tot.get(fox) >= settings.target) result = 'fox'; }
      else {
        hunterThrows++;
        const over = settings.overtake === 'sum' ? hunters.reduce((s, h) => s + tot.get(h.id), 0) : tot.get(p);
        if (over > tot.get(fox)) result = 'hunters';
      }
    }
    const rows = players.map((p, i) => ({ id: p.id, seat: i, score: tot.get(p.id), display: String(tot.get(p.id)), detail: p.id === fox ? 'Fuchs' : 'Jäger' }));
    if (result) {
      rows.forEach(r => { const isFox = r.id === fox; r.rank = (result === 'fox') === isFox ? 1 : 2; });
    } else assignRanks(rows, 'high');
    let next = null;
    if (hunters.length) {
      if (foxThrows < settings.head) next = fox;
      else { const f = foxThrows - settings.head; next = hunterThrows === f ? hunters[hunterThrows % hunters.length].id : fox; }
    }
    const res = { rows, dir: 'high', done: result !== null, next, fixedRanks: true, phase: result === 'fox' ? 'Fuchs gewinnt' : result === 'hunters' ? 'Jäger gewinnen' : undefined };
    if (bilder) { res.input = 'number+place'; res.places = ['steht', 'faellt']; res.placeLabel = { steht: 'Vorderkegel steht', faellt: 'Vorderkegel fällt' }; }
    res.actionsFor = () => (bilder ? [
      { label: 'Alle Neune (200)', type: 'throw', payload: { v: 9, place: 'alle9' } },
      { label: 'Kranz (300)', type: 'throw', payload: { v: 8, place: 'kranz' } },
      { label: 'Königsstraße (90)', type: 'throw', payload: { v: 3, place: 'koenig' } },
    ] : []);
    return res;
  },
};

export const MORE_ENGINES = [maedn, loginSolo, loginTeam, tannenbaum, sarg, schiffe, wiedumir, rechenkette, bingo, fuchsjagd];
