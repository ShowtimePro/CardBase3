// From the desktop app (src/lib/flip.ts): keep the two the same.
// Flip calculator: what a card nets after fees, shipping and grading, the
// sale price that breaks even, and the price for a target return.
const round2 = (n) => Math.round(n * 100) / 100;
/**
 * Typical seller fees, as starting points only: platforms change their fees
 * and they vary by category and seller level, so every field stays editable.
 */
export const PLATFORM_PRESETS = [
    { id: 'ebay', label: 'eBay', feePct: 13.25, feeFixed: 0.4, note: 'Typical final value fee for trading cards, plus a per-order fee.' },
    { id: 'tcgplayer', label: 'TCGplayer', feePct: 13.25, feeFixed: 0.3, note: 'Marketplace commission plus payment processing.' },
    { id: 'paypal', label: 'PayPal goods & services', feePct: 3.49, feeFixed: 0.49, note: 'Selling directly, e.g. through a group or forum.' },
    { id: 'local', label: 'Card show / local (cash)', feePct: 0, feeFixed: 0, note: 'No platform fee. Add a table fee as supplies if you pay one.' },
    { id: 'custom', label: 'Custom', feePct: 0, feeFixed: 0, note: 'Enter your own fees.' },
];
const n = (v) => (Number.isFinite(v) ? v : 0);
function feesOn(i, sale) {
    const base = sale + (i.feeOnShipping ? n(i.shippingCharged) : 0);
    return (base * n(i.feePct)) / 100 + n(i.feeFixed);
}
/** Sale price needed to reach a profit of `profit` (0 = break even). */
export function priceForProfit(i, profit) {
    const rate = n(i.feePct) / 100;
    if (rate >= 1)
        return null;
    const invested = n(i.buyPrice) + n(i.buyCosts) + n(i.gradingCost);
    const shippingFee = i.feeOnShipping ? n(i.shippingCharged) * rate : 0;
    // sale + shipCharged - (sale*rate + shippingFee + fixed) - shippingCost - invested = profit
    const sale = (profit + invested + n(i.feeFixed) + shippingFee + n(i.shippingCost) - n(i.shippingCharged)) / (1 - rate);
    return round2(Math.max(0, sale));
}
/** Sale price needed for a return of `roiPct` % on what you put in. */
export function priceForRoi(i, roiPct) {
    const invested = n(i.buyPrice) + n(i.buyCosts) + n(i.gradingCost);
    return priceForProfit(i, (invested * roiPct) / 100);
}
export function flipMath(i) {
    const invested = n(i.buyPrice) + n(i.buyCosts) + n(i.gradingCost);
    const gross = n(i.salePrice) + n(i.shippingCharged);
    const fees = feesOn(i, n(i.salePrice));
    const net = gross - fees - n(i.shippingCost);
    const profit = net - invested;
    return {
        invested: round2(invested),
        gross: round2(gross),
        fees: round2(fees),
        net: round2(net),
        profit: round2(profit),
        roiPct: invested > 0 ? round2((profit / invested) * 100) : null,
        marginPct: n(i.salePrice) > 0 ? round2((profit / n(i.salePrice)) * 100) : null,
        breakEven: priceForProfit(i, 0),
    };
}
/** The same flip on every preset platform, for a side-by-side table. */
export function compareFlipPlatforms(i, presets = PLATFORM_PRESETS) {
    return presets
        .filter((p) => p.id !== 'custom')
        .map((p) => ({ preset: p, result: flipMath({ ...i, feePct: p.feePct, feeFixed: p.feeFixed }) }));
}
