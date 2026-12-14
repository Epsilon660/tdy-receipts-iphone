/* Citi government card (CitiManager) statement parser.
   Works in the app (window.Statement) and in Node (module.exports) for tests.
   Keeps only transaction data: no name, address or account number. */
(function (root) {
  "use strict";

  const MONEY = /^\$?-?[\d,]+\.\d\d$/;
  const cents = s => Math.round(parseFloat(String(s).replace(/[$,]/g, "")) * 100);

  function clusterRows(items) {
    const sorted = items.filter(i => i.str && i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    for (const it of sorted) {
      const last = rows[rows.length - 1];
      if (last && Math.abs(last.y - it.y) <= 2.5) last.items.push(it);
      else rows.push({ y: it.y, items: [it] });
    }
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      r.text = r.items.map(i => i.str.trim()).join(" ").replace(/\s+/g, " ").trim();
    }
    return rows;
  }

  const TXN = /^(\d\d)\/(\d\d)\s+(\d\d)\/(\d\d)\s+(\d{4})\s+(\d{10,30})\s+(\d{1,4})\s+(.*?)\s+(-?[\d,]+\.\d\d)(\s+CR)?$/;
  const STOP = /^(\.|Memo Section|FINANCE CHARGE SUMMARY|Page \d+ of \d+|Account:|Transactions|Post Trans|Post|Date Date|NOTICE:|Type of Balance)/i;

  function mccCategory(mcc, desc) {
    const m = parseInt(mcc, 10), d = (desc || "").toUpperCase();
    if (/AGENT FEE|TRAVEL AGENCY|\bSATO\b|\bCWT\b|ADTRAV|OMEGA WORLD/.test(d) || m === 4722 || m === 4723) return "ctofee";
    if (/CROSS BORDER|FOREIGN TRANS(ACTION)? FEE|INTERNATIONAL (TRANSACTION|SERVICE) FEE/.test(d)) return "fee";
    if ((m >= 3000 && m <= 3299) || m === 4511 || m === 4582) return /\bBAG/.test(d) ? "baggage" : "airfare";
    if ((m >= 3351 && m <= 3500) || m === 7512 || m === 7513 || m === 7519) return "rental";
    if ((m >= 3501 && m <= 3999) || m === 7011 || m === 7012) return "lodging";
    if (m === 5541 || m === 5542 || m === 5983 || m === 5172) return "fuel";
    if (m === 4121 || m === 4111 || m === 4112 || m === 4131 || m === 4789) return "taxi";
    if (m === 7523) return "parking";
    if (m === 6010 || m === 6011) return "cash";
    return "other";
  }

  function mdy(s) { // 07/12/2026 or 07/14/26 -> 2026-07-12
    const m = /(\d\d)\/(\d\d)\/(\d{2,4})/.exec(s || "");
    if (!m) return "";
    const y = m[3].length === 2 ? "20" + m[3] : m[3];
    return `${y}-${m[1]}-${m[2]}`;
  }

  function parseDetails(lines) {
    const out = { extra: [] };
    for (const t of lines) {
      let m;
      let used = false;
      if ((m = /CHECK IN:\s*(\d\d\/\d\d\/\d{2,4})/i.exec(t))) { out.checkIn = mdy(m[1]); used = true; }
      if ((m = /FOREIGN CURRENCY:\s*([\d,]+\.\d+)\s*([A-Z]{3})?/i.exec(t))) { out.foreignAmount = parseFloat(m[1].replace(/,/g, "")); if (m[2]) out.foreignCurrency = m[2].toUpperCase(); used = true; }
      if ((m = /CONVERSION DATE:\s*(\d\d\/\d\d\/\d{2,4})/i.exec(t))) { out.conversionDate = mdy(m[1]); used = true; }
      if ((m = /RATE:\s*([\d.]+)/i.exec(t))) { out.rate = parseFloat(m[1]); used = true; }
      if ((m = /DEPARTURE:\s*(\d\d\/\d\d\/\d{2,4})/i.exec(t))) { out.departure = mdy(m[1]); used = true; }
      const route = /^([A-Z]{3})((?:\s+[A-Z0-9]{2}\s+[A-Z]\s+[A-Z]{3})+)$/.exec(t.trim());
      if (route) {
        const ports = [route[1]].concat((route[2].match(/\s[A-Z]\s+([A-Z]{3})/g) || []).map(x => x.trim().slice(-3)));
        out.route = ports.join("-");
        used = true;
      }
      if (!used) {
        const clean = t.replace(/\b[A-Z'\-]+\/[A-Z'\- ]+\b/g, "").trim(); // drop passenger names like SMITH/JOHN
        if (clean && clean.length <= 40) out.extra.push(clean);
      }
    }
    if (out.foreignAmount && !out.foreignCurrency) out.foreignCurrency = "";
    return out;
  }

  function parseRows(pages) {
    const res = { closingDate: "", summary: {}, transactions: [], warnings: [] };
    const allRows = [];
    pages.forEach((items, pi) => clusterRows(items).forEach(r => { r.page = pi; allRows.push(r); }));

    const firstText = allRows.filter(r => r.page === 0).map(r => r.text).join("\n");
    const grab = re => { const m = re.exec(firstText); return m ? cents(m[1]) : null; };
    const cd = /Statement Closing Date\s+(\d\d\/\d\d\/\d{4})/i.exec(firstText) || /Closing Date\s+(\d\d\/\d\d\/\d{4})/i.exec(firstText);
    res.closingDate = cd ? mdy(cd[1]) : "";
    res.summary = {
      previous: grab(/Previous Balance\s+\$?([\d,]+\.\d\d)/i),
      payments: grab(/\bPayments\s+\$?([\d,]+\.\d\d)/i),
      credits: grab(/\bCredits\s+\$?([\d,]+\.\d\d)/i),
      purchases: grab(/Purchases (?:&|and) Other Charges\s+\$?([\d,]+\.\d\d)/i),
      cash: grab(/Cash Transactions\s+\$?([\d,]+\.\d\d)/i),
      cashFees: grab(/Cash Transaction Fees\s+\$?([\d,]+\.\d\d)/i),
      interest: grab(/Interest Charges\s+\$?([\d,]+\.\d\d)/i),
      newBalance: grab(/New Balance\s+\$?([\d,]+\.\d\d)/i)
    };
    if (!res.closingDate) res.warnings.push("Couldn't find the statement closing date.");
    const cy = res.closingDate ? parseInt(res.closingDate.slice(0, 4), 10) : new Date().getFullYear();
    const cm = res.closingDate ? parseInt(res.closingDate.slice(5, 7), 10) : 12;
    const fullDate = (mm, dd) => `${parseInt(mm, 10) > cm ? cy - 1 : cy}-${mm}-${dd}`;

    let cur = null;
    const flush = () => { if (cur) { finishTxn(cur); res.transactions.push(cur); cur = null; } };
    function finishTxn(t) {
      Object.assign(t, parseDetails(t._details));
      delete t._details;
      delete t._descX;
    }
    for (const r of allRows) {
      const m = TXN.exec(r.text);
      if (m) {
        flush();
        const descItem = r.items.find((it, i) => i >= 5 && it.str.trim() && !MONEY.test(it.str.trim()));
        cur = {
          postDate: fullDate(m[1], m[2]),
          transDate: fullDate(m[3], m[4]),
          mcc: m[5],
          ref: m[6],
          line: parseInt(m[7], 10),
          desc: m[8].replace(/\s+/g, " ").trim(),
          amount: cents(m[9]),
          credit: !!m[10],
          _descX: descItem ? descItem.x : 0,
          _details: []
        };
        continue;
      }
      if (!cur) continue;
      if (STOP.test(r.text)) { flush(); continue; }
      if (cur._descX && r.items[0].x < cur._descX - 8) { flush(); continue; }
      cur._details.push(r.text);
    }
    flush();

    // Classify, link fees to their charge, pair refunds with charges.
    const txns = res.transactions;
    txns.forEach(t => {
      t.id = [t.ref, t.transDate, t.amount, t.credit ? "C" : "D", t.mcc].join("|");
      t.category = mccCategory(t.mcc, t.desc);
      if (t.credit && /PAYMENT|PYMT|THANK YOU/i.test(t.desc)) t.kind = "payment";
      else if (t.category === "fee") t.kind = "fee";
      else if (t.credit) t.kind = "credit";
      else t.kind = "charge";
    });
    txns.filter(t => t.kind === "fee").forEach(f => {
      const parent = txns.find(p => p !== f && p.ref === f.ref && p.kind === "charge");
      if (parent) f.parentId = parent.id;
    });
    const merchantKey = d => (d || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 10);
    txns.filter(t => t.kind === "credit").forEach(c => {
      const cands = txns.filter(d => d.kind === "charge" && merchantKey(d.desc) === merchantKey(c.desc) && d.transDate <= c.transDate && (!c.checkIn || !d.checkIn || c.checkIn === d.checkIn));
      cands.sort((a, b) => (b.transDate > a.transDate ? 1 : -1));
      if (cands[0]) c.refundOf = cands[0].id;
    });

    // Totals check against the statement summary.
    const debit = txns.filter(t => !t.credit).reduce((s, t) => s + t.amount, 0);
    const credit = txns.filter(t => t.credit).reduce((s, t) => s + t.amount, 0);
    const S = res.summary;
    const expDebit = (S.purchases || 0) + (S.cash || 0) + (S.cashFees || 0) + (S.interest || 0);
    const expCredit = (S.credits || 0) + (S.payments || 0);
    res.check = {
      debitFound: debit, debitExpected: S.purchases == null ? null : expDebit,
      creditFound: credit, creditExpected: S.credits == null ? null : expCredit
    };
    res.verified = S.purchases != null && debit === expDebit && credit === expCredit;
    if (!txns.length) res.warnings.push("No transactions were found. This may not be a Citi government card statement.");
    else if (!res.verified) res.warnings.push("The transactions found don't add up to the statement totals, so a line may have been missed. Check this statement's charges against the paper copy.");
    return res;
  }

  async function parsePdf(pdfjsLib, data) {
    const doc = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
    const pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      pages.push(tc.items.map(i => ({ str: i.str, x: i.transform[4], y: i.transform[5] })));
    }
    const allText = pages.map(p => p.map(i => i.str).join(" ")).join(" ");
    const res = parseRows(pages);
    res.looksLikeCiti = /CITIBANK|Citi/i.test(allText) && /Transactions/i.test(allText);
    try { await doc.destroy(); } catch (e) { /* ignore */ }
    return res;
  }

  const api = { parseRows, parsePdf, mccCategory, clusterRows };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Statement = api;
})(typeof window !== "undefined" ? window : globalThis);
