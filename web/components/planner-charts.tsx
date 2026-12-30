"use client"

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import type { BudgetPoint, Strategy } from "@/lib/api"
import { formatMoney, formatMoneySigned, formatNumber, STRATEGY_META } from "@/lib/format"

const compact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 })
const AXIS = { fill: "#64748b", fontSize: 12 }

type StrategyRow = { name: string; net: number; color: string; strategy: Strategy }

function StrategyTooltip({ active, payload }: { active?: boolean; payload?: { payload?: StrategyRow }[] }) {
  const row = active ? payload?.[0]?.payload : undefined
  if (!row) return null
  const s = row.strategy
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1 font-semibold">{s.strategy}</p>
      <p>Net gain: <span className="font-medium">{formatMoneySigned(s.net_gain)}</span></p>
      <p>Offers sent: {formatNumber(s.contacted)} ({formatMoney(s.spend)})</p>
      <p>Value kept: {formatMoney(s.expected_value_saved)}</p>
      <p>Customers kept: {formatNumber(s.expected_customers_saved, 1)}</p>
    </div>
  )
}

// Net gain of each targeting strategy on the same budget
export function StrategyChart({ strategies }: { strategies: Strategy[] }) {
  const rows: StrategyRow[] = strategies.map((s) => ({
    name: STRATEGY_META[s.strategy]?.short ?? s.strategy,
    net: s.net_gain,
    color: STRATEGY_META[s.strategy]?.color ?? "#64748b",
    strategy: s,
  }))
  return (
    <div className="h-56 w-full" role="img" aria-label="Net gain of each targeting strategy">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#94a3b8" strokeOpacity={0.25} horizontal={false} />
          <XAxis type="number" tickFormatter={(v: number) => compact.format(v)} tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="name" tick={AXIS} tickLine={false} axisLine={false} width={96} />
          <ReferenceLine x={0} stroke="#94a3b8" />
          <Tooltip content={<StrategyTooltip />} cursor={{ fill: "#94a3b8", fillOpacity: 0.1 }} />
          <Bar dataKey="net" radius={4} isAnimationActive={false}>
            {rows.map((row) => <Cell key={row.name} fill={row.color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function BudgetTooltip({ active, payload }: { active?: boolean; payload?: { payload?: BudgetPoint }[] }) {
  const point = active ? payload?.[0]?.payload : undefined
  if (!point) return null
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1 font-semibold">Spend {formatMoney(point.spend)}</p>
      <p>{formatNumber(point.contacted)} customers contacted</p>
      <p>Net gain: <span className="font-medium">{formatMoneySigned(point.net_gain)}</span></p>
    </div>
  )
}

// Net gain as the budget grows, contacting the most valuable customers first
export function BudgetCurveChart({
  curve,
  budget,
  bestBudget,
  bestNetGain,
}: {
  curve: BudgetPoint[]
  budget: number
  bestBudget: number
  bestNetGain: number
}) {
  const showBudget = budget > 0 && budget < bestBudget
  return (
    <div className="h-64 w-full" role="img" aria-label="Net gain as the budget grows">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={curve} margin={{ top: 16, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#94a3b8" strokeOpacity={0.25} vertical={false} />
          <XAxis
            type="number"
            dataKey="spend"
            domain={[0, "dataMax"]}
            tickFormatter={(v: number) => compact.format(v)}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
          />
          <YAxis tickFormatter={(v: number) => compact.format(v)} tick={AXIS} tickLine={false} axisLine={false} width={64} />
          <Tooltip content={<BudgetTooltip />} />
          {showBudget && (
            <ReferenceLine
              x={budget}
              stroke="#0d9488"
              strokeDasharray="4 4"
              label={{ value: "Your budget", position: "insideTopLeft", fill: "#0d9488", fontSize: 12 }}
            />
          )}
          <Line dataKey="net_gain" stroke="#0d9488" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          {bestBudget > 0 && <ReferenceDot x={bestBudget} y={bestNetGain} r={5} fill="#0d9488" stroke="white" />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}