import { ArrowUpRight } from "lucide-react"

import { cn } from "@/lib/utils"

type BuiltByProps = {
  variant?: "pill" | "inline"
  className?: string
}

const PORTFOLIO_URL = "https://altonobinna.com"

export function BuiltBy({ variant = "pill", className }: BuiltByProps) {
  if (variant === "inline") {
    return (
      <a
        href={PORTFOLIO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={cn("text-sm font-medium text-blue-700 underline-offset-4 hover:underline dark:text-blue-400", className)}
      >
        Built by Alton
      </a>
    )
  }

  return (
    <a
      href={PORTFOLIO_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-4 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500",
        className,
      )}
    >
      Built by Alton
      <ArrowUpRight className="size-4" aria-hidden />
    </a>
  )
}