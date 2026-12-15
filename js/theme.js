// Gemeinsame Theme-Steuerung: Hell, Dunkel oder System. Auswahl bleibt gespeichert.
const KEY = 'kegelbuddy_theme';
const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

export function getTheme() { try { return localStorage.getItem(KEY) || 'system'; } catch (e) { return 'system'; } }
export function resolveTheme(v) { return v === 'system' ? (mq && mq.matches ? 'light' : 'dark') : v; }

export function applyTheme() {
  const r = resolveTheme(getTheme());
  document.documentElement.dataset.theme = r;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', r === 'light' ? '#f3f5f9' : '#10141b');
}
export function setTheme(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* ignorieren */ } applyTheme(); }
if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (getTheme() === 'system') applyTheme(); });
applyTheme();
