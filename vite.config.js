/* global process, Buffer */
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Vite only serves the front end. The Vercel functions in /api need the project
// env in process.env and a minimal res.status().json() shim to run under the dev
// server, so the preview behaves like the deployment.
// lib/auth.js reads NODE_ENV at import time, before Vite would set it.
process.env.NODE_ENV ??= process.argv.includes('build') ? 'production' : 'development'
const env = loadEnv('development', process.cwd(), '')
for (const key of ['USDA_AMS_API_KEY', 'BLOB_READ_WRITE_TOKEN', 'DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'AI_GATEWAY_API_KEY', 'VERCEL_OIDC_TOKEN', 'V0_RUNTIME_URL', 'V0_DEV_APP_URL', 'V0_BUILD_URL', 'V0_SANDBOX_URL', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', 'STRIPE_WEBHOOK_SECRET', 'MFP_APP_ORIGINS', 'AUTH_COOKIE_DOMAIN', 'HANDOFF_SECRET', 'LEGACY_ACRES_URL']) {
  if (!process.env[key] && env[key]) process.env[key] = env[key]
}

// Loaded after the env copy so lib/auth.js reads the right origins and secret.
const { default: marketPrices } = await import('./api/market-prices.js')
const { default: uploadDocuments } = await import('./api/upload-documents.js')
const { default: documentContent } = await import('./api/document-content.js')
const { default: coach } = await import('./api/coach.js')
const { default: authHandler } = await import('./api/auth/[...all].js')
const { default: savedWork } = await import('./api/saved-work.js')
const { default: farm } = await import('./api/farm.js')
const { default: billing } = await import('./api/billing.js')
const { default: stripeWebhook } = await import('./api/stripe-webhook.js')
const { default: handoff } = await import('./api/handoff.js')

// Vercel parses JSON bodies before calling a function; Better Auth reads the
// raw stream itself, so it is mounted with parsing off.
async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return undefined
  try { return JSON.parse(raw) } catch { return raw }
}

function mountApi(server, path, fn, { parseBody = false } = {}) {
  server.middlewares.use(path, async (req, res) => {
    // connect strips the mount prefix; the handlers expect the full path.
    req.url = req.originalUrl || req.url
    if (parseBody && req.method !== 'GET' && req.method !== 'HEAD') req.body = await readBody(req)
    const shim = {
      status(code) { res.statusCode = code; return shim },
      setHeader(name, value) { res.setHeader(name, value); return shim },
      json(payload) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(payload)) },
      end(payload) { res.end(payload) },
    }
    try {
      await fn(req, shim)
    } catch (error) {
      console.error(`[mfp] ${path} failed in dev`, error)
      if (!res.headersSent) shim.status(500).json({ error: 'Request failed' })
    }
  })
}

function apiRoutes() {
  return {
    name: 'mfp-api-routes',
    configureServer(server) {
      mountApi(server, '/api/market-prices', marketPrices)
      mountApi(server, '/api/upload-documents', uploadDocuments)
      mountApi(server, '/api/document-content', documentContent)
      mountApi(server, '/api/coach', coach)
      // Better Auth writes to the real Node response, so it skips the shim.
      server.middlewares.use('/api/auth', (req, res) => {
        req.url = req.originalUrl || req.url
        authHandler(req, res)
      })
      mountApi(server, '/api/saved-work', savedWork, { parseBody: true })
      mountApi(server, '/api/farm', farm, { parseBody: true })
      mountApi(server, '/api/billing', billing, { parseBody: true })
      mountApi(server, '/api/stripe-webhook', stripeWebhook)
      mountApi(server, '/api/handoff', handoff)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), apiRoutes()],
})
