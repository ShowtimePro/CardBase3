import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCollection } from '../sync/CollectionContext';
import { cardTitle, gradeLabel } from '../sync/cardModel';
import { filterCards, filterKind, sortCards } from '../sync/syncCore';
import { binders, cardChange, lineValue, summary } from '../lib/portfolio';
import { money, plural } from '../lib/format';
import { syncStatus } from '../lib/syncStatus';
import { MANUAL } from '../lib/manual';
import { confirmRemove } from '../dialogs';
import { Button, cardLabel, CardTile, Change, Chips, Empty, tap, Txt } from '../ui/parts';
import { LayoutGrid, List, Plus, Search } from '../ui/icons';
import Slab from '../ui/Slab';
import { useWidth } from '../ui/useWidth';
import { colors, radius, space } from '../theme';

const SORTS = [['newest', 'Newest'], ['value', 'Value'], ['name', 'Name']];
const KINDS = [['all', 'All'], ['graded', 'Graded'], ['raw', 'Raw'], ['signed', 'Signed'], ['unpriced', 'Not priced'], ['no-cost', 'No cost']];
const GAP = 16;

export default function CollectionScreen({ navigation, route }) {
  const c = useCollection();
  const insets = useSafeAreaInsets();
  const width = useWidth();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [kind, setKind] = useState('all');
  const [binder, setBinder] = useState(null);
  const [grid, setGrid] = useState(true);
  // Home opens this screen with a filter already on.
  useEffect(() => {
    if (!route.params) return;
    if (route.params.kind) { setKind(route.params.kind); setBinder(null); setQuery(''); }
    if (route.params.sort) setSort(route.params.sort);
  }, [route.params]);

  const folders = useMemo(() => binders(c.cards), [c.cards]);
  const inBinder = binder && folders.includes(binder) ? binder : null;
  const shown = useMemo(() => {
    const list = filterKind(filterCards(c.cards, query, gradeLabel), kind);
    return sortCards(inBinder ? list.filter((x) => x.binder?.trim() === inBinder) : list, sort);
  }, [c.cards, query, kind, inBinder, sort]);
  if (!c.ready) return <View style={styles.flex} />;
  const filtered = query || kind !== 'all' || inBinder;
  const s = summary(shown);
  const status = syncStatus(c);

  const open = (card) => navigation.navigate('Card', { cardId: card.id });
  const askRemove = (card) => confirmRemove(card, () => c.removeCard(card.id));
  const columns = grid ? (width >= 700 ? 4 : 2) : 1;
  const tile = Math.floor((width - space.lg * 2 - GAP * (columns - 1)) / columns);

  // Scrolls away with the cards. Given to the list as an element (not a component),
  // so typing in the search box keeps its focus.
  const top = (
    <View style={[styles.top, { paddingTop: insets.top + space.lg }]}>
      <View style={styles.titleRow}>
        <View style={styles.flexText}>
          <Txt variant="title" accessibilityRole="header">Collection</Txt>
          <Txt variant="small">{filtered ? `${shown.length} of ${c.cards.length} · ` : `${plural(s.count, 'card')} · `}{money(s.value)}</Txt>
        </View>
        <IconButton icon={grid ? List : LayoutGrid} label={grid ? 'Show as a list' : 'Show as a grid'} onPress={() => { tap(); setGrid(!grid); }} />
        <IconButton icon={Plus} label="Add a card by hand" onPress={() => navigation.navigate('Confirm', MANUAL)} />
      </View>
      {status.problem && <Txt variant="small" style={{ color: colors.warning }}>{status.text}</Txt>}
      {c.cards.length > 0 && (
        <>
          <View style={styles.searchBox}>
            <Search size={18} color={colors.hint} />
            <TextInput style={styles.search} value={query} onChangeText={setQuery} placeholder="Name, set, grade, cert…" placeholderTextColor={colors.hint}
              accessibilityLabel="Search your cards" clearButtonMode="while-editing" autoCorrect={false} returnKeyType="search" />
          </View>
          <Chips scroll options={KINDS} value={kind} onChange={setKind} label="Show cards" />
          {folders.length > 0 && <Chips scroll options={[[null, 'Every binder'], ...folders.map((b) => [b, b])]} value={inBinder} onChange={setBinder} label="Binder" />}
          <View style={styles.sortRow} accessibilityRole="radiogroup" accessibilityLabel="Sort cards">
            {SORTS.map(([id, text]) => (
              <Pressable key={id} onPress={() => { tap(); setSort(id); }} hitSlop={12} accessibilityRole="radio" accessibilityLabel={`Sort by ${text}`} accessibilityState={{ selected: sort === id, checked: sort === id }}>
                <Txt variant="small" style={sort === id && styles.sortOn}>{text}</Txt>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );

  return (
    <FlatList
      key={columns}
      style={styles.flex}
      numColumns={columns}
      columnWrapperStyle={grid ? styles.gridRow : undefined}
      data={shown}
      keyExtractor={(card) => card.id}
      ListHeaderComponent={top}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={c.syncing} onRefresh={c.sync} tintColor={colors.muted} />}
      ListEmptyComponent={filtered
        ? <Empty title="No cards match" text="Try fewer words, or show all cards."><Button title="Show All Cards" variant="secondary" onPress={() => { setQuery(''); setKind('all'); setBinder(null); }} /></Empty>
        : <Empty title="No cards yet" text="Scan your first card, or sync to bring in your PC’s collection."><Button title="Scan a Card" onPress={() => navigation.navigate('Scan')} /></Empty>}
      renderItem={({ item }) => (grid
        ? <CardTile card={item} width={tile} onPress={() => open(item)} onLongPress={() => askRemove(item)} />
        : <CardRow card={item} onPress={() => open(item)} onLongPress={() => askRemove(item)} />)}
    />
  );
}

const IconButton = ({ icon: Icon, label, onPress }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.icon, pressed && { opacity: 0.65 }]}><Icon size={20} color={colors.text} /></Pressable>
);

function CardRow({ card, onPress, onLongPress }) {
  const auto = gradeLabel(card);
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400} accessibilityRole="button" accessibilityLabel={cardLabel(card)}
      accessibilityHint="Opens the card. Long press to remove it." style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
      <Slab card={card} width={54} />
      <View style={styles.flexText}>
        <Txt variant="strong" numberOfLines={2}>{cardTitle(card)}</Txt>
        <Txt variant="small">{auto}{card.quantity > 1 ? ` · ×${card.quantity}` : ''}</Txt>
      </View>
      <View style={styles.right}>
        <Txt variant="number">{typeof card.marketValue === 'number' ? money(lineValue(card), { short: true }) : '—'}</Txt>
        <Change change={cardChange(card)} percentOnly style={styles.rowChange} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  flexText: { flex: 1 },
  list: { paddingBottom: space.xxl },
  top: { gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.raised, borderRadius: radius.md, paddingHorizontal: 14 },
  search: { flex: 1, minHeight: 46, fontSize: 16, color: colors.text, outlineStyle: 'none' },
  sortRow: { flexDirection: 'row', gap: space.xl, paddingTop: 2 },
  sortOn: { color: colors.text, fontWeight: '700' },
  gridRow: { alignItems: 'flex-end', gap: GAP, paddingHorizontal: space.lg, marginBottom: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  right: { alignItems: 'flex-end' },
  rowChange: { fontSize: 13 },
});
