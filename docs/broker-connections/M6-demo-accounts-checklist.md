# M6 — Demo and testnet accounts checklist

**Task:** M6, *Edge broker connections work split*
**Owner:** Mayokun
**Depends on:** M5 (see `M5-platform-api-check.md`)
**Status:** Not started

## Rule for this task

**No keys, secrets or passwords go in the repo.** This file holds only account names, platforms, environments and where the keys live. The keys themselves go in the team password manager. Sheyi copies the ones he needs into `api/.env` on the server, never into a commit.

**Never put a key, secret or passphrase in a chat message, an email or a pull request.** Chat keeps the text forever, it can be forwarded, and a leaked key is hard to take back. Share the password-manager entry with Sheyi instead. He opens the entry and copies the key himself.

Never name a file like `.env`, `keys.txt` or `accounts.csv` in the repo. The CI safety check blocks secrets and `.env` files.

## How to record an account

For each account, fill in this line in the table below:

- **Platform** — Binance, Bybit, OKX, cTrader or TradeLocker.
- **Environment** — Testnet, Demo Trading, Demo or Live. Write "Live" only for a real-money account. No live account is allowed before Helen's end-to-end tests (H4) pass on demo.
- **Account name** — the email or login label. Do not write the password.
- **Products** — Spot, Futures, or both.
- **Key owner** — who holds the key in the password manager.
- **Shared with** — Sheyi (adapter), Helen (tests).
- **Status** — Not created, Created, Key given to Sheyi, Tested.

## Accounts to create

### 1. Binance — Spot Testnet

- Go to [testnet.binance.vision](https://testnet.binance.vision/).
- Log in with **GitHub**. Use a team GitHub account, not a personal one.
- Make a testnet API key with trading on, withdrawals off.
- Base URL: `https://testnet.binance.vision/api`. It has no `/sapi` endpoints.
- Check: the key can place and cancel a spot test order.

### 2. Binance — Futures Demo Trading

- Go to [demo.binance.com](https://demo.binance.com/en/futures) and sign in or make a demo account.
- Make the key in Demo API Management.
- Base URL: `https://demo-fapi.binance.com`. Streams: `wss://demo-fstream.binance.com`.
- Check: the key can place and cancel a USDⓈ-M test order.
- Note: Spot Testnet and Demo Trading use separate keys. One key does not work in both places.

### 3. Bybit — Testnet

- Go to [testnet.bybit.com](https://testnet.bybit.com/app/user/api-management).
- Sign up with email or phone. Some products ask for an identity check.
- Claim test coins once every 24 hours from the Assets page.
- Base URL: `https://api-testnet.bybit.com`.
- Make a key with trade permission, no withdrawal, and bind it to the server IP if the testnet allows it.
- Check: the key can place a spot order and a futures order.
- Note: the docs do not confirm that Bybit OAuth works on Testnet. Write down what happens when you try it. If it fails, say so in the report; it does not block Edge, because the plain key path works.

### 4. OKX — Demo Trading

- Log in to OKX and go to Trade → Demo Trading → Personal Center → Demo Trading API.
- Make a demo key with **Read + Trade**, never Withdraw.
- Send `x-simulated-trading: 1` on REST calls. Base `https://openapi.okx.com`.
- Check: the key can read the balance, place an order and read order history.
- Note: OKX approval as a broker is still needed before any real user connects (see M5, finding 1). The demo account does not need that approval.

### 5. cTrader — Demo account

- Make a cTrader ID, then in cTrader Web open the account bar and choose **Create new trading account**. Pick demo, set the balance, currency and leverage.
- Register the app at [openapi.ctrader.com](https://openapi.ctrader.com/) and wait for Spotware to approve it. This is Daniel's D4 task, so ask him for the app ID.
- Connect to `demo.ctraderapi.com`, port 5035 for Protobuf or 5036 for JSON, over SSL.
- Check: sign in with the cTrader ID, grant the **trading** scope, list the accounts, then place and cancel a demo order.
- Note: the access token lasts about 30 days, and accounts made later need a new grant.

### 6. TradeLocker — Demo account

- Open the [TradeLocker Hub](https://tradelocker.com/hub) and pick a broker or prop firm that offers TradeLocker.
- Register with that firm and ask for TradeLocker demo access. The firm gives the email, password and server.
- Demo API base: `demo.tradelocker.com/backend-api/`.
- Check: get a token with email, password and server, then place and cancel a demo order.
- Note: TradeLocker's free Open Demo Access may not work with the Public API. Use a broker or prop demo. Write down which firm you used.

## Sign-up details to note (no secrets)

Write these down for each account, because they are not secrets and they help support tickets:

- Which email or GitHub account was used.
- Which broker or prop firm, for TradeLocker.
- The demo server name, if the platform gives one.
- The demo balance and currency.
- Any limit you hit, such as "no futures on this demo".

## Accounts table

Fill this in as the accounts are made. The key column holds a label only, for example "PM entry: binance-spot-testnet".

| # | Platform | Environment | Account name | Products | Key label | Key owner | Status |
|---|---|---|---|---|---|---|---|
| 1 | Binance | Spot Testnet | | Spot | | | Not created |
| 2 | Binance | Demo Trading | | Futures | | | Not created |
| 3 | Bybit | Testnet | | Spot + Futures | | | Not created |
| 4 | OKX | Demo Trading | | Spot + Futures | | | Not created |
| 5 | cTrader | Demo | | FX, indices, metals | | | Not created |
| 6 | TradeLocker | Broker or prop demo | | Depends on the firm | | | Not created |

## What Sheyi needs

When an account is ready, do two things.

**1. Share the password-manager entry with Sheyi.** Do not paste the key, secret or passphrase into a chat message, an email or a pull request. Put each key in its own entry, named like `binance-spot-testnet`, and share that entry with him. He opens the entry and copies the value himself.

**2. Send Sheyi a message with the facts that are not secret:**

- The platform and environment.
- The password-manager entry name (not the value).
- The server name, for TradeLocker.
- Any IP rule, such as "the key is bound to this address".

If a key leaks, delete it on the platform and make a new one. Do not send the new key in chat.

Then tell Daniel so he can write the matching step in the test plan (D9).

## Done when

- All six accounts exist and are listed in the table above.
- Each account passes its check.
- Sheyi can place one test order on each platform with the keys he was given.
- Nothing secret is in the repo. Check with `git status` before you commit.
