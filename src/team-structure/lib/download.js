// Builds the downloadable Team and Structure summary (PDF and Word), following
// src/vision-download.js: one document model, both libraries loaded with
// dynamic import() on click so they stay out of the main bundle. Read-only.

import {
  ALL_DECISIONS, FILL_LABEL, KIND_LABEL, MEETINGS, MEETING_STATUS, PERSON_KINDS,
  atRiskRoles, coverageOf, fillOf, nameOf, num, planOutput, singlePersonRoles, summaryText, trackScores,
} from "./model.js";

const clean = (s) => String(s || "").trim();
const money = (n) => (n === null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);
const STATUS = Object.fromEntries(MEETING_STATUS);

export function buildTeamDoc({ ts, profile }) {
  const people = (ts.people || []).filter((p) => clean(p.name));
  const farmName = clean(profile?.name) || clean(profile?.location) || "Our farm";
  const plan = planOutput(ts);
  const scores = trackScores(ts);

  const chart = PERSON_KINDS.map(([kind, label]) => ({
    label, names: people.filter((p) => p.kind === kind).map((p) => `${p.name}${clean(p.role) ? ` (${clean(p.role)})` : ""}`),
  })).filter((g) => g.names.length);

  const decisions = ALL_DECISIONS.map((d) => {
    const r = (ts.decisions || {})[d.id] || {};
    const who = [r.decides && `Decides: ${nameOf(people, r.decides)}`, r.asks && `Asked first: ${nameOf(people, r.asks)}`, r.told && `Told: ${nameOf(people, r.told)}`].filter(Boolean);
    return who.length ? `${d.label}. ${who.join(" · ")}` : null;
  }).filter(Boolean);

  const t = ts.thresholds || {};
  const a = num(t.roleLimit), b = num(t.ownersThreshold);
  const thresholds = a !== null && b !== null ? [
    `Under ${money(a)}: the person in the role decides.`,
    `${money(a)} to ${money(b)}: the manager decides.`,
    `Over ${money(b)}: the owners decide together.`,
  ] : [];

  const meetings = MEETINGS.map((m) => {
    const s = (ts.meetings || {})[m.id];
    if (!s || s === "no") return null;
    return `${m.label}: ${STATUS[s].toLowerCase()}${m.id === "annual" && clean(ts.meetings.annualDate) ? `, set for ${clean(ts.meetings.annualDate)}` : ""}.`;
  }).filter(Boolean);

  const workforce = atRiskRoles(ts).map((p) => {
    const f = fillOf(ts, p);
    return `${clean(p.role) || p.name} (${p.name}): ${f.path ? FILL_LABEL[f.path] : "no fill path yet"}${clean(f.note) ? `. ${clean(f.note)}` : ""}.`;
  });
  const single = singlePersonRoles(ts).map((p) => `${clean(p.role) || p.name}: only ${p.name} can do it now${coverageOf(ts, p).hard ? ", and it is hard to fill locally" : ""}.`);

  const sections = [
    { label: "Who is here", chart },
    { label: "Role summaries", lines: people.map((p) => `${p.name}${clean(p.role) ? `, ${clean(p.role)}` : ""}${p.kind ? ` (${KIND_LABEL[p.kind]})` : ""}: ${summaryText(ts, p)}`) },
    { label: "Who decides what", lines: decisions },
    { label: "Decision amounts", lines: thresholds },
    { label: "Meeting rhythm", lines: meetings },
    { label: "Three-year workforce plan", lines: [...workforce, ...single] },
  ].filter((s) => (s.chart ? s.chart.length : s.lines.length));

  return {
    farmName,
    location: clean(profile?.location),
    mix: clean(profile?.productionMix),
    sections,
    first: plan.ninety.text,
    twelve: plan.twelve.map((x) => x.text),
    direction: plan.direction,
    scores: `Structure track ${scores.structure.toFixed(1)} / 5 · Workforce track ${scores.workforce.toFixed(1)} / 5`,
    fileBase: `${farmName.replace(/[^A-Za-z0-9]+/g, "")}_TeamAndStructure`,
  };
}

function save(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const hex = (c) => c.replace("#", "");

export async function downloadTeamPdf(model, colors) {
  const [React, pdfLib] = await Promise.all([import("react"), import("@react-pdf/renderer")]);
  const { Document, Page, Text, View, StyleSheet, pdf } = pdfLib;
  const h = React.createElement;
  const C = colors;
  const s = StyleSheet.create({
    page: { fontFamily: "Helvetica", fontSize: 10.5, color: C.fg, padding: 54, lineHeight: 1.5 },
    eyebrow: { fontSize: 8.5, letterSpacing: 1.5, color: C.muted, textTransform: "uppercase", marginBottom: 4 },
    farm: { fontSize: 22, fontFamily: "Helvetica-Bold", color: C.navy, lineHeight: 1.2, marginBottom: 4 },
    meta: { fontSize: 10, color: C.muted, marginTop: 4 },
    head: { borderBottomWidth: 2, borderBottomColor: C.navy, borderBottomStyle: "solid", paddingBottom: 12, marginBottom: 16 },
    first: { borderLeftWidth: 3, borderLeftColor: C.gold, borderLeftStyle: "solid", paddingLeft: 12, marginBottom: 18 },
    firstText: { fontSize: 13, lineHeight: 1.4, color: C.navy, fontFamily: "Helvetica-Bold" },
    label: { fontSize: 8.5, letterSpacing: 1.3, textTransform: "uppercase", color: C.muted, marginBottom: 5 },
    section: { marginBottom: 14 },
    line: { marginBottom: 4 },
    group: { borderLeftWidth: 2, borderLeftColor: C.moss, borderLeftStyle: "solid", paddingLeft: 10, marginBottom: 6 },
    bold: { fontFamily: "Helvetica-Bold", color: C.navy },
    footer: { borderTopWidth: 1, borderTopColor: C.border, borderTopStyle: "solid", paddingTop: 10, marginTop: 14, fontSize: 9.5, color: C.muted },
  });

  const kids = [
    h(View, { key: "head", style: s.head },
      h(Text, { style: s.eyebrow }, "Team and Structure"),
      h(Text, { style: s.farm }, model.farmName),
      (model.location || model.mix) && h(Text, { style: s.meta }, [model.location, model.mix].filter(Boolean).join(" · "))),
    h(View, { key: "first", style: s.first, wrap: false },
      h(Text, { style: s.label }, "First step, next 90 days"),
      h(Text, { style: s.firstText }, model.first)),
  ];
  model.sections.forEach((sec) => {
    kids.push(h(View, { key: sec.label, style: s.section },
      h(Text, { style: s.label }, sec.label),
      ...(sec.chart
        ? sec.chart.map((g) => h(View, { key: g.label, style: s.group, wrap: false }, h(Text, { style: s.bold }, g.label), h(Text, null, g.names.join(", "))))
        : sec.lines.map((line, i) => h(Text, { key: i, style: s.line }, line)))));
  });
  kids.push(h(View, { key: "plan", style: s.section },
    h(Text, { style: s.label }, "Next 12 months"),
    ...model.twelve.map((line, i) => h(Text, { key: i, style: s.line }, `• ${line}`)),
    h(Text, { style: { ...s.label, marginTop: 8 } }, "Three-year direction"),
    h(Text, null, model.direction)));
  kids.push(h(View, { key: "foot", style: s.footer, wrap: false }, h(Text, null, model.scores)));

  const blob = await pdf(h(Document, { title: `${model.farmName} Team and Structure` }, h(Page, { size: "LETTER", style: s.page }, kids))).toBlob();
  save(blob, `${model.fileBase}.pdf`);
}

export async function downloadTeamDocx(model, colors) {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, BorderStyle } = d;
  const C = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, hex(v)]));
  const FONT = "Calibri";
  const run = (text, o = {}) => new TextRun({ text, font: FONT, size: 22, ...o });
  const para = (children, o = {}) => new Paragraph({ children: Array.isArray(children) ? children : [children], spacing: { after: 120, line: 276 }, ...o });
  const label = (t) => para(run(t.toUpperCase(), { size: 17, color: C.muted, characterSpacing: 20 }), { spacing: { before: 200, after: 60 } });

  const kids = [
    para(run("TEAM AND STRUCTURE", { size: 17, color: C.muted, characterSpacing: 20 }), { spacing: { before: 120, after: 40 } }),
    para(run(model.farmName, { size: 44, bold: true, color: C.navy }), { spacing: { after: 40 } }),
    para(run([model.location, model.mix].filter(Boolean).join(" · "), { color: C.muted, size: 20 }), {
      border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.navy, space: 8 } }, spacing: { after: 240 },
    }),
    label("First step, next 90 days"),
    para(run(model.first, { size: 26, bold: true, color: C.navy }), {
      border: { left: { style: BorderStyle.SINGLE, size: 24, color: C.gold, space: 10 } }, indent: { left: 200 }, spacing: { after: 240 },
    }),
  ];
  model.sections.forEach((sec) => {
    kids.push(label(sec.label));
    if (sec.chart) {
      sec.chart.forEach((g) => kids.push(para([run(`${g.label}: `, { bold: true, color: C.navy }), run(g.names.join(", "))], {
        border: { left: { style: BorderStyle.SINGLE, size: 12, color: C.moss, space: 8 } }, indent: { left: 200 },
      })));
    } else {
      sec.lines.forEach((line) => kids.push(para(run(line))));
    }
  });
  kids.push(label("Next 12 months"));
  model.twelve.forEach((line) => kids.push(para(run(line), { bullet: { level: 0 } })));
  kids.push(label("Three-year direction"));
  kids.push(para(run(model.direction)));
  kids.push(para(run(model.scores, { size: 19, color: C.muted }), {
    border: { top: { style: BorderStyle.SINGLE, size: 4, color: C.border, space: 8 } }, spacing: { before: 280, after: 60 },
  }));

  const doc = new Document({
    title: `${model.farmName} Team and Structure`,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{ properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } }, children: kids }],
  });
  const blob = await Packer.toBlob(doc);
  save(blob, `${model.fileBase}.docx`);
}
