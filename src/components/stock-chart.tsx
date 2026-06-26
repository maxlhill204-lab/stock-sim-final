"use client";

import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CandlePoint } from "@/lib/types";
import { money } from "@/lib/format";

export function StockChart({ data }: { data: CandlePoint[] }) {
  if (!data.length) {
    return (
      <div className="grid h-[320px] place-items-center rounded border border-white/8 bg-black/15 text-sm text-slate-400">
        Historical candles are unavailable for this range.
      </div>
    );
  }

  const first = data[0]?.close ?? 0;
  const last = data[data.length - 1]?.close ?? first;
  const stroke = last >= first ? "#34d399" : "#fb7185";

  return (
    <div className="h-[320px] min-w-0 w-full">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 640, height: 320 }}>
        <AreaChart data={data} margin={{ left: 0, right: 0, top: 16, bottom: 0 }}>
          <defs>
            <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={stroke} stopOpacity={0.35} />
              <stop offset="95%" stopColor={stroke} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} minTickGap={32} />
          <YAxis domain={["dataMin", "dataMax"]} tickFormatter={(value) => `$${Number(value).toFixed(0)}`} tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} width={56} />
          <Tooltip
            contentStyle={{ background: "#0f1720", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, color: "#e2e8f0" }}
            formatter={(value) => [money(Number(value)), "Close"]}
          />
          <Area type="monotone" dataKey="close" stroke={stroke} strokeWidth={2.5} fill="url(#chartFill)" isAnimationActive />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
