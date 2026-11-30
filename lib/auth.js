/* global process */
import { betterAuth } from "better-auth";
import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

const origin = (value) => (value ? (value.startsWith("http") ? value : `https://${value}`).replace(/\/$/, "") : null);
const isDev = process.env.NODE_ENV === "development";

const productionOrigins = [
  origin(process.env.VERCEL_URL),
  origin(process.env.VERCEL_PROJECT_PRODUCTION_URL),
];
const developmentOrigins = [
  "http://localhost:5173",
  origin(process.env.V0_RUNTIME_URL),
  origin(process.env.V0_DEV_APP_URL),
  origin(process.env.V0_BUILD_URL),
  origin(process.env.V0_SANDBOX_URL),
];
const trustedOrigins = [...new Set([...(isDev ? developmentOrigins : []), ...productionOrigins].filter(Boolean))];

const baseURL = origin(process.env.BETTER_AUTH_URL)
  || origin(process.env.VERCEL_PROJECT_PRODUCTION_URL)
  || origin(process.env.VERCEL_URL)
  || origin(process.env.V0_RUNTIME_URL)
  || "http://localhost:5173";

export const auth = betterAuth({
  database: pool,
  baseURL,
  trustedOrigins,
  emailAndPassword: { enabled: true },
  ...(isDev ? {
    advanced: {
      // Required by the cross-site v0 preview iframe. Without these
      // attributes, login succeeds but the next request appears signed out.
      defaultCookieAttributes: { sameSite: "none", secure: true },
    },
  } : {}),
});
