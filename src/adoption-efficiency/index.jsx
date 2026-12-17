import { AE_STAGES, MOVEMENTS, resolveAe } from "./lib/model.js";
import { adoptionState } from "./lib/state.js";
import { Baseline, Candidates, Carry, Cover, Fit, Inventory, Pays, Plan, Review, ScoreStrip } from "./components/steps.jsx";

/**
 * Main-column body for Adoption and Efficiency.
 * `ui` carries the shell's design tokens and primitives so it renders like the other modules.
 */
export function AdoptionEfficiencyModule({ ae, setAe, profile, financial, efficiency, vision, team, setOwnersThreshold, goFA, ui }) {
  const st = adoptionState(ae, { profile, financial, efficiency, vision, team });
  const update = (patch) => setAe((s) => ({ ...resolveAe(s, profile), ...patch }));
  const stage = Math.min(Math.max(1, st.ae.stage || 1), AE_STAGES.length);
  const props = { ui, ae: st.ae, update, path: st.path, gate: st.results.gate, team, vision, efficiency: st.ctx.efficiency, goFA };

  const body = [
    <Cover key="c" {...props} financial={financial} />,
    <Baseline key="b" {...props} rows={st.rows} />,
    <Inventory key="i" {...props} />,
    <Review key="r" {...props} />,
    <Fit key="f" {...props} />,
    <Candidates key="cd" {...props} rows={st.rows} />,
    <Pays key="p" {...props} setOwnersThreshold={setOwnersThreshold} />,
    <Carry key="cr" {...props} />,
    <Plan key="pl" {...props} profile={profile} results={st.results} plan={st.plan} score={st.score} />,
  ][stage - 1];

  return (
    <div>
      {stage > 1 && <ScoreStrip ui={ui} score={st.score} path={st.path} efficiency={st.path === "full" ? efficiency : null} />}
      {body}
    </div>
  );
}

/** Left-rail step list, grouped by movement. */
export function AdoptionEfficiencyRail({ ae, setAe, ui }) {
  const { T } = ui;
  const stage = (ae && ae.stage) || 1;
  const go = (n) => setAe((s) => ({ ...s, stage: n }));
  return (
    <>
      {MOVEMENTS.map((mv) => {
        const steps = AE_STAGES.filter((s) => s.movement === mv.id);
        return (
          <div key={mv.id} style={{ marginBottom: 6 }}>
            <div style={{ padding: "10px 16px 4px", color: "rgba(255,255,255,0.72)", fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>{mv.label}</div>
            {steps.map((s) => {
              const active = s.n === stage, done = s.n < stage;
              return (
                <button key={s.n} type="button" onClick={() => go(s.n)} aria-current={active ? "step" : undefined}
                  style={{ display: "flex", alignItems: "center", gap: 11, width: "100%", padding: "9px 16px", cursor: "pointer", border: 0, font: "inherit", textAlign: "left", background: active ? "rgba(123,191,50,0.12)" : "transparent", borderLeft: active ? `3px solid ${T.green}` : "3px solid transparent" }}>
                  <span style={{ width: 21, height: 21, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, background: done ? T.green : active ? T.blue : "rgba(255,255,255,0.12)", color: done || active ? "#fff" : "rgba(255,255,255,0.5)" }}>{done ? "✓" : s.n}</span>
                  <span style={{ fontSize: 13, fontWeight: active ? 600 : 400, color: active ? "#fff" : done ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.55)" }}>{s.label}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
