import { clsx } from "clsx";

export function PageHeader({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow ? <p className="mb-2 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-300">{eyebrow}</p> : null}
        <h1 className="text-3xl font-semibold text-white md:text-4xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={clsx("rounded-lg border border-white/10 bg-white/[0.045] p-4 shadow-2xl shadow-black/20", className)}>{children}</section>;
}

export function StatCard({ label, value, detail, tone = "neutral" }: { label: string; value: string; detail?: string; tone?: "neutral" | "gain" | "loss" }) {
  return (
    <Card>
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className={clsx("mt-3 text-2xl font-semibold", tone === "gain" && "text-emerald-300", tone === "loss" && "text-rose-300", tone === "neutral" && "text-white")}>{value}</p>
      {detail ? <p className="mt-2 text-sm text-slate-400">{detail}</p> : null}
    </Card>
  );
}

export function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "gain" | "loss" | "warn" }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded px-2 py-1 text-xs font-medium",
        tone === "neutral" && "bg-slate-700/60 text-slate-200",
        tone === "gain" && "bg-emerald-400/12 text-emerald-200",
        tone === "loss" && "bg-rose-400/12 text-rose-200",
        tone === "warn" && "bg-amber-400/12 text-amber-200",
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-dashed border-white/15 p-8 text-center">
      <p className="font-medium text-slate-200">{title}</p>
      <p className="mt-2 text-sm text-slate-400">{body}</p>
    </div>
  );
}
