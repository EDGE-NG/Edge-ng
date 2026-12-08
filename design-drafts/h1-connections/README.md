# H1 Connections design draft

This is a review prototype for Helen's H1 assignment in the 6 December 2026 broker connections work split. It is separate from the production web app. Open [index.html](./index.html) and use the preview selector to see ten screen states; the theme button switches between light and dark.

The editable design is in the existing EDGE Figma file, using its Settings shell and `Edge theme` Light/Dark variables: [dark H1 overview](https://www.figma.com/design/cdZFr5hj4Kanznpt6FdIVB/EDGE?node-id=334-812) and [light H1 overview](https://www.figma.com/design/cdZFr5hj4Kanznpt6FdIVB/EDGE?node-id=336-2461). Each theme has ten H1 screens. The Figma design is the visual source of truth for this draft.

## Frontend implementation

The Settings page now includes a Connections tab in `web/app/app/settings/connections-view.tsx`. It implements the current unavailable state in both themes. It has no broker calls, credential fields or enabled connection actions. The other Figma states remain review designs until their provider methods, eligibility and backend contracts are confirmed.

## Screen inventory

| Preview | State | Purpose |
| --- | --- | --- |
| 01 | Launch state | Shows broker connections unavailable while every country is switched off. Add account is disabled. |
| 02 | Linked accounts | Sample connected and expired rows, with disconnect and reconnect review states. |
| 03 | Country availability | Shows the switch off and the outstanding release checks. |
| 04 | Choose platform | Binance, Bybit, OKX, cTrader, and the two unresolved platforms. |
| 05 | Binance | API key or Binance Link decision pending; exact instructions need D10/M5. |
| 06–07 | Bybit and OKX | Broker-programme sign-in paths; D10 approval is pending. |
| 08 | cTrader | cTrader sign-in path; D4 approval is pending. |
| 09 | Expired connection | Reconnect before selecting the account in the workspace. |
| 10 | Disconnect | Confirmation and return to the account list. |

## Decisions still required

- D1: TradeLocker and Match-Trader sign-in method.
- D2: Broker section in the PRD and owner sign-off. The current PRD excludes broker connections.
- D3: Legal clearance. The work split says every country switch begins off and no country is cleared for live orders yet.
- M5: Current platform documentation, including Binance credential fields, sign-in details, limits, and demo account behavior.
- D4/D10: cTrader and broker-programme approvals.

The preview's linked accounts are labeled as samples. Buttons that would contact an external platform are disabled because eligibility, provider approval and product sign-off are pending. No credential fields appear in this draft.

## Review points

1. Confirm the page placement within Settings and the connected-account information that Sheyi's connection layer can provide.
2. Confirm whether country eligibility disables the whole page or only the ability to connect and submit orders.
3. Confirm the Binance method with D10 and replace provisional provider copy after M5.
4. Resolve TradeLocker and Match-Trader after D1, then add their final flows.
5. Compare each state at desktop and phone widths in both themes before creating production screens.
