import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors, common } from '../theme';
import { useCollection } from '../sync/CollectionContext';
import { cardAutograph, cardSummary, cardTitle, editPatch, gradeText } from '../sync/cardModel';
import { AUTO_GRADES } from '../recognition/autograph';

const FIELDS = [
  ['name', 'Card name'],
  ['set', 'Set'],
  ['year', 'Year'],
  ['cardNumber', 'Card number'],
  ['gradeValue', 'Grade (e.g. PSA 10, or empty for raw)'],
  ['certNumber', 'Cert number'],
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
    quantity: String(card.quantity || 1),
    autograph: cardAutograph(card).autograph,
    autoGrade: cardAutograph(card).autoGrade || '',
  } : null));

  if (!card || !form) {
    return (
      <View style={common.center}>
        <Text style={styles.muted}>This card is no longer in your collection.</Text>
      </View>
    );
  }

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const quantity = Math.max(1, Math.round(Number(form.quantity) || 1));
  const save = () => {
    const patch = editPatch(opened, form);
    if (Object.keys(patch).length) updateCard(card.id, patch);
    navigation.goBack();
  };
  const remove = () => Alert.alert('Remove card?', `${card.name} will be removed here and on your PC.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => { removeCard(card.id); navigation.goBack(); } },
  ]);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title} numberOfLines={2}>{cardTitle(card)}</Text>
      <View style={styles.summary} accessible accessibilityLabel={cardSummary(card).join('. ')}>
        {cardSummary(card).map((line, i) => (
          <Text key={line} style={i === 0 ? styles.worth : styles.muted}>{line}</Text>
        ))}
      </View>
      {typeof card.marketValue === 'number' && (
        <Text style={styles.muted}>Changing the card or its grade clears its value until the PC prices it again.</Text>
      )}

      {FIELDS.map(([key, label]) => (
        <View key={key} style={styles.field}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            style={[styles.input, key === 'notes' && styles.notes]}
            value={form[key]}
            onChangeText={set(key)}
            accessibilityLabel={label}
            placeholder="Unknown"
            multiline={key === 'notes'}
            keyboardType={key === 'certNumber' || key === 'year' ? 'number-pad' : 'default'}
          />
        </View>
      ))}

      <Text style={[styles.label, styles.gap]}>Copies</Text>
      <View style={styles.stepper}>
        <TouchableOpacity style={styles.step} onPress={() => set('quantity')(String(Math.max(1, quantity - 1)))} accessibilityLabel="One fewer copy" disabled={quantity <= 1}>
          <Text style={[styles.stepText, quantity <= 1 && styles.disabled]}>−</Text>
        </TouchableOpacity>
        <Text style={styles.count} accessibilityLabel={`${quantity} cop${quantity === 1 ? 'y' : 'ies'}`}>{quantity}</Text>
        <TouchableOpacity style={styles.step} onPress={() => set('quantity')(String(quantity + 1))} accessibilityLabel="One more copy">
          <Text style={styles.stepText}>+</Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.label, styles.gap]}>Autograph</Text>
      <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel="Autograph">
        {AUTOGRAPHS.map(([id, label]) => (
          <TouchableOpacity key={id} style={[styles.segment, form.autograph === id && styles.segmentOn]} onPress={() => set('autograph')(id)}
            accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: form.autograph === id, checked: form.autograph === id }}>
            <Text style={[styles.segmentText, form.autograph === id && styles.segmentTextOn]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {form.autograph === 'graded' && (
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Signature grade">
          {AUTO_GRADES.map((g) => (
            <TouchableOpacity key={g} style={[styles.chip, form.autoGrade === g && styles.segmentOn]} onPress={() => set('autoGrade')(g)}
              accessibilityRole="radio" accessibilityLabel={`Auto ${g}`} accessibilityState={{ selected: form.autoGrade === g, checked: form.autoGrade === g }}>
              <Text style={[styles.segmentText, form.autoGrade === g && styles.segmentTextOn]}>{g}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <TouchableOpacity style={common.button} onPress={save} accessibilityRole="button">
        <Text style={common.buttonText}>Save</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[common.button, styles.secondary]} onPress={() => navigation.goBack()} accessibilityRole="button">
        <Text style={[common.buttonText, { color: colors.primary }]}>Cancel</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[common.button, styles.danger]} onPress={remove} accessibilityRole="button">
        <Text style={[common.buttonText, { color: colors.danger }]}>Remove card</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 4 },
  muted: { color: colors.muted, fontSize: 13 },
  summary: { marginVertical: 8, padding: 12, borderRadius: 8, backgroundColor: '#f3f6fa', gap: 2 },
  worth: { fontSize: 17, fontWeight: '700', color: colors.text },
  field: { marginTop: 12 },
  gap: { marginTop: 16 },
  label: { color: colors.muted, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 6, padding: 10, fontSize: 16, color: colors.text },
  notes: { minHeight: 64, textAlignVertical: 'top' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  step: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, color: colors.primary },
  disabled: { opacity: 0.3 },
  count: { fontSize: 18, fontWeight: '600', minWidth: 32, textAlign: 'center', color: colors.text },
  segments: { flexDirection: 'row', borderWidth: 1, borderColor: colors.primary, borderRadius: 6, overflow: 'hidden' },
  segment: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.primary },
  segmentText: { color: colors.primary },
  segmentTextOn: { color: '#fff', fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { minWidth: 44, minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.primary, borderRadius: 6 },
  secondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.primary },
  danger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.danger, marginTop: 24 },
});
