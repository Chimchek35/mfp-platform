import { MOVEMENTS, TS_STAGES, resolveTeam } from "./lib/model.js";
import { Cover, Coverage, Decisions, FillPaths, Meetings, Roster, Setup, Summaries, Summary, Thresholds, TrackStrip } from "./components/steps.jsx";

/**
 * Main-column body for Team and Structure.
 * `ui` carries the shell's design tokens and primitives (T, cardStyle, cardLblStyle,
 * btnStyle, inputStyle, Flag, Head) so the module renders like the other modules.
 */
export function TeamStructureModule({ ts, setTs, profile, vision, financial, labor, laborSaving, ui }) {
  const team = resolveTeam(ts, profile);
  const update = (patch) => setTs((s) => ({ ...resolveTeam(s, profile), ...patch }));
  const setPeople = (people) => update({ people, rosterTouched: true });
  const goStage = (n) => setTs((s) => ({ ...s, stage: n }));
  const stage = Math.min(Math.max(1, team.stage || 1), TS_STAGES.length);
  const props = { ui, team, update, profile, vision, financial, labor, laborSaving: Array.isArray(laborSaving) ? laborSaving : [] };

  const body = [
    <Cover key="c" ui={ui} />,
    <Roster key="r" {...props} setPeople={setPeople} />,
    <Setup key="s" {...props} />,
    <Summaries key="rs" {...props} />,
    <Decisions key="d" {...props} />,
    <Thresholds key="t" {...props} />,
    <Meetings key="m" {...props} />,
    <Coverage key="cv" {...props} />,
    <FillPaths key="f" {...props} />,
    <Summary key="sum" {...props} goStage={goStage} />,
  ][stage - 1];

  return (
    <div>
      {stage > 1 && stage < TS_STAGES.length && <TrackStrip ui={ui} ts={team} labor={labor} />}
      {body}
    </div>
  );
}

/** Left-rail step list, grouped by the three movements. */
export function TeamStructureRail({ ts, setTs, ui }) {
  const { T } = ui;
  const stage = (ts && ts.stage) || 1;
  const go = (n) => setTs((s) => ({ ...s, stage: n }));
  return (
    <>
      {MOVEMENTS.map((mv) => {
        const steps = TS_STAGES.filter((s) => s.movement === mv.id);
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
