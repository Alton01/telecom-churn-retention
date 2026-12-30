import { riskBand } from "@/lib/format"
import { cn } from "@/lib/utils"

// Coloured label for risk groups 1 (safest) to 10 (riskiest)
export function RiskBadge({ group, className }: { group: number; className?: string }) {
  const band = riskBand(group)
  return (
    <span
      className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", band.className, className)}
      title={`Risk group ${group} of 10`}
    >
      {band.label}
    </span>
  )
}