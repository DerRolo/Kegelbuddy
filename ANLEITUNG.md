# KegelBuddy v0.14 – Anleitung

Diese Anleitung führt dich von „ich habe die ZIP-Datei“ bis „wir spielen zu mehreren“. Technische Details stehen in `SETUP-MULTIPLAYER.md`, die Regelauslegungen in `SPIELANALYSE.md`.

## Was passiert mit deinen bisherigen Daten?

- Deine bisherigen Spiele, Kategorien, Sounds und Ergebnisse liegen im **Browser des jeweiligen Geräts** (localStorage). Das Update **ändert sie nicht**, die App läuft lokal weiter wie bisher.
- Trotzdem: **Mach vorher eine Sicherung** mit der Export-Funktion der App (Datei speichern). Das ist nur eine Vorsichtsmaßnahme.
- Multiplayer-Daten (Runden, Teilnehmer, Würfe) liegen getrennt davon in **Supabase**. Sie berühren dein lokales Archiv nicht.
- Ohne Einrichtung von Supabase passiert nichts Schlimmes: Der Tab „Multiplayer“ zeigt nur, dass er noch nicht eingerichtet ist.

## Teil 1: Neue Dateien ins GitHub-Repository

1. ZIP-Datei auf dem Computer **entpacken**.
2. Im Repository auf GitHub: **Add file → Upload files**.
3. **Alle** entpackten Dateien und Ordner hineinziehen (die alten Dateien werden überschrieben). Ab v0.15 sind das: `index.html`, `sw.js`, `manifest.webmanifest`, die Icons, `README.md`, `patchnotes.md`, `AI_RULES.md`, `ROADMAP.md`, `version.properties`, `package.json`, `capacitor.config.json`, die Anleitungen und die Ordner `css`, `js`, `mp`, `supabase`, `scripts`, `docs`, `android-res` und `.github`.
   Dateien, die mit einem Punkt beginnen (`.github`, `.gitignore`, `.nojekyll`), sind auf dem Computer oft unsichtbar. Zeige versteckte Dateien an (Windows: Ansicht → Ausgeblendete Elemente, Mac: Cmd + Shift + Punkt). `.github` braucht nur, wer die APK bauen will.
4. **Einmalig löschen:** die alte Datei `.github/workflows/android.yml` (gab es in v0.14; ersetzt durch `android-release.yml`).
5. **Commit changes**. GitHub Pages veröffentlicht nach ein bis zwei Minuten. Die App zeigt unter Mehr die Version `v0.15`. Wird noch die alte Version angezeigt, Seite hart neu laden (Strg + F5) oder die Seite einmal schließen und neu öffnen.

## Teil 2: Supabase einrichten (einmalig, ca. 10 Minuten)

1. Auf **supabase.com** ein Konto anlegen und ein **neues Projekt** erstellen (Region z. B. Frankfurt, ein Datenbankpasswort vergeben und gut aufheben).
2. **Authentication → Sign In / Providers → „Allow anonymous sign-ins“ einschalten.** Ohne das kann niemand beitreten. (Es gibt keine Benutzerkonten, jedes Gerät bekommt automatisch eine anonyme ID.)
3. **SQL Editor → New query.** Den kompletten Inhalt der Datei `supabase/schema.sql` einfügen und **Run** drücken. Das legt Tabellen, Sicherheitsregeln und Echtzeit an.
   Erscheint eine rote Fehlermeldung: Text kopieren und mir schicken. Dieses Skript wurde noch nicht auf einer echten Supabase-Datenbank ausgeführt.
4. **Project Settings → API** (je nach Oberfläche auch „API Keys“): Du brauchst zwei Werte:
   - **Project URL** (sieht aus wie `https://abcdefg.supabase.co`)
   - den **öffentlichen** Schlüssel: „anon public“ bzw. „publishable“. Falls es Probleme gibt, nimm den Schlüssel unter „Legacy API Keys“ (`anon`).
   **Niemals den `service_role`-Schlüssel verwenden!** Der gehört nie in die App.
5. Die Datei `mp/config.js` bearbeiten (auf GitHub: Datei öffnen → Stift-Symbol) und beide Werte zwischen die Anführungszeichen setzen:
   ```js
   export const SUPABASE_URL = 'https://DEINE-ADRESSE.supabase.co';
   export const SUPABASE_ANON_KEY = 'DEIN-OEFFENTLICHER-SCHLUESSEL';
   ```
   Speichern (Commit). Nach ein bis zwei Minuten ist die Änderung online.
   Wenn du die App als APK verwendest, trage bei `PUBLIC_URL` zusätzlich die Adresse deiner GitHub-Pages-Seite ein (z. B. `https://NAME.github.io/kegelbuddy/`).

## Teil 3: Erster Test (zwei Geräte)

1. Gerät A: App öffnen → Tab **Multiplayer** → Namen eingeben → **Runde erstellen**. Du bekommst einen **Beitrittscode** (6 Zeichen) und einen Link.
2. Gerät B (oder ein zweites Browserfenster im privaten Modus): App öffnen → Multiplayer → Namen eingeben → Code eingeben → **Beitreten**. Oder einfach den Link öffnen.
3. Beide sehen sich in der Teilnehmerliste. Gerät A ist der **Host** (👑).
4. Host: **Spiel starten** wählen (z. B. „In die Vollen“), Mitspieler ankreuzen, Eingabeart wählen, **Spiel starten**.
5. Ergebnisse eintragen: Zahl antippen. Die Rangliste aktualisiert sich bei allen sofort.

Wenn beim ersten Start ein roter Hinweis erscheint (z. B. „Anonyme Anmeldung ist nicht aktiviert“ oder ein Datenbankfehler), siehe Teil 6.

## Teil 4: So spielst du

**Host-Aufgaben**
- Spiel auswählen, Mitspieler und Einstellungen festlegen, starten.
- Bei den meisten Spielen gibt es Einstellungen (z. B. Zielpunktzahl, Teams, Fuchs, Striche pro Boot). Die Vorgaben stehen schon drin.
- Während des Spiels: Eintrag **rückgängig machen** (↩) und neu eintragen, **Eingabe sperren**, **Eingabeart umschalten** (Host trägt ein / jeder trägt selbst ein), **Bestätigung verlangen**, anderen **Host nur für dieses Spiel** festlegen, **Spiel beenden**.
- In der Lobby: Teilnehmer **entfernen**, **Host-Rolle übergeben** (👑 Host machen), Runde beenden.

**Mitspieler**
- Sehen Rangliste, Host, Runde, Verlauf und die Spielregeln (aufklappbar).
- Bei „Jeder trägt selbst ein“ trägt jeder nur seine eigenen Ergebnisse ein und kann sie zurücknehmen, solange der Host nicht sperrt.
- Wurde die Bestätigung verlangt, erscheint der Eintrag als „wartet auf Host“, bis der Host bestätigt.

**Wenn der Host weg ist:** Nach etwa einer Minute ohne Lebenszeichen erscheint bei allen anderen der Knopf „Host übernehmen“.

**Wichtig zu wissen:** Die Reihenfolge („dran“) wird nur angezeigt, nicht erzwungen. Alle Auslegungen offener Regeln stehen in `SPIELANALYSE.md`, ganz unten.

## Teil 5: Android-App (signierte APK über GitHub)

Einmalige Einrichtung:

1. **Repository öffentlich** machen (Settings → ganz unten „Danger Zone“ → Change visibility), sonst kann die App später keine Updates finden. Das Repository enthält keine Geheimnisse; der Supabase-Schlüssel in `mp/config.js` ist ausdrücklich der öffentliche.
2. Die Datei **SCHLUESSEL-GEHEIM.txt** (bekommst du getrennt vom ZIP) öffnen. Bei GitHub: **Settings → Secrets and variables → Actions → New repository secret** und die vier Werte genau so eintragen: `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_BASE64`.
3. Danach `SCHLUESSEL-GEHEIM.txt` und `kegelbuddy-release.p12` sicher aufbewahren (z. B. Passwortmanager) und aus dem Downloads-Ordner löschen. **Der Schlüssel darf sich nie ändern**, sonst lässt sich die installierte App nicht mehr aktualisieren. Lege ihn niemals ins Repository.
4. In `mp/config.js` bei `PUBLIC_URL` die Adresse deiner GitHub-Pages-Seite eintragen (z. B. `https://NAME.github.io/kegelbuddy/`), damit „Link kopieren“ in der App brauchbare Links ergibt.

APK bauen:

1. **Actions → Android-Release → Run workflow.** Dauert einige Minuten. Fehlt ein Secret, steht das Ergebnis im Protokoll in roter Schrift.
2. Danach erscheint rechts auf der Repository-Startseite unter **Releases** ein neuer Eintrag `KegelBuddy v0.15`. Dort die Datei `KegelBuddy-v0.15-build15.apk` aufs Handy laden und installieren (Installation aus unbekannten Quellen erlauben).
3. Neue Version später: Versionsnummern erhöhen (siehe `AI_RULES.md`, Abschnitt 7), hochladen, Workflow erneut starten. In der App: **Mehr → Über KegelBuddy → Nach Update suchen** zeigt die neue Version an und lädt die APK herunter.

Der Workflow wurde **noch nie ausgeführt**. Beim ersten Lauf können Fehlermeldungen kommen; schick mir dann den Text aus dem Protokoll. Die APK ist bisher **nicht kompiliert**.
iPhone/iPad: In Safari öffnen → Teilen → „Zum Home-Bildschirm“ (PWA). PC/Mac/Linux: im Browser.

## Teil 6: Wenn etwas nicht klappt

| Meldung / Problem | Was tun |
|---|---|
| „Multiplayer ist noch nicht eingerichtet“ | `mp/config.js` ausfüllen (Teil 2, Schritt 5), ein bis zwei Minuten warten, Seite hart neu laden |
| „Anonyme Anmeldung ist in Supabase nicht aktiviert“ | Teil 2, Schritt 2 |
| Fehler beim Ausführen von `schema.sql` | Fehlertext an mich schicken |
| „Diese Runde gibt es nicht (mehr)“ | Code prüfen; Runde evtl. vom Host beendet |
| Alte Version wird angezeigt | Seite hart neu laden, ggf. App schließen und neu öffnen (Service Worker) |
| Anzeige „getrennt – lade nach“ | Internet prüfen; die App lädt von selbst nach und holt sich den Stand regelmäßig |
| Teilnehmer wird fälschlich als offline angezeigt | Uhrzeit des Geräts prüfen (automatisch einstellen) |

**Hinweis zu Supabase (kostenloser Tarif):** Inaktive Projekte werden nach einiger Zeit pausiert. Dann im Supabase-Dashboard auf „Restore/Resume“ klicken.

**Hinweis zum Datenschutz:** Gespeichert werden nur Rundenname, Anzeigenamen, Würfe und eine anonyme Geräte-ID. Jeder, der den 6-stelligen Code kennt, kann beitreten. Gib ihn nur an die Mitspieler weiter.
