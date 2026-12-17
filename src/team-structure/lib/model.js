// Team and Structure: data model, prefill, scores and the plan output.
// React-free so the shell, the contract and the download can all read it.

export const TS_DEFAULT = {
  stage: 1,
  people: [],
  rosterTouched: false,
  setup: {},
  summaries: {},
  decisions: {},
  disagree: {},
  thresholds: {},
  estimates: {},
  meetings: {},
  coverage: {},
  fill: {},
};

export const MOVEMENTS = [
  { id: "cover", label: "Before you start", sub: "What this covers" },
  { id: "map", label: "Map: who is here", sub: "People, setup and roles" },
  { id: "decide", label: "Decide: who decides what", sub: "Decisions, amounts, meetings" },
  { id: "ahead", label: "Plan ahead: the next 3 years", sub: "Coverage, fill paths, summary" },
];

export const TS_STAGES = [
  { n: 1, label: "Before you start", movement: "cover" },
  { n: 2, label: "People roster", movement: "map" },
  { n: 3, label: "Business setup", movement: "map" },
  { n: 4, label: "Role summaries", movement: "map" },
  { n: 5, label: "Decision guide", movement: "decide" },
  { n: 6, label: "Decision thresholds", movement: "decide" },
  { n: 7, label: "Meeting rhythm", movement: "decide" },
  { n: 8, label: "Coverage check", movement: "ahead" },
  { n: 9, label: "Fill paths", movement: "ahead" },
  { n: 10, label: "Team and Structure summary", movement: "ahead" },
];

export const PERSON_KINDS = [
  ["owner", "Owner"],
  ["family", "Family member"],
  ["fulltime", "Full-time employee"],
  ["parttime", "Part-time employee"],
  ["seasonal", "Seasonal"],
  ["custom", "Custom or contract hire"],
  ["advisor", "Key advisor"],
];
export const KIND_LABEL = Object.fromEntries(PERSON_KINDS);
const WORKER_KINDS = ["owner", "family", "fulltime", "parttime", "seasonal"];

export const BUSINESS_TYPES = [
  ["sole", "Sole proprietor"],
  ["partnership", "Partnership"],
  ["llc", "LLC or corporation"],
  ["split", "Separate land and operating entities"],
];

// Same seven areas, in the same order, as the Strategic Vision decision points.
export const VISION_DECISIONS = [
  { id: "land", label: "Taking on ground, rented or owned", bind: "land" },
  { id: "capital", label: "Borrowing and capital purchases", bind: "capital" },
  { id: "diversification", label: "New ventures or enterprises", bind: "diversification" },
  { id: "risk", label: "What risk to carry, transfer or avoid", bind: "risk" },
  { id: "people", label: "Hiring and roles", bind: "people" },
  { id: "market", label: "Who we sell to and on what terms", bind: "market" },
  { id: "succession", label: "Ownership and succession", bind: "succession" },
];
export const DAILY_DECISIONS = [
  { id: "plans", label: "Crop or herd plans" },
  { id: "inputs", label: "Input purchases" },
  { id: "repairs", label: "Repairs" },
  { id: "sales", label: "Sales" },
  { id: "schedule", label: "Scheduling the work" },
];
export const ALL_DECISIONS = [...VISION_DECISIONS, ...DAILY_DECISIONS];

export const MEETINGS = [
  { id: "weekly", label: "Weekly planning", sub: "Who is doing what this week" },
  { id: "numbers", label: "Monthly or quarterly numbers meeting", sub: "Cash, costs and how the plan is tracking" },
  { id: "annual", label: "Annual structure review", sub: "Roles, decisions and amounts, once a year" },
];
export const MEETING_STATUS = [
  ["happening", "Already happening"],
  ["start", "Start it"],
  ["no", "Not for us"],
];

export const FILL_PATHS = [
  ["develop", "Develop someone already here"],
  ["hire", "Hire"],
  ["contract", "Contract it out"],
  ["redesign", "Redesign or automate"],
];
export const FILL_LABEL = Object.fromEntries(FILL_PATHS);

const str = (v, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const newId = () => `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// ── Roster prefill ──────────────────────────────────────────────────────────
// The profile has no fixed people field, so any of these keys may hold names.
const PEOPLE_KEYS = [
  ["owners", "owner"], ["operators", "owner"], ["family", "family"], ["successor", "family"],
  ["successors", "family"], ["employees", "fulltime"], ["team", "fulltime"], ["people", "fulltime"],
  ["advisors", "advisor"],
];

function parsePerson(raw, kind) {
  const text = str(raw, 120);
  if (!text) return null;
  const m = text.match(/^(.+?)\s*[(–-]\s*([^)]+?)\)?$/);
  const name = (m ? m[1] : text).trim();
  if (!name || name.length > 60) return null;
  return { id: `seed-${kind}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, name, role: m ? m[2].trim() : "", kind, hours: "", yearsOn: "", yearsLeft: "", successor: kind === "family" && /success/i.test(text), seeded: true };
}

export function seedPeople(profile) {
  const p = profile && typeof profile === "object" ? profile : {};
  const out = [];
  const seen = new Set();
  for (const [key, kind] of PEOPLE_KEYS) {
    const value = p[key];
    const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(/[,;\n]+/) : [];
    for (const raw of list.slice(0, 30)) {
      const person = parsePerson(raw, kind);
      if (person && !seen.has(person.name.toLowerCase())) { seen.add(person.name.toLowerCase()); out.push(person); }
    }
  }
  return out;
}

export const blankPerson = (kind = "fulltime") => ({ id: newId(), name: "", role: "", kind, hours: "", yearsOn: "", yearsLeft: "", successor: false });

// The roster the module shows: the saved one, or a seed from the profile until the farmer edits it.
export function resolveTeam(ts, profile) {
  const t = ts && typeof ts === "object" ? ts : TS_DEFAULT;
  const people = t.rosterTouched || (Array.isArray(t.people) && t.people.length) ? (t.people || []) : seedPeople(profile);
  return { ...TS_DEFAULT, ...t, people };
}

export const operationTypeOf = (profile) => {
  const p = profile || {};
  return str(p.productionMix, 200) || (Array.isArray(p.farmTypes) ? p.farmTypes.join(", ") : str(p.farmTypes, 200)) || "";
};

export const nameOf = (people, id) => (people.find((x) => x.id === id)?.name || "").trim();

// ── Business setup ──────────────────────────────────────────────────────────
export function setupFlag(setup = {}) {
  const informal = setup.type === "partnership" && setup.written !== "yes";
  const multi = (setup.type === "split" || setup.landEntity === "yes") && setup.written !== "yes";
  return informal || multi;
}

// ── Role summaries ──────────────────────────────────────────────────────────
export function draftSummary(person, setup = {}) {
  const name = str(person.name, 60) || "This person";
  const parts = [];
  const role = str(person.role, 120);
  parts.push(`${name} is ${role ? `responsible for ${role.toLowerCase()}` : `a ${(KIND_LABEL[person.kind] || "team member").toLowerCase()}`} on the operation.`);
  const time = [KIND_LABEL[person.kind], str(person.hours, 60)].filter(Boolean).join(", ");
  if (time) parts.push(`Works as: ${time.toLowerCase()}.`);
  const years = [num(person.yearsOn) !== null && `${num(person.yearsOn)} years on the farm so far`, num(person.yearsLeft) !== null && `expects about ${num(person.yearsLeft)} more`].filter(Boolean);
  if (years.length) parts.push(`${years.join(", ")}.`.replace(/^./, (c) => c.toUpperCase()));
  const holds = ["land", "operating", "equipment"].filter((k) => str(setup[`holder_${k}`]).toLowerCase().includes(name.toLowerCase()));
  if (holds.length) parts.push(`Holds the ${holds.join(" and ")} side of the business.`);
  if (person.successor) parts.push("Named as a successor.");
  return parts.join(" ");
}

export const summaryText = (ts, person) => {
  const s = (ts.summaries || {})[person.id];
  return s && typeof s.text === "string" ? s.text : draftSummary(person, ts.setup);
};
export const summaryDone = (ts, person) => !!(ts.summaries || {})[person.id]?.confirmed;

// ── Thresholds ──────────────────────────────────────────────────────────────
const nice = (n) => {
  if (!Number.isFinite(n) || n <= 0) return null;
  const mag = 10 ** Math.floor(Math.log10(n));
  return Math.max(100, Math.round(n / (mag / 2)) * (mag / 2));
};

// Reads labor cost and working capital from Financial Analysis when its stages are done.
export function financialInputs(financial) {
  const d = financial?.data || {};
  const sv = d.statementValues || {};
  if (!financial?.completed) return { fromFA: false, workingCapital: null, laborCost: null };
  const ca = sv.currentAssets, cl = sv.currentLiab;
  return {
    fromFA: true,
    workingCapital: Number.isFinite(ca) && Number.isFinite(cl) ? ca - cl : null,
    laborCost: Number.isFinite(sv.laborCost) ? sv.laborCost : null,
  };
}

export function suggestThresholds(workingCapital) {
  if (!Number.isFinite(workingCapital) || workingCapital <= 0) return null;
  return { roleLimit: nice(workingCapital * 0.01), ownersThreshold: nice(workingCapital * 0.05) };
}

export const thresholdsSet = (t = {}) => {
  const a = num(t.roleLimit), b = num(t.ownersThreshold);
  return a !== null && b !== null && a > 0 && b > a;
};

// ── Coverage ────────────────────────────────────────────────────────────────
export const coverableRoles = (people) => people.filter((p) => WORKER_KINDS.includes(p.kind) || p.kind === "custom").filter((p) => str(p.name) || str(p.role));

export function coverageOf(ts, person) {
  const c = (ts.coverage || {})[person.id] || {};
  const left = num(person.yearsLeft);
  const autoRisk = left !== null && left <= 3;
  return {
    single: !!c.single,
    atRisk: typeof c.atRisk === "boolean" ? c.atRisk : autoRisk,
    autoRisk,
    hard: !!c.hard,
    soon: typeof c.soon === "boolean" ? c.soon : left !== null && left <= 1,
    reviewed: !!c.reviewed || typeof c.atRisk === "boolean" || !!c.single || !!c.hard,
  };
}

export const atRiskRoles = (ts) => coverableRoles(ts.people).filter((p) => coverageOf(ts, p).atRisk);
export const singlePersonRoles = (ts) => coverableRoles(ts.people).filter((p) => coverageOf(ts, p).single);
export const fillOf = (ts, person) => (ts.fill || {})[person.id] || {};

// A hiring rule from Strategic Vision, and whether a fill path runs against it.
export function hiringRules(vision) {
  const rules = vision?.data?.rules || [];
  return rules.filter((r) => (r.binds || []).some((b) => ["people", "hiring", "capital", "borrowing", "succession"].includes(b)));
}
export function pathConflicts(path, rules) {
  if (!path) return [];
  return rules.filter((r) => {
    const s = (r.statement || "").toLowerCase();
    if (path === "hire") return /\b(no|not|never|don'?t|only)\b.*\b(hire|hiring|outside|employee|staff)/.test(s) || /\bfamily[- ]only\b/.test(s);
    if (path === "contract") return /\b(no|not|never|don'?t)\b.*\b(contract|custom|outsourc)/.test(s);
    if (path === "redesign") return /\b(no|not|never|don'?t)\b.*\b(borrow|debt|new equipment|capital)/.test(s);
    return false;
  });
}

// ── Track scores ────────────────────────────────────────────────────────────
const frac = (a, b) => (b > 0 ? Math.min(1, a / b) : 0);
const round1 = (n) => Math.round(n * 10) / 10;

export function trackScores(ts) {
  const people = (ts.people || []).filter((p) => str(p.name));
  const written = people.filter((p) => summaryDone(ts, p)).length;
  const assigned = ALL_DECISIONS.filter((d) => (ts.decisions || {})[d.id]?.decides).length;
  const meetings = ts.meetings || {};
  const reviewScheduled = ["happening", "start"].includes(meetings.annual) && !!str(meetings.annualDate);
  const successors = people.filter((p) => p.successor);
  const successorsReal = successors.length > 0 && successors.every((p) => ALL_DECISIONS.some((d) => (ts.decisions || {})[d.id]?.decides === p.id));
  const structure = round1(
    frac(written, people.length) * 1.25 + frac(assigned, ALL_DECISIONS.length) * 1.25 +
    (thresholdsSet(ts.thresholds) ? 1 : 0) + (reviewScheduled ? 0.75 : 0) + (successorsReal ? 0.75 : 0),
  );

  const roles = coverableRoles(ts.people);
  const reviewed = roles.filter((p) => coverageOf(ts, p).reviewed).length;
  const risky = atRiskRoles(ts);
  const withPath = risky.filter((p) => fillOf(ts, p).path).length;
  const running = MEETINGS.filter((m) => ["happening", "start"].includes(meetings[m.id])).length;
  const workforce = round1(
    frac(reviewed, roles.length) * 1.5 + (risky.length ? frac(withPath, risky.length) * 2 : reviewed && reviewed === roles.length ? 2 : 0) + frac(running, MEETINGS.length) * 1.5,
  );

  return {
    structure, workforce,
    structureComplete: people.length > 0 && written === people.length && VISION_DECISIONS.every((d) => (ts.decisions || {})[d.id]?.decides) && thresholdsSet(ts.thresholds),
    workforceComplete: roles.length > 0 && reviewed === roles.length && withPath === risky.length,
    parts: { written, people: people.length, assigned, reviewScheduled, successorsReal, reviewed, roles: roles.length, risky: risky.length, withPath, running },
  };
}

// ── Plan output ─────────────────────────────────────────────────────────────
export function planOutput(ts) {
  const people = (ts.people || []).filter((p) => str(p.name));
  const neededSoon = atRiskRoles(ts).filter((p) => coverageOf(ts, p).soon && !fillOf(ts, p).path);
  const noSummaries = !people.length || people.some((p) => !summaryDone(ts, p));
  const noThresholds = !thresholdsSet(ts.thresholds);
  const noNumbers = (ts.meetings || {}).numbers !== "happening";

  const items = [];
  if (neededSoon.length) items.push({ id: "fill", text: `Start a fill path for ${neededSoon.map((p) => p.role || p.name).join(", ")}, needed within 12 months.` });
  if (noSummaries) items.push({ id: "summaries", text: "Finish the role summaries and share them with everyone on the roster." });
  if (noThresholds) items.push({ id: "thresholds", text: "Agree the decision amounts at the next owners' meeting." });
  if (noNumbers) items.push({ id: "numbers", text: "Hold the first numbers meeting." });
  const ninety = items[0] || { id: "review", text: "Set the date of the annual structure review." };

  const later = items.slice(1);
  atRiskRoles(ts).filter((p) => fillOf(ts, p).path).forEach((p) => {
    later.push({ id: `path-${p.id}`, text: `${FILL_LABEL[fillOf(ts, p).path]} for ${p.role || p.name}${str(fillOf(ts, p).note) ? `: ${str(fillOf(ts, p).note)}` : ""}.` });
  });
  if (singlePersonRoles(ts).length) later.push({ id: "procedures", text: `Write down how ${singlePersonRoles(ts).map((p) => p.role || p.name).join(", ")} is done, so a second person can step in.` });
  if (ninety.id !== "review") later.push({ id: "review", text: "Hold the first annual structure review." });
  const twelve = later.slice(0, 3);
  if (twelve.length < 2) twelve.push({ id: "rhythm", text: "Keep the meeting rhythm going and adjust roles as people change." });

  const risky = atRiskRoles(ts);
  const successors = people.filter((p) => p.successor).map((p) => p.name);
  const direction = [
    risky.length ? `Every role at risk within three years (${risky.map((p) => p.role || p.name).join(", ")}) has someone ready or a plan to fill it.` : "The current team stays covered, with no role depending on a single person.",
    successors.length ? `${successors.join(" and ")} ${successors.length > 1 ? "hold" : "holds"} real decision responsibility, not just a title.` : "Decisions are spread so the operation does not stall when one person is away.",
  ].join(" ");

  return { ninety, twelve, direction };
}
