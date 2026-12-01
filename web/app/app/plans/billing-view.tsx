"use client";

import Link from "next/link";
import { useState } from "react";
import { CancelPlanDialog, UpdateCardDialog } from "./billing-dialogs";
import { BillingDialog, BillingIcon, BillingStatus } from "./billing-ui";
import {
  billingHref, currentPlan, NEXT_BILL, PLANS, SAMPLE_TEAM_PRORATION, PREVIEWS, priceFor, usd,
  type BillingPeriod, type BillingPreview,
} from "./billing-preview";

const invoices = [
  { id: "2026-11", date: "1 Nov 2026", dateTime: "2026-11-01" },
  { id: "2026-10", date: "1 Oct 2026", dateTime: "2026-10-01" },
  { id: "2026-09", date: "1 Sep 2026", dateTime: "2026-09-01" },
];

function UsageMeter({ label, value, maximum }: { label: string; value: number; maximum?: number }) {
  const warning = maximum !== undefined && value / maximum >= 0.8;
  const display = value + " of " + (maximum?.toLocaleString("en-US") ?? "unlimited");
  return (
    <div className="edge-billing-meter">
      <div className="edge-billing-meter-label"><span>{label}</span><span className={warning ? "edge-billing-savings" : "edge-billing-small"}>{display}</span></div>
      {maximum !== undefined ? (
        <progress aria-label={label} className={warning ? "edge-billing-meter-warning" : ""} value={value} max={maximum} />
      ) : (
        <div aria-hidden="true" className="edge-billing-unlimited-track" />
      )}
    </div>
  );
}

export default function BillingView({ preview, period }: { preview: BillingPreview; period: BillingPeriod }) {
  const [dialog, setDialog] = useState<"card" | "cancel" | "invoice" | null>(null);
  const [showNotice, setShowNotice] = useState(true);
  const activePlan = currentPlan(preview);
  const plan = PLANS[activePlan === "team" ? 2 : 1];
  const team = activePlan === "team";
  const nearLimit = preview === "near-limit";
  const failed = preview === "payment-failed";
  const empty = preview === "empty";
  const cancelled = preview === "cancelled" || preview === "cancelled-team";
  const plansHref = "/app/plans?" + new URLSearchParams({ preview, period });
  const openCard = () => setDialog("card");
  const close = () => setDialog(null);

  return (
    <div className="edge-billing-theme edge-billing-billing">
      {nearLimit && (
        <div className="edge-billing-banner">
          <p className="edge-billing-with-icon"><BillingIcon name="warning" />You have used 189 of 200 trade checks this month. Checks pause at 200 until {NEXT_BILL}.</p>
          <Link className="edge-billing-text-button" href={plansHref}>See plans</Link>
        </div>
      )}
      {failed && (
        <div className="edge-billing-banner edge-billing-negative">
          <p className="edge-billing-with-icon"><BillingIcon name="failure" />Your payment did not go through. Update your card by 25 November to keep Pro.</p>
          <button type="button" className="edge-billing-text-button" onClick={openCard}>Update card</button>
        </div>
      )}

      <section className="edge-billing-card edge-billing-card-row" aria-label="Current plan">
        <div>
          <div className="edge-billing-inline">
            <h3 className="edge-billing-current-plan">{plan.name}</h3>
            <span className="edge-billing-pill">Billed {period}</span>
            <span className="edge-billing-small">Sample plan</span>
          </div>
          <p className="edge-billing-small">{usd(priceFor(plan.monthlyPrice, period))} a {period === "yearly" ? "year" : "month"}{team ? " per seat" : ""}. {cancelled ? `Moves to Free on ${NEXT_BILL}.` : `Next bill on ${NEXT_BILL}.`}</p>
        </div>
        <div className="edge-billing-row-actions">
          {!cancelled && <button type="button" className="edge-billing-button" onClick={() => setDialog("cancel")}>Cancel plan</button>}
          <Link className="edge-billing-button edge-billing-primary" href={plansHref}><BillingIcon name="change" />Change plan</Link>
        </div>
      </section>

      <section className="edge-billing-card" aria-labelledby="billing-usage">
        <h3 id="billing-usage">Usage this month</h3>
        <p className="edge-billing-small">Resets on {NEXT_BILL}.</p>
        <div className="edge-billing-meters">
          <UsageMeter label="Trade checks" value={nearLimit ? 189 : 142} maximum={team ? 1000 : 200} />
          <UsageMeter label="Checklists" value={3} maximum={team ? undefined : 10} />
          <UsageMeter label="Voice minutes" value={38} maximum={team ? 300 : 120} />
        </div>
      </section>

      <section className="edge-billing-card edge-billing-card-row" aria-label="Payment method">
        <div className="edge-billing-inline">
          <div className="edge-billing-icon-tile"><BillingIcon name="card" /></div>
          <div>
            <div className="edge-billing-inline">
              <h3>{empty ? "No saved card" : "Visa ending 4242"}</h3>
              {failed && <BillingStatus failed>Declined</BillingStatus>}
            </div>
            {!empty && <p className="edge-billing-small">Expires 08/28</p>}
          </div>
        </div>
        <button type="button" className={`edge-billing-button ${failed ? "edge-billing-primary" : ""}`} onClick={openCard}>
          {empty ? "Add card" : failed ? "Update card" : "Update"}
        </button>
      </section>

      <section className="edge-billing-card" aria-labelledby="billing-invoices">
        <h3 id="billing-invoices">Invoices</h3>
        {empty ? <p className="edge-billing-preview-note">Invoices will appear here after your first bill.</p> : (
          <ul className="edge-billing-invoices">
            {invoices.map(({ id, date, dateTime }, index) => {
              const status = failed && index === 0 ? "Failed" : "Paid";
              const sample = `Edge sample invoice\nDate: ${date}\nPlan: Pro, monthly\nAmount: $24.00 USD\nStatus: ${status}\n`;
              return (
                <li key={id} className="edge-billing-invoice">
                  <div className="edge-billing-invoice-details"><time dateTime={dateTime}>{date}</time><span>Pro, monthly</span></div>
                  <div className="edge-billing-invoice-actions">
                    <span>{usd(2400, true)}</span>
                    <BillingStatus failed={status === "Failed"}>{status}</BillingStatus>
                    <a
                      className="edge-billing-icon-button"
                      href={`data:text/plain;charset=utf-8,${encodeURIComponent(sample)}`}
                      download={`edge-sample-invoice-${id}.txt`}
                      aria-label={`Download sample invoice for ${date}`}
                    ><BillingIcon name="download" /></a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {((preview === "plan-changed" && showNotice) || cancelled) && (
        <div className="edge-billing-notice" role="status">
          <BillingIcon name="success" />
          <span>{cancelled ? `Cancellation preview. ${plan.name} access continues until ${NEXT_BILL}.` : `Your preview is now on Team. The sample next bill is on ${NEXT_BILL}.`}</span>
          {!cancelled && <button type="button" className="edge-billing-text-button" onClick={() => setDialog("invoice")}>View invoice</button>}
          {!cancelled && <button type="button" className="edge-billing-icon-button" aria-label="Dismiss notice" onClick={() => setShowNotice(false)}><BillingIcon name="close" /></button>}
        </div>
      )}

      <details className="edge-billing-preview-note">
        <summary>Billing preview · Sample data</summary>
        <nav className="edge-billing-preview-links" aria-label="Sample billing states">
          {PREVIEWS.map(([id, label]) => <Link key={id} aria-current={preview === id ? "page" : undefined} href={billingHref(id, period)}>{label}</Link>)}
        </nav>
      </details>

      {dialog === "invoice" && (
        <BillingDialog title="Sample invoice" description="Team upgrade · 1 seat" onClose={close}>
          <div className="edge-billing-detail-box">
            <dl className="edge-billing-quote"><div><dt>Sample prorated charge</dt><dd>{usd(SAMPLE_TEAM_PRORATION, true)}</dd></div></dl>
          </div>
          <button type="button" className="edge-billing-button" onClick={close}>Done</button>
        </BillingDialog>
      )}
      {dialog === "card" && <UpdateCardDialog empty={empty} onClose={close} />}
      {dialog === "cancel" && <CancelPlanDialog plan={activePlan} confirmationHref={billingHref(team ? "cancelled-team" : "cancelled", period)} onClose={close} />}
    </div>
  );
}
