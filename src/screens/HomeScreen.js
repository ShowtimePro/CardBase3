import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { byCategory, mostValuable, movers, summary } from '../lib/portfolio';
import { money, pct, plural, signedMoney } from '../lib/format';
import { historyRange, watchRows } from '../lib/extras';
import { syncStatus } from '../lib/syncStatus';
import { MANUAL } from '../lib/manual';
import { Button, Change, Chips, Empty, LinkText, Page, Panel, Row, Section, Shelf, toneOf, Txt } from '../ui/parts';
import { Eye, Library, RefreshCw, TriangleAlert } from '../ui/icons';
import { LineChart } from '../ui/LineChart';
import { useWidth } from '../ui/useWidth';
import { categoryColors, colors, radius, space } from '../theme';

const RANGES = [['30', '1M'], ['90', '3M'], ['365', '1Y'], ['all', 'All']];

/** What the collection is worth, what moved, and what needs doing. */
export default function HomeScreen({ navigation }) {
  const c = useCollection();
  const s = useMemo(() => summary(c.cards), [c.cards]);
  const moved = useMemo(() => movers(c.cards), [c.cards]);
  const top = useMemo(() => mostValuable(c.cards), [c.cards]);
  const mix = useMemo(() => byCategory(c.cards), [c.cards]);
  const [range, setRange] = useState('90');
  const points = useMemo(() => historyRange(c.extras.history, range === 'all' ? null : Number(range)), [c.extras.history, range]);
  const buys = useMemo(() => watchRows(c.extras.watchlist, c.extras.alerts).filter((r) => r.status === 'hit').length, [c.extras]);
  const width = useWidth();
  if (!c.ready) return <View style={styles.bg} />;
  const open = (card) => navigation.navigate('Card', { cardId: card.id });
  const status = syncStatus(c);

  const noCost = c.cards.filter((x) => typeof x.purchasePrice !== 'number').length;
  return (
    <Page top>
      <View style={styles.head}>
        <Txt variant="heading">CardBase</Txt>
        <Pressable onPress={() => navigation.navigate('Sync')} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Sync. ${status.text}`} style={({ pressed }) => [styles.sync, pressed && { opacity: 0.65 }]}>
          <View style={[styles.dot, { backgroundColor: status.ok ? colors.gain : status.problem ? colors.warning : colors.hint }]} />
          <Txt variant="tiny" numberOfLines={1} style={styles.syncText}>{status.short}</Txt>
          <RefreshCw size={14} color={colors.muted} />
        </Pressable>
      </View>

      {c.showingSamples && (
        <Panel><Row icon={Library} title="These cards are made up" note="Connect to see your real collection" onPress={() => navigation.navigate('Sync')} /></Panel>
      )}

      {c.cards.length === 0 ? (
        <Empty title="Your display case is empty" text="Scan a card, type one in, or pair with CardBase on your PC to bring your collection here.">
          <Button title="Scan a Card" onPress={() => navigation.navigate('Scan')} style={styles.wide} />
          <Button title="Add by Hand" variant="secondary" onPress={() => navigation.navigate('Confirm', MANUAL)} style={styles.wide} />
          <Button title="Pair with My PC" variant="secondary" onPress={() => navigation.navigate('Sync')} style={styles.wide} />
        </Empty>
      ) : (
        <>
          <View style={styles.hero}>
            <Txt variant="small">Collection value</Txt>
            <Txt variant="hero" adjustsFontSizeToFit numberOfLines={1}>{money(s.value)}</Txt>
            {s.change ? <View style={styles.changeRow}><Change change={s.change} /><Txt variant="small">since the last price update</Txt></View> : <Txt variant="small">Your PC works out the values when it updates prices.</Txt>}
          </View>

          {c.extras.history.length > 1 && (
            <View style={styles.chart}>
              {points.length > 1 ? <LineChart points={points} width={width - space.lg * 2} /> : <Txt variant="small">Not enough days in this range yet.</Txt>}
              <Chips options={RANGES} value={range} onChange={setRange} label="Time range" />
            </View>
          )}

          <View style={styles.stats}>
            <Stat label="Cards" value={s.count.toLocaleString('en-US')} />
            <Stat label="Paid" value={s.cost ? money(s.cost, { short: true }) : '—'} />
            <Stat label="Gain" value={s.cost ? signedMoney(s.gain, { short: true }) : '—'} note={s.gainPct === null ? null : pct(s.gainPct)} tone={s.cost ? toneOf(s.gain) : undefined} />
          </View>

          {buys > 0 && <Panel><Row icon={Eye} tint={colors.gain} title={`${plural(buys, 'watched card')} at your price`} note="See your watchlist" onPress={() => navigation.navigate('Watchlist')} /></Panel>}
          {moved.length > 0 && <Section title="Biggest movers"><Shelf cards={moved.map((m) => m.card)} onOpen={open} /></Section>}
          {top.length > 0 && (
            <Section title="Most valuable" action={<LinkText onPress={() => navigation.navigate('Collection', { sort: 'value', kind: 'all' })}>See all</LinkText>}>
              <Shelf cards={top} onOpen={open} />
            </Section>
          )}

          {s.value > 0 && (
            <Section title="What it’s made of">
              <View style={styles.mix} accessible accessibilityLabel={mix.map((m) => `${m.label} ${Math.round(m.share)}%`).join(', ')}>
                {mix.filter((m) => m.share > 0).map((m) => <View key={m.key} style={{ flex: m.share, backgroundColor: categoryColors[m.key] }} />)}
              </View>
              <View style={styles.legend}>
                {mix.map((m) => (
                  <View key={m.key} style={styles.legendItem}>
                    <View style={[styles.swatch, { backgroundColor: categoryColors[m.key] }]} />
                    <View><Txt variant="strong">{m.label}</Txt><Txt variant="small">{money(m.value, { short: true })} · {Math.round(m.share)}%</Txt></View>
                  </View>
                ))}
              </View>
            </Section>
          )}

          {(s.unpriced > 0 || noCost > 0) && (
            <Section title="To finish">
              <Panel>
                {s.unpriced > 0 && <Row icon={TriangleAlert} tint={colors.warning} title={`${plural(s.unpriced, 'card')} not priced yet`} note="Run Update prices on your PC" onPress={() => navigation.navigate('Collection', { kind: 'unpriced' })} />}
                {noCost > 0 && <Row icon={TriangleAlert} tint={colors.warning} title={`${plural(noCost, 'card')} with no cost`} note="Add what you paid to see your gain" onPress={() => navigation.navigate('Collection', { kind: 'no-cost' })} />}
              </Panel>
            </Section>
          )}
        </>
      )}
    </Page>
  );
}

const Stat = ({ label, value, note, tone }) => (
  <View style={styles.stat} accessible>
    <Txt variant="tiny">{label}</Txt>
    <Txt variant="number" numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, tone && { color: tone }]}>{value}</Txt>
    {note ? <Txt variant="tiny" style={tone && { color: tone }}>{note}</Txt> : null}
  </View>
);

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  sync: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.surface, borderRadius: radius.full, paddingHorizontal: 12, minHeight: 32, flexShrink: 1 },
  syncText: { flexShrink: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  hero: { gap: 2, marginTop: space.sm },
  changeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm },
  chart: { gap: space.md },
  stats: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingVertical: space.md },
  stat: { flex: 1, gap: 2 },
  statValue: { fontSize: 19 },
  mix: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  legendItem: { flexDirection: 'row', gap: 8 },
  swatch: { width: 10, height: 10, borderRadius: 3, marginTop: 6 },
  wide: { alignSelf: 'stretch' },
});
