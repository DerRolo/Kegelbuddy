// Gibt den Release-Text aus: Build-Code und der oberste Abschnitt aus patchnotes.md.
import { readFileSync } from 'node:fs';
const props = Object.fromEntries(readFileSync('version.properties', 'utf8').split('\n').filter(l => l.includes('=')).map(l => l.trim().split('=')));
const notes = readFileSync('patchnotes.md', 'utf8');
const i = notes.indexOf('\n## '), j = notes.indexOf('\n## ', i + 4);
console.log(`Build-Code: ${props.VERSION_CODE}\n\n${notes.slice(i + 1, j > 0 ? j : undefined).trim()}`);
