import { compareFlipPlatforms, flipMath, priceForProfit, priceForRoi, PLATFORM_PRESETS } from '../src/lib/flip';

// Made-up numbers only.
const base = { buyPrice: 40, buyCosts: 5, gradingCost: 25, salePrice: 150, shippingCharged: 5, shippingCost: 4.5, feePct: 13.25, feeFixed: 0.4, feeOnShipping: true };

describe('flip calculator', () => {
  it('works out fees, net, profit and returns', () => {
    const r = flipMath(base);
    expect(r).toMatchObject({ invested: 70, gross: 155, fees: 20.94, net: 129.56, profit: 59.56, roiPct: 85.09, marginPct: 39.71 });
  });

  it('charges fees on shipping only when asked', () => {
    expect(flipMath({ ...base, feeOnShipping: false }).fees).toBeCloseTo(20.28, 1);
  });

  it('the break-even price really breaks even', () => {
    const even = priceForProfit(base, 0);
    expect(Math.abs(flipMath({ ...base, salePrice: even }).profit)).toBeLessThanOrEqual(0.01);
    expect(flipMath(base).breakEven).toBe(even);
  });

  it('the price for a target return reaches it', () => {
    const p = priceForRoi(base, 50);
    expect(flipMath({ ...base, salePrice: p }).roiPct).toBeCloseTo(50, 1);
  });

  it('never asks for a price below zero, and gives none when fees take everything', () => {
    expect(priceForProfit({ shippingCharged: 50 }, 0)).toBe(0);
    expect(priceForProfit({ ...base, feePct: 100 }, 0)).toBeNull();
  });

  it('treats missing or bad numbers as 0, with no return on nothing put in', () => {
    const r = flipMath({ salePrice: 10, buyPrice: NaN });
    expect(r).toMatchObject({ invested: 0, fees: 0, profit: 10, roiPct: null, marginPct: 100 });
    expect(flipMath({}).marginPct).toBeNull();
  });

  it('compares every platform but the custom one', () => {
    const rows = compareFlipPlatforms(base);
    expect(rows.map((r) => r.preset.id)).toEqual(PLATFORM_PRESETS.filter((p) => p.id !== 'custom').map((p) => p.id));
    expect(rows.find((r) => r.preset.id === 'local').result.fees).toBe(0);
  });
});
