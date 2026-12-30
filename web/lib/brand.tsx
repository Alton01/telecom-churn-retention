// Shared logo pieces for the favicon, phone icon and link preview image
export const BRAND_TEAL = "#0d9488"

// The "user-check" icon: a customer kept
export function UserCheckTile({ size, radius }: { size: number; radius: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: BRAND_TEAL,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none" stroke="white"
        strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="m16 11 2 2 4-4" />
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
      </svg>
    </div>
  )
}