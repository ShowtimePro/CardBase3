import React, { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { gradeLabel } from '../sync/cardModel';
import { watchRows } from '../lib/extras';
import { money } from '../lib/format';
import { openLink, soldUrl } from '../lib/links';
import { Change, tap, toneOf, Txt } from '../ui/parts';
import { Spark } from '../ui/LineChart';
import { FromPcEmpty } from '../ui/FromPc';
import { colors, space } from '../theme';

const TARGET = { hit: ['At your price', colors.gain], close: ['Close', colors.warning], above: ['', colors.muted], unpriced: ['', colors.muted] };

/** Cards being watched on the PC, with buy targets; the ones at your price come first. */
export default function WatchlistScreen({ navigation }) {
  const { extras } = useCollection();
  const rows = useMemo(() => watchRows(extras.watchlist, extras.alerts), [extras]);
  if (!rows.length) return <FromPcEmpty navigation={navigation} title="Nothing on your watchlist" text="Add cards to the Watchlist on your PC and they show up here." />;
  return (
    <FlatList style={styles.page} data={rows} keyExtractor={(r) => r.item.id} contentContainerStyle={styles.list}
      renderItem={({ item: r }) => (
        <Pressable onPress={() => { tap(); openLink(soldUrl({ ...r.item, name: r.item.query })); }} accessibilityRole="link" accessibilityHint="Opens sold listings on eBay" style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
          <View style={styles.flex}>
            <Txt variant="strong" numberOfLines={2}>{r.item.query}</Txt>
            <Txt variant="small">{gradeLabel(r.item)}</Txt>
            {r.target !== null && <Txt variant="small" style={{ color: TARGET[r.status][1] }}>{[TARGET[r.status][0], `Buy at ${money(r.target)}`].filter(Boolean).join(' · ')}</Txt>}
          </View>
          <Spark values={r.item.trend} color={r.change ? toneOf(r.change.diff) : colors.muted} />
          <View style={styles.right}>
            <Txt variant="number">{r.value === null ? 'Not priced' : money(r.value)}</Txt>
            <Change change={r.change} percentOnly style={styles.change} />
          </View>
        </Pressable>
      )}
      ListFooterComponent={<Txt variant="small" style={styles.foot}>Tap a card for its sold listings. Add or change cards on your PC.</Txt>} />
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  list: { paddingBottom: space.xxl },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  right: { alignItems: 'flex-end', minWidth: 76 },
  change: { fontSize: 13 },
  foot: { textAlign: 'center', padding: space.lg },
});
