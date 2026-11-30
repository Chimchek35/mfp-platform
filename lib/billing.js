/* global process */
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { pool } from "./auth.js";
import { OFFERS } from "../src/shared/contracts.js";

let client;
export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}

// Grants every product in the offer. Upserting on (userId, product) makes a
// repeated confirm or a duplicate webhook delivery harmless.
export async function grantOffer(userId, offerId, externalRef) {
  const offer = OFFERS[offerId];
  if (!offer) return false;
  for (const product of offer.grants) {
    await pool.query(
      `INSERT INTO "entitlement" ("id", "userId", "product", "status", "source", "externalRef", "expiresAt", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, 'active', 'stripe', $4, NULL, now(), now())
       ON CONFLICT ("userId", "product") DO UPDATE SET "status" = 'active', "source" = 'stripe', "externalRef" = $4, "expiresAt" = NULL, "updatedAt" = now()`,
      [randomUUID(), userId, product, externalRef],
    );
  }
  return true;
}

// A completed Checkout Session is only trusted after re-reading it from Stripe.
export async function grantFromSession(session, expectedUserId) {
  const userId = session.metadata?.userId;
  const offerId = session.metadata?.offer;
  if (!userId || !OFFERS[offerId]) return false;
  if (expectedUserId && userId !== expectedUserId) return false;
  if (session.status !== "complete") return false;
  const paid = session.payment_status === "paid" || (session.mode === "subscription" && session.payment_status === "no_payment_required");
  if (!paid) return false;
  const ref = typeof session.subscription === "string" ? session.subscription : session.subscription?.id || session.id;
  return grantOffer(userId, offerId, ref);
}

const SUBSCRIPTION_STATUS = { active: "active", trialing: "active", past_due: "past_due", unpaid: "past_due" };

export async function syncSubscription(subscription) {
  const status = SUBSCRIPTION_STATUS[subscription.status] || "canceled";
  await pool.query(
    `UPDATE "entitlement" SET "status" = $1, "updatedAt" = now() WHERE "source" = 'stripe' AND "externalRef" = $2`,
    [status, subscription.id],
  );
}
