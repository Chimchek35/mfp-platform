// Builds the downloadable Adoption Plan (PDF and Word), following
// src/vision-download.js: one document model, both libraries loaded with
// dynamic import() on click so they stay out of the main bundle. Worded so a
// farmer can hand it to a lender.

import {
  PATH_LABEL, REVIEW_LABEL, TYPE_LABEL, VERDICT_LABEL, namedItems, num, reviewDateIsDefault, reviewDateOf,
} from "./model.js";

const clean = (s) => String(s || "").trim();
const money = (n) => (n === null || n === undefined ? "not entered" : `$${Math.round(n).toLocaleString("en-US")}`);
const FIT = { supports: "supports the farm's edge", neutral: "neutral to the farm's edge", against: "works against the farm's edge" };

export function buildAdoptionDoc({ ae, profile, results, plan, score }) {
  const farmName = clean(profile?.name) || clean(profile?.location) || "Our farm";
  const path = results.path;

  const inventory = namedItems(ae).map((i) => {
    const r = (ae.review || {})[i.id] || {};
    const bits = [
      `${clean(i.item)} (${TYPE_LABEL[i.type] || "Item"}${num(i.year) ? `, ${num(i.year)}` : ""}${num(i.cost) !== null ? `, ${money(num(i.cost))}` : ""})`,
      clean(i.purpose) && `meant to ${clean(i.purpose).replace(/^to\s+/i, "")}`,
      r.verdict ? `review: ${REVIEW_LABEL[r.verdict].toLowerCase()}` : "not reviewed yet",
      ae.fit?.[i.id] && FIT[ae.fit[i.id]],
    ].filter(Boolean);
    return `${bits.join("; ")}.`;
  });

  const gate = results.gate.map((g) => {
    if (g.below) return `${g.name}: under the owners' decision amount of ${money(g.threshold.value)}, so the person in the role decides.`;
    if (!g.ready) return `${g.name}: cost, yearly benefit and useful life are still needed.`;
    const head = `${g.name}: ${money(g.cost)} upfront, ${money(g.benefit)} a year over ${g.life} years. Payback ${g.payback === null ? "not reached" : `${g.payback.toFixed(1)} years`}, ROI ${Math.round(g.roi * 100)}%, net present value ${money(g.npv)} at ${g.rate.value}% (${g.rate.source}).`;
    const verdict = g.verdict ? ` Verdict: ${VERDICT_LABEL[g.verdict]}${g.condition ? ` ${g.condition}` : ""}${g.preliminary ? " (preliminary)" : ""}.` : " No go or not-now verdict on the qualitative path.";
    return `${head}${verdict} ${g.reasons.join(" ")}`;
  });

  const sections = [
    { label: "Adoption inventory and review", lines: inventory },
    { label: "Investment gate", lines: gate },
  ].filter((s) => s.lines.length);

  return {
    farmName,
    location: clean(profile?.location),
    mix: clean(profile?.productionMix),
    pathLine: `${PATH_LABEL[path]} path${path === "preliminary" ? ": figures entered by the farm, not from completed statements. Finish Financial Analysis before signing anything." : path === "qualitative" ? ": no financial figures yet, so no investment verdicts." : ": figures from the farm's completed Financial Analysis."}`,
    sections,
    first: plan.ninety.text,
    twelve: plan.twelve,
    direction: plan.direction,
    review: `Next post-season review: ${reviewDateOf(ae)}${reviewDateIsDefault(ae) ? " (default, after the next harvest)" : ""}.`,
    scores: `Adoption and Efficiency score ${score.total.toFixed(1)} / 5`,
    fileBase: `${farmName.replace(/[^A-Za-z0-9]+/g, "")}_AdoptionPlan`,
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

export async function downloadAdoptionPdf(model, colors) {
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
    line: { marginBottom: 5 },
    footer: { borderTopWidth: 1, borderTopColor: C.border, borderTopStyle: "solid", paddingTop: 10, marginTop: 14, fontSize: 9.5, color: C.muted },
  });

  const kids = [
    h(View, { key: "head", style: s.head },
      h(Text, { style: s.eyebrow }, "Adoption Plan"),
      h(Text, { style: s.farm }, model.farmName),
      (model.location || model.mix) && h(Text, { style: s.meta }, [model.location, model.mix].filter(Boolean).join(" · ")),
      h(Text, { style: s.meta }, model.pathLine)),
    h(View, { key: "first", style: s.first, wrap: false },
      h(Text, { style: s.label }, "First step, next 90 days"),
      h(Text, { style: s.firstText }, model.first)),
  ];
  model.sections.forEach((sec) => {
    kids.push(h(View, { key: sec.label, style: s.section },
      h(Text, { style: s.label }, sec.label),
      ...sec.lines.map((line, i) => h(Text, { key: i, style: s.line }, line))));
  });
  kids.push(h(View, { key: "plan", style: s.section },
    h(Text, { style: s.label }, "Next 12 months"),
    ...model.twelve.map((line, i) => h(Text, { key: i, style: s.line }, `• ${line}`)),
    h(Text, { style: { ...s.label, marginTop: 8 } }, "Three-year direction"),
    h(Text, null, model.direction)));
  kids.push(h(View, { key: "foot", style: s.footer, wrap: false }, h(Text, null, model.review), h(Text, null, model.scores)));

  const blob = await pdf(h(Document, { title: `${model.farmName} Adoption Plan` }, h(Page, { size: "LETTER", style: s.page }, kids))).toBlob();
  save(blob, `${model.fileBase}.pdf`);
}

export async function downloadAdoptionDocx(model, colors) {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, BorderStyle } = d;
  const C = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, hex(v)]));
  const FONT = "Calibri";
  const run = (text, o = {}) => new TextRun({ text, font: FONT, size: 22, ...o });
  const para = (children, o = {}) => new Paragraph({ children: Array.isArray(children) ? children : [children], spacing: { after: 120, line: 276 }, ...o });
  const label = (t) => para(run(t.toUpperCase(), { size: 17, color: C.muted, characterSpacing: 20 }), { spacing: { before: 200, after: 60 } });

  const kids = [
    para(run("ADOPTION PLAN", { size: 17, color: C.muted, characterSpacing: 20 }), { spacing: { before: 120, after: 40 } }),
    para(run(model.farmName, { size: 44, bold: true, color: C.navy }), { spacing: { after: 40 } }),
    para(run([model.location, model.mix].filter(Boolean).join(" · "), { color: C.muted, size: 20 })),
    para(run(model.pathLine, { color: C.muted, size: 20 }), {
      border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.navy, space: 8 } }, spacing: { after: 240 },
    }),
    label("First step, next 90 days"),
    para(run(model.first, { size: 26, bold: true, color: C.navy }), {
      border: { left: { style: BorderStyle.SINGLE, size: 24, color: C.gold, space: 10 } }, indent: { left: 200 }, spacing: { after: 240 },
    }),
  ];
  model.sections.forEach((sec) => {
    kids.push(label(sec.label));
    sec.lines.forEach((line) => kids.push(para(run(line))));
  });
  kids.push(label("Next 12 months"));
  model.twelve.forEach((line) => kids.push(para(run(line), { bullet: { level: 0 } })));
  kids.push(label("Three-year direction"));
  kids.push(para(run(model.direction)));
  kids.push(para(run(model.review, { size: 19, color: C.muted }), {
    border: { top: { style: BorderStyle.SINGLE, size: 4, color: C.border, space: 8 } }, spacing: { before: 280, after: 60 },
  }));
  kids.push(para(run(model.scores, { size: 19, color: C.muted })));

  const doc = new Document({
    title: `${model.farmName} Adoption Plan`,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{ properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } }, children: kids }],
  });
  const blob = await Packer.toBlob(doc);
  save(blob, `${model.fileBase}.docx`);
}
