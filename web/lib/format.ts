// Formatting helpers shared by every page

const money0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
const money2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 })
const number0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })
const number1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 })

const isBlank = (value: unknown) => value === null || value === undefined || (typeof value === "number" && Number.isNaN(value))

// Whole dollars, e.g. $35,896
export function formatMoney(value: number | null | undefined, cents = false): string {
  if (isBlank(value)) return "–"
  return cents ? money2.format(value as number) : money0.format(value as number)
}

// Dollars with a sign, e.g. +$35,896 or −$4,976
export function formatMoneySigned(value: number): string {
  const text = money0.format(Math.abs(value))
  if (Math.round(value) === 0) return text
  return value > 0 ? `+${text}` : `−${text}`
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (isBlank(value)) return "–"
  return digits === 0 ? number0.format(value as number) : number1.format(value as number)
}

// A fraction shown as a percentage, e.g. 0.0447 -> 4.5%
export function formatPercent(fraction: number | null | undefined, digits = 1): string {
  if (isBlank(fraction)) return "–"
  const pct = (fraction as number) * 100
  if (pct > 0 && pct < 0.1) return `${pct.toFixed(2)}%`
  return `${pct.toFixed(digits)}%`
}

export function formatMonths(value: number | null | undefined): string {
  if (isBlank(value)) return "–"
  const v = Math.round(value as number)
  return `${v} ${v === 1 ? "month" : "months"}`
}

// Risk group 1 (safest) to 10 (riskiest) as a label and badge colours
export function riskBand(group: number): { label: string; className: string } {
  if (group >= 9) return { label: "Very high", className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" }
  if (group >= 7) return { label: "High", className: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300" }
  if (group >= 4) return { label: "Medium", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" }
  return { label: "Low", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" }
}

// Risk group from a monthly churn chance, using the same tenths as the demo customer base
export function riskGroupFromPercentile(percentile: number): number {
  return Math.min(10, Math.floor(percentile / 10) + 1)
}

const YES_NO_FEATURES = new Set([
  "ChildrenInHH", "HandsetRefurbished", "HandsetWebCapable", "TruckOwner", "RVOwner", "BuysViaMailOrder",
  "RespondsToMailOffers", "OptOutMailings", "NonUSTravel", "OwnsComputer", "HasCreditCard", "NewCellphoneUser",
  "NotNewCellphoneUser", "OwnsMotorcycle", "MadeCallToRetentionTeam", "HomeownershipKnown", "SamePhoneSinceJoining",
])

// How a driver's value should read in the "why?" panel
export function formatReasonValue(feature: string, value: number | string | null): string {
  if (value === null || value === undefined) return "Unknown"
  if (typeof value === "string") return value
  if (YES_NO_FEATURES.has(feature)) return value >= 0.5 ? "Yes" : "No"
  switch (feature) {
    case "MonthlyRevenue":
    case "TotalRecurringCharge":
    case "HandsetPrice":
      return formatMoney(value, true)
    case "RevenuePerMinute":
      return `${formatMoney(value, true)} per minute`
    case "OverageShare":
      return formatPercent(value)
    case "CurrentEquipmentDays":
      return `${formatNumber(value)} days`
    case "MonthsInService":
      return formatMonths(value)
    case "AgeHH1":
    case "AgeHH2":
      return `${formatNumber(value)} years`
    case "PercChangeMinutes":
    case "PercChangeRevenues":
      return value > 0 ? `+${formatNumber(value, 1)}` : formatNumber(value, 1)
    case "CreditRating":
      return `${formatNumber(value)} of 7`
    default:
      return formatNumber(value, 1)
  }
}

// Short names and chart colours for the four targeting strategies
export const STRATEGY_META: Record<string, { short: string; color: string }> = {
  "Random customers": { short: "Random", color: "#94a3b8" },
  "Highest churn risk": { short: "Riskiest", color: "#f97316" },
  "Highest monthly bill": { short: "Biggest bills", color: "#6366f1" },
  "Planner: value at risk": { short: "Planner", color: "#0d9488" },
}