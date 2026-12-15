// Zentrales Icon-Set (eigene, einfache Strichgrafiken, 24x24). Alle Symbole der App kommen von hier.
// Strichstärke über CSS-Variable --icon-sw (Feinschliff: passt zum Schriftgewicht daneben).
const D = '<circle cx="@x" cy="@y" r="1.5" fill="currentColor" stroke="none"/>';
const dot = (x, y) => D.replace('@x', x).replace('@y', y);

export const IC = {
  // --- Navigation und Oberfläche
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/><path d="M9 8h6"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/>' + dot(9, 9) + dot(15, 9) + dot(9, 15) + dot(15, 15),
  speaker: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5a5 5 0 0 1 4.5 5"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  back: '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
  dots_v: dot(12, 5) + dot(12, 12) + dot(12, 19),
  dots_h: dot(5, 12) + dot(12, 12) + dot(19, 12),
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/>' + dot(12, 7.5),
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
  upload: '<path d="M12 16V5"/><path d="M7 9l5-5 5 5"/><path d="M5 20h14"/>',
  edit: '<path d="M4 20l1-5L16.5 3.5a2.1 2.1 0 0 1 3 3L8 18z"/><path d="M14.5 5.5l3 3"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  crown: '<path d="M4 8l4 4 4-7 4 7 4-4-2 11H6z"/>',
  wifi: '<path d="M3 9a14 14 0 0 1 18 0"/><path d="M6 12.5a9.5 9.5 0 0 1 12 0"/><path d="M9 16a5 5 0 0 1 6 0"/>' + dot(12, 19.5),
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14-4.5L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14 4.5L20 15"/><path d="M20 20v-5h-5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M15 8l4 4-4 4"/><path d="M19 12H9"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/>' + dot(7.5, 8.5),
  file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>',
  shuffle: '<path d="M4 7h4c4 0 5 10 9 10h3"/><path d="M4 17h4c1.5 0 2.700-1.700 3.700-3.600"/><path d="M13 9.300C14 8 15 7 17 7h3"/><path d="M17 4l3 3-3 3"/><path d="M17 14l3 3-3 3"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  chevron_down: '<path d="M5 9l7 7 7-7"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5"/>' + dot(12, 18),
  hash: '<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16"/>',
  broom: '<path d="M14 3l7 7"/><path d="M13 9l-8 8c-1 1-2 3-2 4 1 0 3-1 4-2l8-8"/>',
  // --- Spiel- und Gruppen-Icons (im Auswahlfeld wählbar)
  pins: '<path d="M10 3h4c.4 2.200-.600 3.300-.600 4.800 0 2.200 2.100 3.200 2.100 6.700 0 3.200-1.500 6.500-3.500 6.500s-3.500-3.300-3.500-6.500c0-3.500 2.100-4.500 2.100-6.700C10.600 6.300 9.600 5.200 10 3z"/>',
  ball: '<circle cx="12" cy="12" r="9"/>' + dot(9.500, 9.500) + dot(14.500, 9) + dot(11.500, 14),
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>' + dot(12, 12),
  cards: '<rect x="3.500" y="5" width="11" height="15" rx="2"/><path d="M9 4.500l9.500 1.800a1.700 1.700 0 0 1 1.400 2l-2.400 11"/>',
  puzzle: '<path d="M5 9h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v4H5z"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/><path d="M12 14v4M8.500 20h7"/>',
  paw: '<circle cx="7" cy="10" r="1.800"/><circle cx="11" cy="6.500" r="1.800"/><circle cx="16" cy="7.500" r="1.800"/><circle cx="19" cy="12" r="1.800"/><path d="M8 18c0-3 2.500-5.500 5-5.500s5 2.500 5 5.500c0 1.500-1.500 2-3 1.500-1-.400-2-.500-3.500 0-1.500.500-3.500 0-3.500-1.500z"/>',
  tree: '<path d="M12 3l5 7h-3l4 6H6l4-6H7z"/><path d="M12 16v5"/>',
  mountain: '<path d="M3 19l6-11 4 6 2-3 6 8z"/>',
  ship: '<path d="M3 15h18l-2.500 5h-13z"/><path d="M12 4v11"/><path d="M12 5l6 6h-6"/>',
  anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14"/><path d="M5 13a7 7 0 0 0 14 0"/><path d="M8 11h8"/>',
  bomb: '<circle cx="10.500" cy="14.500" r="6"/><path d="M15 10l3-3"/><path d="M17.500 4.500l2 2M19 3l.5-1M21 5l1-.500"/>',
  bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  flame: '<path d="M12 21c4 0 6-2.500 6-6 0-3-2-4.500-3-7-2 1-3 2.500-3 4-1-1-2-2-2-4-3 2-4 5-4 7 0 3.500 2 6 6 6z"/>',
  rocket: '<path d="M12 2c4 2 6 6 6 10l-3 3H9l-3-3c0-4 2-8 6-10z"/><circle cx="12" cy="9.500" r="1.800"/><path d="M9 15l-3 4M15 15l3 4M12 17v4"/>',
  skull: '<path d="M5 11a7 7 0 0 1 14 0c0 2-1 3-2 3.500V18H7v-3.500C6 14 5 13 5 11z"/><circle cx="9.500" cy="11.500" r="1.300"/><circle cx="14.500" cy="11.500" r="1.300"/><path d="M10 18v2.500M14 18v2.500"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8"/><path d="M8.500 12h.5M12 12h.5M15.500 12h.5M8.500 16h.5M12 16h.5M15.500 16h.5"/>',
  repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h12"/><path d="M16 3l3 3-3 3"/><path d="M20 13v2a3 3 0 0 1-3 3H5"/><path d="M8 21l-3-3 3-3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9"/><path d="M16 7l3 3"/>',
  star: '<path d="M12 3l2.700 5.700 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.800z"/>',
  clover: '<circle cx="9" cy="9" r="3"/><circle cx="15" cy="9" r="3"/><circle cx="9" cy="15" r="3"/><circle cx="15" cy="15" r="3"/><path d="M12 12v9"/>',
  gift: '<rect x="4" y="10" width="16" height="10" rx="1.500"/><path d="M3 7h18v3H3z"/><path d="M12 7v13"/><path d="M12 7C10 3 7 4 8 6s4 1 4 1zM12 7c2-4 5-3 4-1s-4 1-4 1z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.500 9.500c-.500-1-1.500-1.500-2.500-1.500-1.500 0-2.500.800-2.500 2s1 1.800 2.500 2 2.500.800 2.500 2-1 2-2.500 2c-1 0-2-.500-2.500-1.500M12 6.500V8M12 16v1.500"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/>',
  beer: '<path d="M6 7h10v13H6z"/><path d="M16 10h2.500a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500H16"/><path d="M6 7c0-2 2-3 4-2 1-1.500 4-1.500 5 .500"/>',
  wave: '<path d="M3 9c3-3 6 3 9 0s6-3 9 0"/><path d="M3 15c3-3 6 3 9 0s6-3 9 0"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h12l-2.500 4L17 12H5"/>',
  heart: '<path d="M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-2.500A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11z"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.400-1 1-1 1.700"/>' + dot(12, 17),
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.500 4.500 0 0 0 8 0"/>' + dot(9, 10) + dot(15, 10),
  sad: '<circle cx="12" cy="12" r="9"/><path d="M8 16.500a4.500 4.500 0 0 1 8 0"/>' + dot(9, 10) + dot(15, 10),
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M3 15h18M8 5v14M16 5v14"/>',
  dot: '<circle cx="12" cy="12" r="5"/>',
};

/** SVG-Markup eines Icons. opts.sw = Strichstärke, opts.cls = zusätzliche Klasse, opts.size = px. */
export function icon(name, opts = {}) {
  const body = IC[name] || IC.dot;
  const style = (opts.sw ? `--icon-sw:${opts.sw};` : '') + (opts.size ? `width:${opts.size}px;height:${opts.size}px;` : '');
  return `<svg class="ic${opts.cls ? ' ' + opts.cls : ''}" viewBox="0 0 24 24" aria-hidden="true"${style ? ` style="${style}"` : ''}>${body}</svg>`;
}

/** Icons, die im Spiel-Editor zur Auswahl stehen (Reihenfolge = Anzeige). */
export const GAME_ICON_KEYS = ['pins', 'ball', 'target', 'dice', 'cards', 'puzzle', 'trophy', 'crown', 'users', 'paw', 'tree', 'mountain', 'ship', 'anchor', 'bomb', 'bolt', 'flame', 'rocket', 'skull', 'calc', 'repeat', 'key', 'lock', 'star', 'clover', 'gift', 'bell', 'coin', 'music', 'beer', 'wave', 'flag', 'heart', 'home', 'question', 'dot'];

const norm = e => String(e || '').replace(/\uFE0F/g, '');
const EMOJI_KEY_RAW = {
  '🎳': 'pins', '🎯': 'target', '🎲': 'dice', '🃏': 'cards', '🎰': 'coin', '🧩': 'puzzle', '🎪': 'flag', '🎭': 'smile',
  '🏆': 'trophy', '🥇': 'trophy', '🥈': 'trophy', '🥉': 'trophy', '🎖': 'trophy', '👑': 'crown', '🤝': 'users', '👥': 'users', '👫': 'users',
  '🦊': 'paw', '🐺': 'paw', '🐻': 'paw', '🦁': 'paw', '🐯': 'paw', '🐸': 'paw', '🐢': 'paw', '🦉': 'paw', '🦅': 'paw', '🐍': 'paw', '🦈': 'wave', '🐙': 'paw', '🐝': 'paw', '🦄': 'star',
  '🎄': 'tree', '🌲': 'tree', '🌳': 'tree', '🏔': 'mountain', '⛰': 'mountain', '🚡': 'mountain', '🚠': 'mountain',
  '🏠': 'home', '🏡': 'home', '🏚': 'home', '🏘': 'home', '🏰': 'home', '🚢': 'ship', '⛵': 'ship', '🛥': 'ship', '⚓': 'anchor', '🌊': 'wave',
  '💣': 'bomb', '🚀': 'rocket', '✈': 'rocket', '🚗': 'rocket', '🚂': 'rocket', '⚰': 'skull', '💀': 'skull', '☠': 'skull', '👻': 'skull', '🧟': 'skull',
  '🧮': 'calc', '🔢': 'calc', '➕': 'calc', '➖': 'calc', '✖': 'calc', '➗': 'calc', '♾': 'repeat', '🔁': 'repeat',
  '🔥': 'flame', '⚡': 'bolt', '💥': 'bolt', '⭐': 'star', '🌟': 'star', '✨': 'star', '🍀': 'clover', '🎁': 'gift', '🔔': 'bell', '💰': 'coin',
  '🔑': 'key', '🔒': 'lock', '🔓': 'lock', '📝': 'file', '📋': 'file', '❓': 'question', '❗': 'alert', '✅': 'check', '❌': 'x',
  '🎵': 'music', '🍺': 'beer', '🍻': 'beer', '🥨': 'beer', '🍕': 'beer', '🌈': 'star', '🎈': 'gift', '🎉': 'gift', '🎟': 'gift', '🔲': 'grid',
  '😂': 'smile', '😢': 'sad', '🎬': 'film', '📁': 'folder',
};
export const EMOJI_KEY = {};
for (const [e, k] of Object.entries(EMOJI_KEY_RAW)) EMOJI_KEY[norm(e)] = k;

/** Repräsentatives Emoji je Icon – wird mitgespeichert, damit Export und ältere Versionen weiter ein Bild zeigen. */
export const KEY_EMOJI = {
  pins: '🎳', ball: '🎳', target: '🎯', dice: '🎲', cards: '🃏', puzzle: '🧩', trophy: '🏆', crown: '👑', users: '🤝', paw: '🦊',
  tree: '🎄', mountain: '🚡', ship: '🚢', anchor: '⚓', bomb: '💣', bolt: '⚡', flame: '🔥', rocket: '🚀', skull: '💀', calc: '🧮',
  repeat: '🔁', key: '🔑', lock: '🔒', star: '⭐', clover: '🍀', gift: '🎁', bell: '🔔', coin: '💰', music: '🎵', beer: '🍺',
  wave: '🌊', flag: '🎪', heart: '❤️', home: '🏠', question: '❓', dot: '🔲',
};

/** Icon-Schlüssel eines Spiels: neues Feld iconKey, sonst aus dem alten Emoji abgeleitet, sonst Ball. */
export function gameIconKey(g) {
  if (g && g.iconKey && IC[g.iconKey]) return g.iconKey;
  if (g && g.icon) return EMOJI_KEY[norm(g.icon)] || 'ball';
  return 'ball';
}
export const groupIconKey = emoji => EMOJI_KEY[norm(emoji)] || 'folder';
