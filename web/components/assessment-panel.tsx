"use client"

import { CheckCircle2, Lightbulb, XCircle } from "lucide-react"
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

import { RiskBadge } from "@/components/risk-badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { Assessment, Reason } from "@/lib/api"
import { formatMoney, formatMoneySigned, formatNumber, formatPercent, formatReasonValue } from "@/lib/format"
import { cn } from "@/lib/utils"

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

// Each driver as a bar: red pushes risk up, green pulls it down
function ReasonBars({ reasons }: { reasons: Reason[] }) {
  const biggest = Math.max(...reasons.map((r) => Math.abs(r.impact)), 1e-9)
  return (
    <ul className="space-y-3">
      {reasons.map((r) => {
        const up = r.impact > 0
        return (
          <li key={r.feature} className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="font-medium">{r.label}</span>
              <span className="text-muted-foreground tabular-nums">{formatReasonValue(r.feature, r.value)}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full", up ? "bg-red-500" : "bg-emerald-500")}
                  style={{ width: `${Math.max(6, (Math.abs(r.impact) / biggest) * 100)}%` }}
                />
              </div>
              <span className={cn("w-24 text-right text-xs", up ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400")}>
                {up ? "Raises risk" : "Lowers risk"}
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function SurvivalChart({ survival, monthsNow }: { survival: number[]; monthsNow: number | null }) {
  const data = survival.map((s, month) => ({ month, active: s * 100 }))
  // Highlight the contract-end window (tenure months 9 to 12) if it lies ahead
  const windowStart = monthsNow != null ? Math.max(0, 9 - monthsNow) : null
  const windowEnd = monthsNow != null ? 12 - monthsNow : null
  const showWindow = windowStart != null && windowEnd != null && windowEnd > 0
  return (
    <div className="h-52 w-full" role="img" aria-label="Chance the customer is still active over time">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#94a3b8" strokeOpacity={0.25} vertical={false} />
          <XAxis dataKey="month" tick={{ fill: "#64748b", fontSize: 12 }} tickLine={false} axisLine={false}
            tickFormatter={(m: number) => (m === 0 ? "Now" : `${m}m`)} interval="preserveStartEnd" minTickGap={24} />
          <YAxis domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fill: "#64748b", fontSize: 12 }}
            tickLine={false} axisLine={false} width={44} />
          {showWindow && (
            <ReferenceArea x1={windowStart!} x2={windowEnd!} fill="#f97316" fillOpacity={0.12}
              label={{ value: "Contract-end window", position: "insideTop", fill: "#c2410c", fontSize: 11 }} />
          )}
          <Tooltip
            formatter={(v) => [`${Number(v).toFixed(1)}%`, "Still a customer"]}
            labelFormatter={(m) => (Number(m) === 0 ? "Now" : `In ${m} months`)}
            contentStyle={{ fontSize: 12, borderRadius: 8 }}
          />
          <Line dataKey="active" stroke="#0d9488" strokeWidth={2.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

// Everything about one customer: risk, value, the offer decision, reasons and actions
export function AssessmentPanel({ result, monthsNow }: { result: Assessment; monthsNow: number | null }) {
  const s = result.settings
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            Chance of leaving
            <RiskBadge group={result.risk_group} />
          </CardTitle>
          <CardDescription>
            Riskier than {formatNumber(result.risk_percentile)}% of the 2,000 customers in the base (risk group{" "}
            {result.risk_group} of 10).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <Figure label="Next month" value={formatPercent(result.churn_chance_month, 2)} note="Real-world scale (about 1.8% average)" />
          <Figure label="Within 12 months" value={formatPercent(result.churn_chance_12m, 0)} note="Including the tenure pattern" />
          <Figure
            label={`Expected months, next ${s.horizon}`}
            value={formatNumber(result.expected_months, 1)}
            note="How long they are likely to stay"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Value and the offer decision</CardTitle>
          <CardDescription>
            Using a {formatMoney(s.offer_cost)} offer, {formatPercent(s.save_rate, 0)} save rate and{" "}
            {formatPercent(s.margin, 0)} margin.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Figure label="Lifetime value" value={formatMoney(result.clv)} note={`Profit over the next ${s.horizon} months`} />
            <Figure label="Value at risk" value={formatMoney(result.value_at_risk)} note="12-month churn chance × lifetime value" />
            <Figure label="Expected gain from an offer" value={formatMoneySigned(result.expected_gain)} note="Save rate × value at risk − offer cost" />
          </div>
          <div
            className={cn(
              "flex items-start gap-3 rounded-lg border p-4 text-sm",
              result.worth_contacting
                ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40"
                : "bg-muted/50",
            )}
          >
            {result.worth_contacting ? (
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
            ) : (
              <XCircle className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            )}
            <p>
              {result.worth_contacting ? (
                <><strong>Worth an offer.</strong> Their value at risk ({formatMoney(result.value_at_risk)}) is above the break-even of {formatMoney(result.break_even_value)}.</>
              ) : (
                <><strong>Not worth an offer at these assumptions.</strong> Their value at risk ({formatMoney(result.value_at_risk)}) is below the break-even of {formatMoney(result.break_even_value)}.</>
              )}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Why this risk?</CardTitle>
            <CardDescription>The five factors that moved this customer&apos;s risk the most (SHAP values).</CardDescription>
          </CardHeader>
          <CardContent>
            <ReasonBars reasons={result.reasons} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="size-4 text-amber-500" aria-hidden />
              Suggested actions
            </CardTitle>
            <CardDescription>Based on the factors that raise this customer&apos;s risk.</CardDescription>
          </CardHeader>
          <CardContent>
            {result.actions.length ? (
              <ol className="list-decimal space-y-2 pl-5 text-sm">
                {result.actions.map((a) => <li key={a}>{a}</li>)}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">
                None of this customer&apos;s main factors raise their risk in a way a specific offer can fix. A general
                loyalty offer is the only option, if any.
              </p>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              The model shows patterns, not proven causes; test any offer on a small group first.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Chance they are still a customer</CardTitle>
          <CardDescription>
            Over the next {s.horizon} months, combining their personal risk with the tenure pattern
            {monthsNow != null && monthsNow < 12 ? " (the shaded band is the contract-end window, when churn peaks)" : ""}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SurvivalChart survival={result.survival} monthsNow={monthsNow} />
        </CardContent>
      </Card>
    </div>
  )
}