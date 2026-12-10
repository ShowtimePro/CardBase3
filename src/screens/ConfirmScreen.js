import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors, common } from '../theme';

const SOURCE_TEXT = {
  psa: 'Verified with PSA by cert number',
  'text-match': 'Matched from the card text',
  none: 'Not recognised: please fill in',
};

function confidenceBadge(result) {
  if (result.source === 'psa') return { text: 'Verified', color: colors.success };
  if (result.needsReview) return { text: `Check this (${Math.round(result.confidence * 100)}%)`, color: colors.warning };
  return { text: `Likely (${Math.round(result.confidence * 100)}%)`, color: colors.primary };
}

// PSA may return the grade wording in either field, or in both.
function gradeText(grade) {
  if (!grade) return '';
  const { label, value } = grade;
  if (label && value && (value.includes(label) || label.includes(value))) {
    return value.length >= label.length ? value : label;
  }
  return [label, value].filter(Boolean).join(' ');
}

const FIELDS = [
  ['name', 'Card name'],
  ['set', 'Set'],
  ['year', 'Year'],
  ['cardNumber', 'Card number'],
  ['gradeValue', 'Grade'],
  ['certNumber', 'PSA cert number'],
];

export default function ConfirmScreen({ route, navigation }) {
  const { result, photoUri, lines } = route.params;
  const { card } = result;
  const [form, setForm] = useState({
    name: [card.name, card.variety].filter(Boolean).join(' ') || '',
    set: card.set || '',
    year: card.year || '',
    cardNumber: card.cardNumber || '',
    gradeValue: gradeText(card.grade),
    certNumber: card.certNumber || '',
  });
  const [confirmed, setConfirmed] = useState(false);
  const [showText, setShowText] = useState(false);
  const badge = confidenceBadge(result);

  const update = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setConfirmed(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Image source={{ uri: photoUri }} style={styles.photo} resizeMode="contain" />
      <View style={[styles.badge, { backgroundColor: badge.color }]}>
        <Text style={styles.badgeText}>{badge.text}</Text>
      </View>
      <Text style={styles.source}>{SOURCE_TEXT[result.source]}</Text>
      {result.notes.map((n) => (
        <Text key={n} style={styles.note}>{n}</Text>
      ))}

      {FIELDS.map(([key, label]) => (
        <View key={key} style={styles.field}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            style={styles.input}
            value={form[key]}
            onChangeText={update(key)}
            placeholder="Unknown"
            keyboardType={key === 'certNumber' || key === 'year' ? 'number-pad' : 'default'}
          />
        </View>
      ))}

      {confirmed ? (
        <Text style={styles.confirmed}>Confirmed. Saving to your collection comes in the next update.</Text>
      ) : (
        <TouchableOpacity style={common.button} onPress={() => setConfirmed(true)} disabled={!form.name.trim()}>
          <Text style={common.buttonText}>Looks Right</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={[common.button, styles.secondary]} onPress={() => navigation.goBack()}>
        <Text style={[common.buttonText, { color: colors.primary }]}>Scan Again</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => setShowText((s) => !s)}>
        <Text style={styles.link}>{showText ? 'Hide' : 'Show'} recognised text</Text>
      </TouchableOpacity>
      {showText && <Text style={styles.raw}>{lines.join('\n') || '(none)'}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, alignItems: 'stretch' },
  photo: { width: '100%', height: 280, backgroundColor: '#eee', borderRadius: 8 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginTop: 12 },
  badgeText: { color: '#fff', fontWeight: '600' },
  source: { color: colors.muted, marginTop: 6 },
  note: { color: colors.warning, marginTop: 4 },
  field: { marginTop: 12 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 6, padding: 10, fontSize: 16, color: colors.text },
  confirmed: { marginTop: 16, color: colors.success, textAlign: 'center' },
  secondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.primary },
  link: { color: colors.primary, textAlign: 'center', marginTop: 20 },
  raw: { fontFamily: 'monospace', fontSize: 12, color: colors.muted, marginTop: 8 },
});
