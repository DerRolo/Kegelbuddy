# AI_RULES.md – KegelBuddy

Verbindliche Regeln für jede KI und jeden Menschen, der an diesem Repo arbeitet. Diese Datei zuerst lesen. Sie hat Vorrang vor Gewohnheiten und „Best Practices“ aus dem Netz. Ist etwas mehrdeutig und wesentlich, kurz und gezielt nachfragen, sonst sofort loslegen.

Beschreibt der Nutzer eine Stelle, meint er eine Regel. Übertrage sie auf alle vergleichbaren Stellen der App.

## 1. Produkt
- Zweck in einem Satz: Werkzeugkasten für den Kegelabend – Spiele nachschlagen, zufällig ziehen, würfeln, Sounds abspielen und gemeinsam mit mehreren Geräten spielen.
- App-Art und Tech: Web + Capacitor (PWA im Browser, Android-APK aus derselben Codebasis). Begründung: eine Codebasis für Android, iOS (PWA), PC. Reines JavaScript (ES-Module), kein Build-Schritt. Multiplayer über Supabase (siehe `supabase/schema.sql`).
- Akzentfarbe: Bernstein/Orange, `--accent` (`oklch(0.76 0.14 73)`) in `css/app.css`.

## 2. Navigation
Untere Leiste, 5 Reiter, dazu „Mehr“.

| Reiter | Icon | Inhalt (und nur das) |
|---|---|---|
| Start | `home` | Kennzahlen, Schnellzugriff |
| Spiele | `book` | Spielearchiv: Liste, Detail, Bearbeiten |
| Zufall | `dice` | Spiel ziehen, Zahlen würfeln, Bingo-Felder (Segmente) |
| Sounds | `speaker` | Soundboard, Sound-Mix, eigene Sounds |
| Online | `users` | Multiplayer (Lobby, Spiel, Rangliste) |
| Mehr | `grid` | Einstellungen, Kategorien, Teilen & Sichern, Über, Entwickler (7× auf Version tippen) |

- Kopf jeder Seite: Zurück (nur auf Unterseiten), Titel, (i), ⋮ ganz rechts. Genau ein (i) pro Seite. Ausnahme: Unterseiten in „Mehr“ haben kein ⋮.
- App-weite Einträge im ⋮-Menü, immer in dieser Reihenfolge: Einstellungen · Alles als Datei sichern · Über KegelBuddy.
- Version klein unten in „Mehr“, „Nach Update suchen“ unter Über KegelBuddy.
- Zurück führt zum Ursprung und bewahrt Scrollposition, Suche, Auswahl (Verlauf über `history`; Fenster und Menüs schließen mit der Zurück-Taste).

## 3. Gesten
Tippen = öffnen · Wischen links = entfernen (mit Rückgängig) · ⋯ = Aktionsmenü. Jede Geste hat einen sichtbaren Knopf.
Ausnahmen dieser App: Wischen rechts ist nicht belegt (es gibt keine passende positive Aktion). Sortieren per Lang-Drücken gibt es nicht (Listen sind nicht frei sortierbar). Wischen gilt für Spiele und Kategorien; Sounds nutzen ⋯ (sie liegen in Kacheln, nicht in Zeilen).

## 4. Bausteine (nur diese benutzen)
| Baustein | Datei / Name |
|---|---|
| Seitenkopf | `head()` in `js/app.js`, Stil `.page-head` |
| Zeile / Karte | `.swipe` + `.item` (Zeilen), `.panel`, `.tile` |
| Aktionsmenü (Bottom-Sheet) | `openMenu()` in `js/ui.js` |
| Fenster/Sheet allgemein | `openOverlay()` in `js/ui.js` (immer mit History-Eintrag) |
| Bestätigungsdialog | `confirmDialog()` in `js/ui.js` (kein `confirm()`, `alert()`, `prompt()`) |
| Eingabedialog | `promptDialog()` in `js/ui.js` |
| Scroll-Komponente | Seiten-Scroll des Browsers; innere Listen `.iconpicker`, `.hscroll` mit weichen Rändern (Maske) |
| Rückgängig-Leiste | `removeWithUndo()` / `toast()` in `js/ui.js` |
| Icons (zentral) | `js/icons.js` (`icon(name)`), keine Emojis |
| Theme | `js/theme.js` |
| Texte | `js/i18n.js` + `js/i18n-en.js` (`t('Deutscher Satz')`) |

Neue Ansichten werden aus diesen Bausteinen gebaut. Vor jeder neuen Ansicht das nächste Gegenstück öffnen und 1:1 übernehmen.

## 5. Oberfläche
- Bild vor Text. Beschriftung 1–4 Wörter, Erklärtexte nur im (i)-Menü, Untertitel nur für Zustände.
- Touch-Ziele mindestens 56 px (`--touch`), Hauptaktionen `.hero` 68 px.
- Farben nur aus Tokens (`css/app.css`, OKLCH). Rot = löschen/Fehler, Grün = behalten/bestätigen/online, Bernstein = Akzent/aktiv/Host.
- Verschachtelte Radien nur über `--r-in` (= `--r-panel − --pad − --bw`). Rahmen halbtransparent (`--line`). Dialoge/Menüs auf `--surface3`.
- Ein Icon-Set, keine Emojis (auch nicht im Multiplayer). Strichstärke `--icon-sw`.
- Themes Hell, Dunkel, System. Jeder Screen muss in allen dreien lesbar sein (Kontrast ≥ 4,5:1).
- Texte in Deutsch und Englisch, Du-Form. Der deutsche Satz ist der Schlüssel; neuer oder geänderter Satz = neuer Eintrag in `js/i18n-en.js`. Zusammengesetzte Texte (Multiplayer, Spiel-Module) laufen über Muster in `EN_PATTERNS`. Spielnamen, Regeltexte, Kategorie- und Gruppennamen sind Nutzerdaten und werden nicht übersetzt.

## 6. Daten
- Lokal zuerst (`localStorage`, Schlüssel `kegelbuddy_v1`), nichts still löschen, neue Felder mit Standardwerten, UUID-IDs. Dateiformate nur erweitern (`iconKey` ergänzt, `icon` bleibt).
- Umkehrbares mit Rückgängig (Spiele, Kategorien, Sounds, „Alle Daten löschen“), Endgültiges mit Dialog.
- Sync: keiner. Multiplayer-Daten liegen getrennt in Supabase (anonyme Anmeldung, RLS, siehe `supabase/schema.sql`).
- Backups: manuell über Mehr → Teilen & Sichern (Datei). Automatische Backups sind noch offen (siehe `ROADMAP.md`).

## 7. Version und Lieferung
- Versionsschema dieser Bestands-App: `0.xx` (Anzeige `v0.15`), `version.properties`, `VERSION_CODE = major*100 + minor` (0.15 → 15, 1.0 → 100). Release-Text enthält `Build-Code: N`. `node scripts/check-version.mjs` prüft, dass `js/app.js`, `sw.js`, `package.json`, `version.properties` und `patchnotes.md` zusammenpassen.
- Beim Hochzählen: `APP_VERSION` (`js/app.js`), `CACHE` (`sw.js`), `package.json`, `version.properties`, neuer Abschnitt oben in `patchnotes.md`.
- Die Änderungsliste heißt in dieser App `patchnotes.md` (bestehender Name bleibt, übernimmt die Rolle von `CHANGELOG.md`).
- Signatur-Schlüssel (GitHub-Secrets `ANDROID_KEYSTORE_*`) nie wechseln, nie ins Repo.
- Lieferung: vollständige, geänderte Dateien als nummeriertes ZIP mit Projektpfaden.

## 8. Ehrlicher Status
Nie Erfolg melden für Ungeprüftes. Android nicht kompiliert = „nicht kompiliert“. Supabase-Schema und Live-Verbindung sind im Entwicklungsumfeld nicht gegen echte Dienste getestet. Nicht Getestetes offen nennen.

## 9. Feste Entscheidungen des Nutzers für diese App
- Bestehende App wird erweitert, nicht neu entwickelt; Spiele, Regeln und Datenstrukturen bleiben erhalten. Lokale Nutzung ohne Multiplayer muss immer funktionieren.
- Schiffe versenken: Segelboot mit 7 Strichen (Mast zuerst, Balken zuletzt), versenkt nach 7 Treffern; Gosse und Zahlen, die im Kreis wieder beim Werfer landen, sind Eigentreffer.
- Multiplayer: Host-Rolle übertragbar, Host pro Spiel möglich, Eingabe durch Host oder Selbsteingabe, Bestätigung optional.

## 10. Checkliste vor Abschluss
- [ ] An allen vergleichbaren Stellen umgesetzt?
- [ ] Aus vorhandenen Bausteinen gebaut?
- [ ] Handy und breites Fenster geprüft?
- [ ] Deutsch und Englisch? Hell und Dunkel?
- [ ] Alte Daten, Rückgängig, Sicherung unversehrt?
- [ ] Nichts ungefragt Neues, nichts Bestehendes entfernt?
- [ ] Nicht Geprüftes offen genannt?
- [ ] `patchnotes.md`, `ROADMAP.md`, Versionsangaben (`check-version`), nummeriertes ZIP?
