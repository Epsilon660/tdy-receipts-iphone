/* On-device text reading (Tesseract, offline) and receipt field guessing. */
"use strict";

const OCR = {
  initP: null,
  simdOK() { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } },
  absURL(f) { return new URL("lib/" + f, location.href).href; },
  loadScript(src) {
    return new Promise((ok, bad) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => bad(new Error("Couldn't load the text reader.")); document.head.appendChild(s); });
  },
  init() {
    if (this.initP) return this.initP;
    this.initP = (async () => {
      if (!window.Tesseract) await this.loadScript(this.absURL("tesseract.min.js"));
      const w = await Tesseract.createWorker("eng", 1, {
        workerPath: this.absURL("worker.min.js"),
        corePath: this.absURL(this.simdOK() ? "tesseract-core-simd-lstm.wasm.js" : "tesseract-core-lstm.wasm.js"),
        langPath: this.absURL("").replace(/\/$/, ""),
        workerBlobURL: false, cacheMethod: "none", gzip: false
      });
      try { await w.setParameters({ preserve_interword_spaces: "1" }); } catch (e) { /* older builds */ }
      return w;
    })();
    this.initP.catch(() => { this.initP = null; });
    return this.initP;
  },
  async read(canvas, psm) {
    const w = await this.init();
    try { await w.setParameters({ tessedit_pageseg_mode: psm || "6" }); } catch (e) { /* keep going */ }
    const { data } = await w.recognize(canvas);
    return data.text || "";
  },
  /* Block mode keeps amounts on their lines; sparse mode catches amounts far to the right. */
  async readReceipt(canvas) {
    const c = ocrCanvas(canvas);
    const t1 = await this.read(c, "6");
    const g = guessFields(t1, {});
    if (g.amountFrom === "total" && g.date) return t1;
    const t2 = await this.read(c, "11");
    return t1 + "\n" + t2;
  },
  /* Multi-page documents (hotel folios): the header is on page 1 and the total is near the end,
     so read page 1 and the last page, then work backwards until a total turns up. */
  /* Reads a document's pages and returns each page's text. Short documents are read in full
     (a stack of separate invoices); long folios get page 1 and the end, where the total is. */
  async readPagesList(count, getCanvas, onPage) {
    const parts = {};
    let done = 0;
    const readOne = async p => {
      if (onPage) onPage(++done, p, count);
      parts[p] = await this.read(ocrCanvas(await getCanvas(p)), "6");
    };
    const list = () => Object.keys(parts).map(Number).sort((a, b) => a - b).map(p => parts[p]);
    if (count <= 6) { for (let p = 1; p <= count; p++) await readOne(p); }
    else {
      await readOne(1); await readOne(count);
      for (let p = count - 1; p > 1 && done < 8 && guessFields(list().join("\n"), {}).amountFrom !== "total"; p--) await readOne(p);
    }
    if (guessFields(list().join("\n"), {}).amountFrom !== "total") {
      parts[count] = (parts[count] || "") + "\n" + await this.read(ocrCanvas(await getCanvas(count)), "11");
    }
    return list();
  },
  async readPages(count, getCanvas, onPage) { return (await this.readPagesList(count, getCanvas, onPage)).join("\n"); }
};

/* Grayscale, scale to about 300 dpi for a letter page, stretch contrast: helps thermal paper and scans. */
function ocrCanvas(src) {
  const w0 = src.width, h0 = src.height;
  const k = w0 > 2400 ? 2400 / w0 : (w0 < 1200 ? Math.min(2.5, 1200 / w0) : 1);
  const c = document.createElement("canvas");
  c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  const x = c.getContext("2d", { willReadFrequently: true });
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(src, 0, 0, c.width, c.height);
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) { const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; d[i] = g; hist[g]++; }
  const n = d.length / 4; let lo = 0, hi = 255, acc = 0;
  for (; lo < 255; lo++) { acc += hist[lo]; if (acc > n * 0.01) break; }
  acc = 0; for (; hi > 0; hi--) { acc += hist[hi]; if (acc > n * 0.02) break; }
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) { let g = (d[i] - lo) * 255 / span; g = g < 0 ? 0 : g > 255 ? 255 : g; d[i] = d[i + 1] = d[i + 2] = g; }
  x.putImageData(im, 0, 0);
  return c;
}

/* ---------- Guess fields from receipt text ---------- */
const CUR_HINTS = [
  [/\bEUR\b|\bEURO\b/, "EUR"], [/\bGBP\b/, "GBP"], [/\bJPY\b|\bYEN\b/, "JPY"], [/\bKRW\b/, "KRW"],
  [/\bJOD\b|JORDANIAN DINAR/, "JOD"], [/\bKWD\b|KUWAITI DINAR/, "KWD"], [/\bBHD\b|BAHRAINI DINAR/, "BHD"], [/\bOMR\b|OMANI RIAL/, "OMR"],
  [/\bCHF\b/, "CHF"], [/\bPLN\b/, "PLN"], [/\bCZK\b/, "CZK"], [/\bHUF\b/, "HUF"], [/\bTRY\b/, "TRY"],
  [/\bAED\b|DIRHAM/, "AED"], [/\bQAR\b/, "QAR"], [/\bSAR\b/, "SAR"], [/\bDJF\b/, "DJF"],
  [/\bNOK\b/, "NOK"], [/\bSEK\b/, "SEK"], [/\bDKK\b/, "DKK"], [/\bCAD\b/, "CAD"], [/\bMXN\b/, "MXN"], [/\bAUD\b/, "AUD"],
  [/\bPHP\b/, "PHP"], [/\bTHB\b/, "THB"], [/\bSGD\b/, "SGD"], [/\bILS\b/, "ILS"], [/\bRON\b/, "RON"], [/\bISK\b/, "ISK"]
];
const CUR_SYMS = [["€", "EUR"], ["£", "GBP"], ["¥", "JPY"], ["₩", "KRW"], ["₺", "TRY"], ["₱", "PHP"], ["฿", "THB"], ["₪", "ILS"], ["zł", "PLN"], ["Kč", "CZK"]];
/* Weaker hint when no currency is printed: the country in the address. */
const COUNTRY_CUR = [
  [/\bJORDAN\b|AQABA|AMMAN/i, "JOD"], [/\bKUWAIT/i, "KWD"], [/\bBAHRAIN|MANAMA/i, "BHD"], [/\bQATAR|DOHA\b/i, "QAR"], [/\bOMAN\b|MUSCAT/i, "OMR"],
  [/UNITED ARAB EMIRATES|\bUAE\b|DUBAI|ABU DHABI/i, "AED"], [/SAUDI|RIYADH/i, "SAR"], [/DJIBOUTI/i, "DJF"],
  [/GERMANY|DEUTSCHLAND|ITALY|ITALIA|SPAIN|ESPA[NÑ]A|PORTUGAL|BELGI|NETHERLANDS|GREECE|FRANCE|AUSTRIA/i, "EUR"],
  [/UNITED KINGDOM|\bENGLAND\b|SCOTLAND/i, "GBP"], [/\bJAPAN\b/i, "JPY"], [/\bKOREA\b/i, "KRW"], [/TURKEY|T[UÜ]RKIYE/i, "TRY"],
  [/POLAND|POLSKA/i, "PLN"], [/ROMANIA/i, "RON"], [/PHILIPPINES/i, "PHP"], [/THAILAND/i, "THB"]
];
const STRONG_BRAND = /(WESTIN|MARRIOTT|HILTON|HYATT|SHERATON|M[OÖ]VENPICK|RADISSON|INTERCONTINENTAL|KEMPINSKI|CROWNE PLAZA|HOLIDAY INN|HAMPTON INN|COURTYARD|FAIRFIELD|RESIDENCE INN|DRURY|BEST WESTERN|\bIBIS\b|NOVOTEL|RAMADA|WYNDHAM|LA QUINTA|COMFORT INN|EMBASSY SUITES|DOUBLETREE|FOUR POINTS|\bALOFT\b|SPRINGHILL|TOWNEPLACE|NAVY GATEWAY|AMERICAN AIRLINES|DELTA AIR|UNITED AIRLINES|SOUTHWEST AIR|ALASKA AIR|LUFTHANSA|ROYAL JORDANIAN|QATAR AIRWAYS|EMIRATES|TURKISH AIRLINES|\bHERTZ\b|\bAVIS\b|ENTERPRISE RENT|\bSIXT\b|EUROPCAR|BUDGET RENT|\bALAMO\b|NATIONAL CAR|\bUBER\b|\bLYFT\b|\bSHELL\b|\bESSO\b|\bEXXON|\bARAL\b|CHEVRON|\bEXCHANGE\b|\bAAFES\b|SHOPPETTE|NAVY EXCHANGE|\bNEX\b)/i;
const GEN_BRAND = /\b(HOTEL|INN|INNS|RESORT|SUITES|LODGE|LODGING|AIRLINES?|AIRWAYS|RENT ?A ?CAR|TAXI|STATION)\b/i;
const DEC3 = new Set(["JOD", "KWD", "BHD", "OMR", "TND", "LYD", "IQD"]);
const CAT_HINTS = [
  ["doc", /MEMORANDUM FOR|^\s*SUBJ(ECT)?\s*:|DEPARTMENT OF THE (AIR FORCE|ARMY|NAVY)|DEPARTMENT OF DEFENSE|\b(AF|DD|DA|SF)\s*(IMT|FORM)\s*\d{2,5}|CERTIFICATION AND MPO/im],
  ["lodging", /\bHOTEL|\bINN\b|\bINNS\b|LODG|SUITES|FOLIO|\bROOM\b|GUEST|RESORT|MARRIOTT|HILTON|HAMPTON|HOLIDAY INN|HYATT|SHERATON|WESTIN|NAVY GATEWAY|ARRIVAL|DEPARTURE DATE/i],
  ["rental", /RENT[ -]?A[ -]?CAR|CAR RENTAL|\bHERTZ\b|\bAVIS\b|ENTERPRISE|\bBUDGET\b|NATIONAL CAR|\bSIXT\b|EUROPCAR|ALAMO|DOLLAR RENT|THRIFTY|RENTAL AGREEMENT/i],
  ["baggage", /BAGGAGE|CHECKED BAG|EXCESS BAG|BAG FEE/i],
  ["airfare", /AIRLINES?|AIRWAYS|E-?TICKET|BOARDING|FLIGHT|ITINERARY RECEIPT|PASSENGER RECEIPT/i],
  ["ctofee", /\bSATO\b|AGENT FEE|SERVICE FEE.*TRAVEL|\bCTO\b|ADTRAV|CWT/i],
  ["fuel", /\bFUEL|GALLONS?|\bGAL\b|LITERS?|LITRE|UNLEADED|DIESEL|\bPUMP\b|SHELL|EXXON|ESSO|\bARAL\b|CHEVRON|\bBP\b|TEXACO|SUNOCO|CITGO|MARATHON|AAFES.*GAS/i],
  ["taxi", /\bTAXI|\bCAB\b|\bUBER\b|\bLYFT\b|SHUTTLE|\bBOLT\b|FREENOW|RAIL|\bTRAIN|DEUTSCHE BAHN|\bDB\b/i],
  ["parking", /PARKING|\bGARAGE\b|PARKHAUS|PARK AND FLY/i]
];
const TOTAL_WORDS = /(GRAND\s*TOTAL|\bTOTAL\b|AMOUNT\s*(DUE|PAID|CHARGED)|BALANCE\s*DUE|SUMME|GESAMT|BETRAG|ZU\s*ZAHLEN|TOTALE|MONTANT|IMPORTE|TOTAAL)/i;
const PAY_WORDS = /(\bBAR\b|KARTE|VISA|PAYMENT|MASTERCARD|\bAMEX\b|\bCASH\b|\bPAID\b|CHARGED|EC-?CARD|GIROCARD|\bDEBIT\b|\bCREDIT\b)/i;
const NOT_TOTAL = /(SUB\s*-?\s*TOTAL|\bTAX\b|\bVAT\b|MWST|\bUST\b|NETTO|\bNET\b|\bTIP\b|CHANGE|R(UE|Ü)CKGELD|WECHSELGELD|DISCOUNT|SAVINGS|\bRATE\b|PER NIGHT|POINTS|CASH ?BACK|EUR\s*\/\s*L|\/\s*L\b|\/\s*LTR|\/GAL|RATION)/i;

function amountsIn(line, dec3) {
  const out = [];
  const d = dec3 ? "\\d{2,3}" : "\\d{2}";
  // Not part of a longer number or a date like 27.09.26
  const re = new RegExp(`(?:^|[^\\d.,])(\\d{1,3}(?:[.,\\s']\\d{3})*[.,]${d}|\\d+[.,]${d})(?![\\d]|[.,]\\d)`, "g");
  let m;
  while ((m = re.exec(line))) { const v = parseAmount(m[1].replace(/[\s']/g, ""), dec3); if (v != null && v > 0 && v < 1000000) out.push(v); }
  return out;
}

function datesIn(text, ctx) {
  const found = [];
  const push = (y, m, d, i) => {
    y = +y; m = +m; d = +d;
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return;
    found.push({ iso: `${y}-${pad2(m)}-${pad2(d)}`, i });
  };
  const euro = ctx.currency && ctx.currency !== "USD";
  let m;
  const reISO = /\b(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})\b/g;
  while ((m = reISO.exec(text))) push(m[1], m[2], m[3], m.index);
  const reDot = /\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b/g;
  while ((m = reDot.exec(text))) push(m[3], m[2], m[1], m.index);
  const reSl = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/g;
  while ((m = reSl.exec(text))) {
    const a = +m[1], b = +m[2];
    if (a > 12) push(m[3], b, a, m.index);
    else if (b > 12) push(m[3], a, b, m.index);
    else if (euro) push(m[3], b, a, m.index);
    else push(m[3], a, b, m.index);
  }
  const mon = "(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*";
  const reDMY = new RegExp(`\\b(\\d{1,2})[ -]?${mon}[ -,]*(\\d{2,4})\\b`, "gi");
  while ((m = reDMY.exec(text))) push(m[3], MON.findIndex(x => x.toUpperCase() === m[2].slice(0, 3).toUpperCase()) + 1, m[1], m.index);
  const reMDY = new RegExp(`\\b${mon}\\.? (\\d{1,2}),? (\\d{4})\\b`, "gi");
  while ((m = reMDY.exec(text))) push(m[3], MON.findIndex(x => x.toUpperCase() === m[1].slice(0, 3).toUpperCase()) + 1, m[2], m.index);
  return found;
}

function guessFields(text, ctx) {
  ctx = ctx || {};
  const g = {};
  const rawLines = text.split(/\n/).map(s => s.trim()).filter(Boolean);
  const lines = rawLines.map(s => s.replace(/\s+/g, " "));
  const upper = text.toUpperCase();

  // Currency: codes count double; symbols only count right next to a number (logos misread as £ are common).
  const score = {};
  const add = (c, n) => { if (n) score[c] = (score[c] || 0) + n; };
  CUR_HINTS.forEach(([re, cur]) => add(cur, 2 * (text.match(new RegExp(re.source, "gi")) || []).length));
  CUR_SYMS.forEach(([sym, cur]) => add(cur, (text.match(new RegExp(`${sym}\\s?\\d|\\d\\s?${sym}`, "g")) || []).length));
  add("USD", 2 * (text.match(/\bUSD\b/g) || []).length + (text.match(/\$\s?\d/g) || []).length);
  const best = Object.keys(score).sort((a, b) => score[b] - score[a])[0];
  if (best) g.currency = best;
  if (!g.currency) for (const [re, cur] of COUNTRY_CUR) if (re.test(text)) { g.currency = cur; break; }
  const dec3 = DEC3.has(g.currency || ctx.currency);

  for (const [cat, re] of CAT_HINTS) if (re.test(upper)) { g.category = cat; break; }

  // Total: biggest amount on a "total" line, then on a "paid by card/cash" line, then anywhere.
  const onLines = re => {
    let best = null;
    lines.forEach((l, i) => {
      if (!re.test(l) || NOT_TOTAL.test(l)) return;
      let vals = amountsIn(l, dec3);
      if (!vals.length && lines[i + 1] && !/[A-Za-z]{3}/.test(lines[i + 1])) vals = amountsIn(lines[i + 1], dec3);
      vals.forEach(v => { if (best == null || v > best) best = v; });
    });
    return best;
  };
  let amt = onLines(TOTAL_WORDS);
  g.amountFrom = "total";
  if (amt == null) {
    amt = onLines(PAY_WORDS); g.amountFrom = "paid";
    // Paid up front, then part refunded at checkout: the stay cost is the difference.
    if (amt != null) {
      let refund = 0;
      lines.forEach(l => { if (/REFUND|RUECKERSTATTUNG|R[ÜU]CKZAHLUNG/i.test(l)) { const v = amountsIn(l, dec3); if (v.length) refund += Math.max.apply(null, v); } });
      if (refund > 0 && refund < amt) { amt = Math.round((amt - refund) * 1000) / 1000; g.amountFrom = "paid-refund"; }
    }
  }
  const all = [];
  lines.forEach(l => { if (!NOT_TOTAL.test(l) && !/\d\d[./-]\d\d[./-]\d\d/.test(l)) amountsIn(l, dec3).forEach(v => all.push(v)); });
  // The total usually shows up more than once (charges, payment, card slip): note the most repeated amount.
  const freq = {};
  all.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
  const rep = Object.keys(freq).map(Number).sort((a, b) => freq[b] - freq[a] || b - a)[0];
  if (rep != null && freq[rep] >= 2) g.repeated = rep;
  if (amt == null && all.length) { amt = Math.max.apply(null, all); g.amountFrom = "any"; }
  if (amt != null) g.amount = amt; else delete g.amountFrom;

  // Dates: prefer ones inside the trip window.
  const ds = datesIn(text, { currency: g.currency || ctx.currency });
  const lo = ctx.start ? addDays(ctx.start, -60) : "2000-01-01", hi = ctx.end ? addDays(ctx.end, 30) : "2100-01-01";
  const inWin = ds.filter(d => d.iso >= lo && d.iso <= hi);
  const pool = inWin.length ? inWin : ds;
  if (pool.length) {
    const near = re => { for (const l of lines) if (re.test(l)) { const d = datesIn(l, { currency: g.currency || ctx.currency }); const ok = d.filter(x => x.iso >= lo && x.iso <= hi); if (ok.length) return ok[0].iso; } return null; };
    const arr = near(/ARRIV|CHECK.?IN|ANREISE|\bIN\s*:|PICK.?UP|PICKED UP/i);
    const dep = near(/DEPART|CHECK.?OUT|ABREISE|\bOUT\s*:|RETURN(ED)?/i);
    const sorted = pool.map(d => d.iso).sort();
    g.date = arr || sorted[0];
    g.endDate = dep || (sorted.length > 1 ? sorted[sorted.length - 1] : null);
    if (g.endDate && g.endDate < g.date) g.endDate = null;
    g.firstDate = pool[0].iso;
  }

  // Vendor: a named brand anywhere (logo, footer, "thank you for staying at"), else a line with a
  // generic word like HOTEL or INN, else the first strong line near the top.
  const tidy = l => l.replace(/^THE(?=[A-Z]{4})/i, "THE ").replace(/[^A-Za-z0-9&' .-]/g, " ").replace(/\b(FOLIO|INVOICE|RECEIPT|RECHNUNG)\b/gi, "").replace(/\s+/g, " ").trim();
  const good = l => { const letters = (l.match(/[A-Za-z]/g) || []).length; return letters >= 4 && letters >= l.length * 0.6 && l.length <= 45; };
  const skip = /^(RECEIPT|WELCOME|INVOICE|GUEST FOLIO|FOLIO|RECHNUNG|QUITTUNG|TAX INVOICE|THANK|COPY|CUSTOMER|MERCHANT|DATE|TIME|TEL|PHONE|FAX|WWW|HTTP|PLEASE|MR\b|MRS\b|MS\b|NAME|ROOM|ARRIVAL|DEPARTURE|PAGE|MEMBERSHIP|COMPANY|CASHIER)/i;
  const brandCands = [];
  lines.forEach(l => {
    const m = STRONG_BRAND.exec(l);
    if (!m) return;
    let start = m.index;
    const before = l.slice(0, start);
    const the = /THE\s*$/i.exec(before);
    if (the) start = the.index;
    const piece = tidy(l.slice(start).split(/\s{3,}/)[0]).split(" ").filter(w => !/\d/.test(w)).slice(0, 6).join(" ");
    if (piece.length >= 4) brandCands.push(piece);
  });
  // Rank: named most often (page headers repeat it), then two or more words, then nearest the top.
  const norm = x => x.toUpperCase().replace(/[^A-Z]/g, "");
  const count = c => brandCands.filter(o => norm(o) === norm(c)).length;
  const okC = brandCands.filter(c => !/@|\.COM\b|WWW|HTTP/i.test(c));
  okC.sort((a, b) => (count(b) - count(a)) || ((b.split(" ").length >= 2) - (a.split(" ").length >= 2)) || (brandCands.indexOf(a) - brandCands.indexOf(b)));
  brandCands.length = 0; okC.forEach(c => brandCands.push(c));
  const segs = [];
  rawLines.forEach(l => l.split(/\s{3,}/).forEach(x => { const t = tidy(x); if (t) segs.push(t); }));
  const gens = segs.filter(l => GEN_BRAND.test(l) && good(l) && !skip.test(l) && !/THANK|STAYING|WELCOME/i.test(l));
  const generic = gens.find(l => !/^(AIR FORCE INNS?|NAVY GATEWAY INNS?( AND SUITES)?|IHG ARMY HOTELS?)$/i.test(l)) || gens[0];
  const top = lines.slice(0, 8).map(tidy).find(l => good(l) && !skip.test(l));
  const vend = brandCands[0] || generic || top || "";
  if (vend.length >= 3) g.vendor = vend.slice(0, 40);

  // Memos: the SUBJECT line is the title, and the memo's date is usually the first date on the page.
  const subj = lines.map(l => /^\s*SUBJ(?:ECT)?\s*[:.;]\s*(.{3,})$/i.exec(l)).find(Boolean);
  if (subj) g.title = subj[1].replace(/\s+/g, " ").trim().slice(0, 80);
  if (!g.title) {
    // Forms: the form number plus the heading, like "AF IMT 1881 HOSTILE FIRE PAY CERTIFICATION AND MPO".
    const fm = /\b(AF|DD|DA|SF|NAVPERS|OPNAV)\s*(IMT|FORM|FM)?\s*(\d{2,5}[A-Z]?)\b/i.exec(text);
    const fid = fm ? [fm[1].toUpperCase(), fm[2] ? fm[2].toUpperCase() : "", fm[3]].filter(Boolean).join(" ") : "";
    const tops = [];
    rawLines.slice(0, 12).forEach(l => l.split(/\s{3,}/).forEach(x => { x = x.trim(); if (x) tops.push(x); }));
    const cands = tops.slice(0, 10).filter(x => {
      const up = (x.match(/[A-Z]/g) || []).length, low = (x.match(/[a-z]/g) || []).length;
      return x.split(/\s+/).length >= 3 && x.length <= 70 && up >= 10 && low <= up * 0.1 &&
        !/DEPARTMENT OF|MEMORANDUM|^CUI\b|UNCLASSIFIED|CONTROLLED|PRIVACY ACT|(NUMBER|DATE|NAME|NO\.?)$/i.test(x);
    });
    // A form's title names what it is; field labels are shorter.
    const score = x => x.length + (/CERTIFICAT|REQUEST|AUTHORI[SZ]ATION|APPLICATION|STATEMENT|WORKSHEET|VOUCHER|ORDERS?\b|RECORD|AGREEMENT|REPORT|ACKNOWLEDG|ENTITLEMENT|ALLOWANCE/i.test(x) ? 40 : 0);
    const heading = cands.sort((a, b) => score(b) - score(a))[0];
    const head = heading ? heading.replace(/[^A-Za-z0-9 &'\/-]/g, " ").replace(/\s+/g, " ").trim() : "";
    if (fid || head) g.title = [fid, head].filter(Boolean).join(" ").slice(0, 80);
  }
  if (ds.length) g.docDate = ds.slice().sort((a, b) => a.i - b.i)[0].iso;

  // Flight route like "MCI - PHL" or "MCI to PHL"
  const rt = /\b([A-Z]{3})\s*(?:-|–|TO|>|→)\s*([A-Z]{3})\b/.exec(upper);
  if (rt && !/USD|EUR|GBP|TAX/.test(rt[0])) g.route = `${rt[1]}-${rt[2]}`;
  return g;
}

/* Several separate invoices in one receipt (a hotel that bills each week): add up each page's
   total and span all their dates. One folio over several pages keeps its single total. */
function invoiceId(t) {
  const m = /(RECHNUNG\s*-?\s*NR|INVOICE\s*(?:NO|NUMBER|#)|FOLIO\s*(?:NO|NUMBER|#)|RECEIPT\s*(?:NO|#)|CONFIRMATION\s*(?:NO|#))\.?\s*[:#]?\s*([A-Z0-9-]{3,})/i.exec(t || "");
  return m ? m[2].toUpperCase() : "";
}
function aggregateGuess(texts, ctx) {
  texts = (texts || []).filter(t => t && t.trim());
  const whole = guessFields(texts.join("\n"), ctx);
  if (texts.length < 2) return whole;
  const per = texts.map(t => guessFields(t, Object.assign({}, ctx, { currency: whole.currency || ctx.currency })));
  const ids = texts.map(invoiceId);
  const named = ids.filter(Boolean);
  // Separate invoices: two or more different invoice numbers (the same number on every page is one long invoice).
  const byIds = named.length >= 2 && new Set(named).size === named.length;
  // A page with its own invoice number counts even when its total line was hard to read.
  // ...using the amount repeated on that page rather than the biggest number on it.
  per.forEach((g, i) => { if (byIds && ids[i] && g.amountFrom === "any") { if (g.repeated) g.amount = g.repeated; else g.amount = 0; } });
  const inv = per.filter((g, i) => g.amount > 0 && (/^(total|paid)/.test(g.amountFrom || "") || (byIds && ids[i])));
  if (inv.length < 2) return whole;
  const byDates = !named.length && new Set(inv.map(g => g.firstDate || g.date).filter(Boolean)).size >= 2;
  if (!byIds && !byDates) return whole;
  const sum = Math.round(inv.reduce((a, g) => a + g.amount, 0) * 1000) / 1000;
  const dates = [];
  per.forEach(g => { if (g.date) dates.push(g.date); if (g.endDate) dates.push(g.endDate); });
  dates.sort();
  return Object.assign({}, whole, { amount: sum, amountFrom: "sum", invoices: inv.length, date: dates[0] || whole.date, endDate: dates.length > 1 ? dates[dates.length - 1] : whole.endDate });
}

if (typeof module !== "undefined" && module.exports) module.exports = { guessFields, amountsIn, datesIn, aggregateGuess };
