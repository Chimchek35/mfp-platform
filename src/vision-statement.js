// Strategic Vision statement: shared logic for the client (templates, checks)
// and the server route (api/vision-statement.js). ADDITIVE: reads existing
// `vis` / `profile` state, never changes how earlier stages store data.
//
// Inputs come from what the module already collects:
//   profile.name, profile.location, profile.productionMix
//   vis.published.{doWhat, whyWeWin, values, wontDo, whereGoing, howKnow}
//   vis.items (kind "advantage" | "value" | "goal"; verdict via visVerdictOf)
//   vis.rules (statement, owner, exception)

export const MAX_STATEMENT_WORDS = 35;

export const BANNED_WORDS = [
  "synergy", "synergies", "world-class", "premier", "best-in-class", "cutting-edge",
  "leverage", "leveraging", "innovative", "paradigm", "holistic", "robust",
];

export const wordCount = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;

const firstSentence = (t) => String(t || "").split(/(?<=\.)\s|\n/)[0].trim().replace(/\.$/, "");
const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

// "Within five years, we will add a beef line" -> "add a beef line"
// "We will add..." / "Add..." / "To add..." -> "add..."
export function toVerbPhrase(t) {
  let s = firstSentence(t);
  s = s.replace(/^(within|in|by|over)\s+[^,]{1,40},\s*/i, "");
  s = s.replace(/^(we|our farm|the farm|our operation)\s+(will|want to|plan to|aim to|intend to)\s+/i, "");
  s = s.replace(/^(to|will)\s+/i, "");
  return lowerFirst(s);
}

// "The only certified organic storage within 60 miles" -> "the only certified organic storage within 60 miles"
export function toNounPhrase(t) {
  let s = firstSentence(t);
  s = s.replace(/^(customers and partners choose us because|we win because|because)\s+/i, "");
  return lowerFirst(s);
}

/**
 * The inputs both modes use. `advantages` are only items that PASSED every test.
 * `notStrengths` = competencies and person-dependent items: never written as
 * what sets the farm apart. Person-dependent items are never sent to the model
 * and never printed in the published version.
 */
export function statementInputs(vis, profile, visVerdictOf) {
  const items = vis?.items || [];
  const pub = vis?.published || {};
  const advantages = items.filter((i) => i.kind === "advantage" && visVerdictOf(i) === "advantage" && i.text?.trim()).map((i) => i.text.trim());
  const competencies = items.filter((i) => i.kind === "advantage" && visVerdictOf(i) === "competency" && i.text?.trim()).map((i) => i.text.trim());
  const personal = items.filter((i) => visVerdictOf(i) === "personal" && i.text?.trim()).map((i) => i.text.trim());
  const goals = items.filter((i) => i.kind === "goal" && i.text?.trim()).map((i) => i.text.trim());
  return {
    farmName: (profile?.name || "").trim(),
    location: (profile?.location || "").trim(),
    whoWeAre: (pub.doWhat || "").trim(),
    whereGoing: (pub.whereGoing || "").trim() || goals.join(". "),
    whyWeWin: (pub.whyWeWin || "").trim(),
    advantages,
    competencies,
    personal,
    values: items.filter((i) => i.kind === "value" && i.text?.trim()).map((i) => i.text.trim()),
  };
}

/** What is missing before a statement can be built, with the stage to go back to. */
export function statementReadiness(inp) {
  const missing = [];
  if (!inp.farmName) missing.push({ what: "Farm name", stage: "Farm Profile" });
  if (!inp.whereGoing) missing.push({ what: "Where we are going", stage: 9 });
  if (!inp.advantages.length && !inp.competencies.length && !inp.whyWeWin)
    missing.push({ what: "At least one competitive advantage or core competency", stage: 2 });
  return missing;
}

/** Rules-based statements (no AI). Always available; three framings. */
export function templateStatements(inp) {
  const name = inp.farmName || "Our farm";
  const dest = toVerbPhrase(inp.whereGoing);
  const edge = inp.advantages[0] || inp.competencies[0] || firstSentence(inp.whyWeWin);
  const edgeNP = toNounPhrase(edge);
  const value = inp.values[0];
  const out = [
    { emphasis: "growth", text: `${name} will ${dest}, built on ${edgeNP}.` },
    { emphasis: "legacy", text: value
        ? `${name} will ${dest}, guided by ${lowerFirst(value)} and built on ${edgeNP}.`
        : `${name} will ${dest}, so the next generation inherits a stronger operation.` },
    { emphasis: "resilience", text: `${name} will ${dest} and stay strong through bad years, because of ${edgeNP}.` },
  ];
  return out.map((o) => ({ ...o, text: o.text.replace(/\s+/g, " ").replace(/\.\./g, ".") }));
}

/** Checks for any statement (template, AI, or typed by the farmer). */
export function checkStatement(text, inp) {
  const errors = [];
  const warnings = [];
  const t = String(text || "").trim();
  if (!t) return { errors: ["The statement is empty."], warnings };
  const wc = wordCount(t);
  if (wc > MAX_STATEMENT_WORDS) errors.push(`${wc} words. Keep it to ${MAX_STATEMENT_WORDS} or fewer.`);

  // Every number must come from the farm's own words.
  const source = JSON.stringify(inp);
  const nums = (s) => (s.match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => n.replace(/,/g, ""));
  const allowed = new Set(nums(source));
  nums(t).forEach((n) => { if (!allowed.has(n)) errors.push(`"${n}" isn't in anything the farm wrote.`); });

  const lower = t.toLowerCase();
  BANNED_WORDS.forEach((b) => { if (new RegExp(`\\b${b}\\b`).test(lower)) errors.push(`Avoid "${b}".`); });

  // Person-dependent strengths never go in a shared statement.
  inp.personal.forEach((p) => {
    if (overlap(t, p) >= 0.6) errors.push("This names a strength that depends on one person. That stays in the private record.");
  });
  // Competencies may appear, but not as what sets the farm apart.
  if (!inp.advantages.length && /\b(only|unique|unmatched|no one else|sets us apart)\b/i.test(t))
    warnings.push("No advantage passed every test yet, so avoid claiming the farm is unique.");
  if (inp.farmName && !lower.includes(inp.farmName.toLowerCase().split(" ")[0]))
    warnings.push("The statement doesn't name the farm.");
  return { errors, warnings };
}

function tokens(s) {
  return new Set(String(s).toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2));
}
function overlap(a, b) {
  const ta = tokens(a), tb = tokens(b);
  if (!tb.size) return 0;
  let hit = 0; tb.forEach((w) => { if (ta.has(w)) hit++; });
  return hit / tb.size;
}

/** What the server sends the model. Person-dependent items are removed here. */
export function modelPayload(inp) {
  const rest = { ...inp };
  delete rest.personal;
  return rest;
}

export const AI_INSTRUCTIONS = `You write a farm's strategic vision statement for the Maximum Farm Potential Strategic Vision module.
You are an assembler, not an author. The farm family already did the thinking; turn their words into one clear sentence.
HARD RULES
1. Use ONLY the facts in the input. Add no goal, advantage, value, number, year, customer, crop, or commitment that is not there.
2. Keep the farmer's own phrases where possible. You may shorten, reorder, and join them.
3. Every number must appear in the input exactly as written.
4. "advantages" passed every test and can be stated as what sets the farm apart. "competencies" are real strengths but must NOT be described as unique or unmatched.
5. Plain language, about an 8th-grade reading level. Never use: ${BANNED_WORDS.join(", ")}.
WRITE three statements, one per emphasis:
  growth     -> leads with where the business is going
  legacy     -> leads with people, values, and handing the farm on
  resilience -> leads with staying strong through bad years
Each: one sentence, names the farm, includes where it is going and what it is built on, ${MAX_STATEMENT_WORDS} words or fewer.`;
