/* global process, Buffer */
import { grantFromSession, stripe, syncSubscription } from "../lib/billing.js";

// Signature verification needs the exact bytes Stripe sent, so the body is
// read from the stream instead of a parsed req.body.
async function rawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ error: "Webhook not configured" });

  let event;
  try {
    event = stripe().webhooks.constructEvent(await rawBody(req), req.headers["stripe-signature"], secret);
  } catch {
    return res.status(400).json({ error: "Invalid signature" });
  }

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      await grantFromSession(event.data.object);
    } else if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      await syncSubscription(event.data.object);
    }
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("[mfp] stripe webhook error", error);
    return res.status(500).json({ error: "Webhook handling failed" });
  }
}
