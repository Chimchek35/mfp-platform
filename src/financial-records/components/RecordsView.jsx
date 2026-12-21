import { useState } from "react";
import {
  HOW_TO, LEVEL_INFO, baseRecords, patchRecords, openRecords, closeRecords, recordItems, recordsLevel,
  recordsNextStep, recordsFlag, faReliability, reliabilityTitle, today, optionTitle,
} from "../lib/model.js";
import { providersFor } from "../../shared/record-providers.js";
import { RecordsCover } from "./RecordsCover.jsx";

const CHIP_TONE = (T) => ({
  verified: { bg: T.greenL, fg: "#2F6E28" },
  reported: { bg: T.blueL, fg: T.blue },
  missing: { bg: T.bgAlt, fg: T.fgM },
  outdated: { bg: "#FFF4E0", fg: "#8A5A00" },
  unconfirmed: { bg: "#FFF4E0", fg: "#8A5A00" },
});

const YEARS = () => { const y = new Date().getFullYear(); return [y, y - 1, y - 2]; };

export function RecordsView({ fa, setFA, ui }) {
  const { T, cardStyle, cardLblStyle, btnStyle, inputStyle, Head } = ui;
  const r = baseRecords(fa.records);
  const items = recordItems(fa);
  const level = recordsLevel(fa);
  const next = recordsNextStep(fa);
  const [open, setOpen] = useState(r.focus || next?.id || null);
  // A farm that is already analysis-ready is never sent to the cover on its own.
  const [cover, setCover] = useState(!!r.forceCover || (!r.coverSeen && level < 2));
  const tone = CHIP_TONE(T);

  if (cover) {
    return (
      <RecordsCover
        fa={fa}
        ui={ui}
        onContinue={() => { setFA((s) => patchRecords(s, { coverSeen: true, forceCover: false })); setCover(false); }}
        onBack={() => setFA((s) => closeRecords(s))}
      />
    );
  }

  const setAnswer = (patch) => setFA((s) => patchRecords(s, { answers: { ...baseRecords(s.records).answers, ...patch } }));
  const enter = (target) => setFA((s) => {
    const rec = baseRecords(s.records);
    return { ...s, stage: target.stage, accountingQuestion: target.question ?? s.accountingQuestion, records: { ...rec, returnTo: null, focus: null, checkedAt: rec.checkedAt || today() } };
  });
  const setAdvisor = (patch) => setFA((s) => patchRecords(s, { advisor: { ...baseRecords(s.records).advisor, ...patch } }));

  return (
    <div>
      <Head eyebrow="Financial Analysis · Records" title="Your records" sub="Five records make the analysis reliable. Work through only the ones you are missing." showFinancialVisual={false} />
      <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
        <button type="button" onClick={() => setFA((s) => closeRecords(s))} style={btnStyle("ghost")}>← Back to where you were</button>
        <button type="button" onClick={() => setCover(true)} style={{ background: "transparent", border: 0, padding: 0, cursor: "pointer", fontSize: 12.5, fontWeight: 600, color: T.blue, textDecoration: "underline" }}>About this section</button>
      </div>

      <div style={cardStyle({ borderTop: `4px solid ${level >= 2 ? T.green : T.blue}` })}>
        <div style={cardLblStyle()}>Readiness: {LEVEL_INFO[level].name}</div>
        {next
          ? <p style={{ margin: 0, color: T.navy, fontSize: 15, fontWeight: 700 }}>Your next step: {next.label}</p>
          : <p style={{ margin: 0, color: T.fgM, fontSize: 14 }}>Nothing is missing right now.</p>}
      </div>

      {items.map((it) => {
        const isOpen = open === it.id;
        const c = tone[it.status];
        return (
          <div key={it.id} style={cardStyle({ padding: 0, overflow: "hidden" })}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : it.id)} style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "16px 20px", background: "transparent", border: 0, cursor: "pointer", textAlign: "left" }}>
              <span>
                <span style={{ display: "block", fontSize: 14.5, fontWeight: 700, color: T.navy }}>{it.label}</span>
                <span style={{ display: "block", fontSize: 12, color: T.fgS, marginTop: 2 }}>{it.full}</span>
              </span>
              <span style={{ fontSize: 11.5, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: c.bg, color: c.fg, whiteSpace: "nowrap" }}>{it.chip}</span>
            </button>
            {isOpen && (
              <div style={{ padding: "0 20px 18px", borderTop: `1px solid ${T.div}` }}>
                {it.status === "verified" && <p style={{ margin: "12px 0 0", fontSize: 12.5, color: T.dgreen || T.green, fontWeight: 600 }}>{r.advisor.verified ? "Confirmed by advisor" : "Confirmed by your figures"}</p>}
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: T.navy, textTransform: "uppercase", letterSpacing: ".05em" }}>Why it matters</div>
                  <p style={{ margin: "4px 0 0", fontSize: 13.5, color: T.fgM, lineHeight: 1.55 }}>{it.why}</p>
                </div>
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: T.navy, textTransform: "uppercase", letterSpacing: ".05em" }}>How to get it</div>
                  {HOW_TO[it.id].map((step, i) => (
                    <div key={i} style={{ padding: "8px 0", borderBottom: `1px solid ${T.div}` }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: T.navy }}>{optionTitle(i)}</div>
                      <div style={{ fontSize: 12.5, color: T.fgM, lineHeight: 1.5, marginTop: 2 }}>{step}</div>
                    </div>
                  ))}
                  {providersFor(it.id).length > 0 && (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: T.navy }}>Providers that can help with this:</div>
                      {providersFor(it.id).map((p) => (
                        <div key={p.id} style={{ fontSize: 12.5, color: T.fgM, lineHeight: 1.5, marginTop: 4 }}>
                          <strong style={{ color: T.navy }}>{p.name}</strong>: {p.what}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {it.status === "outdated" && (
                  <div style={{ marginTop: 14, display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
                    {it.id === "balance" ? (
                      <label style={{ fontSize: 12.5, color: T.fgM }}>New as-of month
                        <input type="month" defaultValue="" onChange={(e) => setAnswer({ balanceAsOf: e.target.value })} style={{ ...inputStyle(), display: "block", marginTop: 4 }} />
                      </label>
                    ) : (
                      <label style={{ fontSize: 12.5, color: T.fgM }}>Budget year
                        <select defaultValue="" onChange={(e) => setAnswer({ budgetYear: e.target.value ? Number(e.target.value) : null })} style={{ ...inputStyle(), display: "block", marginTop: 4 }}>
                          <option value="">Choose a year</option>
                          {YEARS().map((y) => <option key={y} value={y}>{y}</option>)}
                        </select>
                      </label>
                    )}
                    <span style={{ fontSize: 12, color: T.fgS }}>Pick the new date, then confirm it. The status updates on its own.</span>
                  </div>
                )}
                <div style={{ marginTop: 14, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {it.enter.map((t, i) => <button key={i} type="button" onClick={() => enter(t)} style={btnStyle(i === 0 ? "primary" : "outline")}>{t.label}</button>)}
                  {it.status === "outdated" && <button type="button" onClick={() => setOpen(null)} style={btnStyle("outline")}>I&apos;ve updated this</button>}
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Reviewed with an advisor or lender</div>
        <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13.5, color: T.navy }}>
          <input type="checkbox" checked={!!r.advisor.verified} onChange={(e) => setAdvisor({ verified: e.target.checked, date: e.target.checked && !r.advisor.date ? today() : r.advisor.date })} />
          An advisor or lender has reviewed these records
        </label>
        {r.advisor.verified && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginTop: 12 }}>
            <label style={{ fontSize: 12.5, color: T.fgM }}>Name<input type="text" value={r.advisor.name} onChange={(e) => setAdvisor({ name: e.target.value })} style={{ ...inputStyle(), display: "block", marginTop: 4 }} /></label>
            <label style={{ fontSize: 12.5, color: T.fgM }}>Date<input type="date" value={r.advisor.date} onChange={(e) => setAdvisor({ date: e.target.value })} style={{ ...inputStyle(), display: "block", marginTop: 4 }} /></label>
          </div>
        )}
      </div>

      <div style={{ margin: "4px 0 20px" }}>
        <button type="button" onClick={() => setFA((s) => ({ ...s, stage: 2, records: { ...baseRecords(s.records), retake: true, checkedAt: null, returnTo: null, focus: null } }))} style={btnStyle("outline")}>Retake the records check</button>
      </div>
    </div>
  );
}

export function RecordsRailRow({ fa, setFA, ui }) {
  const { T } = ui;
  const level = recordsLevel(fa);
  const active = fa?.records?.returnTo != null;
  return (
    <div onClick={() => setFA((s) => openRecords(s, recordsNextStep(s)?.id || null))} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setFA((s) => openRecords(s, recordsNextStep(s)?.id || null)); }}
      style={{ display: "flex", alignItems: "flex-start", gap: 11, padding: "13px 16px", cursor: "pointer", background: active ? "rgba(123,191,50,0.14)" : "transparent", borderLeft: active ? `3px solid ${T.green}` : "3px solid transparent" }}>
      <div style={{ width: 23, height: 23, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, background: level >= 2 ? T.green : "rgba(255,255,255,0.12)", color: level >= 2 ? "#fff" : "rgba(255,255,255,0.58)" }}>R</div>
      <div>
        <div style={{ fontSize: 12.5, fontWeight: active ? 700 : 600, color: active ? "#fff" : level >= 2 ? T.green : "rgba(255,255,255,0.72)", lineHeight: 1.35 }}>Records</div>
        <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.45)", lineHeight: 1.35, marginTop: 3 }}>{LEVEL_INFO[level].rail}</div>
      </div>
    </div>
  );
}

export function RecordsFlag({ fa, setFA, ui }) {
  const { btnStyle, Flag } = ui;
  const f = recordsFlag(fa);
  if (!f) return null;
  return (
    <div style={{ marginBottom: 16 }}>
      <Flag type="warn">
        <span>{f.text}</span>
        <span style={{ display: "inline-flex", gap: 8, marginLeft: 10, flexWrap: "wrap" }}>
          <button type="button" onClick={() => setFA((s) => openRecords(s, f.focus))} style={{ ...btnStyle("outline"), fontSize: 12, padding: "4px 12px" }}>{f.cta}</button>
          {f.dismissible && <button type="button" onClick={() => setFA((s) => patchRecords(s, { dismissed: { ...baseRecords(s.records).dismissed, reconcile: true } }))} style={{ ...btnStyle("ghost"), fontSize: 12, padding: "4px 12px" }}>Dismiss</button>}
        </span>
      </Flag>
    </div>
  );
}

export function RecordsPrompt({ setFA, ui }) {
  const { btnStyle, Flag } = ui;
  return (
    <div style={{ marginBottom: 16 }}>
      <Flag type="info">
        <span>Take the 1-minute records check.</span>
        <span style={{ display: "inline-flex", gap: 8, marginLeft: 10, flexWrap: "wrap" }}>
          <button type="button" onClick={() => setFA((s) => patchRecords(s, { retake: true }))} style={{ ...btnStyle("outline"), fontSize: 12, padding: "4px 12px" }}>Take it</button>
          <button type="button" onClick={() => setFA((s) => patchRecords(s, { dismissed: { ...baseRecords(s.records).dismissed, checkPrompt: true } }))} style={{ ...btnStyle("ghost"), fontSize: 12, padding: "4px 12px" }}>Dismiss</button>
        </span>
      </Flag>
    </div>
  );
}

export function ReliabilityChip({ fa, ui }) {
  const { T } = ui;
  const rel = faReliability(fa);
  const full = rel === "Full";
  return (
    <div style={{ marginBottom: 14 }}>
      <span title={reliabilityTitle(fa)} style={{ display: "inline-block", fontSize: 11.5, fontWeight: 700, padding: "4px 12px", borderRadius: 999, background: full ? T.greenL : "#FFF4E0", color: full ? "#2F6E28" : "#8A5A00" }}>
        {full ? "Full analysis" : "Preliminary: based on figures not yet confirmed by records."}
      </span>
    </div>
  );
}

export function RecordsHelpLink({ setFA, ui }) {
  const { T } = ui;
  return <button type="button" onClick={() => setFA((s) => openRecords(s, recordsNextStep(s)?.id || null))} style={{ background: "transparent", border: 0, padding: 0, marginRight: 14, cursor: "pointer", fontSize: 12, fontWeight: 600, color: T.blue, textDecoration: "underline" }}>Need help with your records?</button>;
}
