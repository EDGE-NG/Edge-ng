import { IconClock, IconPlug } from "../../_components/icons";
import "./connections.css";

const PLATFORMS = [
  { name: "Binance", method: "Connection method under review", status: "In review" },
  { name: "Bybit", method: "Broker sign-in under review", status: "In review" },
  { name: "OKX", method: "Broker sign-in under review", status: "In review" },
  { name: "cTrader", method: "Provider sign-in under review", status: "In review" },
  { name: "TradeLocker", method: "Connection method pending", status: "Pending" },
  { name: "Match-Trader", method: "Connection method pending", status: "Pending" },
] as const;

export default function ConnectionsView() {
  return (
    <section aria-labelledby="connections-title" className="space-y-6">
      <header>
        <h3 id="connections-title" className="text-[22px] font-semibold tracking-tight text-ink">
          Broker connections
        </h3>
        <p className="mt-1 text-sm text-muted">
          Connect a supported account when this feature becomes available in your country.
        </p>
      </header>

      <div className="edge-connections-notice" role="status">
        <div className="edge-connections-notice-icon" aria-hidden="true">
          <IconPlug className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-base font-semibold text-ink">Unavailable for now</h4>
            <span className="edge-connections-badge">Off</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Connections cannot be started yet. You can still check trades against your checklist
            and record them in your journal.
          </p>
        </div>
      </div>

      <div>
        <h4 className="text-base font-semibold text-ink">Planned platforms</h4>
        <p className="mt-1 text-sm text-muted">
          These options are being reviewed and may change before release.
        </p>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {PLATFORMS.map((platform) => (
            <li key={platform.name} className="edge-connections-provider">
              <div className="flex items-start justify-between gap-2">
                <h5 className="text-sm font-semibold text-ink">{platform.name}</h5>
                <span className="edge-connections-badge shrink-0">
                  <IconClock className="h-3 w-3" />
                  {platform.status}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">{platform.method}</p>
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
