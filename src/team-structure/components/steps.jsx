import { useState } from "react";
import {
  ALL_DECISIONS, BUSINESS_TYPES, DAILY_DECISIONS, FILL_PATHS, KIND_LABEL, MEETINGS, MEETING_STATUS, PERSON_KINDS, VISION_DECISIONS,
  atRiskRoles, blankPerson, coverableRoles, coverageOf, draftSummary, fillOf, financialInputs, hiringRules, nameOf, num,
  operationTypeOf, pathConflicts, planOutput, setupFlag, singlePersonRoles, suggestThresholds, summaryDone, summaryText, thresholdsSet, trackScores,
} from "../lib/model.js";
import { buildTeamDoc, downloadTeamDocx, downloadTeamPdf } from "../lib/download.js";

const money = (n) => (n === null || n === undefined ? "" : `$${Math.round(n).toLocaleString("en-US")}`);
const wrap = { display: "flex", flexWrap: "wrap", gap: 12 };
const col = (basis = 180) => ({ flex: `1 1 ${basis}px`, minWidth: 0 });

function Field({ ui, label, hint, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 5, ...col() }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: ui.T.navy }}>{label}</span>
      {children}
      {hint && <span style={{ fontSize: 12, color: ui.T.fgS, lineHeight: 1.45 }}>{hint}</span>}
    </label>
  );
}

function Choice({ ui, on, onClick, children, disabled }) {
  const { T } = ui;
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on}
      style={{ border: `1px solid ${on ? T.green : T.border}`, background: on ? T.greenL : "#fff", color: on ? T.dgreen : T.fg, borderRadius: 8, padding: "9px 13px", fontSize: 14, fontWeight: on ? 600 : 500, cursor: disabled ? "not-allowed" : "pointer", textAlign: "left", font: "inherit", opacity: disabled ? 0.5 : 1 }}>
      {children}
    </button>
  );
}

function PersonSelect({ ui, people, value, onChange, label }) {
  return (
    <select aria-label={label} value={value || ""} onChange={(e) => onChange(e.target.value)} style={ui.inputStyle({ fontSize: 15 })}>
      <option value="">Not set</option>
      {people.filter((p) => p.name.trim()).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}

const OTHER_HOLDER = "__other__";

function HolderSelect({ ui, people, value, onChange, label }) {
  const names = [...new Set(people.map((p) => p.name.trim()).filter(Boolean))];
  const current = value || "";
  const [otherOpen, setOtherOpen] = useState(false);
  const isOther = otherOpen || (current !== "" && !names.includes(current));
  const selectValue = isOther ? OTHER_HOLDER : current;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <select
        aria-label={label}
        value={selectValue}
        onChange={(e) => {
          if (e.target.value === OTHER_HOLDER) {
            setOtherOpen(true);
            if (names.includes(current)) onChange("");
          } else {
            setOtherOpen(false);
            onChange(e.target.value);
          }
        }}
        style={ui.inputStyle({ fontSize: 15 })}
      >
        <option value="">Not set</option>
        {names.map((n) => <option key={n} value={n}>{n}</option>)}
        <option value={OTHER_HOLDER}>Other person or entity</option>
      </select>
      {isOther && (
        <input
          aria-label={`${label}: other person or entity`}
          value={current}
          placeholder="e.g. Smith Family Land LLC"
          onChange={(e) => onChange(e.target.value)}
          style={ui.inputStyle()}
        />
      )}
    </div>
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

export function TrackStrip({ ui, ts, labor }) {
  const { T } = ui;
  const s = trackScores(ts);
  const bar = (v) => (
    <div style={{ height: 6, background: T.border, borderRadius: 3, overflow: "hidden", marginTop: 6 }}>
      <div style={{ width: `${(v / 5) * 100}%`, height: "100%", background: T.green }} />
    </div>
  );
  return (
    <div style={{ ...wrap, marginBottom: 20 }} aria-label="Track scores">
      <div style={{ ...col(200), border: `1px solid ${T.border}`, borderRadius: 10, padding: "12px 14px" }}>
        <div style={{ fontSize: 12, fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: T.fgS }}>Structure track</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: T.navy }}>{s.structure.toFixed(1)} <span style={{ fontSize: 13, color: T.fgS, fontWeight: 500 }}>/ 5</span></div>
        {bar(s.structure)}
      </div>
      <div style={{ ...col(200), border: `1px solid ${T.border}`, borderRadius: 10, padding: "12px 14px" }}>
        <div style={{ fontSize: 12, fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: T.fgS }}>Workforce track</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: T.navy }}>{s.workforce.toFixed(1)} <span style={{ fontSize: 13, color: T.fgS, fontWeight: 500 }}>/ 5</span></div>
        {bar(s.workforce)}
        <div style={{ fontSize: 12, color: T.fgM, marginTop: 8, lineHeight: 1.45 }}>
          {labor && labor.value !== null
            ? <>Labor efficiency {labor.value.toFixed(1)}% of revenue (from Financial Analysis). This, not the track score, sets your Workforce planning score in the assessment.</>
            : <>Your labor efficiency from Financial Analysis sets the Workforce planning score in the assessment. It is not entered yet.</>}
        </div>
      </div>
    </div>
  );
}

// ── 1. Cover ────────────────────────────────────────────────────────────────
export function Cover({ ui }) {
  const { T, cardStyle, cardLblStyle, Head } = ui;
  const list = (items) => <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6, fontSize: 15, lineHeight: 1.55, color: T.fg }}>{items.map((x) => <li key={x}>{x}</li>)}</ul>;
  return (
    <div>
      <Head eyebrow="Team and Structure" title="Who is here, who decides, and who does the work in three years" sub="Organizational structure and workforce planning, worked through together." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Why it matters</div>
        <p style={{ fontSize: 15, lineHeight: 1.6, color: T.fg, margin: 0 }}>Most farm conflict and most stalled decisions come from roles nobody wrote down and amounts nobody agreed. Most labor surprises come from a role only one person can do. This module puts both on one page you can share.</p>
      </div>
      <div style={wrap}>
        <div style={{ ...cardStyle(), ...col(260) }}>
          <div style={cardLblStyle()}>What it covers</div>
          {list(["Map: the people, the business setup and each person's role", "Decide: who decides what, the dollar amounts, and when you meet", "Plan ahead: which roles are at risk and how each gets filled"])}
        </div>
        <div style={{ ...cardStyle(), ...col(260) }}>
          <div style={cardLblStyle()}>Have on hand</div>
          {list(["Everyone who works on or decides for the operation", "Any operating or partnership agreement", "Rough labor hours or payroll"])}
        </div>
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Time</div>
        <p style={{ fontSize: 15, lineHeight: 1.6, color: T.fg, margin: 0 }}>About 30 to 45 minutes. It saves as you go, so it can be done in two sittings. Financials are optional: if Financial Analysis is finished, its numbers are used and labeled; if not, you can type an estimate.</p>
      </div>
    </div>
  );
}

// ── 2. Roster ───────────────────────────────────────────────────────────────
export function Roster({ ui, team, setPeople, profile }) {
  const { T, cardStyle, cardLblStyle, btnStyle, inputStyle, Flag, Head } = ui;
  const people = team.people;
  const seeded = !team.rosterTouched && people.some((p) => p.seeded);
  const op = operationTypeOf(profile);
  const edit = (id, patch) => setPeople(people.map((p) => (p.id === id ? { ...p, ...patch, seeded: false } : p)));
  return (
    <div>
      <Head eyebrow="Team and Structure · Map" title="People roster" sub="Everyone who works on or decides for the operation, including seasonal help, custom hires and key advisors." />
      {op && <Flag type="info">Operation from your Farm Profile: {op}.</Flag>}
      {seeded && <Flag type="info">These names come from your Farm Profile. Check them and fill in the rest.</Flag>}
      {!people.length && <Flag type="info">No people yet. Add everyone who works on or decides for the farm.</Flag>}
      {people.map((p, i) => (
        <div key={p.id} style={cardStyle({ padding: "18px 20px" })}>
          <div style={{ ...cardLblStyle({ marginBottom: 10 }), justifyContent: "space-between" }}>
            <span>Person {i + 1}</span>
            <button type="button" onClick={() => setPeople(people.filter((x) => x.id !== p.id))} style={{ ...btnStyle("ghost"), fontSize: 13 }}>Remove</button>
          </div>
          <div style={wrap}>
            <Field ui={ui} label="Name"><input value={p.name} onChange={(e) => edit(p.id, { name: e.target.value })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Role"><input value={p.role} placeholder="e.g. Herd manager" onChange={(e) => edit(p.id, { role: e.target.value })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Kind">
              <select value={p.kind} onChange={(e) => edit(p.id, { kind: e.target.value })} style={inputStyle()}>
                {PERSON_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Field>
          </div>
          <div style={{ ...wrap, marginTop: 12 }}>
            <Field ui={ui} label="Hours or season"><input value={p.hours} placeholder="e.g. 50 hrs/wk, or April to Nov" onChange={(e) => edit(p.id, { hours: e.target.value })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Years on farm"><input inputMode="numeric" value={p.yearsOn} onChange={(e) => edit(p.id, { yearsOn: e.target.value })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Expected years remaining"><input inputMode="numeric" value={p.yearsLeft} onChange={(e) => edit(p.id, { yearsLeft: e.target.value })} style={inputStyle()} /></Field>
          </div>
          {["owner", "family", "fulltime"].includes(p.kind) && (
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12, fontSize: 14, color: T.fg }}>
              <input type="checkbox" checked={!!p.successor} onChange={(e) => edit(p.id, { successor: e.target.checked })} /> Named successor
            </label>
          )}
        </div>
      ))}
      <button type="button" onClick={() => setPeople([...people, blankPerson(people.length ? "fulltime" : "owner")])} style={btnStyle("outline")}>Add a person</button>
    </div>
  );
}

// ── 3. Business setup ───────────────────────────────────────────────────────
export function Setup({ ui, team, update }) {
  const { T, cardStyle, cardLblStyle, inputStyle, Flag, Head } = ui;
  const setup = team.setup || {};
  const set = (patch) => update({ setup: { ...setup, ...patch } });
  return (
    <div>
      <Head eyebrow="Team and Structure · Map" title="Business setup" sub="Keep it light. This is about who holds which piece, not legal advice." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>How the business is set up</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {BUSINESS_TYPES.map(([k, l]) => <Choice key={k} ui={ui} on={setup.type === k} onClick={() => set({ type: k })}>{l}</Choice>)}
        </div>
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Who holds which piece</div>
        <div style={wrap}>
          <Field ui={ui} label="Land"><HolderSelect ui={ui} label="Who holds the land" people={team.people} value={setup.holder_land} onChange={(v) => set({ holder_land: v })} /></Field>
          <Field ui={ui} label="Operating business"><HolderSelect ui={ui} label="Who holds the operating business" people={team.people} value={setup.holder_operating} onChange={(v) => set({ holder_operating: v })} /></Field>
          <Field ui={ui} label="Equipment"><HolderSelect ui={ui} label="Who holds the equipment" people={team.people} value={setup.holder_equipment} onChange={(v) => set({ holder_equipment: v })} /></Field>
        </div>
        {!team.people.some((p) => p.name.trim()) && (
          <div style={{ marginTop: 10, fontSize: 13, color: T.fgM }}>Add people in the roster to pick them here. You can always choose Other person or entity.</div>
        )}
        <div style={{ marginTop: 16, fontSize: 14, color: T.navy, fontWeight: 600 }}>Is land held in a separate entity?</div>
        <div style={{ ...wrap, marginTop: 8 }}>
          {[["yes", "Yes"], ["no", "No"]].map(([k, l]) => <Choice key={k} ui={ui} on={setup.landEntity === k} onClick={() => set({ landEntity: k })}>{l}</Choice>)}
        </div>
        <div style={{ marginTop: 16, fontSize: 14, color: T.navy, fontWeight: 600 }}>Is there a written operating or partnership agreement?</div>
        <div style={{ ...wrap, marginTop: 8 }}>
          {[["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]].map(([k, l]) => <Choice key={k} ui={ui} on={setup.written === k} onClick={() => set({ written: k })}>{l}</Choice>)}
        </div>
      </div>
      {setupFlag(setup) && (
        <>
          <Flag type="warn">Talk to your attorney or CPA. An informal partnership, or more than one entity with no written agreement, leaves open who owns what and who can decide.</Flag>
          <Provider ui={ui} kind="Advisor" title="Farm attorney or CPA">A farm attorney or CPA can put the current arrangement in writing. Ownership transfer is handled separately in Legacy Acres.</Provider>
        </>
      )}
    </div>
  );
}

// ── 4. Role summaries ───────────────────────────────────────────────────────
export function Summaries({ ui, team, update }) {
  const { T, cardStyle, cardLblStyle, btnStyle, inputStyle, Flag, Head } = ui;
  const people = team.people.filter((p) => p.name.trim());
  const set = (id, patch) => update({ summaries: { ...team.summaries, [id]: { ...(team.summaries[id] || { text: summaryText(team, people.find((p) => p.id === id)) }), ...patch } } });
  return (
    <div>
      <Head eyebrow="Team and Structure · Map" title="Role summaries" sub="A short paragraph per person, drafted from the roster and business setup. Edit each one until it is right." />
      {!people.length && <Flag type="info">Add people in the roster first.</Flag>}
      {people.map((p) => (
        <div key={p.id} style={cardStyle({ padding: "18px 20px" })}>
          <div style={cardLblStyle({ marginBottom: 8 })}>{p.name}{p.role ? ` · ${p.role}` : ""} <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500 }}>({KIND_LABEL[p.kind]})</span></div>
          <textarea aria-label={`Role summary for ${p.name}`} rows={3} value={summaryText(team, p)} onChange={(e) => set(p.id, { text: e.target.value, confirmed: false })} style={inputStyle({ resize: "vertical", lineHeight: 1.5 })} />
          <div style={{ ...wrap, alignItems: "center", marginTop: 10 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: T.fg }}>
              <input type="checkbox" checked={summaryDone(team, p)} onChange={(e) => set(p.id, { confirmed: e.target.checked })} /> This is right
            </label>
            <button type="button" onClick={() => set(p.id, { text: draftSummary(p, team.setup), confirmed: false })} style={{ ...btnStyle("ghost"), fontSize: 13 }}>Redraft from roster</button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── 5. Decision guide ───────────────────────────────────────────────────────
export function Decisions({ ui, team, update, vision }) {
  const { T, cardStyle, cardLblStyle, Flag, Head } = ui;
  const people = team.people;
  const rules = vision?.data?.rules || [];
  const set = (id, patch) => update({ decisions: { ...team.decisions, [id]: { ...(team.decisions[id] || {}), ...patch } } });
  const row = (d) => {
    const r = team.decisions[d.id] || {};
    const rule = d.bind && rules.find((x) => (x.binds || []).includes(d.bind));
    return (
      <div key={d.id} style={{ borderTop: `1px solid ${T.div}`, padding: "14px 0" }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: T.navy, marginBottom: 8 }}>{d.label}</div>
        {rule && <div style={{ fontSize: 13, color: T.fgM, marginBottom: 8 }}>Vision rule: {rule.statement}</div>}
        <div style={wrap}>
          <Field ui={ui} label="Who decides"><PersonSelect ui={ui} label={`${d.label}: who decides`} people={people} value={r.decides} onChange={(v) => set(d.id, { decides: v })} /></Field>
          <Field ui={ui} label="Who is asked first"><PersonSelect ui={ui} label={`${d.label}: who is asked first`} people={people} value={r.asks} onChange={(v) => set(d.id, { asks: v })} /></Field>
          <Field ui={ui} label="Who needs to be told"><PersonSelect ui={ui} label={`${d.label}: who is told`} people={people} value={r.told} onChange={(v) => set(d.id, { told: v })} /></Field>
        </div>
      </div>
    );
  };
  return (
    <div>
      <Head eyebrow="Team and Structure · Decide" title="Decision guide" sub="For each decision: who makes the call, who gets asked first, and who needs to hear about it." />
      {!people.some((p) => p.name.trim()) && <Flag type="info">Add people in the roster so you can pick them here.</Flag>}
      <div style={cardStyle()}><div style={cardLblStyle()}>The big decisions, from your Strategic Vision</div>{VISION_DECISIONS.map(row)}</div>
      <div style={cardStyle()}><div style={cardLblStyle()}>Day-to-day decisions</div>{DAILY_DECISIONS.map(row)}</div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: T.fg }}>
        <input type="checkbox" checked={!!team.disagree.decisions} onChange={(e) => update({ disagree: { ...team.disagree, decisions: e.target.checked } })} /> The owners do not agree on some of these
      </label>
      {team.disagree.decisions && <Provider ui={ui} kind="Advisor" title="Farm family business facilitator">A neutral facilitator who works with farm families can run one meeting to settle who decides what, so nobody has to referee their own family.</Provider>}
    </div>
  );
}

// ── 6. Thresholds ───────────────────────────────────────────────────────────
export function Thresholds({ ui, team, update, financial }) {
  const { T, cardStyle, cardLblStyle, btnStyle, inputStyle, Flag, Head } = ui;
  const t = team.thresholds || {};
  const est = team.estimates || {};
  const fin = financialInputs(financial);
  const wc = fin.workingCapital ?? num(est.workingCapital);
  const wcSource = fin.workingCapital !== null ? "from your Financial Analysis statement values" : num(est.workingCapital) !== null ? "your estimate" : null;
  const labor = fin.laborCost ?? num(est.laborCost);
  const laborSource = fin.laborCost !== null ? "from your Financial Analysis statement values" : num(est.laborCost) !== null ? "your estimate" : null;
  const sug = suggestThresholds(wc);
  const set = (patch) => update({ thresholds: { ...t, ...patch } });
  const a = num(t.roleLimit), b = num(t.ownersThreshold);
  return (
    <div>
      <Head eyebrow="Team and Structure · Decide" title="Decision thresholds" sub="Three dollar bands, so everyone knows when to just decide and when to ask." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Starting point</div>
        {!fin.fromFA && (
          <div style={wrap}>
            <Field ui={ui} label="Working capital (estimate)" hint="Current assets minus current liabilities. Labeled as an estimate everywhere it is used."><input inputMode="numeric" value={est.workingCapital || ""} onChange={(e) => update({ estimates: { ...est, workingCapital: e.target.value } })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Yearly labor cost (estimate)"><input inputMode="numeric" value={est.laborCost || ""} onChange={(e) => update({ estimates: { ...est, laborCost: e.target.value } })} style={inputStyle()} /></Field>
          </div>
        )}
        {wcSource && <p style={{ fontSize: 14, color: T.fg, margin: "12px 0 0" }}>Working capital {money(wc)}, {wcSource}.</p>}
        {laborSource && <p style={{ fontSize: 14, color: T.fg, margin: "6px 0 0" }}>Labor cost {money(labor)}, {laborSource}.</p>}
        {sug && (
          <div style={{ marginTop: 12 }}>
            <Flag type="info">Suggested from {wcSource}: under {money(sug.roleLimit)} the person in the role decides; over {money(sug.ownersThreshold)} the owners decide together. That is about 1% and 5% of working capital.</Flag>
            <button type="button" onClick={() => set({ roleLimit: String(sug.roleLimit), ownersThreshold: String(sug.ownersThreshold), source: fin.fromFA ? "fa" : "estimate" })} style={btnStyle("outline")}>Use these amounts</button>
          </div>
        )}
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Your amounts</div>
        <div style={wrap}>
          <Field ui={ui} label="First amount" hint="Below this, the person in the role decides."><input inputMode="numeric" value={t.roleLimit || ""} onChange={(e) => set({ roleLimit: e.target.value, source: "farmer" })} style={inputStyle()} /></Field>
          <Field ui={ui} label="Top amount" hint="Above this, the owners decide together. In between, the manager decides."><input inputMode="numeric" value={t.ownersThreshold || ""} onChange={(e) => set({ ownersThreshold: e.target.value, source: "farmer" })} style={inputStyle()} /></Field>
        </div>
        {a !== null && b !== null && !thresholdsSet(t) && <div style={{ marginTop: 12 }}><Flag type="warn">The top amount needs to be larger than the first amount.</Flag></div>}
        {thresholdsSet(t) && (
          <ul style={{ margin: "14px 0 0", paddingLeft: 20, fontSize: 14.5, lineHeight: 1.6, color: T.fg }}>
            <li>Under {money(a)}: the person in the role decides.</li>
            <li>{money(a)} to {money(b)}: the manager decides.</li>
            <li>Over {money(b)}: the owners decide together.</li>
          </ul>
        )}
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: T.fg }}>
        <input type="checkbox" checked={!!team.disagree.thresholds} onChange={(e) => update({ disagree: { ...team.disagree, thresholds: e.target.checked } })} /> The owners do not agree on these amounts
      </label>
      {team.disagree.thresholds && <Provider ui={ui} kind="Advisor" title="Farm family business facilitator">A facilitator can help owners agree the amounts in one sitting, with the numbers on the table.</Provider>}
    </div>
  );
}

// ── 7. Meeting rhythm ───────────────────────────────────────────────────────
export function Meetings({ ui, team, update }) {
  const { T, cardStyle, inputStyle, Head } = ui;
  const m = team.meetings || {};
  const set = (patch) => update({ meetings: { ...m, ...patch } });
  return (
    <div>
      <Head eyebrow="Team and Structure · Decide" title="Meeting rhythm" sub="Three meetings keep roles and decisions current. Mark each one." />
      {MEETINGS.map((mt) => (
        <div key={mt.id} style={cardStyle({ padding: "18px 20px" })}>
          <div style={{ fontSize: 16, fontWeight: 600, color: T.navy }}>{mt.label}</div>
          <div style={{ fontSize: 13.5, color: T.fgM, marginBottom: 10 }}>{mt.sub}</div>
          <div style={wrap}>{MEETING_STATUS.map(([k, l]) => <Choice key={k} ui={ui} on={m[mt.id] === k} onClick={() => set({ [mt.id]: k })}>{l}</Choice>)}</div>
          {mt.id === "annual" && ["happening", "start"].includes(m.annual) && (
            <div style={{ ...wrap, marginTop: 12 }}>
              <Field ui={ui} label="Date of the annual structure review"><input type="date" value={m.annualDate || ""} onChange={(e) => set({ annualDate: e.target.value })} style={inputStyle()} /></Field>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── 8. Coverage ─────────────────────────────────────────────────────────────
const roleKey = (s) => String(s || "").trim().toLowerCase();

function reliefFor(laborSaving, p) {
  const keys = [roleKey(p.role), roleKey(p.name)].filter(Boolean);
  return (laborSaving || []).filter((l) => keys.includes(roleKey(l.relievesRole)));
}

export function Coverage({ ui, team, update, labor, laborSaving = [] }) {
  const { T, cardStyle, cardLblStyle, Flag, Head } = ui;
  const roles = coverableRoles(team.people);
  const set = (id, patch) => update({ coverage: { ...team.coverage, [id]: { ...(team.coverage[id] || {}), ...patch, reviewed: true } } });
  const check = (p, key, label) => {
    const c = coverageOf(team, p);
    return (
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14, color: T.fg, ...col(200) }}>
        <input type="checkbox" checked={c[key]} onChange={(e) => set(p.id, { [key]: e.target.checked })} style={{ marginTop: 3 }} />
        <span>{label}{key === "atRisk" && c.autoRisk && <span style={{ display: "block", fontSize: 12, color: T.fgS }}>Checked because expected years remaining is 3 or fewer</span>}</span>
      </label>
    );
  };
  return (
    <div>
      <Head eyebrow="Team and Structure · Plan ahead" title="Coverage check" sub="For each role, three questions about the next three years." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Labor efficiency against peers</div>
        {labor && labor.value !== null ? (
          <>
            <p style={{ fontSize: 15, color: T.fg, margin: 0 }}>Labor is <strong>{labor.value.toFixed(1)}% of revenue</strong>, from your Financial Analysis statement values.</p>
            {labor.peerText && <p style={{ fontSize: 13.5, color: T.fgM, margin: "6px 0 0" }}>{labor.peerText}, peer class: {labor.classLabel} (MFP peer benchmarks).{labor.better != null ? ` Better than about ${labor.better}% of that class.` : ""}</p>}
            <p style={{ fontSize: 13.5, color: T.fgM, margin: "6px 0 0" }}>Target for your enterprise mix: {labor.basis}.</p>
          </>
        ) : <p style={{ fontSize: 14, color: T.fgM, margin: 0 }}>Not available yet. Enter labor cost and revenue in Financial Analysis to compare against peers.</p>}
      </div>
      {!roles.length && <Flag type="info">Add people with roles in the roster first.</Flag>}
      {roles.map((p) => (
        <div key={p.id} style={cardStyle({ padding: "18px 20px" })}>
          <div style={{ fontSize: 16, fontWeight: 600, color: T.navy, marginBottom: 10 }}>{p.role || "Role not named"} <span style={{ fontWeight: 500, color: T.fgM }}>· {p.name || "Unnamed"}</span></div>
          <div style={wrap}>
            {check(p, "single", "Only one person can do it")}
            {check(p, "atRisk", "At risk within 3 years")}
            {check(p, "hard", "Hard to fill locally")}
          </div>
          {coverageOf(team, p).atRisk && <div style={{ ...wrap, marginTop: 10 }}>{check(p, "soon", "Needed within the next 12 months")}</div>}
          {reliefFor(laborSaving, p).map((l, i) => (
            <p key={i} style={{ fontSize: 13.5, color: T.fgM, margin: "10px 0 0", lineHeight: 1.5 }}>
              Adjustment: <strong style={{ color: T.fg }}>{l.item}</strong> ({l.status || "planned"}) {l.hoursSaved ? `saves about ${l.hoursSaved} hours a year in this role` : "takes some work off this role"}. From Adoption and Efficiency, entered by the farmer.
            </p>
          ))}
        </div>
      ))}
      {laborSaving.some((l) => !l.relievesRole) && (
        <div style={cardStyle({ padding: "14px 18px" })}>
          <div style={cardLblStyle()}>Labor-saving adoptions not tied to a role</div>
          {laborSaving.filter((l) => !l.relievesRole).map((l, i) => (
            <p key={i} style={{ fontSize: 13.5, color: T.fgM, margin: i ? "6px 0 0" : 0 }}>{l.item} ({l.status || "planned"}){l.hoursSaved ? `, about ${l.hoursSaved} hours a year` : ""}. Name the role it relieves in Adoption and Efficiency to show it here.</p>
          ))}
        </div>
      )}
    </div>
  );
}

// ── 9. Fill paths ───────────────────────────────────────────────────────────
export function FillPaths({ ui, team, update, vision }) {
  const { T, cardStyle, cardLblStyle, inputStyle, Flag, Head } = ui;
  const risky = atRiskRoles(team);
  const rules = hiringRules(vision);
  const people = team.people;
  const hasNonFamilyHire = people.some((p) => ["fulltime", "parttime", "seasonal"].includes(p.kind) && !p.seeded);
  const set = (id, patch) => update({ fill: { ...team.fill, [id]: { ...(team.fill[id] || {}), ...patch } } });
  return (
    <div>
      <Head eyebrow="Team and Structure · Plan ahead" title="Fill paths" sub="For each role at risk within three years, how it gets filled." />
      {rules.length > 0 && (
        <div style={cardStyle()}>
          <div style={cardLblStyle()}>Your Strategic Vision rules on people and money</div>
          {rules.map((r, i) => <p key={i} style={{ fontSize: 14.5, color: T.fg, margin: i ? "8px 0 0" : 0 }}>{r.statement}{r.exception ? <span style={{ color: T.fgS }}> · Exceptions approved by {r.exception}</span> : null}</p>)}
        </div>
      )}
      {!risky.length && <Flag type="ok">No roles are marked at risk within three years. If that changes, mark them on the coverage check.</Flag>}
      {risky.map((p) => {
        const f = fillOf(team, p);
        const conflicts = pathConflicts(f.path, rules);
        return (
          <div key={p.id} style={cardStyle({ padding: "18px 20px" })}>
            <div style={{ fontSize: 16, fontWeight: 600, color: T.navy, marginBottom: 10 }}>{p.role || "Role not named"} <span style={{ fontWeight: 500, color: T.fgM }}>· {p.name}</span></div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {FILL_PATHS.map(([k, l]) => <Choice key={k} ui={ui} on={f.path === k} onClick={() => set(p.id, { path: k })}>{l}</Choice>)}
            </div>
            {f.path === "develop" && <div style={{ ...wrap, marginTop: 12 }}><Field ui={ui} label="Who will be developed"><PersonSelect ui={ui} label="Who will be developed" people={people.filter((x) => x.id !== p.id)} value={f.who} onChange={(v) => set(p.id, { who: v })} /></Field></div>}
            {f.path === "hire" && <p style={{ fontSize: 13.5, color: T.fgM, margin: "10px 0 0" }}>Places to look: local ag programs and colleges, apprenticeships, and seasonal labor programs.</p>}
            {f.path === "redesign" && <p style={{ fontSize: 13.5, color: T.fgM, margin: "10px 0 0" }}>Roles marked here are passed to Adoption and Efficiency as candidates.</p>}
            <div style={{ ...wrap, marginTop: 12 }}><Field ui={ui} label="Note (optional)"><input value={f.note || ""} onChange={(e) => set(p.id, { note: e.target.value })} style={inputStyle()} /></Field></div>
            {conflicts.length > 0 && <div style={{ marginTop: 12 }}><Flag type="warn">This path may conflict with your Strategic Vision rule: “{conflicts[0].statement}”. Check with {conflicts[0].owner || "the owners"} before going ahead.</Flag></div>}
            {f.path === "hire" && !hasNonFamilyHire && <Provider ui={ui} kind="Advisor" title="Payroll or HR service">Before the first non-family hire, a payroll or HR service can set up withholding, workers' compensation and a simple employee handbook.</Provider>}
          </div>
        );
      })}
    </div>
  );
}

// ── 10. Summary ─────────────────────────────────────────────────────────────
export function Summary({ ui, team, profile, labor, goStage }) {
  const { T, cardStyle, cardLblStyle, btnStyle, Flag, Head } = ui;
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const people = team.people.filter((p) => p.name.trim());
  const plan = planOutput(team);
  const t = team.thresholds || {};
  const colors = { navy: T.navy, moss: T.moss, gold: T.amber, fg: T.fg, muted: T.fgS, border: T.border, red: T.red };
  const download = async (kind) => {
    setBusy(kind); setError("");
    try {
      const model = buildTeamDoc({ ts: team, profile });
      await (kind === "pdf" ? downloadTeamPdf(model, colors) : downloadTeamDocx(model, colors));
    } catch {
      setError("The download could not be built. Try again.");
    } finally { setBusy(""); }
  };
  const groups = PERSON_KINDS.map(([k, l]) => [l, people.filter((p) => p.kind === k)]).filter(([, list]) => list.length);
  return (
    <div>
      <Head eyebrow="Team and Structure · Plan ahead" title="Team and Structure summary" sub="One page to share with everyone on the roster." />
      <TrackStrip ui={ui} ts={team} labor={labor} />
      <div style={cardStyle({ borderLeft: `4px solid ${T.amber}` })}>
        <div style={cardLblStyle()}>First step, next 90 days</div>
        <p style={{ fontSize: 18, fontWeight: 600, color: T.navy, margin: 0, lineHeight: 1.45 }}>{plan.ninety.text}</p>
        <div style={{ ...cardLblStyle(), marginTop: 18 }}>Next 12 months</div>
        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 15, lineHeight: 1.6, color: T.fg }}>{plan.twelve.map((x) => <li key={x.id}>{x.text}</li>)}</ul>
        <div style={{ ...cardLblStyle(), marginTop: 18 }}>Three-year direction</div>
        <p style={{ fontSize: 15, lineHeight: 1.6, color: T.fg, margin: 0 }}>{plan.direction}</p>
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Who is here</div>
        {!groups.length ? <p style={{ margin: 0, color: T.fgM }}>No one on the roster yet. <button type="button" onClick={() => goStage(2)} style={{ ...btnStyle("ghost"), fontSize: 14 }}>Add people</button></p> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {groups.map(([label, list]) => (
              <div key={label} style={{ borderLeft: `3px solid ${T.moss}`, paddingLeft: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: T.fgS }}>{label}</div>
                <div style={{ ...wrap, gap: 8, marginTop: 6 }}>{list.map((p) => <span key={p.id} style={{ border: `1px solid ${T.border}`, borderRadius: 8, padding: "6px 10px", fontSize: 14, color: T.fg }}><strong style={{ color: T.navy }}>{p.name}</strong>{p.role ? ` · ${p.role}` : ""}</span>)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      {people.length > 0 && (
        <div style={cardStyle()}>
          <div style={cardLblStyle()}>Role summaries</div>
          {people.map((p) => <p key={p.id} style={{ fontSize: 14.5, lineHeight: 1.55, color: T.fg, margin: "0 0 10px" }}><strong style={{ color: T.navy }}>{p.name}:</strong> {summaryText(team, p)}{!summaryDone(team, p) && <span style={{ color: T.amberT }}> (not confirmed yet)</span>}</p>)}
        </div>
      )}
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Who decides what</div>
        {ALL_DECISIONS.filter((d) => team.decisions[d.id]?.decides).map((d) => {
          const r = team.decisions[d.id];
          return <p key={d.id} style={{ fontSize: 14.5, color: T.fg, margin: "0 0 8px", lineHeight: 1.5 }}><strong style={{ color: T.navy }}>{d.label}:</strong> {nameOf(team.people, r.decides)} decides{r.asks ? `, asks ${nameOf(team.people, r.asks)} first` : ""}{r.told ? `, tells ${nameOf(team.people, r.told)}` : ""}.</p>;
        })}
        {!ALL_DECISIONS.some((d) => team.decisions[d.id]?.decides) && <p style={{ margin: 0, color: T.fgM }}>Not assigned yet.</p>}
        {thresholdsSet(t) && <p style={{ fontSize: 14.5, color: T.fg, margin: "10px 0 0" }}><strong style={{ color: T.navy }}>Amounts:</strong> under {money(num(t.roleLimit))} the person in the role decides; up to {money(num(t.ownersThreshold))} the manager decides; above that the owners decide together.{t.source === "estimate" ? " (Based on an estimate.)" : t.source === "fa" ? " (Started from Financial Analysis working capital.)" : ""}</p>}
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Three-year workforce plan</div>
        {atRiskRoles(team).map((p) => <p key={p.id} style={{ fontSize: 14.5, color: T.fg, margin: "0 0 8px" }}><strong style={{ color: T.navy }}>{p.role || p.name}</strong> ({p.name}): {fillOf(team, p).path ? FILL_PATHS.find(([k]) => k === fillOf(team, p).path)[1] : <span style={{ color: T.amberT }}>no fill path yet</span>}</p>)}
        {!atRiskRoles(team).length && <p style={{ margin: 0, color: T.fgM }}>No roles marked at risk.</p>}
        {singlePersonRoles(team).length > 0 && <p style={{ fontSize: 14, color: T.fgM, margin: "8px 0 0" }}>Only one person can do: {singlePersonRoles(team).map((p) => p.role || p.name).join(", ")}.</p>}
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Download and share</div>
        <div style={wrap}>
          <button type="button" onClick={() => download("pdf")} disabled={!!busy} style={btnStyle("primary")}>{busy === "pdf" ? "Building…" : "Download PDF"}</button>
          <button type="button" onClick={() => download("docx")} disabled={!!busy} style={btnStyle("outline")}>{busy === "docx" ? "Building…" : "Download Word"}</button>
        </div>
        {error && <div style={{ marginTop: 12 }}><Flag type="danger">{error}</Flag></div>}
      </div>
    </div>
  );
}
