/**
 * Quantity ("bulk") pricing, one rule for the PDP, the sticky bar and the
 * discount Function that applies it in cart/checkout:
 *
 *  - Tiers live on the product metafield custom.volume_tiers (JSON), e.g.
 *    [{"min": 6, "pct": 2}, {"min": 10, "pct": 3}].
 *  - The highest tier reached by the quantity of ONE cart line (one variant)
 *    applies to every unit on that line (FTC).
 *  - Unless the product has custom.volume_pool (text): lines of products in
 *    the same pool add up — only products with tiers count — and every line in
 *    the pool gets that tier. ALS: "als" on the sections product (with tiers)
 *    and on the L/T/X/Y connectors (no tiers: same rate, not counted).
 *  - The unit price is rounded to the cent first, then multiplied:
 *    $39.99 at 2% → $39.19 each → 6 × $39.19 = $235.14. The Function takes
 *    the same per-unit amount off each item, so cart and page agree.
 *
 * Mirror: b2b-app/extensions/b2b-pricing/src/cart_lines_discounts_generate_run.js
 * (`bulkRule`) — keep the two in sync.
 */
export type Tier = {min: number; pct: number};

/** custom.volume_tiers → sorted, valid tiers; [] for anything else. */
export function parseTiers(json?: string | null): Tier[] {
  if (!json) return [];
  try {
    const v: unknown = JSON.parse(json);
    if (!Array.isArray(v)) return [];
    return (v as Array<Partial<Record<'min' | 'pct', unknown>> | null>)
      .map((t) => ({min: Number(t?.min), pct: Number(t?.pct)}))
      .filter((t) => Number.isInteger(t.min) && t.min > 1 && t.pct > 0 && t.pct < 100)
      .sort((a, b) => a.min - b.min);
  } catch {
    return [];
  }
}

export function tierFor(qty: number, tiers: Tier[]): Tier | null {
  return [...tiers].reverse().find((t) => qty >= t.min) ?? null;
}

export function nextTier(qty: number, tiers: Tier[]): Tier | null {
  return tiers.find((t) => qty < t.min) ?? null;
}

/** Per-unit price after `pct` off, rounded to the cent. */
export function bulkUnit(list: number, pct: number): number {
  return Math.round(list * (100 - pct)) / 100;
}
