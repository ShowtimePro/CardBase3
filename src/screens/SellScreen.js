import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { newId } from '../sync/actions';
import { cardTitle, gradeLabel } from '../sync/cardModel';
import { amount, localDay, money } from '../lib/format';
import { Button, Chips, done, Empty, Fact, Field, Page, Panel, Stepper, toneOf, Txt } from '../ui/parts';
import { colors, space } from '../theme';

const PLACES = ['Card show', 'eBay', 'Whatnot', 'Facebook', 'Local shop', 'Private sale'];
const realDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;

/** Records that you sold a card. The PC takes it out of the collection and keeps the sale. */
export default function SellScreen({ route, navigation }) {
  const { cards, act, canEdit } = useCollection();
  const found = cards.find((c) => c.id === route.params.cardId);
  // The card as it was when opened: recording the sale takes it out of the list under this screen.
  const [card] = useState(found);
  const [f, setF] = useState({ price: typeof card?.marketValue === 'number' ? String(card.marketValue) : '', fees: '', date: localDay(), platform: 'Card show' });
  const [quantity, setQuantity] = useState(1);
  const [saved, setSaved] = useState(false);
  if (!card || (!found && !saved) || !canEdit) return <Page><Empty title={card && found ? 'Sign in first' : 'This card is gone'} text={card && found ? 'Pair and sign in under Sync to record sales.' : 'It’s no longer in your collection.'} /></Page>;
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const owned = Number(card.quantity) || 1;
  const price = amount(f.price);
  const fees = amount(f.fees);
  const badFees = f.fees.trim() !== '' && !/^[$]?\d[\d,]*(\.\d*)?$|^\.\d+$/.test(f.fees.trim());
  const badDate = !realDay(f.date.trim()) || f.date.trim() > localDay();
  const net = Math.round((price * quantity - fees) * 100) / 100;
  const profit = typeof card.purchasePrice === 'number' ? Math.round((net - card.purchasePrice * quantity) * 100) / 100 : null;
  const save = () => {
    if (saved) return;
    setSaved(true);
    act({ type: 'addSale', had: owned, sale: {
      id: newId(), cardId: card.id, name: card.name, detail: [cardTitle({ ...card, name: '' }), gradeLabel(card)].filter(Boolean).join(' · '), category: card.category || 'other',
      quantity, price, fees, date: f.date.trim(), platform: f.platform, ...(typeof card.purchasePrice === 'number' ? { cost: card.purchasePrice } : {}),
    } });
    done();
    navigation.popToTop();
    navigation.navigate('Sales');
  };
  return (
    <Page>
      <View><Txt variant="heading">{cardTitle(card)}</Txt><Txt variant="small">{gradeLabel(card)}{owned > 1 ? ` · you have ${owned}` : ''}</Txt></View>
      <View style={styles.pair}>
        <Field label={owned > 1 ? 'Sold for, each' : 'Sold for'} value={f.price} onChangeText={set('price')} keyboardType="decimal-pad" placeholder="0.00" style={styles.half} />
        <Field label="Fees and postage" value={f.fees} onChangeText={set('fees')} keyboardType="decimal-pad" placeholder="0.00" style={styles.half} />
      </View>
      {badFees && <Txt variant="small" style={styles.warn}>Enter the fees as a number, or leave them empty.</Txt>}
      {owned > 1 && <View style={styles.block}><Txt variant="small">Copies sold</Txt><Stepper value={quantity} max={owned} onChange={setQuantity} /></View>}
      <View style={styles.block}><Txt variant="small">Where</Txt><Chips options={PLACES.map((p) => [p, p])} value={f.platform} onChange={set('platform')} label="Where you sold it" /></View>
      <Field label="Date sold (year-month-day)" value={f.date} onChangeText={set('date')} keyboardType="numbers-and-punctuation" maxLength={10} />
      {badDate && <Txt variant="small" style={styles.warn}>Enter a date up to today, like {localDay()}.</Txt>}
      <Panel>
        <Fact label="You keep" value={price > 0 ? money(net) : '—'} />
        {profit !== null && <Fact label={profit < 0 ? 'Loss' : 'Profit'} value={price > 0 ? money(Math.abs(profit)) : '—'} tone={price > 0 ? toneOf(profit) : undefined} />}
      </Panel>
      {profit === null && <Txt variant="small">You haven’t saved what you paid, so there’s no profit to show. Add it with Edit before you record the sale.</Txt>}
      <Button title="Record Sale" disabled={price <= 0 || badFees || badDate} onPress={save} />
      <Txt variant="small" style={styles.centre}>{quantity >= owned ? 'This takes the card out of your collection.' : `This leaves ${owned - quantity} in your collection.`} You can undo it from Sales.</Txt>
    </Page>
  );
}
const styles = StyleSheet.create({ pair: { flexDirection: 'row', gap: space.md }, half: { flex: 1, minWidth: 0 }, block: { gap: 8 }, warn: { color: colors.warning }, centre: { textAlign: 'center' } });
