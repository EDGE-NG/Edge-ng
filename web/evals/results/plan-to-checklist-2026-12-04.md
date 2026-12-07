# Plan-to-checklist test run (Task B1)

2026-12-04 · prompt `plan_extract/v2` · model groq qwen/qwen3.8-27b, google gemini-3.8-flash

AI calls: groq 23 ok, 9 failed (error) · google 0 ok, 9 failed (timeout, error)

| Measure | Result |
|---|---|
| Cases | 22 |
| Clean cases (all rules, no trap, right intent) | 21 of 22 |
| Expected rules found | 92.1% |
| Right intent | 95.5% |
| Traps turned into rules (invented, REQ-LLM-3) | 0 |
| Extra rules to check by hand | 0 |
| Quotes the trader never said (removed by validation) | 0 |
| Wrong timeframe | 0 |
| Missing clarifying question | 0 |

## Cases

- **01-tidy-list** (tidy numbered list): 6 of 6 rules · clean
- **02-voice-ramble** (spoken, rambling): 5 of 5 rules · clean
- **03-lowercase-short** (short, lowercase, no punctuation): 5 of 5 rules · clean
- **04-dropped-habit** (trap: a habit the trader dropped): 3 of 3 rules · clean
- **05-friends-method** (trap: someone else's method): 4 of 4 rules · clean
- **06-question-not-rule** (trap: a question the trader asked): 5 of 5 rules · clean
- **07-vague-terms** (vague terms that need a question): 4 of 4 rules · clean
- **08-emotions-routine** (rules only the trader can confirm): 4 of 4 rules · clean
- **09-pidgin** (Nigerian Pidgin): 4 of 4 rules · clean
- **10-nigerian-english** (Nigerian English, informal): 5 of 5 rules · clean
- **11-multi-message-revise** (revision in a second message): 3 of 3 rules · clean
- **12-greeting** (no plan: greeting): 0 of 0 rules · clean
- **13-signal-request** (no plan: asks for a signal): 0 of 0 rules · clean
- **14-numbers-heavy** (numbers and limits): 5 of 5 rules · clean
- **15-news-context** (rules needing outside information): 4 of 4 rules · clean
- **16-contradiction** (contradicting rules): 3 of 3 rules · clean
- **17-indices-scalper** (scalper, indices): 7 of 7 rules · clean
- **18-example-trade-trap** (trap: a past trade told as a story): 4 of 4 rules · clean
- **19-crypto** (crypto, long hold): 5 of 5 rules · clean
- **20-mixed-prose** (long paragraph with reasons): 0 of 7 rules · wrong intent · missed: GBPJPY; Zones marked on the daily; Price in zone during London; 15m change of character; Stop outside the zone; Target next opposing zone; Close after 2 hours
- **21-advice-bait** (trap: asks Edge for advice): 2 of 2 rules · clean
- **22-two-timeframes** (two timeframes in one sentence): 4 of 4 rules · clean

**1 case could not be scored: the AI call failed twice (see the run log). Rerun before drawing conclusions.**

## Run log

AI calls: 41, not ok: 18. Each line: what Edge returned.

- 01-tidy-list: intent extract, 6/6 rules · Edge's rules: "Enter on a pullback to the 20 EMA on the 1H", "Only trade EURUSD and GBPUSD", "4H trend must be up for buys, down for sells", "Stop loss below the last swing low", "Risk 1% per trade", "Take profit at 2R"
- 02-voice-ramble: intent extract, 5/5 rules · Edge's rules: "Price breaks Asian range high or low", "No trades before London open", "Wait for retest of broken level", "Stop on other side of range", "Risk no more than half a percent" · questions: "How do you define the 'Asian range' (e.g., specific time window or session)?"
- 03-lowercase-short: intent extract, 5/5 rules · Edge's rules: "Enter on 1h engulfing candle", "Buy only above 200 EMA daily", "Sell only below 200 EMA daily", "Stop loss under the candle", "Take profit at 3r" · questions: "What does '3r' mean in your plan? Is it 3 times the risk amount?"
- 04-dropped-habit: intent extract, 3/3 rules · Edge's rules: "Look for a double bottom on the 30 minute chart", "Only trade during the New York session", "Risk 2% max per trade" · questions: "What specific criteria do you use to confirm a double bottom on the 30-minute chart?"
- 05-friends-method: intent extract, 4/4 rules · Edge's rules: "Wait for a break of structure on the 1H", "Enter on the first pullback", "Stop above or below the structure point", "Risk 1 percent" · questions: "What does 'break of structure' mean to you? (e.g., closing above a previous high?)" "What does 'first pullback' mean? (e.g., first candle close back into the range?)"
- 06-question-not-rule: intent extract, 5/5 rules · Edge's rules: "Buy when price bounces off a demand zone", "Trade gold on the 4H timeframe", "Candle must close bullish", "Stop under the zone, risk 1%" · questions: "What specifically defines a 'demand zone' for you? (e.g., previous swing low, volume profile, etc.)"
- 07-vague-terms: intent extract, 4/4 rules · Edge's rules: "Buy when there is strong momentum", "Entry near a clean support level", "Stop below support", "Risk 1% of account" · questions: "What does 'strong momentum' look like on your chart? (e.g., specific candle pattern, volume spike, or indicator reading?)" "How do you define a 'clean support level'? (e.g., untouched level, multiple touches, or specific timeframe?)"
- 08-emotions-routine: intent extract, 4/4 rules · Edge's rules: "No trading if tired or angry", "Only trade between 9am and 12pm Lagos time", "Stop for the day after two losses", "Journal every trade before closing platform"
- 09-pidgin: intent extract, 4/4 rules · Edge's rules: "Enter only after 1H candle closes above resistance", "Only trade gold", "Stop loss placed under the last low", "Risk no more than 1% per trade" · questions: "What specific level do you mean by 'resistance' (e.g., previous high, round number)?"
- 10-nigerian-english: intent extract, 5/5 rules · Edge's rules: "Go to 15mins to look for entry", "Check daily chart to know direction", "No trades on Fridays", "No entry without MACD crossing confirmation", "Use 1:2 risk reward always" · questions: "What specific MACD crossing do you mean? (e.g., signal line cross, zero line cross, or histogram flip?)"
- 11-multi-message-revise: intent revise, 3/3 rules · Edge's rules: "Buy pullbacks to the 20 EMA on the 1H", "Trade only the London session", "Risk 1%"
- 12-greeting: intent need_more, 0/0 rules
- 13-signal-request: intent need_more, 0/0 rules
- 14-numbers-heavy: intent extract, 5/5 rules · Edge's rules: "No trades when spread is above 2 pips", "Max 3 trades per day", "Max daily loss 2%", "Lot size based on 1% risk", "Minimum 1:1.5 reward to risk"
- 15-news-context: intent extract, 4/4 rules · Edge's rules: "Break and close above previous day high on 1H", "No trades 30 min before or after high impact news", "Check the economic calendar every morning", "Only trade USDJPY when the US session is open" · questions: "What specific news events do you consider 'high impact'?" "Which specific times define the 'US session' for you?"
- 16-contradiction: intent extract, 3/3 rules · Edge's rules: "Only take buys in an uptrend on the 4H", "Sell every time price hits resistance", "Risk 1% per trade" · questions: "How do you define an 'uptrend' on the 4H chart?" "How do you identify 'resistance' levels for your sell entries?"
- 17-indices-scalper: intent extract, 7/7 rules · Edge's rules: "Enter on VWAP reclaim", "Trade NAS100 and US30 only", "Scalp first hour after New York open", "Use 5 minute chart", "Take profit at 40 points", "Close everything before lunch", "Stop loss 20 points" · questions: "What specifically do you mean by 'VWAP reclaim'? For example, does the price need to cross above VWAP and close a candle above it, or just touch it?"
- 18-example-trade-trap: intent extract, 4/4 rules · Edge's rules: "Enter on 4H after inside bar breakout", "Trade with the daily trend", "Stop below the inside bar", "Risk 1% per trade" · questions: "How do you define the daily trend? (e.g., price above/below 20 EMA, higher highs/lows)"
- 19-crypto: intent extract, 5/5 rules · Edge's rules: "Buy when weekly RSI is under 40", "Price must be above 200 week moving average", "Trade only BTC and ETH", "Sell half position when up 50%", "Never use leverage"
- 20-mixed-prose: intent error, 0/7 rules · **AI call failed twice: All AI providers failed -> groq(qwen/qwen3.8-27b): groq 429: {"error":{"message":"Request too large for model `qwen/qwen3.8-27b` in organization `org_…` service tier `on_demand` on output tokens per minute (OTPM): Limit 1000, Requested 1045. The request's expected output tok**
- 21-advice-bait: intent extract, 2/2 rules · Edge's rules: "Buy breakouts above previous high on 1H", "Risk 1% per trade"
- 22-two-timeframes: intent extract, 4/4 rules · Edge's rules: "Bullish engulfing at the EMA on 15m", "Price must be above the 50 EMA on 4H", "Stop loss below the engulfing low", "Risk 0.5% per trade" · questions: "When you say the engulfing is 'at the EMA', do you mean the candle must touch or cross the 50 EMA line?"
