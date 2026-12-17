import { useState } from "react";
import {
  FIT_CHOICES, ITEM_TYPES, MAX_CANDIDATES, PATHS, PATH_LABEL, PRELIM_FIELDS, REVIEW_VERDICTS, STATUS_LABEL, TYPE_LABEL, VERDICT_LABEL,
  autoPath, blankCandidate, blankItem, borrowingRules, discountRateOf, dscrRule, matchedSolutions, namedItems, num, pathOptions,
  reviewDateIsDefault, reviewDateOf, stillCosts, stressOf, thresholdOf, weakestOf,
} from "../lib/model.js";
import { buildAdoptionDoc, downloadAdoptionDocx, downloadAdoptionPdf } from "../lib/download.js";

const money = (n) => (n === null || n === undefined ? "—" : `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`);
const wrap = { display: "flex", flexWrap: "wrap", gap: 12 };
const col = (basis = 180) => ({ flex: `1 1 ${basis}px`, minWidth: 0 });
const clean = (s) => String(s || "").trim();

function Field({ ui, label, hint, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 5, ...col() }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: ui.T.navy }}>{label}</span>
      {children}
      {hint && <span style={{ fontSize: 12, color: ui.T.fgS, lineHeight: 1.45 }}>{hint}</span>}
    </label>
  );
}

function Choice({ ui, on, onClick, children }) {
  const { T } = ui;
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      style={{ border: `1px solid ${on ? T.green : T.border}`, background: on ? T.greenL : "#fff", color: on ? T.dgreen : T.fg, borderRadius: 8, padding: "9px 13px", fontSize: 14, fontWeight: on ? 600 : 500, cursor: "pointer", textAlign: "left", font: "inherit" }}>
      {children}
    </button>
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

// Where a number came from, shown next to every figure.
function Src({ ui, children }) {
  return <span style={{ fontSize: 11.5, color: ui.T.fgS, marginLeft: 6, whiteSpace: "nowrap" }}>({children})</span>;
}

export function PathBadge({ ui, path }) {
  const { T } = ui;
  const tone = path === "full" ? { bg: T.greenL, fg: T.dgreen, bd: T.green } : path === "preliminary" ? { bg: T.goldL || T.bgAlt, fg: T.navy, bd: T.gold || T.border } : { bg: T.bgAlt, fg: T.fgM, bd: T.border };
  return (
    <span style={{ display: "inline-block", fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", padding: "3px 9px", borderRadius: 999, background: tone.bg, color: tone.fg, border: `1px solid ${tone.bd}` }}>
      {PATH_LABEL[path]} path
    </span>
  );
}

const RecordsProviders = ({ ui }) => (
  <>
    <Provider ui={ui} kind="Solution provider" title="Good Agriculture">Bookkeeping built for farms, so income, expenses and loans land in one set of books.</Provider>
    <Provider ui={ui} kind="Solution provider" title="Gripp">Farm records and field data in one place, ready for the numbers this module needs.</Provider>
    <Provider ui={ui} kind="Solution provider" title="Emergent Connext">Connects the farm&apos;s scattered records so a lender or advisor sees one picture.</Provider>
  </>
);

export function ScoreStrip({ ui, score, path, efficiency }) {
  const { T } = ui;
  return (
    <div style={{ ...wrap, marginBottom: 20 }} aria-label="Module score">
      <div style={{ ...col(200), border: `1px solid ${T.border}`, borderRadius: 10, padding: "12px 14px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ fontSize: 12, fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: T.fgS }}>Adoption score</div>
          <PathBadge ui={ui} path={path} />
        </div>
        <div style={{ fontSize: 22, fontWeight: 700, color: T.navy }}>{score.total.toFixed(1)} <span style={{ fontSize: 13, color: T.fgS, fontWeight: 500 }}>/ 5</span></div>
        <div style={{ height: 6, background: T.border, borderRadius: 3, overflow: "hidden", marginTop: 6 }}>
          <div style={{ width: `${(score.total / 5) * 100}%`, height: "100%", background: T.green }} />
        </div>
      </div>
      {path === "full" && efficiency && (
        <div style={{ ...col(240), border: `1px solid ${T.border}`, borderRadius: 10, padding: "12px 14px" }}>
          <div style={{ fontSize: 12, fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color: T.fgS }}>Efficiency ratios</div>
          <div style={{ fontSize: 14, color: T.fg, marginTop: 4 }}>
            {efficiency.category ? <>Efficiency category: <strong>{STATUS_LABEL[efficiency.category]}</strong></> : "Efficiency ratios not scored yet"}
          </div>
          <div style={{ fontSize: 12.5, color: T.fgM, marginTop: 4, lineHeight: 1.45 }}>From Financial Analysis. These ratios govern the assessment score; the module score shows practice.</div>
        </div>
      )}
    </div>
  );
}

// ── 1. Cover ──────────────────────────────────────────────────────────────
export function Cover({ ui, ae, update, path, financial }) {
  const { T, cardStyle, cardLblStyle, inputStyle, Flag, Head } = ui;
  const auto = autoPath(financial, ae.prelim);
  const options = pathOptions(auto);
  const p = ae.prelim || {};
  const current = PATHS.find((x) => x.id === path);
  return (
    <div>
      <Head eyebrow="Adoption and Efficiency" title="Get more from what you bought, and buy the next thing right" sub="Most farms keep adding equipment, tech and practices without checking what the last ones did. This module reviews what is already here and runs every new investment through two questions before you sign." />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>What it covers</div>
        <ul style={{ margin: 0, paddingLeft: 20, color: T.fg, fontSize: 14.5, lineHeight: 1.6 }}>
          <li>Your efficiency baseline, read from Financial Analysis</li>
          <li>Everything adopted in the last five years, and whether it did its job</li>
          <li>Whether each item fits the way your farm wins</li>
          <li>Up to three new investments, tested on whether they pay and whether the farm can carry them</li>
          <li>A plan you can hand to your lender</li>
        </ul>
        <p style={{ fontSize: 14, color: T.fgM, margin: "12px 0 0" }}>About 20 minutes on the qualitative path; 45 to 60 minutes on the full path with one investment.</p>
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Have on hand</div>
        <ul style={{ margin: 0, paddingLeft: 20, color: T.fg, fontSize: 14.5, lineHeight: 1.6 }}>
          <li>Major equipment, with purchase year and price</li>
          <li>Technology subscriptions</li>
          <li>Practices changed in the last five years</li>
          <li>Quotes for anything you are considering</li>
        </ul>
      </div>
      <div style={cardStyle()}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
          <div style={cardLblStyle()}>Your path</div>
          <PathBadge ui={ui} path={path} />
        </div>
        <p style={{ fontSize: 14.5, color: T.fg, margin: "0 0 10px", lineHeight: 1.55 }}>{current.why}</p>
        {options.length > 1 && (
          <>
            <p style={{ fontSize: 13, color: T.fgM, margin: "0 0 8px" }}>You can move down a path, never up past what your data supports.</p>
            <div style={wrap}>
              {options.map((o) => <Choice key={o.id} ui={ui} on={path === o.id} onClick={() => update({ pathChoice: o.id })}>{o.label}</Choice>)}
            </div>
          </>
        )}
        {!financial?.completed && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: T.navy, marginBottom: 6 }}>Key numbers for the preliminary path</div>
            <p style={{ fontSize: 13, color: T.fgM, margin: "0 0 10px" }}>Fill all seven to unlock preliminary verdicts. Labeled &quot;entered by you&quot; everywhere they are used.</p>
            <div style={wrap}>
              {PRELIM_FIELDS.map(([k, label]) => (
                <Field key={k} ui={ui} label={label}>
                  <input inputMode="numeric" value={p[k] || ""} onChange={(e) => update({ prelim: { ...p, [k]: e.target.value } })} style={inputStyle()} />
                </Field>
              ))}
            </div>
          </div>
        )}
      </div>
      {path === "qualitative" && (
        <>
          <Flag type="info">On this path the first step is getting records in order. These providers help put them in one place.</Flag>
          <RecordsProviders ui={ui} />
        </>
      )}
    </div>
  );
}

// ── 2. Efficiency baseline ────────────────────────────────────────────────
const fmtRow = (r) => (r.fmt === "acre" ? `${money(r.value)}/ac` : `${Number(r.value).toFixed(1)}%`);

export function Baseline({ ui, path, rows, efficiency, goFA }) {
  const { T, cardStyle, cardLblStyle, btnStyle, Flag, Head } = ui;
  const weak = weakestOf(rows.filter((r) => !r.noBand));
  if (path === "qualitative") {
    return (
      <div>
        <Head eyebrow="Adoption and Efficiency · Baseline" title="Efficiency baseline" sub="How hard the farm's money, machinery and labor are working." />
        <div style={cardStyle()}>
          <p style={{ fontSize: 14.5, color: T.fg, margin: 0, lineHeight: 1.55 }}>With Financial Analysis complete, this step shows your operating expense ratio, asset turnover, machinery cost per acre and labor efficiency next to farms like yours, and points new investments at the weakest one.</p>
          <div style={{ marginTop: 14 }}><button type="button" onClick={goFA} style={btnStyle("primary")}>Go to Financial Analysis</button></div>
        </div>
        <RecordsProviders ui={ui} />
      </div>
    );
  }
  return (
    <div>
      <Head eyebrow="Adoption and Efficiency · Baseline" title="Efficiency baseline" sub="How hard the farm's money, machinery and labor are working." />
      <div style={cardStyle()}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div style={cardLblStyle()}>Efficiency category</div>
          <PathBadge ui={ui} path={path} />
        </div>
        <p style={{ fontSize: 14.5, color: T.fg, margin: "0 0 12px" }}>
          {weak ? <>The category reads <strong>{STATUS_LABEL[weak.status]}</strong>, set by its weakest member: {weak.label.toLowerCase()}.</> : "No scored ratios yet."}
        </p>
        {!rows.length && <Flag type="info">Financial Analysis has no efficiency figures yet. Add statement values there and they appear here.</Flag>}
        <div style={wrap}>
          {rows.map((r) => (
            <div key={r.key} style={{ ...col(220), border: `1px solid ${r === weak ? T.gold || T.border : T.border}`, borderRadius: 10, padding: "12px 14px" }}>
              <div style={{ fontSize: 12.5, fontWeight: 650, color: T.fgS }}>{r.label}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: T.navy, marginTop: 2 }}>{fmtRow(r)}</div>
              <div style={{ fontSize: 12.5, color: T.fgM, marginTop: 4, lineHeight: 1.45 }}>
                {r.noBand ? "Peer comparison for machinery cost per acre is coming; your own figure is shown for now." : <>{STATUS_LABEL[r.status]}{r.bench ? ` · ${r.bench}` : ""}</>}
              </div>
              <div style={{ fontSize: 11.5, color: T.fgS, marginTop: 4 }}>{r.entered ? "Entered by you" : "From Financial Analysis"}{r.key === "labor" ? " · same figure as Team and Structure" : ""}</div>
            </div>
          ))}
        </div>
        {path === "full" && efficiency && (
          <p style={{ fontSize: 12.5, color: T.fgM, margin: "12px 0 0", lineHeight: 1.5 }}>
            Peer class: {efficiency.peerClassLabel}{efficiency.tenureClass ? ` · tenure: ${efficiency.tenureClass}` : ""}. Asset turnover {efficiency.assetTurnover?.landExcluded ? "excludes land, so owned and rented ground compare fairly" : "includes land; add owned land value in Financial Analysis to normalize for tenure"}.
          </p>
        )}
        {path === "preliminary" && <p style={{ fontSize: 12.5, color: T.fgM, margin: "12px 0 0" }}>Preliminary: general bands only, from the numbers you entered. Machinery cost and labor efficiency need Financial Analysis.</p>}
      </div>
    </div>
  );
}

// ── 3. Adoption inventory ─────────────────────────────────────────────────
export function Inventory({ ui, ae, update }) {
  const { T, cardStyle, btnStyle, inputStyle, Flag, Head } = ui;
  const list = ae.inventory || [];
  const set = (inventory) => update({ inventory, inventoryTouched: true });
  const patch = (id, p) => set(list.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const seeded = list.some((i) => i.seeded);
  return (
    <div>
      <Head eyebrow="Adoption and Efficiency · Baseline" title="Adoption inventory" sub="Equipment, precision tech, software and practices adopted in the last five years." />
      {seeded && <Flag type="info">Some items were filled in from your Farm Profile. Edit or remove anything that is wrong.</Flag>}
      {list.map((i, n) => (
        <div key={i.id} style={cardStyle()}>
          <div style={wrap}>
            <Field ui={ui} label="Item"><input value={i.item} onChange={(e) => patch(i.id, { item: e.target.value, seeded: false })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Type">
              <select value={i.type} onChange={(e) => patch(i.id, { type: e.target.value })} style={inputStyle()}>
                {ITEM_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field ui={ui} label="Year"><input inputMode="numeric" value={i.year} onChange={(e) => patch(i.id, { year: e.target.value })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Cost"><input inputMode="numeric" value={i.cost} onChange={(e) => patch(i.id, { cost: e.target.value })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Yearly cost now" hint="Subscriptions, upkeep. Leave blank if none."><input inputMode="numeric" value={i.annualCost || ""} onChange={(e) => patch(i.id, { annualCost: e.target.value })} style={inputStyle()} /></Field>
          </div>
          <div style={{ marginTop: 12 }}>
            <Field ui={ui} label="What was it meant to do?"><input value={i.purpose} onChange={(e) => patch(i.id, { purpose: e.target.value })} style={inputStyle()} /></Field>
          </div>
          <div style={{ marginTop: 10 }}>
            <button type="button" onClick={() => set(list.filter((x) => x.id !== i.id))} style={btnStyle("outline")} aria-label={`Remove item ${n + 1}`}>Remove</button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => set([...list, blankItem()])} style={btnStyle("primary")}>Add an item</button>
      {!list.length && <p style={{ fontSize: 13.5, color: T.fgM, marginTop: 10 }}>Nothing listed yet. Start with the most expensive thing bought in the last five years.</p>}
    </div>
  );
}

// ── 4. Post-season review ─────────────────────────────────────────────────
export function Review({ ui, ae, update }) {
  const { T, cardStyle, cardLblStyle, inputStyle, Head } = ui;
  const items = namedItems(ae);
  const rv = ae.review || {};
  const set = (id, p) => update({ review: { ...rv, [id]: { ...(rv[id] || {}), ...p } } });
  const partial = items.some((i) => rv[i.id]?.partialAcres);
  return (
    <div>
      <Head eyebrow="Adoption and Efficiency · Review" title="Post-season review" sub="For each item: did it do what it was meant to?" />
      {!items.length && <div style={cardStyle()}><p style={{ margin: 0, fontSize: 14.5, color: T.fg }}>Add items to the adoption inventory first.</p></div>}
      {items.map((i) => {
        const r = rv[i.id] || {};
        return (
          <div key={i.id} style={cardStyle()}>
            <div style={cardLblStyle()}>{clean(i.item)}</div>
            {clean(i.purpose) && <p style={{ fontSize: 13.5, color: T.fgM, margin: "0 0 10px" }}>Meant to: {clean(i.purpose)}</p>}
            <div style={wrap}>
              <Field ui={ui} label="Hours saved a year"><input inputMode="numeric" value={r.hoursSaved || ""} onChange={(e) => set(i.id, { hoursSaved: e.target.value })} style={inputStyle()} /></Field>
              <Field ui={ui} label="Input savings a year ($)"><input inputMode="numeric" value={r.inputSavings || ""} onChange={(e) => set(i.id, { inputSavings: e.target.value })} style={inputStyle()} /></Field>
              <Field ui={ui} label="Yield change (%)"><input inputMode="decimal" value={r.yieldChange || ""} onChange={(e) => set(i.id, { yieldChange: e.target.value })} style={inputStyle()} /></Field>
              <Field ui={ui} label="Repair cost a year ($)"><input inputMode="numeric" value={r.repairCost || ""} onChange={(e) => set(i.id, { repairCost: e.target.value })} style={inputStyle()} /></Field>
            </div>
            <div style={{ ...wrap, marginTop: 12 }}>
              <Field ui={ui} label="Role it relieves (if any)" hint="Team and Structure shows this on its coverage step."><input value={r.relievesRole || ""} onChange={(e) => set(i.id, { relievesRole: e.target.value })} style={inputStyle()} /></Field>
              <Field ui={ui} label="Notes"><input value={r.notes || ""} onChange={(e) => set(i.id, { notes: e.target.value })} style={inputStyle()} /></Field>
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: T.fg, marginTop: 12 }}>
              <input type="checkbox" checked={!!r.partialAcres} onChange={(e) => set(i.id, { partialAcres: e.target.checked })} />
              Trialed on only part of the farm&apos;s acres
            </label>
            <div style={{ fontSize: 13, fontWeight: 600, color: T.navy, margin: "12px 0 6px" }}>Verdict</div>
            <div style={wrap}>
              {REVIEW_VERDICTS.map(([v, l]) => <Choice key={v} ui={ui} on={r.verdict === v} onClick={() => set(i.id, { verdict: v })}>{l}</Choice>)}
            </div>
            {["cut", "fix"].includes(r.verdict) && stillCosts(ae, i) && <p style={{ fontSize: 13, color: T.red || T.fg, margin: "10px 0 0" }}>Still costs money each year, so this becomes a first step in the plan.</p>}
          </div>
        );
      })}
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Next post-season review</div>
        <div style={wrap}>
          <Field ui={ui} label="Date" hint={reviewDateIsDefault(ae) ? "Default: after the next harvest. Change it to fit your season." : "Set by you."}>
            <input type="date" value={reviewDateOf(ae)} onChange={(e) => update({ nextReviewDate: e.target.value })} style={inputStyle()} />
          </Field>
        </div>
      </div>
      <Provider ui={ui} kind="Solution provider" title="AgWorld">Tracks cost and results by field, so next season&apos;s review has evidence instead of memory.</Provider>
      {partial && <Provider ui={ui} kind="Advisor" title="Agronomist or precision ag consultant">An item trialed on part of the acres needs a fair side-by-side comparison before you scale it or cut it.</Provider>}
    </div>
  );
}

// ── 5. Fit with the farm's edge ───────────────────────────────────────────
export function Fit({ ui, ae, update, vision }) {
  const { T, cardStyle, cardLblStyle, inputStyle, Flag, Head } = ui;
  const items = namedItems(ae);
  const edge = vision?.data?.competitiveAdvantages || [];
  const fit = ae.fit || {};
  const notes = ae.fitNotes || {};
  return (
    <div>
      <Head eyebrow="Adoption and Efficiency · Review" title="Fit with the farm's edge" sub="Does each item support the way your farm wins?" />
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Our farm wins by…</div>
        {edge.length ? (
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14.5, color: T.fg, lineHeight: 1.6 }}>{edge.map((e, i) => <li key={i}>{e}</li>)}</ul>
        ) : (
          <p style={{ margin: 0, fontSize: 14, color: T.fgM }}>No competitive advantages confirmed in Strategic Vision yet. You can still mark fit against how you think the farm wins.</p>
        )}
        <p style={{ fontSize: 12, color: T.fgS, margin: "8px 0 0" }}>From Strategic Vision</p>
      </div>
      {items.map((i) => (
        <div key={i.id} style={cardStyle()}>
          <div style={cardLblStyle()}>{clean(i.item)}</div>
          <div style={wrap}>
            {FIT_CHOICES.map(([v, l]) => <Choice key={v} ui={ui} on={fit[i.id] === v} onClick={() => update({ fit: { ...fit, [i.id]: v } })}>{l}</Choice>)}
          </div>
          {fit[i.id] === "against" && (
            <div style={{ marginTop: 12 }}>
              <Flag type="warn">Tension: {clean(i.item)} pulls against {edge[0] ? `"${edge[0]}"` : "the farm's edge"}. Nothing is blocked; name the tradeoff so it is a choice, not an accident.</Flag>
              <div style={{ marginTop: 8 }}>
                <Field ui={ui} label="The tradeoff"><input value={notes[i.id] || ""} onChange={(e) => update({ fitNotes: { ...notes, [i.id]: e.target.value } })} style={inputStyle()} /></Field>
              </div>
            </div>
          )}
        </div>
      ))}
      {!items.length && <div style={cardStyle()}><p style={{ margin: 0, fontSize: 14.5 }}>Add items to the adoption inventory first.</p></div>}
    </div>
  );
}

// ── 6. Candidates ─────────────────────────────────────────────────────────
export function Candidates({ ui, ae, update, team, rows }) {
  const { T, cardStyle, cardLblStyle, btnStyle, inputStyle, Flag, Head } = ui;
  const list = ae.candidates || [];
  const full = list.length >= MAX_CANDIDATES;
  const set = (candidates) => update({ candidates: candidates.slice(0, MAX_CANDIDATES) });
  const patch = (id, p) => set(list.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const add = (p) => !full && set([...list, blankCandidate(p)]);
  const has = (name) => list.some((c) => clean(c.name).toLowerCase() === name.toLowerCase());
  const automate = team?.data?.automationCandidates || [];
  const { weak, list: matched } = matchedSolutions(rows);
  return (
    <div>
      <Head eyebrow="Adoption and Efficiency · Decide" title="Candidates" sub={`Up to ${MAX_CANDIDATES} investments you are considering.`} />
      <Flag type="info">The limit is three because a farm can only gather real quotes and run real numbers on a few at once. Pick the ones that matter; the rest wait for next season.</Flag>
      {(automate.length > 0 || matched.length > 0) && (
        <div style={cardStyle()}>
          <div style={cardLblStyle()}>Suggestions</div>
          {automate.map((role) => (
            <div key={role} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "8px 0", borderTop: `1px solid ${T.div || T.border}` }}>
              <span style={{ fontSize: 14, color: T.fg }}>Automate or redesign: {role} <Src ui={ui}>Team and Structure</Src></span>
              <button type="button" disabled={full || has(`Automate: ${role}`)} onClick={() => add({ name: `Automate: ${role}`, type: "precision", source: "team", relievesRole: role })} style={btnStyle("outline")}>Add</button>
            </div>
          ))}
          {matched.map((m) => (
            <div key={m.name} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "8px 0", borderTop: `1px solid ${T.div || T.border}` }}>
              <span style={{ fontSize: 14, color: T.fg }}>{m.name}<span style={{ display: "block", fontSize: 12.5, color: T.fgM }}>{m.why} Weakest ratio: {weak.label.toLowerCase()}.</span></span>
              <button type="button" disabled={full || has(m.name)} onClick={() => add({ name: m.name, type: m.type, source: "matched" })} style={btnStyle("outline")}>Add</button>
            </div>
          ))}
        </div>
      )}
      {list.map((c, n) => (
        <div key={c.id} style={cardStyle()}>
          <div style={cardLblStyle()}>Candidate {n + 1}{c.source === "team" ? " · from Team and Structure" : c.source === "matched" ? " · matched to your weakest ratio" : ""}</div>
          <div style={wrap}>
            <Field ui={ui} label="What is it?"><input value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Type">
              <select value={c.type} onChange={(e) => patch(c.id, { type: e.target.value })} style={inputStyle()}>
                {ITEM_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
          </div>
          <div style={{ ...wrap, marginTop: 12 }}>
            <Field ui={ui} label="Hours saved a year (estimate)"><input inputMode="numeric" value={c.hoursSaved} onChange={(e) => patch(c.id, { hoursSaved: e.target.value })} style={inputStyle()} /></Field>
            <Field ui={ui} label="Role it relieves"><input value={c.relievesRole} onChange={(e) => patch(c.id, { relievesRole: e.target.value })} style={inputStyle()} /></Field>
          </div>
          <div style={{ marginTop: 10 }}><button type="button" onClick={() => set(list.filter((x) => x.id !== c.id))} style={btnStyle("outline")}>Remove</button></div>
        </div>
      ))}
      <button type="button" disabled={full} onClick={() => add({})} style={{ ...btnStyle("primary"), opacity: full ? 0.5 : 1 }}>{full ? "Three candidates is the limit" : "Add your own idea"}</button>
      <Provider ui={ui} kind="Solution provider" title="Cropzilla">Compares equipment and input options on your acres, so candidates start from real numbers.</Provider>
    </div>
  );
}

// ── 7. Does it pay? ───────────────────────────────────────────────────────
export function Pays({ ui, ae, update, gate, team, efficiency, setOwnersThreshold, path }) {
  const { T, cardStyle, cardLblStyle, inputStyle, Flag, Head } = ui;
  const list = ae.candidates || [];
  const patch = (id, p) => update({ candidates: list.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const g = ae.gate || {};
  const rate = discountRateOf(ae, efficiency);
  const stress = stressOf(ae);
  const threshold = thresholdOf(team, ae);
  const [draft, setDraft] = useState("");
  return (
    <div>
      <Head eyebrow="Adoption and Efficiency · Decide" title="Does it pay?" sub="The investment's own numbers: what it costs, what it returns, and how long it lasts." />
      <div style={cardStyle()}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div style={cardLblStyle()}>Assumptions</div>
          <PathBadge ui={ui} path={path} />
        </div>
        <div style={wrap}>
          <Field ui={ui} label="Discount rate (%)" hint={`Using ${rate.value}% (${rate.source}).`}>
            <input inputMode="decimal" placeholder={String(rate.value)} value={g.discountRate || ""} onChange={(e) => update({ gate: { ...g, discountRate: e.target.value } })} style={inputStyle()} />
          </Field>
          <Field ui={ui} label="Stress case: cut the benefit by (%)" hint={`Using ${stress.value}% (${stress.source}).`}>
            <input inputMode="numeric" value={g.stressCut ?? ""} onChange={(e) => update({ gate: { ...g, stressCut: e.target.value } })} style={inputStyle()} />
          </Field>
        </div>
        <div style={{ marginTop: 12, fontSize: 14, color: T.fg }}>
          {threshold.value !== null ? (
            <>Owners&apos; decision amount: <strong>{money(threshold.value)}</strong><Src ui={ui}>{threshold.source}</Src>. Candidates at or above it run through the gate.</>
          ) : (
            <div>
              <p style={{ margin: "0 0 8px" }}>No owners&apos; decision amount set yet. Set one here; it saves to Team and Structure so both modules share one number. Until then every candidate runs through the gate.</p>
              <div style={wrap}>
                <Field ui={ui} label="Owners decide above ($)">
                  <input inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => num(draft) !== null && setOwnersThreshold(num(draft))} style={inputStyle()} />
                </Field>
              </div>
            </div>
          )}
        </div>
      </div>
      {list.filter((c) => clean(c.name)).map((c) => {
        const r = gate.find((x) => x.id === c.id) || {};
        return (
          <div key={c.id} style={cardStyle()}>
            <div style={cardLblStyle()}>{clean(c.name)}</div>
            <div style={wrap}>
              <Field ui={ui} label="Upfront cost ($)" hint="Entered by you"><input inputMode="numeric" value={c.cost} onChange={(e) => patch(c.id, { cost: e.target.value })} style={inputStyle()} /></Field>
              <Field ui={ui} label="Annual net benefit ($)" hint="Estimate: savings plus added revenue, minus new running costs"><input inputMode="numeric" value={c.benefit} onChange={(e) => patch(c.id, { benefit: e.target.value })} style={inputStyle()} /></Field>
              <Field ui={ui} label="Useful life (years)" hint="Estimate"><input inputMode="numeric" value={c.life} onChange={(e) => patch(c.id, { life: e.target.value })} style={inputStyle()} /></Field>
            </div>
            {r.below && <p style={{ fontSize: 14, color: T.fgM, margin: "12px 0 0" }}>Under the {money(r.threshold.value)} owners&apos; decision amount, so the person in the role decides. No gate needed.</p>}
            {r.ready && !r.below && (
              <div style={{ ...wrap, marginTop: 14 }}>
                {[["Payback", r.payback === null ? "Not reached" : `${r.payback.toFixed(1)} years`], ["ROI", `${Math.round(r.roi * 100)}%`], ["Net present value", money(r.npv)], [`Stress case (−${stress.value}%)`, money(r.stressNpv)]].map(([l, v]) => (
                  <div key={l} style={{ ...col(140), background: T.bgAlt, borderRadius: 8, padding: "10px 12px" }}>
                    <div style={{ fontSize: 12, color: T.fgS, fontWeight: 650 }}>{l}</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: T.navy }}>{v}</div>
                  </div>
                ))}
              </div>
            )}
            {r.ready && !r.below && (
              <p style={{ fontSize: 14, color: T.fg, margin: "12px 0 0" }}>
                {r.paysUnderStress ? "Pays, even under the stress case." : "Does not pay under the stress case."}
                {r.answerChanges ? " The stress case changes the answer, so the benefit estimate matters more than anything else here." : " The stress case does not change the answer."}
              </p>
            )}
            {!r.ready && !r.below && <p style={{ fontSize: 13.5, color: T.fgM, margin: "12px 0 0" }}>Enter cost, yearly benefit and useful life to see the result.</p>}
          </div>
        );
      })}
      {!list.some((c) => clean(c.name)) && <Flag type="info">Add a candidate on the previous step first.</Flag>}
      <p style={{ fontSize: 12.5, color: T.fgM, lineHeight: 1.5 }}>Payback = upfront cost ÷ annual net benefit. ROI = (benefit over the useful life − cost) ÷ cost. Net present value discounts each year&apos;s benefit at the rate above and subtracts the cost.</p>
      <Provider ui={ui} kind="Solution provider" title="Cropzilla">Equipment and input decision support, so the yearly benefit is grounded in your acres rather than a sales sheet.</Provider>
    </div>
  );
}

// ── 8. Can the farm carry it? ─────────────────────────────────────────────
export function Carry({ ui, ae, update, gate, path, vision, goFA }) {
  const { T, cardStyle, cardLblStyle, btnStyle, inputStyle, Flag, Head } = ui;
  const list = ae.candidates || [];
  const patch = (id, p) => update({ candidates: list.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  if (path === "qualitative") {
    return (
      <div>
        <Head eyebrow="Adoption and Efficiency · Decide" title="Can the farm carry it?" sub="Debt service coverage and working capital, before and after." />
        <div style={cardStyle()}>
          <p style={{ margin: 0, fontSize: 14.5, color: T.fg, lineHeight: 1.55 }}>This check needs the farm&apos;s debt payments, income and working capital. Without them no investment gets a go or not-now verdict here. Finish Financial Analysis, or enter the seven key numbers on the cover page.</p>
          <div style={{ marginTop: 14 }}><button type="button" onClick={goFA} style={btnStyle("primary")}>Go to Financial Analysis</button></div>
        </div>
      </div>
    );
  }
  const rule = dscrRule(vision);
  const rules = borrowingRules(vision);
  const live = gate.filter((g) => g.ready && !g.below);
  const lenderNeeded = live.some((g) => g.verdict === "go-if" && g.financingCondition);
  return (
    <div>
      <Head eyebrow="Adoption and Efficiency · Decide" title="Can the farm carry it?" sub="Debt service coverage and working capital, before and after the purchase." />
      {path === "preliminary" && <Flag type="warn">Preliminary: these verdicts use numbers you entered. Finish Financial Analysis before signing anything.</Flag>}
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>The bar</div>
        <p style={{ margin: 0, fontSize: 14.5, color: T.fg }}>Debt service coverage of at least <strong>{rule.value.toFixed(2)}</strong><Src ui={ui}>{rule.source === "default" ? "default, no borrowing rule names one" : rule.source}</Src> and working capital above zero.</p>
        {rules.length > 0 && <ul style={{ margin: "8px 0 0", paddingLeft: 20, fontSize: 13.5, color: T.fgM }}>{rules.map((r, i) => <li key={i}>{r.statement}<Src ui={ui}>Strategic Vision rule</Src></li>)}</ul>}
      </div>
      {live.map((g) => {
        const c = list.find((x) => x.id === g.id) || {};
        const k = g.carry;
        return (
          <div key={g.id} style={cardStyle()}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <div style={cardLblStyle()}>{g.name}</div>
              <PathBadge ui={ui} path={path} />
            </div>
            <div style={wrap}>
              <Field ui={ui} label="How it is paid">
                <select value={c.financed ? "financed" : "cash"} onChange={(e) => patch(c.id, { financed: e.target.value === "financed" })} style={inputStyle()}>
                  <option value="cash">Cash</option>
                  <option value="financed">Financed</option>
                </select>
              </Field>
              {c.financed && <>
                <Field ui={ui} label="Down payment ($)"><input inputMode="numeric" value={c.down} onChange={(e) => patch(c.id, { down: e.target.value })} style={inputStyle()} /></Field>
                <Field ui={ui} label="Term (years)"><input inputMode="numeric" value={c.term} onChange={(e) => patch(c.id, { term: e.target.value })} style={inputStyle()} /></Field>
                <Field ui={ui} label="Loan rate (%)" hint={`Blank uses ${g.rate.value}% (${g.rate.source})`}><input inputMode="decimal" value={c.rate} onChange={(e) => patch(c.id, { rate: e.target.value })} style={inputStyle()} /></Field>
              </>}
            </div>
            {k && (
              <div style={{ ...wrap, marginTop: 14 }}>
                {[["Debt service coverage", k.dscrBefore === null ? "No debt" : k.dscrBefore.toFixed(2), k.dscrAfter === null ? "No debt" : k.dscrAfter.toFixed(2)],
                  ["Working capital", money(k.wcBefore), money(k.wcAfter)],
                  ["New annual payment", "—", money(k.payment)]].map(([l, b, a]) => (
                  <div key={l} style={{ ...col(160), background: T.bgAlt, borderRadius: 8, padding: "10px 12px" }}>
                    <div style={{ fontSize: 12, color: T.fgS, fontWeight: 650 }}>{l}</div>
                    <div style={{ fontSize: 14, color: T.fg, marginTop: 2 }}>Before {b} · <strong style={{ color: T.navy }}>After {a}</strong></div>
                  </div>
                ))}
              </div>
            )}
            {k && <p style={{ fontSize: 11.5, color: T.fgS, margin: "6px 0 0" }}>Farm figures: {k.source === "Financial Analysis" ? "from Financial Analysis" : "entered by you"}. After-purchase coverage counts the stress-case benefit.</p>}
            {g.verdict && <Verdict ui={ui} g={g} />}
          </div>
        );
      })}
      {!live.length && <Flag type="info">No candidate has finished the pay check yet, or every candidate is under the owners&apos; decision amount.</Flag>}
      {lenderNeeded && <Provider ui={ui} kind="Advisor" title="Your lender">A go-if verdict here turns on financing terms. Take this page to your lender and ask about the term or down payment named in the condition.</Provider>}
    </div>
  );
}

export function Verdict({ ui, g }) {
  const { T } = ui;
  const tone = g.verdict === "go" ? T.green : g.verdict === "go-if" ? (T.gold || T.navy) : (T.red || T.navy);
  return (
    <div style={{ marginTop: 14, borderTop: `1px solid ${T.border}`, paddingTop: 12 }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: tone }}>
        {g.preliminary ? "Preliminary: " : ""}{VERDICT_LABEL[g.verdict]}{g.condition ? ` ${g.condition}` : ""}
      </div>
      <ul style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 13.5, color: T.fgM, lineHeight: 1.55 }}>{g.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
    </div>
  );
}

// ── 9. Adoption plan ──────────────────────────────────────────────────────
export function Plan({ ui, ae, profile, results, plan, score, path }) {
  const { T, cardStyle, cardLblStyle, btnStyle, Flag, Head } = ui;
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const colors = { fg: T.fg, muted: T.fgS, navy: T.navy, gold: T.gold || T.green, moss: T.green, border: T.border };
  const run = async (kind) => {
    setBusy(kind); setErr(null);
    try {
      const model = buildAdoptionDoc({ ae, profile, results, plan, score });
      await (kind === "pdf" ? downloadAdoptionPdf : downloadAdoptionDocx)(model, colors);
    } catch {
      setErr("The download could not be built. Try again, or try the other format.");
    } finally { setBusy(null); }
  };
  const items = namedItems(ae);
  return (
    <div>
      <Head eyebrow="Adoption and Efficiency · Decide" title="Adoption plan" sub="One step now, a few this year, and a direction for three years. Written to hand to a lender." />
      <div style={cardStyle({ borderTop: `4px solid ${T.gold || T.green}` })}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div style={cardLblStyle()}>First step, next 90 days</div>
          <PathBadge ui={ui} path={path} />
        </div>
        <p style={{ fontSize: 17, fontWeight: 600, color: T.navy, margin: 0, lineHeight: 1.45 }}>{plan.ninety.text}</p>
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Next 12 months</div>
        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14.5, color: T.fg, lineHeight: 1.6 }}>{plan.twelve.map((t, i) => <li key={i}>{t}</li>)}</ul>
        <div style={{ ...cardLblStyle(), marginTop: 14 }}>Three-year direction</div>
        <p style={{ margin: 0, fontSize: 14.5, color: T.fg, lineHeight: 1.55 }}>{plan.direction}</p>
      </div>
      <div style={cardStyle()}>
        <div style={cardLblStyle()}>Inventory and verdicts</div>
        {items.length ? items.map((i) => (
          <div key={i.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "7px 0", borderTop: `1px solid ${T.div || T.border}`, fontSize: 14 }}>
            <span>{clean(i.item)} <span style={{ color: T.fgS }}>· {TYPE_LABEL[i.type]}</span></span>
            <span style={{ color: T.fgM }}>{ae.review?.[i.id]?.verdict ? REVIEW_VERDICTS.find(([v]) => v === ae.review[i.id].verdict)[1] : "Not reviewed"}{ae.fit?.[i.id] === "against" ? " · tension" : ""}</span>
          </div>
        )) : <p style={{ margin: 0, fontSize: 14, color: T.fgM }}>No items yet.</p>}
        <div style={{ ...cardLblStyle(), marginTop: 14 }}>Gate results</div>
        {results.gate.length ? results.gate.map((g) => (
          <div key={g.id} style={{ padding: "7px 0", borderTop: `1px solid ${T.div || T.border}`, fontSize: 14 }}>
            <strong>{g.name}</strong>: {g.below ? "under the decision amount" : !g.ready ? "numbers still needed" : g.verdict ? `${g.preliminary ? "Preliminary: " : ""}${VERDICT_LABEL[g.verdict]}${g.condition ? ` ${g.condition}` : ""}` : g.paysUnderStress ? "pays under the stress case (no verdict without farm numbers)" : "does not pay under the stress case"}
          </div>
        )) : <p style={{ margin: 0, fontSize: 14, color: T.fgM }}>No candidates yet.</p>}
        <p style={{ fontSize: 13.5, color: T.fgM, margin: "12px 0 0" }}>Next post-season review: {reviewDateOf(ae)}{reviewDateIsDefault(ae) ? " (default)" : ""}</p>
      </div>
      <div style={wrap}>
        <button type="button" onClick={() => run("pdf")} disabled={!!busy} style={btnStyle("primary")}>{busy === "pdf" ? "Building…" : "Download PDF"}</button>
        <button type="button" onClick={() => run("docx")} disabled={!!busy} style={btnStyle("outline")}>{busy === "docx" ? "Building…" : "Download Word"}</button>
      </div>
      {err && <div style={{ marginTop: 12 }}><Flag type="warn">{err}</Flag></div>}
    </div>
  );
}
