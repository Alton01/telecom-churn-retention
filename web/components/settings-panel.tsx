"use client"

import * as React from "react"
import Link from "next/link"
import { RotateCcw, SlidersHorizontal } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"
import type { Settings } from "@/lib/api"
import { formatMoney, formatPercent } from "@/lib/format"
import { useSettings } from "@/lib/settings"

type SliderSpec = {
  key: keyof Settings
  label: string
  help: string
  min: number
  max: number
  step: number
  show: (value: number) => string
  ends: [string, string]
}

const MAIN: SliderSpec[] = [
  {
    key: "budget", label: "Campaign budget", help: "Total money available for retention offers.",
    min: 0, max: 100000, step: 1000, show: (v) => formatMoney(v), ends: ["$0", "$100,000"],
  },
  {
    key: "offer_cost", label: "Cost of one offer", help: "For example a bill credit or handset discount.",
    min: 5, max: 200, step: 5, show: (v) => formatMoney(v), ends: ["$5", "$200"],
  },
  {
    key: "save_rate", label: "Save rate", help: "Share of would-be leavers the offer keeps. An assumption: test it in a real campaign.",
    min: 0.05, max: 0.6, step: 0.05, show: (v) => formatPercent(v, 0), ends: ["5%", "60%"],
  },
  {
    key: "margin", label: "Profit margin", help: "Share of each customer's bill that is profit.",
    min: 0.2, max: 0.9, step: 0.05, show: (v) => formatPercent(v, 0), ends: ["20%", "90%"],
  },
]

const ADVANCED: SliderSpec[] = [
  {
    key: "annual_discount", label: "Yearly discount rate", help: "How much less future money is worth each year.",
    min: 0, max: 0.3, step: 0.01, show: (v) => formatPercent(v, 0), ends: ["0%", "30%"],
  },
  {
    key: "horizon", label: "Value horizon", help: "How many months of future value count in lifetime value.",
    min: 12, max: 60, step: 6, show: (v) => `${v} months`, ends: ["12 months", "60 months"],
  },
]

function SettingSlider({ spec }: { spec: SliderSpec }) {
  const { settings, update } = useSettings()
  const value = settings[spec.key]
  const id = `setting-${spec.key}`
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <p id={id} className="text-sm font-medium">{spec.label}</p>
        <p className="text-sm font-semibold tabular-nums">{spec.show(value)}</p>
      </div>
      <Slider
        aria-labelledby={id}
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={[value]}
        onValueChange={(v) => {
          const next = typeof v === "number" ? v : v[0]
          update({ [spec.key]: Number(next.toFixed(4)) } as Partial<Settings>)
        }}
      />
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{spec.ends[0]}</span>
        <span>{spec.ends[1]}</span>
      </div>
      <p className="text-xs text-muted-foreground">{spec.help}</p>
    </div>
  )
}

// The planner assumptions as sliders; changes apply on every page
export function SettingsPanel() {
  const { settings, reset } = useSettings()
  const [showAdvanced, setShowAdvanced] = React.useState(false)
  const breakEven = settings.offer_cost / settings.save_rate

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <SlidersHorizontal className="size-4 text-teal-600" aria-hidden />
          Your assumptions
        </CardTitle>
        <CardDescription>Move a slider and the plan updates. These settings apply on every page.</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw className="size-3.5" aria-hidden />
            Reset
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-6">
        {MAIN.map((spec) => <SettingSlider key={spec.key} spec={spec} />)}

        <div className="rounded-lg bg-muted/60 p-3 text-sm">
          A customer is worth an offer when their value at risk is above{" "}
          <span className="font-semibold tabular-nums">{formatMoney(breakEven)}</span>
          <span className="text-muted-foreground"> (offer cost ÷ save rate).</span>
        </div>

        <Button variant="outline" size="sm" className="w-full" onClick={() => setShowAdvanced((s) => !s)}>
          {showAdvanced ? "Hide" : "Show"} more assumptions
        </Button>
        {showAdvanced && ADVANCED.map((spec) => <SettingSlider key={spec.key} spec={spec} />)}
      </CardContent>
    </Card>
  )
}

// One line describing the current assumptions, for pages without the sliders
export function SettingsSummary() {
  const { settings } = useSettings()
  return (
    <p className="text-sm text-muted-foreground">
      Using a {formatMoney(settings.offer_cost)} offer, {formatPercent(settings.save_rate, 0)} save rate,{" "}
      {formatPercent(settings.margin, 0)} margin and {settings.horizon}-month value horizon.{" "}
      <Link href="/" className="font-medium text-teal-700 underline-offset-4 hover:underline dark:text-teal-400">
        Change assumptions
      </Link>
    </p>
  )
}