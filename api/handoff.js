/* global process */
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import { activeEntitlements } from "../lib/farm-data.js";
import { handoffConfigured, signHandoff } from "../lib/handoff.js";
import { hasAccess } from "../src/shared/contracts.js";

// Apps that live on another domain and accept a signed hub handoff.
const APPS = {
  legacy: { product: "legacy", url: () => process.env.LEGACY_ACRES_URL, path: "/api/mfp/handoff" },
};

const redirect = (res, location) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Location", location);
  return res.status(302).end();
};

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const appId = new URL(req.url, "http://hub").searchParams.get("app") || "";
  const app = Object.hasOwn(APPS, appId) ? APPS[appId] : null;
  if (!app) return res.status(400).json({ error: "Unknown app" });

  const target = (app.url() || "").replace(/\/$/, "");
  if (!target || !handoffConfigured()) return res.status(503).json({ error: `${appId} handoff is not configured` });

  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    const user = session?.user;
    // Signed out or not purchased: back to the hub, which shows sign-in and the unlock panel.
    if (!user?.id) return redirect(res, `/?module=${appId}`);
    if (!hasAccess(await activeEntitlements(user.id), app.product)) return redirect(res, `/?module=${appId}`);

    const token = await signHandoff({ userId: user.id, email: user.email, name: user.name, app: appId });
    return redirect(res, `${target}${app.path}?token=${encodeURIComponent(token)}`);
  } catch (error) {
    console.error("[mfp] handoff failed", error);
    return res.status(500).json({ error: "Unable to open the app" });
  }
}
