export type PlanId = "free" | "pro" | "team";
export type BillingPeriod = "monthly" | "yearly";

export const PLANS = [
  {
    id: "free",
    name: "Free",
    monthlyPrice: 0,
    description: "For trying Edge on a few trades.",
    features: ["20 trade checks a month", "2 checklists", "30 days of journal history", "Chat by typing"],
  },
  {
    id: "pro",
    name: "Pro",
    monthlyPrice: 2400,
    description: "For traders who check every trade.",
    features: ["200 trade checks a month", "10 checklists", "Full journal history", "Voice input", "Export your journal"],
  },
  {
    id: "team",
    name: "Team",
    monthlyPrice: 5900,
    description: "For groups who share one plan.",
    features: ["1,000 trade checks per seat", "Unlimited checklists", "Shared checklists", "Admin controls", "Priority support"],
  },
] as const;

export const PREVIEWS = [
  ["standard", "Current plan"],
  ["near-limit", "Near limit"],
  ["payment-failed", "Payment failed"],
  ["plan-changed", "Plan changed"],
  ["empty", "No invoices or saved card"],
] as const;

export type BillingPreview = (typeof PREVIEWS)[number][0] | "cancelled" | "cancelled-team";
export const NEXT_BILL = "1 December";
export const SAMPLE_TEAM_PRORATION = 3520;

export function getPreview(value: string | string[] | undefined): BillingPreview {
  if (value === "cancelled" || value === "cancelled-team") return value;
  return PREVIEWS.find(([id]) => id === value)?.[0] ?? "standard";
}

export function billingHref(preview: BillingPreview, period: BillingPeriod = "monthly") {
  const query = new URLSearchParams({ tab: "billing" });
  if (preview !== "standard") query.set("preview", preview);
  if (period === "yearly") query.set("period", period);
  return `/app/settings?${query}`;
}

export function currentPlan(preview: BillingPreview): Exclude<PlanId, "free"> {
  return preview === "plan-changed" || preview === "cancelled-team" ? "team" : "pro";
}

export function priceFor(monthlyPrice: number, period: BillingPeriod) {
  return monthlyPrice * (period === "yearly" ? 10 : 1);
}

export function usd(minorUnits: number, cents = false) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
  }).format(minorUnits / 100);
}
