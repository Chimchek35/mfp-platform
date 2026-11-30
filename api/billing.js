/* global process */
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import { activeEntitlements, readJsonBody } from "../lib/farm-data.js";
import { grantFromSession, stripe } from "../lib/billing.js";
import { OFFERS, PRODUCTS } from "../src/shared/contracts.js";
import { withCors } from "../lib/cors.js";

async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    const user = session?.user;
    if (!user?.id) return res.status(401).json({ error: "Sign in to purchase" });
    const body = (await readJsonBody(req)) || {};

    if (body.action === "checkout") {
      const offerId = typeof body.offer === "string" ? body.offer : "";
      const offer = Object.hasOwn(OFFERS, offerId) ? OFFERS[offerId] : null;
      if (!offer) return res.status(400).json({ error: "Unknown offer" });

      const owned = await activeEntitlements(user.id);
      if (offer.grants.some((product) => owned.includes(product))) {
        return res.status(409).json({ error: "You already own part of this offer" });
      }
      const missing = offer.grants
        .flatMap((product) => PRODUCTS[product].requires)
        .filter((required) => !owned.includes(required) && !offer.grants.includes(required));
      if (missing.length) {
        return res.status(400).json({ error: `Unlock ${missing.map((p) => PRODUCTS[p].label).join(", ")} first` });
      }

      const subscription = offer.mode === "subscription";
      const metadata = { userId: user.id, offer: offerId };
      const checkout = await stripe().checkout.sessions.create(
        {
          ui_mode: "embedded_page",
          redirect_on_completion: "never",
          mode: offer.mode,
          customer_email: user.email || undefined,
          client_reference_id: user.id,
          metadata,
          ...(subscription ? { subscription_data: { metadata } } : {}),
          line_items: [{
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: offer.priceInCents,
              product_data: { name: offer.label, description: offer.description },
              ...(subscription ? { recurring: { interval: offer.interval } } : {}),
            },
          }],
        },
        // Collapses double-clicks and retries into one session per user, offer and minute.
        { idempotencyKey: `checkout:${user.id}:${offerId}:${Math.floor(Date.now() / 60000)}` },
      );
      return res.status(200).json({
        clientSecret: checkout.client_secret,
        sessionId: checkout.id,
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
      });
    }

    if (body.action === "confirm") {
      const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
      if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return res.status(400).json({ error: "Invalid session" });
      const checkout = await stripe().checkout.sessions.retrieve(sessionId);
      const granted = await grantFromSession(checkout, user.id);
      if (!granted) return res.status(402).json({ error: "Payment is not complete yet" });
      return res.status(200).json({ entitlements: await activeEntitlements(user.id) });
    }

    return res.status(400).json({ error: "Unknown action" });
  } catch (error) {
    console.error("[mfp] billing API error", error);
    return res.status(500).json({ error: "Unable to start checkout" });
  }
}

export default withCors(handler);
