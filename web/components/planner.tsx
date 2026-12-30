"use client"

import * as React from "react"
import { AlertTriangle, Loader2 } from "lucide-react"

import { CustomerRowsTable } from "@/components/customer-rows"
import { BudgetCurveChart, StrategyChart } from "@/components/planner-charts"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { getPlan, type PlanResult } from "@/lib/api"
import { formatMoney, formatMoneySigned, formatNumber, STRATEGY_META } from "@/lib/format"
import { useDebouncedValue, useSettings } from "@/lib/settings"
import { cn } from "@/lib/utils"

const PAGE = 25

function Stat({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "good" | "bad" }) {
  return (
    <Card size="sm">
      <CardContent className="space-y-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p
          className={cn(
            "text-2xl font-semibold tabular-nums",
            tone === "good" && "text-emerald-700 dark:text-emerald-400",
            tone === "bad" && "text-red-700 dark:text-red-400",
          )}
        >
          {value}
        </p>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  )
}

// The retention plan: results, strategy comparison, budget curve and who to contact
export function Planner() {
  const { settings, ready } = useSettings()
  const query = useDebouncedValue(settings, 300)
  const [plan, setPlan] = React.useState<PlanResult | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [shown, setShown] = React.useState(PAGE)

  React.useEffect(() => {
    if (!ready) return
    const controller = new AbortController()
    setLoading(true)
    getPlan(query, controller.signal)
      .then((result) => {
        setPlan(result)
        setError(null)
        setShown(PAGE)
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setError(e.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [query, ready])

  if (error && !plan) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="size-4" aria-hidden />
        <AlertTitle>Could not reach the ChurnPred API</AlertTitle>
        <AlertDescription>{error} Check that the API is running, then refresh the page.</AlertDescription>
      </Alert>
    )
  }

  if (!plan) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-72" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  const planner = plan.strategies.find((s) => s.strategy.startsWith("Planner")) ?? plan.strategies[plan.strategies.length - 1]
  const riskiest = plan.strategies.find((s) => s.strategy === "Highest churn risk")
  const random = plan.strategies.find((s) => s.strategy === "Random customers")
  const offersAffordable = Math.floor(plan.settings.budget / plan.settings.offer_cost)

  return (
    <div className={cn("space-y-6 transition-opacity", loading && "opacity-70")}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Expected net gain"
          value={formatMoneySigned(planner.net_gain)}
          note={`Value kept minus ${formatMoney(planner.spend)} spent on offers`}
          tone={planner.net_gain > 0 ? "good" : planner.net_gain < 0 ? "bad" : undefined}
        />
        <Stat
          label="Net gain per $1 spent"
          value={planner.spend ? formatMoney(planner.return_per_dollar, true) : "–"}
          note={
            planner.spend
              ? `Each $1 of offers keeps ${formatMoney(planner.return_per_dollar + 1, true)} of customer value`
              : "No offers are worth sending"
          }
          tone={planner.return_per_dollar > 0 ? "good" : planner.return_per_dollar < 0 ? "bad" : undefined}
        />
        <Stat
          label="Customers to contact"
          value={formatNumber(planner.contacted)}
          note={`${formatNumber(plan.worth_contacting)} of ${formatNumber(plan.customers_in_base)} customers are worth an offer`}
        />
        <Stat
          label="Customers expected to stay"
          value={formatNumber(planner.expected_customers_saved, 1)}
          note="Would have left within 12 months without the offer"
        />
      </div>

      <div className="rounded-lg border border-teal-200 bg-teal-50 p-4 text-sm dark:border-teal-900 dark:bg-teal-950/40">
        {riskiest && random && (
          <p>
            On the same budget, contacting the <strong>riskiest customers</strong> would give{" "}
            <strong>{formatMoneySigned(riskiest.net_gain)}</strong> and contacting customers <strong>at random</strong>{" "}
            <strong>{formatMoneySigned(random.net_gain)}</strong>. The planner targets <strong>value at risk</strong>{" "}
            (chance of leaving × lifetime value), so it spends on customers who are both likely to leave and worth keeping.
          </p>
        )}
        <p className="mt-2 text-muted-foreground">
          {plan.worth_contacting > planner.contacted
            ? `Raising the budget to ${formatMoney(plan.best_budget)} would reach all ${formatNumber(plan.worth_contacting)} customers worth an offer, for an expected net gain of ${formatMoneySigned(plan.best_net_gain)}.`
            : offersAffordable > planner.contacted
              ? `Your budget pays for ${formatNumber(offersAffordable)} offers, but only ${formatNumber(planner.contacted)} are worth sending, so the planner spends ${formatMoney(planner.spend)} and keeps the rest.`
              : "Your budget covers every customer worth an offer."}
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Four ways to spend the same budget</CardTitle>
            <CardDescription>Expected net gain from {formatMoney(plan.settings.budget)} of offers.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <StrategyChart strategies={plan.strategies} />
            <ul className="space-y-1 text-xs text-muted-foreground">
              {plan.strategies.map((s) => (
                <li key={s.strategy} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: STRATEGY_META[s.strategy]?.color }} />
                    {s.strategy}
                  </span>
                  <span className="tabular-nums">
                    {formatNumber(s.contacted)} offers · {formatMoneySigned(s.net_gain)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>How much should you spend?</CardTitle>
            <CardDescription>
              Net gain as the budget grows, contacting the most valuable customers first. The dot marks the best budget.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {plan.budget_curve.length > 1 ? (
              <BudgetCurveChart
                curve={plan.budget_curve}
                budget={plan.settings.budget}
                bestBudget={plan.best_budget}
                bestNetGain={plan.best_net_gain}
              />
            ) : (
              <p className="py-16 text-center text-sm text-muted-foreground">
                No customer is worth an offer at these assumptions. Try a cheaper offer or a higher save rate.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Who to contact
            {loading && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />}
          </CardTitle>
          <CardDescription>
            {plan.chosen_total
              ? `${formatNumber(plan.chosen_total)} customers, ranked by value at risk. Inspect any customer to see why they might leave.`
              : "Nobody is worth contacting at these assumptions."}
          </CardDescription>
        </CardHeader>
        {plan.chosen.length > 0 && (
          <CardContent className="space-y-3">
            <CustomerRowsTable rows={plan.chosen.slice(0, shown)} />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                Showing {formatNumber(Math.min(shown, plan.chosen.length))} of {formatNumber(plan.chosen_total)}
              </span>
              {shown < plan.chosen.length && (
                <Button variant="outline" size="sm" onClick={() => setShown((n) => n + PAGE)}>
                  Show {PAGE} more
                </Button>
              )}
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  )
}