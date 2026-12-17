import { LEVEL_INFO, recordsLevel, recordsNextStep } from "../lib/model.js";
import { RECORD_PROVIDERS } from "../../shared/record-providers.js";

const LEVEL_SENTENCE = [
  "Start with your income history. Until your records are in place, results are labeled Preliminary.",
  "You can continue with Preliminary results. Adding the missing records turns them into a full analysis.",
  "Your records support a full analysis. Come back here only if something changes.",
  "Your records support a full analysis. Come back here only if something changes.",
];

function LevelBadge({ ui, level }) {
  const { T } = ui;
  const tone = level >= 2
    ? { bg: T.greenL, fg: T.dgreen, bd: T.green }
    : level === 1
      ? { bg: T.goldL || T.bgAlt, fg: T.navy, bd: T.gold || T.border }
      : { bg: T.bgAlt, fg: T.fgM, bd: T.border };
  return (
    <span style={{ display: "inline-block", fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", padding: "3px 9px", borderRadius: 999, background: tone.bg, color: tone.fg, border: `1px solid ${tone.bd}` }}>
      {LEVEL_INFO[level].name}
    </span>
  );
}

function Provider({ ui, title, kind, children }) {
  const { T } = ui;
  return (
    <div style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: "14px 16px", marginTop: 14, background: T.bgAlt }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: T.fgS, marginBottom: 4 }}>{kind}</div>
      <div style={{ fontSize: 15, fontWeight: 600, color: T.navy, marginBottom: 4 }}>{title}</div>
      <p style={{ fontSize: 13.5, color: T.fgM, margin: 0, lineHeight: 1.55 }}>{children}</p>
    </div>
  );
}

const listStyle = (T) => ({ margin: 0, paddingLeft: 20, color: T.fg, fontSize: 14.5, lineHeight: 1.6 });

export function RecordsCover({ fa, ui, onContinue, onBack }) {
  const { T, cardStyle, cardLblStyle, btnStyle, Head } = ui;
  const level = recordsLevel(fa);
  const next = recordsNextStep(fa);
  return (
    <div>
      <Head
        eyebrow="Financial Analysis · Records"
        title="Get your records ready for a real financial picture"
        sub="Good decisions start with numbers you can trust. This section shows which records you already have, which ones are missing, and the quickest way to get each one, on your own or with help."
        showFinancialVisual={false}
      />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>What it covers</div>
        <ul style={listStyle(T)}>
          <li>Which of the five core records you have, and which ones your figures confirm</li>
          <li>The one next step to take, and why it matters</li>
          <li>Do-it-yourself options and solution providers for each missing record</li>
          <li>A simple routine to keep records current, so Financial Analysis stays up to date</li>
        </ul>
        <p style={{ fontSize: 14, color: T.fgM, margin: "12px 0 0" }}>About 5 minutes to review. Building a missing record takes from an afternoon to a few weeks, depending on what you have.</p>
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Have on hand</div>
        <ul style={listStyle(T)}>
          <li>The last 2–3 tax returns (Schedule F)</li>
          <li>Your most recent balance sheet, or a lender financial statement</li>
          <li>Loan statements</li>
          <li>Any budget or spreadsheet you use</li>
          <li>Who keeps your books, and in what system</li>
        </ul>
      </div>
      <div style={cardStyle()}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
          <div style={cardLblStyle()}>Your readiness</div>
          <LevelBadge ui={ui} level={level} />
        </div>
        <p style={{ fontSize: 14.5, color: T.fg, margin: 0, lineHeight: 1.55 }}>{LEVEL_SENTENCE[level]}</p>
        {next && <p style={{ fontSize: 14.5, color: T.navy, fontWeight: 700, margin: "10px 0 0" }}>Your next step: {next.label}</p>}
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Solution providers that can help</div>
        <p style={{ fontSize: 14, color: T.fgM, margin: 0, lineHeight: 1.55 }}>Prefer to hand it off? These providers work with farms on record keeping.</p>
        {RECORD_PROVIDERS.map((p) => <Provider key={p.id} ui={ui} kind={p.kind} title={p.name}>{p.what}</Provider>)}
        <p style={{ fontSize: 12, color: T.fgS, margin: "12px 0 0", lineHeight: 1.5 }}>Listing a provider is not an endorsement. Compare options and choose what fits your farm.</p>
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "4px 0 20px" }}>
        <button type="button" onClick={onContinue} style={btnStyle("primary")}>Review my records →</button>
        <button type="button" onClick={onBack} style={btnStyle("outline")}>← Back to where you were</button>
      </div>
    </div>
  );
}
