import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

// Shared Vite config for the module apps in apps/*. Each one builds the same
// source as the hub, locked to its own module, and calls the hub for every
// API request (set VITE_HUB_URL on the Vercel project).
export function moduleAppConfig(site, appDir) {
  return defineConfig({
    root: appDir,
    envDir: appDir,
    publicDir: `${repoRoot}public`,
    plugins: [react(), tailwindcss()],
    define: { 'import.meta.env.VITE_MFP_SITE': JSON.stringify(site) },
    server: { fs: { allow: [repoRoot] } },
    build: { outDir: 'dist', emptyOutDir: true },
  })
}
