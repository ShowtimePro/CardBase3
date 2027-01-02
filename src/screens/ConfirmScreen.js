import React, { useLayoutEffect, useRef, useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors, common } from '../theme';
import { useCollection } from '../sync/CollectionContext';
import { alreadyOwned, buildCard } from '../sync/cardModel';
import { populationText, verifyUrl } from '../recognition/slabBarcode';
import { AUTO_GRADES, scannedAutograph } from '../recognition/autograph';

const CATEGORIES = [['sports', 'Sports'], ['pokemon', 'Pokémon'], ['other', 'Other']];
const AUTOGRAPHS = [['none', 'No auto'], ['auto', 'Auto'], ['graded', 'Auto graded']];


const SOURCE_TEXT = {
  psa: 'Verified with PSA by cert number',
  'text-match': 'Matched from the card text',
  slab: 'Cert number read from the slab barcode. Fill in the rest.',
  manual: 'Type in the card’s details.',
  none: 'Couldn’t recognise this card. Fill in the details.',
};

function confidenceBadge(result) {
  if (result.source === 'manual') return { text: 'By hand', color: colors.primary };
  if (result.source === 'psa') return { text: 'Verified', color: colors.success };
  if (result.source === 'slab') return { text: 'Fill in details', color: colors.warning };
  if (result.needsReview) return { text: `Check this (${Math.round(result.confidence * 100)}%)`, color: colors.warning };
  return { text: `Likely (${Math.round(result.confidence * 100)}%)`, color: colors.primary };
}

// PSA may return the grade wording in either field, or in both.
function gradeText(grade) {
  if (!grade) return '';
  const { company, label, value } = grade;
  let text = [label, value].filter(Boolean).join(' ');
  if (label && value && (value.includes(label) || label.includes(value))) {
    text = value.length >= label.length ? value : label;
  }
  // Keep the company, so a BGS or SGC slab isn't saved as PSA.
  return company && !new RegExp(`\\b${company}\\b`, 'i').test(text) ? `${company} ${text}` : text;
}

const FIELDS = [
  ['name', 'Card name'],
  ['set', 'Set'],
  ['year', 'Year'],
  ['cardNumber', 'Card number'],
  ['gradeValue', 'Grade'],
  ['certNumber', 'cert number'],
];

export default function ConfirmScreen({ route, navigation }) {
  const { result, photoUri, lines } = route.params;
  const { card, grader } = result; // grader is set only for barcode scans
  useLayoutEffect(() => {
    if (result.source === 'manual') navigation.setOptions({ title: 'Add Card' });
  }, [navigation, result.source]);
  const [form, setForm] = useState({
    name: [card.name, card.variety].filter(Boolean).join(' ') || '',
    set: card.set || '',
    year: card.year || '',
    cardNumber: card.cardNumber || '',
    gradeValue: gradeText(card.grade),
    certNumber: card.certNumber || '',
    ...scannedAutograph(card, lines),
  });
  const { addCard, account, cards } = useCollection();
  // Already in the collection? Said before adding, so the same slab isn't added twice by mistake.
  const owned = alreadyOwned(cards || [], form, { fromPsa: result.source === 'psa', company: grader });
  const [category, setCategory] = useState(/pokemon|pok[eé]mon/i.test([...lines, card.set, card.category].join(' ')) ? 'pokemon' : 'sports');
  const [showText, setShowText] = useState(false);
  // A second tap before the screen closes must not add the card again.
  const added = useRef(false);
  const [adding, setAdding] = useState(false);
  const badge = confidenceBadge(result);
  const population = populationText(card.population);
  // The grader picked for a barcode scan, else the company read off the label.
  const company = grader || (card.grade && card.grade.company) || null;
  const verify = company && form.certNumber ? verifyUrl(company, form.certNumber.trim()) : null;
  const [linkError, setLinkError] = useState(null);

  const update = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {photoUri && <Image source={{ uri: photoUri }} style={styles.photo} resizeMode="contain" />}
      <View style={[styles.badge, { backgroundColor: badge.color }]}>
        <Text style={styles.badgeText}>{badge.text}</Text>
      </View>
      <Text style={styles.source}>{SOURCE_TEXT[result.source]}</Text>
      {population && <Text style={styles.source}>{population}</Text>}
      {result.notes.map((n) => (
        <Text key={n} style={styles.note}>{n}</Text>
      ))}

      {verify && (
        <TouchableOpacity
          style={[common.button, styles.secondary]}
          onPress={() => {
            setLinkError(null);
            Linking.openURL(verify).catch(() => setLinkError(`Couldn’t open ${verify}`));
          }}
          accessibilityRole="link"
          accessibilityLabel={`Open ${company} verification`}
          accessibilityHint="Opens the grading company’s website"
        >
          <Text style={[common.buttonText, { color: colors.primary }]}>Open {company} verification</Text>
        </TouchableOpacity>
      )}
      {linkError && <Text style={styles.note}>{linkError}</Text>}

      {FIELDS.map(([key, name]) => {
        const label = key === 'certNumber' ? `${company || 'PSA'} ${name}` : name;
        return (
        <View key={key} style={styles.field}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            style={styles.input}
            value={form[key]}
            onChangeText={update(key)}
            accessibilityLabel={label}
            placeholder="Unknown"
            placeholderTextColor={colors.hint}
            keyboardType={key === 'certNumber' || key === 'year' ? 'number-pad' : 'default'}
          />
        </View>
        );
      })}

      <Text style={[styles.label, { marginTop: 12 }]}>Autograph</Text>
      <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel="Autograph">
        {AUTOGRAPHS.map(([id, label]) => (
          <TouchableOpacity
            key={id}
            style={[styles.segment, form.autograph === id && styles.segmentOn]}
            onPress={() => setForm((f) => ({ ...f, autograph: id }))}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ selected: form.autograph === id, checked: form.autograph === id }}
          >
            <Text style={[styles.segmentText, form.autograph === id && styles.segmentTextOn]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {form.autograph === 'graded' && (
        <>
          <Text style={styles.autoHint}>Signature grade</Text>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Signature grade">
            {AUTO_GRADES.map((g) => (
              <TouchableOpacity
                key={g}
                style={[styles.chip, form.autoGrade === g && styles.segmentOn]}
                onPress={() => setForm((f) => ({ ...f, autoGrade: g }))}
                accessibilityRole="radio"
                accessibilityLabel={`Auto ${g}`}
                accessibilityState={{ selected: form.autoGrade === g, checked: form.autoGrade === g }}
              >
                <Text style={[styles.segmentText, form.autoGrade === g && styles.segmentTextOn]}>{g}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}
      <Text style={styles.autoHint}>Signed copies sell for very different prices, so CardBase prices them apart.</Text>

      <Text style={[styles.label, { marginTop: 12 }]}>Type</Text>
      <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel="Type">
        {CATEGORIES.map(([id, label]) => (
          <TouchableOpacity
            key={id}
            style={[styles.segment, category === id && styles.segmentOn]}
            onPress={() => setCategory(id)}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ selected: category === id, checked: category === id }}
          >
            <Text style={[styles.segmentText, category === id && styles.segmentTextOn]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {owned.slab ? (
        <Text style={styles.owned} accessibilityRole="alert">
          This slab is already in your collection (cert {owned.slab.certNumber}). Adding it again makes a second entry.
        </Text>
      ) : owned.copies > 0 ? (
        <Text style={styles.owned}>You already have {owned.copies} of these. Adding makes {owned.copies + 1}.</Text>
      ) : null}
      <TouchableOpacity
        style={common.button}
        disabled={adding || !form.name.trim()}
        onPress={() => {
          if (added.current) return;
          added.current = true;
          setAdding(true);
          addCard(buildCard(form, { category, fromPsa: result.source === 'psa', company: grader, byHand: result.source === 'manual' }));
          navigation.popToTop();
        }}
      >
        <Text style={common.buttonText}>{result.source === 'manual' ? 'Add to Collection' : 'Looks Right: Add to Collection'}</Text>
      </TouchableOpacity>
      <Text style={styles.hint}>{account ? 'It will show up in CardBase on your PC.' : 'Saved on this phone. Go to Sync to send it to your PC.'}</Text>
      <TouchableOpacity style={[common.button, styles.secondary]} onPress={() => navigation.goBack()}>
        <Text style={[common.buttonText, { color: colors.primary }]}>{result.source === 'manual' ? 'Cancel' : 'Scan Again'}</Text>
      </TouchableOpacity>

      {!grader && result.source !== 'manual' && (
        <TouchableOpacity onPress={() => setShowText((s) => !s)}>
          <Text style={styles.link}>{showText ? 'Hide' : 'Show'} recognised text</Text>
        </TouchableOpacity>
      )}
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
  owned: { color: colors.warning, marginTop: 16, fontWeight: '600' },
  field: { marginTop: 12 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 6, padding: 10, fontSize: 16, color: colors.text },
  hint: { marginTop: 8, color: colors.muted, textAlign: 'center', fontSize: 13 },
  segments: { flexDirection: 'row', borderWidth: 1, borderColor: colors.primary, borderRadius: 6, overflow: 'hidden' },
  segment: { flex: 1, paddingVertical: 8, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.primary },
  segmentText: { color: colors.primary },
  segmentTextOn: { color: '#fff', fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  chip: { minWidth: 44, minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.primary, borderRadius: 6 },
  autoHint: { color: colors.muted, fontSize: 13, marginTop: 6 },
  secondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.primary },
  link: { color: colors.primary, textAlign: 'center', marginTop: 20 },
  raw: { fontFamily: 'monospace', fontSize: 12, color: colors.muted, marginTop: 8 },
});
