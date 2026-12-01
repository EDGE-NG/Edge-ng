"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import "./notifications.css";

const preferences = [
  {
    id: "check-limit",
    title: "Check limit warnings",
    description: "When you have used 80% and 100% of your monthly checks.",
    defaultOn: true,
  },
  {
    id: "outcome-reminders",
    title: "Reminders to add outcomes",
    description: "A nudge when a trade has no outcome after a day.",
    defaultOn: true,
  },
  {
    id: "weekly-summary",
    title: "Weekly journal summary",
    description: "How closely you followed your plan this week.",
    defaultOn: false,
  },
  {
    id: "product-updates",
    title: "Product updates",
    description: "New features and changes to Edge.",
    defaultOn: false,
  },
] as const;

type PreferenceId = (typeof preferences)[number]["id"];
const preview = process.env.NODE_ENV === "development";

function NotificationIcon({ name }: { name: "lock" | "switch-on" | "switch-off" }) {
  const width = name === "lock" ? 8.12 : 44;
  const height = name === "lock" ? 9.17 : 26;

  return (
    <span className="edge-notifications-icon" aria-hidden="true">
      <Image className="edge-notifications-dark-icon" src={`/notifications/${name}-dark.svg`} alt="" width={width} height={height} />
      <Image className="edge-notifications-light-icon" src={`/notifications/${name}-light.svg`} alt="" width={width} height={height} />
    </span>
  );
}

export default function NotificationsView({ email }: { email: string }) {
  const [draft, setDraft] = useState<Partial<Record<PreferenceId, boolean>>>({});

  return (
    <section aria-labelledby="notification-email-heading" className="space-y-4">
      <div className="edge-notifications-card min-w-0 rounded-2xl border bg-surface px-4 py-4 sm:px-6 sm:py-5">
        <header className="mb-3">
          <h3 id="notification-email-heading" className="text-base font-semibold text-ink">Email</h3>
          {email && <p className="mt-1 text-[13px] break-all text-muted">Account email: {email}</p>}
        </header>

        <ul className="divide-y" role="list">
          <li className="edge-notifications-row">
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-ink">Security alerts</h4>
              <p className="mt-1 text-[13px] text-muted">
                Password, email and two-step login changes. {preview && "These can’t be turned off."}
              </p>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
              {preview ? (
                <>
                  <NotificationIcon name="lock" />
                  Always on
                </>
              ) : (
                "Coming soon"
              )}
            </span>
          </li>

          {preferences.map(({ id, title, description, defaultOn }) => {
            const checked = draft[id] ?? defaultOn;
            return (
              <li key={id} className="edge-notifications-row">
                <div className="min-w-0">
                  <h4 id={`notification-${id}`} className="text-sm font-semibold text-ink">{title}</h4>
                  <p id={`notification-${id}-description`} className="mt-1 text-[13px] text-muted">{description}</p>
                </div>
                {preview && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-labelledby={`notification-${id}`}
                    aria-describedby={`notification-${id}-description`}
                    className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    onClick={() => setDraft((current) => ({ ...current, [id]: !(current[id] ?? defaultOn) }))}
                  >
                    <NotificationIcon name={checked ? "switch-on" : "switch-off"} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-xs leading-relaxed text-muted">
        {preview
          ? "Preview only. Changes reset when you leave this tab and do not affect email delivery."
          : "More email options are coming soon."}
        {" "}Manage chart alerts in{" "}
        <Link href="/app/alerts" className="font-medium text-accent hover:underline">Alerts</Link>.
      </p>
    </section>
  );
}
