import test from 'node:test';
import assert from 'node:assert/strict';
import { compute, checkThrow, checkEvent, ENGINES } from './engines.js';

const P = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), name: 'P' + (i + 1) }));
let eid = 0;
const th = (pid, v, place) => ({ id: ++eid, player_id: pid, type: 'throw', payload: place ? { v, place } : { v }, voided: false });
const score = (res, id) => res.rows.find(r => r.id === id);

test('In die Vollen: Summe, Rangfolge, Ende nach 3 Würfen', () => {
  const pl = P(2); const ev = [];
  [[7, 8, 9], [5, 5, 5]].forEach((a, i) => a.forEach(v => ev.push(th(pl[i].id, v))));
  const r = compute('s_indievollen', pl, {}, ev);
  assert.equal(score(r, 'p1').score, 24);
  assert.equal(score(r, 'p2').score, 15);
  assert.equal(score(r, 'p1').rank, 1);
  assert.equal(r.done, true);
  assert.deepEqual(r.winners, ['p1']);
});

test('In die Vollen: vierter Wurf wird ignoriert, Gleichstand teilt Platz', () => {
  const pl = P(3); const ev = [];
  for (let k = 0; k < 4; k++) ev.push(th('p1', 9));
  [5, 5, 5].forEach(v => { ev.push(th('p2', v)); ev.push(th('p3', v)); });
  const r = compute('s_indievollen', pl, {}, ev);
  assert.equal(r.ignored.length, 1);
  assert.equal(score(r, 'p1').score, 27);
  assert.equal(score(r, 'p2').rank, 2);
  assert.equal(score(r, 'p3').rank, 2);
});

test('Stornierte Würfe zählen nicht', () => {
  const pl = P(1); const a = th('p1', 9); a.voided = true;
  const r = compute('s_indievollen', pl, {}, [a, th('p1', 3)]);
  assert.equal(score(r, 'p1').score, 3);
});

test('Berg- und Talbahn: Bergfahrt addiert, Talfahrt subtrahiert, Pudel Tal = 10', () => {
  const pl = P(1); const ev = [];
  [5, 5, 5, 5, 5].forEach(v => ev.push(th('p1', v)));      // +25
  [0, 3, 0, 1, 2].forEach(v => ev.push(th('p1', v)));      // −10 −3 −10 −1 −2 = −26
  const r = compute('s_bergtal', pl, {}, ev);
  assert.equal(score(r, 'p1').score, -1);
  assert.equal(r.done, true);
  // Pudel in der Bergfahrt zählt 0
  const r2 = compute('s_bergtal', pl, {}, [th('p1', 0)]);
  assert.equal(score(r2, 'p1').score, 0);
  assert.equal(r2.phase, 'Bergfahrt');
});

test('Hohe Hausnummer: Stellen, Gosse = 0, höchste Zahl gewinnt', () => {
  const pl = P(2); const ev = [
    th('p1', 7, 'h'), th('p1', 0, 'z'), th('p1', 4, 'e'),
    th('p2', 7, 'h'), th('p2', 5, 'z'), th('p2', 2, 'e'),
  ];
  const r = compute('s_hohehaus', pl, {}, ev);
  assert.equal(score(r, 'p1').score, 704);
  assert.equal(score(r, 'p2').score, 752);
  assert.equal(score(r, 'p2').rank, 1);
  assert.equal(r.done, true);
});

test('Niedrige Hausnummer: Gosse = 9, niedrigste Zahl gewinnt', () => {
  const pl = P(2); const ev = [
    th('p1', 0, 'h'), th('p1', 1, 'z'), th('p1', 2, 'e'),   // 9 1 2 = 912
    th('p2', 1, 'h'), th('p2', 1, 'z'), th('p2', 1, 'e'),   // 111
  ];
  const r = compute('s_niedrighaus', pl, {}, ev);
  assert.equal(score(r, 'p1').score, 912);
  assert.equal(score(r, 'p2').rank, 1);
});

test('Hausnummer: belegte Stelle und unvollständige Zahl', () => {
  const pl = P(1);
  const ev = [th('p1', 5, 'h'), th('p1', 6, 'h')];
  const r = compute('s_hohehaus', pl, {}, ev);
  assert.equal(r.ignored.length, 1);
  assert.equal(score(r, 'p1').score, null);
  assert.equal(score(r, 'p1').display, '5––');
  assert.equal(checkThrow('s_hohehaus', pl, {}, ev, 'p1', { v: 1, place: 'h' }) !== null, true);
  assert.equal(checkThrow('s_hohehaus', pl, {}, ev, 'p1', { v: 1, place: 'z' }), null);
});

test('Miteinander: Beispiele aus dem Regeltext (6+6 → je 12, 5+5+5 → je 15)', () => {
  let r = compute('s_miteinander', P(2), {}, [th('p1', 6), th('p2', 6), th('p1', 3), th('p2', 4)]);
  assert.equal(score(r, 'p1').score, 12 + 3);
  assert.equal(score(r, 'p2').score, 12 + 4);
  assert.equal(r.done, true);
  r = compute('s_miteinander', P(3), {}, [th('p1', 5), th('p2', 5), th('p3', 5)]);
  assert.equal(score(r, 'p1').score, 15);
  assert.equal(score(r, 'p3').score, 15);
  assert.equal(r.done, false);
});

test('Miteinander: unvollständiger Durchgang wird noch nicht gewertet', () => {
  const r = compute('s_miteinander', P(3), {}, [th('p1', 5), th('p2', 5)]);
  assert.equal(score(r, 'p1').score, 0);
  assert.equal(r.next, 'p3');
});

test('Miteinander: Eröffner wechselt pro Durchgang', () => {
  const pl = P(3);
  const ev = [th('p1', 1), th('p2', 2), th('p3', 3)];
  const r = compute('s_miteinander', pl, {}, ev);
  assert.equal(r.round, 2);
  assert.equal(r.next, 'p2');
});

test('Ungültige Werte und fremde Spieler werden ignoriert', () => {
  const pl = P(1);
  const r = compute('s_indievollen', pl, {}, [th('p1', 10), th('p1', -1), th('x', 3), th('p1', 4)]);
  assert.equal(r.ignored.length, 3);
  assert.equal(score(r, 'p1').score, 4);
});

test('Alle 15 Spiele sind registriert', () => {
  assert.equal(Object.keys(ENGINES).length, 15);
  for (const id of ['s_indievollen','s_bergtal','s_hohehaus','s_niedrighaus','s_miteinander','s_maedn','s_login_solo','s_login_team',
    's_tannenbaum','s_sarg','s_schiffe','s_wiedumir','s_rechenkette','s_bingo','s_fuchsjagd']) assert.ok(ENGINES[id], id);
});

const ac = (pid, a, extra) => ({ id: ++eid, player_id: pid, type: 'action', payload: Object.assign({ a }, extra || {}), voided: false });

test('Mensch ärgere Dich nicht: Rauswerfen (Beispiel 17), Überschreiten, Sieg bei 50', () => {
  const pl = P(3);
  let r = compute('s_maedn', pl, {}, [th('p1', 9), th('p1', 8), th('p3', 5), th('p2', 9), th('p2', 8)]);   // p1=17, p2 erreicht 17 → p1 raus
  assert.equal(score(r, 'p1').score, 0);
  assert.equal(score(r, 'p2').score, 17);
  r = compute('s_maedn', P(2), { target: 20 }, [th('p1', 9), th('p1', 9), th('p1', 9)]);       // 27 > 20 → 0
  assert.equal(score(r, 'p1').score, 0);
  r = compute('s_maedn', P(2), { target: 20 }, [th('p1', 9), th('p1', 9), th('p1', 2), th('p2', 5)]);
  assert.equal(r.done, true); assert.deepEqual(r.winners, ['p1']);
  assert.equal(r.ignored.length, 1);
});

test('Log In Solo: Gosse/5 verliert ungesicherte Punkte, Loggen sichert, Rauswerfen', () => {
  const pl = P(2);
  let r = compute('s_login_solo', pl, {}, [th('p1', 7), th('p1', 8), ac('p1', 'log'), th('p1', 3), th('p1', 5)]);
  assert.equal(score(r, 'p1').score, 15);
  assert.equal(score(r, 'p1').detail, '');
  r = compute('s_login_solo', pl, {}, [th('p2', 6), th('p2', 9), ac('p2', 'log'), th('p1', 7), th('p1', 8), ac('p1', 'log')]);
  assert.equal(score(r, 'p2').score, 0);   // p1 erreicht 15 wie p2 → p2 raus
  assert.equal(score(r, 'p1').score, 15);
  r = compute('s_login_solo', pl, { target: 20 }, [th('p1', 9), th('p1', 9), th('p1', 4), ac('p1', 'log')]);
  assert.equal(r.done, true);
});

test('Log In Team: Teams, Loggen wechselt das Team', () => {
  const pl = P(4);
  const r = compute('s_login_team', pl, { teams: { p1: 0, p3: 0, p2: 1, p4: 1 } }, [th('p1', 6), th('p3', 4), ac('p1', 'log'), th('p2', 7), th('p4', 0)]);
  assert.equal(score(r, 'T0').score, 10);
  assert.equal(score(r, 'T1').score, 0);
  assert.ok(['p2', 'p4'].includes(compute('s_login_team', pl, { teams: { p1: 0, p3: 0, p2: 1, p4: 1 } }, [ac('p1', 'log')]).next));
});

test('Tannenbaum: Zahlen streichen, Joker, Sieg', () => {
  const pl = P(2);
  const teams = { p1: 0, p2: 1 };
  let r = compute('s_tannenbaum', pl, { teams }, [th('p1', 1), th('p1', 1), th('p1', 2)]);   // zweite 1 ist bereits gestrichen
  assert.equal(score(r, 'T0').score, 25 - 2);
  r = compute('s_tannenbaum', pl, { teams, joker: 1 }, [th('p1', 1), th('p1', 1), ac('p1', 'joker', { n: 9 })]);
  assert.equal(score(r, 'T0').score, 25 - 2);
  assert.equal(r.ignored.length, 0);
  r = compute('s_tannenbaum', pl, { teams }, [ac('p1', 'joker', { n: 9 })]);
  assert.equal(r.ignored.length, 1);
  const all = []; [1,2,2,3,3,3,4,4,4,4,5,5,5,5,5,6,6,6,6,7,7,7,8,8,9].forEach(v => all.push(th('p2', v)));
  r = compute('s_tannenbaum', pl, { teams }, all);
  assert.equal(r.done, true); assert.deepEqual(r.winners, ['T1']);
});

test('Sargspiel: Striche, Sternchen löschen Strich, Vorgänger-Strich, Tod bei 13', () => {
  const pl = P(3);
  let r = compute('s_sarg', pl, {}, [ac('p2', 'abgeraeumt')]);          // Vorgänger p1 bekommt Strich, p2 Stern
  assert.equal(score(r, 'p1').display, '1/13');
  r = compute('s_sarg', pl, {}, [ac('p1', 'daneben'), ac('p1', 'abgeraeumt'), ac('p1', 'abgeraeumt'), ac('p1', 'abgeraeumt')]);
  assert.match(score(r, 'p1').detail, /Sterne 0/);
  const ev = []; for (let i = 0; i < 3; i++) ev.push(ac('p1', 'vollen'));
  r = compute('s_sarg', pl, {}, ev);
  assert.equal(score(r, 'p1').display, '1/13');                           // 3 Kringel = 1 Strich
  const dead = []; for (let i = 0; i < 13; i++) dead.push(ac('p2', 'daneben'));
  r = compute('s_sarg', pl, {}, dead);
  assert.equal(score(r, 'p2').display, '†');
  assert.equal(r.done, false);
  const dead3 = dead.concat(Array.from({ length: 13 }, () => ac('p3', 'daneben')));
  r = compute('s_sarg', pl, {}, dead3);
  assert.equal(r.done, true); assert.deepEqual(r.winners, ['p1']);
});

test('Schiffe versenken: Segelboot (7 Striche, Balken zuletzt), Eigentreffer, Untergang', () => {
  const pl = P(3);
  assert.ok(compute('s_schiffe', pl, { boatStrokes: 0 }, []).setupError);
  assert.equal(compute('s_schiffe', pl, {}, []).setupError, undefined);        // Vorgabe 7
  let r = compute('s_schiffe', pl, {}, [th('p1', 4)]);                          // 4 weiter von p1 → p2
  assert.equal(score(r, 'p2').display, '1/7');
  assert.deepEqual(score(r, 'p2').boat, { hits: 1, dead: false });
  const six = Array.from({ length: 6 }, () => th('p1', 1));
  r = compute('s_schiffe', pl, {}, six);
  assert.equal(score(r, 'p2').display, '6/7');                                  // nur noch der Balken
  r = compute('s_schiffe', pl, {}, six.concat([th('p1', 1)]));                  // 7. Treffer: versenkt
  assert.equal(score(r, 'p2').display, '†');
  // Eigentreffer: Gosse und jede Zahl, die im Kreis wieder bei einem selbst landet
  r = compute('s_schiffe', pl, {}, [th('p1', 0), th('p2', 3), th('p3', 6), th('p1', 9)]);
  assert.equal(score(r, 'p1').display, '2/7');
  assert.equal(score(r, 'p2').display, '1/7');
  assert.equal(score(r, 'p3').display, '1/7');
  // nach dem Untergang eines Spielers zählt der Kreis nur noch über die Lebenden
  r = compute('s_schiffe', pl, { boatStrokes: 2 }, [th('p1', 1), th('p1', 1), th('p3', 1)]);
  assert.equal(score(r, 'p2').display, '†');
  assert.equal(score(r, 'p1').display, '1/2');                                  // p3 → 1 weiter = p1
});

test('Wie du mir: Paarvergleich, Gleichstand ohne Strich, ungültig = Strich', () => {
  const pl = P(3);
  let r = compute('s_wiedumir', pl, { rounds: 1 }, [th('p1', 8), th('p2', 5), th('p3', 5)]);
  // Paare (p1,p2): p2 schlechter → p2 Strich; (p2,p3) gleich → nichts; (p3,p1): p3 schlechter → p3 Strich
  assert.equal(score(r, 'p1').display, '0');
  assert.equal(score(r, 'p2').display, '1');
  assert.equal(score(r, 'p3').display, '1');
  assert.equal(r.done, true);
  r = compute('s_wiedumir', P(2), { rounds: 1 }, [th('p1', 8), ac('p2', 'ungueltig')]);
  assert.equal(score(r, 'p2').display, '1');
  assert.equal(score(r, 'p1').display, '0');
  r = compute('s_wiedumir', P(2), { mode: 'elim', limit: 2 }, [th('p1', 9), th('p2', 1), th('p1', 9), th('p2', 1)]);
  assert.equal(r.done, true); assert.deepEqual(r.winners, ['p1']);
});

test('Rechenkette: Beispiele von der Tafel (strikt links nach rechts, −∞)', () => {
  const run = vals => compute('s_rechenkette', P(1), {}, vals.map(v => th('p1', v)));
  assert.equal(score(run([6, 4, 0, 0, 9]), 'p1').display, '0');
  assert.equal(score(run([0, 0, 6, 5, 4]), 'p1').display, '−7,5');
  assert.equal(score(run([0, 0, 7, 4, 0]), 'p1').display, '−∞');
  assert.equal(score(run([0, 0, 7, 4, 0]), 'p1').score, -Infinity);
  const r = compute('s_rechenkette', P(2), {}, [1, 2, 3, 4, 5].map(v => th('p1', v)).concat([9, 9, 0, 9, 1].map(v => th('p2', v))));
  assert.equal(score(r, 'p1').score, ((1 + 2 - 3) * 4) / 5);
  assert.equal(score(r, 'p2').rank, 1);
});

test('Rechenkette: freie Platzierung', () => {
  const ev = [{ ...th('p1', 5), payload: { v: 5, place: '3' } }, { ...th('p1', 5), payload: { v: 1, place: '3' } }];
  const r = compute('s_rechenkette', P(1), { placement: 'free' }, ev);
  assert.equal(r.ignored.length, 1);
  assert.equal(score(r, 'p1').detail, '_ + _ − 5 × _ : _');
  assert.equal(r.input, 'number+place');
});

test('Bingo: gemeinsames Feld, Diagonale, eigenes Feld', () => {
  const pl = P(2);
  const board = '123456789';
  let r = compute('s_bingo', pl, { board }, [th('p1', 1), th('p2', 1), th('p1', 5), th('p1', 9)]);
  assert.equal(r.done, true); assert.deepEqual(r.winners, ['p1']);
  r = compute('s_bingo', pl, { board, diagonals: false }, [th('p1', 1), th('p1', 5), th('p1', 9)]);
  assert.equal(r.done, false);
  r = compute('s_bingo', pl, { mode: 'own', boards: { p1: '123456789', p2: '987654321' } }, [th('p2', 9), th('p2', 8), th('p2', 7), th('p1', 9)]);
  assert.equal(r.done, true); assert.deepEqual(r.winners, ['p2']);
  assert.ok(compute('s_bingo', pl, {}, []).setupError);
  assert.equal(r.grids.length, 2);
});

test('Fuchsjagd: Fuchs erreicht Ziel, Jäger überholen, Kegelbilder', () => {
  const pl = P(3);
  let r = compute('s_fuchsjagd', pl, { fox: 'p1', target: 20 }, [th('p1', 9), th('p1', 9), th('p2', 3), th('p1', 3)]);
  assert.equal(r.done, true); assert.deepEqual(r.winners, ['p1']);
  r = compute('s_fuchsjagd', pl, { fox: 'p1', target: 100 }, [th('p1', 5), th('p1', 4), th('p2', 9), th('p2', 1)]);
  assert.equal(r.done, true); assert.deepEqual(r.winners.sort(), ['p2', 'p3']);   // Jäger gewinnen (Einholen reicht nicht)
  r = compute('s_fuchsjagd', pl, { fox: 'p1', target: 100 }, [th('p1', 5), th('p1', 4), th('p2', 9)]);
  assert.equal(r.done, false);                                                    // 9 = 9: eingeholt, nicht überholt
  const bi = (pid, v, place) => ({ ...th(pid, v), payload: { v, place } });
  r = compute('s_fuchsjagd', pl, { fox: 'p1', target: 500, variant: 'bilder' }, [bi('p1', 9, 'alle9'), bi('p1', 8, 'kranz'), bi('p1', 6, 'steht'), bi('p1', 4, 'faellt')]);
  assert.equal(score(r, 'p1').score, 200 + 300);   // Ziel 500 erreicht, weitere Würfe zählen nicht
  assert.equal(r.done, true);
  assert.equal(r.ignored.length, 2);
  assert.equal(r.actionsFor('p1').length, 3);
});

test('Bestätigung: unbestätigte Einträge zählen nicht', () => {
  const e = th('p1', 9); e.confirmed = false;
  const r = compute('s_indievollen', P(1), {}, [e, th('p1', 2)]);
  assert.equal(score(r, 'p1').score, 2);
});

test('checkEvent erkennt unmögliche Aktionen', () => {
  assert.notEqual(checkEvent('s_tannenbaum', P(2), {}, [], 'p1', 'action', { a: 'joker', n: 3 }), null);
  assert.equal(checkEvent('s_sarg', P(2), {}, [], 'p1', 'action', { a: 'daneben' }), null);
});
