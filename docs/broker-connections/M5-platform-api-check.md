# M5 — Platform API docs check

**Task:** M5, *Edge broker connections work split*
**Owner:** Mayokun
**Date:** 2026-12-15
**Status:** Done — for Daniel (D1, D9, D10) and Sheyi (S1 to S13) to read

## What this report answers

The work split says: "Check each platform's current API docs: sign-in method, rate limits, test accounts; report anything that changes this plan." This report does that for Binance, Bybit, OKX, cTrader and TradeLocker. It also lists what must change before Sheyi builds each adapter.

The plan states that its platform details come from general knowledge, not current docs. The notes below come from the platform docs on the date above. Platform limits change without notice. Check each platform's live config (for example Binance `exchangeInfo`, Bybit response headers, TradeLocker `/trade/config`) before you hard-code any number.

## Summary — what changes the plan

| # | Finding | Affects | Plan change needed |
|---|---|---|---|
| 1 | OKX's API Agreement (25 Mar 2026) forbids placing orders for third parties without OKX's written approval. | S13, M2, D10 | Do not offer "paste your OKX API key and trade from Edge" before OKX approves Edge as a broker. Apply first. |
| 2 | Bybit OAuth is for **API brokers only**. The flow returns a user API key and secret, not a token you trade with. EU accounts can use third-party apps only as API broker users. OAuth is not available for Brazil and Argentina accounts. | S6, M2, D10 | Bybit sign-in needs broker approval. Keep a plain API key flow as the fallback. |
| 3 | Binance OAuth is offered only to close ecosystem partners. The OMS Toolkit is for order-management partners and needs a KYB check. It is **not needed** to place ordinary orders. | S5, M2, D10 | Binance stays on the API key flow, as planned. Do not wait for a partner route. |
| 4 | Binance Futures no longer tests on the old futures testnet URL. It uses **Demo Trading** (`demo-fapi.binance.com`). Spot still uses `testnet.binance.vision` with a GitHub login. | S5, M6 | Use two separate test environments for Binance. |
| 5 | A Binance production API key needs 2FA on, identity check passed, and a spot deposit made first. | M2, M6 | Put these steps in the Binance connect help text. |
| 6 | OKX needs **Read + Trade** permissions, not trade-only. Reading balances, positions and order history needs Read. Live orders need KYC level 2 or above (from 7 Apr 2026). | S13, M2 | Change the "trade-only" wording to "Read + Trade, never Withdraw". |
| 7 | OKX moved its Global REST host to `openapi.okx.com` (20 May 2026) and retired WebSocket port 8443 (public internet 31 Oct 2026, Colo 16 Nov 2026). | S13, S12 | Use the new host and the port 443 WebSocket URLs. |
| 8 | TradeLocker login is **email + password + server**. The docs show no one-time password step in the API login. No trader consent flow is documented. | D1, S8, M4 | D1 still works: the server sends the password once and keeps only tokens. Add: the refresh token is a long-lived credential, so it needs the same protection as a password. |
| 9 | cTrader has no documented fixed IP rule, but OKX and Binance both reward or require an IP-bound key. OKX keys with Trade permission that are not IP-bound expire after 14 days of no use. | S12 | The fixed IP server (S12) is now a hard need for OKX, and strongly advised for Binance. |
| 10 | Only cTrader documents a clean consent flow (cTrader ID, scopes, account list). Bybit and OKX need partner approval for the same effect. Binance and TradeLocker have none. | M1, M2, M4 | The Connections page must show two kinds of connection: "sign in" (cTrader, and later Bybit/OKX) and "API key" (Binance, TradeLocker). |

## Binance

**Sign-in.** The user makes an API key with trading permission and gives it to Edge. OAuth exists ([Binance Login](https://developers.binance.com/en/docs/products/login/introduction), updated 2026-12-11) but Binance gives it only to close ecosystem partners. The [OMS Toolkit](https://developers.binance.com/en/docs/products/oms/overview) is for order-management partners, with entity (KYB) checks. It is not required for normal order placement.

**Rate limits.** Request weight is counted per IP; order counts are per account.

| Product | Weight | Orders | WebSocket |
|---|---|---|---|
| Spot | 6,000/minute per IP | 50 per 10 s, 160,000/day (published `exchangeInfo` example) | 300 connection attempts per 5 min per IP |
| USDⓈ-M Futures | 2,400/minute per IP | 300 per 10 s, 1,200/minute | 10 incoming messages/s on market streams |

Too many requests gives `429`; a repeated breach gives `418` and an IP ban.

**Test accounts.**
- Spot: [testnet.binance.vision](https://testnet.binance.vision/) — log in with GitHub, make a testnet key, base `https://testnet.binance.vision/api`. No `/sapi` endpoints.
- Futures: [Demo Trading](https://demo.binance.com/en/futures) — make a demo key, base `https://demo-fapi.binance.com`, streams `wss://demo-fstream.binance.com`.
- The two environments use separate credentials. Test funds cannot move between them.

**What breaks the plan.** None of the main assumptions break. The demo environment for futures is new information. Binance.US is a separate service with its own docs and endpoints.

Sources: [Spot REST](https://developers.binance.com/en/docs/products/spot/rest-api) · [Spot testnet](https://developers.binance.com/en/docs/products/spot/testnet/general-info) · [Futures general info](https://developers.binance.com/en/docs/products/derivatives-trading-usds-futures/general-info) · [API key steps, updated 2026-11-06](https://www.binance.com/en/support/faq/detail/360002502072)

## Bybit

**Sign-in.** OAuth is available only to approved **API brokers**. The process: contact `broker_program@bybit.com`, set the redirect URI in the OAuth Admin Portal, then receive `client_id` and `client_secret`. Send the user to the Bybit OAuth page with `scope=openapi`. Exchange the code at `https://api2.bybit.com/oauth/v1/public/access_token`. Then call `/oauth/v1/resource/restrict/openapi` to **get the user's API key and secret**. Trade with the V5 API using those, from the server.

Tokens: access token 24 hours, refresh token 30 days, by the documentation examples.

Regions: EEA accounts use `https://api.bybit.eu`, where third-party apps work only for API broker users. OAuth is not supported for Brazil and Argentina international accounts.

**Rate limits.** Per endpoint, per user, rolling second. The response headers `X-Bapi-Limit`, `X-Bapi-Limit-Status` and `X-Bapi-Limit-Reset-Timestamp` give the live limit. Examples: order create 20/s on spot, 10/s on futures; wallet balance 50/s; execution list 50/s. IP cap: 600 requests per 5 seconds, then `403 access too frequent` — stop and wait 10 minutes.

**Test accounts.** Testnet: `https://api-testnet.bybit.com`, keys at [testnet.bybit.com](https://testnet.bybit.com/app/user/api-management). Sign up by email or phone. Test coins can be claimed once every 24 hours. Some products need identity check. Demo Trading is a different environment from Testnet; both have API access. **The docs do not confirm that OAuth works on Testnet.** Confirm with Bybit before you depend on it.

**What breaks the plan.** The plan puts Bybit sign-in in M2 on the assumption that the broker programme covers it. It does, but approval comes first, and the OAuth result is a key pair, not a token. A plain API key fallback is needed so Edge can be tested before approval.

Sources: [V5 guide](https://bybit-exchange.github.io/docs/v5/guide) · [OAuth guidance](https://bybit-exchange.github.io/docs/v5/broker/api-broker/guidance) · [Rate limits](https://bybit-exchange.github.io/docs/v5/rate-limit) · [Test coins, updated 2026-07-16](https://www.bybit.com/en/help-center/article/How-to-Request-Test-Coins-on-Testnet) · [Demo trading FAQ, updated 2026-10-30](https://www.bybit.com/en/help-center/article/FAQ-Demo-Trading)

## OKX

**Sign-in.** Edge must go through the [OKX Broker Program](https://www.okx.com/broker/home). Two models exist: API broker (user creates a key and binds it to the broker) and OAuth broker (user authorises Edge on OKX; Edge gets a token instead of the user's key). The [OKX API Agreement](https://www.okx.com/help/okx-api-agreement) (25 Mar 2026) forbids running the API as a commercial service or placing orders for third parties without OKX's prior written approval. Broker applications are reviewed, stated as within two days, then a contract and technical onboarding follow.

**Rate limits.** Per user and instrument, shared between REST and WebSocket order calls.

| Operation | Limit |
|---|---|
| Place, amend or cancel one order | 60 per 2 s (30/s) |
| Place, amend or cancel a batch | 300 orders per 2 s, max 20 per request |
| Close position | 20 per 2 s |
| Sub-account total | 1,000 order and amend requests per 2 s |

WebSocket: 3 connection requests per second per IP, 480 login/subscribe requests per connection per hour, 30 connections per channel per sub-account.

**Test accounts.** Demo Trading: Trade → Demo Trading → Personal Center → Demo Trading API → create key. Send `x-simulated-trading: 1` on REST calls. Base `https://openapi.okx.com`, streams `wss://wspap.okx.com/ws/v5/{public,private,business}`. Spot, margin, futures and options are simulated; deposits and withdrawals are not.

**What breaks the plan.** Three things.
1. Approval is a legal gate, not a nice-to-have. The plan already says "OKX's terms forbid orders for others without its approval", and the agreement confirms it.
2. A trade-only key is not enough. Edge must read balances and order history for the gate and the journal, so it needs Read + Trade.
3. Keys with Trade permission that are not bound to an IP expire after 14 days of no use. Bind them to S12's fixed IP.

Sources: [OKX API guide](https://www.okx.com/docs-v5/en) · [Broker guide](https://www.okx.com/docs-v5/broker_en) · [Broker rules, updated 2026-05-06](https://www.okx.com/help/introduction-of-rules-on-okx-brokers) · [Changelog](https://www.okx.com/docs-v5/log_en)

## cTrader

**Sign-in.** A cTrader ID consent flow. The user goes to `https://id.ctrader.com/my/settings/openapi/grantingaccess/` with the app's `client_id`, redirect URI and scope. Edge gets a `code`, which expires after **one minute**, and exchanges it at `https://openapi.ctrader.com/apps/token`. The access token lasts about 30 days. Refresh returns new tokens and invalidates the old ones. Then `ProtoOAApplicationAuthReq`, `ProtoOAGetAccountListByAccessTokenReq`, and `ProtoOAAccountAuthReq` for the chosen account.

Scopes: `accounts` is view-only. `trading` is needed to place orders. Accounts created later are not authorised automatically; the user must grant them again.

**Application.** Sign in at [openapi.ctrader.com](https://openapi.ctrader.com/) with a cTrader ID, add the app and describe it well. Spotware reviews it. The official page gives no time promise; a cTrader forum reply (Aug 2023, updated Mar 2025) says about 24 hours. That is not a promise.

**Rate limits.** 50 requests per second per connection for non-historical calls, 5 per second for historical data. Send a heartbeat at least every 10 seconds. Inactive connections are closed. Use one connection per environment; demo and live cannot share a connection.

**Test accounts.** Demo accounts work with the Open API. Create one in cTrader Web: account bar → Create new trading account. Endpoints: `live.ctraderapi.com` and `demo.ctraderapi.com`, port 5035 for Protobuf and 5036 for JSON, over SSL. Demo expiry is set by the broker.

**What breaks the plan.** Little. The plan already has this as a consent flow. Two notes: the token is a long-running credential (about 30 days), and S12 must run a heartbeat and reconnect loop. No fixed IP rule is documented for cTrader.

Sources: [Register an app](https://help.ctrader.com/open-api/api-application/) · [Authentication](https://help.ctrader.com/open-api/account-authentication/) · [Endpoints](https://help.ctrader.com/open-api/proxies-endpoints/) · [Connection](https://help.ctrader.com/open-api/connection/) · [FAQ](https://help.ctrader.com/open-api/faq/)

## TradeLocker

**Sign-in.** A public REST API, documented at [public-api.tradelocker.com](https://public-api.tradelocker.com/docs/getting-started) (updated 2025-05-22). The token endpoint needs **email, password and server**. It returns an access token, a refresh token and an expiry date. There is **no documented one-time password step** and **no trader consent flow**. The refresh endpoint is `/auth/jwt/refresh` and returns a new pair.

Token lifetimes are not stated as a rule. The example tokens show about 1 hour for access and 7 days for refresh. Treat that as an example, not a promise.

**Access.** Traders and third-party developers use the Public API. Developers who serve many accounts from one IP should join the [Developer Program](https://tradelocker.typeform.com/devprogram) to get a `tl-developer-api-key` with less strict limits. The Brand API is a separate business route through sales.

**Rate limits.** Query `/trade/config` for the limits of the account and routes. The sample config gives 5 order placements per second, 5 order modifications per second, and data limits of 30,000 quote bars and 10,000 order-history rows. Use the live config, not these numbers.

**Test accounts.** The demo environment is `demo.tradelocker.com/backend-api/`, and the docs support it. A broker or prop firm demo comes through the [TradeLocker Hub](https://tradelocker.com/hub): choose the firm, register, then ask for TradeLocker access. TradeLocker also has a free [Open Demo Access](https://support.tradelocker.com/en/articles/15798333-what-is-oda) (ODA), but the docs do not confirm that ODA works with the Public API. Use a broker or prop demo for tests.

**What breaks the plan.** D1 says the server swaps the password for a token and never stores the password. That still works. But the documented login still **sends** the password to TradeLocker, and the refresh token is a bearer credential of up to 7 days. So:
- Store the refresh token encrypted in S1, like an API key.
- Never log the password or the tokens.
- Tell the trader plainly: Edge never stores the password, and asks for it once per connection.

Sources: [Getting started](https://public-api.tradelocker.com/docs/getting-started) · [Token endpoint, updated 2026-03-26](https://public-api.tradelocker.com/reference/getjwttokens) · [Refresh](https://public-api.tradelocker.com/reference/getjwtrefreshtokens) · [Config](https://public-api.tradelocker.com/reference/getconfigusingget) · [Connectivity](https://tradelocker.com/integrate-tradelocker/connectivity) · [New account, updated 2026-07-02](https://support.tradelocker.com/en/articles/13671885-new-account)

## Not verified

- A late-2026 change log for the cTrader Open API. Its pages are dated 2022 to 2023.
- An approval time for cTrader, Bybit, OKX, Binance and TradeLocker. No platform promises one in writing.
- Whether Bybit OAuth works on Testnet.
- Whether TradeLocker ODA accounts work with the Public API.
- Whether either test environment is open in every country. No platform lists testnet access by country.
- A published per-endpoint rate limit for Bybit public market-data routes and for Binance Futures WebSocket connection attempts.

## Next steps for M6

M6 sets up the demo accounts. Take these paths:
1. Binance Spot Testnet by GitHub login, and Binance Demo Trading for futures.
2. Bybit Testnet by email, and a look at whether OAuth works there.
3. OKX Demo Trading API key.
4. A cTrader demo account through cTrader ID.
5. A TradeLocker demo through the Hub with a broker or prop firm.

Write down the account, platform, environment and owner in a demo accounts table, and keep the keys out of the repo.
