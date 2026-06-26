"use client";

import { useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card, PageHeader, Pill } from "@/components/ui";
import { useSimulator } from "@/hooks/use-simulator";
import type { SimulatorSettings } from "@/lib/types";

const feePresetLabels: Record<SimulatorSettings["feePreset"], string> = {
  simple: "Beginner/simple",
  realistic: "Realistic US stocks",
  "high-fee": "High-fee broker",
  custom: "Custom",
};

export default function SettingsPage() {
  const simulator = useSimulator();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function auth(action: "sign-in" | "sign-up") {
    setAuthMessage(null);
    try {
      if (action === "sign-in") await simulator.signIn(email, password);
      else await simulator.signUp(email, password);
      setAuthMessage("Signed in. Local progress will sync to this account.");
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Authentication failed.");
    }
  }

  async function importBackup(file?: File) {
    if (!file) return;
    try {
      simulator.importBackup(await file.text());
      setAuthMessage("Backup imported and saved locally.");
    } catch {
      setAuthMessage("That backup file could not be imported.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const settings = simulator.state.settings;
  const accountLocked = simulator.state.trades.length > 0 || simulator.state.holdings.length > 0 || simulator.state.orders.length > 0;

  return (
    <AppShell>
      <PageHeader title="Settings" eyebrow="Paper account controls" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-semibold text-white">Save and sync</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Pill tone={simulator.saveStatus === "failed" ? "loss" : simulator.saveStatus === "syncing" ? "warn" : "gain"}>{saveStatusLabel(simulator.saveStatus)}</Pill>
            {simulator.user ? <Pill tone="neutral">{simulator.user.email ?? "Signed in"}</Pill> : <Pill tone="neutral">Local browser backup active</Pill>}
          </div>
          {simulator.saveError ? <p className="mt-3 text-sm text-rose-200">{simulator.saveError}</p> : null}
          {!simulator.firebaseEnabled ? (
            <p className="mt-4 text-sm text-slate-400">Firebase is not configured in this environment. Add the `NEXT_PUBLIC_FIREBASE_*` variables to enable cross-device cloud saves; local versioned saving and JSON backups still work.</p>
          ) : simulator.user ? (
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={simulator.signOut} className="rounded border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-emerald-300">Sign out</button>
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" className="rounded border border-white/10 bg-[#0b1017] px-3 py-3 text-white outline-none focus:border-emerald-300" />
              <input value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" type="password" className="rounded border border-white/10 bg-[#0b1017] px-3 py-3 text-white outline-none focus:border-emerald-300" />
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => auth("sign-in")} className="rounded bg-emerald-400 px-4 py-2 text-sm font-semibold text-[#07100c] hover:bg-emerald-300">Log in</button>
                <button type="button" onClick={() => auth("sign-up")} className="rounded border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-emerald-300">Sign up</button>
              </div>
            </div>
          )}
          {authMessage ? <p className="mt-3 rounded border border-white/10 bg-white/5 p-3 text-sm text-slate-300">{authMessage}</p> : null}
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-white">Backup</h2>
          <p className="mt-2 text-sm text-slate-400">Export a portable JSON copy of cash, holdings, trades, orders, watchlist, and settings. Imports are migrated into the current save format.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={simulator.exportBackup} className="rounded bg-emerald-400 px-4 py-2 text-sm font-semibold text-[#07100c] hover:bg-emerald-300">Export JSON</button>
            <button type="button" onClick={() => fileInput.current?.click()} className="rounded border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-emerald-300">Import JSON</button>
            <input ref={fileInput} type="file" accept="application/json" className="hidden" onChange={(event) => importBackup(event.target.files?.[0])} />
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-white">Run integrity</h2>
          <p className="mt-2 text-sm text-slate-400">Starting cash is locked for this run. There is no add-money button, account reset shortcut, or clear-history control on this page.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Pill tone="neutral">Starting balance: {settings.startingBalance.toLocaleString("en-US", { style: "currency", currency: "USD" })}</Pill>
            <Pill tone={accountLocked ? "warn" : "gain"}>{accountLocked ? "Execution settings locked" : "Execution settings editable before first order"}</Pill>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-white">Execution realism</h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {(["simple", "realistic", "high-fee", "custom"] as SimulatorSettings["feePreset"][]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => simulator.setFeePreset(preset)}
                disabled={accountLocked}
                className={`rounded border px-3 py-2 text-sm font-semibold transition ${settings.feePreset === preset ? "border-emerald-300 bg-emerald-400 text-[#07100c]" : "border-white/10 text-slate-300 hover:border-emerald-300"}`}
              >
                {feePresetLabels[preset]}
              </button>
            ))}
          </div>
          {accountLocked ? <p className="mt-4 rounded border border-amber-300/20 bg-amber-400/10 p-3 text-sm text-amber-100">This run already has activity, so fee and execution settings are locked. Export a backup before starting a separate fresh run.</p> : null}
          <div className="mt-5 space-y-5">
            <label className="flex items-center justify-between gap-4">
              <span><span className="block font-medium text-slate-200">Fees and friction</span><span className="text-sm text-slate-500">Commission, percentage fees, spread, slippage, and sell-side regulatory fees.</span></span>
              <input type="checkbox" disabled={accountLocked} checked={settings.feesEnabled} onChange={(event) => simulator.updateSettings({ feesEnabled: event.target.checked })} className="size-5 accent-emerald-400 disabled:cursor-not-allowed disabled:opacity-50" />
            </label>
            <NumberSetting disabled={accountLocked} label="Commission per trade" value={settings.commissionFee} onChange={(value) => simulator.updateSettings({ commissionFee: value })} />
            <NumberSetting disabled={accountLocked} label="Percentage fee" value={settings.percentFee} onChange={(value) => simulator.updateSettings({ percentFee: value })} suffix="%" />
            <NumberSetting disabled={accountLocked} label="Spread simulation" value={settings.spreadPercent} onChange={(value) => simulator.updateSettings({ spreadPercent: value })} suffix="%" />
            <label className="flex items-center justify-between gap-4">
              <span><span className="block font-medium text-slate-200">Slippage simulation</span><span className="text-sm text-slate-500">Applies a worse fill price on marketable orders.</span></span>
              <input type="checkbox" disabled={accountLocked} checked={settings.slippageEnabled} onChange={(event) => simulator.updateSettings({ slippageEnabled: event.target.checked })} className="size-5 accent-emerald-400 disabled:cursor-not-allowed disabled:opacity-50" />
            </label>
            <NumberSetting disabled={accountLocked} label="Slippage" value={settings.slippagePercent} onChange={(value) => simulator.updateSettings({ slippagePercent: value })} suffix="%" />
            <NumberSetting disabled={accountLocked} label="SEC-style sell fee" value={settings.secFeePercent} onChange={(value) => simulator.updateSettings({ secFeePercent: value })} suffix="%" />
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-white">Market data</h2>
          <p className="mt-2 text-sm text-slate-400">Quotes include source timestamps, market session labels, and stale-price protections. Active stock pages poll small symbol sets more frequently; larger lists back off to respect free API limits.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Pill tone="neutral">Finnhub quote endpoint</Pill>
            <Pill>5 second server quote cache</Pill>
            <Pill>NYSE holiday/weekend checks</Pill>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

function NumberSetting({ label, value, onChange, suffix, disabled = false }: { label: string; value: number; onChange: (value: number) => void; suffix?: string; disabled?: boolean }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-300">{label}{suffix ? ` (${suffix})` : ""}</span>
      <input disabled={disabled} type="number" min="0" step="0.0001" value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full rounded border border-white/10 bg-[#0b1017] px-3 py-3 text-white outline-none focus:border-emerald-300 disabled:cursor-not-allowed disabled:opacity-50" />
    </label>
  );
}

function saveStatusLabel(status: string) {
  if (status === "syncing") return "Syncing";
  if (status === "failed") return "Save failed";
  if (status === "local-only") return "Saved locally";
  if (status === "loading") return "Loading save";
  return "Saved";
}
