"use client";

import Link from "next/link";
import { BillingDialog, BillingIcon } from "./billing-ui";
import type { PlanId } from "./billing-preview";

export function CancelPlanDialog({
  plan, confirmationHref, onClose,
}: {
  plan: Exclude<PlanId, "free">;
  confirmationHref: string;
  onClose: () => void;
}) {
  const name = plan === "team" ? "Team" : "Pro";

  return (
    <BillingDialog
      title={`Cancel ${name}?`}
      description={`You keep ${name} until the end of the billing period. After that your account moves to Free.`}
      icon="cancel"
      wide
      onClose={onClose}
    >
      <div className="edge-billing-detail-box">
        <h3 className="edge-billing-eyebrow">What changes</h3>
        <ul className="edge-billing-detail-list">
          <li><BillingIcon name="info" />Trade checks drop from {plan === "team" ? "1,000 per seat" : "200"} to 20 a month.</li>
          <li><BillingIcon name="info" />1 of your 3 checklists will be archived. You choose which.</li>
          <li><BillingIcon name="info" />Journal entries older than 30 days are hidden. They return if you upgrade again.</li>
        </ul>
      </div>
      <label className="edge-billing-field">
        Why are you cancelling?
        <span className="edge-billing-input-icon">
          <select className="edge-billing-input" defaultValue="">
            <option value="">Choose a reason (optional)</option>
            <option value="price">Price</option>
            <option value="usage">I don’t use it enough</option>
            <option value="other">Other</option>
          </select>
          <BillingIcon name="chevron" />
        </span>
      </label>
      <div className="edge-billing-dialog-actions">
        <Link className="edge-billing-button edge-billing-danger-button" href={confirmationHref} onClick={onClose}>Cancel plan</Link>
        <button type="button" className="edge-billing-button edge-billing-primary" onClick={onClose}>Keep {name}</button>
      </div>
    </BillingDialog>
  );
}

export function UpdateCardDialog({ empty, onClose }: { empty: boolean; onClose: () => void }) {
  return (
    <BillingDialog
      title={empty ? "Add a card" : "Update your card"}
      description="Your next bill will use this card."
      wide
      onClose={onClose}
    >
      <fieldset disabled className="edge-billing-fields" aria-describedby="card-preview-status">
        <label className="edge-billing-field">
          Name on card
          <input className="edge-billing-input" placeholder="Name on card" />
        </label>
        <label className="edge-billing-field">
          Card number
          <span className="edge-billing-input-icon">
            <input className="edge-billing-input" placeholder="1234 1234 1234 1234" />
            <BillingIcon name="field-card" />
          </span>
        </label>
        <div className="edge-billing-dialog-actions">
          <label className="edge-billing-field">Expiry<input className="edge-billing-input" placeholder="MM / YY" /></label>
          <label className="edge-billing-field">CVC<input className="edge-billing-input" placeholder="123" /></label>
        </div>
        <label className="edge-billing-field">
          Billing country
          <span className="edge-billing-input-icon">
            <select className="edge-billing-input" defaultValue="NG"><option value="NG">Nigeria</option></select>
            <BillingIcon name="chevron" />
          </span>
        </label>
      </fieldset>
      <p className="edge-billing-with-icon" id="card-preview-status"><BillingIcon name="info" />Card entry will be available when a payment provider is connected.</p>
      <div className="edge-billing-dialog-actions">
        <button type="button" className="edge-billing-button" onClick={onClose}>Cancel</button>
        <button type="button" className="edge-billing-button edge-billing-primary" disabled>Save card</button>
      </div>
    </BillingDialog>
  );
}
