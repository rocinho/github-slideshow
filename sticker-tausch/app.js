// MTV Sticker-Tausch – Tauschbörse für Sammelsticker
// Daten: Firebase Firestore (gemeinsam) oder Demo-Modus (nur dieses Gerät).

const CFG = Object.assign(
  { titel: "Sticker-Tauschbörse", untertitel: "", hinweis: "", anzahlSticker: 200, firebase: null },
  window.TAUSCH_CONFIG || {}
);
const N = Math.max(1, parseInt(CFG.anzahlSticker, 10) || 200);
const APP_URL = location.href.split("#")[0];
const ALLE = Array.from({ length: N }, (_, i) => i + 1);

// ---------------------------------------------------------------- Helfer
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "value") el.value = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
  }
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}
const sortNum = (a) => [...a].map(Number).sort((x, y) => x - y);
function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { /* egal */ } }

function parseNummern(txt) {
  const nums = new Set();
  const alle = [];
  const falsch = [];
  const norm = String(txt).replace(/\s*[-–—]\s*/g, "-");
  for (const teil of norm.split(/[\s,;.]+/)) {
    if (!teil) continue;
    const bereich = teil.match(/^(\d+)-(\d+)$/);
    if (bereich) {
      let a = +bereich[1], b = +bereich[2];
      if (a > b) [a, b] = [b, a];
      if (a < 1 || b > N || b - a > N) { falsch.push(teil); continue; }
      for (let i = a; i <= b; i++) { nums.add(i); alle.push(i); }
    } else if (/^\d+$/.test(teil) && +teil >= 1 && +teil <= N) {
      nums.add(+teil);
      alle.push(+teil);
    } else {
      falsch.push(teil);
    }
  }
  return { nums: sortNum(nums), alle, falsch };
}

function genCode(laenge = 12) {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const r = new Uint32Array(laenge);
  crypto.getRandomValues(r);
  return [...r].map((x) => abc[x % abc.length]).join("");
}
const codeZeigen = (c) => String(c || "").match(/.{1,4}/g)?.join("-") || "";
const codeNormal = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
function genId() {
  return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, "").slice(0, 20);
}
function zeitText(ms) {
  if (!ms) return "";
  const d = (Date.now() - ms) / 1000;
  if (d < 60) return "gerade eben";
  if (d < 3600) return `vor ${Math.floor(d / 60)} Min.`;
  if (d < 86400) return `vor ${Math.floor(d / 3600)} Std.`;
  const t = Math.floor(d / 86400);
  return t === 1 ? "gestern" : `vor ${t} Tagen`;
}
function waLink(text, nummer) { return "https://wa.me/" + (nummer || "") + "?text=" + encodeURIComponent(text); }
// Handynummer -> internationale Ziffern für WhatsApp (0151… -> 49151…); null wenn ungültig
function telNormal(eingabe) {
  let d = String(eingabe || "").replace(/[^\d+]/g, "");
  if (!d) return "";
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = "49" + d.slice(1);
  return /^\d{8,15}$/.test(d) ? d : null;
}
const telZeigen = (d) => (d ? "+" + d : "");
async function kopieren(text) {
  try { await navigator.clipboard.writeText(text); toast("Kopiert"); }
  catch { toast("Kopieren nicht möglich – bitte Text markieren"); }
}
function liste(nums, max = 99) {
  const a = sortNum(nums);
  return a.length > max ? a.slice(0, max).join(", ") + ` … (+${a.length - max})` : a.join(", ");
}

let toastTimer;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("an");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("an"), 2600);
}

function normProfil(p) {
  const doppelte = {};
  for (const [k, v] of Object.entries(p.doppelte || {})) if (+v > 0 && +k >= 1 && +k <= N) doppelte[+k] = +v;
  // Zwei Erfassungsarten: "fehlt" (man tippt an, was fehlt – Rest ist vorhanden)
  // oder "hab" (man tippt an, was man hat – Rest wird gesucht).
  const erfassung = p.erfassung === "fehlt" ? "fehlt" : "hab";
  let habSet, gesucht;
  if (erfassung === "fehlt") {
    const f = new Set((p.fehlt || []).map(Number).filter((n) => n >= 1 && n <= N && !doppelte[n]));
    gesucht = ALLE.filter((n) => f.has(n));
    habSet = new Set(ALLE.filter((n) => !f.has(n)));
  } else {
    let habRoh = Array.isArray(p.hab) ? p.hab : null;
    if (!habRoh) { const g = new Set((p.gesucht || []).map(Number)); habRoh = g.size ? ALLE.filter((n) => !g.has(n)) : []; }
    habSet = new Set(habRoh.map(Number).filter((n) => n >= 1 && n <= N));
    for (const k of Object.keys(doppelte)) habSet.add(+k);
    // erst wenn jemand angefangen hat, gilt der Rest als gesucht
    gesucht = habSet.size ? ALLE.filter((n) => !habSet.has(n)) : [];
  }
  return { ...p, name: String(p.name || "Ohne Namen").slice(0, 40), kontakt: String(p.kontakt || "").slice(0, 80), doppelte, erfassung, hab: sortNum(habSet), fehlt: [...gesucht], gesucht };
}
const tsMs = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : typeof v === "number" ? v : Date.now());

// Nur das Nötigste zwischenspeichern (die jeweils abgeleitete Liste rechnet normProfil neu aus).
function schlank(p) {
  const { erstellt, gesucht, kopplung, ...r } = p;
  if (r.erfassung === "fehlt") delete r.hab; else delete r.fehlt;
  return r;
}

// ---------------------------------------------------------------- Firebase
async function firebaseApi(conf) {
  const base = new URL("./firebase/", import.meta.url).href; // Firebase liegt im eigenen Ordner (kein Abruf bei Google-CDN)
  const [A, U, F] = await Promise.all([
    import(base + "firebase-app.js"),
    import(base + "firebase-auth.js"),
    import(base + "firebase-firestore.js"),
  ]);
  const app = A.initializeApp(conf);
  // Ohne Popup-/Redirect-Login: so lädt Firebase kein Zusatzskript von apis.google.com
  const auth = U.initializeAuth(app, { persistence: [U.indexedDBLocalPersistence, U.browserLocalPersistence] });
  const db = F.getFirestore(app);
  if (CFG.emulator) { // nur für lokale Tests mit dem Firebase-Emulator
    U.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    F.connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  let uid = null;
  const mapTrade = (d) => { const x = d.data(); return { id: d.id, ...x, erstellt: tsMs(x.erstellt), geaendert: tsMs(x.geaendert) }; };
  return {
    demo: false,
    async start() {
      const u = await new Promise((res) => { const un = U.onAuthStateChanged(auth, (x) => { un(); res(x); }); });
      uid = u ? u.uid : (await U.signInAnonymously(auth)).user.uid;
      return uid;
    },
    async findMyProfiles() { // alle Profile, die zu diesem Gerät gehören (z. B. Geschwister)
      const q = F.query(F.collection(db, "sammler"), F.where("owners", "array-contains", uid));
      const s = await F.getDocs(q);
      return s.docs.filter((d) => !d.data().geloescht).map((d) => d.id);
    },
    async createProfile(data) {
      const ref = await F.addDoc(F.collection(db, "sammler"), { ...data, owners: [uid], erstellt: F.serverTimestamp(), geaendert: F.serverTimestamp() });
      return ref.id;
    },
    saveProfile: (id, patch) => F.updateDoc(F.doc(db, "sammler", id), { ...patch, geaendert: F.serverTimestamp() }),
    // Spart Lesezugriffe: Profile werden auf dem Gerät zwischengespeichert, beim
    // nächsten Öffnen lädt die App nur Profile, die sich seitdem geändert haben.
    watchProfiles(cb, err) {
      const KEY = "stickertausch-cache-" + conf.projectId;
      const WOCHE = 7 * 864e5;
      let cache = null;
      try { cache = JSON.parse(lsGet(KEY)); } catch { cache = null; }
      if (!cache || cache.v !== 1 || !cache.profile || Date.now() - (cache.voll || 0) > WOCHE) {
        cache = { v: 1, voll: Date.now(), seit: 0, profile: {} }; // einmal pro Woche komplett neu laden
      }
      const map = new Map(Object.entries(cache.profile));
      if (map.size) setTimeout(() => cb([...map.values()]), 0); // sofort aus dem Zwischenspeicher anzeigen
      const ab = cache.seit ? cache.seit - 5000 : 0;
      const q = F.query(F.collection(db, "sammler"), F.where("geaendert", ">=", F.Timestamp.fromMillis(ab)));
      let timer;
      const merken = () => {
        clearTimeout(timer);
        timer = setTimeout(() => { cache.profile = Object.fromEntries(map); lsSet(KEY, JSON.stringify(cache)); }, 1000);
      };
      return F.onSnapshot(q, (snap) => {
        for (const ch of snap.docChanges()) {
          if (ch.type === "removed") continue; // eigene, noch nicht bestätigte Änderung – Profil bleibt
          const d = ch.doc.data({ serverTimestamps: "estimate" });
          const ms = tsMs(d.geaendert);
          if (!ch.doc.metadata.hasPendingWrites && ms > (cache.seit || 0)) cache.seit = ms;
          map.set(ch.doc.id, schlank({ id: ch.doc.id, ...d, geaendert: ms }));
        }
        merken();
        cb([...map.values()]);
      }, err);
    },
    watchTrades(pids, cb, err) { // Tausche aller eigenen Profile (max. 30)
      const q = F.query(F.collection(db, "tausch"), F.where("teilnehmer", "array-contains-any", pids.slice(0, 30)));
      return F.onSnapshot(q, (s) => cb(s.docs.map(mapTrade)), err);
    },
    createTrade: (t) => F.addDoc(F.collection(db, "tausch"), { ...t, erstellt: F.serverTimestamp(), geaendert: F.serverTimestamp() }),
    updateTrade: (id, p) => F.updateDoc(F.doc(db, "tausch", id), { ...p, geaendert: F.serverTimestamp() }),
    async meinCode(pid) {
      const ref = F.doc(db, "privat", pid);
      const s = await F.getDoc(ref);
      if (s.exists() && s.data().code) return s.data().code;
      const code = genCode(12);
      await F.setDoc(F.doc(db, "wiederherstellung", code), { profil: pid });
      await F.setDoc(ref, { code });
      return code;
    },
    async wiederherstellen(code) {
      const s = await F.getDoc(F.doc(db, "wiederherstellung", code));
      if (!s.exists()) throw new Error("Diesen Code gibt es nicht. Bitte genau abtippen (Bindestriche sind egal).");
      const pid = s.data().profil;
      await F.setDoc(F.doc(db, "beitritt", uid), { profil: pid, code });
      await F.updateDoc(F.doc(db, "sammler", pid), { owners: F.arrayUnion(uid) });
      return pid;
    },
    async binAdmin() {
      try { const s = await F.getDoc(F.doc(db, "admin", "liste")); return s.exists() && (s.data().uids || []).includes(uid); }
      catch { return false; } // kein Admin: Firebase verweigert das Lesen
    },
    // Handynummer: liegt geschützt in telefon/{pid}, nur für die Besitzer lesbar
    async ladeTelefon(pid) { const s = await F.getDoc(F.doc(db, "telefon", pid)); return s.exists() ? (s.data().nummer || "") : ""; },
    async setzeTelefon(pid, nummer) {
      if (nummer) await F.setDoc(F.doc(db, "telefon", pid), { nummer });
      else await F.deleteDoc(F.doc(db, "telefon", pid));
    },
    // Freigabe pro Tausch: lesbar nur für die Beteiligten und erst, wenn angenommen
    async teileNummer(t, feld, nummer) {
      await F.setDoc(F.doc(db, "kontakt", t.id), { von: t.von, an: t.an, [feld]: nummer }, { merge: true });
    },
    async ladeKontakt(tid) {
      try { const s = await F.getDoc(F.doc(db, "kontakt", tid)); return s.exists() ? s.data() : null; } catch { return null; }
    },
    // Funktioniert für das eigene Profil und – mit Admin-Rechten – für fremde Profile
    async profilLoeschen(pid) {
      try { // Telefonnummer überall entfernen (vor dem Leeren der Besitzer, sonst fehlt die Berechtigung)
        const ts = await F.getDocs(F.query(F.collection(db, "tausch"), F.where("teilnehmer", "array-contains", pid)));
        for (const d of ts.docs) {
          const t = { id: d.id, ...d.data() };
          if (t.status !== "offen" && t.status !== "angenommen") continue;
          await F.setDoc(F.doc(db, "kontakt", t.id), { von: t.von, an: t.an, [t.von === pid ? "telVon" : "telAn"]: "" }, { merge: true }).catch(() => {});
        }
        await F.deleteDoc(F.doc(db, "telefon", pid)).catch(() => {});
      } catch (e) { console.warn(e); }
      try {
        const s = await F.getDoc(F.doc(db, "privat", pid));
        if (s.exists()) {
          await F.deleteDoc(F.doc(db, "wiederherstellung", s.data().code)).catch(() => {});
          await F.deleteDoc(s.ref);
        }
      } catch (e) { console.warn(e); }
      // Inhalt leeren statt Dokument löschen, damit alle Geräte die Löschung mitbekommen
      await F.updateDoc(F.doc(db, "sammler", pid), {
        geloescht: true, name: "", kontakt: "", doppelte: {}, hab: [], fehlt: [], gesucht: [], owners: [], geaendert: F.serverTimestamp(),
      });
    },
  };
}

// ---------------------------------------------------------------- Demo
function demoApi() {
  const KEY = "stickertausch-demo-v2";
  const ich = "demo-ich";
  let db;
  try { db = JSON.parse(lsGet(KEY)); } catch { db = null; }
  if (!db || !db.sammler) db = seed();
  const pL = new Set(), tL = new Set();
  const emit = () => {
    lsSet(KEY, JSON.stringify(db));
    const ps = Object.values(db.sammler);
    pL.forEach((f) => f(structuredClone(ps)));
    tL.forEach(([pids, f]) => f(structuredClone(Object.values(db.tausch).filter((t) => t.teilnehmer.some((x) => pids.includes(x))))));
  };
  function seed() {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pick = (k) => { const set = new Set(); while (set.size < k) set.add(1 + Math.floor(rnd() * N)); return [...set]; };
    const namen = [["Jonas", "E-Jugend"], ["Mila", "Mama von Ida, F-Jugend"], ["Familie Kröger", "Altherren"], ["Ben", "D-Jugend"]];
    const sammler = {};
    namen.forEach(([n, k], i) => {
      const doppelte = {};
      const hab = pick(Math.floor(N * (0.35 + i * 0.1)));
      hab.forEach((x) => { if (rnd() < 0.12) doppelte[x] = 1 + Math.floor(rnd() * 3); });
      Object.keys(doppelte).forEach((x) => { if (!hab.includes(+x)) delete doppelte[x]; });
      sammler["bsp" + i] = { id: "bsp" + i, name: n + " (Beispiel)", kontakt: k, doppelte, hab, owners: ["bsp" + i], beispiel: true };
    });
    return { sammler, tausch: {} };
  }
  return {
    demo: true,
    async start() { return ich; },
    async findMyProfiles() { return Object.values(db.sammler).filter((p) => p.owners.includes(ich) && !p.geloescht).map((p) => p.id); },
    async createProfile(data) {
      const id = genId();
      db.sammler[id] = { id, ...data, owners: [ich] };
      const j = db.sammler.bsp0;
      const tid = genId();
      db.tausch[tid] = {
        id: tid, von: j.id, an: id, vonName: j.name, anName: data.name,
        biete: Object.keys(j.doppelte).slice(0, 2).map(Number), wunsch: [3],
        nachricht: "Beispiel: So sieht ein Tauschvorschlag aus. Bin Dienstag beim Training!",
        status: "offen", erledigtVon: false, erledigtAn: false, teilnehmer: [j.id, id], erstellt: Date.now() - 3600e3,
      };
      emit();
      return id;
    },
    async saveProfile(id, patch) { Object.assign(db.sammler[id], structuredClone(patch)); emit(); },
    watchProfiles(cb) { const f = cb; pL.add(f); setTimeout(emit, 0); return () => pL.delete(f); },
    watchTrades(pids, cb) { const e = [pids, cb]; tL.add(e); setTimeout(emit, 0); return () => tL.delete(e); },
    async createTrade(t) { const id = genId(); db.tausch[id] = { id, ...structuredClone(t), erstellt: Date.now() }; emit(); },
    async updateTrade(id, p) { Object.assign(db.tausch[id], p, { geaendert: Date.now() }); emit(); },
    async meinCode(pid) { db.codes = db.codes || {}; db.codes[pid] = db.codes[pid] || genCode(12); emit(); return db.codes[pid]; },
    async wiederherstellen() { throw new Error("Im Demo-Modus gibt es keine Wiederherstellung."); },
    async binAdmin() { return false; },
    async ladeTelefon(pid) { return (db.telefon || {})[pid] || ""; },
    async setzeTelefon(pid, nummer) { db.telefon = db.telefon || {}; db.telefon[pid] = nummer; emit(); },
    async teileNummer(t, feld, nummer) { db.kontakt = db.kontakt || {}; db.kontakt[t.id] = { ...(db.kontakt[t.id] || { von: t.von, an: t.an }), [feld]: nummer }; },
    async ladeKontakt(tid) { return db.tausch[tid]?.status === "angenommen" ? (db.kontakt || {})[tid] || null : null; },
    async profilLoeschen(pid) { Object.assign(db.sammler[pid], { geloescht: true, name: "", kontakt: "", doppelte: {}, hab: [], fehlt: [], owners: [] }); emit(); },
  };
}

// ---------------------------------------------------------------- Zustand
const S = {
  api: null, uid: null, meId: null, me: null,
  profiles: new Map(), trades: [], bereit: false, fehler: null,
  tab: "album", modus: "erfassen", quickOffen: false, sel: null, quick: "", quickFehler: "",
  partner: null, entwurf: { biete: new Set(), wunsch: new Set(), msg: "" }, gesendet: null,
  suchNr: "", zeigeWeitere: false, admin: false, adminLoeschen: null, code: null, zeigeCode: false, loeschenBestaetigen: false, datenschutz: false, leerenBestaetigen: false,
  ob: { name: "", kontakt: "", code: "", fehler: "", laeuft: false },
  meineIds: [], tradesAlle: [], neuesProfil: false, wechsle: false,
  partnerFilter: lsGet("stickertausch-partnerfilter") || "alle",
  telefon: {}, kontakte: {}, kontaktZeit: {},
  dirty: false, ver: 0,
};
let unsubTrades = null, tradesFuer = "";

// Eigene Profile (ein Gerät kann mehrere haben, z. B. für Geschwister)
const meine = () => S.meineIds.filter((id) => S.profiles.has(id));
function setzeTrades() { S.trades = S.tradesAlle.filter((t) => t.teilnehmer.includes(S.meId)); }
function aufgabenFuer(pid) {
  return S.tradesAlle.filter((t) => (t.status === "offen" && t.an === pid) ||
    (t.status === "angenommen" && t.teilnehmer.includes(pid) && !(t.von === pid ? t.erledigtVon : t.erledigtAn))).length;
}
function beobachteTrades() {
  const ids = [...new Set([...S.meineIds, S.meId].filter(Boolean))];
  const schluessel = ids.slice().sort().join(",");
  if (schluessel === tradesFuer) return;
  tradesFuer = schluessel;
  if (unsubTrades) unsubTrades();
  unsubTrades = S.api.watchTrades(ids, (ts) => { S.tradesAlle = ts; setzeTrades(); render(); kontaktSync(); }, (e) => console.error(e));
}

// Handynummern bei Tauschen freigeben bzw. zurückziehen und die des Partners laden.
// Wer vorschlägt, gibt seine Nummer mit; wer annimmt, gibt sie beim Annehmen frei.
// Lesen kann Firebase sie erst, wenn der Tausch angenommen ist (siehe Regeln).
let syncLaeuft = false, syncNochmal = false;
async function kontaktSync() {
  if (syncLaeuft) { syncNochmal = true; return; }
  syncLaeuft = true;
  try {
    let neu = false;
    for (const t of S.tradesAlle) {
      for (const pid of meine()) {
        if (!t.teilnehmer.includes(pid)) continue;
        const feld = t.von === pid ? "telVon" : "telAn";
        if (S.telefon[pid] === undefined) S.telefon[pid] = await S.api.ladeTelefon(pid).catch(() => "");
        const teilen = t.status === "angenommen" || (t.status === "offen" && feld === "telVon");
        const soll = teilen ? (S.telefon[pid] || "") : "";
        const key = `stickertausch-tel-${t.id}-${feld}`;
        const ist = lsGet(key);
        if (ist === soll || (ist === null && soll === "")) continue;
        try { await S.api.teileNummer(t, feld, soll); lsSet(key, soll); } catch (e) { console.warn("Nummer teilen", e); }
      }
      if (t.status === "angenommen" && Date.now() - (S.kontaktZeit[t.id] || 0) > 60e3) {
        S.kontaktZeit[t.id] = Date.now();
        S.kontakte[t.id] = await S.api.ladeKontakt(t.id);
        neu = true;
      }
    }
    if (neu) render();
  } finally {
    syncLaeuft = false;
    if (syncNochmal) { syncNochmal = false; kontaktSync(); }
  }
}
async function speichereTelefon(pid, eingabe) {
  const nr = telNormal(eingabe);
  if (nr === null) { toast("Bitte eine gültige Handynummer eingeben, z. B. 0151 12345678"); render(); return false; }
  try {
    await S.api.setzeTelefon(pid, nr);
    S.telefon[pid] = nr;
    toast(nr ? "Handynummer gespeichert" : "Handynummer entfernt");
    render(); kontaktSync();
    return true;
  } catch (e) { console.error(e); toast("Speichern hat nicht geklappt (" + (e.code || e.message) + ")"); return false; }
}
async function wechsleProfil(id) {
  if (id === S.meId) return;
  if (S.dirty) { clearTimeout(saveTimer); await flush(); } // Änderungen am bisherigen Album erst speichern
  S.partner = null; S.sel = null; S.zeigeCode = false; S.gesendet = null;
  S.entwurf = { biete: new Set(), wunsch: new Set(), msg: "" };
  mitProfilVerbinden(id);
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- Speichern
let saveTimer;
function changeMe(mut) {
  const listen = (m) => JSON.stringify([m.doppelte, m.hab, m.fehlt]);
  const vorher = listen(S.me);
  mut(S.me);
  if (listen(S.me) !== vorher) S.me.angefangen = true;
  S.me = normProfil(S.me);
  S.dirty = true;
  S.ver++;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 1500); // mehrere Tipps hintereinander = ein Speichervorgang
  render();
}
async function flush() {
  const v = S.ver;
  const m = S.me;
  try {
    await S.api.saveProfile(m.id, { name: m.name, kontakt: m.kontakt, doppelte: m.doppelte, erfassung: m.erfassung, hab: m.hab, fehlt: m.fehlt, gesucht: m.gesucht, angefangen: !!m.angefangen });
    if (v === S.ver) S.dirty = false;
  } catch (e) {
    console.error(e);
    toast("Speichern hat nicht geklappt. Internet prüfen.");
  }
}
window.addEventListener("pagehide", () => { if (S.dirty) flush(); });

// ---------------------------------------------------------------- Matching
// Reservierungen: Doppelte, die ich in laufenden Tauschen anbiete, und Fehlende, die ich
// schon angefragt habe. Laufend = mein offener Vorschlag oder angenommen, aber noch nicht abgehakt.
function laeuft(t) {
  return (t.status === "offen" && t.von === S.meId) || (t.status === "angenommen" && !sicht(t).meinErledigt);
}
function reservierungen(ohneTausch) {
  const ohne = new Set([].concat(ohneTausch || []));
  const geben = new Map(), bekommen = new Map();
  for (const t of S.trades) {
    if (ohne.has(t.id) || !laeuft(t)) continue;
    const s = sicht(t);
    for (const n of s.gebe) { const e = geben.get(n) || { anzahl: 0, namen: [] }; e.anzahl++; e.namen.push(s.name); geben.set(n, e); }
    for (const n of s.bekomme) if (!bekommen.has(n)) bekommen.set(n, s.name);
  }
  return { geben, bekommen };
}
// Wie viele Exemplare von n kann ich noch anbieten?
function verfuegbar(n, res) { return (S.me?.doppelte[n] || 0) - (res.geben.get(n)?.anzahl || 0); }

function fuerMich(p, res = reservierungen()) { // Nummern, die p doppelt hat und ich suche (noch nicht angefragt)
  if (!S.me) return [];
  const g = new Set(S.me.gesucht);
  return sortNum(Object.keys(p.doppelte).filter((n) => g.has(+n) && !res.bekommen.has(+n)));
}
function vonMir(p, res = reservierungen()) { // Nummern, die p sucht und ich doppelt (und noch frei) habe
  if (!S.me) return [];
  return p.gesucht.filter((n) => verfuegbar(n, res) > 0);
}
function andere() {
  return [...S.profiles.values()].filter((p) => p.id !== S.meId);
}
function partnerRanking() {
  const res = reservierungen();
  return andere()
    .map((p) => { const a = fuerMich(p, res), b = vonMir(p, res); return { p, a, b, score: Math.min(a.length, b.length) * 100 + a.length * 2 + b.length }; })
    .sort((x, y) => y.score - x.score || x.p.name.localeCompare(y.p.name, "de"));
}
function nameVon(id, fallback) { return S.profiles.get(id)?.name || fallback || "Jemand"; }

function sicht(t) { // Tausch aus meiner Sicht
  const binVon = t.von === S.meId;
  const anderer = binVon ? t.an : t.von;
  return {
    binVon, anderer,
    name: nameVon(anderer, binVon ? t.anName : t.vonName),
    kontakt: S.profiles.get(anderer)?.kontakt || "",
    bekomme: sortNum(binVon ? t.wunsch : t.biete),
    gebe: sortNum(binVon ? t.biete : t.wunsch),
    meinErledigt: binVon ? t.erledigtVon : t.erledigtAn,
  };
}
// Meine noch offenen Vorschläge an diese Person (werden beim nächsten Vorschlag zusammengefasst)
const offeneAn = (pid) => S.trades.filter((t) => t.status === "offen" && t.von === S.meId && t.an === pid)
  .sort((x, y) => (x.erstellt || 0) - (y.erstellt || 0));
const offeneVon = (pid) => S.trades.filter((t) => t.status === "offen" && t.an === S.meId && t.von === pid);

function vorschlagText(anName, biete, wunsch, erinnerung, aktualisiert) {
  if (aktualisiert) {
    return `Hi ${anName}, ich hab meinen Tauschvorschlag in der ${CFG.titel} zusammengefasst` +
      (biete.length ? ` – ich biete dir ${biete.join(", ")}` : "") +
      (wunsch.length ? `${biete.length ? " und" : " –"} hätte gern ${wunsch.join(", ")}` : "") +
      `. Schau unter „Vorschläge“: ${APP_URL}`;
  }
  return `Hi ${anName}, ich hab dir ${erinnerung ? "vor kurzem " : ""}in der ${CFG.titel} einen Tausch vorgeschlagen` +
    (biete.length ? ` – ich biete dir ${biete.join(", ")}` : "") +
    (wunsch.length ? `${biete.length ? " und" : " –"} hätte gern ${wunsch.join(", ")}` : "") +
    `. Schau unter „Vorschläge“: ${APP_URL}`;
}

function offeneAufgaben() {
  return S.trades.filter((t) => (t.status === "offen" && t.an === S.meId) || (t.status === "angenommen" && !sicht(t).meinErledigt)).length;
}

// ---------------------------------------------------------------- Rendering
const ICONS = {
  album: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="3" width="7" height="8" rx="1.5"/><rect x="14" y="3" width="7" height="8" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  partner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="8" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M2.5 20c.6-3.4 2.8-5.2 5.5-5.2s4.9 1.8 5.5 5.2M14.5 15.2c.8-.4 1.6-.6 2.5-.6 2.3 0 4 1.5 4.5 4.4"/></svg>',
  tausch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/></svg>',
};

function render() {
  const aktiv = document.activeElement;
  const fid = aktiv && aktiv.id;
  let s0 = null, s1 = null;
  try { s0 = aktiv.selectionStart; s1 = aktiv.selectionEnd; } catch { /* kein Textfeld */ }

  const app = document.getElementById("app");
  app.replaceChildren(...viewInhalt().filter(Boolean));
  renderTabs();
  renderProfilwahl();
  renderStepper();
  renderSheet();

  if (fid) {
    const el = document.getElementById(fid);
    if (el && el !== document.activeElement) {
      el.focus({ preventScroll: true });
      try { if (s0 != null) el.setSelectionRange(s0, s1); } catch { /* egal */ }
    }
  }
}

function viewInhalt() {
  if (S.fehler) return [fehlerKarte()];
  if (!S.bereit) return [h("p", { class: "laden", text: "Lade Tauschbörse …" })];
  if (!S.me || S.neuesProfil) return onboarding();
  if (S.tab === "partner") return viewPartner();
  if (S.tab === "tausch") return viewTausch();
  return viewAlbum();
}

function fehlerKarte() {
  return h("section", { class: "karte" },
    h("h2", { text: "Keine Verbindung zur Tauschbörse" }),
    h("p", { class: "lead", text: "Die Datenbank hat nicht geantwortet. Prüfe dein Internet und lade die Seite neu." }),
    h("p", { class: "klein", text: "Technische Info: " + S.fehler }),
    h("button", { class: "btn", onclick: () => location.reload(), text: "Neu laden" }));
}

function renderProfilwahl() {
  const el = document.getElementById("profilwahl");
  const ids = meine();
  const zeigen = S.me && ids.length > 1;
  el.hidden = !zeigen;
  if (!zeigen) return;
  el.replaceChildren(h("div", { class: "profilwahl-innen" },
    h("span", { class: "profilwahl-label", text: "Album von" }),
    h("div", { class: "profilwahl-chips", role: "group", "aria-label": "Album wechseln" },
      ids.map((id) => {
        const p = S.profiles.get(id);
        const n = id === S.meId ? 0 : aufgabenFuer(id);
        return h("button", { class: "profil-chip", "aria-pressed": String(id === S.meId), onclick: () => wechsleProfil(id) },
          p.name || "Ohne Namen", n ? h("span", { class: "zahl", text: n }) : null);
      }))));
}

function renderTabs() {
  const nav = document.getElementById("tabs");
  nav.hidden = !S.me;
  if (!S.me) return;
  const auf = offeneAufgaben();
  const perfekt = partnerRanking().filter((r) => r.a.length && r.b.length).length;
  const tab = (id, label, zahl) => {
    const b = h("button", { "aria-current": S.tab === id ? "page" : null, onclick: () => { S.tab = id; S.sel = null; S.neuesProfil = false; render(); window.scrollTo(0, 0); } });
    b.innerHTML = ICONS[id];
    b.append(h("span", { text: label }));
    if (zahl) b.append(h("span", { class: "zahl", text: zahl }));
    return b;
  };
  nav.replaceChildren(h("div", { class: "tabs-innen" },
    tab("album", "Mein Album"),
    tab("partner", "Tauschpartner", perfekt),
    tab("tausch", "Vorschläge", auf)));
}

// ---------- Onboarding
function onboarding() {
  const ob = S.ob;
  const anlegen = async (e) => {
    e.preventDefault();
    const name = ob.name.trim();
    if (!name) { ob.fehler = "Bitte gib einen Namen ein, damit die anderen wissen, mit wem sie tauschen."; render(); return; }
    const tel = telNormal(ob.tel);
    if (tel === null) { ob.fehler = "Die Handynummer sieht nicht richtig aus. Beispiel: 0151 12345678 – oder das Feld leer lassen."; render(); return; }
    ob.laeuft = true; render();
    try {
      const id = await S.api.createProfile({ name: name.slice(0, 40), kontakt: ob.kontakt.trim().slice(0, 80), doppelte: {}, erfassung: "fehlt", hab: [], fehlt: [] });
      S.ob = { name: "", kontakt: "", code: "", fehler: "", laeuft: false };
      if (tel) { await S.api.setzeTelefon(id, tel).catch((e) => console.warn(e)); S.telefon[id] = tel; }
      mitProfilVerbinden(id);
      toast("Profil angelegt");
    } catch (err) { ob.fehler = "Anlegen hat nicht geklappt: " + err.message; ob.laeuft = false; render(); }
  };
  const verbinden = async (e) => {
    e.preventDefault();
    const code = codeNormal(ob.code);
    if (code.length !== 12) { ob.fehler = "Der Wiederherstellungscode hat 12 Zeichen (z. B. ABCD-EFGH-JKMN)."; render(); return; }
    ob.laeuft = true; render();
    try {
      const id = await S.api.wiederherstellen(code);
      lsSet("stickertausch-code-ok-" + id, "1"); // Code ist ja offensichtlich gesichert
      S.ob = { name: "", kontakt: "", code: "", fehler: "", laeuft: false };
      mitProfilVerbinden(id);
      toast("Willkommen zurück – dein Album ist wieder da");
    }
    catch (err) { ob.fehler = err.message; ob.laeuft = false; render(); }
  };
  const weiteres = S.neuesProfil && S.me;
  return [
    h("section", { class: "karte" },
      weiteres
        ? [h("h2", { text: "Weiteres Album anlegen" }),
           h("p", { class: "lead", text: "Zum Beispiel für ein Geschwisterkind. Jedes Album hat eigene Listen, eigene Tauschvorschläge und einen eigenen Wiederherstellungscode. Oben kannst du dann zwischen den Alben wechseln." }),
           h("button", { class: "btn leise klein-btn", onclick: () => { S.neuesProfil = false; S.ob.fehler = ""; render(); }, text: "← Abbrechen" })]
        : [h("h2", { text: "Doppelte weg, Lücken zu" }),
           h("p", { class: "lead", text: "Hier tauschen Sammler untereinander ihre Sticker fürs Album. Leg dein Profil an – das dauert 10 Sekunden." })],
      weiteres ? null : h("ol", { class: "schritte" },
        h("li", {}, h("b", { text: "Antippen: " }), "welche Sticker dir fehlen und welche du doppelt hast."),
        h("li", {}, h("b", { text: "Partner finden: " }), "die App zeigt, wer deine Nummern hat und deine Doppelten braucht."),
        h("li", {}, h("b", { text: "Vorschlag schicken, " }), "annehmen lassen und beim Training tauschen.")),
      h("form", { class: "karte", style: "box-shadow:none", onsubmit: anlegen },
        h("label", { for: "ob-name" }, weiteres ? "Name (z. B. des Kindes)" : "Dein Name",
          h("input", { type: "text", id: "ob-name", autocomplete: "given-name", maxlength: "40", placeholder: "z. B. Paul S.", value: ob.name, oninput: (e) => (ob.name = e.target.value) })),
        h("label", { for: "ob-kontakt" }, "Wie erreicht man dich? (freiwillig)",
          h("input", { type: "text", id: "ob-kontakt", maxlength: "80", placeholder: "z. B. E-Jugend, Papa von Paul, WhatsApp-Gruppe", value: ob.kontakt, oninput: (e) => (ob.kontakt = e.target.value) })),
        h("p", { class: "klein", text: "Name und Kontakt sehen alle, die den Link haben. Bitte keine Adresse eintragen." }),
        h("label", { for: "ob-tel" }, "Handynummer für WhatsApp (freiwillig)",
          h("input", { type: "tel", id: "ob-tel", inputmode: "tel", autocomplete: "tel", maxlength: "20", placeholder: "z. B. 0151 12345678", value: ob.tel || "", oninput: (e) => (ob.tel = e.target.value) })),
        h("p", { class: "klein", text: "Die Nummer sieht nur, mit wem du einen Tausch vereinbarst – erst nachdem der Vorschlag angenommen wurde. Bei Kindern bitte die Nummer eines Elternteils." }),
        h("button", { class: "btn voll", type: "submit", disabled: ob.laeuft, text: ob.laeuft ? "Einen Moment …" : "Profil anlegen" }))),
    S.api.demo ? null : h("section", { class: "karte" },
      h("h3", { class: "abschnitt-titel", text: weiteres ? "Album mit Wiederherstellungscode holen" : "Du hattest schon ein Profil?" }),
      h("p", { class: "klein", text: "Gib deinen Wiederherstellungscode ein (steht auf deinem Screenshot). Dann ist dein Album sofort wieder da – auch auf einem neuen Handy." }),
      h("form", { class: "zeile", onsubmit: verbinden },
        h("input", { type: "text", id: "ob-code", class: "wachsen", maxlength: "20", autocapitalize: "characters", autocomplete: "off", placeholder: "XXXX-XXXX-XXXX", value: ob.code, oninput: (e) => (ob.code = e.target.value) }),
        h("button", { class: "btn zweit", type: "submit", disabled: ob.laeuft, text: "Album holen" }))),
    ob.fehler ? h("p", { class: "fehler", text: ob.fehler }) : null,
    weiteres ? null : fussLinks(),
  ];
}

function mitProfilVerbinden(id) {
  if (S.meId !== id) { S.modus = "erfassen"; S.sel = null; S.quick = ""; S.quickFehler = ""; } // anderes Album: wieder bei „Fehlt mir“ starten
  S.meId = id;
  S.neuesProfil = false;
  if (!S.meineIds.includes(id)) S.meineIds = [...S.meineIds, id];
  lsSet("stickertausch-profil", id);
  const p = S.profiles.get(id);
  S.me = p ? normProfil(p) : S.me;
  setzeTrades();
  beobachteTrades();
  if (S.telefon[id] === undefined) S.api.ladeTelefon(id).then((n) => { S.telefon[id] = n; render(); }).catch(() => {});
  S.code = null; S.codeFehler = null;
  S.api.meinCode(id).then((c) => { S.code = c; render(); }).catch((e) => {
    console.warn("Wiederherstellungscode nicht verfügbar", e);
    S.codeFehler = e.code || e.message || "unbekannt"; render();
  });
  render();
}

// Hinweise oben im Album: Code sichern, App auf den Home-Bildschirm
function hinweisKarten() {
  const out = [];
  const neu = S.trades.filter((t) => t.status === "offen" && t.an === S.meId);
  const vereinbart = S.trades.filter((t) => t.status === "angenommen" && !sicht(t).meinErledigt);
  if (neu.length || vereinbart.length) {
    const namen = [...new Set(neu.map((t) => sicht(t).name))];
    const zeilen = [
      neu.length ? `${namen.join(", ")} ${namen.length === 1 ? "will" : "wollen"} mit dir tauschen (${neu.length} ${neu.length === 1 ? "Vorschlag" : "Vorschläge"}).` : null,
      vereinbart.length ? `${vereinbart.length} ${vereinbart.length === 1 ? "Tausch ist" : "Tausche sind"} vereinbart und ${vereinbart.length === 1 ? "wartet" : "warten"} auf die Übergabe.` : null,
    ].filter(Boolean);
    out.push(h("section", { class: "karte hinweis-karte tausch-hinweis" },
      h("h2", { text: neu.length ? "Neue Tauschvorschläge!" : "Tausch steht an" }),
      zeilen.map((z) => h("p", { text: z })),
      h("button", { class: "btn voll", onclick: () => { S.tab = "tausch"; render(); window.scrollTo(0, 0); }, text: "Ansehen" })));
  }
  if (S.codeFehler && !S.api.demo) {
    out.push(h("section", { class: "karte hinweis-karte" },
      h("h3", { class: "abschnitt-titel", text: "Wiederherstellungscode fehlt" }),
      h("p", { class: "klein", text: "Dein Album funktioniert, aber der Code zum Wiederherstellen konnte nicht erstellt werden (" + S.codeFehler + ")." +
        " Für die Betreiber: Bitte die aktuellen Regeln aus firestore.rules in Firebase veröffentlichen. Danach die Seite neu laden." })));
  }
  if (S.code && !lsGet("stickertausch-code-ok-" + S.meId)) {
    out.push(h("section", { class: "karte hinweis-karte" },
      h("h2", { text: "Sichere deinen Code" }),
      h("p", { text: "Mit diesem Code holst du dein Album auf jedes Handy zurück – auch wenn dieses verloren geht. Mach jetzt einen Screenshot." }),
      h("p", { class: "code-gross", text: codeZeigen(S.code) }),
      h("div", { class: "aktionen" },
        h("button", { class: "btn leise", onclick: () => kopieren(codeZeigen(S.code)), text: "Kopieren" }),
        h("button", { class: "btn", onclick: () => { lsSet("stickertausch-code-ok-" + S.meId, "1"); render(); }, text: "Hab ich gesichert" }))));
  }
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone;
  if (!standalone && !lsGet("stickertausch-homescreen-ok")) {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    out.push(h("section", { class: "karte hinweis-karte leise" },
      h("h3", { class: "abschnitt-titel", text: "Tipp: Als App auf den Home-Bildschirm" }),
      h("p", { class: "klein", text: ios
        ? "Öffne diese Seite in Safari, tippe unten auf „Teilen“ (Quadrat mit Pfeil) und dann „Zum Home-Bildschirm“. Starte die Tauschbörse danach immer über das neue Symbol – dann bleibt dein Album sicher gespeichert."
        : "Tippe im Browser oben rechts auf ⋮ und dann „Zum Startbildschirm hinzufügen“ bzw. „App installieren“. Starte die Tauschbörse danach immer über das neue Symbol." }),
      h("button", { class: "btn leise klein-btn", onclick: () => { lsSet("stickertausch-homescreen-ok", "1"); render(); }, text: "Erledigt / ausblenden" })));
  }
  return out;
}

function fussLinks() {
  return h("p", { class: "fuss" },
    h("button", { class: "link-btn", onclick: () => { S.datenschutz = true; render(); }, text: "Datenschutz" }));
}

// ---------- Album
function viewAlbum() {
  const me = S.me;
  const anzDoppelt = Object.values(me.doppelte).reduce((a, b) => a + b, 0);
  // Anzeige-Modus: "fehlt" | "hab" (= Erfassungsart des Profils) oder "doppelt"
  const ansicht = S.modus === "doppelt" ? "doppelt" : me.erfassung;
  const habSet = new Set(me.hab);
  // „–“ nur für Alben, in die noch nie etwas eingetragen wurde (ein volles Album zeigt 424/0)
  const nochNichts = !me.gesucht.length && !anzDoppelt && !me.angefangen && (me.erfassung === "fehlt" || !me.hab.length);

  const wechsleErfassung = (art) => {
    S.modus = art; S.sel = null;
    if (me.erfassung === art) { render(); return; }
    changeMe((m) => {
      if (art === "fehlt") m.fehlt = [...m.gesucht];
      else m.hab = m.fehlt.length ? ALLE.filter((n) => !m.fehlt.includes(n)) : Object.keys(m.doppelte).map(Number);
      m.erfassung = art;
    });
  };

  const markiere = (m, n, an) => { // an=true: als vorhanden markieren
    if (an) { m.hab.push(n); m.fehlt = m.fehlt.filter((x) => x !== n); }
    else { m.hab = m.hab.filter((x) => x !== n); if (!m.fehlt.includes(n)) m.fehlt.push(n); delete m.doppelte[n]; }
  };

  const quickAdd = (e) => {
    e.preventDefault();
    const { nums, alle, falsch } = parseNummern(S.quick);
    if (!nums.length) { S.quickFehler = falsch.length ? `„${falsch.join(", ")}“ verstehe ich nicht. Nummern von 1 bis ${N}.` : "Bitte Nummern eintippen."; render(); return; }
    S.quickFehler = falsch.length ? `Übersprungen: ${falsch.join(", ")}` : "";
    S.quick = "";
    changeMe((m) => {
      for (const n of ansicht === "doppelt" ? alle : nums) {
        if (ansicht === "doppelt") { m.doppelte[n] = (m.doppelte[n] || 0) + 1; markiere(m, n, true); }
        else markiere(m, n, ansicht === "hab");
      }
    });
    const k = ansicht === "doppelt" ? alle.length : nums.length;
    toast(ansicht === "doppelt" ? `${k} ${k === 1 ? "Doppelter" : "Doppelte"} eingetragen` : ansicht === "fehlt" ? `${k} als fehlend markiert` : `${k} als vorhanden markiert`);
  };

  const tippen = (n) => {
    if (ansicht === "doppelt") {
      S.sel = n;
      changeMe((m) => { m.doppelte[n] = (m.doppelte[n] || 0) + 1; markiere(m, n, true); });
    } else if (ansicht === "fehlt") {
      changeMe((m) => markiere(m, n, !m.fehlt.includes(n) ? false : true));
    } else {
      changeMe((m) => markiere(m, n, !m.hab.includes(n)));
    }
  };

  const raster = h("div", { class: "raster ansicht-" + ansicht, role: "group", "aria-label": "Sticker-Nummern" });
  for (let n = 1; n <= N; n++) {
    if (N > 60 && (n - 1) % 50 === 0) raster.append(h("div", { class: "raster-label", text: `${n} – ${Math.min(n + 49, N)}` }));
    const d = me.doppelte[n] || 0;
    const hat = habSet.has(n);
    const cls = ["tile", d ? "doppelt" : hat ? "hab" : "fehlt", ansicht === "doppelt" && S.sel === n ? "sel" : ""].join(" ");
    const lab = `Nummer ${n}` + (d ? `, ${d} doppelt` : hat ? ", hab ich" : ", fehlt");
    const gedrueckt = ansicht === "fehlt" ? String(!hat) : ansicht === "hab" ? String(hat) : null;
    raster.append(h("button", { class: cls, "aria-label": lab, "aria-pressed": gedrueckt, onclick: () => tippen(n) },
      String(n), d ? h("span", { class: "badge", text: "×" + d }) : null));
  }

  const teilenText = [
    `${CFG.titel} – meine Liste (${me.name})`,
    me.gesucht.length ? `Mir fehlen: ${liste(me.gesucht, 500)}` : null,
    Object.keys(me.doppelte).length ? `Doppelt: ${sortNum(Object.keys(me.doppelte)).map((n) => (me.doppelte[n] > 1 ? `${n} (${me.doppelte[n]}×)` : n)).join(", ")}` : null,
    `Tauschen: ${APP_URL}`,
  ].filter(Boolean).join("\n");

  const erklaerung = {
    fehlt: "Tippe nur die Sticker an, die dir fehlen (werden blau umrandet). Alles andere zählt als vorhanden. Nochmal tippen nimmt es wieder raus.",
    hab: "Tippe alle Sticker an, die du schon hast (werden grün). Alles, was nicht grün ist, sucht die App automatisch für dich.",
    doppelt: "Jedes Antippen zählt einen Doppelten mehr. Mit dem Minus unten korrigierst du.",
  }[ansicht];
  const legende = ansicht === "fehlt"
    ? [h("span", {}, h("i", { class: "f" }), "fehlt mir"), h("span", {}, h("i", { class: "hl" }), "hab ich"), h("span", {}, h("i", { class: "d" }), "doppelt")]
    : [h("span", {}, h("i", { class: "h" }), "hab ich"), h("span", {}, h("i", { class: "d" }), "doppelt (×2 = zwei übrig)"), h("span", {}, h("i"), "fehlt mir")];
  const seg = (id, text) => h("button", { "aria-pressed": String(ansicht === id), onclick: () => (id === "doppelt" ? (S.modus = "doppelt", render()) : wechsleErfassung(id)) }, text);

  return [
    ...hinweisKarten(),
    h("div", { class: "stats" },
      h("div", { class: "stat gruen" }, h("b", { text: nochNichts ? "–" : me.hab.length }), h("span", { text: `von ${N} hab ich` })),
      h("div", { class: "stat rot" }, h("b", { text: nochNichts ? "–" : me.gesucht.length }), h("span", { text: "fehlen noch" })),
      h("div", { class: "stat" }, h("b", { text: anzDoppelt }), h("span", { text: "Doppelte" }))),

    h("section", { class: "karte" },
      h("div", { class: "segment drei", role: "group", "aria-label": "Was tippst du an?" },
        seg("fehlt", "Fehlt mir"), seg("hab", "Hab ich"), seg("doppelt", "Doppelt")),
      h("p", { class: "klein", text: erklaerung }),
      h("div", { class: "legende" }, legende),
      raster,
      h("details", { class: "archiv", open: S.quickOffen || null, ontoggle: (e) => (S.quickOffen = e.target.open) },
        h("summary", { text: "Lieber Nummern eintippen?" }),
        h("form", { class: "zeile", style: "margin-top:8px", onsubmit: quickAdd },
          h("input", { type: "text", id: "quick", class: "wachsen", inputmode: "text", autocomplete: "off",
            placeholder: ansicht === "doppelt" ? "z. B. 8, 8, 21" : "z. B. 1-40, 57, 101-120", value: S.quick,
            oninput: (e) => (S.quick = e.target.value), "aria-label": "Nummern eintippen" }),
          h("button", { class: "btn", type: "submit", text: "Eintragen" })),
        S.quickFehler ? h("p", { class: "fehler", text: S.quickFehler }) : null)),

    h("section", { class: "karte" },
      h("h3", { class: "abschnitt-titel", text: "Dein Profil" }),
      h("label", { for: "p-name" }, "Name",
        h("input", { type: "text", id: "p-name", maxlength: "40", value: me.name, onchange: (e) => { const v = e.target.value.trim(); if (v) changeMe((m) => (m.name = v)); } })),
      h("label", { for: "p-kontakt" }, "Wie erreicht man dich?",
        h("input", { type: "text", id: "p-kontakt", maxlength: "80", value: me.kontakt, placeholder: "z. B. E-Jugend, Papa von Paul", onchange: (e) => changeMe((m) => (m.kontakt = e.target.value.trim())) })),
      h("label", { for: "p-tel" }, "Handynummer für WhatsApp (freiwillig)",
        h("input", { type: "tel", id: "p-tel", inputmode: "tel", autocomplete: "tel", maxlength: "20", placeholder: "z. B. 0151 12345678",
          value: S.telefon[S.meId] ? telZeigen(S.telefon[S.meId]) : "", onchange: (e) => speichereTelefon(S.meId, e.target.value) })),
      h("p", { class: "klein", text: "Nur sichtbar für Leute, mit denen du einen Tausch vereinbart hast – nach dem Annehmen. Feld leeren entfernt die Nummer überall. Bei Kindern bitte die Nummer eines Elternteils." }),
      h("div", { class: "aktionen" },
        h("a", { class: "btn zweit", href: waLink(teilenText), target: "_blank", rel: "noopener", text: "Liste in WhatsApp teilen" }),
        h("button", { class: "btn leise", onclick: () => kopieren(teilenText), text: "Liste kopieren" })),
      codeBereich(),
      h("button", { class: "btn leise", onclick: () => { S.neuesProfil = true; S.ob = { name: "", kontakt: S.me.kontakt || "", code: "", fehler: "", laeuft: false }; render(); window.scrollTo(0, 0); }, text: "+ Weiteres Album anlegen (z. B. Geschwister)" }),
      h("hr", { class: "trenner" }),
      h("button", {
        class: "btn leise klein-btn", onclick: () => {
          if (!S.leerenBestaetigen) { S.leerenBestaetigen = true; render(); setTimeout(() => { S.leerenBestaetigen = false; render(); }, 4000); return; }
          S.leerenBestaetigen = false;
          changeMe((m) => { m.doppelte = {}; m.hab = []; m.fehlt = []; });
          toast("Album zurückgesetzt");
        }, text: S.leerenBestaetigen ? "Wirklich alles löschen? Nochmal tippen" : "Album zurücksetzen" }),
      h("button", {
        class: "btn leise klein-btn", onclick: async () => {
          if (!S.loeschenBestaetigen) { S.loeschenBestaetigen = true; render(); setTimeout(() => { S.loeschenBestaetigen = false; render(); }, 5000); return; }
          S.loeschenBestaetigen = false;
          try {
            const weg = S.meId;
            await S.api.profilLoeschen(weg);
            try { localStorage.removeItem("stickertausch-code-ok-" + weg); } catch { /* egal */ }
            S.meineIds = S.meineIds.filter((x) => x !== weg);
            const rest = meine().filter((x) => x !== weg);
            if (rest.length) { S.dirty = false; S.meId = null; mitProfilVerbinden(rest[0]); toast("Album gelöscht"); return; }
            try { localStorage.removeItem("stickertausch-profil"); } catch { /* egal */ }
            location.reload();
          } catch (e) { console.error(e); toast("Löschen hat nicht geklappt. Internet prüfen."); }
        }, text: S.loeschenBestaetigen ? "Profil und alle Einträge endgültig löschen? Nochmal tippen" : "Mein Profil löschen" })),
    fussLinks(),
  ];
}

function codeBereich() {
  if (!S.code) return null;
  if (!S.zeigeCode) return h("button", { class: "btn leise", onclick: () => { S.zeigeCode = true; render(); }, text: "Wiederherstellungscode anzeigen" });
  return h("div", { class: "karte", style: "box-shadow:none;background:var(--gold-hell)" },
    h("p", { class: "klein", text: "Dein Wiederherstellungscode – damit holst du dein Album auf jedes Handy (Startseite → „Du hattest schon ein Profil?“). Nicht weitergeben." }),
    h("p", { class: "code-gross", text: codeZeigen(S.code) }),
    h("div", { class: "aktionen" },
      h("button", { class: "btn leise klein-btn", onclick: () => kopieren(codeZeigen(S.code)), text: "Kopieren" }),
      h("button", { class: "btn leise klein-btn", onclick: () => { S.zeigeCode = false; render(); }, text: "Ausblenden" })));
}

function renderStepper() {
  const el = document.getElementById("stepper");
  const n = S.sel;
  const zeigen = S.me && S.tab === "album" && S.modus === "doppelt" && n && !S.partner;
  el.hidden = !zeigen;
  if (!zeigen) return;
  const d = S.me.doppelte[n] || 0;
  el.replaceChildren(h("div", { class: "innen" },
    h("span", { class: "nr", text: "#" + n }),
    h("span", { class: "text", text: (() => { const r = reservierungen().geben.get(n); return r ? `doppelt · ${r.anzahl} für ${r.namen.join(", ")} reserviert` : "doppelt"; })() }),
    h("button", { "aria-label": "eins weniger", onclick: () => changeMe((m) => { if (m.doppelte[n] > 1) m.doppelte[n]--; else delete m.doppelte[n]; }) }, "−"),
    h("span", { class: "anzahl", text: d }),
    h("button", { "aria-label": "eins mehr", onclick: () => changeMe((m) => (m.doppelte[n] = (m.doppelte[n] || 0) + 1)) }, "+"),
    h("button", { class: "zu", onclick: () => { S.sel = null; render(); } }, "Fertig")));
}

// ---------- Tauschpartner
const PARTNER_FILTER = [
  ["alle", "Alle", (r) => r.a.length || r.b.length],
  ["beide", "Tausch passt", (r) => r.a.length && r.b.length],
  ["fuermich", "Hat was für mich", (r) => r.a.length],
  ["vonmir", "Braucht was von mir", (r) => r.b.length],
];
function viewPartner() {
  const rank = partnerRanking();
  const filter = PARTNER_FILTER.find((f) => f[0] === S.partnerFilter) || PARTNER_FILTER[0];
  const mitTreffer = rank.filter((r) => filter[2](r));
  const anzahl = (f) => rank.filter((r) => f[2](r)).length;
  const ohne = rank.filter((r) => !r.a.length && !r.b.length);
  const meLeer = !S.me.gesucht.length && !Object.keys(S.me.doppelte).length;

  const nr = parseInt(S.suchNr, 10);
  let suchErg = null;
  if (S.suchNr.trim()) {
    if (!(nr >= 1 && nr <= N)) suchErg = h("p", { class: "fehler", text: `Bitte eine Nummer von 1 bis ${N}.` });
    else {
      const hat = andere().filter((p) => p.doppelte[nr] > 0);
      const sucht = andere().filter((p) => p.gesucht.includes(nr));
      suchErg = h("div", { class: "liste" },
        h("p", { class: "klein" }, h("b", { text: `#${nr} doppelt: ` }), hat.length ? "" : "noch niemand"),
        hat.length ? h("div", { class: "chips" }, hat.map((p) => h("button", { class: "chip gold", style: "border:0", onclick: () => oeffnePartner(p.id), text: p.name }))) : null,
        h("p", { class: "klein", text: `#${nr} suchen: ${sucht.length ? sucht.map((p) => p.name).join(", ") : "niemand"}` }));
    }
  }

  return [
    h("section", { class: "karte" },
      h("label", { for: "suchnr" }, "Wer hat eine bestimmte Nummer?",
        h("input", { type: "text", id: "suchnr", inputmode: "numeric", placeholder: "Nummer eingeben, z. B. 42", value: S.suchNr, oninput: (e) => { S.suchNr = e.target.value; render(); } })),
      suchErg),
    meLeer ? h("p", { class: "leer", text: "Tippe zuerst unter „Mein Album“ an, welche Sticker dir fehlen und welche du doppelt hast. Dann siehst du hier, wer zu dir passt." }) : null,
    h("div", { class: "filter-chips", role: "group", "aria-label": "Partner filtern" },
      PARTNER_FILTER.map((f) => h("button", {
        class: "filter-chip", "aria-pressed": String(f === filter),
        onclick: () => { S.partnerFilter = f[0]; lsSet("stickertausch-partnerfilter", f[0]); render(); },
      }, f[1], h("span", { class: "filter-zahl", text: anzahl(f) })))),
    h("h3", { class: "abschnitt-titel", text: `${filter[0] === "alle" ? "Passende Partner" : filter[1]} (${mitTreffer.length})` }),
    mitTreffer.length
      ? h("div", { class: "liste" }, mitTreffer.map(partnerKarte))
      : h("p", { class: "leer", text: !andere().length ? "Noch niemand sonst eingetragen. Teil den Link in der WhatsApp-Gruppe!"
          : filter[0] === "alle" ? "Gerade passt niemand. Schau später nochmal rein – jeden Tag kommen neue Sammler dazu."
          : "Für diesen Filter gibt es gerade niemanden. Tipp auf „Alle“, um alle passenden Partner zu sehen." }),
    ohne.length ? h("details", { class: "archiv", open: S.zeigeWeitere || null, ontoggle: (e) => (S.zeigeWeitere = e.target.open) },
      h("summary", { text: `Weitere Sammler ohne Treffer (${ohne.length})` }),
      h("div", { class: "liste", style: "margin-top:10px" }, ohne.map(partnerKarte))) : null,
    h("section", { class: "karte" },
      h("p", { class: "klein", text: "Mehr Leute = mehr Treffer. Schick den Link in die Mannschafts- oder Elterngruppe:" }),
      h("a", { class: "btn zweit", href: waLink(`Tauscht mit: ${CFG.titel} – Doppelte eintragen, fehlende finden: ${APP_URL}`), target: "_blank", rel: "noopener", text: "Link in WhatsApp teilen" })),
  ];
}

function partnerKarte({ p, a, b }) {
  const perfekt = a.length && b.length;
  return h("button", { class: "partner", onclick: () => oeffnePartner(p.id) },
    h("div", { class: "partner-kopf" },
      h("span", { class: "partner-name", text: p.name }),
      perfekt ? h("span", { class: "pill perfekt", text: "Tausch passt" }) : a.length ? h("span", { class: "pill offen", text: "hat was für dich" }) : b.length ? h("span", { class: "pill", text: "braucht was von dir" }) : null),
    p.kontakt ? h("span", { class: "klein", text: p.kontakt }) : null,
    a.length ? h("div", { class: "match-zeile" }, h("span", { text: `hat für dich (${a.length})` }), h("div", { class: "chips" }, a.slice(0, 18).map((n) => h("span", { class: "chip gold", text: n })), a.length > 18 ? h("span", { class: "chip grau", text: `+${a.length - 18}` }) : null)) : null,
    b.length ? h("div", { class: "match-zeile" }, h("span", { text: `sucht von dir (${b.length})` }), h("div", { class: "chips" }, b.slice(0, 18).map((n) => h("span", { class: "chip", text: n })), b.length > 18 ? h("span", { class: "chip grau", text: `+${b.length - 18}` }) : null)) : null,
    !a.length && !b.length ? h("span", { class: "klein", text: `${Object.keys(p.doppelte).length} doppelt · sucht ${p.gesucht.length}` }) : null);
}

function oeffnePartner(id) {
  if (S.partner !== id) {
    const alt = offeneAn(id);
    S.entwurf = {
      biete: new Set(alt.flatMap((t) => t.biete)), wunsch: new Set(alt.flatMap((t) => t.wunsch)),
      msg: alt.length ? alt[alt.length - 1].nachricht || "" : "", basis: alt.map((t) => t.id),
    };
  }
  S.partner = id;
  S.gesendet = null;
  render();
}

function datenschutzPanel(el) {
  const zu = () => { S.datenschutz = false; render(); };
  const betreiber = CFG.betreiber || "[Name – bitte in config.js eintragen]";
  const mail = CFG.kontaktEmail || "[E-Mail – bitte in config.js eintragen]";
  const abs = (titel, ...texte) => h("section", { class: "karte" }, h("h3", { class: "abschnitt-titel", text: titel }), texte.map((t) => h("p", { text: t })));
  el.replaceChildren(h("div", { class: "hinter", onclick: zu }),
    h("div", { class: "panel", role: "dialog", "aria-modal": "true", "aria-label": "Datenschutz" },
      h("div", { class: "panel-kopf" }, h("h2", { text: "Datenschutz" }), h("button", { class: "schliessen", "aria-label": "Schließen", onclick: zu, text: "✕" })),
      abs("Wer betreibt die Tauschbörse?",
        `${betreiber}, privat und ehrenamtlich. Kontakt: ${mail}. Die Tauschbörse ist kein Angebot des Vereins.`),
      abs("Welche Daten werden gespeichert?",
        "Der Name, den du eingibst (ein Vorname oder Spitzname reicht), und freiwillig eine Angabe, wie man dich erreicht.",
        "Deine Sticker-Listen (fehlt, vorhanden, doppelt) und deine Tauschvorschläge.",
        "Eine zufällige, anonyme Kennung deines Browsers, damit nur du dein Album ändern kannst. Wir erfahren dabei weder deine Telefonnummer noch deine E-Mail-Adresse."),
      abs("Wer sieht meine Daten?",
        "Alle, die den Link zur Tauschbörse haben, sehen deinen Namen, die Kontaktangabe und deine Sticker-Listen. Tauschvorschläge sehen nur die beiden Beteiligten in der App."),
      abs("Handynummer",
        "Die Angabe ist freiwillig. Deine Nummer sieht nur, wer mit dir einen Tausch vereinbart hat – und erst, nachdem der Vorschlag angenommen wurde. Das prüft die Datenbank selbst, nicht nur die App. Leerst du das Feld oder löschst dein Profil, wird die Nummer überall entfernt."),
      abs("Wo liegen die Daten?",
        "In Google Firebase (Google Ireland Ltd.), Datenbank-Standort Frankfurt. Google kann technische Daten auch in den USA verarbeiten; Google ist dafür nach dem EU-US Data Privacy Framework zertifiziert.",
        "Die Seite selbst liegt bei Netlify (Netlify Inc., USA). Beim Aufruf verarbeitet Netlify wie jeder Webserver technisch nötige Daten wie deine IP-Adresse.",
        "Schriften und Programmteile werden vom selben Server geladen, nicht von Google Fonts oder anderen Drittseiten."),
      abs("Was wird auf meinem Handy gespeichert?",
        "Die anonyme Kennung und ein Zwischenspeicher der Sticker-Listen, damit die App schnell lädt. Das ist technisch nötig. Es gibt keine Werbung, kein Tracking und keine Analyse-Cookies."),
      abs("Wie lange?",
        "Bis du dein Profil löschst (Mein Album → „Mein Profil löschen“). Spätestens nach Ende der Sammelsaison wird die ganze Tauschbörse gelöscht."),
      abs("Deine Rechte",
        "Du kannst Auskunft, Berichtigung und Löschung verlangen und dich bei einer Datenschutz-Aufsichtsbehörde beschweren. Name, Kontakt und Listen kannst du jederzeit selbst ändern oder löschen. Bei Kindern unter 16 sollten die Eltern Bescheid wissen."),
    ));
}

function renderSheet() {
  const el = document.getElementById("sheet");
  if (S.datenschutz) { el.hidden = false; document.body.classList.add("noscroll"); datenschutzPanel(el); return; }
  const p = S.partner && S.profiles.get(S.partner);
  el.hidden = !p;
  document.body.classList.toggle("noscroll", !!p);
  if (!p) { el.replaceChildren(); return; }
  const altPanel = el.querySelector(".panel");
  const scroll = altPanel ? altPanel.scrollTop : 0;
  const zu = () => { S.partner = null; render(); };
  const E = S.entwurf;
  const basis = (E.basis || []).filter((id) => offeneAn(p.id).some((t) => t.id === id));
  const res = reservierungen(basis);
  const a = fuerMich(p, res), b = vonMir(p, res);
  const vonIhm = offeneVon(p.id);
  const grid = (nums, art) => {
    if (!nums.length) return h("p", { class: "klein", text: art === "wunsch" ? "Hat (noch) keine Doppelten eingetragen." : "Sucht (noch) nichts." });
    const r = h("div", { class: "raster" });
    for (const n of nums) {
      const set = art === "wunsch" ? E.wunsch : E.biete;
      // geben: Doppelter, der schon komplett anderen versprochen ist -> gesperrt
      const gesperrt = art === "biete" && (S.me.doppelte[n] || 0) > 0 && verfuegbar(n, res) <= 0;
      const angefragtBei = art === "wunsch" ? res.bekommen.get(n) : null;
      const treffer = art === "wunsch" ? S.me.gesucht.includes(n) && !angefragtBei : verfuegbar(n, res) > 0;
      const cls = ["tile", set.has(n) ? "gewaehlt" : gesperrt ? "reserviert" : angefragtBei ? "angefragt" : treffer ? "treffer" : ""].join(" ");
      const anz = art === "wunsch" ? p.doppelte[n] : 0;
      const info = gesperrt ? `schon ${res.geben.get(n).namen.join(", ")} angeboten` : angefragtBei ? `schon bei ${angefragtBei} angefragt` : treffer ? "passt" : "";
      r.append(h("button", {
        class: cls, "aria-pressed": String(set.has(n)), "aria-label": `Nummer ${n}` + (info ? ", " + info : ""), title: info || null,
        onclick: () => {
          if (set.has(n)) { set.delete(n); render(); return; }
          if (gesperrt) { toast(`Nr. ${n} hast du ${info} – erst wenn das abgelehnt wird, ist sie wieder frei.`); return; }
          if (angefragtBei) toast(`Nr. ${n} hast du schon bei ${angefragtBei} angefragt – trotzdem ausgewählt.`);
          set.add(n); render();
        },
      }, String(n), anz > 1 && !set.has(n) ? h("span", { class: "badge", text: "×" + anz }) : null));
    }
    return r;
  };

  const senden = async () => {
    if (!E.biete.size && !E.wunsch.size) return;
    // Hat der andere inzwischen auf einen der alten Vorschläge reagiert? Dann neu prüfen lassen.
    if ((E.basis || []).length !== basis.length) {
      toast(`${p.name} hat inzwischen auf deinen ersten Vorschlag reagiert. Bitte prüf die Auswahl nochmal.`);
      S.partner = null; oeffnePartner(p.id); return;
    }
    const res2 = reservierungen(basis);
    const konflikt = [...E.biete].filter((n) => (S.me.doppelte[n] || 0) > 0 && verfuegbar(n, res2) <= 0);
    if (konflikt.length) { toast(`Nr. ${konflikt.join(", ")} hast du schon jemand anderem angeboten.`); konflikt.forEach((n) => E.biete.delete(n)); render(); return; }
    const t = {
      von: S.meId, an: p.id, vonName: S.me.name, anName: p.name,
      biete: sortNum(E.biete), wunsch: sortNum(E.wunsch), nachricht: E.msg.trim().slice(0, 300),
      status: "offen", erledigtVon: false, erledigtAn: false, teilnehmer: [S.meId, p.id],
    };
    try {
      await S.api.createTrade(t);
      // alte offene Vorschläge an diese Person zurückziehen – der neue enthält alles
      let alleWeg = true;
      for (const id of basis) {
        try { await S.api.updateTrade(id, { status: "zurueckgezogen" }); } catch (e) { alleWeg = false; console.warn(e); }
      }
      S.gesendet = { ...t, aktualisiert: basis.length > 0 };
      S.entwurf = { biete: new Set(), wunsch: new Set(), msg: "", basis: [] };
      toast(!basis.length ? "Vorschlag gesendet" : alleWeg ? "Vorschläge zusammengefasst und gesendet"
        : `${p.name} hat den ersten Vorschlag gerade angenommen – der neue kommt als zweiter Vorschlag.`);
      render();
    } catch (e) { console.error(e); toast("Senden hat nicht geklappt. Internet prüfen."); }
  };

  let unten;
  if (S.gesendet) {
    const g = S.gesendet;
    const txt = vorschlagText(p.name, g.biete, g.wunsch, false, g.aktualisiert);
    unten = h("div", { class: "entwurf bescheid" },
      h("h3", { text: "Gesendet – jetzt noch Bescheid sagen!" }),
      h("p", { text: `${p.name} bekommt keine Benachrichtigung und sieht deinen Vorschlag erst beim nächsten Öffnen der App. Schick am besten gleich eine kurze WhatsApp:` }),
      h("p", { class: "nachricht", text: txt }),
      h("a", { class: "btn gruen voll", href: waLink(txt), target: "_blank", rel: "noopener", text: `${p.name} per WhatsApp Bescheid sagen` }),
      h("div", { class: "aktionen" },
        h("button", { class: "btn leise", onclick: () => kopieren(txt), text: "Text kopieren" }),
        h("button", { class: "btn leise", onclick: zu, text: "Fertig" })));
  } else {
    const leer = !E.biete.size && !E.wunsch.size;
    unten = h("div", { class: "entwurf" },
      leer
        ? h("p", { class: "klein", text: "Tippe oben Nummern an: was du haben willst und was du ihm/ihr geben kannst." })
        : h("div", { style: "display:grid;gap:6px" },
            E.wunsch.size ? h("div", { class: "match-zeile" }, h("span", { text: "Du bekommst" }), h("div", { class: "chips" }, sortNum(E.wunsch).map((n) => h("span", { class: "chip gold", text: n })))) : null,
            E.biete.size ? h("div", { class: "match-zeile" }, h("span", { text: "Du gibst" }), h("div", { class: "chips" }, sortNum(E.biete).map((n) => h("span", { class: "chip", text: n })))) : null),
      leer ? null : h("textarea", { id: "msg", maxlength: "300", rows: "2", placeholder: "Nachricht (freiwillig), z. B. „Bin Dienstag beim Training“", oninput: (e) => (E.msg = e.target.value) }, E.msg),
      h("button", { class: "btn voll", disabled: leer, onclick: senden, text: leer ? (basis.length ? "Alles abgewählt – Vorschlag bleibt wie er ist" : "Nummern auswählen")
        : basis.length ? `Vorschlag aktualisieren (${E.wunsch.size} gegen ${E.biete.size})` : `Tausch vorschlagen (${E.wunsch.size} gegen ${E.biete.size})` }));
  }

  const panel = h("div", { class: "panel", role: "dialog", "aria-modal": "true", "aria-label": `Tauschen mit ${p.name}` },
    h("div", { class: "panel-kopf" },
      h("div", {}, h("h2", { text: p.name }), p.kontakt ? h("p", { class: "klein", text: p.kontakt }) : null),
      h("button", { class: "schliessen", "aria-label": "Schließen", onclick: zu, text: "✕" })),
    vonIhm.length && !S.gesendet ? h("section", { class: "karte hinweis-karte" },
      h("p", { text: `${p.name} hat dir schon ${vonIhm.length === 1 ? "einen Vorschlag" : vonIhm.length + " Vorschläge"} geschickt. Schau am besten erst dort rein.` }),
      h("button", { class: "btn klein-btn", onclick: () => { S.partner = null; S.tab = "tausch"; render(); window.scrollTo(0, 0); }, text: "Zum Vorschlag" })) : null,
    basis.length && !S.gesendet ? h("section", { class: "karte hinweis-karte leise" },
      h("p", { text: `Du hast ${p.name} ${zeitText(offeneAn(p.id)[0].erstellt)} schon ${basis.length === 1 ? "einen Vorschlag" : basis.length + " Vorschläge"} geschickt. Die Nummern daraus sind unten schon ausgewählt – was du jetzt dazunimmst, wird zu einem Vorschlag zusammengefasst.` })) : null,
    (a.length || b.length) && !S.gesendet ? h("button", {
      class: "btn zweit", onclick: () => { a.forEach((n) => E.wunsch.add(n)); b.forEach((n) => E.biete.add(n)); render(); },
      text: `Alle Treffer auswählen (${a.length} für dich, ${b.length} von dir)` }) : null,
    h("section", { class: "karte" },
      h("h3", { class: "abschnitt-titel", text: `${p.name} hat doppelt – tippe, was du willst` }),
      grid(sortNum(Object.keys(p.doppelte)), "wunsch")),
    h("section", { class: "karte" },
      h("h3", { class: "abschnitt-titel", text: `${p.name} sucht – tippe, was du geben kannst` }),
      grid(p.gesucht, "biete")),
    h("div", { class: "legende" },
      h("span", {}, h("i", { class: "t" }), "passt zu deiner Liste"),
      h("span", {}, h("i", { class: "w" }), "ausgewählt"),
      h("span", {}, h("i", { class: "r" }), "schon anderen angeboten"),
      h("span", {}, h("i", { class: "a" }), "schon angefragt")),
    S.admin ? h("section", { class: "karte admin-karte" },
      h("h3", { class: "abschnitt-titel", text: "Admin" }),
      h("p", { class: "klein", text: "Löscht Name, Kontakt und Listen dieses Profils bei allen. Der Wiederherstellungscode wird ungültig." }),
      h("button", {
        class: "btn leise", onclick: async () => {
          if (S.adminLoeschen !== p.id) { S.adminLoeschen = p.id; render(); setTimeout(() => { S.adminLoeschen = null; render(); }, 5000); return; }
          S.adminLoeschen = null;
          try { await S.api.profilLoeschen(p.id); S.partner = null; toast(`Profil „${p.name}“ gelöscht`); render(); }
          catch (e) { console.error(e); toast("Löschen hat nicht geklappt (" + (e.code || e.message) + ")"); }
        }, text: S.adminLoeschen === p.id ? `„${p.name}“ endgültig löschen? Nochmal tippen` : "Profil löschen (Admin)" })) : null,
    unten);
  el.replaceChildren(h("div", { class: "hinter", onclick: zu }), panel);
  panel.scrollTop = scroll;
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && (S.partner || S.datenschutz)) { S.partner = null; S.datenschutz = false; render(); } });

// ---------- Vorschläge
function viewTausch() {
  const ts = [...S.trades].sort((x, y) => (y.geaendert || y.erstellt) - (x.geaendert || x.erstellt));
  const eingang = ts.filter((t) => t.status === "offen" && t.an === S.meId);
  const ausgang = ts.filter((t) => t.status === "offen" && t.von === S.meId);
  const vereinbart = ts.filter((t) => t.status === "angenommen" && !sicht(t).meinErledigt);
  const archiv = ts.filter((t) => !eingang.includes(t) && !ausgang.includes(t) && !vereinbart.includes(t));
  const block = (titel, arr, leerText, karte = tauschKarte) => [
    h("h3", { class: "abschnitt-titel", text: `${titel} (${arr.length})` }),
    arr.length ? h("div", { class: "liste" }, arr.map(karte)) : h("p", { class: "leer", text: leerText }),
  ];
  // mehrere vereinbarte Tausche mit derselben Person -> eine gemeinsame Karte
  const gruppen = [];
  for (const t of vereinbart) {
    const g = gruppen.find((x) => sicht(x[0]).anderer === sicht(t).anderer);
    if (g) g.push(t); else gruppen.push([t]);
  }
  return [
    ...block("Für dich – bitte antworten", eingang, "Keine neuen Vorschläge. Sobald dir jemand etwas anbietet, steht es hier."),
    ...block("Vereinbart – jetzt tauschen", gruppen, "Noch nichts vereinbart.", (g) => g.length === 1 ? tauschKarte(g[0]) : gruppenKarte(g)),
    ...block("Von dir gesendet – warten auf Antwort", ausgang, "Du hast gerade nichts offen. Unter „Tauschpartner“ findest du Leute, die passen."),
    archiv.length ? h("details", { class: "archiv" },
      h("summary", { text: `Erledigt & abgelehnt (${archiv.length})` }),
      h("div", { class: "liste", style: "margin-top:10px" }, archiv.map(tauschKarte))) : null,
  ];
}

// „Getauscht ✓“: Listen anpassen und den Tausch auf meiner Seite abhaken (auch für mehrere auf einmal)
async function tauscheErledigen(liste) {
  changeMe((m) => {
    for (const t of liste) {
      const s = sicht(t);
      for (const n of s.gebe) { if (m.doppelte[n] > 1) m.doppelte[n]--; else delete m.doppelte[n]; }
      m.hab = [...m.hab, ...s.bekomme];
      m.fehlt = m.fehlt.filter((n) => !s.bekomme.includes(n));
    }
  });
  try {
    for (const t of liste) await S.api.updateTrade(t.id, { [sicht(t).binVon ? "erledigtVon" : "erledigtAn"]: true });
    toast("Deine Listen sind aktualisiert");
  } catch (e) { console.error(e); toast("Hat nicht geklappt. Internet prüfen."); }
}

function gruppenKarte(liste) {
  const s0 = sicht(liste[0]);
  const gebe = sortNum(liste.flatMap((t) => sicht(t).gebe));
  const bekomme = sortNum(liste.flatMap((t) => sicht(t).bekomme));
  let nr = null;
  for (const t of liste) { const k = S.kontakte[t.id] || {}; nr = nr || (sicht(t).binVon ? k.telAn : k.telVon); }
  const txt = `Hi ${s0.name}, unsere Sticker-Tausche sind abgemacht: ich gebe dir ${gebe.join(", ") || "–"}, du gibst mir ${bekomme.join(", ") || "–"}. Wann passt es dir?`;
  const chips = (nums, gold) => h("div", { class: "chips" }, nums.map((n) => h("span", { class: "chip" + (gold ? " gold" : ""), text: n })));
  return h("article", { class: "karte tausch" },
    h("div", { class: "partner-kopf" },
      h("span", { class: "partner-name", text: "Mit " + s0.name }),
      h("span", { class: "pill ok", text: `${liste.length} Tausche angenommen` })),
    s0.kontakt ? h("span", { class: "klein", text: s0.kontakt }) : null,
    bekomme.length ? h("div", { class: "match-zeile" }, h("span", { text: "Du bekommst" }), chips(bekomme, true)) : null,
    gebe.length ? h("div", { class: "match-zeile" }, h("span", { text: "Du gibst" }), chips(gebe, false)) : null,
    liste.filter((t) => t.nachricht).map((t) => h("p", { class: "nachricht", text: t.nachricht })),
    h("p", { class: "klein", text: "Alles zusammen beim nächsten Treffen tauschen – danach einmal abhaken, dann werden deine Listen angepasst." }),
    nr ? h("p", { class: "klein" }, `${s0.name} ist per WhatsApp erreichbar: `, h("b", { class: "tel", text: telZeigen(nr) })) : null,
    h("div", { class: "aktionen" },
      h("a", { class: nr ? "btn gruen" : "btn zweit", href: waLink(txt, nr), target: "_blank", rel: "noopener", text: nr ? `${s0.name} per WhatsApp schreiben` : "Per WhatsApp verabreden" }),
      h("button", { class: "btn gruen", onclick: () => tauscheErledigen(liste), text: "Alles getauscht ✓" })));
}

function tauschKarte(t) {
  const s = sicht(t);
  const act = async (patch, msg) => { try { await S.api.updateTrade(t.id, patch); toast(msg); } catch (e) { console.error(e); toast("Hat nicht geklappt. Internet prüfen."); } };
  const statusPill = {
    offen: h("span", { class: "pill offen", text: s.binVon ? "wartet" : "neu" }),
    angenommen: h("span", { class: "pill ok", text: s.meinErledigt ? "erledigt" : "angenommen" }),
    abgelehnt: h("span", { class: "pill nein", text: "abgelehnt" }),
    zurueckgezogen: h("span", { class: "pill nein", text: "zurückgezogen" }),
  }[t.status];

  // Was ich in diesem Tausch geben soll, aber nicht (mehr) frei habe
  const resOhne = reservierungen(t.id);
  const problem = (n) => !(S.me.doppelte[n] > 0) ? "hast du nicht (mehr) doppelt"
    : verfuegbar(n, resOhne) <= 0 ? `schon ${resOhne.geben.get(n).namen.join(", ")} versprochen` : null;
  // Sperre nur bei echtem Doppel-Versprechen; „nicht doppelt eingetragen“ ist nur eine Warnung
  const konflikte = t.status === "offen" ? s.gebe.filter((n) => S.me.doppelte[n] > 0 && problem(n)) : [];
  const warnungen = t.status === "offen" ? s.gebe.filter((n) => !(S.me.doppelte[n] > 0)) : [];
  const chipsFuer = (nums, gebe) => h("div", { class: "chips" }, nums.map((n) => {
    const p = gebe && t.status === "offen" ? problem(n) : null;
    return h("span", { class: "chip " + (gebe ? "" : "gold") + (p ? " weg" : ""), title: p ? `Nr. ${n} ${p}` : null, text: n });
  }));

  const erledigen = () => tauscheErledigen([t]);

  let aktionen = null;
  if (t.status === "offen" && !s.binVon) {
    aktionen = h("div", { style: "display:grid;gap:8px" },
      konflikte.length ? h("p", { class: "fehler", text: konflikte.map((n) => `Nr. ${n} ${problem(n)}.`).join(" ") + " Annehmen geht deshalb nicht – lehne ab oder warte, bis der andere Tausch abgelehnt wurde." }) : null,
      warnungen.length ? h("p", { class: "klein", text: `Achtung: Nr. ${warnungen.join(", ")} hast du nicht als doppelt eingetragen. Nimm nur an, wenn du sie wirklich übrig hast.` }) : null,
      h("div", { class: "aktionen" },
        h("button", { class: "btn gruen", disabled: konflikte.length > 0, onclick: () => act({ status: "angenommen" }, "Angenommen – jetzt Übergabe ausmachen"), text: "Annehmen" }),
        h("button", { class: "btn leise", onclick: () => act({ status: "abgelehnt" }, "Abgelehnt"), text: "Ablehnen" })));
  } else if (t.status === "offen" && s.binVon) {
    aktionen = h("div", { class: "aktionen" },
      h("a", { class: "btn zweit klein-btn", href: waLink(vorschlagText(s.name, t.biete, t.wunsch, true)), target: "_blank", rel: "noopener", text: "Per WhatsApp erinnern" }),
      h("button", { class: "btn leise klein-btn", onclick: () => act({ status: "zurueckgezogen" }, "Zurückgezogen"), text: "Zurückziehen" }));
  } else if (t.status === "angenommen" && !s.meinErledigt) {
    const txt = `Hi ${s.name}, unser Sticker-Tausch ist abgemacht: ich gebe dir ${s.gebe.join(", ") || "–"}, du gibst mir ${s.bekomme.join(", ") || "–"}. Wann passt es dir?`;
    const k = S.kontakte[t.id] || {};
    const nr = s.binVon ? k.telAn : k.telVon;
    aktionen = h("div", { style: "display:grid;gap:8px" },
      h("p", { class: "klein", text: "Macht aus, wann ihr tauscht – z. B. beim Training. Danach hier abhaken, dann werden deine Listen automatisch angepasst." }),
      nr ? h("p", { class: "klein" }, `${s.name} ist per WhatsApp erreichbar: `, h("b", { class: "tel", text: telZeigen(nr) }))
         : h("p", { class: "klein", text: `${s.name} hat keine Handynummer freigegeben. Der Knopf öffnet WhatsApp, dort wählst du den Empfänger selbst.` }),
      h("div", { class: "aktionen" },
        h("a", { class: nr ? "btn gruen" : "btn zweit", href: waLink(txt, nr), target: "_blank", rel: "noopener", text: nr ? `${s.name} per WhatsApp schreiben` : "Per WhatsApp verabreden" }),
        h("button", { class: "btn gruen", onclick: erledigen, text: "Getauscht ✓" })));
  }

  return h("article", { class: "karte tausch" },
    h("div", { class: "partner-kopf" },
      h("span", { class: "partner-name", text: (s.binVon ? "An " : "Von ") + s.name }),
      statusPill),
    h("span", { class: "klein", text: [s.kontakt, zeitText(t.erstellt)].filter(Boolean).join(" · ") }),
    s.bekomme.length ? h("div", { class: "match-zeile" }, h("span", { text: "Du bekommst" }), chipsFuer(s.bekomme, false)) : null,
    s.gebe.length ? h("div", { class: "match-zeile" }, h("span", { text: "Du gibst" }), chipsFuer(s.gebe, true)) : null,
    t.nachricht ? h("p", { class: "nachricht", text: t.nachricht }) : null,
    aktionen);
}

// ---------------------------------------------------------------- Start
async function start() {
  document.title = CFG.titel;
  document.getElementById("titel").textContent = CFG.titel;
  document.getElementById("untertitel").textContent = CFG.untertitel || "";
  document.getElementById("hinweis").textContent = CFG.hinweis || "";

  try {
    S.api = CFG.firebase ? await firebaseApi(CFG.firebase) : demoApi();
  } catch (e) {
    console.error(e); S.fehler = "Firebase konnte nicht geladen werden (" + e.message + ")"; render(); return;
  }
  if (S.api.demo) {
    const hw = document.getElementById("demo-hinweis");
    hw.hidden = false;
    hw.replaceChildren(h("div", {}, h("b", { text: "Demo-Modus: " }),
      "Alles bleibt nur auf diesem Gerät, die anderen Sammler sind Beispiele. Für den echten Tausch Firebase in config.js eintragen (siehe ANLEITUNG.md)."));
  }

  try {
    S.uid = await S.api.start();
    S.api.binAdmin().then((a) => { S.admin = a; render(); });
  } catch (e) {
    console.error(e); S.fehler = "Anmeldung fehlgeschlagen (" + (e.code || e.message) + "). Ist „Anonym“ in Firebase Authentication aktiviert?"; render(); return;
  }

  let ersterSnapshot = true;
  S.api.watchProfiles(async (liste) => {
    S.profiles = new Map(liste.filter((p) => !p.geloescht).map((p) => [p.id, normProfil(p)]));
    if (ersterSnapshot) {
      ersterSnapshot = false;
      const gemerkt = lsGet("stickertausch-profil");
      S.meineIds = await S.api.findMyProfiles().catch(() => {
        const p = gemerkt && S.profiles.get(gemerkt); // offline: wenigstens das gemerkte Profil
        return p && (p.owners || []).includes(S.uid) ? [gemerkt] : [];
      });
      S.bereit = true;
      const ids = meine();
      const id = ids.includes(gemerkt) ? gemerkt : ids[0];
      if (id) { S.me = S.profiles.get(id); mitProfilVerbinden(id); return; }
    }
    if (S.meId && S.profiles.has(S.meId) && !S.dirty) S.me = S.profiles.get(S.meId);
    render();
  }, (e) => { console.error(e); S.fehler = e.code || e.message; render(); });
}

start();
