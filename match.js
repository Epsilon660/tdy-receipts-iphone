/* Card check: match statement charges to receipts for one TDY. */
"use strict";

function merchantKey(d) { return String(d || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 10); }

/* Does the name on the receipt match the merchant on the statement? ("Hotel Bitburg" and
   "HOTEL BITBURG BITBURG", "The Westin" and "WESTIN HOTEL KN. AQABA") */
const NAME_FILLER = new Set(["HOTEL", "HOTELS", "INNS", "THE", "AND", "LODGING", "LODGE", "RESORT", "SUITES", "SUITE", "GMBH", "RENTAL", "RENT", "CARS", "FRONT", "DESK"]);
const nameWords = s => String(s || "").toUpperCase().replace(/[^A-Z ]/g, " ").split(/\s+/).filter(w => w.length >= 4 && !NAME_FILLER.has(w));
function sameName(vendor, desc) {
  const d = nameWords(desc), d5 = new Set(d.map(w => w.slice(0, 5)));
  return nameWords(vendor).some(w => d.includes(w) || d5.has(w.slice(0, 5)));
}
const sumAmt = a => a.reduce((s, t) => s + t.amount, 0);

function buildGroups() {
  const all = DB.allTxns().filter(t => t.kind !== "payment");
  const groups = [], byId = new Map();
  all.filter(t => t.kind === "charge").forEach(c => { const g = { id: c.id, charge: c, fees: [], credits: [], category: c.category }; groups.push(g); byId.set(c.id, g); });
  all.filter(t => t.kind === "fee").forEach(f => {
    const g = f.parentId && byId.get(f.parentId);
    if (g) g.fees.push(f); else groups.push({ id: f.id, charge: f, fees: [], credits: [], category: "other", standalone: "fee" });
  });
  // Refunds can land on a later statement: pair them with the charge from the same merchant.
  const used = new Set(all.filter(t => t.kind === "credit" && t.refundOf && byId.has(t.refundOf)).map(t => t.refundOf));
  all.filter(t => t.kind === "credit" && !(t.refundOf && byId.has(t.refundOf))).forEach(c => {
    const k = merchantKey(c.desc);
    const cands = all.filter(d => d.kind === "charge" && merchantKey(d.desc) === k && d.transDate <= c.transDate && dayDiff(d.transDate, c.transDate) <= 90 && d.amount >= c.amount);
    cands.sort((a, b) => ((c.checkIn && a.checkIn === c.checkIn ? 0 : 1) - (c.checkIn && b.checkIn === c.checkIn ? 0 : 1)) || (used.has(a.id) - used.has(b.id)) || (a.transDate < b.transDate ? 1 : -1));
    if (cands[0]) { c.pairedWith = cands[0].id; used.add(cands[0].id); }
  });
  all.filter(t => t.kind === "credit").forEach(c => {
    const g = (c.refundOf && byId.get(c.refundOf)) || (c.pairedWith && byId.get(c.pairedWith));
    if (g) g.credits.push(c); else groups.push({ id: c.id, charge: c, fees: [], credits: [], category: c.category, standalone: "credit" });
  });
  groups.forEach(g => {
    g.gross = g.charge.amount;
    g.feeTotal = sumAmt(g.fees);
    g.creditTotal = sumAmt(g.credits);
    g.net = g.standalone === "credit" ? -g.charge.amount : g.gross + g.feeTotal - g.creditTotal;
    g.date = g.charge.transDate;
    g.receipts = [];
  });
  return groups;
}

function receiptWindow(r) {
  const a = validISO(r.date) ? r.date : null;
  const b = validISO(r.endDate) ? r.endDate : a;
  return a ? [addDays(a, -60), addDays(b, 7)] : null;
}

/* Citi prints 3-decimal currencies (JOD, KWD) rounded, so foreign amounts match within a cent or so. */
const nearForeign = (a, b, n) => Math.abs(a - b) <= 0.011 * (n || 1) + 0.0005;

/* A receipt can carry its foreign total, a USD total you typed, or both: matching tries each. */
function amountVariants(r) {
  const out = [];
  const usdOnly = !r.currency || r.currency === "USD";
  if (r.amount > 0) out.push(Object.assign({}, r, { currency: usdOnly ? "USD" : r.currency, usd: null }));
  if (!usdOnly && r.usd > 0) out.push(Object.assign({}, r, { amount: r.usd, currency: "USD", usd: null }));
  return out;
}

function exactOne(g, r) {
  if (r.currency === "USD") {
    const rc = toCents(r.amount);
    return [g.gross, g.net, g.gross + g.feeTotal, g.gross - g.creditTotal, g.net - g.feeTotal].includes(rc);
  }
  const c = g.charge;
  if (!(c.foreignAmount && c.foreignCurrency === r.currency)) return false;
  const credF = g.credits.reduce((a, cr) => a + (cr.foreignCurrency === r.currency ? cr.foreignAmount || 0 : 0), 0);
  return nearForeign(c.foreignAmount, r.amount) || (credF > 0 && nearForeign(c.foreignAmount - credF, r.amount));
}
const exactAmount = (g, r) => amountVariants(r).some(v => exactOne(g, v));

function closeAmount(g, r) {
  if (amountVariants(r).some(v => {
    if (v.currency === "USD") { const rc = toCents(v.amount); return [g.gross, g.net].some(x => Math.abs(x - rc) <= Math.max(200, x * 0.01)); }
    const c = g.charge;
    return !!(c.foreignAmount && c.foreignCurrency === v.currency && Math.abs(c.foreignAmount - v.amount) <= Math.max(1, c.foreignAmount * 0.01));
  })) return true;
  const est = receiptUSD(r);
  return est != null && Math.abs(g.gross - toCents(est)) <= g.gross * 0.05;
}

function pairScore(g, r) {
  let s = 0;
  const win = receiptWindow(r);
  if (win && (g.date < win[0] || g.date > win[1])) return -1;
  if (win) s += 20 - Math.min(15, Math.abs(dayDiff(r.date, g.date)) * 0.25);
  if (g.charge.checkIn && validISO(r.date) && g.charge.checkIn === r.date) s += 30;
  if (g.category === r.category) s += 10;
  if (g.charge.route && r.route && nameToken(r.route, "").t === g.charge.route) s += 10;
  return s;
}

function cardCheck(trip) {
  const groups = buildGroups();
  const receipts = DB.tripReceipts(trip.id);
  const cardReceipts = receipts.filter(r => !catOf(r.category).doc && (r.payment || "gtcc") === "gtcc");
  const s = trip.start, e = trip.end;
  const inCore = g => g.date >= addDays(s, -3) && g.date <= addDays(e, 5);
  const inNear = g => g.date >= addDays(s, -60) && g.date <= addDays(e, 30);
  const rById = new Map(receipts.map(r => [r.id, r]));
  const used = new Set();

  groups.forEach(g => {
    g.excluded = trip.exclude.includes(g.id);
    g.included = !g.excluded && (inCore(g) || trip.include.includes(g.id) || !!trip.links[g.id]);
    g.near = !g.included && inNear(g);
  });

  // 1. Links you made yourself.
  Object.keys(trip.links).forEach(gid => {
    const g = groups.find(x => x.id === gid), r = rById.get(trip.links[gid]);
    if (g && r) { g.receipts.push(r); g.how = "linked"; used.add(r.id); }
  });

  // 2. Exact amount matches (also pulls in early bookings, like airfare bought weeks ahead).
  const pairs = [];
  groups.forEach(g => {
    if (g.receipts.length || g.excluded || g.standalone || !(g.included || g.near)) return;
    cardReceipts.forEach(r => {
      if (used.has(r.id) || trip.unlinks[g.id] === r.id || !exactAmount(g, r)) return;
      const sc = pairScore(g, r);
      if (sc >= 0) pairs.push({ g, r, sc });
    });
  });
  pairs.sort((a, b) => b.sc - a.sc);
  pairs.forEach(({ g, r }) => {
    if (used.has(r.id) || g.receipts.length) return;
    g.receipts.push(r); g.how = "auto"; used.add(r.id);
    if (!g.included) { g.included = true; g.near = false; g.pulledIn = true; }
  });

  // 3. One folio for a long stay, paid as several card charges (deposits, mid-stay and checkout).
  const folios = [];
  cardReceipts.filter(r => !used.has(r.id) && (r.category === "lodging" || r.category === "rental")).forEach(r0 => amountVariants(r0).some(r => {
    if (used.has(r0.id)) return true;
    const from = validISO(r.date) ? addDays(r.date, -3) : addDays(s, -3);
    const to = addDays(validISO(r.endDate) ? r.endDate : e, 7);
    const foreign = r.currency && r.currency !== "USD";
    const pool = groups.filter(g => g.included && !g.receipts.length && !g.standalone && (g.category === "lodging" || g.category === r.category) &&
      g.date >= from && g.date <= to && (!foreign || g.charge.foreignCurrency === r.currency));
    const byM = {};
    pool.forEach(g => { const k = merchantKey(g.charge.desc); (byM[k] = byM[k] || []).push(g); });
    for (const k in byM) {
      const set = byM[k].slice(0, 12);
      if (set.length < 2) continue;
      const credits = groups.filter(g => g.standalone === "credit" && merchantKey(g.charge.desc) === k && g.date >= from && g.date <= to);
      const credUSD = credits.reduce((a, g) => a + g.charge.amount, 0);
      const credF = credits.reduce((a, g) => a + (g.charge.foreignCurrency === r.currency ? g.charge.foreignAmount || 0 : 0), 0);
      const rc = toCents(r.amount);
      let hit = null;
      for (let mask = 3; mask < (1 << set.length) && !hit; mask++) {
        const pick = set.filter((_, i) => mask & (1 << i));
        if (pick.length < 2) continue;
        // A folio's total can be before or after refunds and with or without card fees: try each.
        if (foreign) {
          const gross = pick.reduce((a, g) => a + (g.charge.foreignAmount || 0), 0);
          const paired = pick.reduce((a, g) => a + g.credits.reduce((x, c) => x + (c.foreignCurrency === r.currency ? c.foreignAmount || 0 : 0), 0), 0);
          const n = pick.length + credits.length;
          if ([gross, gross - paired, gross - paired - credF].some(v => nearForeign(v, r.amount, n))) hit = pick;
        } else {
          const gross = pick.reduce((a, g) => a + g.gross, 0), fees = pick.reduce((a, g) => a + g.feeTotal, 0), paired = pick.reduce((a, g) => a + g.creditTotal, 0);
          const opts = [];
          [gross, gross + fees].forEach(base => [0, paired, paired + credUSD].forEach(c => opts.push(base - c)));
          if (opts.some(v => Math.abs(v - rc) <= pick.length)) hit = pick;
        }
      }
      if (hit) {
        hit.forEach(g => { g.receipts.push(r0); g.how = "split"; });
        used.add(r0.id);
        folios.push({ r: r0, k, from, to, groups: hit });
        return true;
      }
    }
    return false;
  }));

  // 3b. A folio whose charges aren't all on imported statements yet: the hotel's own charges
  // inside the stay still belong to it, as long as they don't add up to more than the folio.
  cardReceipts.filter(r => !used.has(r.id) && (r.category === "lodging" || r.category === "rental") && r.vendor).forEach(r0 => amountVariants(r0).some(r => {
    if (used.has(r0.id)) return true;
    const from = validISO(r.date) ? addDays(r.date, -3) : addDays(s, -3);
    const to = addDays(validISO(r.endDate) ? r.endDate : e, 7);
    const foreign = r.currency && r.currency !== "USD";
    const pool = groups.filter(g => g.included && !g.receipts.length && !g.standalone && (g.category === "lodging" || g.category === r.category) &&
      g.date >= from && g.date <= to && sameName(r0.vendor, g.charge.desc) && (!foreign || g.charge.foreignCurrency === r.currency));
    if (!pool.length) return false;
    const found = foreign
      ? pool.reduce((a, g) => a + (g.charge.foreignAmount || 0) - g.credits.reduce((x, c) => x + (c.foreignCurrency === r.currency ? c.foreignAmount || 0 : 0), 0), 0)
      : pool.reduce((a, g) => a + g.net, 0) / 100;
    const tol = foreign ? 0.011 * pool.length + 0.0005 : 0.01 * pool.length;
    if (found > r.amount + tol) return false;
    pool.forEach(g => { g.receipts.push(r0); g.how = "split"; });
    used.add(r0.id);
    folios.push({ r: r0, k: merchantKey(pool[0].charge.desc), from, to, groups: pool, missing: Math.round((r.amount - found) * 1000) / 1000, missingCur: foreign ? r.currency : "USD" });
    return true;
  }));

  // 4. Close but not exact: suggest, you confirm.
  groups.forEach(g => {
    if (!g.included || g.receipts.length || g.standalone) return;
    let best = null;
    cardReceipts.forEach(r => {
      if (used.has(r.id) || trip.unlinks[g.id] === r.id || !closeAmount(g, r)) return;
      const sc = pairScore(g, r);
      if (sc >= 0 && (!best || sc > best.sc)) best = { r, sc };
    });
    if (best) { g.suggest = best.r; used.add(best.r.id); }
  });

  // Status for each charge.
  const included = groups.filter(g => g.included).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  included.forEach(g => {
    const usd = g.net / 100;
    g.required = !g.standalone && g.net > 0 && receiptRequired(g.category, usd).req;
    if (g.receipts.length) { g.status = "ok"; g.label = g.how === "split" ? "Matched: part of one folio" : g.how === "linked" ? "Receipt linked" : "Receipt matched"; }
    else if (trip.covered[g.id] != null) { g.status = "ok"; g.label = "Covered: " + (trip.covered[g.id] || "marked by you"); }
    else if (g.standalone === "credit") {
      const f = folios.find(f => f.k === merchantKey(g.charge.desc) && g.date >= f.from && g.date <= f.to);
      g.status = f ? "ok" : "off"; g.label = f ? "Refund on the matched folio" : "Refund";
      if (f) g.folioOf = f.r;
    }
    else if (g.net <= 0) { g.status = "off"; g.label = "Refunded"; }
    else if (g.suggest) { g.status = "warn"; g.label = "Check this match"; }
    else if (g.required) { g.status = "bad"; g.label = "Missing receipt"; }
    else { g.status = "off"; g.label = "No receipt needed"; }
  });

  // Official numbers for foreign receipts once the card charge is known.
  const official = {};
  included.forEach(g => {
    if (g.receipts.length !== 1 || g.how === "split") return;
    const r = g.receipts[0], c = g.charge;
    if (!r.currency || r.currency === "USD" || !c.foreignAmount) return;
    official[r.id] = {
      usdCents: c.amount, feeCents: g.feeTotal, totalCents: c.amount + g.feeTotal,
      rate: c.foreignAmount ? (c.amount / 100) / c.foreignAmount : null,
      date: c.conversionDate || c.transDate, groupId: g.id
    };
  });

  const folioInfo = {};
  folios.forEach(f => {
    folioInfo[f.r.id] = { count: f.groups.length, missing: f.missing > 0.01 ? f.missing : 0, missingCur: f.missingCur };
  });
  folios.forEach(f => {
    const r = f.r;
    if (!r.currency || r.currency === "USD") return;
    const usd = f.groups.reduce((a, g) => a + g.charge.amount, 0);
    const fee = f.groups.reduce((a, g) => a + g.feeTotal, 0);
    const credits = f.groups.reduce((a, g) => a + g.creditTotal, 0) + included.filter(g => g.folioOf === r).reduce((a, g) => a + g.charge.amount, 0);
    const foreign = f.groups.reduce((a, g) => a + (g.charge.foreignAmount || 0), 0);
    official[r.id] = {
      usdCents: usd - credits, feeCents: fee, totalCents: usd - credits + fee, refundCents: credits,
      rate: foreign ? (f.groups.reduce((a, g) => a + g.charge.amount, 0) / 100) / foreign : null,
      date: f.groups[0].charge.conversionDate || f.groups[0].date,
      charges: f.groups.map(g => ({ date: g.date, foreign: g.charge.foreignAmount, cur: g.charge.foreignCurrency, usd: g.charge.amount, fee: g.feeTotal })),
      multi: true, missing: f.missing > 0.01 && f.missingCur === r.currency ? f.missing : 0
    };
  });

  const matchedIds = new Set();
  included.forEach(g => g.receipts.forEach(r => matchedIds.add(r.id)));
  const notOnCard = cardReceipts.filter(r => !matchedIds.has(r.id) && !included.some(g => g.suggest === r));
  const paidOther = receipts.filter(r => !catOf(r.category).doc && (r.payment || "gtcc") !== "gtcc");
  const nearby = groups.filter(g => g.near || (g.excluded && inNear(g))).sort((a, b) => (a.date < b.date ? -1 : 1));

  const req = included.filter(g => g.required || g.status === "ok" && !g.standalone && g.net > 0 && receiptRequired(g.category, g.net / 100).req);
  const newest = DB.data.statements.reduce((m, st) => (st.closingDate > m ? st.closingDate : m), "");
  return {
    groups: included, nearby, notOnCard, paidOther, official, folioInfo,
    counts: {
      bad: included.filter(g => g.status === "bad").length,
      warn: included.filter(g => g.status === "warn").length,
      ok: included.filter(g => g.status === "ok").length,
      required: req.length,
      covered: req.filter(g => g.status === "ok").length
    },
    cardNet: included.reduce((a, g) => a + g.net, 0),
    newestClosing: newest,
    statementsCoverTrip: !!newest && newest >= addDays(e, 3)
  };
}

/* Receipt-level status used on the Receipts tab. */
function receiptStatuses(trip) {
  if (!DB.data.statements.length) return { map: {}, official: {} };
  const cc = cardCheck(trip);
  const map = {};
  cc.groups.forEach(g => {
    g.receipts.forEach(r => { map[r.id] = "ok"; });
    if (g.suggest) map[g.suggest.id] = "warn";
  });
  return { map, official: cc.official };
}
