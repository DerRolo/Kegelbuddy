// Prüft, dass alle Versionsangaben zusammenpassen (wird im Test-Workflow ausgeführt).
import { readFileSync } from 'node:fs';
const props = Object.fromEntries(readFileSync('version.properties', 'utf8').split('\n').filter(l => l.includes('=')).map(l => l.trim().split('=')));
const name = props.VERSION_NAME, code = Number(props.VERSION_CODE);
const [maj, min] = name.split('.').map(Number);
const checks = [
  ['js/app.js APP_VERSION', readFileSync('js/app.js', 'utf8').includes(`const APP_VERSION = 'v${name}';`)],
  ['sw.js CACHE', readFileSync('sw.js', 'utf8').includes(`'kegelbuddy-v${name}'`)],
  ['package.json version', JSON.parse(readFileSync('package.json', 'utf8')).version.startsWith(name)],
  ['VERSION_CODE = major*100+minor', code === maj * 100 + min],
  ['patchnotes.md oberster Abschnitt', /\n## v([\d.]+)/.exec(readFileSync('patchnotes.md', 'utf8'))[1] === name],
];
let bad = 0;
for (const [n, ok] of checks) { console.log((ok ? 'OK    ' : 'FEHLER'), n); if (!ok) bad++; }
if (bad) process.exit(1);
