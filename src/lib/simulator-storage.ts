import { defaultState, normalizeSettings, SAVE_VERSION } from "./portfolio";
import type { SimulatorState } from "./types";

export const LEGACY_STORAGE_KEY = "paper-trail-simulator-v1";
export const STORAGE_KEY = "paper-trail-simulator-v2";
export const BACKUP_PREFIX = "paper-trail-simulator-backup";

export function readLocalSimulatorState(): SimulatorState {
  if (typeof window === "undefined") return defaultState;
  const current = readStorageState(STORAGE_KEY);
  if (current) return migrateState(current, "v2");

  const legacy = readStorageState(LEGACY_STORAGE_KEY);
  if (legacy) {
    const migrated = migrateState(legacy, "paper-trail-simulator-v1");
    writeBackup("pre-migration", legacy);
    writeLocalSimulatorState(migrated);
    return migrated;
  }

  return defaultState;
}

export function writeLocalSimulatorState(state: SimulatorState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrateState(state, "v2")));
}

export function migrateState(raw: Partial<SimulatorState>, source = "unknown"): SimulatorState {
  const settings = normalizeSettings(raw.settings);
  const trades = Array.isArray(raw.trades) ? raw.trades : [];
  const feesPaid = raw.feesPaid ?? trades.reduce((sum, trade) => sum + (trade.fee ?? 0), 0);
  return {
    ...defaultState,
    ...raw,
    version: SAVE_VERSION,
    cash: Number.isFinite(raw.cash) ? Number(raw.cash) : defaultState.cash,
    holdings: Array.isArray(raw.holdings) ? raw.holdings : [],
    trades,
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    watchlist: Array.isArray(raw.watchlist) ? raw.watchlist : defaultState.watchlist,
    settings,
    realizedProfitLoss: raw.realizedProfitLoss ?? 0,
    feesPaid,
    migratedFrom: raw.version === SAVE_VERSION ? raw.migratedFrom : source,
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
  };
}

export function exportSimulatorState(state: SimulatorState) {
  return JSON.stringify(migrateState(state, "export"), null, 2);
}

export function importSimulatorState(json: string) {
  const parsed = JSON.parse(json) as Partial<SimulatorState>;
  return migrateState(parsed, "json-import");
}

export function downloadBackup(state: SimulatorState) {
  const blob = new Blob([exportSimulatorState(state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `paper-trail-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function readStorageState(key: string) {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as Partial<SimulatorState>) : null;
  } catch {
    return null;
  }
}

function writeBackup(reason: string, state: Partial<SimulatorState>) {
  try {
    const key = `${BACKUP_PREFIX}-${reason}-${new Date().toISOString()}`;
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Backups are best effort; the canonical legacy key is still preserved.
  }
}
