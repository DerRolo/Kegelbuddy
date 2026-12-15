// Setzt Version und Signierung im von Capacitor erzeugten Android-Projekt (android/app/build.gradle).
import { readFileSync, writeFileSync } from 'node:fs';
const props = Object.fromEntries(readFileSync('version.properties', 'utf8').split('\n').filter(l => l.includes('=')).map(l => l.trim().split('=')));
const file = 'android/app/build.gradle';
let g = readFileSync(file, 'utf8');
g = g.replace(/versionCode\s+\d+/, `versionCode ${props.VERSION_CODE}`).replace(/versionName\s+"[^"]*"/, `versionName "${props.VERSION_NAME}"`);
if (!g.includes('signingConfigs')) {
  g = g.replace(/buildTypes\s*\{/, `signingConfigs {
        release {
            storeFile file('release.keystore')
            storeType 'pkcs12'
            storePassword System.getenv('KEYSTORE_PASSWORD')
            keyAlias System.getenv('KEY_ALIAS')
            keyPassword System.getenv('KEY_PASSWORD')
        }
    }
    buildTypes {`);
  g = g.replace(/(buildTypes\s*\{\s*release\s*\{)/, '$1\n            signingConfig signingConfigs.release');
}
if (!g.includes('signingConfigs.release')) throw new Error('Signierung konnte nicht eingetragen werden – build.gradle sieht anders aus als erwartet.');
writeFileSync(file, g);
console.log('build.gradle angepasst: Version', props.VERSION_NAME, 'Code', props.VERSION_CODE);
