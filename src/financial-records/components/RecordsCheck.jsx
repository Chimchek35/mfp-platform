import { useState } from "react";
import {
  RECORD_ITEMS, LEVEL_INFO, baseRecords, patchRecords, openRecords, recordsLevel, recordItems, today,
} from "../lib/model.js";

const YEARS = () => { const y = new Date().getFullYear(); return [y, y - 1, y - 2]; };

// The 60-second check shown before the accounting-basis question.
export function RecordsCheck({ fa, setFA, ui }) {
  const { T, cardStyle, cardLblStyle, btnStyle, inputStyle, Head } = ui;
  const saved = baseRecords(fa.records).answers;
  const [answers, setAnswers] = useState(saved);
  const [done, setDone] = useState(false);
  const set = (patch) => setAnswers((a) => ({ ...a, ...patch }));
  const [uploading, setUploading] = useState(null);
  const [uploadError, setUploadError] = useState({});
  const docsFor = (id) => (fa.documents || []).filter((d) => d.recordItem === id);
  const onUpload = async (id, e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setUploading(id);
    setUploadError((s) => ({ ...s, [id]: "" }));
    for (const file of files) {
      const tx = ui.readCsv ? await ui.readCsv(file) : null;
      const result = await ui.uploadDocument(file);
      if (result.doc) {
        setFA((s) => {
          const next = tx && !tx.error && ui.absorbCsv ? ui.absorbCsv(s, tx) : s;
          return { ...next, documents: [...(next.documents || []), { ...result.doc, recordItem: id, status: "Uploaded from the records check" }] };
        });
      } else {
        setUploadError((s) => ({ ...s, [id]: result.error }));
      }
    }
    setUploading(null);
  };

  const choices = (id) => (id === "income" ? [["yes", "Yes"], ["partial", "Some years"], ["no", "No"]] : [["yes", "Yes"], ["no", "No"]]);
  const complete = RECORD_ITEMS.every((it) => answers[it.id]);

  const preview = { ...fa, records: { ...baseRecords(fa.records), answers } };
  const level = recordsLevel(preview);
  const unmet = recordItems(preview).filter((it) => it.status === "missing" || it.status === "outdated");

  const commit = (extra = {}) => setFA((s) => patchRecords(s, { answers, checkedAt: today(), retake: false, ...extra }));
  const proceed = () => commit();
  const workOnThese = () => setFA((s) => {
    const next = patchRecords(s, { answers, checkedAt: today(), retake: false });
    return openRecords(next, unmet[0]?.id || null);
  });

  const skipToWorksheet = () => {
    setFA((s) => ({ ...patchRecords(s, { answers, checkedAt: today(), retake: false }), stage: 6 }));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const pill = (active) => ({ ...btnStyle(active ? "primary" : "outline"), padding: "9px 18px", fontSize: 13.5 });

  if (done) {
    const info = LEVEL_INFO[level];
    const ready = level >= 2;
    return (
      <div>
        <Head eyebrow="Financial Analysis · Stage 2" title="Your records check" sub="This only takes a minute and you won't see it again." showFinancialVisual={false} />
        <div style={cardStyle({ borderTop: `4px solid ${ready ? T.green : T.blue}` })}>
          <div style={cardLblStyle()}>{info.name}</div>
          {ready ? (
            <p style={{ margin: "0 0 16px", color: T.fgM, fontSize: 14, lineHeight: 1.6 }}>Your records are in good shape. Let&apos;s go.</p>
          ) : (
            <>
              {level === 0 && <p style={{ margin: "0 0 12px", color: T.fgM, fontSize: 14, lineHeight: 1.6 }}>Financially grounded recommendations need these records; until then we&apos;ll show what we can, clearly labeled.</p>}
              {unmet.length > 0 && (
                <div style={{ margin: "0 0 16px" }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: T.navy, marginBottom: 6 }}>Still needed</div>
                  {unmet.map((it) => <div key={it.id} style={{ fontSize: 13.5, color: T.fgM, padding: "5px 0", borderBottom: `1px solid ${T.div}` }}>{it.full}{it.status === "outdated" ? " (out of date)" : ""}</div>)}
                </div>
              )}
            </>
          )}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {ready
              ? <button type="button" onClick={proceed} style={btnStyle("primary")}>Continue →</button>
              : <>
                <button type="button" onClick={workOnThese} style={btnStyle("primary")}>{level === 0 ? "Start with my records" : "Work on these first"}</button>
                <button type="button" onClick={proceed} style={btnStyle("outline")}>{level === 0 ? "Continue anyway with estimates (Preliminary)" : "Continue anyway. Results will be marked Preliminary."}</button>
              </>}
          </div>
          <div style={{ marginTop: 14 }}><button type="button" onClick={() => setDone(false)} style={{ ...btnStyle("ghost"), fontSize: 12.5 }}>← Change my answers</button></div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Head eyebrow="Financial Analysis · Stage 2" title="A 1-minute records check" sub="Five quick questions so we only ask you for what is missing." showFinancialVisual={false} />
      {RECORD_ITEMS.map((it) => (
        <div key={it.id} style={cardStyle()}>
          <div style={cardLblStyle()}>{it.label}</div>
          <p style={{ margin: "0 0 8px", color: T.navy, fontSize: 14.5, fontWeight: 600, lineHeight: 1.45 }}>{it.question}</p>
          <p style={{ margin: "0 0 12px", color: T.fgM, fontSize: 13, lineHeight: 1.55 }}><strong style={{ color: T.navy }}>Why it matters. </strong>{it.matters}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="group" aria-label={it.question}>
            {choices(it.id).map(([v, label]) => <button key={v} type="button" aria-pressed={answers[it.id] === v} onClick={() => set({ [it.id]: v })} style={pill(answers[it.id] === v)}>{label}</button>)}
          </div>
          {(answers[it.id] === "yes" || answers[it.id] === "partial") && it.id !== "inventory" && ui.uploadDocument && (
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${T.div}` }}>
              <label htmlFor={`records-upload-${it.id}`} style={{ display: "block", fontSize: 13, fontWeight: 700, color: T.navy, marginBottom: 4 }}>Upload it now (optional)</label>
              <div style={{ fontSize: 12.5, color: T.fgM, lineHeight: 1.5, marginBottom: 8 }}>{it.full}. PDF, photo or CSV, up to 4 MB each. You can skip this and add it later.</div>
              <input id={`records-upload-${it.id}`} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.csv,text/csv" disabled={uploading === it.id} onChange={(e) => onUpload(it.id, e)} style={{ width: "100%", padding: 10, border: `1px dashed ${T.blue}`, borderRadius: 8, background: T.blueL }} />
              {uploading === it.id && <div role="status" style={{ marginTop: 6, fontSize: 12, color: T.fgS }}>Uploading…</div>}
              {uploadError[it.id] && <div role="alert" style={{ marginTop: 6, fontSize: 12.5, color: T.red || "#b3261e" }}>{uploadError[it.id]}</div>}
              {docsFor(it.id).map((d) => <div key={d.id} style={{ marginTop: 6, fontSize: 12.5, color: T.dgreen || T.navy, fontWeight: 600 }}>Uploaded: {d.name}</div>)}
            </div>
          )}
          {it.id === "balance" && answers.balance === "yes" && (
            <label style={{ display: "block", marginTop: 12, fontSize: 12.5, color: T.fgM }}>As of
              <input type="month" value={answers.balanceAsOf || ""} onChange={(e) => set({ balanceAsOf: e.target.value })} style={{ ...inputStyle(), marginTop: 4, maxWidth: 200 }} />
            </label>
          )}
          {it.id === "budget" && answers.budget === "yes" && (
            <label style={{ display: "block", marginTop: 12, fontSize: 12.5, color: T.fgM }}>Budget year
              <select value={answers.budgetYear || ""} onChange={(e) => set({ budgetYear: e.target.value ? Number(e.target.value) : null })} style={{ ...inputStyle(), marginTop: 4, maxWidth: 200 }}>
                <option value="">Choose a year</option>
                {YEARS().map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
          )}
        </div>
      ))}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", margin: "8px 0 18px" }}>
        <button type="button" onClick={skipToWorksheet} style={btnStyle("ghost")}>Skip records and enter my figures →</button>
        <button type="button" disabled={!complete} onClick={() => { setAnswers((a) => ({ ...a })); setDone(true); }} style={{ ...btnStyle("primary"), opacity: complete ? 1 : 0.5 }}>See my result →</button>
      </div>
    </div>
  );
}
