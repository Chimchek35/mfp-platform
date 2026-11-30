// Shared data contracts between MFP modules.
//
// Each module publishes a small, versioned summary of its results that other
// modules read. When the modules become separate apps, this file becomes the
// shared @mfp/data package, so it must stay free of React and module internals.

export const CONTRACT_VERSION = 1;

export const MODULES = ["vision", "financial", "revenue", "risk", "legacy", "eagle-eye"];

// Strategic Vision is free. Everything else is a purchase, and some purchases
// require others first (Revenue Diversification builds on Financial Analysis).
export const PRODUCTS = {
  vision: { label: "Strategic Vision", free: true, requires: [] },
  financial: { label: "Financial Analysis", free: false, requires: [] },
  revenue: { label: "Revenue Diversification", free: false, requires: ["financial"] },
  "eagle-eye": { label: "Eagle Eye Intelligence", free: false, requires: [], subscription: true },
  risk: { label: "Risk Ready", free: false, requires: [] },
  legacy: { label: "Legacy Acres", free: false, requires: [] },
};

export const PAID_PRODUCTS = Object.keys(PRODUCTS).filter((key) => !PRODUCTS[key].free);

export const hasAccess = (entitlements, product) =>
  !!PRODUCTS[product] && (PRODUCTS[product].free || (entitlements || []).includes(product));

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
