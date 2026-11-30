/* global Buffer */
import { randomUUID } from "node:crypto";
import { fromNodeHeaders } from "better-auth/node";
import { auth, pool } from "./auth.js";

export async function sessionUserId(req) {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  return session?.user?.id || null;
}

export async function readJsonBody(req) {
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body || "null") : req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : null;
}

// One farm per account for now. Shared access (family, successors, advisors)
// will hang off this row later without changing the module tables.
export async function ensureFarm(userId) {
  const existing = await pool.query('SELECT "id", "name" FROM "farm" WHERE "ownerId" = $1', [userId]);
  if (existing.rows[0]) return existing.rows[0];
  const created = await pool.query(
    'INSERT INTO "farm" ("id", "ownerId") VALUES ($1, $2) ON CONFLICT ("ownerId") DO UPDATE SET "updatedAt" = "farm"."updatedAt" RETURNING "id", "name"',
    [randomUUID(), userId],
  );
  return created.rows[0];
}

export async function activeEntitlements(userId) {
  const result = await pool.query(
    `SELECT "product" FROM "entitlement" WHERE "userId" = $1 AND "status" = 'active' AND ("expiresAt" IS NULL OR "expiresAt" > now())`,
    [userId],
  );
  return result.rows.map((row) => row.product);
}
