// =====================================================================
//  EINSTELLUNGEN – nur diese Datei musst du anpassen.
// =====================================================================
window.TAUSCH_CONFIG = {
  titel: "MTV Sticker-Tausch",
  verein: "Mellendorfer TV von 1919 e.V.",
  saison: "Saison 2026/27",

  // Höchste Sticker-Nummer im Album (letzte Seite im Album nachschauen!)
  anzahlSticker: 200,

  // Firebase-Zugangsdaten hier einfügen (siehe ANLEITUNG.md, Schritt 4).
  // Solange hier null steht, läuft die App im Demo-Modus:
  // Daten bleiben dann nur auf dem eigenen Handy.
  firebase: null
  /* Beispiel:
  firebase: {
    apiKey: "AIza...",
    authDomain: "mtv-sticker.firebaseapp.com",
    projectId: "mtv-sticker",
    storageBucket: "mtv-sticker.appspot.com",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abc123"
  }
  */
};
