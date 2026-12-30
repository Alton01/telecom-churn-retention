import type { Metadata } from "next"

import { CustomerList } from "@/components/customer-list"

export const metadata: Metadata = {
  title: "Customers",
  description: "All 2,000 demo customers ranked by value at risk, chance of leaving, lifetime value or monthly bill.",
}

export default function CustomersPage() {
  return (
    <div className="space-y-8">
      <section className="max-w-3xl space-y-3">
        <p className="text-sm font-medium text-teal-700 dark:text-teal-400">Customers</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">The customer base</h1>
        <p className="text-muted-foreground">
          2,000 current subscribers the model has never seen (from the unlabelled Cell2Cell holdout file). Rank them
          different ways to see how the riskiest customers are often not the most valuable, then inspect anyone to see
          what drives their risk.
        </p>
      </section>
      <CustomerList />
    </div>
  )
}