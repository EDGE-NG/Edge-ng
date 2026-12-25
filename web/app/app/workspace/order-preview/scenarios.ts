type Scenario = {
  label: string;
  tone: "good" | "neutral" | "bad";
  title: string;
  body: string;
  action: string;
  button: "primary" | "secondary" | "disabled";
  meta?: string;
};
export const scenarios = {
  approved: {
    label: "Approved, ready to submit",
    tone: "good",
    title: "Checklist approved",
    body: "This order passes your checklist. Review the account and order details before you submit.",
    action: "Submit order",
    button: "primary",
  },
  override: {
    label: "Recorded override, ready to submit",
    tone: "neutral",
    title: "Override recorded",
    body: "This order was denied by your checklist. Your reason is saved with the override.",
    action: "Submit order",
    button: "primary",
  },
  unavailable: {
    label: "Order submission unavailable",
    tone: "neutral",
    title: "Orders unavailable",
    body: "You can still check this trade against your checklist.",
    action: "Submit order",
    button: "disabled",
    meta: "No order has been sent.",
  },
  sending: {
    label: "Sending",
    tone: "neutral",
    title: "Sending order…",
    body: "Edge is sending this order to TradeLocker.",
    action: "Sending…",
    button: "disabled",
    meta: "Waiting for TradeLocker",
  },
  sent: {
    label: "Sent",
    tone: "neutral",
    title: "Order sent",
    body: "TradeLocker received the order. A fill hasn’t been confirmed yet.",
    action: "View order status",
    button: "secondary",
    meta: "Order DEMO-0428",
  },
  filled: {
    label: "Filled",
    tone: "good",
    title: "Order filled",
    body: "TradeLocker confirmed the fill.",
    action: "View in Journal",
    button: "secondary",
    meta: "Order DEMO-0428",
  },
  unconfirmed: {
    label: "Status unconfirmed",
    tone: "neutral",
    title: "Order status unconfirmed",
    body: "Edge couldn’t confirm whether TradeLocker received this order. Check its status before placing another order.",
    action: "Check order status",
    button: "secondary",
    meta: "Submission reference DEMO-0428",
  },
  duplicate: {
    label: "Duplicate submission",
    tone: "neutral",
    title: "Order already submitted",
    body: "Edge has a record of this submission. Check the existing order for its latest status.",
    action: "View order status",
    button: "secondary",
    meta: "Submission reference DEMO-0428",
  },
  connection: {
    label: "Connection expired",
    tone: "bad",
    title: "Connection expired",
    body: "Reconnect your TradeLocker account in Settings before placing an order.",
    action: "Go to Connections",
    button: "secondary",
    meta: "No order was sent.",
  },
  margin: {
    label: "Insufficient margin",
    tone: "bad",
    title: "Not enough margin",
    body: "TradeLocker declined this order because the account doesn’t have enough available margin.",
    action: "Edit order",
    button: "secondary",
    meta: "This order did not fill.",
  },
  market: {
    label: "Market closed",
    tone: "bad",
    title: "Market closed",
    body: "TradeLocker declined this order because the EUR/USD market is closed.",
    action: "Back to ticket",
    button: "secondary",
    meta: "This order did not fill.",
  },
  rejected: {
    label: "Platform rejection",
    tone: "bad",
    title: "Order rejected",
    body: "TradeLocker rejected this order. Review the order details before submitting again.",
    action: "Review order",
    button: "secondary",
    meta: "This order did not fill.",
  },
  expired: {
    label: "Check expired",
    tone: "neutral",
    title: "Checklist check expired",
    body: "Run the checklist again for these order details before you submit.",
    action: "Run check again",
    button: "secondary",
    meta: "No order was sent.",
  },
  denied: {
    label: "Denied",
    tone: "bad",
    title: "Checklist denied",
    body: "This order failed a hard rule. Review the result before deciding what to do next.",
    action: "Review checklist result",
    button: "secondary",
    meta: "No order was sent.",
  },
  evidence: {
    label: "Needs evidence",
    tone: "neutral",
    title: "Needs evidence",
    body: "Edge couldn’t verify a hard rule. Add the missing evidence and check again.",
    action: "Review missing evidence",
    button: "secondary",
    meta: "No order was sent.",
  },
} as const satisfies Record<string, Scenario>;

export type ScenarioId = keyof typeof scenarios;

export const scenarioGroups: { label: string; ids: ScenarioId[] }[] = [
  { label: "Before submission", ids: ["approved", "override", "unavailable"] },
  { label: "After submission", ids: ["sending", "sent", "filled", "unconfirmed", "duplicate"] },
  { label: "Order errors", ids: ["connection", "margin", "market", "rejected"] },
  { label: "Checklist blocks", ids: ["expired", "denied", "evidence"] },
];

export function isScenarioId(value: string): value is ScenarioId {
  return Object.hasOwn(scenarios, value);
}
