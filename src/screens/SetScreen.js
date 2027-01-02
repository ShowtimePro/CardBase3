import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { costToFinish, ownedInSet, picture, shownNumber, tcgdex } from '../services/tcgdex';
import { money, plural } from '../lib/format';
import { Button, Chips, Empty, Loading, Txt } from '../ui/parts';
import { useLoad } from '../ui/useLoad';
import { useWidth } from '../ui/useWidth';
import { colors, radius, space } from '../theme';

const GAP = 10;
/** One set: owned cards in full colour, missing ones dimmed, and what the rest would cost. */
export default function SetScreen({ route, navigation }) {
  const { id } = route.params;
  const { cards } = useCollection();
  const width = useWidth();
  const set = useLoad(() => tcgdex.set(id), id);
  const [show, setShow] = useState('all');
  const [prices, setPrices] = useState(null); // { done } while loading, then { prices, failed }
  const [error, setError] = useState(null);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const owned = useMemo(() => (set.data ? ownedInSet(set.data, cards) : new Set()), [set.data, cards]);
  const finish = useMemo(() => (set.data && prices?.prices ? costToFinish(set.data, owned, prices.prices) : null), [set.data, prices, owned]);
  if (!set.data) return <View style={styles.page}>{set.error ? <Empty title="Couldn’t load this set" text={set.error}><Button title="Try Again" variant="secondary" onPress={set.retry} /></Empty> : <Loading text="Loading the cards…" />}</View>;

  const all = set.data.cards;
  const loadPrices = async () => {
    setError(null);
    setPrices({ done: 0 });
    try {
      const result = await tcgdex.prices(all.map((c) => c.id), (done) => { if (live.current && (done % 10 === 0)) setPrices((p) => (p?.prices ? p : { done })); });
      if (live.current) setPrices(result);
    } catch (e) {
      if (live.current) { setPrices(null); setError(e.message); }
    }
  };
  const list = show === 'owned' ? all.filter((c) => owned.has(c.id)) : show === 'missing' ? all.filter((c) => !owned.has(c.id))
    : show === 'cheapest' && finish ? finish.cheapest : all;
  const tile = Math.floor((width - space.lg * 2 - GAP * 2) / 3);
  const top = (
    <View style={styles.top}>
      {set.data.logo && <Image source={{ uri: set.data.logo }} style={styles.logo} resizeMode="contain" accessibilityLabel={set.data.name} />}
      <View style={styles.progress}>
        <View style={styles.between}><Txt variant="strong">{owned.size} of {all.length} owned</Txt><Txt variant="number">{all.length ? Math.floor((owned.size / all.length) * 100) : 0}%</Txt></View>
        <View style={styles.track}><View style={[styles.bar, { width: `${all.length ? (owned.size / all.length) * 100 : 0}%` }]} /></View>
      </View>
      {finish ? (
        <View>
          <Txt variant="small">{finish.missing ? 'To finish this set' : 'Set finished'}</Txt>
          {finish.missing > 0 && <Txt variant="title">{money(finish.total)}</Txt>}
          {finish.missing > 0 && <Txt variant="small">{plural(finish.missing, 'missing card')} at TCGplayer prices{finish.unpriced ? `; ${finish.unpriced} had no price` : ''}{prices.failed ? `; ${prices.failed} couldn’t be loaded` : ''}.</Txt>}
        </View>
      ) : <Button title={prices ? `Loading Prices: ${prices.done} of ${all.length}` : 'Show Prices and Cost to Finish'} variant="secondary" disabled={!!prices} onPress={loadPrices} />}
      {error && <Txt variant="small" style={{ color: colors.warning }}>{error}</Txt>}
      <Chips scroll label="Show cards" value={show} onChange={setShow} options={[['all', 'All'], ['owned', 'Owned'], ['missing', 'Missing'], ...(finish?.missing ? [['cheapest', 'Cheapest first']] : [])]} />
    </View>
  );
  return (
    <FlatList
      style={styles.page}
      data={list}
      numColumns={3}
      keyExtractor={(c) => c.id}
      columnWrapperStyle={styles.cols}
      ListHeaderComponent={top}
      contentContainerStyle={{ paddingBottom: space.xxl }}
      ListEmptyComponent={<Empty title={show === 'owned' ? 'None of this set yet' : 'Nothing missing'} text={show === 'owned' ? 'Tap a card under All to add it.' : undefined} />}
      renderItem={({ item }) => {
        const have = owned.has(item.id);
        const price = prices?.prices?.[item.id];
        return (
          <Pressable onPress={() => navigation.navigate('TcgCard', { id: item.id, name: item.name, year: (set.data.releaseDate || '').slice(0, 4) })} accessibilityRole="button"
            accessibilityLabel={`${item.name}, number ${shownNumber(item.localId)}, ${have ? 'owned' : 'missing'}${typeof price === 'number' ? `, ${money(price)}` : ''}`} style={({ pressed }) => [{ width: tile }, pressed && { opacity: 0.65 }]}>
            <View style={[styles.art, { height: Math.round(tile * 1.395) }, !have && styles.missing]}>
              {item.image ? <Image source={{ uri: picture(item.image) }} style={styles.fill} resizeMode="contain" /> : <Txt variant="small" style={styles.noArt}>{item.name}</Txt>}
            </View>
            <View style={styles.between}><Txt variant="tiny">{shownNumber(item.localId)}</Txt><Txt variant="tiny" style={styles.price}>{typeof price === 'number' ? money(price) : have ? 'Owned' : ''}</Txt></View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { padding: space.lg, gap: space.lg },
  logo: { height: 84, width: '100%' },
  progress: { gap: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.raised, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.brandFrom },
  cols: { gap: GAP, paddingHorizontal: space.lg, marginBottom: 14 },
  art: { borderRadius: radius.sm, overflow: 'hidden', marginBottom: 4, backgroundColor: colors.surface, justifyContent: 'center' },
  missing: { opacity: 0.5 },
  fill: { width: '100%', height: '100%' },
  noArt: { textAlign: 'center', padding: 6 },
  price: { color: colors.text, fontWeight: '600' },
});
