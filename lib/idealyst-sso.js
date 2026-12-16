/* global process */
import { jwtVerify } from "jose";
import { createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { consumeTokenId } from "./rate-limit.js";

// Signs a user in to the hub from the Idealyst web app (Clerk). Idealyst sends
// the browser to /api/auth/sso/idealyst?token=<JWT>&module=<id>. The JWT is
// HS256 with IDEALYST_HANDOFF_SECRET, lives two minutes, and is accepted once.
const ISSUER = "idealyst";
const AUDIENCE = "mfp-hub";
const PROVIDER_ID = "idealyst";
const MAX_LIFETIME_SECONDS = 300;
const MODULES = new Set(["vision", "fa", "rd", "risk", "eagle-eye", "legacy"]);

const secretKey = () => {
  const secret = process.env.IDEALYST_HANDOFF_SECRET;
  return secret && secret.length >= 32 ? new TextEncoder().encode(secret) : null;
};

const moduleFrom = (value) => (typeof value === "string" && MODULES.has(value) ? value : "vision");

export async function verifyIdealystToken(token) {
  const key = secretKey();
  if (!key) throw new Error("IDEALYST_HANDOFF_SECRET is not set");
  const { payload } = await jwtVerify(token, key, {
    issuer: ISSUER,
    audience: AUDIENCE,
    algorithms: ["HS256"],
    requiredClaims: ["sub", "jti", "iat", "exp"],
  });
  if (payload.exp - payload.iat > MAX_LIFETIME_SECONDS) throw new Error("Token lifetime too long");
  if (typeof payload.email !== "string" || !payload.email.includes("@")) throw new Error("Missing email");
  if (payload.email_verified !== true) throw new Error("Email not verified");
  return {
    sub: String(payload.sub),
    jti: String(payload.jti),
    exp: payload.exp,
    email: payload.email.trim().toLowerCase(),
    name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 200) : null,
  };
}

async function findOrCreateUser(context, claims, currentUserId) {
  const { adapter, internalAdapter } = context;

  const linked = await adapter.findOne({
    model: "account",
    where: [
      { field: "providerId", value: PROVIDER_ID },
      { field: "accountId", value: claims.sub },
    ],
  });
  if (linked) {
    const user = await internalAdapter.findUserById(linked.userId);
    if (user) return user;
  }

  const existing = await internalAdapter.findUserByEmail(claims.email);
  if (existing) {
    // An unverified hub account could have been registered by someone else
    // with this address; linking it would hand them the Idealyst user's work.
    // The hub never verifies emails, so a signed-in match is the way in: the
    // password proves they own this hub account, and Idealyst proved they own
    // the email. A different signed-in account must not link it.
    if (!existing.user.emailVerified && currentUserId !== existing.user.id) return null;
    await internalAdapter.linkAccount({ userId: existing.user.id, providerId: PROVIDER_ID, accountId: claims.sub });
    return existing.user;
  }

  const user = await internalAdapter.createUser({
    email: claims.email,
    name: claims.name || claims.email.split("@")[0],
    emailVerified: true,
  });
  await internalAdapter.linkAccount({ userId: user.id, providerId: PROVIDER_ID, accountId: claims.sub });
  return user;
}

// A hoisted declaration because lib/auth.js and lib/rate-limit.js reach each
// other through this file; it must be callable before this module finishes loading.
export function idealystSso() {
  return {
    id: "idealyst-sso",
    endpoints: {
      idealystSso: createAuthEndpoint("/sso/idealyst", { method: "GET" }, async (ctx) => {
        const module = moduleFrom(ctx.query?.module);
        const back = (reason) => `/?module=${module}${reason ? `&sso=${reason}` : ""}`;
        const token = typeof ctx.query?.token === "string" ? ctx.query.token : "";
        if (!token || !secretKey()) throw ctx.redirect(back("unavailable"));

        let claims;
        try {
          claims = await verifyIdealystToken(token);
        } catch (error) {
          console.warn("[mfp] idealyst handoff rejected:", error.message);
          throw ctx.redirect(back("expired"));
        }

        // Same single-use table as the Legacy bridge (api/farm.js); the insert is atomic.
        if (!(await consumeTokenId(`idealyst:${claims.jti}`, claims.exp))) throw ctx.redirect(back("expired"));

        const { internalAdapter } = ctx.context;
        const current = await getSessionFromCtx(ctx).catch(() => null);
        const user = await findOrCreateUser(ctx.context, claims, current?.user?.id ?? null);
        if (!user) throw ctx.redirect(back("signin"));

        const session = await internalAdapter.createSession(user.id);
        if (!session) throw ctx.redirect(back("unavailable"));
        await setSessionCookie(ctx, { session, user });
        throw ctx.redirect(back());
      }),
    },
  };
}
