import { pool } from "./auth.js";

// Vercel sets x-forwarded-for itself, so its first entry is the real client address.
export function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || String(req.headers["x-real-ip"] || "") || req.socket?.remoteAddress || "unknown";
}

// Fixed-window counter in Postgres, so limits hold across serverless instances.
// Returns true while the key is under `limit` requests per `windowSeconds`.
export async function underLimit(key, limit, windowSeconds) {
  const { rows } = await pool.query(
    `INSERT INTO "rate_limit" ("key", "count", "windowStart") VALUES ($1, 1, now())
     ON CONFLICT ("key") DO UPDATE SET
       "count" = CASE WHEN "rate_limit"."windowStart" < now() - make_interval(secs => $2) THEN 1 ELSE "rate_limit"."count" + 1 END,
       "windowStart" = CASE WHEN "rate_limit"."windowStart" < now() - make_interval(secs => $2) THEN now() ELSE "rate_limit"."windowStart" END
     RETURNING "count"`,
    [key, windowSeconds],
  );
  return rows[0].count <= limit;
}

// Records a token id the first time it is seen. Returns false if it was already used.
export async function consumeTokenId(jti, expiresAtSeconds) {
  await pool.query('DELETE FROM "used_token" WHERE "expiresAt" < now()');
  const { rowCount } = await pool.query(
    'INSERT INTO "used_token" ("jti", "expiresAt") VALUES ($1, to_timestamp($2)) ON CONFLICT ("jti") DO NOTHING',
    [jti, expiresAtSeconds],
  );
  return rowCount === 1;
}
