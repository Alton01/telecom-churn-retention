import type { Metadata } from "next"
import { ArrowUpRight } from "lucide-react"

import { BuiltBy } from "@/components/built-by"
import { ModelInsights } from "@/components/model-insights"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { API_URL } from "@/lib/api"

export const metadata: Metadata = {
  title: "About the model",
  description: "How ChurnPred was built: Cell2Cell data, XGBoost churn model, survival analysis, lifetime value and a budget-constrained retention planner.",
}

const REPO_URL = "https://github.com/Alton01/telecom-churn-retention"

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4 text-sm leading-relaxed">{children}</CardContent>
    </Card>
  )
}

// A three-column comparison that fits narrow screens without sideways scrolling
function Compare({ head, rows }: { head: [string, string, string]; rows: [string, string, string][] }) {
  return (
    <div className="divide-y rounded-lg border">
      <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-3 bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground">
        {head.map((h, i) => <span key={h} className={i > 0 ? "text-right" : undefined}>{h}</span>)}
      </div>
      {rows.map(([label, a, b]) => (
        <div key={label} className="grid grid-cols-[1.4fr_1fr_1fr] gap-3 px-3 py-2">
          <span>{label}</span>
          <span className="text-right tabular-nums text-muted-foreground">{a}</span>
          <span className="text-right font-medium tabular-nums">{b}</span>
        </div>
      ))}
    </div>
  )
}

const STRATEGIES: { name: string; net: string; per: string; note: string; highlight?: boolean }[] = [
  { name: "Random customers", net: "−$4,976", per: "−$0.25", note: "Most offers go to customers who would stay or are worth little." },
  { name: "Highest churn risk", net: "+$1,390", per: "+$0.07", note: "Saves the most people, but the riskiest customers are often low-value." },
  { name: "Highest monthly bill", net: "+$31,701", per: "+$1.59", note: "Good, but ignores whether the customer is likely to leave." },
  { name: "Planner: value at risk", net: "+$35,896", per: "+$1.79", note: "Targets customers who are both likely to leave and worth keeping.", highlight: true },
]

export default function AboutPage() {
  return (
    <div className="space-y-8">
      <section className="max-w-3xl space-y-3">
        <p className="text-sm font-medium text-teal-700 dark:text-teal-400">About the model</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">How ChurnPred works</h1>
        <p className="text-muted-foreground">
          ChurnPred turns a churn model into a retention decision. It predicts who is likely to leave, works out what each
          customer is worth, and chooses who to contact with an offer so a fixed budget earns the most.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <BuiltBy />
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 underline-offset-4 hover:underline dark:text-teal-400">
            Code on GitHub <ArrowUpRight className="size-4" aria-hidden />
          </a>
          <a href={`${API_URL}/docs`} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 underline-offset-4 hover:underline dark:text-teal-400">
            API documentation <ArrowUpRight className="size-4" aria-hidden />
          </a>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="The data" description="Cell2Cell, a real US wireless carrier (Duke University / Teradata).">
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>51,047 labelled customers</strong> with billing, usage, call quality, customer care, handset and household details. Churn means leaving 31 to 60 days after the data was taken.</li>
            <li><strong>28.8% of them churned</strong>, but the carrier&apos;s real rate was about <strong>1.8% a month</strong>: churners were deliberately over-included so a model can learn from them.</li>
            <li>Split 70/15/15 into training, validation and an untouched test set (7,658 customers).</li>
            <li>The <strong>2,000 customers in this app</strong> come from a separate holdout file with no answers, so the model has never seen them.</li>
            <li>56 inputs become 106 model features: three engineered ones (share of minutes over plan, cost per minute, same phone since joining) plus text columns turned into yes/no columns.</li>
          </ul>
        </Section>

        <Section title="The churn model" description="XGBoost (365 trees) against a logistic regression baseline, on the test set.">
          <Compare
            head={["Measure", "Logistic", "XGBoost"]}
            rows={[
              ["ROC-AUC", "0.623", "0.687"],
              ["Churn rate in riskiest 10%", "44.2%", "55.6%"],
              ["Lift in riskiest 10%", "1.53", "1.93"],
              ["Churners reached by top 20%", "28.3%", "34.4%"],
              ["Brier score (lower is better)", "0.198", "0.186"],
            ]}
          />
          <p className="text-muted-foreground">
            An AUC near 0.69 is normal for churn. Lift 1.93 means the riskiest 10% hold almost twice as many leavers as a
            random 10%. The value comes from ranking customers by risk and value, not from perfect prediction.
          </p>
        </Section>

        <Section title="From risk to money">
          <ol className="list-decimal space-y-2 pl-5">
            <li><strong>Real-world chances.</strong> Each churn chance is rescaled from the 28.8% sample rate to the real 1.8% monthly rate (prior correction). The ranking of customers does not change.</li>
            <li><strong>Survival over time.</strong> A weighted life table gives the churn rate for each month of tenure. Each customer&apos;s future months combine their personal risk with this pattern, including the month-12 peak.</li>
            <li><strong>Lifetime value.</strong> Monthly bill × profit margin × chance still a customer, added up over the value horizon and discounted.</li>
            <li><strong>Value at risk.</strong> 12-month chance of leaving × lifetime value: what we expect to lose by doing nothing.</li>
            <li><strong>The offer decision.</strong> Expected gain = save rate × value at risk − offer cost. A customer is worth an offer above the break-even, offer cost ÷ save rate.</li>
          </ol>
        </Section>

        <Section title="Does the planner work?" description="Four ways to spend $20,000 ($50 offers, 25% save rate) on the 7,658 test customers.">
          <ul className="space-y-2">
            {STRATEGIES.map((s) => (
              <li key={s.name} className={s.highlight ? "rounded-lg border border-teal-200 bg-teal-50 p-3 dark:border-teal-900 dark:bg-teal-950/40" : "rounded-lg border p-3"}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-medium">{s.name}</span>
                  <span className="tabular-nums">
                    <strong>{s.net}</strong> <span className="text-muted-foreground">({s.per} per $1)</span>
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{s.note}</p>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <ModelInsights />

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Limitations">
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>The save rate is an assumption.</strong> The data cannot show whether an offer makes a customer stay; a real carrier would measure it with a randomised test, then enter it here.</li>
            <li><strong>Older US data.</strong> The carrier operated around 2000. The method (risk × value × timing) carries over to today&apos;s networks, but the numbers do not.</li>
            <li><strong>Rescaled chances.</strong> Money figures depend on the reported 1.8% monthly churn rate; the customer ranking does not.</li>
            <li><strong>Approximate survival analysis.</strong> The data is a snapshot, not full histories, so the tenure curve starts at month 6.</li>
          </ul>
        </Section>

        <Section title="Built with">
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>Training:</strong> Google Colab, pandas, scikit-learn, XGBoost and SHAP values.</li>
            <li><strong>API:</strong> FastAPI with NumPy and XGBoost on Vercel; no pandas or scikit-learn needed at run time.</li>
            <li><strong>Web app:</strong> Next.js, TypeScript, Tailwind CSS, shadcn/ui and Recharts on Vercel.</li>
          </ul>
        </Section>
      </div>
    </div>
  )
}