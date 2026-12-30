"use client"

import * as React from "react"
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2 } from "lucide-react"

import { CustomerRowsTable } from "@/components/customer-rows"
import { SettingsSummary } from "@/components/settings-panel"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { getCustomers, type CustomerTable, type SortKey } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { useSettings } from "@/lib/settings"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 50

const SORT_ITEMS: { value: SortKey; label: string; help: string }[] = [
  { value: "value_at_risk", label: "Value at risk", help: "Chance of leaving within 12 months × lifetime value: who the planner targets first." },
  { value: "churn_risk", label: "Chance of leaving", help: "The riskiest customers first, whatever they are worth." },
  { value: "clv", label: "Lifetime value", help: "The most valuable customers first, whatever their risk." },
  { value: "monthly_revenue", label: "Monthly bill", help: "The biggest spenders first." },
]

// The demo customer base, ranked and paged
export function CustomerList() {
  const { settings, ready } = useSettings()
  const [sort, setSort] = React.useState<SortKey>("value_at_risk")
  const [page, setPage] = React.useState(0)
  const [data, setData] = React.useState<CustomerTable | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    if (!ready) return
    const controller = new AbortController()
    setLoading(true)
    getCustomers(settings, sort, page * PAGE_SIZE, PAGE_SIZE, controller.signal)
      .then((result) => {
        setData(result)
        setError(null)
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setError(e.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [settings, ready, sort, page])

  const pages = data ? Math.ceil(data.total / PAGE_SIZE) : 0
  const sortHelp = SORT_ITEMS.find((s) => s.value === sort)?.help

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          All customers
          {loading && data && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />}
        </CardTitle>
        <CardDescription>
          <SettingsSummary />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Label htmlFor="sort">Rank customers by</Label>
            <Select
              items={SORT_ITEMS}
              value={sort}
              onValueChange={(v) => {
                if (!v) return
                setSort(v as SortKey)
                setPage(0)
              }}
            >
              <SelectTrigger id="sort" className="w-56"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SORT_ITEMS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <p className="max-w-md text-sm text-muted-foreground">{sortHelp}</p>
        </div>

        {error && !data && (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" aria-hidden />
            <AlertTitle>Could not load customers</AlertTitle>
            <AlertDescription>{error} Check that the API is running, then refresh the page.</AlertDescription>
          </Alert>
        )}

        {!data && !error && <Skeleton className="h-[480px]" />}

        {data && (
          <div className={cn("space-y-3 transition-opacity", loading && "opacity-70")}>
            <CustomerRowsTable rows={data.rows} startRank={data.offset + 1} />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                Customers {formatNumber(data.offset + 1)} to {formatNumber(Math.min(data.offset + data.limit, data.total))} of{" "}
                {formatNumber(data.total)}
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page === 0 || loading} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="size-4" aria-hidden />
                  Previous
                </Button>
                <span className="tabular-nums">
                  Page {page + 1} of {pages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= pages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}