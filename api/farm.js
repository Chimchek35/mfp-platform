import { pool } from "../lib/auth.js";
import { activeEntitlements, ensureFarm, readJsonBody, sessionUserId } from "../lib/farm-data.js";
import { CONTRACT_VERSION, MODULES, hasAccess } from "../src/shared/contracts.js";
import { withCors } from "../lib/cors.js";
import { verifyHandoff } from "../lib/handoff.js";
import { consumeTokenId } from "../lib/rate-limit.js";

const MAX_DATA_CHARS = 200_000;
const isPlainObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);

// Legacy Acres reads the shared farm server-to-server with the handoff token it
// just received, so it can prefill from the profile. That path is read-only.
async function bearerUserId(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return undefined;
  try {
    const payload = await verifyHandoff(header.slice(7), "legacy");
    if (!payload.jti || !(await consumeTokenId(payload.jti, payload.exp))) return null;
    return payload.sub || null;
  } catch {
    return null;
  }
}

async function handler(req, res) {
  try {
    const bearer = await bearerUserId(req);
    if (bearer !== undefined && req.method !== "GET") return res.status(405).json({ error: "Read-only token" });
    const userId = bearer !== undefined ? bearer : await sessionUserId(req);
    if (!userId) return res.status(401).json({ error: "Authentication required" });
    const farm = await ensureFarm(userId);

    if (req.method === "GET") {
      const [profile, outputs, entitlements] = await Promise.all([
        pool.query('SELECT "data", "imported", "updatedAt" FROM "farm_profile" WHERE "farmId" = $1', [farm.id]),
        pool.query('SELECT "module", "contractVersion", "data", "completedAt", "updatedAt" FROM "module_output" WHERE "farmId" = $1', [farm.id]),
        activeEntitlements(userId),
      ]);
      return res.status(200).json({
        farm: { id: farm.id, name: farm.name },
        profile: profile.rows[0] || null,
        outputs: Object.fromEntries(outputs.rows.map((row) => [row.module, row])),
        entitlements,
      });
    }

    if (req.method === "PUT") {
      const body = await readJsonBody(req);
      if (!isPlainObject(body) || !isPlainObject(body.data)) return res.status(400).json({ error: "Invalid farm data" });
      if (JSON.stringify(body.data).length > MAX_DATA_CHARS) return res.status(413).json({ error: "Farm data is too large" });

      if (body.kind === "profile") {
        await pool.query(
          `INSERT INTO "farm_profile" ("farmId", "contractVersion", "data", "imported", "updatedAt") VALUES ($1, $2, $3, $4, now())
           ON CONFLICT ("farmId") DO UPDATE SET "contractVersion" = $2, "data" = $3, "imported" = "farm_profile"."imported" OR $4, "updatedAt" = now()`,
          [farm.id, CONTRACT_VERSION, body.data, body.imported === true],
        );
        return res.status(200).json({ ok: true });
      }

      if (body.kind === "output") {
        if (!MODULES.includes(body.module)) return res.status(400).json({ error: "Unknown module" });
        if (!hasAccess(await activeEntitlements(userId), body.module)) {
          return res.status(403).json({ error: "Module not unlocked" });
        }
        await pool.query(
          `INSERT INTO "module_output" ("farmId", "module", "contractVersion", "data", "completedAt", "updatedAt")
           VALUES ($1, $2, $3, $4, CASE WHEN $5 THEN now() ELSE NULL END, now())
           ON CONFLICT ("farmId", "module") DO UPDATE SET "contractVersion" = $3, "data" = $4,
             "completedAt" = CASE WHEN $5 THEN COALESCE("module_output"."completedAt", now()) ELSE NULL END, "updatedAt" = now()`,
          [farm.id, body.module, CONTRACT_VERSION, body.data, body.completed === true],
        );
        return res.status(200).json({ ok: true });
      }

      return res.status(400).json({ error: "Unknown kind" });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    console.error("[mfp] farm API error", error);
    return res.status(500).json({ error: "Unable to process farm data" });
  }
}

export default withCors(handler);
