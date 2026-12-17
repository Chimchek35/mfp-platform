// Builds the downloadable Strategic Vision document (PDF and Word).
// Loaded on demand from the Document stage; the PDF and Word libraries are
// loaded with dynamic import() inside the download functions so they stay out
// of the main bundle. Read-only: nothing here writes to `vis` or `profile`.

export const FOOTER_LINE = "This is how we make decisions. If something we are about to do contradicts what is written here, say so.";

const clean = (s) => String(s || "").trim();

/**
 * One document model both formats render from.
 * `mode` is "shareable" (approved only) or "full" (adds a private page).
 */
export function buildDocModel({ vis, profile, sections, mode, verdictOf }) {
  const pub = vis?.published || {};
  const approved = vis?.approved || {};
  const rules = (vis?.rules || []).filter((r) => clean(r.statement));
  const statement = vis?.statement;
  const statementApproved = !!(statement?.approved && clean(statement.text));
  const allApproved = sections.every((s) => approved[s.k]);
  const draft = !statementApproved || !allApproved;
  const farmName = clean(profile?.name) || clean(profile?.location) || "Our farm";
  const full = mode === "full";

  const live = sections.filter((s) => approved[s.k] && clean(pub[s.k]));
  const body = live.map((s) => ({
    key: s.k,
    label: s.label,
    text: clean(pub[s.k]),
    rules: s.k === "wontDo" && rules.length
      ? rules.map((r) => ({
          statement: clean(r.statement),
          note: [r.owner && `Applies to ${r.owner}`, r.exception && `Exceptions approved by ${r.exception}`].filter(Boolean).join(" · "),
        }))
      : null,
  }));

  const items = vis?.items || [];
  const privateData = full ? {
    held: sections.filter((s) => !approved[s.k] && clean(pub[s.k])).map((s) => ({ label: s.label, text: clean(pub[s.k]) })),
    personal: items.filter((i) => verdictOf(i) === "personal" && clean(i.text)).map((i) => clean(i.text)),
    competencies: items.filter((i) => i.kind === "advantage" && verdictOf(i) === "competency" && clean(i.text)).map((i) => clean(i.text)),
  } : null;

  const nameForFile = farmName.replace(/[^A-Za-z0-9]+/g, "") || "Farm";
  return {
    farmName,
    location: clean(profile?.location),
    mix: clean(profile?.productionMix),
    statement: statementApproved ? clean(statement.text) : "",
    draft,
    body,
    footer: `${FOOTER_LINE}${vis?.rolloutDisagree ? ` ${vis.rolloutDisagree}` : ""}`,
    review: clean(vis?.reviewCadence),
    privateData,
    fileBase: `${nameForFile}_StrategicVision${full ? "_Full" : ""}${draft ? "_DRAFT" : ""}`,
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

export async function downloadPdf(model, colors) {
  const [React, pdfLib] = await Promise.all([import("react"), import("@react-pdf/renderer")]);
  const { Document, Page, Text, View, StyleSheet, pdf } = pdfLib;
  const h = React.createElement;
  const C = colors;
  const s = StyleSheet.create({
    page: { fontFamily: "Helvetica", fontSize: 10.5, color: C.fg, padding: 54, lineHeight: 1.5 },
    banner: { backgroundColor: C.gold, color: "#ffffff", padding: 6, fontSize: 10, fontFamily: "Helvetica-Bold", marginBottom: 14, textAlign: "center" },
    eyebrow: { fontSize: 8.5, letterSpacing: 1.5, color: C.muted, textTransform: "uppercase", marginBottom: 4 },
    farm: { fontSize: 22, fontFamily: "Helvetica-Bold", color: C.navy, lineHeight: 1.2, marginBottom: 4 },
    meta: { fontSize: 10, color: C.muted, marginTop: 4 },
    head: { borderBottomWidth: 2, borderBottomColor: C.navy, borderBottomStyle: "solid", paddingBottom: 12, marginBottom: 16 },
    statement: { borderLeftWidth: 3, borderLeftColor: C.gold, borderLeftStyle: "solid", paddingLeft: 12, marginBottom: 18, fontSize: 15, lineHeight: 1.4, color: C.navy, fontFamily: "Helvetica-Bold" },
    label: { fontSize: 8.5, letterSpacing: 1.3, textTransform: "uppercase", color: C.muted, marginBottom: 5 },
    section: { marginBottom: 14 },
    rule: { borderLeftWidth: 2, borderLeftColor: C.moss, borderLeftStyle: "solid", paddingLeft: 10, marginBottom: 8 },
    note: { fontSize: 9, color: C.muted, marginTop: 2 },
    footer: { borderTopWidth: 1, borderTopColor: C.border, borderTopStyle: "solid", paddingTop: 10, marginTop: 14, fontSize: 9.5, color: C.muted },
    privTitle: { fontSize: 15, fontFamily: "Helvetica-Bold", color: C.red, marginBottom: 14 },
    bullet: { marginBottom: 4 },
  });

  const first = [];
  if (model.draft) first.push(h(Text, { key: "draft", style: s.banner }, "DRAFT: not fully approved"));
  first.push(h(View, { key: "head", style: s.head },
    h(Text, { style: s.eyebrow }, "Strategic vision"),
    h(Text, { style: s.farm }, model.farmName),
    (model.location || model.mix) && h(Text, { style: s.meta }, [model.location, model.mix].filter(Boolean).join(" · ")),
  ));
  if (model.statement) first.push(h(Text, { key: "stmt", style: s.statement }, model.statement));
  model.body.forEach((sec) => {
    first.push(h(View, { key: sec.key, style: s.section, wrap: true },
      h(Text, { style: s.label }, sec.label),
      sec.rules
        ? sec.rules.map((r, i) => h(View, { key: i, style: s.rule, wrap: false },
            h(Text, null, r.statement),
            r.note && h(Text, { style: s.note }, r.note)))
        : h(Text, null, sec.text),
    ));
  });
  first.push(h(View, { key: "foot", style: s.footer, wrap: false },
    h(Text, null, model.footer),
    model.review && h(Text, { style: { marginTop: 3 } }, `Next review: ${model.review}`),
  ));

  const pages = [h(Page, { key: "main", size: "LETTER", style: s.page }, first)];
  const p = model.privateData;
  if (p) {
    const priv = [h(Text, { key: "t", style: s.privTitle }, "PRIVATE: for decision-makers only")];
    const group = (key, title, rows) => rows.length > 0 && h(View, { key, style: s.section },
      h(Text, { style: s.label }, title), ...rows);
    priv.push(group("held", "Written but not approved", p.held.map((x, i) =>
      h(View, { key: i, style: s.bullet },
        h(Text, { style: { fontFamily: "Helvetica-Bold" } }, `${x.label} (Not yet approved)`),
        h(Text, null, x.text)))));
    priv.push(group("pers", "Strengths that depend on one person", p.personal.map((x, i) => h(Text, { key: i, style: s.bullet }, `• ${x}`))));
    priv.push(group("comp", "Core competencies that did not pass the competitive-advantage tests", p.competencies.map((x, i) => h(Text, { key: i, style: s.bullet }, `• ${x}`))));
    if (!p.held.length && !p.personal.length && !p.competencies.length) priv.push(h(Text, { key: "none" }, "Nothing private to list."));
    pages.push(h(Page, { key: "priv", size: "LETTER", style: s.page }, priv.filter(Boolean)));
  }

  const blob = await pdf(h(Document, { title: `${model.farmName} Strategic Vision` }, pages)).toBlob();
  save(blob, `${model.fileBase}.pdf`);
}

export async function downloadDocx(model, colors) {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, BorderStyle, PageBreak } = d;
  const C = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, hex(v)]));
  const FONT = "Calibri";
  const run = (text, o = {}) => new TextRun({ text, font: FONT, size: 22, ...o });
  const para = (children, o = {}) => new Paragraph({ children: Array.isArray(children) ? children : [children], spacing: { after: 120, line: 276 }, ...o });
  const label = (t) => para(run(t.toUpperCase(), { size: 17, color: C.muted, characterSpacing: 20 }), { spacing: { before: 200, after: 60 } });

  const kids = [];
  if (model.draft) {
    kids.push(para(run("DRAFT: not fully approved", { bold: true, color: "FFFFFF" }), {
      alignment: "center", shading: { type: "clear", fill: C.gold, color: "auto" },
    }));
  }
  kids.push(para(run("STRATEGIC VISION", { size: 17, color: C.muted, characterSpacing: 20 }), { spacing: { before: 120, after: 40 } }));
  kids.push(para(run(model.farmName, { size: 44, bold: true, color: C.navy }), {
    spacing: { after: 40 },
  }));
  const meta = [model.location, model.mix].filter(Boolean).join(" · ");
  kids.push(para(meta ? run(meta, { color: C.muted, size: 20 }) : run(""), {
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.navy, space: 8 } }, spacing: { after: 240 },
  }));
  if (model.statement) {
    kids.push(para(run(model.statement, { size: 30, bold: true, color: C.navy }), {
      border: { left: { style: BorderStyle.SINGLE, size: 24, color: C.gold, space: 10 } },
      indent: { left: 200 }, spacing: { after: 280 },
    }));
  }
  model.body.forEach((sec) => {
    kids.push(label(sec.label));
    if (sec.rules) {
      sec.rules.forEach((r) => {
        kids.push(para(run(r.statement), { border: { left: { style: BorderStyle.SINGLE, size: 12, color: C.moss, space: 8 } }, indent: { left: 200 }, spacing: { after: r.note ? 20 : 120 } }));
        if (r.note) kids.push(para(run(r.note, { size: 18, color: C.muted }), { indent: { left: 200 } }));
      });
    } else {
      sec.text.split(/\n+/).forEach((line) => kids.push(para(run(line))));
    }
  });
  kids.push(para(run(model.footer, { size: 19, color: C.muted }), {
    border: { top: { style: BorderStyle.SINGLE, size: 4, color: C.border, space: 8 } }, spacing: { before: 280, after: 60 },
  }));
  if (model.review) kids.push(para(run(`Next review: ${model.review}`, { size: 19, color: C.muted })));

  const p = model.privateData;
  if (p) {
    kids.push(new Paragraph({ children: [new PageBreak()] }));
    kids.push(para(run("PRIVATE: for decision-makers only", { size: 30, bold: true, color: C.red }), { spacing: { after: 200 } }));
    if (p.held.length) {
      kids.push(label("Written but not approved"));
      p.held.forEach((x) => {
        kids.push(para(run(`${x.label} (Not yet approved)`, { bold: true }), { spacing: { after: 20 } }));
        kids.push(para(run(x.text)));
      });
    }
    if (p.personal.length) {
      kids.push(label("Strengths that depend on one person"));
      p.personal.forEach((x) => kids.push(para(run(x), { bullet: { level: 0 } })));
    }
    if (p.competencies.length) {
      kids.push(label("Core competencies that did not pass the competitive-advantage tests"));
      p.competencies.forEach((x) => kids.push(para(run(x), { bullet: { level: 0 } })));
    }
    if (!p.held.length && !p.personal.length && !p.competencies.length) kids.push(para(run("Nothing private to list.")));
  }

  const doc = new Document({
    title: `${model.farmName} Strategic Vision`,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } },
      children: kids,
    }],
  });
  save(await Packer.toBlob(doc), `${model.fileBase}.docx`);
}
