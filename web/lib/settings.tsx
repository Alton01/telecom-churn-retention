"use client"

import * as React from "react"

import type { Settings } from "@/lib/api"

// The notebook's assumptions (Steps 11 and 12)
export const DEFAULT_SETTINGS: Settings = {
  margin: 0.6,
  annual_discount: 0.1,
  horizon: 36,
  offer_cost: 50,
  save_rate: 0.25,
  budget: 20000,
}

const STORAGE_KEY = "churnpred-settings"

type SettingsContextValue = {
  settings: Settings
  ready: boolean
  update: (changes: Partial<Settings>) => void
  reset: () => void
}

const SettingsContext = React.createContext<SettingsContextValue | null>(null)

// Shares the planner assumptions across every page and remembers them in this browser
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = React.useState<Settings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = React.useState(false)

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) })
    } catch {
      // Storage unavailable or unreadable: keep the defaults
    }
    setLoaded(true)
  }, [])

  React.useEffect(() => {
    if (!loaded) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // Storage unavailable: settings still work for this visit
    }
  }, [settings, loaded])

  const value = React.useMemo<SettingsContextValue>(
    () => ({
      settings,
      ready: loaded,
      update: (changes) => setSettings((current) => ({ ...current, ...changes })),
      reset: () => setSettings(DEFAULT_SETTINGS),
    }),
    [settings, loaded],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const context = React.useContext(SettingsContext)
  if (!context) throw new Error("useSettings must be used inside SettingsProvider")
  return context
}

// Waits until a value stops changing (e.g. while dragging a slider) before using it
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = React.useState(value)
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}