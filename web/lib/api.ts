// Talks to the ChurnPred FastAPI backend

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000"

export type Settings = {
  margin: number
  annual_discount: number
  horizon: number
  offer_cost: number
  save_rate: number
  budget: number
}

export type CustomerValue = number | string | boolean | null
export type CustomerRecord = Record<string, CustomerValue>

export type Reason = {
  feature: string
  label: string
  value: number | string | null
  impact: number
  direction: string
  action: string | null
}

export type Assessment = {
  churn_chance_sample: number
  churn_chance_month: number
  churn_chance_12m: number
  risk_percentile: number
  risk_group: number
  clv: number
  value_at_risk: number
  expected_months: number
  expected_gain: number
  worth_contacting: boolean
  break_even_value: number
  survival: number[]
  reasons: Reason[]
  actions: string[]
  settings: Settings
}

export type Strategy = {
  strategy: string
  contacted: number
  spend: number
  expected_customers_saved: number
  expected_value_saved: number
  net_gain: number
  return_per_dollar: number
}

export type BudgetPoint = { contacted: number; spend: number; net_gain: number }

export type CustomerRow = {
  customer_id: number
  months_in_service: number | null
  monthly_revenue: number | null
  churn_chance_month: number
  churn_chance_12m: number
  risk_group: number
  clv: number
  value_at_risk: number
  expected_gain: number
  top_driver: string | null
  suggested_action: string | null
}

export type PlanResult = {
  settings: Settings
  customers_in_base: number
  break_even_value: number
  worth_contacting: number
  best_budget: number
  best_net_gain: number
  strategies: Strategy[]
  budget_curve: BudgetPoint[]
  chosen: CustomerRow[]
  chosen_total: number
}

export type SortKey = "value_at_risk" | "churn_risk" | "clv" | "monthly_revenue"

export type CustomerTable = {
  total: number
  offset: number
  limit: number
  sort: SortKey
  settings: Settings
  rows: CustomerRow[]
}

export type CustomerDetail = {
  customer_id: number
  record: CustomerRecord
  assessment: Assessment
}

export type MetricRow = {
  model: string
  ROC_AUC: number
  PR_AUC: number
  Brier: number
  churn_rate_top10: number
  lift_top10: number
  churners_reached_top10: number
  churn_rate_top20: number
  lift_top20: number
  churners_reached_top20: number
}

export type ModelInfo = {
  data: {
    labelled_customers: number
    sample_churn_rate: number
    train: number
    validation: number
    test: number
  }
  metrics: { xgb_validation: MetricRow; xgb_test: MetricRow; logreg_test: MetricRow }
  calibration_test: { risk_group: number; avg_predicted: number; actual_churn: number }[]
  planner_test: Strategy[]
  top_drivers: { feature: string; mean_abs_shap: number; effect: string; label: string }[]
  tenure_curve: { month: number; customers: number; monthly_churn: number; still_active: number }[]
  rescale: { sample_rate: number; real_rate: number }
  planner_defaults: Settings
  categories: Record<string, string[]>
  defaults: Record<string, number | string>
  feature_labels: Record<string, string>
  trees: number
  features: number
}

// Turn a FastAPI error into one readable sentence
async function readError(response: Response): Promise<string> {
  try {
    const body = await response.json()
    if (typeof body.detail === "string") return body.detail
    if (Array.isArray(body.detail)) {
      return body.detail
        .map((d: { loc?: (string | number)[]; msg?: string }) => {
          const field = d.loc && d.loc.length ? String(d.loc[d.loc.length - 1]) : ""
          const message = (d.msg ?? "").replace(/^Value error, /, "")
          return field ? `${field}: ${message}` : message
        })
        .join(" ")
    }
  } catch {
    // The body was not JSON; fall through to the generic message
  }
  return `The server replied with an error (${response.status}).`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, init)
  if (!response.ok) throw new Error(await readError(response))
  return response.json() as Promise<T>
}

// Planner settings as web address parameters, e.g. ?budget=20000&save_rate=0.25
function settingsQuery(settings: Partial<Settings>, extra: Record<string, string | number> = {}) {
  const query = new URLSearchParams()
  Object.entries({ ...settings, ...extra }).forEach(([key, value]) => {
    if (value !== undefined && value !== null) query.set(key, String(value))
  })
  return query.toString()
}

export function getModelInfo(signal?: AbortSignal) {
  return request<ModelInfo>("/api/model-info", { signal })
}

export function assessCustomer(customer: CustomerRecord, settings: Partial<Settings>, signal?: AbortSignal) {
  return request<Assessment>("/api/assess", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customer, settings }),
    signal,
  })
}

export function getPlan(settings: Partial<Settings>, signal?: AbortSignal) {
  return request<PlanResult>(`/api/plan?${settingsQuery(settings)}`, { signal })
}

export function getCustomers(
  settings: Partial<Settings>,
  sort: SortKey,
  offset: number,
  limit: number,
  signal?: AbortSignal,
) {
  return request<CustomerTable>(`/api/customers?${settingsQuery(settings, { sort, offset, limit })}`, { signal })
}

export function getCustomer(id: number | string, settings: Partial<Settings>, signal?: AbortSignal) {
  return request<CustomerDetail>(`/api/customers/${encodeURIComponent(String(id))}?${settingsQuery(settings)}`, {
    signal,
  })
}