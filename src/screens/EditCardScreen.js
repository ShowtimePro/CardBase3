import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chips, done, Empty, Field, Page, Txt } from '../ui/parts';
import { colors, space } from '../theme';
import { confirmRemove } from '../dialogs';
import { useCollection } from '../sync/CollectionContext';
import { cardAutograph, cardTitle, editPatch, gradeText } from '../sync/cardModel';
import { AUTO_GRADES } from '../recognition/autograph';

const FIELDS = [
  ['name', 'Card name'],
  ['set', 'Set'],
  ['year', 'Year'],
  ['cardNumber', 'Card number'],
  ['gradeValue', 'Grade (like PSA 10; empty for raw)'],
  ['certNumber', 'Cert number'],
  ['purchasePrice', 'What you paid, each'],
  ['notes', 'Notes'],
];
const AUTOGRAPHS = [['none', 'No auto'], ['auto', 'Auto'], ['graded', 'Auto graded']];

/** Fixes a card's details: a misread scan, the grade, autograph or how many copies. Changes sync to the PC. */
export default function EditCardScreen({ route, navigation }) {
  const { cardId } = route.params;
  const { cards, updateCard, removeCard } = useCollection();
  const card = cards.find((c) => c.id === cardId);
  // The card as it was when opened: only what's changed here is saved, so a sync meanwhile isn't undone.
  const [opened] = useState(card);
  const [form, setForm] = useState(() => (card ? {
    name: card.name || '',
    set: card.set || '',
    year: card.year || '',
    cardNumber: card.cardNumber || '',
    gradeValue: gradeText(card),
    certNumber: card.certNumber || '',
    notes: card.notes || '',
    purchasePrice: typeof card.purchasePrice === 'number' ? String(card.purchasePrice) : '',
    quantity: String(card.quantity || 1),
    autograph: cardAutograph(card).autograph,
    autoGrade: cardAutograph(card).autoGrade || '',
  } : null));

  if (!card || !form) return <Page><Empty title="This card is gone" text="It’s no longer in your collection." /></Page>;

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const quantity = Math.max(1, Math.round(Number(form.quantity) || 1));
  const save = () => {
    const patch = editPatch(opened, form);
    if (Object.keys(patch).length) updateCard(card.id, patch);
    done();
    navigation.goBack();
  };
  const remove = () => confirmRemove(card, () => { navigation.popToTop(); removeCard(card.id); });

  const keyboards = { certNumber: 'number-pad', year: 'number-pad', purchasePrice: 'decimal-pad' };
  return (
    <Page>
      <View>
        <Txt variant="heading">{cardTitle(card)}</Txt>
        {typeof card.marketValue === 'number' && (
          <Txt variant="small">Changing the card or its grade clears its value until the PC prices it again.</Txt>
        )}
      </View>
      {FIELDS.map(([key, label]) => (
        <Field key={key} label={label} value={form[key]} onChangeText={set(key)} placeholder={key === 'purchasePrice' ? '$0.00' : key === 'notes' ? '' : 'Unknown'} multiline={key === 'notes'} keyboardType={keyboards[key] || 'default'} />
      ))}

      <View style={styles.block}>
        <Txt variant="small">Copies</Txt>
        <View style={styles.stepper}>
          <Step sign="−" label="One fewer copy" disabled={quantity <= 1} onPress={() => set('quantity')(String(Math.max(1, quantity - 1)))} />
          <Txt variant="heading" style={styles.count} accessibilityLabel={`${quantity} cop${quantity === 1 ? 'y' : 'ies'}`}>{quantity}</Txt>
          <Step sign="+" label="One more copy" onPress={() => set('quantity')(String(quantity + 1))} />
        </View>
      </View>

      <View style={styles.block}>
        <Txt variant="small">Autograph</Txt>
        <Chips options={AUTOGRAPHS} value={form.autograph} onChange={set('autograph')} label="Autograph" />
      </View>
      {form.autograph === 'graded' && (
        <View style={styles.block}>
          <Txt variant="small">Signature grade</Txt>
          <Chips options={AUTO_GRADES.map((g) => [g, g])} value={form.autoGrade} onChange={set('autoGrade')} label="Signature grade" />
        </View>
      )}

      <Button title="Save" onPress={save} style={styles.save} />
      <Button title="Cancel" variant="secondary" onPress={() => navigation.goBack()} />
      <Button title="Remove Card" variant="danger" onPress={remove} style={styles.save} />
    </Page>
  );
}

const Step = ({ sign, label, disabled, onPress }) => (
  <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} style={({ pressed }) => [styles.step, disabled && { opacity: 0.35 }, pressed && { opacity: 0.65 }]}><Txt variant="heading">{sign}</Txt></Pressable>
);

const styles = StyleSheet.create({
  block: { gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  step: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 32, textAlign: 'center' },
  save: { marginTop: space.sm },
});
