/* TDY Receipts: screens and actions. */
"use strict";

if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "lib/pdf.worker.min.js";

/* ---------- Icons ---------- */
const I = (p, extra) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra || ""}>${p}</svg>`;
const IC = {
  back: I('<path d="M15 18l-6-6 6-6"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  gear: I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  more: I('<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>'),
  camera: I('<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>'),
  image: I('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>'),
  file: I('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>'),
  share: I('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>'),
  trash: I('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  rotate: I('<path d="M23 4v6h-6"/><path d="M20.5 15a9 9 0 1 1-2.1-9.4L23 10"/>'),
  x: I('<path d="M18 6L6 18M6 6l12 12"/>'),
  check: I('<path d="M20 6L9 17l-5-5"/>'),
  link: I('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
  card: I('<rect x="1" y="4" width="22" height="16" rx="2"/><path d="M1 10h22"/>'),
  edit: I('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  doc: I('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>'),
  upload: I('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/>'),
  save: I('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'),
  receipt: I('<path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2l-3 2-3-2-2 2-2-2-3 2z"/><path d="M8 9h8M8 13h8"/>')
};

/* ---------- Navigation ---------- */
const nav = { stack: [{ v: "home" }] };
const cur = () => nav.stack[nav.stack.length - 1];
function go(view) { nav.stack.push(view); render(true); }
function replace(view) { nav.stack[nav.stack.length - 1] = view; render(true); }
function goBack() {
  if (sheetIsOpen()) { closeSheet(); return true; }
  if (Crop.active) { Crop.finish(null); return true; }
  if (nav.stack.length > 1) {
    const v = cur();
    if (v.v === "receipt" && Form.dirty) { confirmDiscard(); return true; }
    if (v.v === "receipt") Form.discardFiles();
    nav.stack.pop();
    render(true);
    return true;
  }
  return false;
}
window.onAndroidBack = goBack;

/* ---------- Sheet (bottom panel) ---------- */
function openSheet(html, onClick) {
  $("#sheet").innerHTML = `<div class="grab"></div>${html}`;
  $("#sheetWrap").classList.add("open");
  openSheet.handler = onClick;
}
function closeSheet() { $("#sheetWrap").classList.remove("open"); $("#sheet").innerHTML = ""; openSheet.handler = null; }
const sheetIsOpen = () => $("#sheetWrap").classList.contains("open");
$("#sheetWrap .bd").addEventListener("click", closeSheet);
$("#sheet").addEventListener("click", e => {
  const b = e.target.closest("[data-s]");
  if (b && openSheet.handler) openSheet.handler(b.dataset.s, b, e);
});
function confirmSheet(title, body, okLabel, onOk, danger) {
  openSheet(`<h2>${esc(title)}</h2>${body ? `<p class="muted" style="margin-top:0">${body}</p>` : ""}
    <div class="flex mt"><button class="btn grow" data-s="no">Cancel</button><button class="btn grow ${danger ? "danger" : "primary"}" data-s="yes">${esc(okLabel)}</button></div>`,
  a => { closeSheet(); if (a === "yes") onOk(); });
}

/* ---------- Rendering ---------- */
function render(scrollTop) {
  const v = cur();
  const app = $("#app");
  if (v.v === "home") app.innerHTML = viewHome();
  else if (v.v === "trip") app.innerHTML = viewTrip(v);
  else if (v.v === "receipt") app.innerHTML = Form.view();
  else if (v.v === "settings") app.innerHTML = viewSettings();
  if (scrollTop) window.scrollTo(0, 0);
  if (v.v === "receipt") Form.afterRender();
  else if (v.v === "trip") afterTrip(v);
}
window.addEventListener("scroll", () => { const t = $(".top"); if (t) t.classList.toggle("scrolled", window.scrollY > 4); }, { passive: true });

function topBar(title, sub, left, right) {
  return `<div class="top">${left || ""}<h1>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</h1>${right || ""}</div>`;
}
const backBtn = `<button class="ib" data-act="back" aria-label="Back">${IC.back}</button>`;

/* ---------- Home ---------- */
function viewHome() {
  const trips = DB.data.trips.slice().sort((a, b) => (a.start < b.start ? 1 : -1));
  let h = topBar("TDY Receipts", "", "", `<button class="ib" data-act="settings" aria-label="Settings">${IC.gear}</button>`);
  h += `<div class="wrap">`;
  if (DB.problem) h += `<div class="note bad">${esc(DB.problem)}</div>`;
  h += homeNotes();
  if (!DB.data.settings.welcomeHidden && !welcomeClosed) h += `<div class="card welcome">${welcomeHTML()}<div class="flex mt"><button class="btn small grow" data-act="welcomeNever">Don't show again</button><button class="btn small primary grow" data-act="welcomeClose">Got it</button></div></div>`;
  if (!trips.length) {
    h += `<div class="empty"><div style="color:var(--accent-text)">${IC.receipt.replace("<svg", '<svg style="width:56px;height:56px"')}</div>
      <h2>Start your first TDY</h2><p>Make a TDY, then snap each receipt. Names, PDFs and the DTS checklist are handled for you.</p>
      <button class="btn primary" data-act="newTrip">${IC.plus} New TDY</button></div>`;
  } else {
    h += `<div class="list">`;
    trips.forEach(t => {
      const all = DB.tripReceipts(t.id), rs = all.filter(r => !catOf(r.category).doc), nd = all.length - rs.length;
      let badge = "";
      if (DB.data.statements.length) {
        const cc = cardCheck(t);
        if (cc.counts.bad) badge = `<span class="badge b-bad">${cc.counts.bad} missing</span>`;
        else if (cc.counts.warn) badge = `<span class="badge b-warn">${cc.counts.warn} to check</span>`;
        else if (cc.groups.length) badge = `<span class="badge b-ok">${IC.check.replace("<svg", '<svg style="width:12px;height:12px"')} Covered</span>`;
      }
      h += `<button class="row" data-act="openTrip" data-id="${t.id}"><div class="main"><div class="t">${esc(t.name)}</div>
        <div class="s">${esc(fmtRange(t.start, t.end))} · ${rs.length} receipt${rs.length === 1 ? "" : "s"}${nd ? ` · ${nd} memo${nd === 1 ? "" : "s"}` : ""}</div></div>${badge}</button>`;
    });
    h += `</div>`;
  }
  h += `</div>`;
  if (trips.length) h += `<button class="btn primary fab" data-act="newTrip">${IC.plus} New TDY</button>`;
  return h;
}

let welcomeClosed = false;
function welcomeHTML() {
  const safe = IS_ANDROID
    ? "Every saved PDF is also copied to <b>Documents/TDY Receipts</b> on your phone. Settings, Back up everything makes one .zip of it all."
    : "Your receipts are kept inside this app on your iPhone. Now and then use <b>Settings, Back up everything</b> and save the .zip to Files or iCloud Drive.";
  const install = IS_ANDROID ? "" : IS_STANDALONE
    ? `<p class="hint" style="margin:0 0 10px">You're using the Home Screen app. Always open TDY Receipts from that icon.</p>`
    : `<div class="install-red"><b>Add this app to your Home Screen before you use it.</b>
      <ol>
        <li>Open this page in Safari.</li>
        <li>Tap the Share button (the square with an arrow). On newer iPhones it's inside the ••• menu.</li>
        <li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
        <li>Close Safari and open TDY Receipts from the new icon.</li>
      </ol>
      Receipts added here in Safari stay in Safari and won't show up in the Home Screen app.</div>`;
  return `<h2 style="margin:2px 0 8px;font-size:18px">Welcome to TDY Receipts</h2>${install}
    <ol class="steps">
      <li><b>Make a TDY.</b> Tap New TDY and enter its name and dates.</li>
      <li><b>Add receipts.</b> Take a photo, or pick a screenshot or PDF. Drag the corners to the receipt's edges and tap Use. The app reads the vendor, dates and total. Check them, then Save. Each file gets a standard name ending in the amount.</li>
      <li><b>Memos and forms.</b> Pick Memo / document. Its title becomes the file name, and you can note what it's for.</li>
      <li><b>Card check.</b> In CitiManager, download your statement as a PDF and import it on the Card check tab. Green is covered, red is a receipt DTS needs, yellow needs you to confirm, gray isn't needed. Tap any charge for options.</li>
      <li><b>DTS packet.</b> The menu at the top right of a TDY makes one PDF with a summary and every receipt. <b>Send every receipt</b> in the same menu sends each receipt as its own PDF, date first and in date order, so you can email them to yourself and upload them one by one in DTS.</li>
      <li><b>Keep them safe.</b> ${safe}</li>
    </ol>
    <p class="hint" style="margin:6px 0 0">Each screen shows a short tip the first time you open it. Settings, Show tips again brings them back.</p>
    <p class="hint" style="margin:6px 0 0">Everything stays on this phone. Nothing is sent anywhere unless you share it.</p>`;
}

/* ---------- First-visit tips: one per screen, shown until dismissed ---------- */
const TIPS = {
  receipts: ["This TDY's receipts", [
    "Tap <b>Add receipt</b> to take a photo, or pick a screenshot or PDF. Drag the corners to the receipt's edges, then tap Use.",
    "The app reads the vendor, dates, total and currency. Check each field, fix anything wrong, then Save.",
    "Pick <b>Memo / document</b> as the type for memos and forms like hazard pay paperwork. They're listed below the receipts.",
    "Tap any receipt to view, edit, add pages or share it.",
    "The <b>•••</b> menu at the top right makes the DTS packet, sends every receipt as its own PDF for DTS, saves all PDFs, imports a Citi statement or edits the TDY's name and dates."]],
  card: ["Card check", [
    "Import your Citi GTCC statement PDF from CitiManager (Statements, pick the month, Download as PDF).",
    "Each charge in this TDY's dates gets a color: <b>green</b> a receipt covers it, <b>red</b> DTS needs a receipt you don't have, <b>yellow</b> a close match to confirm, <b>gray</b> no receipt needed.",
    "One hotel folio covers all of that hotel's charges.",
    "Tap any charge to add or link its receipt, confirm a close match, mark it covered (like a statement in lieu of receipt), or leave it out of this TDY.",
    "Foreign charges use Citi's official USD from the statement."]],
  receipt: ["Adding a receipt", [
    "Use <b>Add page</b> for receipts with more than one page. Tap a page to see it full size.",
    "The type sets the file name. Lodging asks for check-in and check-out dates.",
    "After reading, the app fills in what it found. Check each field; anything it couldn't read shows as a placeholder in the file name.",
    "The file name updates as you type and always ends with the total.",
    "Foreign currency: the app shows the rate and an editable USD total, then switches to Citi's official USD once a statement is imported."]],
  settings: ["Settings", [
    "<b>Import statement</b> adds a Citi statement for card check. Only the charges are kept.",
    "<b>Receipt rules</b> sets which receipts under $75 the app treats as required.",
    "<b>Back up everything</b> makes one .zip you can restore on iPhone or Android. Do it now and then.",
    "<b>How to use the app</b> shows the full guide. <b>Show tips again</b> brings back these tips on every screen."]]
};
function tipHTML(key) {
  const st = DB.data.settings;
  if (st.tipsOff || (st.tipsSeen && st.tipsSeen[key]) || !TIPS[key]) return "";
  const [title, items] = TIPS[key];
  return `<div class="card tip" data-tip="${key}"><h2 style="margin:2px 0 8px;font-size:17px">${esc(title)}: what you can do here</h2>
    <ul class="steps">${items.map(i => `<li>${i}</li>`).join("")}</ul>
    <div class="flex mt"><button class="btn small grow" data-act="tipsNever">Don't show tips</button><button class="btn small primary grow" data-act="tipSeen" data-tip="${key}">Got it</button></div></div>`;
}

function homeNotes() {
  let h = backupNote();
  if (IS_ANDROID) return h;
  if (Store.kind === "memory") h += `<div class="note bad">This browser isn't letting the app save anything. Turn off Private Browsing, or add the app to your Home Screen.</div>`;
  else if (IS_IOS && !IS_STANDALONE && (DB.data.settings.welcomeHidden || welcomeClosed)) h += `<div class="note bad"><b>Add this app to your Home Screen first.</b> In Safari, tap Share (on newer iPhones it's inside the ••• menu), then <b>Add to Home Screen</b>, then <b>Add</b>, and open it from the new icon. Receipts added in Safari stay in Safari.</div>`;
  return h;
}

// Gentle backup reminder: no backup yet, or changes since a backup at least 2 weeks old. "Later" hides it for a week.
function backupNote() {
  const st = DB.data.settings, rs = DB.data.receipts, today = todayISO();
  if (!rs.length || (st.backupSnooze && st.backupSnooze > today)) return "";
  const last = st.lastBackup;
  const newest = rs.reduce((m, r) => ((r.updated || r.created || "") > m ? (r.updated || r.created) : m), "");
  if (last && !(newest > last && dayDiff(last, today) >= 14)) return "";
  const why = IS_ANDROID
    ? "A backup keeps your TDYs, card checks and statements too, and restores on a new phone."
    : "Your receipts live only in this app. Deleting its Home Screen icon erases them, and a new phone starts empty.";
  return `<div class="note warn backup-nudge"><b>${last ? `Last backup ${esc(fmtDate(last, true))}.` : "No backup yet."}</b> ${why}
    <div class="flex" style="margin-top:10px"><button class="btn small grow" data-act="backupLater">Later</button><button class="btn small primary grow" data-act="backup">Back up now</button></div></div>`;
}

function tripSheet(trip) {
  const t = trip || { name: "", start: todayISO(), end: addDays(todayISO(), 7), currency: "USD" };
  openSheet(`<h2>${trip ? "Edit TDY" : "New TDY"}</h2>
    <label class="f"><span>Name</span><input class="in" id="tName" value="${esc(t.name)}" placeholder="Ramstein, Jul 2026" maxlength="60"></label>
    <div class="two"><label class="f"><span>Start</span><input class="in" type="date" id="tStart" value="${esc(t.start)}"></label>
    <label class="f"><span>End</span><input class="in" type="date" id="tEnd" value="${esc(t.end)}"></label></div>
    <label class="f"><span>Usual currency on this TDY</span><select class="in" id="tCur">${CURRENCIES.map(c => `<option ${c === (t.currency || "USD") ? "selected" : ""}>${c}</option>`).join("")}</select></label>
    <div class="hint">New receipts start in this currency. You can change it on any receipt.</div>
    <p id="tErr" class="hint" style="color:var(--bad)"></p>
    <div class="flex">${trip ? `<button class="btn danger" data-s="del">${IC.trash}</button>` : ""}<button class="btn grow" data-s="cancel">Cancel</button><button class="btn primary grow" data-s="save">Save</button></div>`,
  a => {
    if (a === "cancel") return closeSheet();
    if (a === "del") return confirmDeleteTrip(trip);
    if (a !== "save") return;
    const name = $("#tName").value.trim(), start = $("#tStart").value, end = $("#tEnd").value;
    if (!name) { $("#tErr").textContent = "Enter a name for this TDY."; return; }
    if (!validISO(start) || !validISO(end)) { $("#tErr").textContent = "Enter both dates."; return; }
    if (end < start) { $("#tErr").textContent = "The end date is before the start date."; return; }
    if (trip) Object.assign(trip, { name, start, end, currency: $("#tCur").value });
    else {
      const nt = { id: uid(), name, start, end, currency: $("#tCur").value, created: todayISO(), include: [], exclude: [], links: {}, unlinks: {}, covered: {} };
      DB.data.trips.push(nt);
      DB.save(); closeSheet(); go({ v: "trip", id: nt.id, tab: "receipts" }); return;
    }
    DB.save(); closeSheet(); render();
  });
  if (!trip) setTimeout(() => $("#tName") && $("#tName").focus(), 50);
}

function confirmDeleteTrip(trip) {
  const n = DB.tripReceipts(trip.id).length;
  confirmSheet(`Delete ${trip.name}?`, `This removes the TDY and its ${n} receipt${n === 1 ? "" : "s"} from the app. PDF copies already saved in Documents/TDY Receipts stay on your phone.`, "Delete", () => {
    DB.tripReceipts(trip.id).forEach(r => { Store.remove(`receipts/${r.id}`); });
    DB.data.receipts = DB.data.receipts.filter(r => r.tripId !== trip.id);
    DB.data.trips = DB.data.trips.filter(t => t.id !== trip.id);
    Store.remove(`trips/${trip.id}`);
    DB.save();
    nav.stack = [{ v: "home" }];
    render(true);
    toast("TDY deleted");
  }, true);
}

/* ---------- Trip ---------- */
const thumbCache = {};
function thumbURL(r) {
  if (!r.thumb) return "";
  const k = r.id + ":" + r.thumb;
  if (k in thumbCache) return thumbCache[k];
  if (Store.readB64Sync) { const b = Store.readB64Sync(rpath(r, r.thumb)); return (thumbCache[k] = b ? "data:image/jpeg;base64," + b : ""); }
  thumbCache[k] = "";
  Store.readB64(rpath(r, r.thumb)).then(b => {
    if (!b) return;
    thumbCache[k] = "data:image/jpeg;base64," + b;
    document.querySelectorAll(`[data-thumb="${r.id}"]`).forEach(el => { el.style.backgroundImage = `url('${thumbCache[k]}')`; el.innerHTML = el.classList.contains("page") ? el.innerHTML : ""; });
  });
  return "";
}

function viewTrip(v) {
  const t = DB.trip(v.id);
  if (!t) { nav.stack = [{ v: "home" }]; return viewHome(); }
  const rs = DB.tripReceipts(t.id).slice().sort((a, b) => ((a.date || "9") < (b.date || "9") ? -1 : 1));
  let h = topBar(t.name, fmtRange(t.start, t.end), backBtn, `<button class="ib" data-act="tripMenu" aria-label="More">${IC.more}</button>`);
  h += `<div class="wrap"><div class="tabs"><button class="${v.tab !== "card" ? "on" : ""}" data-act="tab" data-tab="receipts">Receipts (${rs.filter(r => !catOf(r.category).doc).length})</button><button class="${v.tab === "card" ? "on" : ""}" data-act="tab" data-tab="card">Card check</button></div>`;
  h += tipHTML(v.tab === "card" ? "card" : "receipts");
  h += v.tab === "card" ? viewCardCheck(t) : viewReceiptList(t, rs);
  h += `</div><button class="btn primary fab" data-act="addReceipt">${IC.camera} Add receipt</button>`;
  return h;
}
function afterTrip() {}

function viewReceiptList(t, all) {
  if (!all.length) return `<div class="empty"><h2>No receipts yet</h2><p>Tap Add receipt to take a photo, or pick a screenshot or PDF. Memos go here too: pick the Memo type.</p></div>`;
  const rs = all.filter(r => !catOf(r.category).doc), docs = all.filter(r => catOf(r.category).doc);
  const st = receiptStatuses(t);
  let total = 0, est = false;
  let h = `<div class="list">`;
  rs.forEach(r => {
    const off = st.official[r.id];
    const usd = receiptUSD(r, off);
    const foreign = r.currency && r.currency !== "USD";
    if (usd != null) total += usd;
    if (foreign && !off) est = true;
    const badges = [];
    if (isDraft(r)) badges.push(`<span class="badge b-warn">Missing info</span>`);
    if (st.map[r.id] === "ok") badges.push(`<span class="badge b-ok">On card</span>`);
    else if (st.map[r.id] === "warn") badges.push(`<span class="badge b-warn">Check match</span>`);
    if (foreign) badges.push(off ? `<span class="badge b-ok">Official USD</span>` : `<span class="badge b-off">Est. USD</span>`);
    const dates = catOf(r.category).two ? fmtRange(r.date, r.endDate) : fmtDate(r.date, true);
    const tu = thumbURL(r);
    h += `<button class="row" data-act="openReceipt" data-id="${r.id}">
      <div class="thumb" data-thumb="${r.id}" style="${tu ? `background-image:url('${tu}')` : ""}">${tu ? "" : IC.file}</div>
      <div class="main"><div class="t">${esc(r.vendor || catOf(r.category).label)}</div>
      <div class="s">${esc(catOf(r.category).label)}${dates ? " · " + esc(dates) : ""}</div>
      ${badges.length ? `<div class="flex" style="gap:6px;margin-top:5px;flex-wrap:wrap">${badges.join("")}</div>` : ""}</div>
      <div class="amt">${esc(fmtMoney(r.amount, r.currency) || "-")}${foreign && usd != null ? `<small>${off ? "" : "~"}${esc(fmtMoney(usd, "USD"))}</small>` : ""}</div></button>`;
  });
  h += `</div>${rs.length ? `<p class="muted" style="font-size:14px;margin-top:14px">${rs.length} receipt${rs.length === 1 ? "" : "s"} · ${est ? "about " : ""}${fmtMoney(total, "USD")} total</p>` : ""}`;
  if (docs.length) {
    h += `<div class="section">Memos and documents</div><div class="list">`;
    docs.forEach(r => {
      const tu = thumbURL(r);
      h += `<button class="row" data-act="openReceipt" data-id="${r.id}"><div class="thumb" data-thumb="${r.id}" style="${tu ? `background-image:url('${tu}')` : ""}">${tu ? "" : IC.doc}</div>
        <div class="main"><div class="t">${esc(r.vendor || "Untitled memo")}</div><div class="s">${esc([fmtDate(r.date, true), r.notes].filter(Boolean).join(" · ") || "Memo")}</div></div></button>`;
    });
    h += `</div>`;
  }
  return h;
}

function cleanDesc(d) {
  let s = String(d || "").replace(/\b\d{5,}\b/g, " ").replace(/\s+/g, " ").trim();
  for (let i = 0; i < 3; i++) s = s.replace(/\s+[A-Z]{2}$/, "");
  return s;
}
function vendorFromDesc(d) { return cleanDesc(d).replace(/\s+(APO|FPO|DPO)\b.*$/, "").replace(/\d{6,}.*$/, "").trim().slice(0, 30); }

function txnRow(g, t) {
  const c = g.charge;
  const subs = [];
  if (g.credits.length || g.fees.length) subs.push(`Charged ${fmtCents(g.gross)}`);
  g.fees.forEach(f => subs.push(`+ ${fmtCents(f.amount)} ${/CROSS BORDER/i.test(f.desc) ? "cross border fee" : "fee"}`));
  g.credits.forEach(cr => subs.push(`- ${fmtCents(cr.amount)} refund on ${fmtDate(cr.transDate)}`));
  let detail = "";
  if (g.receipts.length) detail = g.receipts.map(r => `${esc(r.vendor || catOf(r.category).label)} ${esc(fmtMoney(r.amount, r.currency))}`).join(", ");
  else if (g.suggest) detail = `Looks like: ${esc(g.suggest.vendor || catOf(g.suggest.category).label)} ${esc(fmtMoney(g.suggest.amount, g.suggest.currency))}`;
  else if (t.covered[g.id]) detail = "";
  const cls = { ok: "b-ok", bad: "b-bad", warn: "b-warn", off: "b-off" }[g.status];
  return `<button class="txn st-${g.status}" data-act="txn" data-id="${esc(g.id)}"><div class="bar"></div><div class="body">
    <div class="l1"><span class="d">${esc(cleanDesc(c.desc))}</span><span>${g.standalone === "credit" ? "-" : ""}${fmtCents(Math.abs(g.net))}</span></div>
    <div class="l2"><span>${fmtDate(g.date, true)} · ${esc(g.standalone === "fee" ? "Fee" : catOf(g.category).label)}</span>${c.foreignAmount ? `<span>${esc(fmtMoney(c.foreignAmount, c.foreignCurrency || "USD"))}</span>` : ""}</div>
    ${subs.length ? `<div class="sub">${subs.map(esc).join("<br>")}</div>` : ""}
    <div class="l3"><span class="badge ${cls}">${esc(g.label)}</span>${detail ? `<span class="muted" style="font-size:13px">${detail}</span>` : ""}</div>
  </div></button>`;
}

function viewCardCheck(t) {
  if (!DB.data.statements.length) {
    return `<div class="empty"><h2>Check every card charge</h2><p>Import your Citi statement PDF. Each charge on this TDY turns green when a receipt covers it and red when DTS needs one you don't have.</p>
      <button class="btn primary" data-act="importStmt">${IC.upload} Import statement</button>
      <p class="hint" style="margin-top:14px">In CitiManager: Statements, pick the month, then Download as PDF. The statement is read on your phone. Only the charges are kept, not your name, address or account number.</p></div>`;
  }
  const cc = cardCheck(t);
  let h = "";
  const big = cc.counts.bad ? `<span style="color:var(--bad)">${cc.counts.bad} missing receipt${cc.counts.bad === 1 ? "" : "s"}</span>`
    : cc.counts.warn ? `<span style="color:var(--warn)">${cc.counts.warn} match${cc.counts.warn === 1 ? "" : "es"} to check</span>`
      : cc.groups.length ? `<span style="color:var(--ok)">${IC.check.replace("<svg", '<svg style="width:22px;height:22px"')} All required receipts covered</span>` : `<span class="muted">No card charges in these dates</span>`;
  const rTotal = DB.tripReceipts(t.id).reduce((a, r) => a + (receiptUSD(r, cc.official[r.id]) || 0), 0);
  h += `<div class="card sum"><div class="big">${big}</div><div class="metrics">
    <div class="metric"><b>${fmtCents(cc.cardNet)}</b><span>Card charges</span></div>
    <div class="metric"><b>${cc.counts.covered} of ${cc.counts.required}</b><span>Required covered</span></div>
    <div class="metric"><b>${fmtMoney(rTotal, "USD")}</b><span>Receipts</span></div></div></div>`;
  if (!cc.statementsCoverTrip) h += `<div class="note warn">Your newest statement closes ${fmtDate(cc.newestClosing, true)}. Charges after that show up when you import the next one.</div>`;
  h += `<div class="legend"><span class="badge b-ok">Covered</span><span class="badge b-bad">Missing</span><span class="badge b-warn">Check</span><span class="badge b-off">Not needed</span></div>`;
  if (cc.groups.length) h += `<div class="list">${cc.groups.map(g => txnRow(g, t)).join("")}</div>`;
  if (cc.notOnCard.length) {
    h += `<div class="section">Receipts not found on the card</div><div class="list">`;
    cc.notOnCard.forEach(r => { h += `<button class="row" data-act="openReceipt" data-id="${r.id}"><div class="main"><div class="t">${esc(r.vendor || catOf(r.category).label)}</div><div class="s">${esc(fmtDate(r.date, true))} · ${esc(catOf(r.category).label)}</div></div><div class="amt">${esc(fmtMoney(r.amount, r.currency))}</div></button>`; });
    h += `</div><p class="hint">Not posted yet, paid another way, or the amount differs. Open one and set Paid with, or link it from a charge.</p>`;
  }
  if (cc.paidOther.length) {
    h += `<div class="section">Paid with cash or a personal card</div><div class="list">`;
    cc.paidOther.forEach(r => { h += `<button class="row" data-act="openReceipt" data-id="${r.id}"><div class="main"><div class="t">${esc(r.vendor || catOf(r.category).label)}</div><div class="s">${esc(fmtDate(r.date, true))} · ${r.payment === "cash" ? "Cash" : "Personal card"}</div></div><div class="amt">${esc(fmtMoney(r.amount, r.currency))}</div></button>`; });
    h += `</div>`;
  }
  if (cc.nearby.length) {
    h += `<details class="more"><summary>Charges just outside these dates (${cc.nearby.length})</summary><div class="list">`;
    cc.nearby.forEach(g => {
      h += `<div class="row"><div class="main"><div class="t">${esc(cleanDesc(g.charge.desc))}</div><div class="s">${fmtDate(g.date, true)} · ${fmtCents(g.net)}</div></div>
        <button class="btn small" data-act="includeTxn" data-id="${esc(g.id)}">${IC.plus} Add</button></div>`;
    });
    h += `</div><p class="hint">Bought your flight or room early? Add that charge to this TDY.</p></details>`;
  }
  h += `<div class="flex mt"><button class="btn small" data-act="importStmt">${IC.upload} Import another statement</button></div>`;
  return h;
}

function txnSheet(t, gid) {
  const cc = cardCheck(t);
  const g = cc.groups.find(x => x.id === gid) || cc.nearby.find(x => x.id === gid);
  if (!g) return;
  const c = g.charge;
  const kv = (k, v) => v ? `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>` : "";
  let h = `<h2>${esc(cleanDesc(c.desc))}</h2><div>`;
  h += kv("Charge date", fmtDate(c.transDate, true)) + kv("Posted", fmtDate(c.postDate, true)) + kv("Type", g.standalone === "fee" ? "Fee" : catOf(g.category).label);
  h += kv("Amount", fmtCents(c.amount));
  if (c.foreignAmount) {
    h += kv("Foreign amount", fmtMoney(c.foreignAmount, c.foreignCurrency || "USD"));
    if (c.rate) h += kv("Citi rate", `1 ${c.foreignCurrency || ""} = ${(1 / c.rate).toFixed(4)} USD`);
  }
  g.fees.forEach(f => { h += kv("Cross border fee", fmtCents(f.amount)); });
  g.credits.forEach(cr => { h += kv(`Refund ${fmtDate(cr.transDate)}`, "-" + fmtCents(cr.amount)); });
  if (g.fees.length || g.credits.length) h += kv("Net", fmtCents(g.net));
  h += kv("Check-in", c.checkIn ? fmtDate(c.checkIn, true) : "") + kv("Route", c.route || "");
  h += `</div><div class="mt">`;
  if (g.receipts.length) {
    g.receipts.forEach(r => { h += `<button class="opt" data-s="open" data-id="${r.id}">${IC.receipt}<span>${esc(r.vendor || catOf(r.category).label)} ${esc(fmtMoney(r.amount, r.currency))}<small>${esc(r.fileName || "")}</small></span></button>`; });
    if (g.how !== "split") h += `<button class="opt" data-s="unlink">${IC.x}<span>Not the right receipt<small>Unlink it from this charge</small></span></button>`;
  } else if (g.suggest) {
    h += `<button class="opt" data-s="confirm">${IC.check}<span>Yes, it's ${esc(g.suggest.vendor || catOf(g.suggest.category).label)} ${esc(fmtMoney(g.suggest.amount, g.suggest.currency))}<small>Confirm this match</small></span></button>`;
    h += `<button class="opt" data-s="reject">${IC.x}<span>Not this receipt</span></button>`;
  }
  if (!g.receipts.length && !g.standalone) {
    h += `<button class="opt" data-s="add">${IC.camera}<span>Add the receipt for this charge<small>Type, amount and dates fill in for you</small></span></button>`;
    h += `<button class="opt" data-s="pick">${IC.link}<span>Link a receipt you already added</span></button>`;
    if (t.covered[g.id] != null) h += `<button class="opt" data-s="uncover">${IC.x}<span>Remove the covered mark</span></button>`;
    else h += `<button class="opt" data-s="cover">${IC.check}<span>Mark as covered<small>For example, a statement in lieu of receipt</small></span></button>`;
  }
  h += g.included ? `<button class="opt" data-s="exclude">${IC.trash}<span>Not part of this TDY</span></button>` : `<button class="opt" data-s="include">${IC.plus}<span>Add to this TDY</span></button>`;
  h += `</div>`;
  openSheet(h, (a, el) => {
    const save = () => { DB.save(); closeSheet(); render(); };
    if (a === "open") { closeSheet(); openReceipt(el.dataset.id); }
    else if (a === "unlink") { g.receipts.forEach(r => { t.unlinks[g.id] = r.id; }); delete t.links[g.id]; save(); }
    else if (a === "confirm") { t.links[g.id] = g.suggest.id; delete t.unlinks[g.id]; save(); }
    else if (a === "reject") { t.unlinks[g.id] = g.suggest.id; save(); }
    else if (a === "add") { closeSheet(); startAdd({ fromCharge: g }); }
    else if (a === "pick") pickReceiptSheet(t, g);
    else if (a === "cover") coverSheet(t, g);
    else if (a === "uncover") { delete t.covered[g.id]; save(); }
    else if (a === "exclude") { t.exclude.push(g.id); t.include = t.include.filter(x => x !== g.id); save(); }
    else if (a === "include") { t.exclude = t.exclude.filter(x => x !== g.id); if (!t.include.includes(g.id)) t.include.push(g.id); save(); }
  });
}

function pickReceiptSheet(t, g) {
  const rs = DB.tripReceipts(t.id).filter(r => !catOf(r.category).doc).sort((a, b) => Math.abs((receiptUSD(a) || 0) * 100 - g.net) - Math.abs((receiptUSD(b) || 0) * 100 - g.net));
  let h = `<h2>Link a receipt to ${esc(fmtCents(g.net))}</h2>`;
  if (!rs.length) h += `<p class="muted">No receipts on this TDY yet.</p>`;
  rs.forEach(r => { h += `<button class="opt" data-s="r" data-id="${r.id}">${IC.receipt}<span>${esc(r.vendor || catOf(r.category).label)} ${esc(fmtMoney(r.amount, r.currency))}<small>${esc(fmtDate(r.date, true))} · ${esc(catOf(r.category).label)}</small></span></button>`; });
  openSheet(h, (a, el) => {
    if (a !== "r") return;
    Object.keys(t.links).forEach(k => { if (t.links[k] === el.dataset.id) delete t.links[k]; });
    t.links[g.id] = el.dataset.id;
    if (t.unlinks[g.id] === el.dataset.id) delete t.unlinks[g.id];
    if (!t.include.includes(g.id) && !g.included) t.include.push(g.id);
    DB.save(); closeSheet(); render();
  });
}

function coverSheet(t, g) {
  openSheet(`<h2>Mark as covered</h2><label class="f"><span>Note</span><input class="in" id="covNote" value="Statement in lieu of receipt" maxlength="80"></label>
    <p class="hint">DFAS has a Statement in Lieu of Actual Receipts form for lost receipts.</p>
    <div class="flex mt"><button class="btn grow" data-s="no">Cancel</button><button class="btn primary grow" data-s="ok">Save</button></div>`,
  a => { if (a === "ok") { t.covered[g.id] = $("#covNote").value.trim(); DB.save(); } closeSheet(); render(); });
}

function tripMenu(t) {
  openSheet(`<h2>${esc(t.name)}</h2>
    <button class="opt" data-s="packet">${IC.doc}<span>Make DTS packet<small>One PDF: summary, card check and every receipt</small></span></button>
    <button class="opt" data-s="send">${IC.share}<span>Send every receipt<small>Each PDF as its own file, date first, in date order. Pick your email app to get them all in one email for DTS.</small></span></button>
    ${IS_ANDROID ? "" : `<button class="opt" data-s="pdfs">${IC.save}<span>Save this TDY's PDFs<small>One .zip of every receipt and memo, ready for Files</small></span></button>`}
    <button class="opt" data-s="stmt">${IC.upload}<span>Import Citi statement</span></button>
    <button class="opt" data-s="edit">${IC.edit}<span>Edit TDY name and dates</span></button>`,
  a => {
    if (a === "packet") { closeSheet(); makePacket(t); }
    else if (a === "pdfs") { closeSheet(); saveTripPdfs(t); }
    else if (a === "send") { closeSheet(); sendTripReceipts(t); }
    else if (a === "stmt") { closeSheet(); $("#stmtIn").click(); }
    else if (a === "edit") tripSheet(t);
  });
}

async function makePacket(t) {
  if (!DB.tripReceipts(t.id).length) return toast("Add receipts first.");
  busy(true, "Making the packet…");
  await nextFrame();
  try {
    const b64 = await buildTripPacket(t);
    const path = `trips/${t.id}/packet.pdf`;
    await Store.writeB64(path, b64);
    const name = `${nameToken(t.name, "TDY").t}_DTS-PACKET_${todayISO()}.pdf`;
    const ex = Plat.exportToDocuments(path, folderName(t), name, "application/pdf", t.packetUri || "");
    if (ex.ok) { t.packetUri = ex.uri; DB.save(); }
    busy(false);
    openSheet(`<h2>DTS packet ready</h2><p class="muted" style="margin-top:0">${esc(name)}${ex.ok ? `<br>Saved to ${esc(ex.where || "Documents/TDY Receipts")}` : ""}</p>
      <button class="btn primary block" data-s="share">${IC.share} Share or save</button>`,
    a => { if (a === "share") Plat.share({ path, name, mime: "application/pdf", b64 }); });
  } catch (e) {
    busy(false);
    toast("Couldn't make the packet: " + e.message, 4000);
  }
}

/* ---------- Adding receipts ---------- */
let pickTarget = null;   // what the next chosen file is for
function startAdd(opts) {
  openSheet(`<h2>${opts && opts.addPage ? "Add a page" : "Add a receipt or memo"}</h2>
    <button class="opt" data-s="cam">${IC.camera}<span>Take a photo</span></button>
    <button class="opt" data-s="file">${IC.image}<span>Choose a picture, screenshot or PDF</span></button>`,
  a => {
    closeSheet();
    pickTarget = opts || {};
    if (a === "cam") $("#camIn").click();
    else if (a === "file") $("#fileIn").click();
  });
}

async function onPicked(file) {
  const target = pickTarget || {};
  pickTarget = null;
  if (!file) return;
  const isPdf = /pdf/i.test(file.type) || /\.pdf$/i.test(file.name || "");
  try {
    if (!target.addPage) {
      const v = cur();
      Form.start(DB.trip(v.id), target.fromCharge);
      go({ v: "receipt", id: Form.r.id, isNew: true });
    }
    if (isPdf) await Form.addPdf(file);
    else {
      busy(true, "Opening the picture…");
      const canvas = await fileToCanvas(file);
      busy(false);
      const out = await Crop.open(canvas);
      if (!out) { if (!target.addPage && !Form.r.pages.length && !Form.r.srcPdf) { Form.dirty = false; goBack(); } return; }
      await Form.addImage(out);
    }
  } catch (e) {
    busy(false);
    toast(e.message || "Couldn't open that file.", 4000);
  }
}
$("#camIn").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; onPicked(f); });
$("#fileIn").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; onPicked(f); });

async function fileToCanvas(file) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch (e) {
    try { src = await createImageBitmap(file); }
    catch (e2) {
      const u = URL.createObjectURL(file);
      src = new Image(); src.src = u;
      try { await src.decode(); } catch (e3) { throw new Error("That picture couldn't be opened."); }
    }
  }
  const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
  const k = Math.min(1, 2600 / Math.max(w0, h0));
  const c = document.createElement("canvas");
  c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
  return c;
}

function canvasThumb(c, w) {
  const k = (w || 240) / c.width;
  const t = document.createElement("canvas");
  t.width = Math.round(c.width * k); t.height = Math.round(c.height * k);
  const x = t.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, t.width, t.height);
  x.drawImage(c, 0, 0, t.width, t.height);
  return t.toDataURL("image/jpeg", 0.72);
}

async function pdfPageCanvas(pdf, n, scale) {
  const page = await pdf.getPage(n);
  const vp = page.getViewport({ scale });
  const c = document.createElement("canvas");
  c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: x, viewport: vp }).promise;
  return c;
}
async function pdfOcrCanvas(pdf, n) {
  const page = await pdf.getPage(n);
  const w = page.getViewport({ scale: 1 }).width;
  return pdfPageCanvas(pdf, n, Math.max(1.5, Math.min(4, 2400 / w)));
}
/* Text of each page of a PDF that has real text (not a scan). */
async function pdfTexts(pdf, maxPages) {
  const out = [];
  for (let p = 1; p <= Math.min(pdf.numPages, maxPages || 3); p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    out.push(Statement.clusterRows(tc.items.map(i => ({ str: i.str, x: i.transform[4], y: i.transform[5] }))).map(r => r.text).join("\n"));
  }
  return out;
}
/* Every page of a PDF as text: its own text when it has some, otherwise read like a picture. */
async function readPdfPages(pdf, onPage) {
  const t = await pdfTexts(pdf, 25);
  if (t.join("").replace(/\s/g, "").length > 30 * Math.min(pdf.numPages, 25)) return t;
  return OCR.readPagesList(pdf.numPages, p => pdfOcrCanvas(pdf, p), onPage);
}

/* ---------- Crop and straighten ---------- */
const Crop = {
  active: false,
  open(canvas) {
    return new Promise(resolve => {
      this.active = true; this.resolve = resolve; this.src = canvas; this.enhance = true;
      this.resetCorners();
      const el = document.createElement("div");
      el.className = "crop"; el.id = "crop";
      el.innerHTML = `<div class="hd"><button class="ib" data-c="cancel" aria-label="Cancel" style="color:#fff">${IC.x}</button><b>Adjust</b>
        <button class="ib" data-c="rotate" aria-label="Rotate" style="color:#fff">${IC.rotate}</button></div>
        <div class="tip">Drag the corners to the edges of the receipt</div>
        <div class="stage"><canvas></canvas><svg class="ov"></svg></div>
        <div class="bar"><button class="btn small" data-c="full">Whole picture</button><button class="btn small" data-c="enh">Enhance: on</button><button class="btn small primary" data-c="use">${IC.check} Use</button></div>`;
      document.body.appendChild(el);
      this.el = el;
      el.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) this.act(b.dataset.c, b); });
      this.layout();
      this.onResize = () => this.layout();
      window.addEventListener("resize", this.onResize);
    });
  },
  resetCorners() { const w = this.src.width, h = this.src.height; this.pts = [[0, 0], [w, 0], [w, h], [0, h]]; },
  layout() {
    const stage = this.el.querySelector(".stage");
    const W = stage.clientWidth, H = stage.clientHeight, pad = 22;
    const k = Math.min((W - 2 * pad) / this.src.width, (H - 2 * pad) / this.src.height);
    this.k = k; this.ox = (W - this.src.width * k) / 2; this.oy = (H - this.src.height * k) / 2;
    const cv = stage.querySelector("canvas");
    cv.width = Math.round(this.src.width * k); cv.height = Math.round(this.src.height * k);
    cv.style.left = this.ox + "px"; cv.style.top = this.oy + "px";
    cv.style.filter = this.enhance ? "grayscale(1) contrast(1.25)" : "none";
    cv.getContext("2d").drawImage(this.src, 0, 0, cv.width, cv.height);
    const svg = stage.querySelector("svg");
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    this.draw();
    if (!this.bound) {
      this.bound = true;
      svg.addEventListener("pointerdown", e => {
        const p = this.toImg(e);
        let best = -1, bd = 1e9;
        this.pts.forEach((q, i) => { const d = Math.hypot((q[0] - p[0]) * this.k, (q[1] - p[1]) * this.k); if (d < bd) { bd = d; best = i; } });
        if (bd < 60) { this.drag = best; svg.setPointerCapture(e.pointerId); e.preventDefault(); }
      });
      svg.addEventListener("pointermove", e => {
        if (this.drag == null) return;
        const p = this.toImg(e);
        this.pts[this.drag] = [Math.max(0, Math.min(this.src.width, p[0])), Math.max(0, Math.min(this.src.height, p[1]))];
        this.draw();
      });
      const up = () => { this.drag = null; };
      svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
    }
  },
  toImg(e) { const r = this.el.querySelector(".stage").getBoundingClientRect(); return [(e.clientX - r.left - this.ox) / this.k, (e.clientY - r.top - this.oy) / this.k]; },
  draw() {
    const svg = this.el.querySelector(".stage svg");
    const P = this.pts.map(([x, y]) => [x * this.k + this.ox, y * this.k + this.oy]);
    const W = svg.getAttribute("width"), H = svg.getAttribute("height");
    const poly = P.map(p => p.join(",")).join(" ");
    svg.innerHTML = `<path d="M0 0H${W}V${H}H0Z M${P.map(p => p.join(" ")).join(" L")}Z" fill="rgba(0,0,0,.55)" fill-rule="evenodd"/>
      <polygon points="${poly}" fill="none" stroke="#86c7ae" stroke-width="2.5"/>
      ${P.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="13" fill="rgba(134,199,174,.35)" stroke="#86c7ae" stroke-width="3"/>`).join("")}`;
  },
  act(a, b) {
    if (a === "cancel") return this.finish(null);
    if (a === "full") { this.resetCorners(); this.draw(); }
    if (a === "enh") { this.enhance = !this.enhance; b.textContent = "Enhance: " + (this.enhance ? "on" : "off"); this.layout(); }
    if (a === "rotate") {
      const s = this.src, c = document.createElement("canvas");
      c.width = s.height; c.height = s.width;
      const x = c.getContext("2d"); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(s, 0, 0);
      this.src = c; this.resetCorners(); this.layout();
    }
    if (a === "use") {
      busy(true, "Straightening…");
      setTimeout(() => {
        try { const out = warp(this.src, this.pts, this.enhance); busy(false); this.finish(out); }
        catch (e) { busy(false); toast("Couldn't process the picture."); }
      }, 30);
    }
  },
  finish(result) {
    if (!this.active) return;
    this.active = false;
    window.removeEventListener("resize", this.onResize);
    if (this.el) this.el.remove();
    this.el = null; this.bound = false;
    const r = this.resolve; this.resolve = null;
    if (r) r(result);
  }
};

function solveHomography(src) { // maps output (u,v) in [0,W]x[0,H] to source points
  const [W, H] = [1, 1];
  const dst = [[0, 0], [W, 0], [W, H], [0, H]];
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = dst[i], [x, y] = src[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  return b.map((v, i) => v / A[i][i]);
}

function warp(src, pts, enhance) {
  const full = pts[0][0] < 2 && pts[0][1] < 2 && pts[1][0] > src.width - 2 && pts[2][1] > src.height - 2 && pts[3][0] < 2 && pts[1][1] < 2 && pts[2][0] > src.width - 2 && pts[3][1] > src.height - 2;
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let W = Math.round(Math.max(d(pts[0], pts[1]), d(pts[3], pts[2])));
  let H = Math.round(Math.max(d(pts[0], pts[3]), d(pts[1], pts[2])));
  if (full) { W = src.width; H = src.height; }
  const k = Math.min(1, 2200 / Math.max(W, H));
  W = Math.max(50, Math.round(W * k)); H = Math.max(50, Math.round(H * k));
  const out = document.createElement("canvas");
  out.width = W; out.height = H;
  const ox = out.getContext("2d", { willReadFrequently: true });
  if (full) ox.drawImage(src, 0, 0, W, H);
  else {
    const sx = src.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, src.width, src.height);
    const S = sx.data, sw = src.width, sh = src.height;
    const o = ox.createImageData(W, H), O = o.data;
    const h = solveHomography(pts);
    for (let y = 0; y < H; y++) {
      const v = (y + 0.5) / H;
      for (let x = 0; x < W; x++) {
        const u = (x + 0.5) / W;
        const den = h[6] * u + h[7] * v + 1;
        let fx = (h[0] * u + h[1] * v + h[2]) / den - 0.5, fy = (h[3] * u + h[4] * v + h[5]) / den - 0.5;
        if (fx < 0) fx = 0; if (fy < 0) fy = 0; if (fx > sw - 1.001) fx = sw - 1.001; if (fy > sh - 1.001) fy = sh - 1.001;
        const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0;
        const i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4;
        const oi = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) {
          O[oi + c] = (S[i00 + c] * (1 - ax) + S[i10 + c] * ax) * (1 - ay) + (S[i01 + c] * (1 - ax) + S[i11 + c] * ax) * ay;
        }
        O[oi + 3] = 255;
      }
    }
    ox.putImageData(o, 0, 0);
  }
  if (enhance) {
    const im = ox.getImageData(0, 0, W, H), D = im.data, hist = new Uint32Array(256);
    for (let i = 0; i < D.length; i += 4) { const g = (D[i] * 299 + D[i + 1] * 587 + D[i + 2] * 114) / 1000 | 0; D[i] = g; hist[g]++; }
    const n = D.length / 4; let lo = 0, hi = 255, acc = 0;
    for (; lo < 255; lo++) { acc += hist[lo]; if (acc > n * 0.01) break; }
    acc = 0; for (; hi > 0; hi--) { acc += hist[hi]; if (acc > n * 0.05) break; }
    const span = Math.max(1, hi - lo);
    for (let i = 0; i < D.length; i += 4) { let g = (D[i] - lo) * 255 / span; g = g < 0 ? 0 : g > 255 ? 255 : g; D[i] = D[i + 1] = D[i + 2] = g; }
    ox.putImageData(im, 0, 0);
  }
  return out;
}

/* ---------- Receipt form ---------- */
const Form = {
  r: null, dirty: false, newFiles: [], touched: {}, ocr: {}, ocrState: "",
  start(trip, charge) {
    const id = uid();
    this.r = { id, tripId: trip.id, category: null, vendor: "", date: "", endDate: "", route: "", amount: null, currency: trip.currency || "USD", rate: null, rateSource: null, payment: "gtcc", notes: "", pages: [], srcPdf: null, srcPdfPages: 0, thumb: null };
    this.isNew = true; this.dirty = false; this.newFiles = []; this.removed = []; this.touched = {}; this.ocr = {}; this.ocrState = ""; this.ocrText = ""; this.pageTexts = []; this.ocrInvoices = 0; this.suggest = null; this.ocrMsg = ""; this.ocrChain = null; this.linkTo = null;
    if (charge) {
      const c = charge.charge;
      Object.assign(this.r, { category: charge.category === "other" && /LODG|INN|HOTEL/i.test(c.desc) ? "lodging" : charge.category, vendor: vendorFromDesc(c.desc) });
      if (c.foreignAmount && c.foreignCurrency) Object.assign(this.r, { amount: c.foreignAmount, currency: c.foreignCurrency });
      else Object.assign(this.r, { amount: charge.net / 100, currency: "USD" });
      this.r.date = c.checkIn || c.departure || c.transDate;
      if (catOf(this.r.category).two && c.checkIn) this.r.endDate = c.transDate > c.checkIn ? c.transDate : "";
      if (c.route) this.r.route = c.route;
      ["category", "vendor", "amount", "currency", "date", "endDate", "route"].forEach(k => { if (this.r[k]) this.touched[k] = true; });
      this.linkTo = charge.id;
      this.fromCharge = true;
    }
  },
  edit(r) {
    this.r = JSON.parse(JSON.stringify(r));
    this.isNew = false; this.dirty = false; this.newFiles = []; this.removed = []; this.touched = { category: true, vendor: true, amount: true, currency: true, date: true, endDate: true, route: true }; this.ocr = {}; this.ocrState = ""; this.ocrText = ""; this.pageTexts = []; this.ocrInvoices = 0; this.suggest = null; this.ocrMsg = ""; this.ocrChain = null; this.linkTo = null;
  },
  discardFiles() {
    if (!this.r) return;
    if (this.isNew) Store.remove(`receipts/${this.r.id}`);
    else this.newFiles.forEach(f => Store.remove(rpath(this.r, f)));
    this.newFiles = [];
  },
  trip() { return DB.trip(this.r.tripId); },
  official() {
    if (this.isNew || !DB.data.statements.length) return null;
    return cardCheck(this.trip()).official[this.r.id] || null;
  },

  async addImage(canvas) {
    const r = this.r;
    const f = `p-${uid()}.jpg`;
    const white = document.createElement("canvas");
    white.width = canvas.width; white.height = canvas.height;
    const x = white.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, white.width, white.height); x.drawImage(canvas, 0, 0);
    const b64 = dataUrlB64(white.toDataURL("image/jpeg", 0.85));
    if (!(await Store.writeB64(rpath(r, f), b64))) throw new Error("Couldn't save the picture. Your phone's storage may be full.");
    this.newFiles.push(f);
    r.pages.push({ file: f, w: canvas.width, h: canvas.height });
    thumbCache[r.id + ":pg:" + f] = dataUrlB64(canvasThumb(canvas, 200));
    if (!r.thumb || (!r.srcPdf && r.pages.length === 1)) await this.setThumb(canvas);
    this.dirty = true;
    render();
    if (this.isNew) this.runOcr(() => OCR.readReceipt(canvas));
    else this.readAgain();
  },
  async setThumb(canvas) {
    const tf = `t-${uid()}.jpg`;
    const url = canvasThumb(canvas);
    thumbCache[this.r.id + ":" + tf] = url;
    await Store.writeB64(rpath(this.r, tf), dataUrlB64(url));
    this.newFiles.push(tf);
    if (this.r.thumb && this.r.thumb !== tf) this.removed.push(this.r.thumb);
    this.r.thumb = tf;
  },
  async addPdf(file) {
    busy(true, "Opening the PDF…");
    const bytes = await readFileBytes(file);
    let pdf;
    try { pdf = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise; }
    catch (e) { busy(false); throw new Error("That PDF couldn't be opened. It may be password protected."); }
    const r = this.r;
    let copyable = !r.srcPdf;
    if (copyable) { try { const d = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }); copyable = !d.isEncrypted; } catch (e) { copyable = false; } }
    if (copyable) {
      const f = `src-${uid()}.pdf`;
      if (!(await Store.writeB64(rpath(r, f), bytesToB64(bytes)))) throw new Error("Couldn't save the PDF. Your phone's storage may be full.");
      this.newFiles.push(f);
      r.srcPdf = f; r.srcPdfPages = pdf.numPages;
      const c = await pdfPageCanvas(pdf, 1, 1);
      await this.setThumb(c);
    } else {
      for (let p = 1; p <= Math.min(pdf.numPages, 8); p++) {
        const c = await pdfPageCanvas(pdf, p, 2);
        const f = `p-${uid()}.jpg`;
        await Store.writeB64(rpath(r, f), dataUrlB64(c.toDataURL("image/jpeg", 0.85)));
        this.newFiles.push(f);
        r.pages.push({ file: f, w: c.width, h: c.height });
        if (!r.thumb) await this.setThumb(c);
      }
    }
    this.dirty = true;
    busy(false);
    render();
    if (this.isNew) {
      this.runOcr(() => readPdfPages(pdf, (i, p, n) => this.ocrProgress(n > 1 ? `Reading page ${p} of ${n}…` : "")));
    } else this.readAgain();
  },
  ocrProgress(msg) { this.ocrMsg = msg; this.paintOcr(); },
  /* A saved receipt: read every page again and offer the result instead of overwriting what you typed. */
  readAgain() {
    const r = this.r;
    this.ocrState = "reading"; this.ocrMsg = "Reading every page…"; this.suggest = null; this.paintOcr();
    this.ocrChain = (this.ocrChain || Promise.resolve()).then(async () => {
      try {
        const texts = [];
        if (r.srcPdf) {
          const pdf = await pdfjsLib.getDocument({ data: b64ToBytes(await Store.readB64(rpath(r, r.srcPdf))), isEvalSupported: false }).promise;
          (await readPdfPages(pdf, (i, p, n) => this.ocrProgress(`Reading page ${p} of ${n}…`))).forEach(t => texts.push(t));
        }
        for (let i = 0; i < r.pages.length; i++) {
          if (this.r !== r) return;
          this.ocrProgress(`Reading picture ${i + 1} of ${r.pages.length}…`);
          const b = await Store.readB64(rpath(r, r.pages[i].file));
          if (!b) continue;
          const img = new Image(); img.src = "data:image/jpeg;base64," + b; await img.decode();
          const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0);
          texts.push(await OCR.readReceipt(c));
        }
        if (this.r !== r) return;
        const t = this.trip();
        const g = aggregateGuess(texts, { start: t.start, end: t.end, currency: r.currency });
        this.pageTexts = texts;
        const sug = catOf(r.category).doc ? { vendor: g.title, date: g.docDate || g.date } : { amount: g.amount, currency: g.currency, date: g.date, endDate: catOf(r.category).two ? g.endDate : null };
        Object.keys(sug).forEach(k => { if (sug[k] == null || sug[k] === "" || sug[k] === r[k]) delete sug[k]; });
        this.suggest = Object.keys(sug).length ? Object.assign(sug, { invoices: g.invoices || 0, pages: texts.length }) : null;
        this.ocrState = this.suggest ? "" : "same"; this.ocrMsg = "";
        if (cur().v === "receipt" && Form.r === r) render();
      } catch (e) {
        console.warn("read again", e);
        if (this.r !== r) return;
        this.ocrState = "failed"; this.ocrErr = String((e && e.message) || e).slice(0, 90); this.paintOcr();
      }
    });
  },
  useSuggestion() {
    const r = this.r, sg = this.suggest;
    if (!sg) return;
    ["amount", "currency", "date", "endDate", "vendor"].forEach(k => { if (sg[k] != null) { r[k] = sg[k]; this.touched[k] = true; } });
    if (sg.currency && sg.currency !== "USD") { r.usd = null; if (!r.rate) this.defaultRate(); }
    this.suggest = null; this.dirty = true;
    render();
  },
  /* Reading runs one page at a time; text from every page added so far is used together. */
  runOcr(getText) {
    const r = this.r;
    this.ocrState = "reading"; this.ocrMsg = ""; this.paintOcr();
    this.ocrChain = (this.ocrChain || Promise.resolve()).then(() => this.ocrStep(r, getText));
    return this.ocrChain;
  },
  async ocrStep(r, getText) {
    try {
      const got = await getText();
      if (this.r !== r) return;
      this.pageTexts = (this.pageTexts || []).concat((Array.isArray(got) ? got : [got]).filter(x => x && x.trim()));
      this.ocrText = this.pageTexts.join("\n");
      const t = this.trip();
      const g = aggregateGuess(this.pageTexts, { start: t.start, end: t.end, currency: r.currency });
      this.ocrInvoices = g.invoices || 0;
      const applied = [];
      const set = (k, v) => { if (v != null && v !== "" && !this.touched[k] && r[k] !== v) { r[k] = v; this.ocr[k] = true; applied.push(k); } };
      if (!this.touched.category && g.category && r.category !== g.category && (!r.category || this.ocr.category)) { r.category = g.category; this.ocr.category = true; applied.push("category"); }
      if (catOf(r.category).doc) {
        set("vendor", g.title);
        set("date", g.docDate || g.date);
      } else {
        if (g.currency && !this.touched.currency) set("currency", g.currency);
        set("vendor", g.vendor);
        set("amount", g.amount);
        set("date", g.date);
      }
      if (catOf(r.category).two) set("endDate", g.endDate);
      if (r.category === "airfare") set("route", g.route);
      if (!catOf(r.category).doc && r.currency !== "USD" && !r.rate) this.defaultRate();
      const anyFound = Object.keys(this.ocr).length > 0;
      const guessed = ["vendor", "amount", "date", "category"].some(k => g[k]);
      this.ocrState = anyFound ? "done" : guessed ? "kept" : "none"; this.ocrMsg = "";
      if (cur().v !== "receipt" || Form.r !== r) return;
      const focused = document.activeElement && document.activeElement.closest && document.activeElement.closest("#app [data-f]");
      if (!focused || applied.includes("category") || applied.includes("currency")) render();
      else {
        applied.forEach(k => { const el = document.querySelector(`[data-f="${k}"]`); if (el && el !== focused) el.value = r[k] == null ? "" : r[k]; });
        this.refreshLive(); this.paintOcr();
      }
    } catch (e) {
      console.warn("ocr", e);
      if (this.r !== r) return;
      this.ocrState = Object.keys(this.ocr).length ? "done" : "failed"; this.ocrMsg = "";
      this.ocrErr = String((e && e.message) || e || "").slice(0, 90);
      this.paintOcr();
    }
  },
  paintOcr() {
    const el = $("#ocrLine");
    if (!el) return;
    const s = this.ocrState;
    el.innerHTML = s === "reading" ? `<span class="spin"></span> ${esc(this.ocrMsg || "Reading the receipt…")}` : s === "done" ? `Filled in from the ${catOf(this.r && this.r.category).doc ? "document" : "receipt"}.${this.ocrInvoices > 1 ? ` The total adds up its ${this.ocrInvoices} invoices.` : ""} Check each field.` : s === "kept" ? "Finished reading. Your own entries were kept." : s === "same" ? "Read every page again. It matches what's filled in." : s === "none" ? "Couldn't read much from this one. Fill in the fields." : s === "failed" ? `Couldn't read the text. Fill in the fields.${this.ocrErr ? ` <span class="muted">(${esc(this.ocrErr)})</span>` : ""}` : "";
    el.classList.toggle("hidden", !s);
  },
  defaultRate() {
    const r = this.r, t = this.trip();
    if (!r.currency || r.currency === "USD") { r.rate = null; r.rateSource = null; return; }
    let rate = null;
    const cc = DB.data.statements.length ? cardCheck(t) : null;
    if (cc) Object.keys(cc.official).forEach(id => { const o = cc.official[id], rr = DB.receipt(id); if (rr && rr.currency === r.currency && o.rate) rate = o.rate; });
    if (!rate) DB.tripReceipts(t.id).filter(o => o.id !== r.id && o.currency === r.currency && o.rate > 0).forEach(o => { rate = o.rate; });
    if (rate) { r.rate = Math.round(rate * 1e6) / 1e6; r.rateSource = "trip"; } else { r.rate = null; r.rateSource = null; }
  },

  view() {
    const r = this.r, t = this.trip(), c = catOf(r.category);
    const off = this.official();
    let h = topBar(this.isNew ? (c.doc ? "New memo" : "New receipt") : (r.vendor || c.label), this.isNew ? t.name : "", backBtn,
      this.isNew ? "" : `<button class="ib" data-act="shareReceipt" aria-label="Share">${IC.share}</button><button class="ib" data-act="deleteReceipt" aria-label="Delete">${IC.trash}</button>`);
    h += `<div class="wrap">`;
    if (!c.doc) h += tipHTML("receipt");
    // pages
    h += `<div class="pages">`;
    if (r.srcPdf) h += `<div class="page" data-act="viewPages" data-thumb="${r.id}" style="background-image:url('${thumbFor(r)}')"><span class="pdfl">PDF ${r.srcPdfPages > 1 ? "· " + r.srcPdfPages + " pages" : ""}</span>${this.isNew ? `<button class="x" data-act="rmPdf" aria-label="Remove">×</button>` : ""}</div>`;
    r.pages.forEach((p, i) => { const pt = pageThumb(r, p); h += `<div class="page" data-act="viewPages" data-f="${esc(p.file)}" style="${pt ? `background-image:url('data:image/jpeg;base64,${pt}')` : ""}"><button class="x" data-act="rmPage" data-i="${i}" aria-label="Remove page">×</button></div>`; });
    h += `<button class="page add" data-act="addPage">${IC.plus}<span>${r.pages.length || r.srcPdf ? "Add page" : "Add picture"}</span></button></div>`;
    h += `<div id="ocrLine" class="hint ocr ${this.ocrState ? "" : "hidden"}"></div>`;
    if (this.suggest) {
      const sg = this.suggest, cur2 = sg.currency || r.currency, lines = [];
      if (sg.amount != null) lines.push(`Total: <b>${esc(fmtMoney(sg.amount, cur2))}</b>${sg.invoices > 1 ? ` (adds up ${sg.invoices} invoices)` : ""}`);
      else if (sg.currency) lines.push(`Currency: <b>${esc(sg.currency)}</b>`);
      if (sg.date || sg.endDate) lines.push(`Dates: <b>${esc(fmtRange(sg.date || r.date, sg.endDate || (c.two ? r.endDate : "")))}</b>`);
      if (sg.vendor) lines.push(`Title: <b>${esc(sg.vendor)}</b>`);
      h += `<div class="note" style="margin-top:10px">Read from all ${sg.pages} page${sg.pages === 1 ? "" : "s"}:<br>${lines.join("<br>")}
        <div class="flex" style="margin-top:10px"><button class="btn small grow" data-act="sugNo">Keep mine</button><button class="btn small primary grow" data-act="sugUse">Use these</button></div></div>`;
    } else if (!this.isNew && (r.pages.length || r.srcPdf) && this.ocrState !== "reading") {
      h += `<button class="btn small" style="margin-top:8px" data-act="readAgain">${IC.refresh || IC.rotate} Read all pages again</button>`;
    }
    // type
    h += `<label class="f"><span>Type</span></label><div class="chips">${CAT_ORDER.map(k => `<button class="chip ${r.category === k ? "on" : ""}" data-act="cat" data-k="${k}">${CATS[k].label}</button>`).join("")}</div>`;
    if (this.ocr.category) h += `<div class="hint ocr">Type guessed from what was read.</div>`;
    if (r.category) {
      const hint = k => this.ocr[k] ? `<div class="hint ocr" data-h="${k}">Read from the ${c.doc ? "document" : "receipt"}. Check it.</div>` : "";
      if (c.doc) {
        h += `<label class="f"><span>Title</span><input class="in" data-f="vendor" value="${esc(r.vendor)}" maxlength="80" autocapitalize="sentences" placeholder="Title of the memo"></label>${hint("vendor")}<div class="hint">This becomes the file name.</div>`;
        h += `<label class="f"><span>Date (optional)</span><input class="in" type="date" data-f="date" value="${esc(r.date)}"></label>${hint("date")}`;
        h += `<label class="f"><span>What it's for</span><textarea class="in" data-f="notes" maxlength="300" placeholder="Hazardous duty pay, lodging authorization, orders amendment…">${esc(r.notes)}</textarea></label>`;
        h += `<label class="f"><span>File name</span></label><div class="fname" id="fname">${this.nameHTML()}</div>`;
        if (!this.isNew && r.exportUri) h += `<div class="hint">Saved copy: Documents/TDY Receipts/${esc(folderName(t))}/Memos</div>`;
      } else {
        h += `<label class="f"><span>${c.v}</span><input class="in" data-f="vendor" value="${esc(r.vendor)}" maxlength="60" autocapitalize="words"></label>${hint("vendor")}`;
        if (c.two) h += `<div class="two"><label class="f"><span>${c.d1}</span><input class="in" type="date" data-f="date" value="${esc(r.date)}"></label><label class="f"><span>${c.d2}</span><input class="in" type="date" data-f="endDate" value="${esc(r.endDate)}"></label></div>${hint("date") || hint("endDate")}`;
        else h += `<label class="f"><span>${c.d1}</span><input class="in" type="date" data-f="date" value="${esc(r.date)}"></label>${hint("date")}`;
        if (c.route) h += `<label class="f"><span>From - to (airport codes)</span><input class="in" data-f="route" value="${esc(r.route)}" placeholder="MCI-PHL" autocapitalize="characters" maxlength="30"></label>${hint("route")}`;
        h += `<div class="two" style="grid-template-columns:1.4fr 1fr"><label class="f"><span>Total on receipt</span><input class="in" data-f="amount" inputmode="decimal" value="${r.amount != null ? esc(Number(r.amount).toFixed(decimals(r.currency))) : ""}" placeholder="0.00"></label>
          <label class="f"><span>Currency</span><select class="in" data-f="currency">${CURRENCIES.concat(CURRENCIES.includes(r.currency) ? [] : [r.currency]).map(x => `<option ${x === r.currency ? "selected" : ""}>${x}</option>`).join("")}</select></label></div>${hint("amount")}`;
        if (r.currency && r.currency !== "USD") {
          if (off) {
            h += `<div class="card" style="padding:12px 14px;margin-top:12px"><div class="flex" style="justify-content:space-between"><b>On your card${off.multi ? `: ${off.charges.length} charges` : ""}</b><span class="badge b-ok">${IC.check.replace("<svg", '<svg style="width:12px;height:12px"')} Official</span></div>
              ${off.multi ? off.charges.map(c => `<div class="kv"><span>${esc(fmtDate(c.date, true))} · ${esc(fmtMoney(c.foreign, c.cur || r.currency))}</span><span>${fmtCents(c.usd)}</span></div>`).join("") +
                (off.refundCents ? `<div class="kv"><span>Refunded to card</span><span>-${fmtCents(off.refundCents)}</span></div>` : "") +
              (off.missing ? `<div class="kv"><span style="color:var(--warn)">Not on an imported statement yet</span><span style="color:var(--warn)">${esc(fmtMoney(off.missing, r.currency))}</span></div>` : "") +
                `<div class="kv"><span>Average Citi rate</span><span>1 ${esc(r.currency)} = ${off.rate ? off.rate.toFixed(4) : "?"} USD</span></div>`
              : `<div class="kv"><span>Citi rate, ${esc(fmtDate(off.date, true))}</span><span>1 ${esc(r.currency)} = ${off.rate.toFixed(4)} USD</span></div>`}
              <div class="kv"><span>Charged in USD</span><span>${fmtCents(off.usdCents)}</span></div>
              ${off.feeCents ? `<div class="kv"><span>Cross border fee</span><span>${fmtCents(off.feeCents)}</span></div>` : ""}
              <div class="kv"><span><b>Total on card</b></span><span><b>${fmtCents(off.totalCents)}</b></span></div></div>`;
          } else {
            const usd = receiptUSD(r);
            const usdVal = r.usd > 0 ? r.usd : usd;
            h += `<div class="two"><label class="f"><span>Total in USD</span><input class="in" data-f="usd" inputmode="decimal" value="${usdVal != null ? esc(Number(usdVal).toFixed(2)) : ""}" placeholder="0.00"></label>
              <label class="f"><span>Rate: USD per 1 ${esc(r.currency)}</span><input class="in" data-f="rate" inputmode="decimal" value="${r.rate ? esc(r.rate) : ""}" placeholder="0.0000"></label></div>
              <div class="hint" id="rateHint">Type the USD total or the rate and the other fills in. ${r.rateSource === "trip" ? "The rate came from your earlier receipt on this TDY. " : ""}Once your Citi statement is imported, the card's own rate and USD amount take over.</div>`;
          }
        }
        const fi = !this.isNew && DB.data.statements.length ? (cardCheck(t).folioInfo || {})[r.id] : null;
      if (fi && (!r.currency || r.currency === "USD" || !off)) h += `<div class="note" style="margin-top:12px">Covers ${fi.count} card charge${fi.count === 1 ? "" : "s"}.${fi.missing ? ` ${esc(fmtMoney(fi.missing, fi.missingCur))} isn't on an imported statement yet.` : ""}</div>`;
      h += `<label class="f"><span>Paid with</span></label><div class="chips">${[["gtcc", "Gov card"], ["cash", "Cash"], ["personal", "Personal card"]].map(([k, l]) => `<button class="chip ${(r.payment || "gtcc") === k ? "on" : ""}" data-act="pay" data-k="${k}">${l}</button>`).join("")}</div>`;
        h += `<label class="f"><span>Notes (optional)</span><textarea class="in" data-f="notes" maxlength="300">${esc(r.notes)}</textarea></label>`;
        h += `<div id="reqLine" class="note" style="margin-top:16px">${this.reqText()}</div>`;
        h += `<label class="f"><span>File name</span></label><div class="fname" id="fname">${this.nameHTML()}</div>`;
        if (!this.isNew && r.exportUri) h += `<div class="hint">Saved copy: Documents/TDY Receipts/${esc(folderName(t))}</div>`;
      }
    } else {
      h += `<p class="hint">Pick a type and the fields for it appear here.</p>`;
    }
    h += `<div style="height:16px"></div><button class="btn primary block" data-act="saveReceipt">${IC.save} ${c.doc ? "Save" : "Save receipt"}</button></div>`;
    return h;
  },
  afterRender() { this.paintOcr(); },
  reqText() {
    const r = this.r;
    const usd = receiptUSD(r, this.official());
    const q = receiptRequired(r.category, usd);
    return `${q.req ? "<b>Needed for DTS.</b> " : "<b>Not required by DTS.</b> "}${esc(q.why)}.`;
  },
  nameHTML() {
    if (!this.r.category) return "";
    return nameParts(this.r).map(p => p.ph ? `<span class="ph">${esc(p.t)}</span>` : esc(p.t)).join("_") + ".pdf";
  },
  refreshLive() {
    const fn = $("#fname"); if (fn) fn.innerHTML = this.nameHTML();
    const rq = $("#reqLine"); if (rq) rq.innerHTML = this.reqText();
    const r = this.r, focused = document.activeElement;
    const ui = $('[data-f="usd"]');
    if (ui && ui !== focused) { const u = receiptUSD(r); ui.value = u != null ? Number(u).toFixed(2) : ""; }
    const ri = $('[data-f="rate"]');
    if (ri && ri !== focused) ri.value = r.rate ? r.rate : "";
  },
  input(el) {
    const k = el.dataset.f, r = this.r;
    let v = el.value;
    this.touched[k] = true; this.dirty = true;
    if (this.ocr[k]) { delete this.ocr[k]; const hEl = document.querySelector(`[data-h="${k}"]`); if (hEl) hEl.remove(); }
    const syncRate = () => { if (r.amount > 0 && r.usd > 0) { r.rate = Math.round(r.usd / r.amount * 1e6) / 1e6; r.rateSource = "manual"; } };
    if (k === "amount") { r.amount = parseAmount(v); syncRate(); }
    else if (k === "usd") { const n = parseAmount(v); r.usd = n > 0 ? n : null; this.touched.usd = true; syncRate(); }
    else if (k === "rate") { const n = parseFloat(String(v).replace(",", ".")); r.rate = n > 0 ? n : null; r.rateSource = r.rate ? "manual" : null; r.usd = null; }
    else if (k === "currency") { r.currency = v; if (v === "USD") r.usd = null; this.defaultRate(); render(); return; }
    else if (k === "route") r.route = v.toUpperCase();
    else r[k] = v;
    this.refreshLive();
  },

  async save() {
    const r = this.r, t = this.trip();
    if (!r.category) return toast("Pick a type first.");
    if (catOf(r.category).doc && !String(r.vendor || "").trim()) return toast("Add the memo's title. It becomes the file name.");
    if (!r.pages.length && !r.srcPdf) return toast("Add a picture or PDF of the receipt.");
    if (catOf(r.category).two && validISO(r.date) && validISO(r.endDate) && r.endDate < r.date) return toast(`${catOf(r.category).d2} is before ${catOf(r.category).d1.toLowerCase()}.`);
    busy(true, "Saving…");
    await nextFrame();
    try {
      r.fileName = uniqueName(r);
      if (this.removed.length || !r.thumb) { try { await rebuildThumb(r); } catch (e) { console.warn("thumb", e); } }
      const b64 = await buildReceiptPdf(r);
      const pf = "receipt.pdf";
      if (!(await Store.writeB64(rpath(r, pf), b64))) throw new Error("Couldn't save the PDF. Your phone's storage may be full.");
      r.pdfFile = pf;
      r.updated = todayISO();
      if (!r.created) r.created = todayISO();
      const ex = Plat.exportToDocuments(rpath(r, pf), folderName(t) + (catOf(r.category).doc ? "/Memos" : ""), r.fileName, "application/pdf", r.exportUri || "");
      if (ex.ok) r.exportUri = ex.uri;
      const idx = DB.data.receipts.findIndex(x => x.id === r.id);
      if (idx >= 0) DB.data.receipts[idx] = r; else DB.data.receipts.push(r);
      if (this.linkTo) { t.links[this.linkTo] = r.id; delete t.unlinks[this.linkTo]; if (!t.include.includes(this.linkTo)) t.include.push(this.linkTo); }
      if (!(await DB.save())) throw new Error("Couldn't save. Your phone's storage may be full.");
      this.removed.forEach(f => Store.remove(rpath(r, f)));
      Object.keys(thumbCache).forEach(k => { if (k.startsWith(r.id + ":")) delete thumbCache[k]; });
      this.newFiles = []; this.dirty = false;
      busy(false);
      toast(ex.ok ? "Saved. PDF copy in Documents/TDY Receipts" : "Saved");
      this.lastSaved = { path: rpath(r, pf), name: r.fileName, mime: "application/pdf", b64 };
      nav.stack.pop();
      render(true);
    } catch (e) {
      busy(false);
      toast(e.message || "Couldn't save.", 4000);
    }
  }
};

/* Small page pictures for the strip; made once, then painted in place. */
function pageThumb(r, p) {
  const k = r.id + ":pg:" + p.file;
  if (thumbCache[k]) return thumbCache[k];
  if (thumbCache[k] === undefined) {
    thumbCache[k] = "";
    Store.readB64(rpath(r, p.file)).then(b => {
    if (b) {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas"), s = 200 / img.width;
        c.width = 200; c.height = Math.max(1, Math.round(img.height * s));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        thumbCache[k] = dataUrlB64(c.toDataURL("image/jpeg", 0.7));
        document.querySelectorAll(".page[data-f]").forEach(el => { if (el.dataset.f === p.file) el.style.backgroundImage = `url('data:image/jpeg;base64,${thumbCache[k]}')`; });
      };
      img.src = "data:image/jpeg;base64," + b;
    }
    });
  }
  return "";
}
function thumbFor(r) { return thumbURL(r); }

async function rebuildThumb(r) {
  let c = null;
  if (r.srcPdf) {
    const pdf = await pdfjsLib.getDocument({ data: b64ToBytes(await Store.readB64(rpath(r, r.srcPdf))), isEvalSupported: false }).promise;
    c = await pdfPageCanvas(pdf, 1, 1);
  } else if (r.pages[0]) {
    const b = await Store.readB64(rpath(r, r.pages[0].file));
    if (!b) return;
    const img = new Image();
    img.src = "data:image/jpeg;base64," + b;
    await img.decode();
    c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    c.getContext("2d").drawImage(img, 0, 0);
  }
  if (c) await Form.setThumb(c);
}

function openReceipt(id) {
  const r = DB.receipt(id);
  if (!r) return;
  Form.edit(r);
  Form.shareItem = null;
  // iPhone: have the PDF ready so the share sheet can open straight from a tap.
  if (!IS_ANDROID && r.pdfFile) Store.readB64(rpath(r, r.pdfFile)).then(b64 => { if (b64 && Form.r && Form.r.id === r.id) Form.shareItem = { name: r.fileName, mime: "application/pdf", b64 }; });
  go({ v: "receipt", id });
}

async function shareReceipt(r) {
  if (!r || !r.pdfFile) return toast("Save it first.");
  const item = { path: rpath(r, r.pdfFile), name: r.fileName, mime: "application/pdf" };
  if (IS_ANDROID) { if (!Plat.share(item)) toast("Couldn't share that file."); return; }
  if (Form.shareItem && Form.shareItem.name === r.fileName) return Plat.share(Form.shareItem);
  item.b64 = await Store.readB64(item.path);
  if (!item.b64) return toast("Couldn't find the PDF.");
  openSheet(`<h2>${esc(r.fileName)}</h2><button class="btn primary block" data-s="share">${IC.share} Share or save</button>`, a => { if (a === "share") { closeSheet(); Plat.share(item); } });
}

/* iPhone has no shared Documents folder, so a TDY's PDFs go out together as one .zip. */
async function saveTripPdfs(t) {
  const all = DB.tripReceipts(t.id).filter(r => r.pdfFile);
  if (!all.length) return toast("Nothing saved on this TDY yet.");
  busy(true, "Gathering the PDFs…");
  try {
    const zip = new JSZip();
    for (const r of all) {
      const b64 = await Store.readB64(rpath(r, r.pdfFile));
      if (b64) zip.file((catOf(r.category).doc ? "Memos/" : "") + r.fileName, b64, { base64: true });
    }
    const bytes = await zip.generateAsync({ type: "uint8array", compression: "STORE" });
    const item = { name: `${folderName(t)} PDFs.zip`, mime: "application/zip", bytes };
    busy(false);
    openSheet(`<h2>${esc(item.name)}</h2><p class="muted" style="margin-top:0">${all.length} PDF${all.length === 1 ? "" : "s"}, named and sorted. Tap below, then Save to Files.</p>
      <button class="btn primary block" data-s="share">${IC.share} Save or send</button>`, a => { if (a === "share") { closeSheet(); shareNow([item]); } });
  } catch (e) { busy(false); toast("Couldn't make the zip: " + e.message, 4000); }
}

/* Every receipt and memo as separate PDFs, each name starting with its date, sorted by date: ready to attach one by one in DTS. */
function sendList(t) {
  const all = DB.tripReceipts(t.id).filter(r => r.pdfFile && r.fileName);
  const items = all.map(r => {
    let name = r.fileName;
    if (!/^\d{4}-\d{2}-\d{2}/.test(name) && r.date) name = `${r.date}_${name}`;
    return { r, name, key: (/^(\d{4}-\d{2}-\d{2})/.exec(name) || [, "9999-99-99"])[1] };
  });
  items.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return items;
}
async function sendTripReceipts(t) {
  const items = sendList(t);
  if (!items.length) return toast("Nothing saved on this TDY yet.");
  const subject = `${t.name} receipts (${items.length})`;
  const list = `<ol class="steps" style="font-size:13px;font-family:var(--mono);word-break:break-all">${items.map(i => `<li>${esc(i.name)}</li>`).join("")}</ol>`;
  const intro = `<h2>Send every receipt</h2><p class="muted" style="margin-top:0">${items.length} PDF${items.length === 1 ? "" : "s"}, each its own file, in date order. Tap Send, pick your email app and send it to yourself. Then upload each one in DTS.</p>`;
  if (IS_ANDROID) {
    openSheet(`${intro}${list}<button class="btn primary block mt" data-s="go">${IC.share} Send</button>`, a => {
      if (a !== "go") return;
      closeSheet();
      const ok = window.AndroidBridge.shareMany(JSON.stringify(items.map((i, k) => Object.assign({ path: rpath(i.r, i.r.pdfFile), name: i.name }, k ? {} : { subject }))));
      if (!ok) toast("Couldn't gather the PDFs.");
    });
    return;
  }
  busy(true, "Gathering the PDFs…");
  try {
    const files = [];
    let size = 0;
    for (const i of items) {
      const b64 = await Store.readB64(rpath(i.r, i.r.pdfFile));
      if (!b64) continue;
      const bytes = b64ToBytes(b64); size += bytes.length;
      files.push({ name: i.name, mime: "application/pdf", bytes });
    }
    busy(false);
    const big = size > 20e6 ? `<p class="note warn">These add up to ${(size / 1e6).toFixed(0)} MB. Some email apps can't send that much at once; if yours refuses, send them in two emails or use Save this TDY's PDFs.</p>` : "";
    openSheet(`${intro}${big}${list}<button class="btn primary block mt" data-s="go">${IC.share} Send</button>`, a => { if (a === "go") { closeSheet(); shareNow(files); } });
  } catch (e) { busy(false); toast("Couldn't gather the PDFs: " + e.message, 4000); }
}

async function restoreWeb(file) {
  busy(true, "Restoring…");
  try {
    if (!window.JSZip) throw new Error("The zip tool didn't load.");
    const zip = await JSZip.loadAsync(file);
    const dj = zip.file("data.json");
    if (!dj) throw new Error("That file isn't a TDY Receipts backup.");
    const d = JSON.parse(await dj.async("string"));
    if (!d || !Array.isArray(d.trips)) throw new Error("The backup's data file is damaged.");
    const entries = [];
    for (const name of Object.keys(zip.files)) {
      const f = zip.files[name];
      if (f.dir || name === "tdy-receipts-backup.txt" || name.includes("..") || name.startsWith("/")) continue;
      entries.push([name, /\.json(\.bak)?$/.test(name) ? await f.async("string") : await f.async("base64")]);
    }
    const ok = await Store.replaceAll(entries);
    busy(false);
    if (!ok) throw new Error("Couldn't restore. Nothing was changed.");
    window.__onRestore({ ok: true });
  } catch (e) { busy(false); toast(e.message || "Couldn't read that backup.", 4000); }
}
$("#restoreIn").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) restoreWeb(f); });

function confirmDiscard() {
  confirmSheet(Form.isNew ? "Discard this receipt?" : "Discard your changes?", "", "Discard", () => {
    Form.discardFiles(); Form.dirty = false; nav.stack.pop(); render(true);
  }, true);
}

async function viewPages(r) {
  openSheet(`<h2>${esc(r.fileName || "Receipt")}</h2><div class="viewer" id="pv"></div>`, () => {});
  const pv = $("#pv");
  if (r.srcPdf) {
    try {
      const pdf = await pdfjsLib.getDocument({ data: b64ToBytes(await Store.readB64(rpath(r, r.srcPdf))), isEvalSupported: false }).promise;
      for (let p = 1; p <= Math.min(pdf.numPages, 10); p++) {
        const c = await pdfPageCanvas(pdf, p, 1.6);
        if (!$("#pv")) return;
        const img = new Image(); img.src = c.toDataURL("image/jpeg", 0.8); pv.appendChild(img);
      }
    } catch (e) { pv.insertAdjacentHTML("beforeend", `<p class="muted">Couldn't show the PDF.</p>`); }
  }
  for (const p of r.pages) { const b = await Store.readB64(rpath(r, p.file)); if (b && $("#pv")) { const img = new Image(); img.src = "data:image/jpeg;base64," + b; pv.appendChild(img); } }
}

/* ---------- Statement import ---------- */
$("#stmtIn").addEventListener("change", async e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  busy(true, "Reading the statement…");
  try {
    const bytes = await readFileBytes(f);
    const res = await Statement.parsePdf(pdfjsLib, bytes);
    busy(false);
    if (!res.transactions.length) {
      openSheet(`<h2>No charges found</h2><p class="muted">${esc(res.warnings.join(" ") || "This doesn't look like a Citi government card statement.")}</p><button class="btn block" data-s="ok">OK</button>`, closeSheet);
      return;
    }
    const known = new Set(DB.allTxns().map(t => t.id));
    const same = DB.data.statements.find(s => s.closingDate && s.closingDate === res.closingDate);
    const fresh = res.transactions.filter(t => !known.has(t.id) || (same && same.transactions.some(x => x.id === t.id)));
    const charges = res.transactions.filter(t => !t.credit);
    openSheet(`<h2>Statement closing ${esc(fmtDate(res.closingDate, true) || "unknown")}</h2>
      <div class="kv"><span>Charges</span><span>${charges.length} · ${fmtCents(charges.reduce((a, t) => a + t.amount, 0))}</span></div>
      <div class="kv"><span>Credits</span><span>${res.transactions.length - charges.length} · ${fmtCents(res.transactions.filter(t => t.credit).reduce((a, t) => a + t.amount, 0))}</span></div>
      <div class="kv"><span>Totals check</span><span>${res.verified ? `<span class="badge b-ok">Matches the statement</span>` : `<span class="badge b-warn">Doesn't add up</span>`}</span></div>
      ${res.warnings.length ? `<div class="note warn">${esc(res.warnings.join(" "))}</div>` : ""}
      ${same ? `<div class="note">This replaces the statement you imported before with the same closing date.</div>` : ""}
      ${!same && fresh.length < res.transactions.length ? `<div class="note">${res.transactions.length - fresh.length} charge${res.transactions.length - fresh.length === 1 ? " is" : "s are"} already in the app and will be skipped.</div>` : ""}
      <p class="hint">Only the charges are kept. Your name, address and account number are not saved.</p>
      <div class="flex mt"><button class="btn grow" data-s="no">Cancel</button><button class="btn primary grow" data-s="yes">Import</button></div>`,
    a => {
      closeSheet();
      if (a !== "yes") return;
      if (same) DB.data.statements = DB.data.statements.filter(s => s !== same);
      const txns = same ? res.transactions : fresh;
      DB.data.statements.push({ id: uid(), closingDate: res.closingDate, imported: todayISO(), verified: res.verified, count: txns.length, transactions: txns });
      DB.data.statements.sort((a, b) => (a.closingDate < b.closingDate ? -1 : 1));
      DB.save();
      const v = cur();
      if (v.v === "trip") v.tab = "card";
      render();
      toast("Statement imported");
    });
  } catch (err) {
    busy(false);
    toast("Couldn't read that PDF: " + (err.message || err), 4000);
  }
});

/* ---------- Settings ---------- */
function viewSettings() {
  const s = DB.data.settings;
  let h = topBar("Settings", "", backBtn);
  h += `<div class="wrap">`;
  h += tipHTML("settings");
  h += `<div class="section">Citi statements</div>`;
  if (!DB.data.statements.length) h += `<p class="muted" style="margin-top:0">None imported yet.</p>`;
  else {
    h += `<div class="list">`;
    DB.data.statements.slice().reverse().forEach(st => {
      h += `<div class="row"><div class="main"><div class="t">Closing ${esc(fmtDate(st.closingDate, true))}</div><div class="s">${st.count} lines · imported ${esc(fmtDate(st.imported, true))}</div></div>
        ${st.verified ? `<span class="badge b-ok">Verified</span>` : `<span class="badge b-warn">Check</span>`}
        <button class="ib" data-act="delStmt" data-id="${st.id}" aria-label="Remove statement">${IC.trash}</button></div>`;
    });
    h += `</div>`;
  }
  h += `<button class="btn mt" data-act="importStmt">${IC.upload} Import statement</button>
    <p class="hint">In CitiManager: Statements, pick the month, then Download as PDF.</p>`;

  h += `<div class="section">Receipt rules</div><div class="card" style="padding:4px 14px">
    <label class="toggle"><input type="checkbox" id="strict" ${s.strict ? "checked" : ""}><span>Always keep airfare, CTO fee, rental car and baggage receipts, even under $75<br><span class="hint">Many finance offices ask for these. Lodging (any amount) and anything $75 or more are always required.</span></span></label></div>`;

  h += `<div class="section">Keeping your receipts safe</div>`;
  if (IS_ANDROID) h += `<div class="note">Every saved receipt is also copied as a PDF to <b>Documents/TDY Receipts</b>, sorted by TDY. Those copies stay even if the app is removed.</div>`;
  else h += `<div class="note">Receipts are kept inside this app on your iPhone${DB.persisted ? ", in storage iPhone won't clear on its own" : ""}. Deleting the app from the Home Screen deletes them too, so back up now and then and keep the .zip in Files or iCloud Drive.</div>`;
  h += `<button class="btn block" data-act="backup">${IC.save} Back up everything</button>
    <p class="hint">${DB.data.settings.lastBackup ? `Last backup ${esc(fmtDate(DB.data.settings.lastBackup, true))}. ` : ""}${IS_ANDROID ? "Makes one .zip with all receipts, TDYs and statements in Documents/TDY Receipts/Backups. Share it to Google Drive or email for an off-phone copy." : "Makes one .zip with all receipts, TDYs and statements. Save it to Files or send it to yourself."} A backup from Android restores on iPhone and the other way around.</p>
    <button class="btn block mt" data-act="restore">${IC.upload} Restore from a backup</button>
    <p class="hint">Replaces what's in the app with the backup.</p>`;
  h += `<div class="section">Help</div><button class="btn block" data-act="howto">How to use the app</button>
    <button class="btn block mt" data-act="whatsNew">What's new</button>
    <button class="btn block mt" data-act="tipsReset">Show tips again</button>
    <p class="hint">Brings back the welcome box and the "what you can do here" tips on each screen.</p>`;

  h += `<div class="section">About</div><div class="card" style="padding:4px 14px">
    <div class="kv"><span>Version</span><span>${esc(Plat.version())}</span></div>
    <div class="kv"><span>Internet</span><span>${IS_ANDROID ? "Not used." : "Only to install and update the app."} Your receipts stay on this phone.</span></div></div>
    <p class="hint">A prep tool for DTS vouchers. Check your finance office's local rules for anything extra they require.</p>`;
  h += `</div>`;
  return h;
}

function doBackup() {
  busy(true, "Backing up…");
  setTimeout(async () => {
    let res;
    try { res = await Plat.backup(); } catch (e) { res = { ok: false, error: "Backup failed: " + e.message }; }
    busy(false);
    if (!res.ok) return toast(res.error || "Backup failed.", 4000);
    DB.data.settings.lastBackup = todayISO(); DB.save();
    if (cur().v === "settings" || cur().v === "home") render();
    openSheet(`<h2>Backup made</h2><p class="muted" style="margin-top:0">${esc(res.name)}${res.where ? `<br>Saved to ${esc(res.where)}` : ""}</p>
      ${IS_ANDROID ? "" : `<p class="hint" style="margin-top:0">Tap below, then Save to Files (iCloud Drive or On My iPhone) or send it to yourself.</p>`}
      <button class="btn primary block" data-s="share">${IC.share} ${IS_ANDROID ? "Send a copy off the phone" : "Save or send the backup"}</button>`,
    a => { if (a === "share") Plat.shareBackup(res); });
  }, 50);
}
window.__onRestore = async function (res) {
  res = typeof res === "string" ? bridgeJSON(res) : res;
  if (!res || !res.ok) { if (res && res.error) toast(res.error, 4000); return; }
  Object.keys(thumbCache).forEach(k => delete thumbCache[k]);
  await DB.load();
  nav.stack = [{ v: "home" }];
  render(true);
  toast("Backup restored");
};

/* ---------- Click and input wiring ---------- */
document.getElementById("app").addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const a = el.dataset.act, v = cur();
  switch (a) {
    case "back": goBack(); break;
    case "settings": go({ v: "settings" }); break;
    case "newTrip": tripSheet(null); break;
    case "openTrip": go({ v: "trip", id: el.dataset.id, tab: "receipts" }); break;
    case "tab": v.tab = el.dataset.tab; render(); break;
    case "tripMenu": tripMenu(DB.trip(v.id)); break;
    case "addReceipt": startAdd({}); break;
    case "openReceipt": openReceipt(el.dataset.id); break;
    case "txn": txnSheet(DB.trip(v.id), el.dataset.id); break;
    case "includeTxn": { const t = DB.trip(v.id); t.exclude = t.exclude.filter(x => x !== el.dataset.id); if (!t.include.includes(el.dataset.id)) t.include.push(el.dataset.id); DB.save(); render(); break; }
    case "importStmt": $("#stmtIn").click(); break;
    case "delStmt": confirmSheet("Remove this statement?", "Its charges leave the card check. Receipts aren't touched.", "Remove", () => { DB.data.statements = DB.data.statements.filter(s => s.id !== el.dataset.id); DB.save(); render(); }, true); break;
    case "backup": doBackup(); break;
    case "backupLater": { const d = new Date(); d.setDate(d.getDate() + 7); DB.data.settings.backupSnooze = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; DB.save(); render(); toast("Backup reminder hidden for a week"); break; }
    case "welcomeClose": welcomeClosed = true; render(); break;
    case "tipSeen": DB.data.settings.tipsSeen = Object.assign({}, DB.data.settings.tipsSeen, { [el.dataset.tip]: true }); DB.save(); el.closest(".tip").remove(); break;
    case "tipsNever": DB.data.settings.tipsOff = true; DB.save(); document.querySelectorAll(".tip").forEach(x => x.remove()); toast("Bring them back in Settings, Show tips again"); break;
    case "whatsNew": showChanges(changesFor(null), "What's new"); break;
    case "tipsReset": DB.data.settings.tipsOff = false; DB.data.settings.tipsSeen = {}; DB.data.settings.welcomeHidden = false; welcomeClosed = false; DB.save(); render(true); toast("Tips will show again on each screen"); break;
    case "welcomeNever": DB.data.settings.welcomeHidden = true; DB.save(); render(); toast("You can find it in Settings, How to use the app"); break;
    case "howto": openSheet(welcomeHTML() + `<button class="btn primary block mt" data-s="ok">Got it</button>`, () => closeSheet()); break;
    case "restore": confirmSheet("Restore from a backup?", "Pick the backup .zip. Everything in the app now is replaced by what's in the backup.", "Choose backup", () => Plat.restore()); break;
    case "cat": {
      const r = Form.r, wasDoc = catOf(r.category).doc;
      r.category = el.dataset.k; Form.touched.category = true; delete Form.ocr.category; Form.dirty = true;
      if (!catOf(r.category).two) r.endDate = "";
      // Switching between memo and receipt: refill untouched fields from what was already read.
      if (wasDoc !== !!catOf(r.category).doc && Form.ocrText) { ["vendor", "date"].forEach(k => { if (!Form.touched[k]) { r[k] = ""; delete Form.ocr[k]; } }); Form.runOcr(async () => ""); }
      render(); break;
    }
    case "pay": Form.r.payment = el.dataset.k; Form.dirty = true; render(); break;
    case "addPage": startAdd({ addPage: true }); break;
    case "rmPage": { e.stopPropagation(); const i = +el.dataset.i; const p = Form.r.pages.splice(i, 1)[0]; if (p) Form.removed.push(p.file); Form.dirty = true; render(); break; }
    case "rmPdf": { e.stopPropagation(); Form.removed.push(Form.r.srcPdf); Form.r.srcPdf = null; Form.r.srcPdfPages = 0; Form.dirty = true; render(); break; }
    case "viewPages": viewPages(Form.r); break;
    case "saveReceipt": Form.save(); break;
    case "readAgain": Form.readAgain(); break;
    case "sugUse": Form.useSuggestion(); break;
    case "sugNo": Form.suggest = null; render(); break;
    case "shareReceipt": shareReceipt(DB.receipt(Form.r.id)); break;
    case "deleteReceipt": confirmSheet("Delete this receipt?", "The copy in Documents/TDY Receipts is removed too.", "Delete", () => {
      const r = DB.receipt(Form.r.id);
      if (r) { if (r.exportUri) Plat.removeExport(r.exportUri); Store.remove(`receipts/${r.id}`); DB.data.receipts = DB.data.receipts.filter(x => x.id !== r.id); DB.save(); }
      Form.dirty = false; Form.newFiles = []; nav.stack.pop(); render(true); toast("Receipt deleted");
    }, true); break;
  }
});
document.getElementById("app").addEventListener("input", e => {
  if (e.target.dataset.f && cur().v === "receipt") Form.input(e.target);
});
document.getElementById("app").addEventListener("change", e => {
  if (e.target.id === "strict") { DB.data.settings.strict = e.target.checked; DB.save(); }
});

/* A photo taken while Android closed the app in the background. */
window.__recoverCapture = function (name) {
  const b = Plat.readCapture(name);
  if (!b) return;
  confirmSheet("Use the photo you just took?", "The app was closed while the camera was open.", "Use photo", async () => {
    const blob = new Blob([b64ToBytes(b)], { type: "image/jpeg" });
    const trip = DB.data.trips.slice().sort((a, c) => (a.start < c.start ? 1 : -1))[0];
    if (!trip) return toast("Make a TDY first.");
    nav.stack = [{ v: "home" }, { v: "trip", id: trip.id, tab: "receipts" }];
    pickTarget = {};
    onPicked(new File([blob], "photo.jpg", { type: "image/jpeg" }));
  });
};

/* ---------- What's new: shown once after an update, listing every version since the last one opened ---------- */
// Newest first. "only" limits an entry to one platform. Add an entry for every release.
const CHANGES = [
  { v: "1.9", items: ["Send every receipt, in a TDY's ••• menu: every receipt and memo as its own PDF, each name starting with its date, in date order. Pick your email app to get them all in one email, ready to upload to DTS one by one."] },
  { v: "1.8", items: ["A gentle backup reminder on the home screen when you have no backup, or nothing backed up in 2 weeks. Tap Back up now, or Later to hide it for a week."] },
  { v: "1.7", items: ["This What's new box. After an update it lists every change since you last opened the app. Settings, What's new shows the full list any time."] },
  { v: "1.6.1", items: ["The app is always in dark mode, even when your phone is set to light."] },
  { v: "1.6", items: ["Each screen shows a short tip the first time you open it: what you can do there.", "Settings, Show tips again brings back the tips and the welcome guide."] },
  { v: "1.5.1", only: "android", items: ["The app icon fills its shape on every launcher, with no white edges."] }
];
function cmpVer(a, b) {
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; }
  return 0;
}
function changesFor(since) {
  const plat = IS_ANDROID ? "android" : "iphone", now = Plat.version();
  return CHANGES.filter(c => (!c.only || c.only === plat) && cmpVer(c.v, now) <= 0 && (!since || cmpVer(c.v, since) > 0));
}
function changesHTML(list) {
  return list.map(c => `<div class="section" style="margin-top:14px">Version ${esc(c.v)}</div><ul class="steps">${c.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`).join("");
}
function showChanges(list, title) {
  openSheet(`<h2>${esc(title)}</h2>${changesHTML(list)}<button class="btn primary block mt" data-s="ok">Got it</button>`, () => closeSheet());
}
// Fresh install: remember the version and show nothing. Installed before 1.7 (data but no version saved): show changes since 1.5.
function whatsNewCheck() {
  const st = DB.data.settings, now = Plat.version();
  const had = DB.data.trips.length || DB.data.receipts.length || DB.data.statements.length || st.welcomeHidden;
  let since = st.lastSeenVersion;
  if (!since && !had) { st.lastSeenVersion = now; DB.save(); return; }
  if (!since) since = "1.5";
  if (cmpVer(since, now) >= 0) return;
  const list = changesFor(since);
  st.lastSeenVersion = now; DB.save();
  if (list.length) showChanges(list, list.length > 1 ? `What's new since version ${since}` : "What's new");
}

/* ---------- Start ---------- */
(async function init() {
  document.documentElement.dataset.theme = "dark"; // the app is always dark
  await DB.load();
  if (!IS_ANDROID && navigator.storage && navigator.storage.persist) {
    try { DB.persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch (e) { DB.persisted = false; }
  }
  render(true);
  try { whatsNewCheck(); } catch (e) { /* never block the app over this */ }
  if (!IS_ANDROID && "serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) registerSW();
})();

/* Offline copy of the app (iPhone and browsers). After an update installs, reload once onto it. */
function registerSW() {
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloaded || !navigator.serviceWorker.controller || Form.dirty || Crop.active) return;
    reloaded = true; location.reload();
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => {
    try { r.update(); } catch (e) { /* offline */ }
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { try { r.update(); } catch (e) { /* offline */ } } });
  }).catch(() => { /* offline copy unavailable */ });
}
