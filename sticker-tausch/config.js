// =====================================================================
//  EINSTELLUNGEN – nur diese Datei musst du anpassen.
// =====================================================================
window.TAUSCH_CONFIG = {
  titel: "Sticker-Tauschbörse",
  untertitel: "Für das MTV-Sammelalbum 2026/27",
  hinweis: "Privat organisiert – kein Angebot des Vereins",

  // Für den Datenschutzhinweis in der App (Pflicht): wer betreibt die Tauschbörse?
  betreiber: "",      // z. B. "Max Mustermann"
  kontaktEmail: "",   // z. B. "sticker-tausch@example.de"

  // Höchste Sticker-Nummer im Album (letzte Seite im Album nachschauen!)
  anzahlSticker: 424,

  // Firebase-Zugangsdaten hier einfügen (siehe ANLEITUNG.md, Schritt 4).
  // Solange hier null steht, läuft die App im Demo-Modus:
  // Daten bleiben dann nur auf dem eigenen Handy.
  firebase: {
    apiKey: "AIzaSyCxlTYccvVWY7i6tok4w8HK4kAUyJltWoY",
    authDomain: "mtv-stickertausch.firebaseapp.com",
    projectId: "mtv-stickertausch",
    storageBucket: "mtv-stickertausch.firebasestorage.app",
    messagingSenderId: "442749483589",
    appId: "1:442749483589:web:a8726f45162a56e930c12c"
  }
};
