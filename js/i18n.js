// Zweisprachigkeit Deutsch/Englisch. Der deutsche Satz ist zugleich der Schlüssel;
// geänderter deutscher Text braucht einen neuen Eintrag in i18n-en.js. Fehlt er, erscheint Deutsch.
// Läuft auch ohne Browser (Tests der Spielwertung in Node).
import { EN, EN_PATTERNS } from './i18n-en.js';

const KEY = 'kegelbuddy_lang';
let lang = 'de';
try {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
  const nav = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'de';
  lang = saved || (nav.toLowerCase().startsWith('de') ? 'de' : 'en');
} catch (e) { /* ignorieren */ }
if (lang !== 'de' && lang !== 'en') lang = 'de';
if (typeof document !== 'undefined') document.documentElement.lang = lang;

export const missing = new Set();
export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'de';
  try { localStorage.setItem(KEY, lang); } catch (e) { /* ignorieren */ }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}
const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s);
export function t(s, vars) {
  let out = s;
  if (lang === 'en') {
    if (Object.prototype.hasOwnProperty.call(EN, s)) out = EN[s];
    else missing.add(s);
  }
  return fill(out, vars);
}
export const plural = (n, one, many) => t(n === 1 ? one : many, { n });

/** Übersetzt einen fertigen deutschen Textschnipsel (mit eingesetzten Namen/Zahlen) über Wörterbuch und Muster. */
export function translateText(x) {
  if (lang !== 'en') return x;
  if (Object.prototype.hasOwnProperty.call(EN, x)) return EN[x];
  for (const [re, rep] of EN_PATTERNS) if (re.test(x)) return x.replace(re, rep);
  missing.add(x);
  return x;
}
/** Übersetzt alle sichtbaren Texte (und Platzhalter/Titel) unterhalb von `root`. Für Teile, deren Texte zusammengesetzt entstehen. */
export function translateTree(root) {
  if (lang !== 'en' || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = []; while (w.nextNode()) { if (!w.currentNode.parentElement || !w.currentNode.parentElement.closest('[data-nt]')) nodes.push(w.currentNode); }
  for (const n of nodes) {
    const raw = n.nodeValue, tr = raw.trim();
    if (!tr || !/[A-Za-zÄÖÜäöüß]/.test(tr)) continue;
    const out = translateText(tr);
    if (out !== tr) n.nodeValue = raw.replace(tr, out);
  }
  root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el => {
    for (const a of ['placeholder', 'title', 'aria-label']) { const v = el.getAttribute(a); if (v) { const o = translateText(v); if (o !== v) el.setAttribute(a, o); } }
  });
}
if (typeof window !== 'undefined') window.__kbMissing = missing;
