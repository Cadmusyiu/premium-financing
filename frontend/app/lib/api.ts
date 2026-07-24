import { buildIllustration } from "./engine";
import { FinancingInput, Illustration } from "./types";

// The dashboard computes client-side by default (instant, no backend needed).
// Set NEXT_PUBLIC_USE_API=true and NEXT_PUBLIC_API_URL to route calculations
// through the FastAPI backend instead (the backend allows CORS from localhost).
const USE_API = process.env.NEXT_PUBLIC_USE_API === "true";
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function computeIllustration(input: FinancingInput): Promise<Illustration> {
  if (!USE_API) return buildIllustration(input);
  try {
    const r = await fetch(`${API_BASE}/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!r.ok) return buildIllustration(input); // fall back so the UI never breaks
    return (await r.json()) as Illustration;
  } catch {
    return buildIllustration(input);
  }
}
