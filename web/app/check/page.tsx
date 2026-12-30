import { Suspense } from "react"
import type { Metadata } from "next"

import { CheckForm } from "@/components/check-form"

export const metadata: Metadata = {
  title: "Check a customer",
  description: "See one subscriber's chance of leaving, lifetime value, value at risk, the reasons behind their risk and what to do about it.",
}

export default function CheckPage() {
  return (
    <div className="space-y-8">
      <section className="max-w-3xl space-y-3">
        <p className="text-sm font-medium text-teal-700 dark:text-teal-400">Check a customer</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Why might this customer leave?</h1>
        <p className="text-muted-foreground">
          Load a customer from the base or describe one yourself. ChurnPred estimates their chance of leaving, what they
          are worth, whether an offer pays for itself, and which factors drive their risk. Try changing the handset age,
          the months as a customer or the change in minutes used.
        </p>
      </section>
      <Suspense>
        <CheckForm />
      </Suspense>
    </div>
  )
}