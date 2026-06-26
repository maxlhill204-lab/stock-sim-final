"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BriefcaseBusiness, Clock3, Eye, Home, Search, Settings } from "lucide-react";
import { clsx } from "clsx";

const navItems = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/markets", label: "Markets", icon: Search },
  { href: "/portfolio", label: "Portfolio", icon: BriefcaseBusiness },
  { href: "/watchlist", label: "Watchlist", icon: Eye },
  { href: "/history", label: "History", icon: Clock3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-[#090b0f] text-slate-100">
      <aside className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0d1118]/95 backdrop-blur md:inset-y-0 md:left-0 md:right-auto md:w-64 md:border-r md:border-t-0">
        <div className="hidden h-20 items-center gap-3 border-b border-white/10 px-6 md:flex">
          <div className="grid size-10 place-items-center rounded bg-emerald-400 text-[#07100c]">
            <BarChart3 size={22} />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-300">PaperTrail</p>
            <p className="text-xs text-slate-400">Virtual capital. Real data.</p>
          </div>
        </div>
        <nav className="grid grid-cols-6 gap-1 p-2 md:flex md:flex-col md:gap-2 md:p-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  "flex min-h-12 items-center justify-center gap-3 rounded px-2 text-xs font-medium text-slate-400 transition md:justify-start md:px-3 md:text-sm",
                  active && "bg-emerald-400/12 text-emerald-200 ring-1 ring-emerald-300/20",
                  !active && "hover:bg-white/6 hover:text-slate-100",
                )}
              >
                <Icon size={18} />
                <span className="hidden md:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="md:pl-64">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#090b0f]/88 px-4 py-4 backdrop-blur md:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-3 md:hidden">
              <div className="grid size-9 place-items-center rounded bg-emerald-400 text-[#07100c]">
                <BarChart3 size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold">PaperTrail</p>
                <p className="text-xs text-slate-400">Paper trading platform</p>
              </div>
            </Link>
            <div className="ml-auto flex items-center gap-2 text-xs text-slate-400">
              <span className="size-2 rounded-full bg-emerald-400" />
              Market data online
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 md:px-8 md:pb-10">{children}</main>
        <footer className="mx-auto w-full max-w-7xl px-4 pb-24 text-xs text-slate-500 md:px-8 md:pb-8">
          PaperTrail market workspace
        </footer>
      </div>
    </div>
  );
}
