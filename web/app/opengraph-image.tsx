import { ImageResponse } from "next/og"

import { BRAND_TEAL, UserCheckTile } from "@/lib/brand"

export const alt = "ChurnPred: telecom churn prediction, customer lifetime value and a retention planner"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const STEPS = ["Who will leave", "What they are worth", "Who to contact"]

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #ffffff 0%, #f0fdfa 100%)",
          color: "#0f172a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <UserCheckTile size={96} radius={22} />
          <div style={{ fontSize: 52, fontWeight: 700 }}>ChurnPred</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>Telecom churn and retention planner</div>
          <div style={{ fontSize: 30, color: "#475569", lineHeight: 1.4, maxWidth: 940 }}>
            Predicts which subscribers will leave, values each one, and picks who to contact for the best return on a
            budget.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 14 }}>
            {STEPS.map((s) => (
              <div
                key={s}
                style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: "#ccfbf1", color: "#115e59", fontSize: 26, fontWeight: 600 }}
              >
                {s}
              </div>
            ))}
          </div>
          <div
            style={{ display: "flex", padding: "12px 26px", borderRadius: 999, background: "#1d4ed8", color: "white", fontSize: 26, fontWeight: 600 }}
          >
            Built by Alton
          </div>
        </div>

        <div style={{ position: "absolute", left: 0, top: 0, width: 16, height: "100%", background: BRAND_TEAL }} />
      </div>
    ),
    size,
  )
}