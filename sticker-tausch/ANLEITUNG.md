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

4. Trag in `config.js` auch die richtige **`anzahlSticker`** ein: die höchste Nummer im Album.

> Der `apiKey` ist kein Geheimnis. Er steht bei jeder Firebase-Web-App im Browser.
> Geschützt werden die Daten durch die Regeln aus Schritt 3.

## 5. Online stellen (kostenlos)

**Variante A – Netlify Drop (am einfachsten, ohne Programmierkenntnisse)**

1. Öffne <https://app.netlify.com/drop> und leg ein kostenloses Konto an.
2. Zieh den **ganzen Ordner `sticker-tausch`** in das Fenster.
3. Du bekommst sofort einen Link wie `https://xyz-123.netlify.app`.
   Unter *Site configuration → Change site name* kannst du ihn z. B. in
   `mtv-sticker.netlify.app` umbenennen.

Für Änderungen (z. B. an `config.js`) ziehst du den Ordner unter *Deploys* einfach erneut hinein.

**Variante B – Firebase Hosting** (gleiches Projekt, Link `mtv-sticker.web.app`)

```bash
npm install -g firebase-tools
firebase login
cd sticker-tausch
firebase init hosting   # Projekt wählen, public directory: .  , Single-Page-App: nein
firebase deploy
```

**Variante C – GitHub Pages**: Den Ordner in ein GitHub-Repository legen,
unter *Settings → Pages* den Branch auswählen. Der Link lautet dann
`https://<name>.github.io/<repo>/sticker-tausch/`.

## 6. Testen und in die Gruppe schicken

1. Öffne den Link auf deinem Handy, leg ein Profil an und trag ein paar Nummern ein.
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
| **Mein Album** | Umschalter „Suche ich“ / „Hab ich doppelt“. Nummern antippen oder schnell eintippen (`4, 17, 30-35`). Bei Doppelten zählt jedes Tippen +1, unten gibt es − und +. |
| **Tauschpartner** | Alle anderen Sammler, sortiert nach Treffern. „Tausch passt“ heißt: beide haben etwas für den anderen. Antippen → Nummern auswählen → **Tausch vorschlagen**. Oben: „Wer hat Nr. 42?“ |
| **Vorschläge** | Eingegangene Vorschläge annehmen oder ablehnen. Nach der Übergabe „Getauscht ✓“ tippen, dann werden die eigenen Listen automatisch angepasst. |

**Benachrichtigungen:** Die App verschickt keine Push-Nachrichten. Nach dem Senden
eines Vorschlags gibt es deshalb den Knopf „Per WhatsApp Bescheid sagen“.

**Anderes Handy:** Das Profil hängt am Browser. Wer das Handy wechselt, tippt im
alten Browser auf *Mein Album → Auf anderem Gerät nutzen* und gibt den Code auf dem
neuen Handy ein. Wichtig: Wer den Link aus WhatsApp öffnet, landet manchmal in
WhatsApps eigenem Browser. Am besten immer im gleichen Browser öffnen (Safari/Chrome)
oder die App zum Home-Bildschirm hinzufügen.

**Ausprobieren ohne Firebase:** Solange in `config.js` `firebase: null` steht, läuft
die App im Demo-Modus mit Beispiel-Sammlern. Die Daten bleiben dann nur im eigenen
Browser. Lokal starten: im Ordner `python3 -m http.server 8080` und
<http://localhost:8080> öffnen.

**Aufräumen nach der Saison:** In der Firebase-Konsole unter *Firestore Database*
die Sammlungen `sammler`, `tausch` und `kopplung` löschen.

## Probleme?

| Meldung | Lösung |
|---|---|
| „Anmeldung fehlgeschlagen … Anonym“ | Schritt 2: Anonyme Anmeldung ist nicht aktiviert. |
| „Keine Verbindung … permission-denied“ | Schritt 3: Regeln nicht veröffentlicht oder unvollständig kopiert. |
| Seite bleibt bei „Lade Tauschbörse …“ | Tippfehler in `config.js` (Komma oder Anführungszeichen vergessen). |
| Seite leer, wenn man `index.html` doppelt anklickt | Die App muss über einen Webserver laufen (Schritt 5 oder `python3 -m http.server`). |
