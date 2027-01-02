import React, { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { players, summary } from '../lib/portfolio';
import { money, pct, plural, signedMoney } from '../lib/format';
import { CardTile, Empty, Fact, Panel, ShareRow, toneOf, Txt } from '../ui/parts';
import { useWidth } from '../ui/useWidth';
import { categoryColors, colors, space } from '../theme';

/** Every player or Pokémon, most valuable first. */
export function PlayersScreen({ navigation }) {
  const { cards } = useCollection();
  const list = useMemo(() => players(cards), [cards]);
  return (
    <FlatList style={styles.page} data={list} keyExtractor={(p) => p.key} ListEmptyComponent={<Empty title="No players yet" text="Add a card and its player shows up here." />}
      renderItem={({ item: p }) => (
        <ShareRow label={p.label} value={p.unpriced === p.entries ? 'Not priced' : money(p.value, { short: true })} share={p.share} color={categoryColors[p.cards[0].category] || categoryColors.other} onPress={() => navigation.navigate('Player', { key: p.key, name: p.label })}
          note={<Txt variant="small">{plural(p.count, 'card')} · {Math.round(p.share)}% of your value{p.gainPct === null ? '' : ` · ${pct(p.gainPct)}`}</Txt>} />
      )} />
  );
}

/** One player: totals, then every card of theirs. */
export function PlayerScreen({ route, navigation }) {
  const { cards } = useCollection();
  const width = useWidth();
  const p = useMemo(() => players(cards).find((x) => x.key === route.params.key), [cards, route.params.key]);
  if (!p) return <View style={styles.page}><Empty title="No cards left" text="You no longer have cards of this player." /></View>;
  const s = summary(p.cards);
  const tile = Math.floor((width - space.lg * 2 - 16) / 2);
  return (
    <FlatList style={styles.page} data={[...p.cards].sort((a, b) => (b.marketValue || 0) - (a.marketValue || 0))} numColumns={2} keyExtractor={(c) => c.id} columnWrapperStyle={styles.cols}
      ListHeaderComponent={(
        <View style={styles.top}>
          <View><Txt variant="small">{plural(s.count, 'card')}</Txt><Txt variant="hero">{money(s.value)}</Txt></View>
          {s.cost > 0 && <Panel><Fact label="You paid" value={money(s.cost)} /><Fact label="Gain" value={`${signedMoney(s.gain)} (${pct(s.gainPct)})`} tone={toneOf(s.gain)} /></Panel>}
        </View>
      )}
      renderItem={({ item }) => <CardTile card={item} width={tile} onPress={() => navigation.navigate('Card', { cardId: item.id })} />} />
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { padding: space.lg, gap: space.lg },
  cols: { alignItems: 'flex-end', gap: 16, paddingHorizontal: space.lg, marginBottom: space.xl },
});
