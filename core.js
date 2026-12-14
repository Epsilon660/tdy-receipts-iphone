/* Core: storage bridge, data store, dates, money, categories and file naming. */
"use strict";

const APP_VERSION = "1.4.1";
const IS_ANDROID = !!window.AndroidBridge;
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const IS_STANDALONE = window.navigator.standalone === true || !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches);

function bridgeJSON(s) { try { return JSON.parse(s); } catch (e) { return { ok: false, error: String(s || "No response") }; } }

/* ---------- Storage: the Android app's own files, or IndexedDB on iPhone and in browsers ---------- */
const Store = IS_ANDROID ? {
  kind: "android",
  ready: async () => true,
  readText: async p => window.AndroidBridge.readText(p),
  writeText: async (p, t) => window.AndroidBridge.writeText(p, t),
  readB64: async p => window.AndroidBridge.readBase64(p),
  readB64Sync: p => window.AndroidBridge.readBase64(p),
  writeB64: async (p, b) => window.AndroidBridge.writeBase64(p, b),
  remove: async p => window.AndroidBridge.remove(p)
} : makeIdbStore();

function makeIdbStore() {
  let dbp = null, mem = null;
  const open = () => dbp || (dbp = new Promise((ok, bad) => {
    if (!window.indexedDB) return bad(new Error("no IndexedDB"));
    const req = indexedDB.open("tdy-receipts", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => ok(req.result);
    req.onerror = () => bad(req.error);
    req.onblocked = () => bad(new Error("blocked"));
  }).catch(() => { mem = {}; return null; }));
  const done = t => new Promise(ok => { t.oncomplete = () => ok(true); t.onerror = () => ok(false); t.onabort = () => ok(false); });
  const S = {
    kind: "idb",
    ready: async () => { const db = await open(); S.kind = db ? "idb" : "memory"; return !!db; },
    async get(k) {
      const db = await open();
      if (!db) return k in mem ? mem[k] : null;
      return new Promise((ok, bad) => { const r = db.transaction("files").objectStore("files").get(k); r.onsuccess = () => ok(r.result === undefined ? null : r.result); r.onerror = () => bad(r.error); });
    },
    async put(k, v) {
      const db = await open();
      if (!db) { mem[k] = v; return true; }
      try { const t = db.transaction("files", "readwrite"); t.objectStore("files").put(v, k); return await done(t); } catch (e) { return false; }
    },
    async remove(p) {
      const db = await open();
      if (!db) { Object.keys(mem).forEach(k => { if (k === p || k.startsWith(p + "/")) delete mem[k]; }); return true; }
      const t = db.transaction("files", "readwrite"), st = t.objectStore("files");
      st.delete(p); st.delete(IDBKeyRange.bound(p + "/", p + "/￿"));
      return done(t);
    },
    async keys() {
      const db = await open();
      if (!db) return Object.keys(mem);
      return new Promise((ok, bad) => { const r = db.transaction("files").objectStore("files").getAllKeys(); r.onsuccess = () => ok(r.result.map(String)); r.onerror = () => bad(r.error); });
    },
    /* Restore: everything is replaced in one step, so a failure leaves the old data in place. */
    async replaceAll(entries) {
      const db = await open();
      if (!db) { mem = {}; entries.forEach(([k, v]) => { mem[k] = v; }); return true; }
      const t = db.transaction("files", "readwrite"), st = t.objectStore("files");
      st.clear();
      entries.forEach(([k, v]) => st.put(v, k));
      return done(t);
    }
  };
  S.readText = S.get; S.readB64 = S.get; S.writeText = S.put; S.writeB64 = S.put; S.readB64Sync = null;
  return S;
}

/* ---------- Data store ---------- */
const DB = {
  data: null,
  problem: "",
  empty() { return { schema: 1, trips: [], receipts: [], statements: [], settings: { strict: true } }; },
  async load() {
    this.problem = "";
    await Store.ready();
    const tryParse = t => { try { return t ? JSON.parse(t) : null; } catch (e) { return undefined; } };
    const main = await Store.readText("data.json");
    let d = tryParse(main);
    if (d === undefined || (main && !d)) {
      // Main file unreadable: keep a copy of it and fall back to the last good version.
      await Store.writeText("data-unreadable-" + Date.now() + ".json", main || "");
      const bak = tryParse(await Store.readText("data.json.bak"));
      d = bak || null;
      this.problem = bak ? "Your data file was damaged, so the previous saved version was loaded." : "Your data file couldn't be read. A copy was kept. Restore from a backup in Settings.";
    }
    this.data = Object.assign(this.empty(), d || {});
    this.data.settings = Object.assign({ strict: true }, this.data.settings || {});
    this.data.trips.forEach(t => { t.include = t.include || []; t.exclude = t.exclude || []; t.links = t.links || {}; t.unlinks = t.unlinks || {}; t.covered = t.covered || {}; });
    this._saved = d ? main : null;
  },
  /* Saves run in order; the previous version is kept as data.json.bak. */
  save() {
    const json = JSON.stringify(this.data), prev = this._saved;
    this._saved = json;
    this._q = (this._q || Promise.resolve()).then(async () => {
      if (prev) await Store.writeText("data.json.bak", prev);
      const ok = await Store.writeText("data.json", json);
      if (!ok) toast("Couldn't save. Your phone's storage may be full.", 4000);
      return ok;
    });
    return this._q;
  },
  trip(id) { return this.data.trips.find(t => t.id === id); },
  receipt(id) { return this.data.receipts.find(r => r.id === id); },
  tripReceipts(id) { return this.data.receipts.filter(r => r.tripId === id); },
  allTxns() {
    const out = [];
    this.data.statements.forEach(s => s.transactions.forEach(t => out.push(t)));
    return out;
  }
};

/* ---------- Platform actions: saving copies, sharing, backups ---------- */
const Plat = IS_ANDROID ? {
  docsCopies: true,
  exportToDocuments: (...a) => bridgeJSON(window.AndroidBridge.exportToDocuments(...a)),
  removeExport: u => window.AndroidBridge.removeExport(u),
  /* Android shares straight from the app's files. */
  share: item => window.AndroidBridge.share(item.path, item.name, item.mime),
  backup: async () => bridgeJSON(window.AndroidBridge.backupAll()),
  shareBackup: res => window.AndroidBridge.shareShared(res.name, "application/zip"),
  restore: () => window.AndroidBridge.restoreBackup(),
  readCapture: n => window.AndroidBridge.readCaptureBase64(n),
  isDark: () => window.AndroidBridge.isDark(),
  version: () => window.AndroidBridge.version()
} : {
  docsCopies: false,
  exportToDocuments: () => ({ ok: false, reason: "web" }),
  removeExport: () => true,
  /* iPhone: the share sheet must open straight from a tap, so files are read before the tap. */
  share: item => shareNow([item]),
  async backup() {
    if (!window.JSZip) return { ok: false, error: "The zip tool didn't load." };
    const zip = new JSZip();
    const stamp = new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
    zip.file("tdy-receipts-backup.txt", `TDY Receipts backup ${stamp}\nRestore it from the app: Settings, Restore from a backup.\n`);
    for (const k of await Store.keys()) {
      if (k.endsWith(".tmp")) continue;
      const v = await Store.readText(k);
      if (v == null) continue;
      if (/\.json(\.bak)?$/.test(k)) zip.file(k, v); else zip.file(k, v, { base64: true });
    }
    const bytes = await zip.generateAsync({ type: "uint8array", compression: "STORE" });
    const name = `TDY-Receipts-backup-${stamp}.zip`;
    this._backup = { name, mime: "application/zip", bytes };
    return { ok: true, name, where: "", size: bytes.length };
  },
  shareBackup() { if (this._backup) shareNow([this._backup]); },
  restore: () => $("#restoreIn").click(),
  readCapture: () => null,
  isDark: () => !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches),
  version: () => APP_VERSION
};

/* Hand files to the iPhone share sheet (Save to Files, Mail, Drive); download if there's no share sheet. */
function shareNow(items) {
  const files = items.map(it => new File([it.bytes || b64ToBytes(it.b64)], it.name, { type: it.mime }));
  if (navigator.canShare && navigator.share && navigator.canShare({ files })) {
    navigator.share({ files, title: items.length === 1 ? items[0].name : "TDY Receipts" }).catch(e => { if (e && e.name !== "AbortError") downloadFiles(files); });
  } else downloadFiles(files);
  return true;
}
function downloadFiles(files) {
  files.forEach(f => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f); a.download = f.name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
  });
}

/* ---------- Small helpers ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const $ = (sel, el) => (el || document).querySelector(sel);
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

function toast(msg, ms) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), ms || 2600);
}
function busy(on, text) {
  $("#busy").classList.toggle("on", !!on);
  if (text) $("#busyText").textContent = text;
}
const nextFrame = () => new Promise(r => setTimeout(r, 30));

/* ---------- Dates (always YYYY-MM-DD strings, no time zones) ---------- */
const pad2 = n => String(n).padStart(2, "0");
function todayISO() { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function isoToUTC(s) { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); }
function addDays(s, n) { const d = new Date(isoToUTC(s) + n * 86400000); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`; }
function dayDiff(a, b) { return Math.round((isoToUTC(b) - isoToUTC(a)) / 86400000); }
function validISO(s) { return /^\d{4}-\d\d-\d\d$/.test(s || "") && !isNaN(isoToUTC(s)); }
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtDate(s, withYear) {
  if (!validISO(s)) return "";
  const [y, m, d] = s.split("-");
  return `${parseInt(d, 10)} ${MON[parseInt(m, 10) - 1]}${withYear ? " " + y : ""}`;
}
function fmtRange(a, b) {
  if (!a) return "";
  if (!b || a === b) return fmtDate(a, true);
  return a.slice(0, 4) === b.slice(0, 4) ? `${fmtDate(a)} to ${fmtDate(b, true)}` : `${fmtDate(a, true)} to ${fmtDate(b, true)}`;
}

/* ---------- Money ---------- */
const CURRENCIES = ["USD", "EUR", "GBP", "JPY", "KRW", "CAD", "MXN", "AUD", "NZD", "CHF", "PLN", "CZK", "HUF", "RON", "BGN", "NOK", "SEK", "DKK", "ISK", "TRY", "AED", "QAR", "KWD", "BHD", "SAR", "OMR", "JOD", "ILS", "EGP", "DJF", "PHP", "THB", "SGD", "ZAR"];
function decimals(cur) {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD" }).resolvedOptions().maximumFractionDigits; }
  catch (e) { return 2; }
}
function fmtMoney(v, cur) {
  cur = cur || "USD";
  if (v == null || isNaN(v)) return "";
  const dec = decimals(cur);
  const n = Number(v).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return cur === "USD" ? "$" + n : `${cur} ${n}`;
}
const fmtCents = c => fmtMoney((c || 0) / 100, "USD");
const toCents = v => Math.round(Number(v) * 100);
function parseAmount(s, dec3) {
  if (s == null) return null;
  let t = String(s).trim().replace(/[^\d.,-]/g, "");
  if (!t) return null;
  const lc = t.lastIndexOf(","), ld = t.lastIndexOf(".");
  const tail = t.length - Math.max(lc, ld) - 1;
  if (lc > ld && (tail === 2 || (dec3 && tail === 3) || ld >= 0)) t = t.replace(/\./g, "").replace(",", ".");
  else if (lc > ld && tail !== 3) t = t.replace(",", ".");
  else t = t.replace(/,/g, "");
  const n = parseFloat(t);
  return isNaN(n) ? null : Math.round(n * 1000) / 1000;
}
/* USD value of a receipt: USD itself, else foreign amount times the rate (USD per unit). */
function receiptUSD(r, official) {
  if (official && official.usdCents != null) return official.usdCents / 100;
  if (r.currency && r.currency !== "USD" && r.usd > 0) return r.usd;
  if (!(r.amount > 0)) return null;
  if (!r.currency || r.currency === "USD") return r.amount;
  if (r.rate > 0) return Math.round(r.amount * r.rate * 100) / 100;
  return null;
}

/* ---------- Categories and the naming standard ---------- */
const CATS = {
  lodging: { label: "Lodging", tag: "LODGING", two: true, d1: "Check-in", d2: "Check-out", ph1: "CHECK-IN", ph2: "CHECK-OUT", v: "Hotel name", vph: "HOTEL-NAME", always: true },
  airfare: { label: "Airfare", tag: "AIRFARE", d1: "Flight date", v: "Airline", vph: "AIRLINE", route: true, strict: true },
  ctofee: { label: "CTO fee", tag: "CTOFEE", d1: "Date", v: "Travel office", vph: "VENDOR", strict: true },
  baggage: { label: "Baggage", tag: "BAGGAGE", d1: "Date", v: "Airline", vph: "AIRLINE", strict: true },
  rental: { label: "Rental car", tag: "RENTAL", two: true, d1: "Pickup", d2: "Return", ph1: "PICKUP", ph2: "RETURN", v: "Company", vph: "COMPANY", strict: true },
  fuel: { label: "Fuel", tag: "FUEL", d1: "Date", v: "Station", vph: "STATION" },
  taxi: { label: "Taxi / ground", tag: "TAXI", d1: "Date", v: "Company", vph: "VENDOR" },
  parking: { label: "Parking", tag: "PARKING", d1: "Date", v: "Location", vph: "LOCATION" },
  other: { label: "Other", tag: "OTHER", d1: "Date", v: "Description", vph: "DESCRIPTION" },
  doc: { label: "Memo / document", tag: "MEMO", d1: "Date", v: "Title", vph: "TITLE", doc: true }
};
const CAT_ORDER = ["lodging", "airfare", "ctofee", "baggage", "rental", "fuel", "taxi", "parking", "other", "doc"];
/* Memos keep their own title as the file name, only made safe for a file system. */
function docTitle(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^A-Za-z0-9 ._-]+/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, 80).replace(/[ .]+$/, "");
}
const catOf = k => CATS[k] || CATS.other;

function nameToken(s, ph) {
  const t = String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase()
    .replace(/&/g, " AND ").replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
  return t ? { t, ph: false } : { t: ph, ph: true };
}
function amountToken(r) {
  if (!(r.amount > 0) && r.usd > 0) return { t: Number(r.usd).toFixed(2), ph: false };
  if (!(r.amount > 0)) return { t: "AMOUNT", ph: true };
  const a = Number(r.amount).toFixed(decimals(r.currency));
  return { t: !r.currency || r.currency === "USD" ? a : r.currency + a, ph: false };
}
/* Parts of the standard name, each flagged when it is still a placeholder. */
function nameParts(r) {
  const c = catOf(r.category);
  if (c.doc) { const t = docTitle(r.vendor); return [t ? { t, ph: false } : { t: "TITLE", ph: true }]; }
  const p = [];
  p.push(validISO(r.date) ? { t: r.date, ph: false } : { t: c.ph1 || "DATE", ph: true });
  if (c.two) p.push(validISO(r.endDate) ? { t: r.endDate, ph: false } : { t: c.ph2, ph: true });
  p.push({ t: c.tag, ph: false });
  p.push(nameToken(r.vendor, c.vph));
  if (c.route) p.push(nameToken(r.route, "FROM-TO"));
  p.push(amountToken(r));
  return p;
}
function baseName(r) { return nameParts(r).map(x => x.t).join("_"); }
function uniqueName(r) {
  const base = baseName(r);
  const taken = new Set(DB.tripReceipts(r.tripId).filter(o => o.id !== r.id).map(o => o.fileName));
  let n = base, i = 2;
  while (taken.has(n + ".pdf")) n = `${base}-${i++}`;
  return n + ".pdf";
}
function isDraft(r) { return nameParts(r).some(x => x.ph); }

/* Receipt-required rule: lodging always, anything $75.00 or more, plus travel items in strict mode. */
function receiptRequired(category, usd) {
  const c = catOf(category);
  if (c.doc) return { req: false, why: "Kept for your records" };
  if (c.always) return { req: true, why: "Lodging always needs a receipt" };
  if (usd != null && usd >= 75) return { req: true, why: "$75 or more needs a receipt" };
  if (c.strict && DB.data.settings.strict) return { req: true, why: `${c.label} receipts are always kept (strict setting)` };
  return { req: false, why: "Under $75: no receipt needed" };
}

function folderName(trip) { return (trip.name || "Trip").replace(/[^A-Za-z0-9 _-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Trip"; }
function rpath(r, f) { return `receipts/${r.id}/${f}`; }

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(bytes) {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(s);
}
const dataUrlB64 = u => u.slice(u.indexOf(",") + 1);
function readFileBytes(file) {
  return new Promise((ok, bad) => {
    const fr = new FileReader();
    fr.onload = () => ok(new Uint8Array(fr.result));
    fr.onerror = () => bad(fr.error || new Error("Couldn't read the file."));
    fr.readAsArrayBuffer(file);
  });
}
