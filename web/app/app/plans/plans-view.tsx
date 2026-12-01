"use client";

import Link from "next/link";
import { useState } from "react";
import AppFrame from "../../_components/app-frame";
import { BillingDialog, BillingIcon, BillingStatus } from "./billing-ui";
import { CancelPlanDialog } from "./billing-dialogs";
import {
  billingHref, currentPlan, NEXT_BILL, PLANS, SAMPLE_TEAM_PRORATION, priceFor, usd,
  type BillingPeriod, type BillingPreview, type PlanId,
} from "./billing-preview";

export default function PlansView({
  preview, initialPeriod,
}: {
  preview: BillingPreview;
  initialPeriod: BillingPeriod;
}) {
  const activePlan = currentPlan(preview);
  const [period, setPeriod] = useState(initialPeriod);
  const [selection, setSelection] = useState<PlanId | null>(null);
  const selected = PLANS.find((plan) => plan.id === selection);
  const close = () => setSelection(null);
  const hasSampleQuote = selection === "team" && period === "monthly" && preview !== "payment-failed" && preview !== "empty";
  const isUpgrade = selection === "team";
  const unit = period === "monthly" ? "month" : "year";

  return (
    <AppFrame active="settings" title="Plans">
      <div className="edge-billing-theme edge-billing-plans-page">
        <Link className="edge-billing-back" href={billingHref(preview, initialPeriod)}>
          <BillingIcon name="back" /> Plan and billing
        </Link>
        <div className="edge-billing-plans-heading">
          <div>
            <h2>Plans</h2>
            <p>Pick what fits how often you check trades. You can change it any time.</p>
          </div>
          <div className="edge-billing-period" role="group" aria-label="Billing period">
            <button type="button" aria-pressed={period === "monthly"} onClick={() => setPeriod("monthly")}>Monthly</button>
            <button type="button" aria-pressed={period === "yearly"} onClick={() => setPeriod("yearly")}>
              Yearly <span className="edge-billing-savings">2 months free</span>
            </button>
          </div>
        </div>
        <div className="edge-billing-plan-grid">
          {PLANS.map((plan) => {
            const active = plan.id === activePlan;
            return (
              <article key={plan.id} className={`edge-billing-card edge-billing-plan-card ${active ? "edge-billing-active-plan" : ""}`}>
                <div className="edge-billing-inline">
                  <h3>{plan.name}</h3>
                  {active && <BillingStatus>Current plan</BillingStatus>}
                </div>
                <p className="edge-billing-price">
                  <strong>{usd(priceFor(plan.monthlyPrice, period))}</strong>
                  <span>a {unit}{plan.id === "team" ? " per seat" : ""}</span>
                </p>
                <p className="edge-billing-plan-description">{plan.description}</p>
                <button
                  type="button"
                  className={`edge-billing-button ${plan.id === "team" && !active ? "edge-billing-primary" : ""}`}
                  disabled={active}
                  onClick={() => setSelection(plan.id)}
                >
                  {active ? "Current plan" : plan.id === "team" ? "Upgrade to Team" : `Downgrade to ${plan.name}`}
                </button>
                <ul className="edge-billing-features">
                  {plan.features.map((feature) => <li key={feature}><BillingIcon name="check" />{feature}</li>)}
                </ul>
              </article>
            );
          })}
        </div>
        <p className="edge-billing-preview-note">Prices are in US dollars. You can cancel any time. Sample billing data. Plan changes are previews.</p>
      </div>
      {selected?.id === "free" && (
        <CancelPlanDialog
          plan={activePlan}
          confirmationHref={billingHref(activePlan === "team" ? "cancelled-team" : "cancelled", initialPeriod)}
          onClose={close}
        />
      )}
      {selected && selected.id !== "free" && (
        <BillingDialog
          title={`${isUpgrade ? "Upgrade" : "Downgrade"} to ${selected.name}?`}
          description={hasSampleQuote
            ? "Your new plan starts straight away. You pay only for the days left in this month."
            : "Review the plan and billing period you selected."}
          icon="upgrade"
          onClose={close}
        >
          <div className="edge-billing-detail-box">
            <dl className="edge-billing-quote">
              <div><dt>{selected.name}, {period}</dt><dd>{usd(priceFor(selected.monthlyPrice, period), true)} a {unit}</dd></div>
              {isUpgrade && <div><dt>Seats</dt><dd>1</dd></div>}
              {hasSampleQuote && <div className="edge-billing-quote-total"><dt>Charged today</dt><dd>{usd(SAMPLE_TEAM_PRORATION, true)}</dd></div>}
            </dl>
            <p className="edge-billing-small">
              {hasSampleQuote
                ? `Prorated for the 12 days left in this billing month. Next bill: $59.00 on ${NEXT_BILL}.`
                : "Billing quotes will be available when a payment provider is connected."}
            </p>
          </div>
          {hasSampleQuote && <p className="edge-billing-with-icon"><BillingIcon name="charge" />Sample charge to Visa ending 4242</p>}
          <div className="edge-billing-dialog-actions">
            <button type="button" className="edge-billing-button" onClick={close}>Cancel</button>
            {hasSampleQuote ? (
              <Link className="edge-billing-button edge-billing-primary" href={billingHref("plan-changed", period)} onClick={close}>
                Confirm upgrade
              </Link>
            ) : (
              <button type="button" className="edge-billing-button edge-billing-primary" disabled>Confirm change</button>
            )}
          </div>
        </BillingDialog>
      )}
    </AppFrame>
  );
}
