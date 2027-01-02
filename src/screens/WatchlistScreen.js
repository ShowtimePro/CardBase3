import React, { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { gradeLabel } from '../sync/cardModel';
import { watchRows } from '../lib/extras';
import { money } from '../lib/format';
import { Button, Change, toneOf, Txt, Waiting } from '../ui/parts';
import { Spark } from '../ui/LineChart';
import { FromPcEmpty } from '../ui/FromPc';
import { Plus } from '../ui/icons';
import { colors, space } from '../theme';

const TARGET = { hit: ['At your price', colors.gain], close: ['Close', colors.warning], above: ['', colors.muted], unpriced: ['', colors.muted] };

/** Cards being watched on the PC, with buy targets; the ones at your price come first. */
export default function WatchlistScreen({ navigation }) {
  const { extras, canEdit } = useCollection();
  const add = () => navigation.navigate('WatchItem');
  const rows = useMemo(() => watchRows(extras.watchlist, extras.alerts), [extras]);
  if (!rows.length) return <FromPcEmpty navigation={navigation} title="Nothing on your watchlist" text="Watch a card you want, and set the price you’d buy it at."><Button title="Watch a Card" onPress={add} /></FromPcEmpty>;
  return (
    <FlatList style={styles.page} data={rows} keyExtractor={(r) => r.item.id} contentContainerStyle={styles.list}
      renderItem={({ item: r }) => (
        <Pressable onPress={() => navigation.navigate('WatchItem', { id: r.item.id })} accessibilityRole="button" accessibilityHint="Change its target, see sold prices or remove it" style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
          <View style={styles.flex}>
            <Txt variant="strong" numberOfLines={2}>{r.item.query}</Txt>
            <Txt variant="small">{gradeLabel(r.item)}</Txt>
            {r.item.waiting && <Waiting />}
            {r.target !== null && <Txt variant="small" style={{ color: TARGET[r.status][1] }}>{[TARGET[r.status][0], `Buy at ${money(r.target)}`].filter(Boolean).join(' · ')}</Txt>}
          </View>
          <Spark values={r.item.trend} color={r.change ? toneOf(r.change.diff) : colors.muted} />
          <View style={styles.right}>
            <Txt variant="number">{r.value === null ? 'Not priced' : money(r.value)}</Txt>
            <Change change={r.change} percentOnly style={styles.change} />
          </View>
        </Pressable>
      )}
      ListFooterComponent={canEdit ? <View style={styles.foot}><Button title="Watch a Card" variant="secondary" icon={Plus} onPress={add} /></View> : null} />
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  list: { paddingBottom: space.xxl },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  right: { alignItems: 'flex-end', minWidth: 76 },
  change: { fontSize: 13 },
  foot: { padding: space.lg },
});
