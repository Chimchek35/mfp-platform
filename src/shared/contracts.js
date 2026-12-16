// Shared data contracts between MFP modules.
//
// Each module publishes a small, versioned summary of its results that other
// modules read. When the modules become separate apps, this file becomes the
// shared @mfp/data package, so it must stay free of React and module internals.

export const CONTRACT_VERSION = 1;

export const MODULES = ["vision", "financial", "revenue", "risk", "legacy", "eagle-eye", "team"];

// Strategic Vision is free. Everything else is a purchase, and some purchases
// require others first (Revenue Diversification builds on Financial Analysis).
export const PRODUCTS = {
  vision: { label: "Strategic Vision", free: true, requires: [] },
  financial: { label: "Financial Analysis", free: false, requires: [] },
  revenue: { label: "Revenue Diversification", free: false, requires: ["financial"] },
  "eagle-eye": { label: "Eagle Eye Intelligence", free: false, requires: [], subscription: true },
  risk: { label: "Risk Ready", free: false, requires: [] },
  legacy: { label: "Legacy Acres", free: false, requires: [] },
  team: { label: "Team and Structure", free: false, requires: [] },
};

export const PAID_PRODUCTS = Object.keys(PRODUCTS).filter((key) => !PRODUCTS[key].free);

// What can be bought. The server charges from this table, never from the client,
// so it is the single source of truth for prices. Placeholder amounts for now.
export const OFFERS = {
  financial: { label: "Financial Analysis", grants: ["financial"], priceInCents: 9900, mode: "payment",
    description: "Cash flow, budgets, ratio scorecard and peer benchmarking for your operation." },
  revenue: { label: "Revenue Diversification", grants: ["revenue"], priceInCents: 7900, mode: "payment",
    description: "Test new income ideas against your people, equipment, market and finances." },
  "financial-revenue": { label: "Financial + Revenue bundle", grants: ["financial", "revenue"], priceInCents: 14900, mode: "payment",
    description: "Both planning modules together, at a lower price than buying them separately." },
  "eagle-eye": { label: "Eagle Eye Intelligence", grants: ["eagle-eye"], priceInCents: 12000, mode: "subscription", interval: "month",
    description: "Ongoing farm signals, market prices and source watch tuned to your profile." },
  risk: { label: "Risk Ready", grants: ["risk"], priceInCents: 9900, mode: "payment",
    description: "A written risk plan covering weather, markets, people and the unexpected." },
  legacy: { label: "Legacy Acres", grants: ["legacy"], priceInCents: 9900, mode: "payment",
    description: "Transition planning for senior and successor generations, side by side." },
  team: { label: "Team and Structure", grants: ["team"], priceInCents: 9900, mode: "payment",
    description: "Who is here, who decides what, and who does the work in three years." },
};

// The offers worth showing for a locked product, given what the user already owns.
export function offersFor(product, entitlements = []) {
  return Object.entries(OFFERS)
    .filter(([, offer]) => offer.grants.includes(product))
    .filter(([, offer]) => offer.grants.every((grant) => !entitlements.includes(grant)))
    .map(([id, offer]) => ({ id, ...offer }));
}

export const formatPrice = (offer) =>
  `$${(offer.priceInCents / 100).toFixed(offer.priceInCents % 100 ? 2 : 0)}${offer.mode === "subscription" ? `/${offer.interval}` : ""}`;

// Temporary free period: while this is true every module is open to everyone,
// on the hub and every module site, and the server allows saving for all of them.
// Set it to false to bring back paid unlocks; purchases already made are kept.
export const FREE_ACCESS = true;

export const owns = (entitlements, product) =>
  !!PRODUCTS[product] && (PRODUCTS[product].free || (entitlements || []).includes(product));

export const hasAccess = (entitlements, product) =>
  !!PRODUCTS[product] && (FREE_ACCESS || owns(entitlements, product));

const clean = (value, max = 2000) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const texts = (items, max = 40) => items.map((item) => clean(item.text)).filter(Boolean).slice(0, max);

// The profile is shared as flat fields only: text, numbers, and short lists.
// Nested working state (embedded imports, share maps) stays inside its module.
export function profileContract(profile = {}) {
  const data = {};
  for (const [key, value] of Object.entries(profile).slice(0, 120)) {
    if (key === "profileImported" || key === "mfpProfile") continue;
    if (typeof value === "string" && value.trim()) data[key] = clean(value);
    else if (typeof value === "number" && Number.isFinite(value)) data[key] = value;
    else if (typeof value === "boolean") data[key] = value;
    else if (Array.isArray(value) && value.every((v) => typeof v === "string")) data[key] = value.slice(0, 40).map((v) => clean(v, 200));
  }
  return { data, imported: !!profile.profileImported };
}

// verdictOf is the vision module's own classifier, passed in so the contract
// never disagrees with what the user saw on screen.
export function visionContract(vis = {}, { totalStages, verdictOf }) {
  const items = Array.isArray(vis.items) ? vis.items : [];
  const capabilities = items.filter((item) => item.kind === "advantage" && clean(item.text));
  const byVerdict = (...verdicts) => texts(capabilities.filter((item) => verdicts.includes(verdictOf(item))));
  const rules = (Array.isArray(vis.rules) ? vis.rules : [])
    .map((rule) => ({
      statement: clean(rule.statement),
      owner: clean(rule.owner, 200),
      exception: clean(rule.exception, 500),
      binds: Array.isArray(rule.binds) ? rule.binds.slice(0, 20).map((b) => clean(String(b), 120)) : [],
    }))
    .filter((rule) => rule.statement)
    .slice(0, 40);
  return {
    data: {
      competitiveAdvantages: byVerdict("advantage"),
      needsEvidence: byVerdict("evidence"),
      coreCompetencies: byVerdict("competency"),
      personalStrengths: byVerdict("personal"),
      untested: byVerdict("untested"),
      values: texts(items.filter((item) => item.kind === "value")),
      goals: texts(items.filter((item) => item.kind === "goal")),
      rules,
      stage: Number(vis.stage) || 1,
    },
    completed: !!totalStages && Number(vis.stage) >= totalStages,
  };
}

const num = (value) => {
  const n = parseFloat(String(value ?? "").replace(/[$,%\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const numericMap = (source) => {
  const out = {};
  for (const [key, value] of Object.entries(source || {}).slice(0, 200)) {
    const n = num(value);
    if (n !== null) out[key] = n;
  }
  return out;
};

export function financialContract(fa = {}, { totalStages }) {
  return {
    data: {
      enterprises: (Array.isArray(fa.enterprises) ? fa.enterprises : []).filter((e) => typeof e === "string").slice(0, 40),
      ratios: numericMap(fa.ratioVals),
      statementValues: numericMap(fa.s3vals),
      stage: Number(fa.stage) || 1,
    },
    completed: !!totalStages && Number(fa.stage) >= totalStages,
  };
}

// Team and Structure. `ts` is the resolved module state (roster already seeded);
// `tracks` carries the two completion flags the module computes. Flat fields only,
// so Adoption and Efficiency and Legacy Acres can read them without module code.
const text = clean;
export function teamContract(ts = {}, { totalStages, tracks = {} } = {}) {
  const people = (Array.isArray(ts.people) ? ts.people : []).slice(0, 60).filter((p) => text(p?.name, 80));
  const coverage = ts.coverage || {};
  const fill = ts.fill || {};
  const roleOf = (p) => text(p.role, 120) || text(p.name, 80);
  const atRisk = (p) => {
    const c = coverage[p.id] || {};
    if (typeof c.atRisk === "boolean") return c.atRisk;
    const left = num(p.yearsLeft);
    return left !== null && left <= 3;
  };
  const meetings = ts.meetings || {};
  const thresholds = ts.thresholds || {};
  const role = num(thresholds.roleLimit), owners = num(thresholds.ownersThreshold);
  const fillPaths = ["develop", "hire", "contract", "redesign"];
  return {
    data: {
      roster: people.map((p) => ({ name: text(p.name, 80), role: text(p.role, 120), kind: text(p.kind, 20), yearsRemaining: num(p.yearsLeft) })),
      roleLimit: role,
      managerLimit: owners,
      ownersThreshold: owners,
      thresholdSource: text(thresholds.source, 20) || null,
      meetings: { weekly: text(meetings.weekly, 20) || null, numbers: text(meetings.numbers, 20) || null, annual: text(meetings.annual, 20) || null, annualDate: text(meetings.annualDate, 20) || null },
      atRiskRoles: people.filter(atRisk).map((p) => ({ role: roleOf(p), name: text(p.name, 80), fillPath: fillPaths.includes(fill[p.id]?.path) ? fill[p.id].path : null })),
      automationCandidates: people.filter((p) => atRisk(p) && fill[p.id]?.path === "redesign").map(roleOf),
      singlePersonRoles: people.filter((p) => coverage[p.id]?.single).map((p) => ({ role: roleOf(p), name: text(p.name, 80) })),
      successors: people.filter((p) => p.successor).map((p) => text(p.name, 80)),
      structureComplete: !!tracks.structureComplete,
      workforceComplete: !!tracks.workforceComplete,
      stage: Number(ts.stage) || 1,
    },
    completed: !!totalStages && Number(ts.stage) >= totalStages,
  };
}
