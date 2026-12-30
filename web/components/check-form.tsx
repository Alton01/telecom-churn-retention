"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { AlertTriangle, Dices, Loader2, RotateCcw, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react"

import { AssessmentPanel } from "@/components/assessment-panel"
import { SettingsSummary } from "@/components/settings-panel"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import {
  assessCustomer,
  getCustomer,
  getCustomers,
  getModelInfo,
  type Assessment,
  type CustomerRecord,
  type ModelInfo,
  type SortKey,
} from "@/lib/api"
import { useDebouncedValue, useSettings } from "@/lib/settings"

type Field =
  | { key: string; label: string; kind: "number"; min: number; max: number; step: number; help?: string; unknownable?: boolean }
  | { key: string; label: string; kind: "yesno"; help?: string }
  | { key: string; label: string; kind: "select"; options: "credit" | "PrizmCode" | "Occupation" | "MaritalStatus"; help?: string }

const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "Account",
    fields: [
      { key: "MonthsInService", label: "Months as a customer", kind: "number", min: 0, max: 120, step: 1, help: "Churn peaks at 9 to 12 months, when contracts end." },
      { key: "MonthlyRevenue", label: "Monthly bill ($)", kind: "number", min: 0, max: 5000, step: 0.01 },
      { key: "TotalRecurringCharge", label: "Plan charge per month ($)", kind: "number", min: 0, max: 5000, step: 0.01 },
      { key: "UniqueSubs", label: "Lines on the account", kind: "number", min: 0, max: 200, step: 1 },
      { key: "CreditRating", label: "Credit rating", kind: "select", options: "credit" },
    ],
  },
  {
    title: "Usage",
    fields: [
      { key: "MonthlyMinutes", label: "Minutes used per month", kind: "number", min: 0, max: 20000, step: 1 },
      { key: "OverageMinutes", label: "Minutes over plan per month", kind: "number", min: 0, max: 10000, step: 1 },
      { key: "PercChangeMinutes", label: "Change in minutes used", kind: "number", min: -10000, max: 10000, step: 1, help: "Recent change; negative means usage is falling." },
    ],
  },
  {
    title: "Handset",
    fields: [
      { key: "CurrentEquipmentDays", label: "Handset age (days)", kind: "number", min: 0, max: 5000, step: 1, help: "Older phones go with higher churn." },
      { key: "HandsetWebCapable", label: "Web-capable handset", kind: "yesno" },
      { key: "HandsetRefurbished", label: "Refurbished handset", kind: "yesno" },
    ],
  },
  {
    title: "Service quality",
    fields: [
      { key: "DroppedCalls", label: "Dropped calls per month", kind: "number", min: 0, max: 1000, step: 0.1 },
      { key: "BlockedCalls", label: "Blocked calls per month", kind: "number", min: 0, max: 1000, step: 0.1 },
      { key: "CustomerCareCalls", label: "Customer care calls per month", kind: "number", min: 0, max: 1000, step: 0.1 },
      { key: "MadeCallToRetentionTeam", label: "Has called the retention team", kind: "yesno" },
    ],
  },
  {
    title: "Household",
    fields: [
      { key: "AgeHH1", label: "Account holder age", kind: "number", min: 0, max: 99, step: 1, unknownable: true, help: "Leave blank if unknown." },
      { key: "Occupation", label: "Occupation", kind: "select", options: "Occupation" },
      { key: "PrizmCode", label: "Area type", kind: "select", options: "PrizmCode" },
      { key: "MaritalStatus", label: "Married", kind: "select", options: "MaritalStatus" },
    ],
  },
]

const FIELDS = SECTIONS.flatMap((s) => s.fields)
const CREDIT_ITEMS = [
  { value: "1", label: "1 (highest)" }, { value: "2", label: "2 (high)" }, { value: "3", label: "3 (good)" },
  { value: "4", label: "4 (medium)" }, { value: "5", label: "5 (low)" }, { value: "6", label: "6 (very low)" },
  { value: "7", label: "7 (lowest)" },
]

type FormState = Record<string, string | boolean>

// Form values from a stored customer record, or from typical values for a new customer
function formFrom(record: CustomerRecord, defaults: Record<string, number | string>): FormState {
  const form: FormState = {}
  for (const f of FIELDS) {
    const raw = f.key in record ? record[f.key] : defaults[f.key]
    if (f.kind === "yesno") form[f.key] = raw === true || (typeof raw === "number" && raw >= 0.5)
    else if (raw === null || raw === undefined) form[f.key] = ""
    else if (f.kind === "number") form[f.key] = String(Math.round(Number(raw) * 100) / 100)
    else form[f.key] = String(f.options === "credit" ? Math.round(Number(raw)) : raw)
  }
  return form
}

// The record sent to the API: the stored details with the form's values on top.
// A blank number means unknown (sent as null) for age, and "use the typical value" for everything else.
function buildPayload(base: CustomerRecord, form: FormState): CustomerRecord {
  const out: CustomerRecord = { ...base }
  for (const f of FIELDS) {
    const value = form[f.key]
    if (f.kind === "yesno") out[f.key] = Boolean(value)
    else if (value === "") {
      if (f.kind === "number" && f.unknownable) out[f.key] = null
      else delete out[f.key]
    } else if (f.kind === "number" || (f.kind === "select" && f.options === "credit")) out[f.key] = Number(value)
    else out[f.key] = String(value)
  }
  return out
}

function NumberInput({ field, value, onChange }: { field: Extract<Field, { kind: "number" }>; value: string; onChange: (v: string) => void }) {
  return (
    <Input
      id={field.key}
      type="number"
      inputMode="decimal"
      min={field.min}
      max={field.max}
      step={field.step}
      value={value}
      placeholder={field.unknownable ? "Unknown" : "Typical value"}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

const PICKS: { label: string; icon: React.ElementType; sort: SortKey; from: number; to: number }[] = [
  { label: "High-risk customer", icon: ShieldAlert, sort: "churn_risk", from: 0, to: 199 },
  { label: "Big value at risk", icon: Sparkles, sort: "value_at_risk", from: 0, to: 49 },
  { label: "Low-risk customer", icon: ShieldCheck, sort: "churn_risk", from: 1800, to: 1999 },
]

// Check one customer: load a demo customer or type details, then see their risk, value and reasons
export function CheckForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = searchParams.get("id")
  const { settings, ready } = useSettings()
  const query = useDebouncedValue(settings, 300)

  const [info, setInfo] = React.useState<ModelInfo | null>(null)
  const [base, setBase] = React.useState<CustomerRecord>({})
  const [form, setForm] = React.useState<FormState | null>(null)
  const [loadedId, setLoadedId] = React.useState<string | null>(null)
  const [edited, setEdited] = React.useState(false)
  const [submitted, setSubmitted] = React.useState<CustomerRecord | null>(null)
  const [result, setResult] = React.useState<Assessment | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [picking, setPicking] = React.useState(false)

  // Form choices and typical values
  React.useEffect(() => {
    const controller = new AbortController()
    getModelInfo(controller.signal)
      .then(setInfo)
      .catch((e: Error) => {
        if (e.name !== "AbortError") setError(e.message)
      })
    return () => controller.abort()
  }, [])

  // A new, blank customer once the typical values arrive (when no customer is chosen)
  React.useEffect(() => {
    if (info && !id && form === null) setForm(formFrom({}, info.defaults))
  }, [info, id, form])

  // Load a demo customer when the address has ?id=
  React.useEffect(() => {
    if (!id || !info || !ready) return
    const controller = new AbortController()
    setBusy(true)
    getCustomer(id, settings, controller.signal)
      .then((detail) => {
        setBase(detail.record)
        setForm(formFrom(detail.record, info.defaults))
        setLoadedId(id)
        setEdited(false)
        setSubmitted(detail.record)
        setError(null)
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") {
          setError(e.message)
          setBusy(false)
        }
      })
    return () => controller.abort()
    // settings are read once here; later changes re-run the assessment below instead
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, info, ready])

  // Assess whatever was last submitted, again whenever the assumptions change
  React.useEffect(() => {
    if (!submitted || !ready) return
    const controller = new AbortController()
    setBusy(true)
    assessCustomer(submitted, query, controller.signal)
      .then((r) => {
        setResult(r)
        setError(null)
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setError(e.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false)
      })
    return () => controller.abort()
  }, [submitted, query, ready])

  function update(key: string, value: string | boolean) {
    setForm((f) => (f ? { ...f, [key]: value } : f))
    setEdited(true)
  }

  function check(event: React.FormEvent) {
    event.preventDefault()
    if (form) setSubmitted(buildPayload(base, form))
  }

  function startBlank() {
    if (!info) return
    setBase({})
    setForm(formFrom({}, info.defaults))
    setLoadedId(null)
    setEdited(false)
    setSubmitted(null)
    setResult(null)
    setError(null)
    router.replace("/check")
  }

  async function pick(sort: SortKey, from: number, to: number) {
    setPicking(true)
    try {
      const offset = from + Math.floor(Math.random() * (to - from + 1))
      const table = await getCustomers(settings, sort, offset, 1)
      const row = table.rows[0]
      if (row) router.replace(`/check?id=${row.customer_id}`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPicking(false)
    }
  }

  const options = (kind: "credit" | "PrizmCode" | "Occupation" | "MaritalStatus") => {
    if (kind === "credit") return CREDIT_ITEMS
    const values = info?.categories[kind] ?? []
    return values.map((v) => ({ value: v, label: v }))
  }

  const monthsNow = form && form.MonthsInService !== "" ? Number(form.MonthsInService) : null

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>
            {loadedId ? `Customer ${loadedId}${edited ? " (edited)" : ""}` : "A new customer"}
          </CardTitle>
          <CardDescription>
            Load a customer from the base or type in details. Fields not shown use the loaded customer&apos;s details, or
            typical values for a new customer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <p className="text-sm font-medium">Load a customer from the base</p>
            <div className="flex flex-wrap gap-2">
              {PICKS.map((p) => (
                <Button key={p.label} type="button" variant="outline" size="sm" disabled={picking} onClick={() => pick(p.sort, p.from, p.to)}>
                  <p.icon className="size-3.5" aria-hidden />
                  {p.label}
                </Button>
              ))}
              <Button type="button" variant="ghost" size="sm" disabled={picking} onClick={() => pick("churn_risk", 0, 1999)}>
                <Dices className="size-3.5" aria-hidden />
                Any
              </Button>
            </div>
          </div>

          {!form ? (
            <Skeleton className="h-[640px]" />
          ) : (
            <form onSubmit={check} className="space-y-6">
              {SECTIONS.map((section) => (
                <fieldset key={section.title} className="space-y-3">
                  <legend className="mb-2 text-sm font-semibold text-teal-700 dark:text-teal-400">{section.title}</legend>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    {section.fields.map((f) => (
                      <div key={f.key} className={f.kind === "yesno" ? "flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-1 xl:col-span-2" : "space-y-1.5"}>
                        <Label htmlFor={f.key}>{f.label}</Label>
                        {f.kind === "number" && (
                          <NumberInput field={f} value={String(form[f.key] ?? "")} onChange={(v) => update(f.key, v)} />
                        )}
                        {f.kind === "yesno" && (
                          <Switch id={f.key} checked={Boolean(form[f.key])} onCheckedChange={(checked) => update(f.key, checked)} />
                        )}
                        {f.kind === "select" && (
                          <Select
                            items={options(f.options)}
                            value={String(form[f.key] ?? "")}
                            onValueChange={(v) => v && update(f.key, String(v))}
                          >
                            <SelectTrigger id={f.key} className="w-full"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {options(f.options).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        )}
                        {f.help && f.kind !== "yesno" && <p className="text-xs text-muted-foreground">{f.help}</p>}
                      </div>
                    ))}
                  </div>
                </fieldset>
              ))}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy}>
                  {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  Check this customer
                </Button>
                <Button type="button" variant="ghost" onClick={startBlank}>
                  <RotateCcw className="size-4" aria-hidden />
                  Start a new customer
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <SettingsSummary />
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" aria-hidden />
            <AlertTitle>Something went wrong</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {result ? (
          <div className={busy ? "opacity-70 transition-opacity" : "transition-opacity"}>
            <AssessmentPanel result={result} monthsNow={monthsNow} />
          </div>
        ) : busy ? (
          <Skeleton className="h-96" />
        ) : (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Load a customer from the base, or fill in the form and press <strong>Check this customer</strong>, to see
              their chance of leaving, what they are worth and what to do about it.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}