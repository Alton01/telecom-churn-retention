"use client"

import * as React from "react"
import { AlertTriangle } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getModelInfo, type ModelInfo } from "@/lib/api"
import { formatPercent } from "@/lib/format"
import { cn } from "@/lib/utils"

const AXIS = { fill: "#64748b", fontSize: 12 }
const TOOLTIP_STYLE = { fontSize: 12, borderRadius: 8 }

function CalibrationChart({ rows }: { rows: ModelInfo["calibration_test"] }) {
  const data = rows.map((r) => ({ group: r.risk_group, predicted: r.avg_predicted * 100, actual: r.actual_churn * 100 }))
  return (
    <div className="h-64 w-full" role="img" aria-label="Predicted and actual churn in each risk group">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#94a3b8" strokeOpacity={0.25} vertical={false} />
          <XAxis dataKey="group" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis tickFormatter={(v: number) => `${v}%`} tick={AXIS} tickLine={false} axisLine={false} width={40} />
          <Tooltip
            formatter={(v, name) => [`${Number(v).toFixed(1)}%`, name === "predicted" ? "Predicted" : "Actual"]}
            labelFormatter={(g) => `Risk group ${g}`}
            contentStyle={TOOLTIP_STYLE}
          />
          <Legend formatter={(v) => (v === "predicted" ? "Predicted churn" : "Actual churn")} wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="predicted" fill="#94a3b8" radius={3} isAnimationActive={false} />
          <Bar dataKey="actual" fill="#0d9488" radius={3} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function TenureChart({ rows }: { rows: ModelInfo["tenure_curve"] }) {
  const data = rows.map((r) => ({ month: r.month, churn: r.monthly_churn * 100, active: r.still_active * 100 }))
  return (
    <div className="h-64 w-full" role="img" aria-label="Monthly churn rate and share still active by months as a customer">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#94a3b8" strokeOpacity={0.25} vertical={false} />
          <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis yAxisId="churn" tickFormatter={(v: number) => `${v}%`} tick={AXIS} tickLine={false} axisLine={false} width={40} />
          <YAxis yAxisId="active" orientation="right" domain={[0, 100]} tickFormatter={(v: number) => `${v}%`}
            tick={AXIS} tickLine={false} axisLine={false} width={44} />
          <Tooltip
            formatter={(v, name) => [`${Number(v).toFixed(name === "churn" ? 2 : 0)}%`, name === "churn" ? "Leaving that month" : "Still active"]}
            labelFormatter={(m) => `Month ${m} as a customer`}
            contentStyle={TOOLTIP_STYLE}
          />
          <Legend formatter={(v) => (v === "churn" ? "Leaving that month (left)" : "Still active (right)")} wrapperStyle={{ fontSize: 12 }} />
          <Line yAxisId="churn" dataKey="churn" stroke="#f97316" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          <Line yAxisId="active" dataKey="active" stroke="#0d9488" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function DriversList({ rows }: { rows: ModelInfo["top_drivers"] }) {
  const top = rows.slice(0, 10)
  const biggest = Math.max(...top.map((d) => d.mean_abs_shap), 1e-9)
  return (
    <ul className="space-y-3">
      {top.map((d) => {
        const up = d.effect.includes("more churn")
        return (
          <li key={d.feature} className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="font-medium">{d.label}</span>
              <span className={cn("text-xs", up ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400")}>
                {up ? "Higher → more churn" : "Higher → less churn"}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-teal-600" style={{ width: `${(d.mean_abs_shap / biggest) * 100}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

// Charts drawn from the model's exported results
export function ModelInsights() {
  const [info, setInfo] = React.useState<ModelInfo | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const controller = new AbortController()
    getModelInfo(controller.signal)
      .then(setInfo)
      .catch((e: Error) => {
        if (e.name !== "AbortError") setError(e.message)
      })
    return () => controller.abort()
  }, [])

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="size-4" aria-hidden />
        <AlertTitle>Charts unavailable</AlertTitle>
        <AlertDescription>{error} The charts need the API to be running.</AlertDescription>
      </Alert>
    )
  }

  if (!info) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
        <Skeleton className="h-80 lg:col-span-2" />
      </div>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Are the chances trustworthy?</CardTitle>
          <CardDescription>
            Test customers split into 10 risk groups (1 safest, 10 riskiest). Predicted and actual churn match within about
            2 points in each group, on the oversampled data scale.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CalibrationChart rows={info.calibration_test} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>When do customers leave?</CardTitle>
          <CardDescription>
            Monthly churn by months as a customer (real-world scale). It peaks at{" "}
            {formatPercent(Math.max(...info.tenure_curve.map((r) => r.monthly_churn)))} around month 12, when contracts end.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TenureChart rows={info.tenure_curve} />
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>What drives churn overall?</CardTitle>
          <CardDescription>
            The 10 most important factors across validation customers (average size of their SHAP values). These are patterns, not
            proven causes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DriversList rows={info.top_drivers} />
        </CardContent>
      </Card>
    </div>
  )
}