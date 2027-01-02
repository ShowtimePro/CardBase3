import React, { useState } from 'react';
import { View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { newId } from '../sync/actions';
import { cardTitle, gradeLabel } from '../sync/cardModel';
import { amount, money } from '../lib/format';
import { Button, Chips, done, Empty, Field, Page, Txt } from '../ui/parts';

const DIRECTIONS = [['above', 'Rises to'], ['below', 'Drops to']];

/** A price alert on one of your cards. The PC checks it at each price update. */
export default function AlertEditScreen({ route, navigation }) {
  const { cards, act, canEdit } = useCollection();
  const card = cards.find((c) => c.id === route.params.cardId);
  const [direction, setDirection] = useState('above');
  const [text, setText] = useState('');
  if (!card || !canEdit) return <Page><Empty title={card ? 'Sign in first' : 'This card is gone'} text={card ? 'Pair and sign in under Sync to set alerts.' : undefined} /></Page>;
  const price = amount(text);
  const value = typeof card.marketValue === 'number' ? card.marketValue : null;
  const already = price > 0 && value !== null && (direction === 'above' ? value >= price : value <= price);
  const save = () => {
    act({ type: 'addAlert', alert: { id: newId(), kind: 'card', targetId: card.id, label: `${card.name} ${gradeLabel(card)}`, direction, price } });
    done();
    navigation.goBack();
  };
  return (
    <Page>
      <View><Txt variant="heading">{cardTitle(card)}</Txt><Txt variant="small">{gradeLabel(card)} · {value === null ? 'not priced yet' : `${money(value)} now`}</Txt></View>
      <Chips options={DIRECTIONS} value={direction} onChange={setDirection} label="Tell me when it" />
      <Field label="Price" value={text} onChangeText={setText} keyboardType="decimal-pad" placeholder="0.00" />
      <Txt variant="small">{already ? `It’s already ${direction === 'above' ? 'at or above' : 'at or below'} that, so this goes off right away.` : 'Your PC checks this each time it updates prices, and tells you there.'}</Txt>
      <Button title="Set Alert" disabled={price <= 0} onPress={save} />
      <Button title="Cancel" variant="secondary" onPress={() => navigation.goBack()} />
    </Page>
  );
}
