/* global process */
import { randomUUID } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

// Short-lived signed tokens that carry a signed-in hub user to an app on a
// different domain (Legacy Acres). The receiving app verifies the token with
// the same HANDOFF_SECRET and starts its own session for that user.
const ISSUER = "mfp-hub";

const key = () => {
  const secret = process.env.HANDOFF_SECRET;
  return secret && secret.length >= 32 ? new TextEncoder().encode(secret) : null;
};

export const handoffConfigured = () => !!key();

export async function signHandoff({ userId, email, name, app }) {
  const secret = key();
  if (!secret) throw new Error("HANDOFF_SECRET is not set");
  return new SignJWT({ email: email || null, name: name || null })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(app)
    .setIssuedAt()
    .setExpirationTime("2m")
    .setJti(randomUUID())
    .sign(secret);
}

export async function verifyHandoff(token, app) {
  const secret = key();
  if (!secret) throw new Error("HANDOFF_SECRET is not set");
  const { payload } = await jwtVerify(token, secret, { issuer: ISSUER, audience: app, algorithms: ["HS256"] });
  return payload;
}
