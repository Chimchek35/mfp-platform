/* global process */
import { generateText, Output } from "ai";
import { z } from "zod";
import { withCors } from "../lib/cors.js";
import { clientIp, underLimit } from "../lib/rate-limit.js";
import { AI_INSTRUCTIONS, checkStatement, modelPayload } from "../src/vision-statement.js";

const LIMIT_PER_HOUR = 20;

/** AI Gateway model for the vision statement polish. The module works fully without AI. */
const AI_MODEL = "anthropic/claude-haiku-5.5";

const list = z.array(z.string().max(600)).max(40);
const bodySchema = z.object({
  farmName: z.string().max(200),
  location: z.string().max(200),
  whoWeAre: z.string().max(3000),
  whereGoing: z.string().max(3000),
  whyWeWin: z.string().max(3000),
  advantages: list,
  competencies: list,
  values: list,
});

const outputSchema = z.object({
  statements: z.array(z.object({
    emphasis: z.enum(["growth", "legacy", "resilience"]),
    text: z.string(),
  })).length(3),
});

async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 40_000) return null;
  }
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

async function generate(inp, errorNotes) {
  const base = JSON.stringify(modelPayload(inp));
  const prompt = errorNotes
    ? `${base}\n\nYour previous attempt failed these checks. Fix them:\n${errorNotes}`
    : base;
  const { output } = await generateText({
    model: AI_MODEL,
    instructions: AI_INSTRUCTIONS,
    prompt,
    output: Output.object({ schema: outputSchema }),
    maxOutputTokens: 600,
  });
  return output.statements;
}

function screen(statements, inp) {
  const passed = [];
  const notes = [];
  for (const s of statements) {
    const { errors } = checkStatement(s.text, inp);
    if (errors.length) notes.push(`${s.emphasis}: ${errors.join(" ")}`);
    else passed.push({ emphasis: s.emphasis, text: s.text.trim() });
  }
  return { passed, notes };
}

async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return res.status(400).json({ error: "Invalid request" });
  // Person-dependent strengths are never sent here; the client checks them before approval.
  const inp = { ...parsed.data, personal: [] };

  const hasAI = !!(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);
  if (!hasAI) return res.status(200).json({ source: "rules" });

  try {
    if (!(await underLimit(`vision:ip:${clientIp(req)}`, LIMIT_PER_HOUR, 3600))) {
      return res.status(200).json({ source: "rules" });
    }
  } catch (error) {
    console.error("[mfp] vision statement rate limit check failed", error);
    return res.status(200).json({ source: "rules" });
  }

  try {
    let { passed, notes } = screen(await generate(inp), inp);
    if (notes.length) {
      const retry = screen(await generate(inp, notes.join("\n")), inp);
      const have = new Set(passed.map((p) => p.emphasis));
      passed = [...passed, ...retry.passed.filter((p) => !have.has(p.emphasis))];
    }
    if (!passed.length) return res.status(200).json({ source: "rules" });
    return res.status(200).json({ source: "ai", statements: passed });
  } catch (error) {
    console.error("[mfp] vision statement failed", error);
    return res.status(200).json({ source: "rules" });
  }
}

export default withCors(handler);
