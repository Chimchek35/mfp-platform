// Which product this build is, and where the other products live.
//
// The hub (this repo's root app) and each module app in apps/* build from the
// same source. A module app sets VITE_MFP_SITE and VITE_HUB_URL; the hub sets
// the VITE_*_URL of every module that has been deployed on its own. Any module
// without a URL keeps running inside the hub, which is what dev and preview use.
const env = import.meta.env;
const clean = (url) => (url || "").trim().replace(/\/$/, "");

export const SITE = env.VITE_MFP_SITE || "hub";
export const HUB_URL = clean(env.VITE_HUB_URL);

// Every API call goes to the hub, which owns auth, data, and billing.
export const apiUrl = (path) => `${HUB_URL}${path}`;

const SITE_OF_MODULE = { fa: "financial", rd: "revenue", risk: "risk", ts: "team", ae: "adoption", "eagle-eye": "eagle-eye" };
const SITE_URLS = {
  financial: clean(env.VITE_FINANCIAL_URL),
  revenue: clean(env.VITE_REVENUE_URL),
  risk: clean(env.VITE_RISK_URL),
  team: clean(env.VITE_TEAM_URL),
  adoption: clean(env.VITE_ADOPTION_URL),
  "eagle-eye": clean(env.VITE_EAGLE_EYE_URL),
};
const LEGACY_EXTERNAL = !!clean(env.VITE_LEGACY_URL);

const HOME_OF_SITE = { financial: "fa", revenue: "rd", risk: "risk", team: "ts", adoption: "ae", "eagle-eye": "eagle-eye" };
export const HOME_MODULE = HOME_OF_SITE[SITE] || null;

export const SITE_TITLE = {
  hub: "Maximum Farm Potential",
  financial: "Financial Analysis · Maximum Farm Potential",
  revenue: "Revenue Diversification · Maximum Farm Potential",
  risk: "Risk Ready · Maximum Farm Potential",
  team: "Team and Structure · Maximum Farm Potential",
  adoption: "Adoption and Efficiency · Maximum Farm Potential",
  "eagle-eye": "Eagle Eye Intelligence · Maximum Farm Potential",
}[SITE] || "Maximum Farm Potential";

const hubLink = (module) => `${HUB_URL}/?module=${encodeURIComponent(module)}`;

// Returns the address to open for a module that is not served by this build,
// or null when it renders right here.
export function externalUrlFor(module) {
  if (module === "legacy") {
    if (LEGACY_EXTERNAL) return apiUrl("/api/handoff?app=legacy");
    return SITE === "hub" ? null : hubLink("legacy");
  }
  const target = SITE_OF_MODULE[module] || "hub";
  if (target === SITE) return null;
  if (target === "hub") return SITE === "hub" ? null : hubLink(module);
  if (SITE_URLS[target]) return `${SITE_URLS[target]}/`;
  // Not deployed on its own yet: the hub still serves it.
  return SITE === "hub" ? null : hubLink(module);
}

// The module a hub link asked for (?module=fa), checked against known modules.
export function requestedModule(known) {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("module");
  return value && known.includes(value) ? value : null;
}

// Why a sign-in handoff from the Idealyst web app sent the farmer back here
// (?sso=expired), as set by lib/idealyst-sso.js. Only known reasons count.
const SSO_REASONS = ["expired", "signin", "unavailable"];
export function requestedSsoReason() {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("sso");
  return SSO_REASONS.includes(value) ? value : null;
}

// Drops ?sso= from the address bar so a refresh or shared link doesn't repeat the notice.
export function clearSsoReason() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("sso")) return;
  url.searchParams.delete("sso");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}
