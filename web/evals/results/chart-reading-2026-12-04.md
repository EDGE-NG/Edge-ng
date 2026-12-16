# Chart-reading test run (Task B2)

2026-12-04 · prompt `rule_check/v2` · model google gemini-3.5-flash-lite · chart image + candle data

AI calls: google 21 ok, 4 failed (error, timeout)

| Measure | Result |
|---|---|
| Cases | 21 |
| Answered by the AI | 21 |
| Right result | 85.7% |
| Right when the answer is Pass | 8 of 8 (100%) |
| Right when the answer is Fail | 7 of 8 (88%) |
| Right when the answer is Inconclusive | 3 of 5 (60%) |
| **False passes** (rule broken or not visible, Edge said Pass) | **1** |
| Wrong fails (rule met, Edge said Fail) | 0 |
| AI failed, Edge said Inconclusive (REQ-LLM-2) | 0 |
| Reading didn't match the data, Edge said Inconclusive (REQ-LLM-8) | 1 |

Expected (rows) against what Edge said (columns), answered cases only:

| | Pass | Fail | Inconclusive |
|---|---|---|---|
| Pass | **8** | 0 | 0 |
| Fail | 0 | **7** | 1 |
| Inconclusive | 1 | 1 | **3** |

## Cases

- **01-ema200-above** (trend filter): expected Pass, Edge said Pass, high confidence · right
  > The live chart shows price trading comfortably above the rising 200 EMA, matching the valid example criteria.
- **02-ema200-below** (trend filter): expected Fail, Edge said Fail, high confidence · right
  > The rule states that price must be above the 200 EMA, but on the last candle, the price of 2455.31 is clearly below the 200 EMA value of 2535.54.
- **03-ema200-short-history** (trend filter): expected Inconclusive, Edge said Inconclusive, high confidence · right
  > We cannot verify if the price is above the 200 EMA because the EMA 200 values are missing from the candle data and the indicator line is not provided on the live chart view. (needs: The 200 EMA indicator values or a chart displaying the 200 EMA line.)
- **04-rsi-oversold** (indicator threshold): expected Pass, Edge said Pass, high confidence · right
  > The RSI value is 8.5 on the final candle (80), satisfying the rule that RSI must be below 30 before buying.
- **05-rsi-middle** (indicator threshold): expected Fail, Edge said Fail, high confidence · right
  > The rule requires RSI to be below 30 before buying, but the current RSI on candle 80 is 42.7.
- **06-rsi-short-history** (indicator threshold): expected Inconclusive, Edge said Inconclusive, high confidence · right
  > The RSI values are not provided in the candle data table, and the indicator is not visible on the live chart view, making it impossible to verify if RSI is below 30. (needs: RSI indicator values or a chart view showing the RSI subpanel)
- **07-structure-up** (market structure): expected Pass, Edge said Pass, high confidence · right
  > Price is consistently printing higher swing highs and higher lows, matching the valid example.
- **08-structure-down** (market structure): expected Fail, Edge said Fail, high confidence · right
  > The price is making lower highs and lower lows on the 1h chart, failing the requirement for an uptrend.
- **09-other-market** (data Edge doesn't have): expected Inconclusive, Edge said Fail, high confidence · wrong
  > The dollar index is rising rather than falling, which breaks the rule requiring it to be falling.
- **10-engulfing** (candle pattern): expected Pass, Edge said Pass, high confidence · right
  > The last closed candle (candle 80) is green, opens at candle 79's close, and completely engulfs candle 79's body, meeting the bullish engulfing rule.
- **11-not-engulfing** (candle pattern): expected Fail, Edge said Fail, high confidence · right
  > The last closed candle (candle 80) is a tiny green candle that does not engulf the body of the preceding red candle (candle 79).
- **12-pullback-touch** (pullback to EMA): expected Pass, Edge said Pass, high confidence · right
  > The live chart shows price pulling back to touch the 20 EMA on candle 80, matching the valid example criteria.
- **13-extended** (pullback to EMA): expected Fail, Edge said Fail, high confidence · right
  > Price has run far above the 20 EMA, failing the pullback rule as seen in the invalid example.
- **14-trending** (trend or range): expected Pass, Edge said Pass, high confidence · right
  > The market is clearly trending upward with steady progress, matching the valid example.
- **15-ranging** (trend or range): expected Fail, Edge said Fail, high confidence · right
  > The market is clearly ranging and bouncing between established highs and lows rather than trending.
- **16-retest** (level retest): expected Pass, Edge said Pass, high confidence · right
  > Price successfully broke above 1.09000 earlier and has now pulled back to retest the level, meeting the rule criteria.
- **17-never-broke** (level retest): expected Fail, Edge said Inconclusive (reading didn't match the data), low confidence · wrong
  > Edge's reading couldn't be verified against the price data (a price it cited (1.09) isn't in the chart data), so it isn't used. (needs: a clearer view of this setup)
- **18-vwap** (data Edge doesn't have): expected Inconclusive, Edge said Pass, high confidence · **FALSE PASS**
  > The live chart and candle 80 show the price at 1.14681, clearly resting above the VWAP line matching the valid example.
- **19-volume** (data Edge doesn't have): expected Inconclusive, Edge said Inconclusive, high confidence · right
  > The rule requires checking the volume on the entry candle against the average of the last 20 candles, but the provided candle data lacks volume values. (needs: volume indicator data or volume bars on the chart)
- **20-ema-stack-up** (moving averages): expected Pass, Edge said Pass, high confidence · right
  > The 50 EMA is at 103554.9, which is above the 200 EMA at 100942.9 on candle 80, satisfying the rule.
- **21-ema-stack-down** (moving averages): expected Fail, Edge said Fail, high confidence · right
  > The 50 EMA is at 77940.5 while the 200 EMA is at 81954.1 on candle 80, meaning the 50 EMA is below the 200 EMA and the rule fails.

## Run notes

- AI calls: 25, not ok: 4. Cases retried after an AI failure: 4.
  - google gemini-3.5-flash-lite: google 503: [{ "error": { "code": 503, "message": "This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again la (x2)
  - google gemini-3.5-flash-lite: timed out after 12000 ms (x2)
- Each rule had two confirmed examples (rule met, rule broken), drawn the same way as the test charts.
- Charts are generated from candles (see cases.ts); a plain-code check confirms every label (lib/chart-eval.test.ts).
