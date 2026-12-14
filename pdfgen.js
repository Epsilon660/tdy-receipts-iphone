/* PDF building with pdf-lib (offline). */
"use strict";

const LETTER = [612, 792];

function pdfSafe(s) {
  // Standard PDF fonts only cover Western characters.
  return String(s == null ? "" : s).replace(/[–—]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E\xA0-\xFF€]/g, "?");
}

async function buildReceiptPdf(r) {
  const { PDFDocument } = PDFLib;
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(r.fileName.replace(/\.pdf$/, "")));
  doc.setCreator("TDY Receipts");
  doc.setProducer("TDY Receipts");
  if (r.srcPdf) {
    const src = await PDFDocument.load(b64ToBytes(await Store.readB64(rpath(r, r.srcPdf))), { ignoreEncryption: true });
    const pages = await doc.copyPages(src, src.getPageIndices());
    pages.forEach(p => doc.addPage(p));
  }
  for (const pg of r.pages || []) {
    const b64 = await Store.readB64(rpath(r, pg.file));
    if (!b64) throw new Error("A page image is missing.");
    const img = await doc.embedJpg(b64ToBytes(b64));
    const page = doc.addPage(LETTER);
    const m = 24, W = LETTER[0] - 2 * m, H = LETTER[1] - 2 * m;
    const k = Math.min(W / img.width, H / img.height);
    const w = img.width * k, h = img.height * k;
    page.drawImage(img, { x: (LETTER[0] - w) / 2, y: LETTER[1] - m - h, width: w, height: h });
  }
  if (!doc.getPageCount()) throw new Error("This receipt has no pages.");
  return doc.saveAsBase64();
}

/* One PDF for the whole TDY: summary pages, then every receipt in date order. */
async function buildTripPacket(trip) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(trip.name + " receipts"));
  doc.setCreator("TDY Receipts");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const byDate = (a, b) => ((a.date || "") < (b.date || "") ? -1 : 1);
  const receipts = DB.tripReceipts(trip.id).filter(r => !catOf(r.category).doc).sort(byDate);
  const docs = DB.tripReceipts(trip.id).filter(r => catOf(r.category).doc).sort(byDate);
  const cc = DB.data.statements.length ? cardCheck(trip) : null;
  const status = {};
  if (cc) cc.groups.forEach(g => g.receipts.forEach(r => { status[r.id] = "On card"; }));

  let page, y;
  const M = 40, W = LETTER[0] - 2 * M;
  const newPage = () => { page = doc.addPage(LETTER); y = LETTER[1] - M; };
  const fit = (t, f, size, w) => {
    t = pdfSafe(t);
    if (f.widthOfTextAtSize(t, size) <= w) return t;
    while (t.length > 1 && f.widthOfTextAtSize(t + "..", size) > w) t = t.slice(0, -1);
    return t + "..";
  };
  const text = (t, x, f, size, color, w) => page.drawText(w ? fit(t, f, size, w) : pdfSafe(t), { x, y, size, font: f, color: color || rgb(0.1, 0.1, 0.1) });
  const need = h => { if (y - h < M) newPage(); };
  const wrap = (t, f, size, w) => {
    const words = pdfSafe(t).split(" "), out = [];
    let line = "";
    words.forEach(wd => { const tryL = line ? line + " " + wd : wd; if (f.widthOfTextAtSize(tryL, size) > w && line) { out.push(line); line = "   " + wd; } else line = tryL; });
    if (line) out.push(line);
    return out;
  };
  const gray = rgb(0.4, 0.4, 0.4);

  newPage();
  text(trip.name, M, bold, 18); y -= 22;
  text(`${fmtRange(trip.start, trip.end)}   |   ${receipts.length} receipt${receipts.length === 1 ? "" : "s"}${docs.length ? `, ${docs.length} memo${docs.length === 1 ? "" : "s"}` : ""}   |   Made ${fmtDate(todayISO(), true)}`, M, font, 10, gray); y -= 26;

  const cols = [[M, "Date(s)", 92], [M + 96, "Type", 58], [M + 158, "Vendor", 120], [M + 282, "Receipt amount", 92], [M + 378, "USD", 66], [M + 448, "Card", 84]];
  const header = () => { need(30); cols.forEach(([x, h, w]) => text(h, x, bold, 9, gray, w)); y -= 6; page.drawLine({ start: { x: M, y }, end: { x: M + W, y }, thickness: 0.6, color: rgb(0.75, 0.75, 0.75) }); y -= 13; };
  header();
  let usdTotal = 0, estimated = false;
  receipts.forEach(r => {
    need(30);
    if (y > LETTER[1] - M - 5) header();
    const off = cc && cc.official[r.id];
    const usd = receiptUSD(r, off);
    if (usd != null) usdTotal += usd;
    const foreign = r.currency && r.currency !== "USD";
    if (foreign && !off) estimated = true;
    const dates = catOf(r.category).two && r.endDate ? `${r.date} to ${r.endDate.slice(5)}` : (r.date || "");
    const vals = [dates, catOf(r.category).label, r.vendor || "", fmtMoney(r.amount, r.currency), usd == null ? "" : (foreign && !off ? "~" : "") + fmtMoney(usd, "USD"), (r.payment || "gtcc") === "gtcc" ? (status[r.id] || (cc ? "Not found" : "Gov card")) : r.payment === "cash" ? "Cash" : "Personal card"];
    cols.forEach(([x, , w], i) => text(vals[i], x, font, 9, null, w));
    y -= 12;
    text(r.fileName || "", M, font, 7.5, gray, W); y -= 14;
  });
  need(24); y -= 4;
  text(`Total ${estimated ? "(includes estimates) " : ""}${fmtMoney(usdTotal, "USD")}`, M + 282, bold, 10); y -= 22;

  const foreign = receipts.filter(r => r.currency && r.currency !== "USD");
  if (foreign.length) {
    need(40);
    text("Foreign currency", M, bold, 12); y -= 16;
    foreign.forEach(r => {
      need(28);
      const off = cc && cc.official[r.id];
      const rate = off ? off.rate : r.rate;
      const line = `${r.date || ""}  ${r.vendor || catOf(r.category).label}: ${fmtMoney(r.amount, r.currency)}` +
        (rate ? ` at ${rate.toFixed(4)} USD per ${r.currency}` : "") +
        (off ? ` = ${fmtCents(off.usdCents)} on card (Citi rate, ${off.date})` + (off.feeCents ? ` + ${fmtCents(off.feeCents)} cross border fee` : "")
          : (receiptUSD(r) != null ? ` = about ${fmtMoney(receiptUSD(r), "USD")} (estimate, ${r.rateSource === "manual" ? "your rate" : "rate from earlier receipt"})` : " (no rate yet)"));
      wrap(line, font, 9, W).forEach(l => { need(14); text(l, M, font, 9); y -= 12; });
      y -= 3;
    });
    y -= 10;
  }

  if (cc && cc.groups.length) {
    need(40);
    text("Card charges (Citi statement)", M, bold, 12); y -= 16;
    cc.groups.forEach(g => {
      need(16);
      const mark = { ok: "OK", bad: "MISSING", warn: "CHECK", off: "-" }[g.status];
      text(g.date, M, font, 9, null, 60);
      text(g.charge.desc, M + 62, font, 9, null, 250);
      text(fmtCents(g.net), M + 318, font, 9, null, 70);
      text(`${mark}  ${g.label}`, M + 392, g.status === "bad" ? bold : font, 9, g.status === "bad" ? rgb(0.68, 0.16, 0.12) : null, W - 392 + M);
      y -= 13;
    });
    y -= 6;
    text(`Required receipts covered: ${cc.counts.covered} of ${cc.counts.required}`, M, bold, 10); y -= 14;
  }

  if (docs.length) {
    need(40); y -= 6;
    text("Memos and documents", M, bold, 12); y -= 16;
    docs.forEach(r => {
      wrap(`${r.date ? r.date + "  " : ""}${r.vendor || "Untitled"}${r.notes ? ": " + r.notes : ""}`, font, 9, W).forEach(l => { need(14); text(l, M, font, 9); y -= 12; });
      y -= 2;
    });
  }

  for (const r of receipts.concat(docs)) {
    const b64 = r.pdfFile && await Store.readB64(rpath(r, r.pdfFile));
    if (!b64) continue;
    try {
      const src = await PDFDocument.load(b64ToBytes(b64), { ignoreEncryption: true });
      const pages = await doc.copyPages(src, src.getPageIndices());
      pages.forEach(p => doc.addPage(p));
    } catch (e) { console.warn("skip receipt in packet", r.id, e); }
  }
  return doc.saveAsBase64();
}
