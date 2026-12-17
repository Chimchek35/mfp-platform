import { aeResults, baselineRows, moduleScore, pathOf, planOutput, resolveAe } from "./model.js";

/**
 * Builds everything the module, its contract and Risk Ready read from one place,
 * so the screen, the published contract and the download never disagree.
 * `efficiency` is the Financial Analysis ratio set, or null when FA has no data.
 */
export function adoptionState(ae, { profile, financial, efficiency, vision, team }) {
  const a = resolveAe(ae, profile);
  const path = pathOf(a, financial);
  const eff = path === "full" ? efficiency : null;
  const ctx = { path, efficiency: eff || (path === "preliminary" ? efficiency : null), prelim: a.prelim, vision, team };
  const rows = baselineRows(path, eff, a.prelim);
  const results = aeResults(a, ctx);
  return { ae: a, path, ctx, rows, results, score: moduleScore(a, ctx, results.gate), plan: planOutput(a, ctx, results.gate) };
}
