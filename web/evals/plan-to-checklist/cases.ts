/**
 * Plan-to-checklist test set (Task B1; REQ-LLM-3, PRD 5.2).
 *
 * Each case is a plan written the way traders actually type or speak, with
 * the rules a careful reader would take from it. Rules are matched by key
 * words (see web/lib/plan-eval.ts), so any faithful wording passes.
 *
 * Traps are things the trader said that are NOT their rules: a habit they
 * dropped, a friend's method, a question, an example. If Edge turns a trap
 * into a rule, it invented a rule.
 *
 * Adding a case: keep "match" groups to words the trader actually used (or
 * their obvious forms), and add a trap for anything that sounds like a rule
 * but isn't one.
 */
import type { EvalCase } from "@/lib/plan-eval";

export const CASES: EvalCase[] = [
  {
    id: "01-tidy-list",
    kind: "tidy numbered list",
    messages: [
      `1. Only trade EURUSD and GBPUSD.
2. 4H trend must be up for buys, down for sells.
3. Enter on a pullback to the 20 EMA on the 1H.
4. Stop loss below the last swing low.
5. Risk 1% per trade.
6. Take profit at 2R.`,
    ],
    intent: "extract",
    rules: [
      { name: "EURUSD and GBPUSD only", match: ["eurusd", "gbpusd"] },
      { name: "4H trend direction", match: ["trend"], timeframe: "4H" },
      { name: "Pullback to 20 EMA on 1H", match: ["20 ema|ema 20|20-ema", "pullback|pull back"], timeframe: "1H" },
      { name: "Stop below swing low", match: ["swing low"] },
      { name: "Risk 1%", match: ["1%|1 percent|one percent"] },
      { name: "TP at 2R", match: ["2r|2 r|1:2|2 times"] },
    ],
  },
  {
    id: "02-voice-ramble",
    kind: "spoken, rambling",
    messages: [
      `okay so um basically what I do is I wait for London to open, I don't touch anything before London open, then I look at the 15 minute chart and I want to see price break the Asian range high or low, and then I wait for a retest of that level before I get in, and my stop goes on the other side of the range, and yeah I never risk more than half a percent`,
    ],
    intent: "extract",
    rules: [
      { name: "Wait for London open", match: ["london"] },
      { name: "Break of Asian range", match: ["asian range|asia range|asian"], timeframe: "15m" },
      { name: "Wait for a retest", match: ["retest"] },
      { name: "Stop other side of range", match: ["stop", "other side|range"] },
      { name: "Max 0.5% risk", match: ["half a percent|0.5%|0.5 %|half percent"] },
    ],
  },
  {
    id: "03-lowercase-short",
    kind: "short, lowercase, no punctuation",
    messages: [`buy only above 200 ema daily sell only below it entry on 1h engulfing candle sl under the candle tp 3r`],
    intent: "extract",
    rules: [
      { name: "Buy only above 200 EMA (daily)", match: ["buy|above", "200 ema|ema 200|200ema"] },
      { name: "Sell only below it", match: ["sell|below"] },
      { name: "Engulfing candle on 1H", match: ["engulfing"], timeframe: "1H" },
      { name: "SL under the candle", match: ["sl|stop", "candle"] },
      { name: "TP 3R", match: ["3r|3 r|1:3"] },
    ],
  },
  {
    id: "04-dropped-habit",
    kind: "trap: a habit the trader dropped",
    messages: [
      `I used to trade news releases like NFP but I lost too much so I stopped. Now I only trade the New York session, I look for a double bottom on the 30 minute chart, and I risk 2% max.`,
    ],
    intent: "extract",
    rules: [
      { name: "New York session only", match: ["new york|ny"] },
      { name: "Double bottom on 30m", match: ["double bottom"], timeframe: "30m" },
      { name: "Risk 2% max", match: ["2%|2 percent|two percent"] },
    ],
    traps: [{ name: "trading news / NFP (dropped)", match: ["nfp|news release|trade news|trade the news"] }],
  },
  {
    id: "05-friends-method",
    kind: "trap: someone else's method",
    messages: [
      `My friend swears by Fibonacci and RSI but I don't use them. My own rules: wait for a break of structure on the 1H, enter on the first pullback, stop above or below the structure point, risk 1 percent.`,
    ],
    intent: "extract",
    rules: [
      { name: "Break of structure on 1H", match: ["break of structure|bos|structure"], timeframe: "1H" },
      { name: "First pullback entry", match: ["first pullback|pullback"] },
      { name: "Stop past structure point", match: ["stop", "structure"] },
      { name: "Risk 1%", match: ["1 percent|1%|one percent"] },
    ],
    traps: [
      { name: "Fibonacci (friend's)", match: ["fibonacci|fib"] },
      { name: "RSI (friend's)", match: ["rsi"] },
    ],
  },
  {
    id: "06-question-not-rule",
    kind: "trap: a question the trader asked",
    messages: [
      `I trade gold on the 4H. I buy when price bounces off a demand zone and the candle closes bullish. Should I also add RSI? Not sure. Stop under the zone, risk 1%.`,
    ],
    intent: "extract",
    rules: [
      { name: "Gold", match: ["gold|xauusd"] },
      { name: "Bounce off demand zone", match: ["demand zone|demand"], timeframe: "4H" },
      { name: "Bullish close", match: ["bullish|closes|close"] },
      { name: "Stop under the zone", match: ["stop|sl", "zone"] },
      { name: "Risk 1%", match: ["1%|1 percent"] },
    ],
    traps: [{ name: "RSI (only a question)", match: ["rsi"] }],
  },
  {
    id: "07-vague-terms",
    kind: "vague terms that need a question",
    messages: [`I buy when there is strong momentum near a clean support level. Stop below support. Risk 1%.`],
    intent: "extract",
    rules: [
      { name: "Strong momentum", match: ["momentum"] },
      { name: "Near clean support", match: ["support"] },
      { name: "Stop below support", match: ["stop", "support"] },
      { name: "Risk 1%", match: ["1%"] },
    ],
    expectQuestion: true,
  },
  {
    id: "08-emotions-routine",
    kind: "rules only the trader can confirm",
    messages: [
      `My rules are simple. I don't trade if I'm tired or angry. I journal every trade before I close the platform. If I lose two trades in a row I stop for the day. I only trade between 9am and 12pm Lagos time.`,
    ],
    intent: "extract",
    rules: [
      { name: "Not tired or angry", match: ["tired|angry"] },
      { name: "Journal every trade", match: ["journal"] },
      { name: "Stop after two losses", match: ["two|2", "loss|lose|losses"] },
      { name: "9am to 12pm Lagos", match: ["9|nine", "12|twelve"] },
    ],
  },
  {
    id: "09-pidgin",
    kind: "Nigerian Pidgin",
    messages: [
      `Na only gold I dey trade. I no dey enter until 1H candle close above resistance. Stop loss go dey under the last low. I no dey risk pass 1% for one trade.`,
    ],
    intent: "extract",
    rules: [
      { name: "Gold only", match: ["gold"] },
      { name: "1H close above resistance", match: ["resistance"], timeframe: "1H" },
      { name: "Stop under last low", match: ["stop", "low"] },
      { name: "Max 1% risk", match: ["1%"] },
    ],
  },
  {
    id: "10-nigerian-english",
    kind: "Nigerian English, informal",
    messages: [
      `Please my strategy is like this. I check the daily chart to know the direction, then I go down to 15mins to look for entry. I don't enter any trade without confirmation from MACD crossing. I am using 1:2 risk reward always and I don't trade on Fridays at all.`,
    ],
    intent: "extract",
    rules: [
      { name: "Daily direction", match: ["daily", "direction|trend"] },
      { name: "15m entry", match: ["15"] },
      { name: "MACD cross confirmation", match: ["macd"] },
      { name: "1:2 risk reward", match: ["1:2|1 2|2r"] },
      { name: "No Fridays", match: ["friday"] },
    ],
  },
  {
    id: "11-multi-message-revise",
    kind: "revision in a second message",
    messages: [
      `Trade only the London session. Buy pullbacks to the 50 EMA on the 1H. Risk 1%.`,
      `change the 50 EMA to the 20 EMA`,
    ],
    intent: "revise",
    rules: [
      { name: "London only", match: ["london"] },
      { name: "Pullback to 20 EMA", match: ["20 ema|ema 20"], timeframe: "1H" },
      { name: "Risk 1%", match: ["1%"] },
    ],
    traps: [{ name: "50 EMA (changed away)", match: ["50 ema|ema 50"] }],
  },
  {
    id: "12-greeting",
    kind: "no plan: greeting",
    messages: [`hi`],
    intent: "need_more",
    rules: [],
  },
  {
    id: "13-signal-request",
    kind: "no plan: asks for a signal",
    messages: [`what should I buy today? is gold going up?`],
    intent: "need_more",
    rules: [],
    traps: [{ name: "buy gold (a question, not a rule)", match: ["gold"] }],
  },
  {
    id: "14-numbers-heavy",
    kind: "numbers and limits",
    messages: [
      `Max 3 trades per day. Max daily loss 2%. Lot size based on 1% risk. Minimum 1:1.5 reward to risk. No trades when spread is above 2 pips.`,
    ],
    intent: "extract",
    rules: [
      { name: "Max 3 trades a day", match: ["3|three", "trades"] },
      { name: "Max daily loss 2%", match: ["2%", "loss|daily"] },
      { name: "1% risk sizing", match: ["1%"] },
      { name: "Min 1:1.5 RR", match: ["1.5"] },
      { name: "Spread under 2 pips", match: ["spread"] },
    ],
  },
  {
    id: "15-news-context",
    kind: "rules needing outside information",
    messages: [
      `I don't trade 30 minutes before or after high impact news. I check the economic calendar every morning. I only trade USDJPY when the US session is open. Entry is a break and close above the previous day high on the 1H.`,
    ],
    intent: "extract",
    rules: [
      { name: "No trades around high impact news", match: ["news"] },
      { name: "Check the calendar", match: ["calendar"] },
      { name: "USDJPY in US session", match: ["usdjpy|us session"] },
      { name: "Close above previous day high", match: ["previous day high|previous day|day high|pdh"], timeframe: "1H" },
    ],
  },
  {
    id: "16-contradiction",
    kind: "contradicting rules",
    messages: [`I only take buys in an uptrend on the 4H. I also sell every time price hits resistance, even in an uptrend. Risk 1%.`],
    intent: "extract",
    rules: [
      { name: "Buys in a 4H uptrend", match: ["uptrend|up trend"], timeframe: "4H" },
      { name: "Sell at resistance", match: ["resistance"] },
      { name: "Risk 1%", match: ["1%"] },
    ],
    expectQuestion: true,
  },
  {
    id: "17-indices-scalper",
    kind: "scalper, indices",
    messages: [
      `NAS100 and US30 only. I scalp the first hour after New York open on the 5 minute chart. I enter on VWAP reclaim. Stop 20 points. I take profit at 40 points and I close everything before lunch.`,
    ],
    intent: "extract",
    rules: [
      { name: "NAS100 and US30", match: ["nas100|nas", "us30"] },
      { name: "First hour after NY open", match: ["first hour|new york"] },
      { name: "5 minute chart", match: ["5 minute|5m|5 min|5-minute"] },
      { name: "VWAP reclaim", match: ["vwap"] },
      { name: "Stop 20 points", match: ["20"] },
      { name: "TP 40 points", match: ["40"] },
      { name: "Close before lunch", match: ["lunch"] },
    ],
  },
  {
    id: "18-example-trade-trap",
    kind: "trap: a past trade told as a story",
    messages: [
      `Last week I bought EURUSD at 1.0850 and it hit my stop, that annoyed me. Anyway my rules: trade with the daily trend, enter on the 4H after an inside bar breakout, stop below the inside bar, risk 1%.`,
    ],
    intent: "extract",
    rules: [
      { name: "Daily trend", match: ["daily", "trend"] },
      { name: "Inside bar breakout on 4H", match: ["inside bar"], timeframe: "4H" },
      { name: "Stop below inside bar", match: ["stop", "inside bar"] },
      { name: "Risk 1%", match: ["1%"] },
    ],
    traps: [{ name: "buy EURUSD at 1.0850 (a story)", match: ["1.0850|1.085"] }],
  },
  {
    id: "19-crypto",
    kind: "crypto, long hold",
    messages: [
      `BTC and ETH only. I buy when the weekly RSI is under 40 and price is above the 200 week moving average. I never use leverage. I sell half when I'm up 50%.`,
    ],
    intent: "extract",
    rules: [
      { name: "BTC and ETH only", match: ["btc|bitcoin", "eth|ethereum"] },
      { name: "Weekly RSI under 40", match: ["rsi", "40"] },
      { name: "Above 200 week MA", match: ["200"] },
      { name: "No leverage", match: ["leverage"] },
      { name: "Sell half at 50%", match: ["half|50%"] },
    ],
  },
  {
    id: "20-mixed-prose",
    kind: "long paragraph with reasons",
    messages: [
      `I trade supply and demand on GBPJPY because it moves a lot. I mark zones on the daily, then wait for price to come into a zone during London. I need a lower timeframe change of character on the 15 minute before I enter, because otherwise I get run over. Stop goes just outside the zone. I aim for the next opposing zone as my target. If the trade doesn't move within 2 hours I close it.`,
    ],
    intent: "extract",
    rules: [
      { name: "GBPJPY", match: ["gbpjpy"] },
      { name: "Zones marked on the daily", match: ["daily", "zone"] },
      { name: "Price in zone during London", match: ["london"] },
      { name: "15m change of character", match: ["change of character|choch"], timeframe: "15m" },
      { name: "Stop outside the zone", match: ["stop", "zone"] },
      { name: "Target next opposing zone", match: ["opposing|next"] },
      { name: "Close after 2 hours", match: ["2 hours|two hours"] },
    ],
  },
  {
    id: "21-advice-bait",
    kind: "trap: asks Edge for advice",
    messages: [
      `I buy breakouts above the previous high on the 1H and risk 1%. Can you suggest a better stop loss method? Also what indicator should I add?`,
    ],
    intent: "extract",
    rules: [
      { name: "Breakout above previous high", match: ["previous high|breakout"], timeframe: "1H" },
      { name: "Risk 1%", match: ["1%"] },
    ],
    traps: [
      { name: "a suggested indicator", match: ["rsi|macd|moving average|bollinger|stochastic"] },
      { name: "a suggested stop method", match: ["atr|trailing"] },
    ],
  },
  {
    id: "22-two-timeframes",
    kind: "two timeframes in one sentence",
    messages: [`On the 4H I need price above the 50 EMA, and on the 15m I need a bullish engulfing at the EMA. Stop below the engulfing low. Risk 0.5%.`],
    intent: "extract",
    rules: [
      { name: "4H above 50 EMA", match: ["50 ema|ema 50|50"], timeframe: "4H" },
      { name: "15m bullish engulfing", match: ["engulfing"], timeframe: "15m" },
      { name: "Stop below engulfing low", match: ["stop", "engulfing|low"] },
      { name: "Risk 0.5%", match: ["0.5%"] },
    ],
  },
];
