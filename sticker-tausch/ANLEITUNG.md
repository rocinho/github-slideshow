# MTV Sticker-Tausch – so bringst du die App online

Die App besteht aus ein paar Dateien in diesem Ordner. Damit alle aus der
WhatsApp-Gruppe **gemeinsam** tauschen können, braucht sie eine kleine Datenbank.
Dafür nimmst du **Firebase** von Google. Für einen Verein reicht der kostenlose
Tarif locker, eine Kreditkarte brauchst du nicht.

Zeitaufwand: etwa 20 Minuten, einmalig.

---

## 1. Firebase-Projekt anlegen

1. Öffne <https://console.firebase.google.com> und melde dich mit einem Google-Konto an.
2. **Projekt hinzufügen** → Name z. B. `mtv-sticker` → Google Analytics kannst du **ausschalten** → Projekt erstellen.

## 2. Anonyme Anmeldung einschalten

Damit niemand die Liste eines anderen verändern kann, bekommt jedes Handy
automatisch eine unsichtbare Kennung. Niemand muss ein Passwort anlegen.

1. Links im Menü: **Build → Authentication** → **Jetzt starten**.
2. Reiter **Anmeldemethode** → **Anonym** → aktivieren → Speichern.

## 3. Datenbank anlegen und Regeln setzen

1. Links: **Build → Firestore Database** → **Datenbank erstellen**.
2. Standort: `eur3 (europe-west)` oder `europe-west3 (Frankfurt)`.
3. Starte im **Produktionsmodus**.
4. Reiter **Regeln** öffnen, alles löschen und den kompletten Inhalt der Datei
   [`firestore.rules`](firestore.rules) hineinkopieren → **Veröffentlichen**.

## 4. Zugangsdaten in `config.js` eintragen

1. Zahnrad oben links → **Projekteinstellungen** → unten bei „Meine Apps“ auf das
   Symbol **`</>`** (Web) klicken.
2. App-Name z. B. `Sticker-Tausch`, **kein** Hosting anhaken → App registrieren.
3. Du siehst einen Block `const firebaseConfig = { apiKey: "...", ... }`.
   Kopiere den Teil zwischen den geschweiften Klammern in die Datei
   [`config.js`](config.js) statt `firebase: null`:

```js
  firebase: {
    apiKey: "AIza...",
    authDomain: "mtv-sticker.firebaseapp.com",
    projectId: "mtv-sticker",
    storageBucket: "mtv-sticker.appspot.com",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abc123"
  }
```

4. `anzahlSticker` steht schon auf **424**. Nur ändern, falls das Album doch anders nummeriert ist.

> Der `apiKey` ist kein Geheimnis. Er steht bei jeder Firebase-Web-App im Browser.
> Geschützt werden die Daten durch die Regeln aus Schritt 3.

## 5. Online stellen mit deinem Netlify-Account

Netlify hostet die App kostenlos. Für einen Verein reicht der Gratis-Tarif.

**Erstes Hochladen**

1. Bei <https://app.netlify.com> einloggen.
2. Oben **Add new project → Deploy manually** wählen (oder direkt <https://app.netlify.com/drop> öffnen).
3. Den **ganzen Ordner `sticker-tausch`** in das Feld ziehen. Den Ordner selbst, nicht die ZIP-Datei
   und nicht die einzelnen Dateien.
4. Nach ein paar Sekunden ist die Seite online, mit einem Link wie `https://zauberhafte-katze-123.netlify.app`.

**Schöneren Link einstellen**

*Project configuration → General → Change project name* → z. B. `mtv-sticker`.
Der Link lautet dann `https://mtv-sticker.netlify.app`. Das am besten **vor** dem Teilen in WhatsApp machen.

**Später etwas ändern** (z. B. `config.js`)

Im Projekt auf **Deploys** gehen und den geänderten Ordner erneut in das Feld
„Drag and drop your project folder here“ ziehen. Der Link bleibt gleich, und die eingetragenen
Daten bleiben erhalten, weil sie in Firebase liegen und nicht bei Netlify.

> Erst Schritt 1–4 erledigen, dann hochladen. Ohne Firebase-Daten in `config.js` läuft die
> App online im Demo-Modus, und jeder sieht nur seine eigenen Einträge.

**Alternative ohne Netlify:** Firebase Hosting (Link `mtv-sticker.web.app`) über die Kommandozeile:
`npm install -g firebase-tools`, `firebase login`, im Ordner `firebase init hosting`, dann `firebase deploy`.

### Neue Version hochladen (Update)

Wenn sich `firestore.rules` geändert hat: **zuerst** die neuen Regeln in Firebase
einfügen und veröffentlichen, **dann** den Ordner bei Netlify hochladen. Sonst
funktionieren neue Funktionen (z. B. der Wiederherstellungscode) nicht.

## 6. Testen und in die Gruppe schicken

1. Öffne den Link auf deinem Handy, leg ein Profil an und tipp ein paar fehlende Sticker an.
2. Öffne den Link auf einem zweiten Handy (oder im privaten Fenster) mit einem anderen Namen.
   Unter **Tauschpartner** sollte das erste Profil auftauchen.
3. Schick den Link in die WhatsApp-Gruppe. Vorschlag für den Text:

> ⚽ Sticker-Tauschbörse für unser MTV-Album! Trag ein, was du doppelt hast und was dir fehlt.
> Die App zeigt dir, wer zu dir passt: <LINK>
> Tipp: Über „Teilen → Zum Home-Bildschirm“ ist die App wie eine echte App auf dem Handy.

---

## So funktioniert die App

| Bereich | Was man dort macht |
|---|---|
| **Mein Album** | Alle 424 Nummern stehen als Kacheln da. Standard ist **„Fehlt mir“**: Man tippt nur die Sticker an, die noch fehlen (blau umrandet), alles andere zählt als vorhanden. Wer erst wenige Sticker hat, schaltet auf **„Hab ich“** und tippt die vorhandenen an. Beim Umschalten bleibt alles erhalten. Bei **„Doppelt“** zählt jedes Tippen einen Doppelten mehr (blau mit ×-Zahl), unten gibt es − und +. Wer Nummern lieber über die Tastatur eingibt: „Lieber Nummern eintippen?“ (`1-40, 57`). |
| **Tauschpartner** | Alle anderen Sammler, sortiert nach Treffern. „Tausch passt“ heißt: beide haben etwas für den anderen. Antippen → Nummern auswählen → **Tausch vorschlagen**. Oben: „Wer hat Nr. 42?“ |
| **Vorschläge** | Eingegangene Vorschläge annehmen oder ablehnen. Nach der Übergabe „Getauscht ✓“ tippen, dann werden die eigenen Listen automatisch angepasst. |

**Mehrere Kinder, ein Handy:** *Mein Album → „+ Weiteres Album anlegen“*. Danach erscheint
oben die Leiste „Album von: Paul | Mia“ zum Umschalten. Jedes Album hat eigene Listen,
Tauschvorschläge und einen eigenen Wiederherstellungscode (für jedes Kind einen Screenshot).
Neue Vorschläge beim gerade nicht gewählten Kind zeigt eine Zahl am Namen. Geschwister
tauchen gegenseitig als Tauschpartner auf.

**Handynummer (freiwillig):** Wer eine Nummer einträgt (beim Anlegen oder unter *Dein Profil*),
gibt sie nur bei **angenommenen** Tauschen frei: Der Vorschlagende gibt sie mit dem Vorschlag
mit, der Empfänger beim Annehmen. Erst dann sehen beide die Nummer des anderen und einen
Knopf „Per WhatsApp schreiben“, der direkt den richtigen Chat öffnet. Das erzwingen die
Firebase-Regeln, nicht nur die App. Feld leeren oder Profil löschen entfernt die Nummer überall.

**Benachrichtigungen:** Die App verschickt keine Push-Nachrichten. Nach dem Senden
eines Vorschlags gibt es deshalb den Knopf „Per WhatsApp Bescheid sagen“.

**Wie die App dich wiedererkennt:** Der Browser bekommt beim ersten Öffnen eine
unsichtbare, anonyme Kennung. Nur diese Kennung darf das Profil ändern. Dazu bekommt
jeder einen **Wiederherstellungscode** (z. B. `K7PM-3XQ9-TRWA`), der nach dem Anlegen
groß angezeigt wird – Screenshot machen! Mit dem Code holt man sein Album auf jedes
Handy zurück: Startseite → „Du hattest schon ein Profil?“. Später wieder anzeigen:
*Mein Album → Wiederherstellungscode anzeigen*.

Die App zeigt außerdem einen Tipp, sie auf den Home-Bildschirm zu legen. Das ist vor
allem auf dem iPhone wichtig: Safari löscht Daten von Webseiten, die 7 Tage nicht
geöffnet wurden, und Links aus WhatsApp öffnen in einem eigenen Mini-Browser.

**Profil löschen:** *Mein Album → Mein Profil löschen*. Name, Kontakt und Listen
werden geleert, der Wiederherstellungscode wird ungültig.

**Ausprobieren ohne Firebase:** Solange in `config.js` `firebase: null` steht, läuft
die App im Demo-Modus mit Beispiel-Sammlern. Die Daten bleiben dann nur im eigenen
Browser. Lokal starten: im Ordner `python3 -m http.server 8080` und
<http://localhost:8080> öffnen.

**Aufräumen nach der Saison:** In der Firebase-Konsole unter *Firestore Database*
alle Sammlungen löschen (`sammler`, `tausch`, `privat`, `wiederherstellung`, `beitritt`,
`telefon`, `kontakt`, ggf. `kopplung`). Das versprichst du auch im Datenschutzhinweis.

## Datenschutz

> Kein Rechtsrat – nur das, was für so eine private Tauschbörse üblich und sinnvoll ist.

1. **Betreiber eintragen:** In `config.js` bei `betreiber` deinen Namen und bei
   `kontaktEmail` eine E-Mail-Adresse eintragen. Die App zeigt daraus unten unter
   **„Datenschutz“** einen fertigen Datenschutzhinweis an. Am besten eine eigene
   Adresse nur dafür anlegen, die Angaben sieht jeder mit dem Link.
2. **Standort prüfen:** Der Hinweis sagt „Datenbank-Standort Frankfurt“. Prüfe in
   Firebase unter *Firestore Database*, ob dort `europe-west3` steht. Wenn nicht, den
   Text in `app.js` (Funktion `datenschutzPanel`) anpassen.
3. **Keine Datenweitergabe an Google Fonts & Co.:** Schriften und die Firebase-Bibliothek
   liegen im App-Ordner (`fonts/`, `firebase/`). Beim Öffnen werden nur die eigene Seite
   (Netlify) und die Firebase-Datenbank kontaktiert. Es gibt keine Analyse und kein Tracking.
4. **Sparsam bleiben:** Vornamen oder Spitznamen reichen, die Kontaktangabe ist freiwillig.
   Bei Kindern sollten die Eltern Bescheid wissen.
5. **Löschen:** Jeder kann sein Profil selbst löschen. Nach der Saison löschst du alles.

## Admin: unpassende Profile löschen

Als Admin siehst du beim Antippen eines Sammlers unten den Knopf **„Profil löschen (Admin)“**.
Einmalig einrichten:

1. Deine Geräte-Kennung findest du nur in Firebase (die App zeigt sie niemandem an):
   *Firestore → Daten → sammler →* dein Profil anklicken → Feld `owners`. Jeder Eintrag
   dort ist eines deiner Geräte.
2. In Firebase: *Firestore → Daten → „+ Sammlung starten“*.
   - Sammlungs-ID: `admin`
   - Dokument-ID: `liste`
   - Feld: `uids`, Typ **array**, darin je Gerät ein Eintrag vom Typ **string** mit der Kennung
     aus `owners`
3. Speichern und die App neu laden. Beim Antippen eines Sammlers erscheint jetzt unten
   „Profil löschen (Admin)“.

Die Kennung gehört zu diesem Browser auf diesem Gerät. Für ein zweites Gerät oder nach dem
Löschen der Browserdaten die neue Kennung zusätzlich ins Array eintragen.

## Wie viele können mitmachen?

Der kostenlose Firebase-Tarif erlaubt 50.000 Lesezugriffe und 20.000 Speichervorgänge pro Tag.
Die App spart dabei: Sie merkt sich alle Profile auf dem Handy und lädt beim nächsten Öffnen nur
die Profile, die sich seitdem geändert haben. Mehrere Tipps kurz hintereinander werden als ein
Speichervorgang verschickt.

- **Bis etwa 300 Sammler** reicht der kostenlose Tarif im Normalbetrieb.
- **Am Starttag** wird es am knappsten: Wer zum ersten Mal öffnet, lädt einmal alle Profile.
  Melden sich an einem Tag 300 Leute neu an, sind das rund 45.000 Lesezugriffe.
- **Wenn das Limit erreicht ist**, zeigt die App bis zum nächsten Morgen (ca. 9 Uhr) „Keine
  Verbindung“. Es geht nichts verloren.
- **Sicherheitsnetz:** In der Firebase-Konsole unten links auf **Upgrade → Blaze** umstellen und
  unter *Budgets & Alerts* ein Budget von z. B. 1 € anlegen. Bis zu den kostenlosen Mengen bleibt
  es gratis, darüber kosten 100.000 Lesezugriffe etwa 6 Cent.

## Probleme?

| Meldung | Lösung |
|---|---|
| „Anmeldung fehlgeschlagen … Anonym“ | Schritt 2: Anonyme Anmeldung ist nicht aktiviert. |
| „Keine Verbindung … permission-denied“ | Schritt 3: Regeln nicht veröffentlicht oder unvollständig kopiert. |
| Kein „Sichere deinen Code“ nach dem Anlegen | Die neuen Regeln (mit `wiederherstellung`) sind noch nicht veröffentlicht. |
| Seite bleibt bei „Lade Tauschbörse …“ | Tippfehler in `config.js` (Komma oder Anführungszeichen vergessen). |
| Seite leer, wenn man `index.html` doppelt anklickt | Die App muss über einen Webserver laufen (Schritt 5 oder `python3 -m http.server`). |
