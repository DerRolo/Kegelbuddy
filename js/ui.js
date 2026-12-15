// Gemeinsame Oberflächen-Bausteine: Sheets/Dialoge (mit Zurück-Taste), Hinweisleiste mit Rückgängig,
// Menüs, Eingabedialoge und Wisch-Gesten. Alle Fenster laufen über openOverlay.
import { icon } from './icons.js';
import { t } from './i18n.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = id => document.getElementById(id);

// ---------------------------------------------------------------- Fenster mit Verlauf (Zurück schließt das oberste)
const stack = [];

export function openOverlay(html, { center = false, onClose, label = '' } = {}) {
  const ov = document.createElement('div');
  ov.className = 'overlay' + (center ? ' center' : '');
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); if (label) ov.setAttribute('aria-label', label);
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = (center ? '' : '<div class="grab"></div>') + html;
  ov.append(sheet);
  document.body.append(ov);
  const entry = { ov, sheet, onClose, closed: false, opener: document.activeElement };
  stack.push(entry);
  history.pushState({ ...(history.state || {}), kbSheet: stack.length }, '');
  requestAnimationFrame(() => ov.classList.add('show'));
  ov.addEventListener('click', e => { if (e.target === ov) closeEntry(entry); });
  const first = sheet.querySelector('input,textarea,select,button');
  if (first && !center) setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) { /* ignorieren */ } }, 60);
  return { el: sheet, close: () => closeEntry(entry) };
}

function removeEntry(entry) {
  if (entry.closed) return;
  entry.closed = true;
  const i = stack.indexOf(entry); if (i >= 0) stack.splice(i, 1);
  entry.ov.classList.remove('show');
  setTimeout(() => entry.ov.remove(), 200);
  if (entry.onClose) entry.onClose();
  if (entry.opener && entry.opener.focus) { try { entry.opener.focus({ preventScroll: true }); } catch (e) { /* ignorieren */ } }
}
function closeEntry(entry) {
  if (entry.closed) return;
  const top = stack[stack.length - 1];
  if (top === entry && history.state && history.state.kbSheet === stack.length) history.back(); // popstate räumt auf
  else removeEntry(entry);
}
export function closeAllOverlays() { while (stack.length) removeEntry(stack[stack.length - 1]); }
export const hasOverlay = () => stack.length > 0;

window.addEventListener('popstate', () => {
  const n = (history.state && history.state.kbSheet) || 0;
  while (stack.length > n) removeEntry(stack[stack.length - 1]);
});
window.addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) closeEntry(stack[stack.length - 1]); });

// ---------------------------------------------------------------- Menü (Aktionsmenü ⋯ / ⋮)
/** items: [{icon,label,onClick,danger}] oder '-' als Trennlinie. */
export function openMenu(items, title) {
  const html = (title ? `<h2>${esc(title)}</h2>` : '') + items.map((it, i) => it === '-' ? '<div class="menu-sep"></div>'
    : `<button class="menu-item${it.danger ? ' danger' : ''}" data-i="${i}">${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span></button>`).join('');
  const ctl = openOverlay(html, { label: title || t('Menü') });
  ctl.el.addEventListener('click', e => {
    const b = e.target.closest('.menu-item'); if (!b) return;
    const it = items[+b.dataset.i];
    closeAndThen(ctl, () => it.onClick && it.onClick());
  });
  return ctl;
}
/** Schließt zuerst (History zurück), führt danach die Aktion aus. */
export function closeAndThen(ctl, fn) {
  ctl.close();
  setTimeout(fn, 30);
}

// ---------------------------------------------------------------- Dialoge
export function confirmDialog({ title, message = '', confirmLabel = t('OK'), danger = false, cancelLabel = t('Abbrechen') }) {
  return new Promise(resolve => {
    let result = false;
    const ctl = openOverlay(`<h2>${esc(title)}</h2>${message ? `<p>${esc(message)}</p>` : ''}
      <div class="actions"><button class="btn${danger ? ' danger' : ' primary'}" data-r="1">${esc(confirmLabel)}</button><button class="btn" data-r="0">${esc(cancelLabel)}</button></div>`,
      { center: true, label: title, onClose: () => resolve(result) });
    ctl.el.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; result = b.dataset.r === '1'; ctl.close(); });
  });
}
export function alertDialog(title, message = '') {
  return confirmDialog({ title, message, confirmLabel: t('OK'), cancelLabel: t('Schließen') }).then(() => undefined);
}
export function promptDialog({ title, label = '', value = '', placeholder = '', okLabel = t('Speichern') }) {
  return new Promise(resolve => {
    let result = null;
    const ctl = openOverlay(`<h2>${esc(title)}</h2>${label ? `<label for="kbPrompt">${esc(label)}</label>` : ''}<input id="kbPrompt" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="80">
      <div class="actions"><button class="btn primary" data-r="1">${esc(okLabel)}</button><button class="btn" data-r="0">${esc(t('Abbrechen'))}</button></div>`,
      { center: true, label: title, onClose: () => resolve(result) });
    const inp = ctl.el.querySelector('input');
    setTimeout(() => { inp.focus(); inp.select(); }, 80);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { result = inp.value.trim() || null; ctl.close(); } });
    ctl.el.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; result = b.dataset.r === '1' ? (inp.value.trim() || null) : null; ctl.close(); });
  });
}

// ---------------------------------------------------------------- Hinweisleiste mit Rückgängig
let snack = null, snackTimer = null;
export function toast(message, { actionLabel, onAction, ms = 5000 } = {}) {
  if (!snack) {
    snack = document.createElement('div'); snack.className = 'snackbar'; snack.setAttribute('role', 'status'); snack.setAttribute('aria-live', 'polite');
    document.body.append(snack);
  }
  clearTimeout(snackTimer);
  snack.innerHTML = `<span class="msg">${esc(message)}</span>${actionLabel ? `<button class="btn" data-a>${esc(actionLabel)}</button>` : ''}`;
  const btn = snack.querySelector('[data-a]');
  if (btn) btn.onclick = () => { hideToast(); if (onAction) onAction(); };
  requestAnimationFrame(() => snack.classList.add('show'));
  snackTimer = setTimeout(hideToast, ms);
}
export function hideToast() { if (snack) snack.classList.remove('show'); clearTimeout(snackTimer); }

/** Löschen mit Rückgängig: `remove()` entfernt sofort, `restore()` stellt exakt wieder her. */
export function removeWithUndo(message, remove, restore) {
  remove();
  let used = false;
  toast(message, { actionLabel: t('Rückgängig'), onAction: () => { if (used) return; used = true; restore(); }, ms: 6000 });
}

// ---------------------------------------------------------------- Wischen nach links = entfernen (Knopf bleibt sichtbar)
export function enableSwipe(container, onRemove) {
  let st = null, lastScroll = 0;
  window.addEventListener('scroll', () => { lastScroll = Date.now(); }, { passive: true });
  container.addEventListener('pointerdown', e => {
    const fg = e.target.closest('.swipe-fg'); if (!fg || e.target.closest('button, a, input, select, textarea')) return;
    st = { fg, sw: fg.parentElement, x: e.clientX, y: e.clientY, dx: 0, dragging: false, id: e.pointerId };
  });
  container.addEventListener('pointermove', e => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.dragging) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { st = null; return; }
      if (dx < -12 && Math.abs(dx) > Math.abs(dy) * 1.8) { st.dragging = true; st.sw.classList.add('dragging'); try { st.fg.setPointerCapture(e.pointerId); } catch (er) { /* ignorieren */ } }
      else return;
    }
    st.dx = Math.min(0, dx); st.fg.style.transform = `translateX(${st.dx}px)`;
  });
  const end = () => {
    if (!st) return;
    const { fg, sw, dx, dragging } = st; st = null;
    sw.classList.remove('dragging');
    if (dragging && dx < -96) { sw.classList.add('removing'); fg.style.transform = 'translateX(-110%)'; setTimeout(() => onRemove(sw.dataset.id), 160); }
    else { fg.style.transform = ''; if (dragging) fg.dataset.dragged = String(Date.now()); }
  };
  container.addEventListener('pointerup', end); container.addEventListener('pointercancel', end);
  /** true, wenn der letzte Tipp eigentlich ein Wisch/Scroll war */
  return e => { const fg = e.target.closest('.swipe-fg'); return (fg && Date.now() - Number(fg.dataset.dragged || 0) < 350) || Date.now() - lastScroll < 120; };
}
