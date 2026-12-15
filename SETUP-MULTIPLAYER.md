# Multiplayer einrichten (Supabase)

Dauert etwa 10 Minuten. Kosten: Der kostenlose Supabase-Tarif reicht für Kegelrunden. Inaktive Gratis-Projekte werden nach einiger Zeit pausiert – dann im Dashboard wieder starten.

1. Auf supabase.com ein Konto anlegen und **New project** erstellen (Region z. B. Frankfurt).
2. **Authentication → Sign In / Providers → Allow anonymous sign-ins** einschalten. (Es gibt keine Benutzerkonten; jedes Gerät bekommt automatisch eine anonyme ID.)
3. **SQL Editor → New query**: Inhalt von `supabase/schema.sql` einfügen und **Run**. Das legt Tabellen, Zugriffsregeln (RLS), Funktionen und Echtzeit an. Das Skript kann bei Bedarf erneut ausgeführt werden.
4. **Project Settings → API**: *Project URL* und den *anon public* Key kopieren und in `mp/config.js` eintragen.
   **Nur den anon-Key verwenden. Den service_role-Key niemals ins Repository.**
5. Geänderte Dateien ins GitHub-Repository hochladen (inkl. Ordner `mp/`, `supabase/`, `scripts/`, `.github/`). In `sw.js` bei neuen Versionen die Zahl bei `CACHE` hochzählen.
6. Test: Auf zwei Geräten oder in zwei Browser-Profilen die App öffnen → Multiplayer → auf Gerät A Runde erstellen, auf Gerät B den Code eingeben (oder den Link öffnen).

## Sicherheit in Kürze

- Clients dürfen die Tabellen nur **lesen**, und nur Mitglieder der jeweiligen Lobby. Alle Änderungen laufen über Datenbankfunktionen, die prüfen: Nur der Host darf Host-Aktionen ausführen; im Selbsteingabe-Modus darf jeder nur eigene Ergebnisse eintragen oder zurücknehmen.
- Der Beitrittscode hat 6 Zeichen. Wer ihn kennt, kann beitreten. Für Kegelabende gedacht, nicht für sensible Daten. Gespeichert werden nur Rundenname, Anzeigenamen und Würfe.

## Android-APK (Capacitor)

Die signierte APK entsteht über den GitHub-Workflow „Android-Release“. Die Schritte (Secrets, Starten, Installieren) stehen in `ANLEITUNG.md`, Teil 5. iOS/iPadOS: PWA über Safari. Windows/macOS/Linux: Browser.

## Bekannte Grenzen dieser Version

- Nicht abgebildet: Hausnummer-Variante „Stelle vorher ansagen“, Bingo-Strichvarianten (siehe `SPIELANALYSE.md`).
- Die Wurfreihenfolge wird angezeigt, aber nicht erzwungen.
- Die Reihenfolge der Spieler ist die Beitrittsreihenfolge.
- Die Online-Anzeige vergleicht Server- und Geräteuhr; stark falsch gehende Uhren zeigen Teilnehmer fälschlich als offline.
