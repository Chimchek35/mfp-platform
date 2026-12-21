// Adoption and Efficiency: state, the entry path, the two-question investment
// gate, the module score and the plan output. Pure functions only, so the
// contract, the screens and the download all read the same answers.

export const AE_DEFAULT = {
  stage: 1,
  pathChoice: null,
  prelim: {},
  inventory: [],
  inventoryTouched: false,
  review: {},
  fit: {},
  fitNotes: {},
  candidates: [],
  gate: { discountRate: "", stressCut: "25", localThreshold: "" },
  nextReviewDate: "",
};

export const MOVEMENTS = [
  { id: "start", label: "Start" },
  { id: "baseline", label: "Baseline" },
  { id: "review", label: "Review what is already here" },
  { id: "decide", label: "Decide what is next" },
];

export const AE_STAGES = [
  { n: 1, movement: "start", label: "Before you start" },
  { n: 2, movement: "baseline", label: "Efficiency baseline" },
  { n: 3, movement: "baseline", label: "Adoption inventory" },
  { n: 4, movement: "review", label: "Post-season review" },
  { n: 5, movement: "review", label: "Fit with the farm's edge" },
  { n: 6, movement: "decide", label: "Candidates" },
  { n: 7, movement: "decide", label: "Does it pay?" },
  { n: 8, movement: "decide", label: "Can the farm carry it?" },
  { n: 9, movement: "decide", label: "Adoption plan" },
];

export const ITEM_TYPES = [["equipment", "Equipment"], ["precision", "Precision tech"], ["software", "Software"], ["practice", "Practice"]];
export const TYPE_LABEL = Object.fromEntries(ITEM_TYPES);
export const REVIEW_VERDICTS = [["scale", "Scale it"], ["keep", "Keep"], ["fix", "Fix"], ["cut", "Cut"]];
export const REVIEW_LABEL = Object.fromEntries(REVIEW_VERDICTS);
export const FIT_CHOICES = [["supports", "Supports"], ["neutral", "Neutral"], ["against", "Works against"]];
export const MAX_CANDIDATES = 3;
export const DEFAULT_RATE = 8;
export const DEFAULT_STRESS = 25;
export const DEFAULT_DSCR = 1.25;

export const num = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = parseFloat(String(v).replace(/[$,%\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const clean = (s) => String(s || "").trim();
export const uid = () => Math.random().toString(36).slice(2, 10);

// ── Entry path ────────────────────────────────────────────────────────────
export const PATHS = [
  { id: "full", label: "Full", why: "Financial Analysis is complete, so both gate checks and the efficiency ratios run on your statements." },
  { id: "preliminary", label: "Preliminary", why: "Financial Analysis is not complete, so the carry-it check uses the key numbers you entered. Finish Financial Analysis before signing anything." },
  { id: "qualitative", label: "Qualitative", why: "No numbers yet. You review what you have and test fit; the gate shows only whether an investment pays, never a go or not-now verdict." },
];
export const PATH_LABEL = Object.fromEntries(PATHS.map((p) => [p.id, p.label]));
const RANK = { full: 3, preliminary: 2, qualitative: 1 };

export const PRELIM_FIELDS = [
  ["gross", "Gross revenue"],
  ["opex", "Operating expenses"],
  ["totalAssets", "Total assets"],
  ["currentAssets", "Current assets"],
  ["currentLiab", "Current liabilities"],
  ["debtPayments", "Annual debt payments (principal and interest)"],
  ["nibi", "Net income before interest"],
];
export const prelimComplete = (p) => PRELIM_FIELDS.every(([k]) => num((p || {})[k]) !== null);

export const autoPath = (financial, prelim) =>
  financial?.completed ? "full" : prelimComplete(prelim) ? "preliminary" : "qualitative";

// The farmer can move down a path but never up past what the data supports.
export function pathOf(ae, financial) {
  const auto = autoPath(financial, ae.prelim);
  const choice = ae.pathChoice && RANK[ae.pathChoice] ? ae.pathChoice : auto;
  return RANK[choice] <= RANK[auto] ? choice : auto;
}
export const pathOptions = (auto) => PATHS.filter((p) => RANK[p.id] <= RANK[auto]);

// ── Baseline ──────────────────────────────────────────────────────────────
// Preliminary baseline from the farmer's own numbers. Fixed thresholds only,
// labeled as such, because these are not statements.
export function prelimBaseline(prelim) {
  const p = prelim || {};
  const gross = num(p.gross), opex = num(p.opex), assets = num(p.totalAssets);
  const oer = gross && opex !== null ? (opex / gross) * 100 : null;
  const at = gross && assets ? (gross / assets) * 100 : null;
  const st = (v, good, bad, lower) => (v === null ? "blank" : lower ? (v <= good ? "strong" : v <= bad ? "watch" : "vuln") : (v >= good ? "strong" : v >= bad ? "watch" : "vuln"));
  return {
    oer: oer === null ? null : { value: oer, status: st(oer, 65, 80, true), bench: "Strong under 65% (general band)" },
    assetTurnover: at === null ? null : { value: at, status: st(at, 40, 20, false), bench: "Strong over 40% (general band)", landExcluded: false },
  };
}

export const STATUS_LABEL = { strong: "Strong", watch: "Watch", vuln: "Vulnerable", blank: "Not entered" };
const STATUS_RANK = { vuln: 0, watch: 1, strong: 2 };

// The category reports its weakest scored member, like the rest of the app.
export function weakestOf(rows) {
  const scored = rows.filter((r) => r && r.status && r.status !== "blank");
  if (!scored.length) return null;
  return scored.reduce((w, r) => (STATUS_RANK[r.status] < STATUS_RANK[w.status] ? r : w));
}

export function baselineRows(path, efficiency, prelim) {
  if (path === "full" && efficiency) {
    return [
      efficiency.oer && { key: "oer", label: "Operating expense ratio", ...efficiency.oer, fmt: "pct" },
      efficiency.assetTurnover && { key: "assetTurnover", label: efficiency.assetTurnover.landExcluded ? "Operating asset turnover (land excluded)" : "Asset turnover", ...efficiency.assetTurnover, fmt: "pct" },
      efficiency.machCostPerAcre !== null && efficiency.machCostPerAcre !== undefined && { key: "machCost", label: "Machinery cost per acre", value: efficiency.machCostPerAcre, status: "blank", bench: null, fmt: "acre", noBand: true },
      efficiency.labor && { key: "labor", label: "Labor efficiency", ...efficiency.labor, fmt: "pct" },
    ].filter(Boolean);
  }
  if (path === "preliminary") {
    const b = prelimBaseline(prelim);
    return [
      b.oer && { key: "oer", label: "Operating expense ratio", ...b.oer, fmt: "pct", entered: true },
      b.assetTurnover && { key: "assetTurnover", label: "Asset turnover", ...b.assetTurnover, fmt: "pct", entered: true },
    ].filter(Boolean);
  }
  return [];
}

// ── Inventory ─────────────────────────────────────────────────────────────
export const blankItem = (patch = {}) => ({ id: uid(), item: "", type: "equipment", year: "", cost: "", annualCost: "", purpose: "", ...patch });

const PROFILE_KEYS = [
  ["equipment", "equipment"], ["machinery", "equipment"], ["technology", "precision"], ["precisionTech", "precision"],
  ["precisionAg", "precision"], ["software", "software"], ["practices", "practice"], ["conservationPractices", "practice"],
];

// Seeds the inventory from Farm Profile text fields until the farmer edits it.
export function seedInventory(profile) {
  const out = [];
  for (const [key, type] of PROFILE_KEYS) {
    const v = profile?.[key];
    const list = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,;\n]/) : [];
    list.map(clean).filter(Boolean).slice(0, 12).forEach((item) => out.push(blankItem({ item, type, seeded: true })));
  }
  return out;
}

export function resolveAe(ae, profile) {
  const a = ae && typeof ae === "object" ? { ...AE_DEFAULT, ...ae } : { ...AE_DEFAULT };
  if (!a.inventoryTouched && !(a.inventory || []).length) a.inventory = seedInventory(profile);
  a.gate = { ...AE_DEFAULT.gate, ...(a.gate || {}) };
  return a;
}

export const namedItems = (ae) => (ae.inventory || []).filter((i) => clean(i.item));

// Default next review: after the farm's next harvest, approximated as November 15.
export function defaultReviewDate(now = new Date()) {
  const y = now.getMonth() > 10 || (now.getMonth() === 10 && now.getDate() >= 15) ? now.getFullYear() + 1 : now.getFullYear();
  return `${y}-11-15`;
}
export const reviewDateOf = (ae) => clean(ae.nextReviewDate) || defaultReviewDate();
export const reviewDateIsDefault = (ae) => !clean(ae.nextReviewDate);

export const reviewedItems = (ae) => namedItems(ae).filter((i) => (ae.review || {})[i.id]?.verdict);
export const stillCosts = (ae, i) => num(i.annualCost) > 0 || num((ae.review || {})[i.id]?.repairCost) > 0;

// ── Candidates ────────────────────────────────────────────────────────────
export const blankCandidate = (patch = {}) => ({
  id: uid(), name: "", type: "equipment", source: "own", cost: "", benefit: "", life: "",
  financed: false, down: "", term: "5", rate: "", hoursSaved: "", relievesRole: "", ...patch,
});

// Matched solutions, aimed at whichever efficiency ratio is weakest.
const MATCHED = {
  oer: [{ name: "Variable-rate seeding and fertilizer", type: "precision", why: "Aimed at input cost, the largest share of operating expense." }],
  assetTurnover: [{ name: "Share or custom-hire one underused machine instead of replacing it", type: "equipment", why: "Aimed at asset turnover: the same revenue from less capital." }],
  labor: [{ name: "Auto-steer and section control on the main tractor", type: "precision", why: "Aimed at labor efficiency: fewer operator hours per acre.", laborSaving: true }],
};
export function matchedSolutions(rows) {
  const weak = weakestOf(rows.filter((r) => !r.noBand));
  if (!weak || weak.status === "strong") return { weak, list: [] };
  return { weak, list: MATCHED[weak.key] || [] };
}

// ── Gate math ─────────────────────────────────────────────────────────────
export function pays(cost, benefit, life, ratePct) {
  if (!(cost > 0) || benefit === null || !(life > 0)) return null;
  const r = (ratePct ?? DEFAULT_RATE) / 100;
  let pv = 0;
  for (let t = 1; t <= Math.round(life); t++) pv += benefit / Math.pow(1 + r, t);
  return {
    payback: benefit > 0 ? cost / benefit : null,
    roi: (benefit * life - cost) / cost,
    npv: -cost + pv,
  };
}

export function annualPayment(principal, ratePct, years) {
  if (!(principal > 0) || !(years > 0)) return 0;
  const r = (ratePct ?? DEFAULT_RATE) / 100;
  return r === 0 ? principal / years : (principal * r) / (1 - Math.pow(1 + r, -years));
}

const BORROW_RX = /capital|borrow|debt|loan|financ/i;
export function borrowingRules(vision) {
  const rules = vision?.data?.rules || [];
  return rules.filter((r) => (r.binds || []).some((b) => BORROW_RX.test(b)));
}
// A borrowing rule that names a coverage figure ("keep DSCR above 1.35x") sets the bar.
export function dscrRule(vision) {
  for (const r of borrowingRules(vision)) {
    if (!/coverage|dscr/i.test(r.statement)) continue;
    const m = r.statement.match(/(\d+(?:\.\d+)?)\s*x?/i);
    const v = m ? parseFloat(m[1]) : null;
    if (v && v >= 1 && v <= 3) return { value: v, source: "your Strategic Vision rule", statement: r.statement };
  }
  return { value: DEFAULT_DSCR, source: "default", statement: null };
}

export function discountRateOf(ae, efficiency) {
  const own = num(ae.gate?.discountRate);
  if (own !== null) return { value: own, source: "entered by you" };
  if (efficiency?.borrowingRate) return { value: efficiency.borrowingRate, source: "Financial Analysis" };
  return { value: DEFAULT_RATE, source: "default, change it" };
}
export function stressOf(ae) {
  const own = num(ae.gate?.stressCut);
  return own !== null && own >= 0 && own < 100 ? { value: own, source: own === DEFAULT_STRESS ? "default, change it" : "entered by you" } : { value: DEFAULT_STRESS, source: "default, change it" };
}

export function thresholdOf(team, ae) {
  const t = num(team?.data?.ownersThreshold);
  if (t !== null) return { value: t, source: "Team and Structure" };
  const own = num(ae.gate?.localThreshold);
  return own !== null ? { value: own, source: "entered by you" } : { value: null, source: null };
}

// What the farm's books look like before the purchase.
export function carryBase(path, efficiency, prelim) {
  if (path === "full" && efficiency) {
    return { numerator: efficiency.dscrNumerator, debt: efficiency.debtService || 0, wc: efficiency.workingCapital, source: "Financial Analysis" };
  }
  if (path === "preliminary") {
    if (prelimComplete(prelim)) {
      const p = prelim;
      return { numerator: num(p.nibi), debt: num(p.debtPayments) || 0, wc: num(p.currentAssets) - num(p.currentLiab), source: "entered by you" };
    }
    if (efficiency) return { numerator: efficiency.dscrNumerator, debt: efficiency.debtService || 0, wc: efficiency.workingCapital, source: "Financial Analysis" };
  }
  return null;
}

function carryCheck(base, c, stressBenefit, rate, minDscr) {
  const cost = num(c.cost) || 0;
  const down = c.financed ? Math.min(cost, num(c.down) || 0) : cost;
  const term = num(c.term) || 5;
  const loanRate = num(c.rate) ?? rate;
  const payment = c.financed ? annualPayment(cost - down, loanRate, term) : 0;
  const debtAfter = (base.debt || 0) + payment;
  const dscrBefore = base.debt > 0 && base.numerator !== null ? base.numerator / base.debt : null;
  const dscrAfter = debtAfter > 0 && base.numerator !== null ? (base.numerator + stressBenefit) / debtAfter : null;
  const wcAfter = base.wc === null || base.wc === undefined ? null : base.wc - down;
  return {
    payment, down, term, loanRate, dscrBefore, dscrAfter, wcBefore: base.wc, wcAfter,
    dscrOk: dscrAfter === null || dscrAfter >= minDscr,
    wcOk: wcAfter === null ? null : wcAfter > 0,
  };
}

// Names the one change that would let the carry-it check pass.
function conditionFor(base, c, stressBenefit, rate, minDscr, check) {
  if (!check.dscrOk) {
    if (c.financed) {
      for (let t = (num(c.term) || 5) + 1; t <= 20; t++) {
        if (carryCheck(base, { ...c, term: String(t) }, stressBenefit, rate, minDscr).dscrOk) return { text: `if financed over ${t} years instead of ${num(c.term) || 5}`, financing: true };
      }
    }
    return { text: `if debt service coverage is rebuilt to ${minDscr.toFixed(2)} before the purchase`, financing: false };
  }
  if (check.wcOk === false) {
    if (!c.financed) {
      const cost = num(c.cost) || 0;
      const alt = carryCheck(base, { ...c, financed: true, down: String(Math.round(cost * 0.2)), term: "7" }, stressBenefit, rate, minDscr);
      if (alt.dscrOk && alt.wcOk) return { text: "if financed over 7 years with 20% down instead of paid in cash", financing: true };
    }
    const short = Math.ceil(Math.abs(check.wcAfter || 0) + 1);
    return { text: `if working capital is rebuilt first (about $${short.toLocaleString("en-US")} more)`, financing: false };
  }
  return null;
}

export function gateFor(ae, c, ctx) {
  const { path, efficiency, prelim, vision, team } = ctx;
  const cost = num(c.cost), benefit = num(c.benefit), life = num(c.life);
  const rate = discountRateOf(ae, efficiency);
  const stress = stressOf(ae);
  const threshold = thresholdOf(team, ae);
  const below = threshold.value !== null && cost !== null && cost < threshold.value;
  const base = pays(cost, benefit, life, rate.value);
  const stressBenefit = benefit === null ? null : benefit * (1 - stress.value / 100);
  const stressed = pays(cost, stressBenefit, life, rate.value);
  const out = {
    id: c.id, name: clean(c.name), type: c.type, cost, benefit, life, below, threshold,
    rate, stress, ready: !!base, payback: base?.payback ?? null, roi: base?.roi ?? null, npv: base?.npv ?? null,
    stressNpv: stressed?.npv ?? null, stressPayback: stressed?.payback ?? null,
    paysUnderStress: stressed ? stressed.npv >= 0 : null,
    answerChanges: base && stressed ? (base.npv >= 0) !== (stressed.npv >= 0) : false,
    verdict: null, condition: null, financingCondition: false, reasons: [], preliminary: path === "preliminary",
    carry: null, minDscr: null,
  };
  if (!base || below) return out;
  out.reasons.push(out.paysUnderStress ? `Pays even with the benefit cut ${stress.value}% (net present value $${Math.round(out.stressNpv).toLocaleString("en-US")}).` : `Does not pay once the benefit is cut ${stress.value}% (net present value $${Math.round(out.stressNpv).toLocaleString("en-US")}).`);
  if (path === "qualitative") return out;

  const cb = carryBase(path, efficiency, prelim);
  if (!cb) return out;
  const rule = dscrRule(vision);
  out.minDscr = rule;
  const check = carryCheck(cb, c, stressBenefit, rate.value, rule.value);
  out.carry = { ...check, source: cb.source };
  if (check.dscrAfter !== null) out.reasons.push(`Debt service coverage after the purchase: ${check.dscrAfter.toFixed(2)} against ${rule.value.toFixed(2)} (${rule.source}).`);
  else out.reasons.push("No debt payments before or after, so coverage does not limit this purchase.");
  if (check.wcAfter !== null) out.reasons.push(`Working capital after the ${c.financed ? "down payment" : "cash purchase"}: $${Math.round(check.wcAfter).toLocaleString("en-US")}.`);

  const fails = (check.dscrOk ? 0 : 1) + (check.wcOk === false ? 1 : 0);
  if (!out.paysUnderStress) out.verdict = "not-now";
  else if (fails === 0) out.verdict = "go";
  else if (fails === 1) {
    out.verdict = "go-if";
    const cond = conditionFor(cb, c, stressBenefit, rate.value, rule.value, check);
    out.condition = cond?.text || null;
    out.financingCondition = !!cond?.financing;
  } else out.verdict = "not-now";
  return out;
}

export const VERDICT_LABEL = { go: "Go", "go-if": "Go if", "not-now": "Not now" };

export function gateAll(ae, ctx) {
  return (ae.candidates || []).filter((c) => clean(c.name)).slice(0, MAX_CANDIDATES).map((c) => gateFor(ae, c, ctx));
}

// Labor-saving adoptions: reviewed inventory items with hours saved, plus
// approved candidates that name hours saved or a role they relieve.
export function laborSaving(ae, gate) {
  const fromInventory = namedItems(ae)
    .filter((i) => num(ae.review?.[i.id]?.hoursSaved) > 0 && ae.review[i.id].verdict !== "cut")
    .map((i) => ({ item: clean(i.item), hoursSaved: num(ae.review[i.id].hoursSaved), relievesRole: clean(ae.review[i.id].relievesRole) || null, status: "in use" }));
  const fromCandidates = (ae.candidates || [])
    .filter((c) => clean(c.name) && (num(c.hoursSaved) > 0 || clean(c.relievesRole)))
    .map((c) => {
      const g = gate.find((x) => x.id === c.id);
      return g && (g.verdict === "go" || g.verdict === "go-if") ? { item: clean(c.name), hoursSaved: num(c.hoursSaved), relievesRole: clean(c.relievesRole) || null, status: g.verdict === "go" ? "approved" : "conditional" } : null;
    })
    .filter(Boolean);
  return [...fromInventory, ...fromCandidates];
}

// ── Module score (0 to 5) ─────────────────────────────────────────────────
export function moduleScore(ae, ctx, gate) {
  const items = namedItems(ae);
  const threshold = thresholdOf(ctx.team, ae).value !== null ? 1 : 0;
  const named = (ae.candidates || []).filter((c) => clean(c.name));
  const gated = named.length ? (gate.filter((g) => g.ready).length / named.length) * 1.5 : 0;
  const reviewed = items.length ? (reviewedItems(ae).length / items.length) * 1.5 : 0;
  const marked = items.filter((i) => ae.fit?.[i.id]);
  const fit = marked.length ? marked.filter((i) => ae.fit[i.id] === "supports").length / marked.length : 0;
  const total = Math.min(5, threshold + gated + reviewed + fit);
  return { total: Math.round(total * 10) / 10, parts: { threshold, gated, reviewed, fit } };
}

// ── Plan output ───────────────────────────────────────────────────────────
export function planOutput(ae, ctx, gate) {
  const path = ctx.path;
  const items = namedItems(ae);
  const costly = items.filter((i) => ["cut", "fix"].includes(ae.review?.[i.id]?.verdict) && stillCosts(ae, i));
  const ready = gate.filter((g) => g.verdict === "go" || g.verdict === "go-if");
  const date = reviewDateOf(ae);

  let ninety;
  if (path === "qualitative") ninety = { rule: 1, text: "Put the farm's records into one system (income, expenses, loans and equipment in one place) and finish Financial Analysis, so the next investment can get a real verdict." };
  else if (costly.length) {
    const i = costly[0], v = ae.review[i.id].verdict;
    ninety = { rule: 2, text: v === "cut" ? `Cut ${clean(i.item)}: cancel, sell or stop paying for it, since it still costs money and did not do what it was meant to.` : `Fix ${clean(i.item)}: it still costs money, so set what has to change by next season and who does it.` };
  } else if (ready.length) {
    const g = ready[0];
    ninety = { rule: 3, text: g.verdict === "go" ? `Get two or three written quotes for ${g.name}.` : `Meet the condition for ${g.name} (${g.condition || "see the carry-it check"}), then get quotes.` };
  } else ninety = { rule: 4, text: `Schedule the post-season review for ${date} and put it on the farm calendar.` };

  const twelve = [];
  if (path === "preliminary") twelve.push("Finish Financial Analysis so these preliminary verdicts can be confirmed before anything is signed.");
  costly.slice(ninety.rule === 2 ? 1 : 0, 2).forEach((i) => twelve.push(`${ae.review[i.id].verdict === "cut" ? "Cut" : "Fix"} ${clean(i.item)}.`));
  ready.slice(ninety.rule === 3 ? 1 : 0, 2).forEach((g) => twelve.push(`Bring ${g.name} back through the gate with real quotes.`));
  if (ninety.rule !== 4) twelve.push(`Hold the post-season review on ${date}.`);
  const tensions = items.filter((i) => ae.fit?.[i.id] === "against");
  if (tensions.length && twelve.length < 3) twelve.push(`Decide whether ${clean(tensions[0].item)} stays, given it works against the farm's edge.`);
  if (twelve.length < 2) twelve.push("Run every purchase over the owners' decision amount through both gate questions before signing.");

  const direction = path === "full"
    ? "Every major purchase passes both gate questions, every adoption is reviewed once a season, and the efficiency ratios move toward the strong band for the farm's peer class."
    : "Records live in one system, Financial Analysis is complete, and every major purchase gets a real go or not-now verdict before it is signed.";
  return { ninety, twelve: twelve.slice(0, 3), direction };
}

export function aeResults(ae, ctx) {
  const gate = gateAll(ae, ctx);
  return { path: ctx.path, gate, laborSaving: laborSaving(ae, gate) };
}
