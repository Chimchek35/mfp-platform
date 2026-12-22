// Records readiness layer for Financial Analysis. All state lives in `fa.records`.
// Evidence comes only from existing FA data; sample values never count.

let cfg = { generic: {}, convReady: () => false, nfiOf: () => null };

// App.jsx owns the sample figures, the accrual-conversion test and the NFI calculation.
// They are injected once so this folder never imports from the app shell.
export const configureRecords = (next) => { cfg = { ...cfg, ...next }; };

export const RECORD_IDS = ["income", "balance", "debt", "budget", "inventory"];

export const RECORD_ITEMS = [
  {
    id: "income", label: "Income history", flagName: "income history",
    full: "2–3 years of income statements or Schedule F",
    question: "Do you have income statements or Schedule F for the last 2–3 years?",
    matters: "Income statements are a yearly scorecard: what the farm took in, what it spent, and what was left. Looking at 2-3 years shows what is normal, so one great or terrible year does not mislead you. Schedule F is the farm income form filed with your tax return, so you may already have it.",
    why: "Several years of income show what is normal for your farm, not just one good or bad year. Every profitability ratio and the peer comparison start here.",
    enter: [{ stage: 4, label: "Upload statements (Stage 4)" }, { stage: 6, label: "Type the figures in (Stage 6)" }],
  },
  {
    id: "balance", label: "Current balance sheet", flagName: "a current balance sheet",
    full: "A current balance sheet",
    question: "Do you have a balance sheet from the last 12 months?",
    matters: "A balance sheet is a snapshot of one day: everything the farm owns on one side, everything it owes on the other. The difference is your net worth. Without it, a farm can show a profit and still be losing ground, and a lender will ask for it first.",
    why: "The balance sheet unlocks the liquidity and solvency ratios and shows whether net worth actually grew. Lenders ask for it first.",
    enter: [{ stage: 6, label: "Enter balance sheet (Stage 6)" }, { stage: 4, label: "Upload it (Stage 4)" }],
  },
  {
    id: "debt", label: "Debt schedule", flagName: "a list of your loans",
    full: "A list of loans with balances and payments",
    question: "Do you have a list of every loan with its balance and payment?",
    matters: "Loan payments are one of the biggest fixed costs on most farms. Listing each loan with its balance, interest rate and payment shows whether the farm earns enough to cover them, which is the first thing a lender checks before approving more credit.",
    why: "Loan balances and payments unlock debt service coverage, the number a lender looks at to decide whether the farm can carry more.",
    enter: [{ stage: 6, label: "Enter loan figures (Stage 6)" }],
  },
  {
    id: "budget", label: "This year's operating budget", flagName: "this year's operating budget",
    full: "This year's operating budget",
    question: "Do you have an operating budget for this year?",
    matters: "An operating budget is a plan for the year: what you expect to earn and spend, and when. Farm money arrives in lumps (harvest, sales) but bills come all year, so a budget shows months where cash runs short before you are in the middle of one.",
    why: "A budget shows what the year should look like, so cash gaps can be seen before they happen. It also drives the working capital view.",
    enter: [{ stage: 5, label: "Enter budget (Stage 5)" }],
  },
  {
    id: "inventory", label: "Year-end inventory counts", flagName: "year-end inventory counts",
    full: "Year-end inventory counts (for the accrual view)",
    question: "Do you count grain, livestock and supplies on hand at year end?",
    matters: "Grain in the bin or cattle in the pen on December 31 is value you own but have not yet turned into cash. Counting it at year end means this year's income is not understated or overstated just because a sale slipped into the next year.",
    why: "Inventory counts let us convert cash records to the accrual view, which is the fair way to compare one year with another and with peers.",
    enter: [{ stage: 2, label: "Open the conversion questions (Stage 2)", question: 3 }],
  },
];

const OPTION_TITLES = [
  "Do it yourself with a spreadsheet or farm accounting software",
  "A bookkeeper",
  "A farm business management program (many state extension services run one)",
  "Your accountant",
];

// One concrete first step per option, per item. Edit here; the view reads it as-is.
export const HOW_TO = {
  income: [
    "Pull the last three Schedule F forms from your tax returns and list gross income and total expenses for each year in one sheet.",
    "Ask for a year-by-year income statement, not just the tax return. Many bookkeepers can produce one from the same books.",
    "Ask your state extension office whether a farm business management program serves your county. They build these every year.",
    "Request three years of income statements from your accountant's files. Most can send them the same week.",
  ],
  balance: [
    "List everything the farm owns and owes today in two columns: assets on one side, debts on the other. Round to the nearest thousand.",
    "Ask your bookkeeper to build a balance sheet as of a single date, such as December 31 or the day your loans renew.",
    "Ask the program coordinator whether they build a year-end balance sheet as part of enrollment.",
    "Ask your accountant for a balance sheet at market value, not only tax basis, and the same one from a year earlier.",
  ],
  debt: [
    "Make a table with one row per loan: lender, balance, interest rate, annual payment and due date. Your lender statements have all of it.",
    "Give your bookkeeper last year's year-end loan statements and ask for a debt schedule that ties to the balance sheet.",
    "Bring the loan statements to your program advisor. A debt schedule is a standard part of the work.",
    "Ask your accountant for the debt schedule they used for last year's return and update the balances.",
  ],
  budget: [
    "Start from last year's actual income and expenses, adjust for this year's prices and acres, and write down one total for each.",
    "Ask your bookkeeper to turn last year's books into a budget template you can edit each season.",
    "Ask your extension or management program for their operating budget template. Many are free.",
    "Ask your accountant to project this year's income and expenses from last year's figures and expected changes.",
  ],
  inventory: [
    "Walk the bins, pens and shop on the last day of the year. Write down bushels, head and major supplies, with a price for each.",
    "Give your bookkeeper a simple year-end count sheet so the numbers land in the books every year.",
    "Ask the program for their year-end inventory worksheet. It is built for exactly this.",
    "Ask your accountant which inventory counts they need at year end, and put the date on your calendar.",
  ],
};

export const optionTitle = (i) => OPTION_TITLES[i];

const today = () => new Date().toISOString().slice(0, 10);

export const emptyRecords = () => ({
  checkedAt: null,
  answers: { income: "", balance: "", balanceAsOf: "", debt: "", budget: "", budgetYear: null, inventory: "" },
  advisor: { verified: false, name: "", date: "" },
  dismissed: { reconcile: false },
  returnTo: null,
  coverSeen: false,
  reachedStage: 0,
});

// Fills any piece an older or partial record lacks, so callers never branch on shape.
export const baseRecords = (r) => {
  const e = emptyRecords();
  const x = r && typeof r === "object" ? r : {};
  return {
    ...e, ...x,
    answers: { ...e.answers, ...(x.answers || {}) },
    advisor: { ...e.advisor, ...(x.advisor || {}) },
    dismissed: { ...e.dismissed, ...(x.dismissed || {}) },
  };
};

export const patchRecords = (fa, patch) => ({ ...fa, records: { ...baseRecords(fa.records), ...patch } });

export const openRecords = (fa, focus, forceCover) => patchRecords(fa, { returnTo: fa.stage || 1, focus: focus || null, forceCover: !!forceCover });

export const closeRecords = (fa) => {
  const r = baseRecords(fa.records);
  return { ...fa, stage: r.returnTo || fa.stage || 1, records: { ...r, returnTo: null, focus: null } };
};

export const recordsViewOpen = (fa) => fa?.records?.returnTo != null;

// Evidence helpers --------------------------------------------------------

// A value is real only if it is non-empty and either imported or different from the sample.
export function isRealFaValue(fa, field) {
  if (typeof field === "string" && field.startsWith("budget:")) {
    const key = field.slice(7);
    const b = fa?.budget || {};
    return String(b[key] ?? "").trim() !== "" && (b.sources?.[key] === "import" || cfg.generic[key] === undefined || String(b[key]).trim() !== String(cfg.generic[key]).trim());
  }
  const v = String(fa?.s3vals?.[field] ?? "").trim();
  if (!v) return false;
  if (fa?.s3src?.[field]) return true;
  return v !== String(cfg.generic[field] ?? "").trim();
}

const real = (fa, ...fields) => fields.every((f) => isRealFaValue(fa, f));
const positive = (fa, f) => isRealFaValue(fa, f) && Number(fa.s3vals[f]) > 0;

export function hasFaFinancialData(fa) {
  const keys = Object.keys(fa?.s3vals || {});
  return keys.some((k) => isRealFaValue(fa, k)) || real(fa, "budget:annualIncome") || real(fa, "budget:annualExpenses");
}

export function hasEvidence(fa, id) {
  switch (id) {
    case "income": return positive(fa, "gross") && positive(fa, "opex");
    case "balance": return real(fa, "currentAssets", "currentLiab", "endAssets", "endLiab");
    case "debt": return real(fa, "principal", "interest");
    case "budget": return real(fa, "budget:annualIncome", "budget:annualExpenses");
    case "inventory": return !!cfg.convReady(fa?.accounting);
    default: return false;
  }
}

const monthsSince = (ym) => {
  const m = /^(\d{4})-(\d{2})$/.exec(ym || "");
  if (!m) return null;
  const now = new Date();
  return (now.getFullYear() - Number(m[1])) * 12 + (now.getMonth() + 1 - Number(m[2]));
};

const STATUS_CHIP = {
  verified: "Confirmed",
  reported: "You said yes",
  missing: "Missing",
  outdated: "Out of date",
  unconfirmed: "Not confirmed yet",
};

// Statuses -----------------------------------------------------------------

export function itemStatus(fa, id) {
  const r = baseRecords(fa?.records);
  const a = r.answers;
  const advisor = !!r.advisor.verified;
  const age = id === "balance" ? monthsSince(a.balanceAsOf) : null;
  const stale = (id === "balance" && age !== null && age > 15) || (id === "budget" && a.budgetYear && Number(a.budgetYear) < new Date().getFullYear());
  let status;
  if (stale) status = "outdated";
  else if (hasEvidence(fa, id)) status = "verified";
  else if (a[id] === "yes") status = advisor ? "verified" : (baseRecords(fa?.records).reachedStage >= 6 ? "unconfirmed" : "reported");
  else status = "missing";
  const label = status === "verified" ? (advisor ? "Confirmed by advisor" : "Confirmed by your figures") : STATUS_CHIP[status];
  return { id, status, label, chip: status === "verified" ? "Confirmed" : STATUS_CHIP[status] };
}

export const recordItems = (fa) => RECORD_ITEMS.map((it) => ({ ...it, ...itemStatus(fa, it.id) }));

const MET = new Set(["verified", "reported", "unconfirmed"]);

export function recordsLevel(fa) {
  const s = Object.fromEntries(RECORD_IDS.map((id) => [id, MET.has(itemStatus(fa, id).status)]));
  if (!s.income) return 0;
  if (!(s.balance && s.debt && s.budget)) return 1;
  return s.inventory ? 3 : 2;
}

export function faReliability(fa) {
  const four = ["income", "balance", "debt", "budget"].every((id) => itemStatus(fa, id).status === "verified");
  if (recordsLevel(fa) >= 2 && four) return "Full";
  return hasFaFinancialData(fa) ? "Preliminary" : null;
}

export function recordsNextStep(fa) {
  return recordItems(fa).find((it) => ["missing", "outdated", "unconfirmed"].includes(it.status)) || null;
}

export const unmetItems = (fa) => recordItems(fa).filter((it) => it.status === "missing" || it.status === "outdated");

export const LEVEL_INFO = [
  { name: "Let's start with your records", rail: "Start here" },
  { name: "Partly ready", rail: "Partly ready" },
  { name: "Analysis-ready", rail: "✓ Ready" },
  { name: "Analysis-ready", rail: "✓ Ready" },
];

// Reconcile check ----------------------------------------------------------

export function netWorthGap(fa) {
  if (!real(fa, "beginAssets", "beginLiab", "endAssets", "endLiab") || !positive(fa, "gross")) return null;
  const nfi = cfg.nfiOf(fa);
  if (nfi === null || nfi === undefined || !Number.isFinite(nfi)) return null;
  const n = (k) => (isRealFaValue(fa, k) ? Number(fa.s3vals[k]) || 0 : 0);
  const expected = nfi - n("livingWithdrawals") - n("incomeTaxes");
  const actual = (n("endAssets") - n("endLiab")) - (n("beginAssets") - n("beginLiab"));
  const gap = Math.abs(actual - expected);
  return { gap, expected, actual, fires: gap > 0.25 * n("gross") };
}

// One Flag at a time for FA stages 4–7, in table order.
export function recordsFlag(fa) {
  if (!fa || fa.stage < 4 || fa.stage > 7 || recordsViewOpen(fa)) return null;
  const items = recordItems(fa);
  const un = items.find((it) => it.status === "unconfirmed");
  if (un) return { kind: "unconfirmed", focus: un.id, text: `We didn't find ${un.flagName} in your figures. Add it here.`, cta: "Add it" };
  const old = items.find((it) => it.status === "outdated" && (it.id === "balance" || it.id === "budget"));
  if (old) return { kind: "outdated", focus: old.id, text: `Your ${old.id === "balance" ? "balance sheet" : "operating budget"} is out of date. Refresh it.`, cta: "Refresh it" };
  const rec = netWorthGap(fa);
  if (rec?.fires && !baseRecords(fa.records).dismissed.reconcile) {
    return { kind: "reconcile", focus: "balance", text: "Your net worth change and income don't line up. This is often a missing item on one balance sheet, or family living draws. Worth a check.", cta: "Check records", dismissible: true };
  }
  return null;
}

export const recordsGateActive = (fa) => {
  const r = baseRecords(fa?.records);
  return !!r.retake || !r.checkedAt;
};

export const recordsPromptActive = () => false;

export const reliabilityTitle = (fa) => {
  const missing = recordItems(fa).filter((it) => it.status !== "verified").map((it) => it.label);
  return missing.length ? `Not yet confirmed: ${missing.join(", ")}` : "All records confirmed";
};

export { today };
