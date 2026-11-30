import { apiUrl } from "./site.js";

const API = apiUrl("/api/saved-work");
const FARM_API = apiUrl("/api/farm");

export async function syncSavedWork(record, title = "Farm record") {
  try {
    const response = await fetch(API, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "current-farm-record", module: record.module || "profile", title, payload: record }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function loadSavedWork() {
  try {
    const response = await fetch(API, { credentials: "include" });
    if (!response.ok) return null;
    const data = await response.json();
    return data.items?.[0]?.payload || null;
  } catch {
    return null;
  }
}

export async function loadFarm() {
  try {
    const response = await fetch(FARM_API, { credentials: "include" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

// Only sends a contract when it changed since the last successful send, so the
// autosave loop does not rewrite every module on every keystroke.
const lastSent = new Map();
async function putIfChanged(key, body) {
  const serialized = JSON.stringify(body);
  if (lastSent.get(key) === serialized) return true;
  try {
    const response = await fetch(FARM_API, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: serialized,
    });
    if (response.ok) lastSent.set(key, serialized);
    return response.ok;
  } catch {
    return false;
  }
}

export async function syncFarmContracts({ accountId, profile, outputs }) {
  const jobs = [putIfChanged(`${accountId}:profile`, { kind: "profile", data: profile.data, imported: profile.imported })];
  for (const [module, output] of Object.entries(outputs)) {
    jobs.push(putIfChanged(`${accountId}:output:${module}`, { kind: "output", module, data: output.data, completed: output.completed }));
  }
  const results = await Promise.all(jobs);
  return results.every(Boolean);
}

export function resetFarmSyncCache() {
  lastSent.clear();
}
