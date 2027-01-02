import React, { useLayoutEffect, useRef, useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { Button, Chips, done, Field, LinkText, Page, Txt } from '../ui/parts';
import Slab from '../ui/Slab';
import { colors, radius, space } from '../theme';
import { useCollection } from '../sync/CollectionContext';
import { alreadyOwned, buildCard, parseGrade } from '../sync/cardModel';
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
  if (result.source === 'manual') return { text: result.picked ? 'From the sets' : 'By hand', color: colors.primary };
  if (result.source === 'psa') return { text: 'Verified', color: colors.successFill };
  if (result.source === 'slab') return { text: 'Fill in details', color: colors.warningFill };
  if (result.needsReview) return { text: `Check this (${Math.round(result.confidence * 100)}%)`, color: colors.warningFill };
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
  const { result, photoUri, lines, extra } = route.params;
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

  const byHand = result.source === 'manual';
  // The slab fills in as you type.
  const draft = { ...form, ...parseGrade(form.gradeValue, { certNumber: form.certNumber, fromPsa: result.source === 'psa', company: grader }), name: form.name || ' ', category };
  const add = () => {
    if (added.current) return;
    added.current = true;
    setAdding(true);
    // A card picked from the Pokémon sets keeps its picture and id, unless it was changed into another card.
    const same = extra && ['name', 'set', 'cardNumber'].every((k) => form[k].trim() === (card[k] || ''));
    addCard({ ...buildCard(form, { category, fromPsa: result.source === 'psa', company: grader, byHand }), ...(same ? extra : {}) });
    done();
    navigation.popToTop();
  };

  return (
    <Page>
      <View style={styles.stage}>
        {photoUri ? <Image source={{ uri: photoUri }} style={styles.photo} resizeMode="contain" accessibilityLabel="The photo you took" /> : <Slab card={draft} imageUrl={extra?.imageUrl} width={132} />}
        <View style={styles.about}>
          <View style={[styles.badge, { backgroundColor: badge.color }]}><Txt variant="small" style={styles.badgeText}>{badge.text}</Txt></View>
          <Txt variant="small">{extra ? 'Check the details, add the grade if it has one, then add it.' : SOURCE_TEXT[result.source]}</Txt>
          {population && <Txt variant="small">{population}</Txt>}
        </View>
      </View>
      {result.notes.map((n) => <Txt key={n} variant="small" style={styles.note}>{n}</Txt>)}
      {verify && (
        <Button title={`Open ${company} Verification`} variant="secondary" accessibilityRole="link" accessibilityHint="Opens the grading company’s website"
          onPress={() => { setLinkError(null); Linking.openURL(verify).catch(() => setLinkError(`Couldn’t open ${verify}`)); }} />
      )}
      {linkError && <Txt variant="small" style={styles.note}>{linkError}</Txt>}

      {FIELDS.map(([key, name]) => (
        <Field key={key} label={key === 'certNumber' ? `${company || 'PSA'} ${name}` : name} value={form[key]} onChangeText={update(key)}
          placeholder={key === 'gradeValue' ? 'Like PSA 10; empty for raw' : 'Unknown'} keyboardType={key === 'certNumber' || key === 'year' ? 'number-pad' : 'default'} />
      ))}

      <View style={styles.block}>
        <Txt variant="small">Autograph</Txt>
        <Chips options={AUTOGRAPHS} value={form.autograph} onChange={update('autograph')} label="Autograph" />
      </View>
      {form.autograph === 'graded' && (
        <View style={styles.block}>
          <Txt variant="small">Signature grade</Txt>
          <Chips options={AUTO_GRADES.map((g) => [g, g])} value={form.autoGrade} onChange={update('autoGrade')} label="Signature grade" />
        </View>
      )}
      <View style={styles.block}>
        <Txt variant="small">Type</Txt>
        <Chips options={CATEGORIES} value={category} onChange={setCategory} label="Type" />
      </View>

      {owned.slab ? (
        <Txt style={styles.owned} accessibilityRole="alert">This slab is already in your collection (cert {owned.slab.certNumber}). Adding it again makes a second entry.</Txt>
      ) : owned.copies > 0 ? (
        <Txt style={styles.owned}>You already have {owned.copies} of these. Adding makes {owned.copies + 1}.</Txt>
      ) : null}
      <Button title={byHand ? 'Add to Collection' : 'Looks Right: Add to Collection'} disabled={adding || !form.name.trim()} onPress={add} />
      <Button title={byHand ? 'Cancel' : 'Scan Again'} variant="secondary" onPress={() => navigation.goBack()} />
      <Txt variant="small" style={styles.centre}>{account ? 'It will show up in CardBase on your PC.' : 'Saved on this phone. Go to Sync to send it to your PC.'}</Txt>

      {!grader && !byHand && <View style={styles.centreBox}><LinkText onPress={() => setShowText((s) => !s)}>{showText ? 'Hide' : 'Show'} recognised text</LinkText></View>}
      {showText && <Txt variant="tiny" style={styles.raw}>{lines.join('\n') || '(none)'}</Txt>}
    </Page>
  );
}

const styles = StyleSheet.create({
  stage: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  photo: { width: 132, height: 185, backgroundColor: colors.surface, borderRadius: radius.md },
  about: { flex: 1, gap: 8 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  badgeText: { color: '#fff', fontWeight: '700' },
  block: { gap: 8 },
  note: { color: colors.warning },
  owned: { color: colors.warning, fontWeight: '600' },
  centre: { textAlign: 'center' },
  centreBox: { alignItems: 'center' },
  raw: { fontFamily: 'monospace' },
});
