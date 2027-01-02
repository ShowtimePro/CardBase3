import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { saleProceeds, saleProfit, saleYears, salesSummary } from '../lib/extras';
import { day, money, plural, signedMoney } from '../lib/format';
import { Chips, Fact, Panel, toneOf, Txt } from '../ui/parts';
import { FromPcEmpty } from '../ui/FromPc';
import { colors, space } from '../theme';

/** What sold, and what it made. */
export default function SalesScreen({ navigation }) {
  const { extras } = useCollection();
  const years = useMemo(() => saleYears(extras.sales), [extras.sales]);
  const [year, setYear] = useState('all');
  const list = useMemo(() => extras.sales.filter((s) => year === 'all' || String(s.date).startsWith(year)).sort((a, b) => String(b.date).localeCompare(String(a.date))), [extras.sales, year]);
  if (!extras.sales.length) return <FromPcEmpty navigation={navigation} title="No sales yet" text="Record a sale or import your eBay report on your PC and it shows up here." />;
  const s = salesSummary(list);
  return (
    <FlatList style={styles.page} data={list} keyExtractor={(x) => x.id} contentContainerStyle={styles.list}
      ListHeaderComponent={(
        <View style={styles.top}>
          {years.length > 1 && <Chips scroll options={[['all', 'All time'], ...years.map((y) => [y, y])]} value={year} onChange={setYear} label="Year" />}
          <View><Txt variant="small">{s.profit === null ? 'You kept' : s.profit < 0 ? 'Loss' : 'Profit'}</Txt>
            <Txt variant="hero" style={s.profit !== null && { color: toneOf(s.profit) }}>{money(Math.abs(s.profit === null ? s.proceeds : s.profit))}</Txt></View>
          <Panel><Fact label="Cards sold" value={String(s.count)} /><Fact label="After fees" value={money(s.proceeds)} /><Fact label="Fees and postage" value={money(s.fees)} /></Panel>
          {s.noCost > 0 && s.profit !== null && <Txt variant="small">{plural(s.noCost, 'sale')} with no cost left out of the profit.</Txt>}
        </View>
      )}
      renderItem={({ item }) => {
        const profit = saleProfit(item);
        return (
          <View style={styles.row} accessible>
            <View style={styles.flex}>
              <Txt variant="strong" numberOfLines={2}>{item.name}{item.quantity > 1 ? ` ×${item.quantity}` : ''}</Txt>
              <Txt variant="small" numberOfLines={2}>{[item.detail, item.platform, day(item.date)].filter(Boolean).join(' · ')}</Txt>
            </View>
            <View style={styles.right}>
              <Txt variant="number">{money(saleProceeds(item))}</Txt>
              {profit !== null && <Txt variant="small" style={{ color: toneOf(profit) }}>{signedMoney(profit)}</Txt>}
            </View>
          </View>
        );
      }} />
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  list: { paddingBottom: space.xxl },
  top: { padding: space.lg, gap: space.lg },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  right: { alignItems: 'flex-end' },
});
