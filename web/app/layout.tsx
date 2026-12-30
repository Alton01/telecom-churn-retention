import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import Link from "next/link"
import { UserCheck } from "lucide-react"

import { BuiltBy } from "@/components/built-by"
import { ModeToggle } from "@/components/mode-toggle"
import { ThemeProvider } from "@/components/theme-provider"
import { SettingsProvider } from "@/lib/settings"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ChurnPred: Telecom Churn and Retention Planner",
    template: "%s | ChurnPred",
  },
  description:
    "Predicts which mobile subscribers are likely to leave, values each customer, and plans who to contact with a retention offer for the best return on a budget.",
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

const NAV = [
  { href: "/", label: "Retention planner", short: "Plan" },
  { href: "/customers", label: "Customers", short: "Customers" },
  { href: "/check", label: "Check a customer", short: "Check" },
  { href: "/about", label: "About the model", short: "About" },
]

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <SettingsProvider>
            <div className="flex min-h-svh flex-col">
              <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
                <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
                  <Link href="/" className="flex items-center gap-2 font-semibold">
                    <span className="hidden sm:flex size-8 items-center justify-center rounded-lg bg-teal-600 text-white">
                      <UserCheck className="size-5" aria-hidden />
                    </span>
                    <span className="text-sm sm:text-lg tracking-tight">ChurnPred</span>
                  </Link>
                  <nav className="flex items-center gap-1 text-[12px] sm:text-sm">
                    {NAV.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="rounded-md px-1 sm:px-2 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:px-3"
                      >
                        <span className="hidden lg:inline">{item.label}</span>
                        <span className="lg:hidden">{item.short}</span>
                      </Link>
                    ))}
                    <div className="ml-1">
                      <ModeToggle />
                    </div>
                  </nav>
                </div>
              </header>

              <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>

              <footer className="border-t">
                <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <p>
                    Trained on Cell2Cell data from a US wireless carrier. Money figures are estimates under the
                    assumptions you set; this is a demonstration, not financial advice.
                  </p>
                  <BuiltBy variant="inline" className="shrink-0" />
                </div>
              </footer>
            </div>
          </SettingsProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}