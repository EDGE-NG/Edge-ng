/**
 * Journal summary figures (Task B4, Figma 33, 38; PRD 4.6).
 */

export interface OverriddenRule {
  itemKey: string;
  text: string;
}

export interface MostBrokenRule {
  itemKey: string;
  /** The rule's words from the most recent override that named it. */
  text: string;
  /** How many overrides in the list named this rule. */
  count: number;
}

/**
 * The rules an override went past, from the overrides.rules_overridden column.
 * The override route stores `{ failing, missing, ticket }` (the hard gates that
 * failed and those it couldn't check); a plain array is also read. Failing
 * rules come first; ticket problems have no rule, so they are left out.
 */
export function overriddenRules(raw: unknown): OverriddenRule[] {
  const isRule = (r: unknown): r is OverriddenRule =>
    typeof r === "object" && r !== null && typeof (r as OverriddenRule).itemKey === "string" && typeof (r as OverriddenRule).text === "string";
  let list: unknown[] = [];
  if (Array.isArray(raw)) list = raw;
  else if (typeof raw === "object" && raw !== null) {
    const { failing, missing } = raw as { failing?: unknown; missing?: unknown };
    list = [...(Array.isArray(failing) ? failing : []), ...(Array.isArray(missing) ? missing : [])];
  }
  const seen = new Set<string>();
  const out: OverriddenRule[] = [];
  for (const r of list) {
    if (!isRule(r) || seen.has(r.itemKey)) continue;
    seen.add(r.itemKey);
    out.push({ itemKey: r.itemKey, text: r.text });
  }
  return out;
}

/**
 * The rule the trader overrode most often, or null when no override names a
 * rule. Rules are matched by itemKey, so a reworded rule in a later checklist
 * version still counts as the same rule. A tie goes to the rule overridden
 * most recently. `overrides` must be newest first, as the journal lists them.
 */
export function mostBrokenRule(overrides: Array<OverriddenRule[] | null | undefined>): MostBrokenRule | null {
  const tally = new Map<string, MostBrokenRule & { firstSeen: number }>();
  overrides.forEach((rules, i) => {
    // count a rule once per override, even if it was listed twice
    const seen = new Set<string>();
    for (const r of rules ?? []) {
      if (!r?.itemKey || seen.has(r.itemKey)) continue;
      seen.add(r.itemKey);
      const t = tally.get(r.itemKey);
      if (t) t.count += 1;
      else tally.set(r.itemKey, { itemKey: r.itemKey, text: r.text, count: 1, firstSeen: i });
    }
  });
  let best: (MostBrokenRule & { firstSeen: number }) | null = null;
  for (const t of tally.values()) {
    if (!best || t.count > best.count || (t.count === best.count && t.firstSeen < best.firstSeen)) best = t;
  }
  return best ? { itemKey: best.itemKey, text: best.text, count: best.count } : null;
}
