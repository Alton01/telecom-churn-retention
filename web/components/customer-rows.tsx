import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { RiskBadge } from "@/components/risk-badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { CustomerRow } from "@/lib/api"
import { formatMoney, formatMoneySigned, formatPercent } from "@/lib/format"
import { cn } from "@/lib/utils"

// A table of customers with their risk, value and suggested action
export function CustomerRowsTable({ rows, startRank = 1 }: { rows: CustomerRow[]; startRank?: number }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">#</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Risk</TableHead>
            <TableHead className="text-right">Leaves within 12 months</TableHead>
            <TableHead className="text-right">Monthly bill</TableHead>
            <TableHead className="text-right">Lifetime value</TableHead>
            <TableHead className="text-right">Value at risk</TableHead>
            <TableHead className="text-right">Expected gain from offer</TableHead>
            <TableHead>Suggested action</TableHead>
            <TableHead className="w-24" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={row.customer_id}>
              <TableCell className="text-muted-foreground tabular-nums">{startRank + i}</TableCell>
              <TableCell>
                <p className="font-medium tabular-nums">{row.customer_id}</p>
                <p className="text-xs text-muted-foreground">
                  {row.months_in_service != null ? `${row.months_in_service} months as a customer` : "Tenure unknown"}
                </p>
              </TableCell>
              <TableCell>
                <RiskBadge group={row.risk_group} />
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">{formatPercent(row.churn_chance_month)} a month</p>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatPercent(row.churn_chance_12m, 0)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(row.monthly_revenue, true)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(row.clv)}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">{formatMoney(row.value_at_risk)}</TableCell>
              <TableCell
                className={cn(
                  "text-right font-medium tabular-nums",
                  row.expected_gain > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground",
                )}
              >
                {formatMoneySigned(row.expected_gain)}
              </TableCell>
              <TableCell className="max-w-56">
                <p className="text-sm">{row.suggested_action ?? "General loyalty offer"}</p>
                {row.top_driver && <p className="text-xs text-muted-foreground">Main driver: {row.top_driver}</p>}
              </TableCell>
              <TableCell>
                <Link
                  href={`/check?id=${row.customer_id}`}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-teal-700 underline-offset-4 hover:underline dark:text-teal-400"
                >
                  Inspect
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}