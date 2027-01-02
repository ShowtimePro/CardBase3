import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { ownedInSet, picture, shownNumber, tcgdex } from '../services/tcgdex';
import { money } from '../lib/format';
import { Button, Empty, Fact, Loading, Page, Panel, Section, Txt } from '../ui/parts';
import { useLoad } from '../ui/useLoad';
import Slab from '../ui/Slab';
import { variantName } from './CardScreen';

/** One Pokémon card from the sets: picture, today's prices, and adding it to the collection. */
export default function TcgCardScreen({ route, navigation }) {
  const { id, year } = route.params;
  const { cards, canEdit } = useCollection();
  const { data: c, error, retry } = useLoad(() => tcgdex.card(id), id);
  if (!c) return <Page>{error ? <Empty title="Couldn’t load this card" text={error}><Button title="Try Again" variant="secondary" onPress={retry} /></Empty> : <Loading text="Loading the card…" />}</Page>;
  const number = shownNumber(c.localId);
  const have = c.set ? ownedInSet({ name: c.set.name, cards: [c] }, cards).has(c.id) : false;
  const imageUrl = picture(c.image, 'high');
  const priced = c.variants.filter((v) => v.market !== null);
  const add = () => navigation.navigate('Confirm', {
    result: { card: { name: c.name, set: c.set?.name || '', cardNumber: number, year: year || '', category: 'pokemon' }, source: 'manual', picked: true, confidence: 1, needsReview: false, notes: [] },
    photoUri: null, lines: [], extra: { pokemonTcgId: c.id, ...(imageUrl ? { imageUrl } : {}) },
  });
  return (
    <Page>
      <View style={styles.stage}><Slab card={{ name: c.name, cardNumber: number, category: 'pokemon' }} imageUrl={imageUrl} width={236} /></View>
      <View>
        <Txt variant="title" style={styles.centre} accessibilityRole="header">{c.name}</Txt>
        <Txt variant="small" style={styles.centre}>{[c.set?.name, `#${number}`, c.rarity].filter(Boolean).join(' · ')}</Txt>
      </View>
      {have && <Txt style={styles.centre}>You own this card.</Txt>}
      <Button title={have ? 'Add Another' : 'Add to Collection'} onPress={add} />
      {canEdit && <Button title="Watch This Card" variant="secondary" onPress={() => navigation.navigate('WatchItem', { category: 'pokemon', query: [year, c.set?.name, c.name, `#${number}`].filter(Boolean).join(' ') })} />}
      <Section title="TCGplayer today">
        {priced.length ? <Panel>{priced.map((v) => <Fact key={v.variant} label={variantName(v.variant)} value={money(v.market)} />)}</Panel> : <Txt variant="small">No price for this card right now.</Txt>}
      </Section>
    </Page>
  );
}
const styles = StyleSheet.create({ stage: { alignItems: 'center' }, centre: { textAlign: 'center' } });
