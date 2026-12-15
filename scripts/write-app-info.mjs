// Schreibt app-info.json (Repo, Build-Code, Version) für die APK. Die App nutzt sie für die Update-Suche.
import { readFileSync, writeFileSync } from 'node:fs';
const props = Object.fromEntries(readFileSync('version.properties', 'utf8').split('\n').filter(l => l.includes('=')).map(l => l.trim().split('=')));
const info = { repo: process.env.GITHUB_REPOSITORY || '', buildCode: Number(props.VERSION_CODE), buildName: props.VERSION_NAME };
writeFileSync('app-info.json', JSON.stringify(info, null, 2) + '\n');
console.log('app-info.json', info);
