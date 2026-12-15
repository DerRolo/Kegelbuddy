// Kopiert die Web-App nach www/ (Eingabeordner für Capacitor). Kein Bundler nötig.
import { cpSync, mkdirSync, rmSync, readdirSync, existsSync } from 'node:fs';

rmSync('www', { recursive: true, force: true });
mkdirSync('www', { recursive: true });
for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'app-info.json', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) {
  if (existsSync(f)) cpSync(f, 'www/' + f);
}
cpSync('css', 'www/css', { recursive: true });
cpSync('js', 'www/js', { recursive: true });
mkdirSync('www/mp', { recursive: true });
for (const f of readdirSync('mp')) {
  if (f.endsWith('.js') && !f.includes('.test.')) cpSync('mp/' + f, 'www/mp/' + f);
}
console.log('www/ erstellt');
