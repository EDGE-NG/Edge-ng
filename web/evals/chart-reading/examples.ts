/**
 * The trader's confirmed example images for the chart tests (B2, B3), kept in
 * memory instead of the database and storage. A test file replaces
 * @/lib/evidence's activeImages and readFile with `store` (see chart.eval.ts)
 * and calls installDbOne() so the chart check can look up each file.
 */
import { writeFileSync } from "node:fs";
import type { EvidenceImage } from "@/lib/evidence";
import { indicatorsFromRules } from "@/lib/market";
import type { DbOne } from "../setup";
import { EXAMPLE_SEEDS, KINDS, type RuleKind } from "./cases";
import { renderChart } from "./render";

export const store = {
  images: new Map<string, EvidenceImage[]>(), // by item_key
  files: new Map<string, Buffer>(), // by object key
};

/** The chart check reads each example's file: SELECT object_key, mime_type FROM evidence_images WHERE id = ? */
export function installDbOne(): void {
  (globalThis as { __evalDbOne?: DbOne }).__evalDbOne = (text, ...args) =>
    text.includes("FROM evidence_images") && store.files.has(`eval/${args[0]}.png`)
      ? { object_key: `eval/${args[0]}.png`, mime_type: "image/png" }
      : undefined;
}

export const itemKey = (k: RuleKind) => `rule-${KINDS.indexOf(k) + 1}`;
export const indicatorsFor = (k: RuleKind) => indicatorsFromRules([k.rule]);

/** Draw and store one rule's confirmed examples (once per rule). `saveDir`: also write them as PNGs. */
export async function addExamples(k: RuleKind, saveDir?: URL): Promise<void> {
  const key = itemKey(k);
  if (store.images.has(key)) return;
  const list: EvidenceImage[] = [];
  for (const polarity of ["valid", "invalid"] as const) {
    const ex = k.examples[polarity];
    const id = `${key}-${polarity}`;
    const png = await renderChart(ex.make(EXAMPLE_SEEDS[polarity]), indicatorsFor(k), k.market.decimals);
    store.files.set(`eval/${id}.png`, png);
    if (saveDir) writeFileSync(new URL(`example-${id}.png`, saveDir), png);
    list.push({
      id,
      item_key: key,
      polarity,
      status: "confirmed",
      width: null,
      height: null,
      trader_note: null,
      interpretation_text: ex.text,
      reading: null,
      confirmed: true,
      corrected: false,
      created_at: new Date().toISOString(),
    });
  }
  store.images.set(key, list);
}
