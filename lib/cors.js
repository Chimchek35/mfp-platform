/* global process */

// The module apps (financial, revenue, risk, eagle-eye) are separate Vercel
// projects that call this hub's API from their own subdomain. Only origins
// listed in MFP_APP_ORIGINS get credentialed CORS; everyone else is same-origin only.
const list = (value) => (value || "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);

export const appOrigins = () => list(process.env.MFP_APP_ORIGINS);

const ALLOWED_HEADERS = "Content-Type, Authorization, X-MFP-Content-Type, X-MFP-Filename, X-MFP-Record";

// Works with both the Vercel response (has status()) and a raw Node response,
// which Better Auth writes to directly.
const finish = (res, code) => {
  if (typeof res.status === "function") return res.status(code).end();
  res.statusCode = code;
  return res.end();
};

export function withCors(handler) {
  return async function corsHandler(req, res) {
    const origin = req.headers.origin;
    if (origin && appOrigins().includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Vary", "Origin");
      if (req.method === "OPTIONS") {
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", ALLOWED_HEADERS);
        res.setHeader("Access-Control-Max-Age", "600");
        return finish(res, 204);
      }
    }
    return handler(req, res);
  };
}
