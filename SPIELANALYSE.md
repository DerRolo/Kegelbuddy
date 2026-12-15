# KegelBuddy – Multiplayer-Eignung der vorhandenen Spiele

Ursprüngliche Analyse für v0.12 (15 mitgelieferte Spiele). Den Umsetzungsstand ab v0.14 findest du ganz unten. Grundlage sind ausschließlich die Regeltexte in `SEED_GAMES` (index.html). Es wurde nichts am Regelwerk geändert.

## Wichtigster Befund

**Im bisherigen Code existiert keine Punkteberechnung.** Spiele bestehen nur aus Text (Name, Beschreibung, Regeln, Kategorien, Namensliste, Dauer, Icon). „Vorhandene Punkteberechnung wiederverwenden“ ist daher nicht möglich. Die Wertung wird neu implementiert, und zwar **streng nach dem bestehenden Regeltext**. Wo der Text etwas offenlässt, steht es unten als „Offen“. Dort wird nichts erfunden, sondern es wird zur Host-Einstellung oder zur Entscheidung durch den Besitzer der Regeln.

## Umsetzungsprinzip

- Jedes Spiel wird ein Modul: eine reine Funktion `(Einstellungen, Ereignisliste) → Spielstand` (Rangliste, aktiver Spieler, Runde, Status).
- In der Datenbank werden nur **Ereignisse** gespeichert (z. B. „Spieler X wirft 7“, „Spieler Y loggt“), angehängt und nie überschrieben. Alle Geräte berechnen den Stand mit demselben Modul, deshalb sind Ranglisten überall identisch.
- Korrigieren durch den Host heißt: ein Ereignis wird ersetzt oder annulliert, der Stand wird neu berechnet.
- Jedes Modul bekommt Tests anhand der Beispiele aus den Regeltexten (z. B. Miteinander 6+6 → 12/12, Mensch ärgere Dich nicht „17 → 0“, Rechenkette −7,5).
- Spiel-IDs bleiben die vorhandenen (`s_hohehaus` usw.), die Archiv-Karten bleiben unverändert.

## Übersicht

| Spiel (ID) | Mechanik | Eingabe | Eignung | Welle |
|---|---|---|---|---|
| In die Vollen (`s_indievollen`) | 3 Würfe pro Spieler, Summe | Zahl 0–9 | voll geeignet | 1 |
| Berg- und Talbahn (`s_bergtal`) | 10 Durchgänge, ab 6 wird abgezogen, Pudel 0/10 | Zahl 0–9 | voll geeignet | 1 |
| Hohe Hausnummer (`s_hohehaus`) | 3 Würfe, Stelle wählen, Gosse 0 | Zahl + Stelle | voll geeignet | 1 |
| Niedrige Hausnummer (`s_niedrighaus`) | wie oben, Gosse zählt 9 | Zahl + Stelle | voll geeignet | 1 |
| Miteinander (`s_miteinander`) | Gleiche Zahl im Durchgang = Partner, Summen | Zahl | geeignet, Wertung erst nach vollständigem Durchgang | 1 |
| Mensch ärgere Dich nicht (`s_maedn`) | Ziel genau 50, gleiche Gesamtzahl wirft andere auf 0 | Zahl | geeignet, reihenfolgeabhängig | 2 |
| Log In (Solo) (`s_login_solo`) | Punkte sammeln, loggen, Gosse/5 verliert, Rauswerfen | Zahl + „Loggen“ | geeignet, reihenfolgeabhängig | 2 |
| Wie du mir, so ich dir (`s_wiedumir`) | Vergleich mit Vorder-/Hintermann, Striche, Ausscheiden bei 20 | Zahl | geeignet, Regel teils mehrdeutig | 2 |
| Sargspiel (`s_sarg`) | Striche/Sternchen/Kringel, 13 Striche = tot | Ereignis-Buttons | geeignet, braucht Ereigniseingabe statt Zahl | 2 |
| Rechenkette (`s_rechenkette`) | 5 Würfe, Rechnung links nach rechts | Zahl | geeignet, Regel offen | 2 |
| Bingo (`s_bingo`) | 3×3-Feld, gemeinsames oder eigenes Feld | Zahl | geeignet, Regel offen, Zufallsfeld muss gespeichert werden | 2 |
| Fuchsjagd (`s_fuchsjagd`) | Fuchs gegen Jäger, Vorsprung, Zielpunkte | Zahl (+ Kegelbild bei Variante) | geeignet, asymmetrische Rollen | 2 |
| Log In (Team) (`s_login_team`) | wie Solo, aber 2 Teams | Zahl + „Loggen“ | **braucht Team-Konzept** | 3 |
| Tannenbaum (`s_tannenbaum`) | Gemeinsames Zahlenbrett pro Team streichen | Zahl | **braucht Team-Konzept** | 3 |
| Schiffe versenken (`s_schiffe`) | Wurfzahl bestimmt Zielspieler, Striche pro Boot | Zahl | **Regel unvollständig** | 3 |

Das Team-Konzept (Spieler einem Team zuordnen, Team-Rangliste) ist eine eigene Erweiterung des Lobby-Modells. Beides ist bei „Teamspiele“ und „Namensliste: nein“ markiert.

## Details und offene Punkte pro Spiel

**In die Vollen:** Keine Lücken. Rangliste nach Summe. Selbsteingabe unproblematisch.

**Berg- und Talbahn:** 10 Durchgänge (1–5 addieren, 6–10 abziehen). „Pudel zählt bei der Talfahrt 10“ wird als Abzug von 10 umgesetzt, also gleiche Wertung wie ein Wurf mit 10. *Offen (Rückfrage nötig):* ob das so gemeint ist. Ein Pudel ist hier bei der Talfahrt schlechter als jeder andere Wurf.

**Hohe/Niedrige Hausnummer:** Stelle (vorne/Mitte/hinten) wird nach dem Wurf gewählt, optional vorher (Schwierigkeitsstufe, wird Host-Einstellung). Eine bereits belegte Stelle ist gesperrt. Jede Stelle genau einmal, Eingabe also Zahl + Stelle.

**Miteinander:** Anzahl Runden = Anzahl Teilnehmer, Eröffnung rotiert. Die Wertung eines Durchgangs steht erst fest, wenn alle geworfen haben. Bis dahin zeigt die Rangliste den letzten vollständigen Stand. Selbsteingabe möglich, aber Host muss fehlende Würfe nachtragen oder überspringen können.

**Mensch ärgere Dich nicht:** Reihenfolge ist entscheidend. Selbsteingabe nur, wenn der Spieler an der Reihe ist (sonst Stand uneindeutig). *Offen:* Wenn ein Wurf gleichzeitig „genau 50“ und „gleiche Zahl wie ein anderer“ bedeutet, hat das Ziel Vorrang (Siegerlogik, bisher im Text nicht festgelegt). Dann Host-Einstellung oder Entscheidung nötig.

**Log In (Solo):** Aktionen: Wurf und „Loggen“. Gosse (0) oder 5 → ungesicherte Punkte verfallen. *Offen:* (1) Ob ein Wurf von 5 oder 0 selbst Punkte bringt, bevor sie verfallen, was ohne Folgen bleibt. (2) „Rauswerfen“ gilt laut Text nach einem Log. Ob auch für ungeloggte Zwischenstände, ist nicht gesagt. Standard: nur gesicherte Punkte. (3) Beendigung: feste Zugzahl oder Zielpunktzahl, wird Host-Einstellung.

**Wie du mir, so ich dir:** Vorder- und Hintermann ergeben sich aus der Sitzreihenfolge. *Offen:* (1) Satz „Bei gleichen Würfen zu Vorder- und Hintermann entfällt der Strich“ lässt zwei Lesarten zu (gleich zu beiden gleichzeitig, oder jeweils bei Gleichstand mit einem Nachbarn). (2) Wie sich Nachbarn nach Ausscheiden (Variante 2, 20 Striche) neu ergeben. (3) Zwei Spieler: Vorder- und Hintermann sind dieselbe Person. Vor Umsetzung klären.

**Sargspiel:** Eingabe als Ereignisse: Fall (nichts), daneben (Strich), zweiter Wurf mit Rest (Strich), abgeräumt (Sternchen + Strich für den Vorgänger), Vollen-Zwang (Kringel). 3 Sternchen löschen 1 Strich, 3 Kringel geben 1 Strich. *Offen:* Wer ist „der vor ihm Spielende“ nach Ausscheiden: der vorherige noch lebende Spieler? Standard-Annahme, aber bitte bestätigen. Außerdem ob bei Strichlöschen der Sarg unter 0 gehen kann (nein, Minimum 0).

**Schiffe versenken:** (Inzwischen geklärt: Segelboot mit 7 Strichen, siehe Stand v0.14.) Der Regeltext sagte selbst „Offen: Anzahl der Striche pro Boot“. Ohne diese Zahl ist das Spiel nicht spielbar. Vorschlag: Host stellt sie vor Spielstart ein, **kein Vorgabewert**. Bei „4 Plätze weiter“ zählt vermutlich im Kreis über noch lebende Spieler (Annahme, bestätigen).

**Rechenkette:** Strikt links nach rechts. Exakte Brüche statt Fließkomma, damit −7,5 sauber vergleichbar ist. Division durch 0 → −∞ (laut Beispiel). *Offen:* (1) freie Platzierung oder strikte Reihenfolge der Würfe, Host-Einstellung, steht im Regeltext ausdrücklich noch offen. (2) 0 : 0 ist nicht beschrieben. (3) Gleichstand im Endergebnis.

**Bingo:** Das Feld wird beim Start einmal zufällig erzeugt und in der Datenbank gespeichert (nicht pro Gerät zufällig). *Offen (laut Regeltext):* Diagonalen zählen, mehrfach genutztes Feld, Ende ohne Bingo. Alles Host-Einstellungen. Die Strich-Variante ist eigene Option.

**Fuchsjagd:** Rollen Fuchs/Jäger, Fuchs wirft zweimal Vorsprung (rechts/links), dann abwechselnd. Die Variante mit Kegelbildern (Alle Neune 200, Kranz 300, Königsstraße 90, Vorderkegel-Regel) braucht eine Eingabe nach Kegelbild statt Zahl, also eine eigene Eingabemaske. *Offen:* Ob „überholt“ pro einzelnem Jäger oder für die Summe der Jäger gilt, und was „Einholen reicht nicht“ für mehrere Jäger bedeutet. Mehrfach Fuchswechsel: Reihenfolge der Füchse ist nicht festgelegt.

**Log In (Team) und Tannenbaum:** Erst nach Team-Konzept. Tannenbaum zusätzlich: Joker (Zahl vorab festlegen) wird Host-Einstellung; „Wird eine Zahl getroffen, wird sie einmal gestrichen“ pro Team gemeinsam.

## Empfohlene Reihenfolge

1. **Welle 1:** In die Vollen, Berg- und Talbahn, Hohe/Niedrige Hausnummer, Miteinander. Regeln vollständig, nur zwei kleine Rückfragen (Pudel Talfahrt, Teilnehmeranzahl).
2. **Welle 2:** nach Klärung der oben genannten offenen Punkte.
3. **Welle 3:** nach Team-Erweiterung bzw. Entscheidung zu Schiffe versenken.


---

## Stand v0.14: alle 15 Spiele angebunden – gewählte Auslegungen

Alle Spiele sind multiplayerfähig (Archiv-Karte, Regeltext und Datenstruktur unverändert). **Wo der Regeltext offen war, ist es eine Host-Einstellung beim Spielstart oder – wenn der Text die Antwort doch enthält – wörtlich umgesetzt.** Die folgende Tabelle zeigt, was ich entschieden habe. Bitte prüfen; Änderungen sind jeweils klein.

| Spiel | Umsetzung / Annahme |
|---|---|
| Berg- und Talbahn | Pudel zählt in der Talfahrt als Abzug von 10 |
| Hohe/Niedrige Hausnummer | Stelle wird nach dem Wurf gewählt. Die Variante „Stelle vorher ansagen“ ist **nicht** abgebildet |
| Mensch ärgere Dich nicht | Ziel einstellbar (Standard 50). Über das Ziel hinaus → 0. Genau das Ziel gewinnt, auch bei gleicher Zahl wie ein anderer. Das Spiel endet beim ersten Gewinner. Ein Gosse wirft niemanden raus |
| Log In (Solo) | Zielpunktzahl (Vorgabe 100) und/oder Würfe pro Spieler als Einstellung, **beides steht nicht im Regeltext**. Gosse/5 → ungesicherte Punkte weg. Rauswerfen vergleicht nur gesicherte Punkte. Ungesicherte Punkte am Spielende zählen nicht |
| Log In (Team) | Zwei Teams, das Team wechselt nach dem Loggen. Einstellung, ob auch nach Gosse/5 gewechselt wird (Vorgabe: nein, steht nicht im Regeltext). Kein Rauswerfen (nur Solo) |
| Tannenbaum | Joker optional: Wird die Joker-Zahl geworfen, obwohl alle gestrichen sind, gibt es einen Joker, den das Team auf eine beliebige offene Zahl einlöst. Gosse streicht nichts |
| Sargspiel | „Vor ihm Spielender“ = vorheriger noch lebender Spieler. 3 Sternchen löschen einen Strich (nicht unter 0), 3 Kringel geben einen Strich. Fünf Eingabe-Buttons statt Zahlenfeld. Striche bis zum Tod einstellbar (13) |
| Schiffe versenken | Segelboot mit 7 Strichen (laut deiner Zeichnung): Bei jedem Treffer fällt ein Strich weg, beginnend am Mast (Mast, Segel oben, Segel unten, Rumpf links/rechts/unten, zuletzt der Balken). Nach 7 Treffern ist das Boot versenkt. Das Boot wird in der Rangliste gezeichnet. Der Wurf bestimmt, wie viele Plätze im Kreis der noch lebenden Spieler weitergezählt wird; **Gosse und jede Zahl, die im Kreis wieder beim Werfer landet, ist ein Eigentreffer** |
| Wie du mir, so ich dir | Jedes Nachbarpaar wird einmal verglichen, der Schlechtere bekommt einen Strich, bei Gleichstand keiner. „Ungültig“ ist ein eigener Button und gibt immer einen Strich (wird nicht verglichen). Ende: feste Durchgänge (Vorgabe 10) oder Ausscheiden bei 20 Strichen; danach neue Nachbarn unter den Lebenden |
| Rechenkette | Einstellung strikt/frei platziert (Regeltext: offen, Vorgabe strikt). Exakte Brüche. Teilen durch 0 ergibt −∞/+∞ (laut Beispiel); 0 : 0 ist nicht definiert und wird nicht gerankt. Rechnen mit ∞ ist meine Erweiterung |
| Bingo | Gemeinsames Feld oder eigene Felder, Diagonalen zählen (so im Regeltext genannt, abschaltbar). Das Zufallsfeld wird beim Start einmal erzeugt und gespeichert. Die Strich-Varianten sind **nicht** abgebildet (Regeltext uneindeutig) |
| Fuchsjagd | Ein Spiel = eine Jagd. Gewinnen die Jäger, startet der Host das nächste Spiel mit neuem Fuchs. „Überholt“ gilt je Jäger oder summiert (Einstellung, Vorgabe je Jäger). Wurfreihenfolge: Vorsprung, dann Jäger 1, Fuchs, Jäger 2 … (nur Hinweis „dran“, nicht erzwungen). Kegelbilder-Variante mit Ein-Tipp-Buttons |

Allgemein: Die Reihenfolge („dran“) wird angezeigt, aber **nicht erzwungen**; der Host kann jeden Eintrag zurücknehmen oder nachtragen. Neu ab v0.14: Der Host kann verlangen, dass Einträge der Mitspieler bestätigt werden müssen.
