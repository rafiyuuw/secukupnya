"use client";

import { useSyncExternalStore } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { formatRupiah } from "@/lib/format";

const emptySubscribe = () => () => {};

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-[#E3E7DE] bg-white px-3.5 py-2.5 shadow-md">
      <p className="text-xs font-semibold text-[#26352A]">{label}</p>
      <p className="mt-1 text-sm font-bold text-[#405D46]">
        {formatRupiah(item.revenue)}
      </p>
      <p className="text-xs text-[#566659]">{item.portions} porsi terjual</p>
    </div>
  );
}

export default function SalesChart({ data }) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <div className="flex h-60 items-center justify-center rounded-xl bg-[#F8F8F3] text-xs text-[#566659]">
        Memuat grafik penjualan...
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="sageFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#64866A" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#64866A" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E3E7DE" vertical={false} />
          <XAxis
            dataKey="day"
            tick={{ fill: "#566659", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(val) =>
              val >= 1000000
                ? `${(val / 1000000).toFixed(1)}jt`
                : `${Math.round(val / 1000)}rb`
            }
            tick={{ fill: "#566659", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#405D46"
            strokeWidth={2.5}
            fill="url(#sageFill)"
            activeDot={{ r: 5, fill: "#405D46", stroke: "#FFFFFF", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
