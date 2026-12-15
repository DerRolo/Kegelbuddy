# KegelBuddy

Werkzeugkasten für den Kegelabend: Spielregeln, Spielgenerator, Zufallsgenerator (Zahlen, Bingo-Feld) und Soundboard.
Läuft komplett im Browser, ohne Server und ohne Konto. Alle Daten bleiben lokal auf dem Gerät.

Aktuelle Version: siehe [patchnotes.md](patchnotes.md)

## Veröffentlichen mit GitHub Pages

1. Auf github.com ein neues Repository anlegen (z. B. `kegelbuddy`, öffentlich).
2. Alle Dateien dieses Ordners hochladen (**Add file → Upload files**), inklusive `.nojekyll`.
   `index.html` muss im Hauptverzeichnis liegen.
3. **Settings → Pages → Build and deployment**: Source **Deploy from a branch**, Branch **main**, Ordner **/ (root)**, speichern.
4. Nach ein bis zwei Minuten ist die App erreichbar unter `https://<dein-name>.github.io/kegelbuddy/`.

Neue Version veröffentlichen: `index.html` (und ggf. `patchnotes.md`) im Repository ersetzen.
Für Updates auf installierten Geräten in `sw.js` die Zahl bei `CACHE` hochzählen (z. B. `kegelbuddy-v0.13`).

## Auf dem Handy installieren

- **Android (Chrome):** Link öffnen → Menü ⋮ → **App installieren** (oder „Zum Startbildschirm hinzufügen“).
- **iPhone (Safari):** Link öffnen → Teilen-Symbol → **Zum Home-Bildschirm**.
- **PC (Chrome/Edge):** Symbol „Installieren“ in der Adresszeile.

## Daten teilen

- **Link** (Spielearchiv → „🔗 Teilen“ oder Einstellungen → „Alle Spiele & Kategorien als Link teilen“):
  Enthält die Spiele direkt im Link, z. B. in eine WhatsApp-Gruppe schicken. Wer ihn öffnet, bekommt eine Auswahl zum Importieren.
  Sounds sind nicht enthalten.
- **Datei** („📄 Datei“ pro Spiel oder Einstellungen → „Alles als Datei sichern“):
  Enthält zusätzlich eigene Sounds. Import über Einstellungen → „Import aus Datei“. Auch als Backup geeignet.

Hinweise:
- Auf dem **iPhone** hat die installierte App einen eigenen Speicher, getrennt von Safari. Ein Link, der in Safari geöffnet wird, landet daher nicht in der installierten App. Für die installierte App besser die Export-Datei verwenden (Einstellungen → „Import aus Datei“).
- Der Browser-Speicher ist auf etwa 5 MB begrenzt. Viele große eigene Sounds passen nicht hinein; der Hinweis „Speicher voll“ erscheint dann oben.
- Wer Browserdaten löscht, verliert die lokalen Daten. Darum gelegentlich „Alles als Datei sichern“.

## Multiplayer (optional)

Ab v0.13 (alle 15 Spiele ab v0.14) gibt es den Tab **Multiplayer** (gemeinsame Runden mit Live-Rangliste). Er braucht ein kostenloses Supabase-Projekt – Schritt-für-Schritt-Anleitung: [ANLEITUNG.md](ANLEITUNG.md), technische Details: [SETUP-MULTIPLAYER.md](SETUP-MULTIPLAYER.md). Ohne Einrichtung läuft die App wie bisher komplett lokal.
Welche Spiele multiplayerfähig sind und wo Regeln offen sind: [SPIELANALYSE.md](SPIELANALYSE.md).

Tests der Spielwertung (Node.js 20+): `node --test mp/engines.test.mjs`

## Projektstruktur (ab v0.15)

- `index.html` – schlanke Hülle, `css/app.css` – Design-Tokens und Komponenten
- `js/` – App (`app.js`), Fenster und Menüs (`ui.js`), Icons, Sprache, Theme, mitgelieferte Spiele und Sounds
- `mp/` – Multiplayer (Oberfläche, Spiel-Module, Tests)
- `supabase/schema.sql` – Datenbank für den Multiplayer
- `scripts/`, `.github/workflows/` – Build, Prüfungen und die signierte APK
- `AI_RULES.md` – verbindliche Regeln für die Weiterentwicklung, `ROADMAP.md` – offene Punkte
