import React, { useMemo, useState } from 'react';
import { Image, Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCollection } from '../sync/CollectionContext';
import { ownedBySetName, picture, shownNumber, tcgdex } from '../services/tcgdex';
import { plural } from '../lib/format';
import { Button, Empty, Loading, Txt } from '../ui/parts';
import { ChevronRight, Layers, Search } from '../ui/icons';
import { useLoad } from '../ui/useLoad';
import { colors, radius, space } from '../theme';

/** Every Pokémon set by series, newest first, and a search for any card. */
export default function SetsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { cards } = useCollection();
  const sets = useLoad(tcgdex.catalog, 'catalog');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState(null); // { busy } | { cards } | { error }
  const owned = useMemo(() => ownedBySetName(cards), [cards]);
  const q = query.trim().toLowerCase();
  const sections = useMemo(() => (sets.data || []).map((s) => ({
    key: s.id, title: s.name, data: q ? s.sets.filter((x) => `${s.name} ${x.name}`.toLowerCase().includes(q)) : s.sets,
  })).filter((s) => s.data.length), [sets.data, q]);

  const search = async () => {
    if (!q) return;
    setFound({ busy: true });
    try { setFound({ cards: await tcgdex.find(query) }); } catch (e) { setFound({ error: e.message }); }
  };
  const top = (
    <View style={[styles.top, { paddingTop: insets.top + space.lg }]}>
      <View><Txt variant="title" accessibilityRole="header">Pokémon sets</Txt><Txt variant="small">See what you own and what it costs to finish a set.</Txt></View>
      <View style={styles.searchBox}>
        <Search size={18} color={colors.hint} />
        <TextInput style={styles.search} value={query} onChangeText={(t) => { setQuery(t); setFound(null); }} onSubmitEditing={search} placeholder="Set or Pokémon" placeholderTextColor={colors.hint} accessibilityLabel="Search sets or Pokémon" autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />
      </View>
      {q && !found ? <Button title={`Find “${query.trim()}” Cards`} variant="secondary" onPress={search} /> : null}
      {found?.busy && <Loading text="Looking for cards…" />}
      {found?.error && <Txt variant="small" style={{ color: colors.warning }}>{found.error}</Txt>}
      {found?.cards && (found.cards.length ? (
        <View style={styles.found}>
          {found.cards.map((c) => (
            <Pressable key={c.id} onPress={() => navigation.navigate('TcgCard', { id: c.id, name: c.name })} accessibilityRole="button" accessibilityLabel={`${c.name} number ${shownNumber(c.localId)}`} style={({ pressed }) => [styles.foundCard, pressed && { opacity: 0.65 }]}>
              <Image source={{ uri: picture(c.image) }} style={styles.foundImage} resizeMode="contain" />
            </Pressable>
          ))}
        </View>
      ) : <Txt variant="small">No Pokémon cards with that name.</Txt>)}
    </View>
  );
  return (
    <SectionList
      style={styles.page}
      sections={sections}
      keyExtractor={(s) => s.id}
      ListHeaderComponent={top}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: space.xxl }}
      ListEmptyComponent={sets.error ? <Empty title="Couldn’t load the sets" text={sets.error}><Button title="Try Again" variant="secondary" onPress={sets.retry} /></Empty> : !sets.data ? <Loading text="Loading every set…" /> : found ? null : <Empty title="No sets match" text="Search for a Pokémon’s name instead." />}
      renderSectionHeader={({ section }) => <Txt variant="heading" accessibilityRole="header" style={styles.series}>{section.title}</Txt>}
      renderItem={({ item }) => {
        const have = owned.get(item.name) || 0;
        return (
          <Pressable onPress={() => navigation.navigate('Set', { id: item.id, name: item.name })} accessibilityRole="button" accessibilityLabel={`${item.name}, ${item.total} cards, you own ${have}`} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
            <View style={styles.logoBox}>{item.logo ? <Image source={{ uri: item.logo }} style={styles.logo} resizeMode="contain" /> : <Layers size={24} color={colors.hint} />}</View>
            <View style={styles.flex}>
              <Txt variant="strong" numberOfLines={2}>{item.name}</Txt>
              <Txt variant="small">{have ? `${have} of ${item.total}` : plural(item.total || 0, 'card')}</Txt>
              {have > 0 && item.total > 0 && <View style={styles.track}><View style={[styles.bar, { width: `${Math.min(100, (have / item.total) * 100)}%` }]} /></View>}
            </View>
            <ChevronRight size={18} color={colors.hint} />
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: colors.bg },
  top: { gap: space.md, paddingHorizontal: space.lg },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.raised, borderRadius: radius.md, paddingHorizontal: 14 },
  search: { flex: 1, minHeight: 46, fontSize: 16, color: colors.text, outlineStyle: 'none' },
  found: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  foundCard: { width: '30.5%' },
  foundImage: { width: '100%', aspectRatio: 0.717, borderRadius: 6 },
  series: { paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  logoBox: { width: 88, height: 44, justifyContent: 'center', alignItems: 'center' },
  logo: { width: '100%', height: '100%' },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.raised, marginTop: 6, overflow: 'hidden' },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.brandFrom },
});
