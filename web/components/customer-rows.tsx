import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { RiskBadge } from "@/components/risk-badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { CustomerRow } from "@/lib/api"
import { formatMoney, formatMoneySigned, formatPercent } from "@/lib/format"
import { cn } from "@/lib/utils"

const gainClass = (gain: number) =>
  gain > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"

function tenureText(months: number | null) {
  return months != null ? `${months} months as a customer` : "Tenure unknown"
}

function InspectLink({ id }: { id: number }) {
  return (
    <Link
      href={`/check?id=${id}`}
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium text-teal-700 underline-offset-4 hover:underline dark:text-teal-400"
    >
      Inspect
      <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  )
}

function Action({ row }: { row: CustomerRow }) {
  return (
    <>
      <p className="text-sm">{row.suggested_action ?? "General loyalty offer"}</p>
      {row.top_driver && <p className="text-xs text-muted-foreground">Main driver: {row.top_driver}</p>}
    </>
  )
}

// Customers with their risk, value and suggested action.
// The layout follows the space available: cards when narrow, then a table that adds columns as it widens.
export function CustomerRowsTable({ rows, startRank = 1 }: { rows: CustomerRow[]; startRank?: number }) {
  return (
    <div className="@container">
      {/* Narrow: one card per customer */}
      <ul className="space-y-3 @2xl:hidden">
        {rows.map((row, i) => (
          <li key={row.customer_id} className="space-y-3 rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium tabular-nums">
                  <span className="text-muted-foreground">#{startRank + i}</span> · Customer {row.customer_id}
                </p>
                <p className="text-xs text-muted-foreground">{tenureText(row.months_in_service)}</p>
              </div>
              <div className="text-right">
                <RiskBadge group={row.risk_group} />
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">{formatPercent(row.churn_chance_month)} a month</p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Leaves within 12 months</dt>
                <dd className="tabular-nums">{formatPercent(row.churn_chance_12m, 0)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Monthly bill</dt>
                <dd className="tabular-nums">{formatMoney(row.monthly_revenue, true)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Lifetime value</dt>
                <dd className="tabular-nums">{formatMoney(row.clv)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Value at risk</dt>
                <dd className="font-medium tabular-nums">{formatMoney(row.value_at_risk)}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-muted-foreground">Expected gain from an offer</dt>
                <dd className={cn("font-medium tabular-nums", gainClass(row.expected_gain))}>
                  {formatMoneySigned(row.expected_gain)}
                </dd>
              </div>
            </dl>

            <div className="flex items-end justify-between gap-3 border-t pt-3">
              <div className="min-w-0">
                <Action row={row} />
              </div>
              <InspectLink id={row.customer_id} />
            </div>
          </li>
        ))}
      </ul>

      {/* Wider: a table that adds lifetime value, then monthly bill, then its own action column as space allows */}
      <div className="hidden @2xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Risk</TableHead>
              <TableHead className="text-right whitespace-normal">Leaves within 12 months</TableHead>
              <TableHead className="hidden text-right @4xl:table-cell">Monthly bill</TableHead>
              <TableHead className="hidden text-right whitespace-normal @3xl:table-cell">Lifetime value</TableHead>
              <TableHead className="text-right whitespace-normal">Value at risk</TableHead>
              <TableHead className="text-right whitespace-normal">Expected gain</TableHead>
              <TableHead className="hidden @5xl:table-cell">Suggested action</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, i) => (
              <TableRow key={row.customer_id}>
                <TableCell className="align-top text-muted-foreground tabular-nums">{startRank + i}</TableCell>
                <TableCell className="align-top whitespace-normal">
                  <p className="font-medium tabular-nums">{row.customer_id}</p>
                  <p className="text-xs text-muted-foreground">{tenureText(row.months_in_service)}</p>
                  <div className="mt-1 max-w-48 @5xl:hidden">
                    <Action row={row} />
                  </div>
                </TableCell>
                <TableCell className="align-top">
                  <RiskBadge group={row.risk_group} />
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">{formatPercent(row.churn_chance_month)} a month</p>
                </TableCell>
                <TableCell className="align-top text-right tabular-nums">{formatPercent(row.churn_chance_12m, 0)}</TableCell>
                <TableCell className="hidden align-top text-right tabular-nums @4xl:table-cell">
                  {formatMoney(row.monthly_revenue, true)}
                </TableCell>
                <TableCell className="hidden align-top text-right tabular-nums @3xl:table-cell">{formatMoney(row.clv)}</TableCell>
                <TableCell className="align-top text-right font-medium tabular-nums">{formatMoney(row.value_at_risk)}</TableCell>
                <TableCell className={cn("align-top text-right font-medium tabular-nums", gainClass(row.expected_gain))}>
                  {formatMoneySigned(row.expected_gain)}
                </TableCell>
                <TableCell className="hidden max-w-60 align-top whitespace-normal @5xl:table-cell">
                  <Action row={row} />
                </TableCell>
                <TableCell className="align-top">
                  <InspectLink id={row.customer_id} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}