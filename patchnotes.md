# KegelBuddy – Patchnotes

Neueste Version steht oben.

## v0.15 (Neue Oberfläche, Hell/Dunkel, Deutsch/Englisch, APK über GitHub)
- Neue Navigation: untere Leiste (Start, Spiele, Zufall, Sounds, Online, Mehr). Jede Seite hat Zurück, Titel, ⋮-Menü und (i)-Hilfe.
- Spielgenerator und Zufallsgenerator sind jetzt eine Seite „Zufall“ (Spiel ziehen, Zahlen, Bingo). Der Lostopf füllt sich beim ersten Ziehen automatisch und neu, wenn Filter geändert werden.
- Spiele: Tippen öffnet eine eigene Seite mit den Regeln; Bearbeiten, Teilen und Löschen über ⋯ oder Wischen nach links. Löschen (Spiele, Kategorien, Sounds, alle Daten) ist rückgängig machbar.
- Alle Emojis als Symbole sind durch ein eigenes Icon-Set ersetzt. Gespeicherte Emoji-Bilder deiner Spiele werden automatisch auf passende Icons abgebildet; Daten, Export und Import bleiben kompatibel (neues Feld `iconKey`).
- Neu: Themes Hell, Dunkel und System; Sprachen Deutsch und Englisch (Einstellungen unter Mehr). Spielnamen und Regeltexte bleiben deine Daten und werden nicht übersetzt.
- Design-Feinschliff: verschachtelte Radien nach Formel, halbtransparente Rahmen, OKLCH-Farben mit gleicher Helligkeit der Statusfarben, Dialoge eine Stufe heller, weiche Scrollränder, Icon-Wechsel-Animation, `dvh`.
- Alle Bedienelemente mindestens 56 px hoch; Hinweise unter Überschriften sind in das (i)-Menü gewandert.
- Android: signierte Release-APK per GitHub Action „Android-Release“, Update-Suche gegen GitHub-Releases, Launcher-Icons.
- Technik: Code in `css/` und `js/` aufgeteilt, Sounds und mitgelieferte Spiele in eigenen Dateien. Neue Projektdateien: `AI_RULES.md`, `ROADMAP.md`, `docs/CREDITS.md`, `version.properties`.

## v0.14 (Multiplayer – alle Spiele)
- Alle 15 Spiele sind jetzt multiplayerfähig, einschließlich der Teamspiele (Log In Team, Tannenbaum). Spielwertung strikt nach den Regeltexten; offene Regelpunkte sind Host-Einstellungen beim Spielstart (Details in SPIELANALYSE.md).
- Neue Eingabearten: Aktions-Buttons (Loggen, Joker, Sargspiel-Ereignisse, ungültiger Wurf), Kegelbilder bei Fuchsjagd, freie Platzierung bei Rechenkette, Bingo-Felder.
- Schiffe versenken: Segelboot mit 7 Strichen wird gezeichnet; bei Treffern fallen die Striche vom Mast aus weg (der Balken zuletzt), nach 7 Treffern ist das Boot versenkt. Gosse und Zahlen, die im Kreis wieder beim Werfer landen, sind Eigentreffer.
- Host kann verlangen, dass Einträge von Mitspielern bestätigt werden. Ablehnen storniert den Eintrag.
- Android: Grundlage für die APK (Capacitor, GitHub-Action „Android-APK“). Siehe SETUP-MULTIPLAYER.md.
- Für bestehende Multiplayer-Installationen: `supabase/schema.sql` erneut im SQL-Editor ausführen.

## v0.13 (Multiplayer – Vorabversion)
- Neuer Tab **Multiplayer**: Runde erstellen, per Code oder Link beitreten, gemeinsame Live-Rangliste auf allen Geräten (Supabase, Echtzeit).
- Host-System: Host-Rolle übertragbar, eigener Host pro Spiel möglich, Teilnehmer entfernen, Eingabe sperren, Host-Übernahme, wenn der Host offline ist.
- Ergebnis-Eingabe wählbar: Host trägt für alle ein oder jeder trägt selbst ein (nur eigene Werte). Einträge lassen sich rückgängig machen.
- Multiplayerfähig sind zunächst: In die Vollen, Berg- und Talbahn, Hohe Hausnummer, Niedrige Hausnummer, Miteinander. Die übrigen Spiele folgen (Analyse: SPIELANALYSE.md).
- Ohne Einrichtung (leere `mp/config.js`) bleibt die App rein lokal und verhält sich wie v0.12. Bestehende Spiele, Regeln, Sounds und Daten sind unverändert.
- Neue Dateien: `mp/` (Module), `supabase/schema.sql`, `SETUP-MULTIPLAYER.md`, `SPIELANALYSE.md`.

## v0.12
- Teilen per Link: Pro Spiel („🔗 Teilen“) oder für alle Spiele samt Kategorien. Der Link enthält die Daten selbst, es wird kein Server benötigt. Wer ihn öffnet, sieht eine Auswahl und kann die Spiele importieren.
- Export als Datei: Pro Spiel („📄 Datei“) oder alles zusammen inkl. eigener Sounds (Einstellungen → „Alles als Datei sichern“). Auf dem Handy öffnet sich dafür das Teilen-Menü (z. B. WhatsApp).
- Import mit Auswahl: neue Spiele sind vorausgewählt, bereits vorhandene werden nur auf Wunsch überschrieben, identische übersprungen. Alte Sicherungen (v0.01–v0.11) lassen sich weiter importieren. Importierte Daten werden geprüft und bereinigt.
- Soundboard: Stopp-Button (bleibt oben sichtbar, zeigt die Anzahl laufender Sounds), Option „Neuer Sound beendet den vorherigen“, Sounds stoppen beim Verlassen des Soundboards. Der Mix startet frisch.
- Als App installierbar (PWA): Manifest, Icons und Service Worker für GitHub Pages; läuft danach auch offline.
- Neue Dateien für das Repository: index.html, manifest.webmanifest, sw.js, Icons, README.md.

## v0.11
- 20 weitere Sounds eingebaut, jetzt insgesamt 40 in 6 Gruppen:
  - 🎯 Kill-Ansagen (13): + Monster Kill, Ownage, Rampage, Triple Kill, Unstoppable, Wicked Sick
  - 😂 Pointe & Lachen (6): + Okay, Quietscheente
  - 💀 Fail & Peinlich (6): + Windows-Fehler, Nope
  - 😢 Traurig & Verloren (3, neue Gruppe): Trauriges Klavier, Traurige Geige, Wah wah wah
  - 🎬 Drama & Spannung (7): + Alarm (Metal Gear), Warten, „Two hours later“, Run
  - 🎵 Effekte (5): + Schlag, Ohrfeige, Troped
- Die HTML-Datei ist dadurch ca. 4 MB groß.

## v0.10
- Soundboard: 20 mitgelieferte Sounds, in 5 Gruppen sortiert:
  - 🎯 Kill-Ansagen: Headshot, Boom Headshot, Double Kill, Mega Kill, Killing Spree, Dominating, Godlike
  - 😂 Pointe & Lachen: Ba-dum-tss, Lachen, „Das ist ja eine Giraffe“, Easy
  - 💀 Fail & Peinlich: GTA Wasted, Bruh, Grille, Furz
  - 🎬 Drama & Spannung: Dun dun dun, „A few moments later“, Illuminati
  - 🎵 Effekte: DJ, Doiiing
- Mitgelieferte Sounds sind fest in der App eingebettet und belegen keinen Browser-Speicher.
- Eigene Sounds: beim Hinzufügen eine Gruppe wählen oder eine neue anlegen; später per „Gruppe“ verschieben.
- Sound-Mix ist ebenfalls nach Gruppen sortiert.
- Die HTML-Datei ist dadurch ca. 2 MB groß.

## v0.09
- Bingo zusammengeführt: Ein einziger Eintrag „Bingo“ (gemeinsames Feld als Grundspiel, „jeder bekommt ein eigenes Feld“ als Option). Dadurch wird Bingo im Spielgenerator nicht doppelt gewichtet.
- Die beiden Einträge aus v0.08 (gemeinsames/eigenes Feld) werden beim Start automatisch entfernt.
- Korrektur zur ersten Auslieferung von v0.09: Der neue Eintrag „Bingo“ fehlte dort noch im Archiv und wurde nachgereicht (geprüft mit frischer Installation und Upgrade von v0.08).

## v0.08
- Neu im Spielearchiv: Bingo (gemeinsames Feld) und Bingo (eigenes Feld), jeweils mit Bild.
- Zufallsgenerator: neuer Bereich „Bingo-Feld“ – mischt die Zahlen 1–9 in ein 3×3-Feld, wahlweise mehrere Felder auf einmal (1–12).
- Offen: Zählen Diagonalen? Darf ein Spieler dasselbe Feld mehrfach belegen? Spielende ohne Bingo?

## v0.07
- Bilder für Spiele: Auswahl aus rund 100 Symbolen (Emojis) im Spiel-Editor (Feld „Bild“, „∅“ = kein Bild).
- Alle mitgelieferten Spiele haben ein Bild; bereits vorhandene Spiele bekommen es automatisch, sofern sie noch keins haben.
- Bild wird im Spielearchiv, beim Spielgenerator (groß beim gezogenen Spiel) und in der Liste der gezogenen Spiele angezeigt.
- Fuchsjagd korrigiert: Der Fuchs wirft zweimal, einmal mit rechts und einmal mit links (Vorsprung). Dreimal werfen als Anfänger-Variante.

## v0.06
- Fuchsjagd: Regeln ergänzt (Quelle: Planet Wissen / WDR), inkl. Variante mit bewerteten Kegelbildern.
- Namensliste korrigiert: Log In (Team) und Tannenbaum haben keine Namensliste mehr (Teamspiele). Wird einmalig auch in bereits vorhandenen Daten angepasst.

## v0.05
- Neu: Rechenkette (Rechenspiel mit + − × : =, strikt von links nach rechts, höchstes Ergebnis gewinnt).
- Offen: Platzierung der Zahlen (frei oder feste Wurfreihenfolge).

## v0.04
- Neu: In die Vollen (Grundspiel, 3 Würfe pro Spieler, Kegel nach jedem Wurf neu aufgestellt).
- Regeln ergänzt: Tannenbaum (mit optionalem Joker), Hohe Hausnummer, Niedrige Hausnummer, Schiffe versenken.
- Bereits angelegte Platzhalter ohne Regeltext werden automatisch befüllt; selbst bearbeitete Spiele bleiben unverändert.
- Weiterhin offen: Fuchsjagd (Regeln fehlen), Anzahl Striche pro Boot bei Schiffe versenken.

## v0.03
- Mitgelieferte Spiele werden beim Start einmalig angelegt (gelöschte kommen nicht zurück, eigene Spiele bleiben unberührt):
  - Log In (Team), Log In (Solo)
  - Wie du mir, so ich dir; Berg- und Talbahn; Miteinander; Mensch ärgere Dich nicht; Sargspiel (Regeln aus den Anleitungsblättern)
  - Tannenbaum, Fuchsjagd, Hohe Hausnummer, Niedrige Hausnummer, Schiffe versenken (Platzhalter, Regeln noch offen)
- Neue Kategorien „In die Vollen“ und „Abräumen“ werden automatisch angelegt.
- Sicherung/Export enthält nun auch die Info, welche Spiele bereits mitgeliefert wurden.

## v0.02
- Bisheriger „Zufallsgenerator“ (Spiele ziehen) umbenannt in **Spielgenerator** (Tab, Überschrift, Icon 🎮).
- Neuer **Zufallsgenerator** (Tab): Zahlen würfeln von–bis (einschließlich).
  - Anzahl Würfe (1–50), Summe bei mehreren Würfen
  - Option „Keine doppelten Zahlen innerhalb eines Wurfs“
  - Schnellwahl: W6, W20, W100, Kegel 1–9
  - Verlauf der letzten 30 Würfe, leerbar
- Übersicht: Schnellzugriff um „🎲 Würfeln“ ergänzt.
- Versionsanzeige in Kopfzeile, Fußzeile und Entwicklermodus.

## v0.01
- Erster Prototyp: Spielearchiv, Zufallsgenerator (Spiele ziehen ohne Zurücklegen), Soundboard mit Mix, Kategorien, Export/Import, Entwicklermodus.
