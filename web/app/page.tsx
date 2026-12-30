import { Planner } from "@/components/planner"
import { SettingsPanel } from "@/components/settings-panel"

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="max-w-3xl space-y-3">
        <p className="text-sm font-medium text-teal-700 dark:text-teal-400">Retention planner</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Who should we try to keep?</h1>
        <p className="text-muted-foreground">
          ChurnPred scores 2,000 mobile subscribers for their chance of leaving, works out what each one is worth, and
          chooses who to contact with a retention offer for the best return on your budget. Set your assumptions and the
          plan updates.
        </p>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-24">
          <SettingsPanel />
        </div>
        <Planner />
      </div>
    </div>
  )
}