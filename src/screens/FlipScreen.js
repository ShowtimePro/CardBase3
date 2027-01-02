import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { compareFlipPlatforms, flipMath, PLATFORM_PRESETS, priceForRoi } from '../lib/flip';
import { amount, money, pct, signedMoney } from '../lib/format';
import { Chips, Fact, Field, Page, Panel, Section, toneOf, Txt } from '../ui/parts';
import { space } from '../theme';

const NAMES = { ebay: 'eBay', tcgplayer: 'TCGplayer', paypal: 'PayPal', local: 'Cash', custom: 'Custom' };
const text = (n) => (typeof n === 'number' ? String(n) : '');

/** What a sale leaves after fees, shipping and grading. Same maths as the desktop app. */
export default function FlipScreen({ route }) {
  const [f, setF] = useState({ buy: text(route.params?.buy), sale: text(route.params?.sale), grading: '', charged: '', post: '5', feePct: '13.25', feeFixed: '0.40', platform: 'ebay' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v, ...(k === 'feePct' || k === 'feeFixed' ? { platform: 'custom' } : {}) }));
  const pick = (id) => {
    const p = PLATFORM_PRESETS.find((x) => x.id === id);
    setF((x) => ({ ...x, platform: id, ...(id === 'custom' ? {} : { feePct: String(p.feePct), feeFixed: p.feeFixed.toFixed(2) }) }));
  };
  const inputs = { buyPrice: amount(f.buy), buyCosts: 0, gradingCost: amount(f.grading), salePrice: amount(f.sale), shippingCharged: amount(f.charged), feePct: amount(f.feePct), feeFixed: amount(f.feeFixed), feeOnShipping: true, shippingCost: amount(f.post) };
  const r = flipMath(inputs);
  const ready = inputs.salePrice > 0;
  const field = (k, label) => <Field key={k} label={label} value={f[k]} onChangeText={set(k)} keyboardType="decimal-pad" placeholder="0.00" style={styles.half} />;
  return (
    <Page>
      <View>
        <Txt variant="small">{r.profit < 0 ? 'You’d lose' : 'You’d make'}</Txt>
        <Txt variant="hero" style={ready && { color: toneOf(r.profit) }}>{ready ? money(Math.abs(r.profit)) : '—'}</Txt>
        <Txt variant="small">{!ready ? 'Enter what it would sell for.' : r.roiPct === null ? 'Add what you paid to see your return.' : `${pct(r.roiPct)} return on ${money(r.invested)}`}</Txt>
      </View>
      <View style={styles.pair}>{field('buy', 'You paid')}{field('sale', 'Sells for')}</View>
      <View style={styles.pair}>{field('charged', 'Buyer pays shipping')}{field('post', 'Postage costs you')}</View>
      <View style={styles.pair}>{field('grading', 'Grading cost')}<View style={styles.half} /></View>
      <Section title="Where you sell">
        <Chips options={PLATFORM_PRESETS.map((p) => [p.id, NAMES[p.id]])} value={f.platform} onChange={pick} label="Where you sell" />
        <View style={styles.pair}>{field('feePct', 'Fee %')}{field('feeFixed', 'Fee per order')}</View>
        <Txt variant="tiny">Typical fees to start from. Yours may differ, so change them to match.</Txt>
      </Section>
      <Panel>
        <Fact label="Fees" value={ready ? money(r.fees) : '—'} />
        <Fact label="In your pocket" value={ready ? money(r.net) : '—'} />
        <Fact label="Break-even price" value={r.breakEven === null ? '—' : money(r.breakEven)} />
        {r.invested > 0 && <Fact label="Price for a 20% return" value={money(priceForRoi(inputs, 20))} />}
      </Panel>
      {ready && (
        <Section title="Profit by place">
          <Panel>{compareFlipPlatforms(inputs).map(({ preset, result }) => <Fact key={preset.id} label={NAMES[preset.id]} value={signedMoney(result.profit)} tone={toneOf(result.profit)} />)}</Panel>
        </Section>
      )}
    </Page>
  );
}
const styles = StyleSheet.create({ pair: { flexDirection: 'row', gap: space.md }, half: { flex: 1, minWidth: 0 } });
