import { IconPlug } from "../../_components/icons";
import "./connections.css";

const PLATFORMS = ["Binance", "Bybit", "OKX", "cTrader", "TradeLocker"] as const;

export default function ConnectionsView() {
  return (
    <section aria-labelledby="connections-title" className="space-y-6">
      <header>
        <h3 id="connections-title" className="text-[22px] font-semibold tracking-tight text-ink">
          Connections
        </h3>
        <p className="mt-1 text-sm text-muted">
          Link a broker or exchange account to Edge.
        </p>
      </header>

      <div className="edge-connections-notice">
        <div className="edge-connections-notice-icon" aria-hidden="true">
          <IconPlug className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-base font-semibold text-ink">Unavailable for now</h4>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            You can still check trades against your checklist and record them in your journal.
          </p>
        </div>
      </div>

      <div>
        <h4 className="text-base font-semibold text-ink">Platforms we&apos;re looking at</h4>
        <p className="mt-1 text-sm text-muted">
          The list may change.
        </p>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {PLATFORMS.map((platform) => (
            <li key={platform} className="edge-connections-provider">
              <h5 className="text-sm font-semibold text-ink">{platform}</h5>
            </li>
          ))}
        </ul>
      </div>

      <p className="edge-connections-footnote">
        No account details or broker credentials are collected on this page.
      </p>
    </section>
  );
}
