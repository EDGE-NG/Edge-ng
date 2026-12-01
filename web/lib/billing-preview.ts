import "server-only";

export function isBillingPreviewEnabled() {
  return process.env.NODE_ENV !== "production" || process.env.BILLING_PREVIEW === "1";
}
