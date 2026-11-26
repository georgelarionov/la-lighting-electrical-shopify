import {
  DiscountClass,
  ProductDiscountSelectionStrategy,
} from '../generated/api';

/**
 * @typedef {import("../generated/api").CartInput} RunInput
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
 */

/**
 * B2B pricing. Three knobs, all edited by the merchant in admin:
 *
 *  - Shop metafield custom.b2b_groups (JSON): {"contractor": 25} — group →
 *    percent off everything.
 *  - Customer: custom.b2b_group (a key from that JSON) and/or
 *    custom.b2b_discount (this customer's own percent; beats the group's).
 *  - Variant metafield custom.b2b_prices (JSON): per group key or per
 *    customer ID (the number in the admin URL), a fixed price (number) or a
 *    percent off (string ending in %); beats both percents:
 *    {"contractor": 12.5, "wholesale": "30%", "9588593000471": 11}
 *
 * Plus bulk tiers for everyone (product metafield custom.volume_tiers): the
 * highest tier one line's quantity reaches takes a per-unit amount off.
 * Products that share custom.volume_pool (ALS: sections + connectors) reach
 * it together: lines of pooled products with tiers add up, and every line in
 * the pool gets that tier (connectors ride along without counting). A line
 * gets one discount — the B2B rule or the tier, whichever saves more.
 *
 * The storefront previews the same rules (app/lib/b2b.tsx `b2bRule`,
 * app/lib/bulk.ts) — keep them in sync.
 *
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  if (
    !input.cart.lines.length ||
    !input.discount.discountClasses.includes(DiscountClass.Product)
  ) {
    return {operations: []};
  }

  // Signed-in customers may have a B2B rule; everyone gets bulk tiers.
  const customer = input.cart.buyerIdentity?.customer;
  let b2b = null;
  if (customer) {
    b2b = {
      id: customer.id.split('/').pop() ?? '',
      group: customer.group?.value?.trim() || null,
      pct: 0,
    };
    const groups = asObject(input.shop.groups?.jsonValue);
    b2b.pct = pct(customer.discount?.value) || (b2b.group ? pct(groups[b2b.group]) : 0);
  }

  // Pooled quantity per custom.volume_pool, counted on products with tiers.
  const pools = {};
  for (const line of input.cart.lines) {
    const product = line.merchandise.product;
    const key = poolOf(product);
    if (!key || !Array.isArray(product.tiers?.jsonValue)) continue;
    if (!pools[key]) pools[key] = {tiers: product.tiers.jsonValue, quantity: 0};
    pools[key].quantity += line.quantity;
  }

  const candidates = [];
  for (const line of input.cart.lines) {
    const list = Number(line.cost.amountPerQuantity.amount);
    // One discount per line: whichever saves the buyer more per unit.
    const offers = [];
    const rule = b2b && b2bRule(asObject(line.merchandise.prices?.jsonValue), b2b);
    if (rule && 'price' in rule) {
      // A fixed B2B price is a per-unit amount off the list price; a fixed
      // price at or above list is simply "no discount" (we cannot raise it).
      const off = list - rule.price;
      offers.push({
        message: 'B2B pricing',
        off,
        value: {fixedAmount: {amount: off.toFixed(2), appliesToEachItem: true}},
      });
    } else if (rule) {
      offers.push({
        message: 'B2B pricing',
        off: (list * rule.percent) / 100,
        value: {percentage: {value: rule.percent}},
      });
    }
    const key = poolOf(line.merchandise.product);
    const tier = key
      ? pools[key] && bulkRule(pools[key].tiers, pools[key].quantity)
      : bulkRule(line.merchandise.product?.tiers?.jsonValue, line.quantity);
    if (tier) {
      // Same rounding as the storefront: unit price to the cent, then × qty.
      const off = Math.round(list * 100 - Math.round(list * (100 - tier.pct))) / 100;
      offers.push({
        message: `Bulk savings ${tier.pct}%`,
        off,
        value: {fixedAmount: {amount: off.toFixed(2), appliesToEachItem: true}},
      });
    }
    const best = offers.filter((o) => o.off > 0).sort((x, y) => y.off - x.off)[0];
    if (!best) continue;
    candidates.push({
      message: best.message,
      targets: [{cartLine: {id: line.id}}],
      value: best.value,
    });
  }
  if (!candidates.length) return {operations: []};

  return {
    operations: [
      {
        productDiscountsAdd: {
          selectionStrategy: ProductDiscountSelectionStrategy.All,
          candidates,
        },
      },
    ],
  };
}

/**
 * The highest bulk tier this line's quantity reaches, or null. Tiers are the
 * product metafield custom.volume_tiers: [{"min": 6, "pct": 2}, …].
 * Mirror of tierFor/parseTiers in app/lib/bulk.ts.
 */
function bulkRule(tiers, quantity) {
  if (!Array.isArray(tiers)) return null;
  let best = null;
  for (const t of tiers) {
    const min = Number(t?.min);
    const p = Number(t?.pct);
    if (!Number.isInteger(min) || min < 2 || !(p > 0 && p < 100)) continue;
    if (quantity >= min && (!best || min > best.min)) best = {min, pct: p};
  }
  return best;
}

/** The product's custom.volume_pool key, or null. */
function poolOf(product) {
  return product?.pool?.value?.trim() || null;
}

/** A percent 0-100, or 0 for anything unparsable. */
function pct(v) {
  const n = parseFloat(String(v ?? ''));
  return n > 0 && n <= 100 ? n : 0;
}

/** A JSON metafield value as an object, `{}` for anything else. */
function asObject(v) {
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

/**
 * Which price this customer gets for a variant with these `custom.b2b_prices`:
 * `{percent}`, `{price}` or null. Mirror of `b2bRule` in app/lib/b2b.tsx.
 */
function b2bRule(prices, {id, group, pct: percent}) {
  const r = prices[id] ?? (group ? prices[group] : undefined);
  if (typeof r === 'string' && r.trim().endsWith('%')) {
    const p = pct(r);
    return p ? {percent: p} : null;
  }
  if (r != null && r !== '' && Number.isFinite(Number(r))) {
    return {price: Number(r)};
  }
  return percent ? {percent} : null;
}
