import React, { useLayoutEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Image, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { cardTitle, gradeLabel } from '../sync/cardModel';
import { filterCards, filterKind, sortCards, totals } from '../sync/syncCore';
import { colors, common } from '../theme';

const money = (n) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function ago(iso) {
  if (!iso) return 'not yet';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(iso).toLocaleDateString();
}

const SORTS = [['newest', 'Newest'], ['value', 'Value'], ['name', 'Name']];
const KINDS = [['all', 'All'], ['graded', 'Graded'], ['raw', 'Raw'], ['signed', 'Signed']];

export default function CollectionScreen({ navigation }) {
  const c = useCollection();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [kind, setKind] = useState('all');
  const shown = useMemo(() => sortCards(filterKind(filterCards(c.cards || [], query, gradeLabel), kind), sort), [c.cards, query, kind, sort]);
  const filtered = query || kind !== 'all';

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={() => navigation.navigate('Sync')} hitSlop={10}>
          <Text style={styles.headerLink}>Sync</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  if (!c.ready) return null;
  const t = totals(c.cards);

  let status;
  if (c.storageError) status = c.storageError;
  else if (!c.config) status = 'Not synced with your PC. Tap Sync to pair.';
  else if (!c.account) status = 'Sign in to sync. Tap Sync.';
  else if (c.syncing) status = 'Syncing…';
  else if (c.error) status = c.error;
  else status = `Synced ${ago(c.lastSyncAt)}${c.pendingCount ? ` · ${c.pendingCount} waiting to send` : ''}`;

  const confirmRemove = (card) => Alert.alert('Remove card?', `${card.name} will be removed here and on your PC.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => c.removeCard(card.id) },
  ]);

  return (
    <View style={styles.flex}>
      <View style={styles.summary}>
        <Text style={styles.total}>{money(t.value)}</Text>
        <Text style={styles.muted}>{t.count} card{t.count === 1 ? '' : 's'}</Text>
        <Text style={[styles.status, c.error && styles.error]} numberOfLines={2}>{status}</Text>
        {c.cards.length > 0 && (
          <>
            <TextInput
              style={styles.search}
              value={query}
              onChangeText={setQuery}
              placeholder="Search name, set, grade…"
              accessibilityLabel="Search your cards"
              clearButtonMode="while-editing"
              autoCorrect={false}
              returnKeyType="search"
            />
            <View style={styles.sorts} accessibilityRole="radiogroup" accessibilityLabel="Sort cards">
              {SORTS.map(([id, label]) => (
                <TouchableOpacity key={id} style={[styles.sort, sort === id && styles.sortOn]} onPress={() => setSort(id)}
                  accessibilityRole="radio" accessibilityLabel={`Sort by ${label}`} accessibilityState={{ selected: sort === id, checked: sort === id }}>
                  <Text style={[styles.sortText, sort === id && styles.sortTextOn]}>{label}</Text>
                </TouchableOpacity>
              ))}
              {filtered ? <Text style={[styles.muted, styles.shown]}>{shown.length} of {c.cards.length}</Text> : null}
            </View>
            <View style={styles.sorts} accessibilityRole="radiogroup" accessibilityLabel="Show cards">
              {KINDS.map(([id, label]) => (
                <TouchableOpacity key={id} style={[styles.sort, kind === id && styles.sortOn]} onPress={() => setKind(id)}
                  accessibilityRole="radio" accessibilityLabel={`Show ${label}`} accessibilityState={{ selected: kind === id, checked: kind === id }}>
                  <Text style={[styles.sortText, kind === id && styles.sortTextOn]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </View>
      <FlatList
        data={shown}
        keyExtractor={(card) => card.id}
        refreshControl={<RefreshControl refreshing={c.syncing} onRefresh={c.sync} />}
        ListEmptyComponent={<Text style={[styles.muted, styles.empty]}>{filtered ? 'No cards match.' : 'No cards yet. Scan one, or sync to see your PC collection.'}</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => navigation.navigate('EditCard', { cardId: item.id })}
            onLongPress={() => confirmRemove(item)}
            delayLongPress={400}
            accessibilityLabel={`${cardTitle(item)}, ${gradeLabel(item)}${typeof item.marketValue === 'number' ? `, ${money(item.marketValue)}` : ''}`}
            accessibilityHint="Opens the card to edit it. Long press to remove it."
            accessibilityActions={[{ name: 'remove', label: 'Remove card' }]}
            onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'remove') confirmRemove(item); }}
          >
            {item.imageUrl && !item.imageUrl.startsWith('data:') ? (
              <Image source={{ uri: item.imageUrl }} style={styles.thumb} resizeMode="contain" />
            ) : (
              <View style={[styles.thumb, styles.noThumb]} />
            )}
            <View style={styles.flex}>
              <Text style={styles.name} numberOfLines={2}>{cardTitle(item)}</Text>
              <Text style={styles.muted}>
                {gradeLabel(item)}{item.quantity > 1 ? ` · ×${item.quantity}` : ''}
              </Text>
            </View>
            <Text style={styles.value}>{typeof item.marketValue === 'number' ? money(item.marketValue) : '—'}</Text>
          </TouchableOpacity>
        )}
      />
      <View style={styles.footer}>
        <TouchableOpacity style={[common.button, styles.scan]} onPress={() => navigation.navigate('Scan')}>
          <Text style={common.buttonText}>Scan a Card</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[common.button, styles.byHand]}
          onPress={() => navigation.navigate('Confirm', { result: { card: {}, source: 'manual', confidence: 1, needsReview: false, notes: [] }, photoUri: null, lines: [] })}
          accessibilityHint="Type in a card's details without scanning"
        >
          <Text style={[common.buttonText, { color: colors.primary }]}>Add by Hand</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerLink: { color: colors.primary, fontSize: 17 },
  summary: { padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  total: { fontSize: 28, fontWeight: '700', color: colors.text },
  muted: { color: colors.muted },
  status: { color: colors.muted, marginTop: 6, fontSize: 13 },
  error: { color: colors.warning },
  empty: { textAlign: 'center', padding: 32 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  thumb: { width: 40, height: 56, borderRadius: 4 },
  noThumb: { backgroundColor: '#eee' },
  name: { color: colors.text, fontWeight: '600' },
  value: { color: colors.text, fontWeight: '600' },
  footer: { padding: 16, paddingBottom: 28 },
  scan: { marginTop: 0 },
  byHand: { marginTop: 8, backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.primary },
  search: { marginTop: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 16, color: colors.text },
  sorts: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  sort: { paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: 18, borderWidth: 1, borderColor: colors.border },
  sortOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  sortText: { color: colors.text },
  sortTextOn: { color: '#fff', fontWeight: '600' },
  shown: { marginLeft: 'auto', fontSize: 13 },
});
