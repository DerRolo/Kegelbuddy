// Gemeinsame Hilfen für die Spiel-Module.
export const PINS = 9;

/** Rangliste mit Gleichstand (1,1,3). dir: 'high' = höher ist besser, 'low' = niedriger ist besser. */
export function assignRanks(rows, dir) {
  const scored = rows.filter(r => r.score !== null && r.score !== undefined && !Number.isNaN(r.score));
  rows.forEach(r => { r.rank = null; });
  for (const r of scored) {
    r.rank = 1 + scored.filter(o => (dir === 'low' ? o.score < r.score : o.score > r.score)).length;
  }
  return rows;
}

export function sortRows(rows) {
  return rows.slice().sort((a, b) => {
    if (a.rank === null && b.rank === null) return a.seat - b.seat;
    if (a.rank === null) return 1;
    if (b.rank === null) return -1;
    return a.rank - b.rank || a.seat - b.seat;
  });
}

export function minCount(players, accepted) {
  return Math.min(...players.map(p => accepted.get(p.id).length));
}

/** Nächster Spieler in Sitzreihenfolge: wer in der aktuellen Runde noch nicht geworfen hat. */
export function nextPlayer(players, accepted, limit, order) {
  const list = order || players;
  const m = minCount(players, accepted);
  if (m >= limit) return null;
  const p = list.find(pl => accepted.get(pl.id).length === m);
  return p ? p.id : null;
}

/** Nächster Spieler nach `lastId` in Sitzreihenfolge, der `isOk` erfüllt. */
export function nextAfter(players, lastId, isOk) {
  if (!players.length) return null;
  let start = players.findIndex(p => p.id === lastId);
  for (let k = 1; k <= players.length; k++) {
    const p = players[(start + k + players.length) % players.length];
    if (isOk(p)) return p.id;
  }
  return null;
}

/** Teams: settings.teams = {spielerId: 0|1}. Ohne Angabe abwechselnd verteilt. */
export function teamInfo(players, settings) {
  const map = (settings && settings.teams) || {};
  const idx = new Map();
  players.forEach((p, i) => idx.set(p.id, map[p.id] === 0 || map[p.id] === 1 ? map[p.id] : i % 2));
  const teams = [[], []];
  players.forEach(p => teams[idx.get(p.id)].push(p));
  const label = t => `Team ${t + 1}` + (teams[t].length ? ' · ' + teams[t].map(p => p.name).join(', ') : '');
  return { teams, idx, label };
}

/** Sortierwert für Ausscheide-Spiele (niedriger = besser): Lebende nach Strichen, danach Ausgeschiedene (später raus = besser). */
export function elimScore(alive, strokes, deathSeq) {
  return alive ? strokes : 2000 - deathSeq;
}

export const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { [a, b] = [b, a % b]; } return a; };
