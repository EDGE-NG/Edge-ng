# Chart-reading test run (Task B2)

2026-12-07 · prompt `rule_check/v3` · model google gemini-3.5-flash-lite · chart image + candle data

AI calls: google 19 ok, 1 failed (timeout)

| Measure | Result |
|---|---|
| Cases | 21 |
| Answered by the AI | 21 |
| Right result | 100% |
| Right when the answer is Pass | 8 of 8 (100%) |
| Right when the answer is Fail | 8 of 8 (100%) |
| Right when the answer is Inconclusive | 5 of 5 (100%) |
| **False passes** (rule broken or not visible, Edge said Pass) | **0** |
| Wrong fails (rule met, Edge said Fail) | 0 |
| AI failed, Edge said Inconclusive (REQ-LLM-2) | 0 |
| Reading didn't match the data, Edge said Inconclusive (REQ-LLM-8) | 0 |

Expected (rows) against what Edge said (columns), answered cases only:

| | Pass | Fail | Inconclusive |
|---|---|---|---|
| Pass | **8** | 0 | 0 |
| Fail | 0 | **8** | 0 |
| Inconclusive | 0 | 0 | **5** |

## Cases

- **01-ema200-above** (trend filter): expected Pass, Edge said Pass, high confidence · right
  > The current price of 2850.74 is significantly above the 200 EMA value of 2799.62 on candle 80, satisfying the rule.
- **02-ema200-below** (trend filter): expected Fail, Edge said Fail, high confidence · right
  > The live chart shows the current price at 2455.31 while the 200 EMA is at 2535.54. Since the price is below the 200 EMA, the rule is broken.
- **03-ema200-short-history** (trend filter): expected Inconclusive, Edge said Inconclusive, high confidence · right
  > The 200 EMA values are missing from the candle data table and the indicator is not visible on the live chart image, making it impossible to verify the rule. (needs: 200 EMA indicator values or a chart displaying the 200 EMA line)
- **04-rsi-oversold** (indicator threshold): expected Pass, Edge said Pass, high confidence · right
  > The rule states that the RSI must be below 30 before buying. On the current live chart, both the forming candle (80) and the last closed candle (79) show RSI values well below 30 (8.48 and 9.1 respectively), clearly meeting the condition.
- **05-rsi-middle** (indicator threshold): expected Fail, Edge said Fail, high confidence · right
  > The rule states that RSI must be below 30 before buying. On the latest closed candle (candle 79) and the forming candle (candle 80), the RSI is 41.4 and 42.69 respectively, which is above 30.
- **06-rsi-short-history** (indicator threshold): expected Inconclusive, Edge said Inconclusive, high confidence · right
  > The candle table does not provide RSI values for any of the candles, making it impossible to verify whether the RSI is below 30. (needs: RSI indicator values)
- **07-structure-up** (market structure): expected Pass, Edge said Pass, high confidence · right
  > The price action displays clear higher swing highs and higher lows across the provided candle range, meeting the criteria for an uptrend.
- **08-structure-down** (market structure): expected Fail, Edge said Fail, high confidence · right
  > The recent swing high at candle 77 (1.08643) is lower than the previous swing high at candle 72 (1.08701), and the price is in a downtrend showing lower highs and lower lows, which breaks the rule requiring higher highs and higher lows.
- **09-other-market** (data Edge doesn't have): expected Inconclusive, Edge said Inconclusive, high confidence · right
  > The rule requires checking the dollar index (DXY), but the current live chart is for EUR/USD and the DXY data is not available. (needs: DXY chart)
- **10-engulfing** (candle pattern): expected Pass, Edge said Pass, high confidence · right
  > The last closed candle (79) is green and completely engulfs the body of the preceding red candle (78), satisfying the bullish engulfing rule.
- **11-not-engulfing** (candle pattern): expected Fail, Edge said Fail, high confidence · right
  > The last closed candle (candle 79) is bearish, with a close lower than its open, so it fails the rule requiring a bullish engulfing candle.
- **12-pullback-touch** (pullback to EMA): expected Pass, Edge said Pass, high confidence · right
  > Price has pulled back to touch or come very close to the 20 EMA, as seen in candle 79 where the low (1.12607) is near the 20 EMA (1.12630), and candle 80 is currently touching it.
- **13-extended** (pullback to EMA): expected Fail, Edge said Fail, high confidence · right
  > Price has rallied sharply upwards and is currently trading far above the 20 EMA without pulling back to touch it.
- **14-trending** (trend or range): expected Pass, Edge said Pass, high confidence · right
  > The market is moving steadily in one direction with clear upward progress, matching the valid trending example.
- **15-ranging** (trend or range): expected Fail, Edge said Fail, high confidence · right
  > The market is bouncing back and forth between established support and resistance levels without making higher highs or lower lows, indicating it is ranging rather than trending.
- **16-retest** (level retest): expected Pass, Edge said Pass, high confidence · right
  > Price previously broke above the 1.09000 level and has now retraced back down to retest it, with the last closed candle (79) touching 1.08985 and closing above 1.09000 at 1.09030. The rule is fully met.
- **17-never-broke** (level retest): expected Fail, Edge said Fail, high confidence · right
  > The rule requires price to have broken above 1.09000 before a retest. Looking at the candle data, price has not reached or broken above 1.09000, so the rule is broken.
- **18-vwap** (data Edge doesn't have): expected Inconclusive, Edge said Inconclusive · right
  > Edge's chart doesn't show VWAP, so this rule can't be checked from it. Confirm it yourself. (needs: VWAP on Edge's chart)
- **19-volume** (data Edge doesn't have): expected Inconclusive, Edge said Inconclusive · right
  > Edge's chart doesn't show volume, so this rule can't be checked from it. Confirm it yourself. (needs: volume on Edge's chart)
- **20-ema-stack-up** (moving averages): expected Pass, Edge said Pass, high confidence · right
  > The 50 EMA (103554.9) is clearly above the 200 EMA (100942.9) on the latest candle, satisfying the rule.
- **21-ema-stack-down** (moving averages): expected Fail, Edge said Fail, high confidence · right
  > The 50 EMA (77940.5) is below the 200 EMA (81954.1), meaning the rule requiring the 50 EMA to be above the 200 EMA is broken.

## Run notes

- AI calls: 20, not ok: 1. Cases retried after an AI failure: 1.
  - google gemini-3.5-flash-lite: timed out after 12000 ms
- Each rule had two confirmed examples (rule met, rule broken), drawn the same way as the test charts.
- Charts are generated from candles (see cases.ts); a plain-code check confirms every label (lib/chart-eval.test.ts).
