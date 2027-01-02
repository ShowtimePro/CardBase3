import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { cardTitle } from '../sync/cardModel';
import { DEFAULT_WORTH, worthGrading } from '../lib/worth';
import { amount, money, plural, signedMoney } from '../lib/format';
import { Empty, Field, Page, Panel, Row, Section, toneOf, Txt } from '../ui/parts';
import { colors, space } from '../theme';

const GROUPS = [['yes', 'Send these in', colors.gain], ['maybe', 'Close calls', colors.warning], ['no', 'Leave these raw', colors.muted]];

/** Raw cards the PC has checked, sorted by what grading would add. */
export default function WorthScreen({ navigation }) {
  const { cards } = useCollection();
  const [fee, setFee] = useState(String(DEFAULT_WORTH.gradingFee));
  const [ship, setShip] = useState(String(DEFAULT_WORTH.shipping));
  const raw = cards.filter((c) => !c.gradeCompany || c.gradeCompany === 'Raw');
  const results = useMemo(() => raw.map((card) => ({ card, r: worthGrading(card.marketValue, card.gradeCheck, { ...DEFAULT_WORTH, gradingFee: amount(fee), shipping: amount(ship) }) }))
    .sort((a, b) => (b.r.gain ?? -Infinity) - (a.r.gain ?? -Infinity)), [cards, fee, ship]);
  const unknown = results.filter((x) => x.r.verdict === 'unknown').length;
  return (
    <Page>
      <Txt>Compares each raw card with what its PSA grades sell for, after costs. It assumes 30% come back a 10, 45% a 9 and 15% an 8.</Txt>
      <View style={styles.pair}>
        <Field label="Grading fee" value={fee} onChangeText={setFee} keyboardType="decimal-pad" style={styles.half} />
        <Field label="Shipping per card" value={ship} onChangeText={setShip} keyboardType="decimal-pad" style={styles.half} />
      </View>
      {GROUPS.map(([id, title, tint]) => {
        const list = results.filter((x) => x.r.verdict === id);
        return list.length > 0 && (
          <Section key={id} title={title}>
            <Panel>{list.map(({ card, r }) => <Row key={card.id} title={cardTitle(card)} note={`${money(r.raw)} raw · about ${money(r.expected)} graded`} right={<Txt variant="number" style={{ color: id === 'maybe' ? tint : toneOf(r.gain) }}>{signedMoney(r.gain, { short: true })}</Txt>} onPress={() => navigation.navigate('Card', { cardId: card.id })} />)}</Panel>
          </Section>
        );
      })}
      {unknown > 0 && (unknown === results.length
        ? <Empty title="No cards checked yet" text="On your PC, open Grading and run Check my raw cards. The results come over at the next sync." />
        : <Txt variant="small">{plural(unknown, 'raw card')} can’t be judged yet. Check them on your PC under Grading.</Txt>)}
      {raw.length === 0 && <Empty title="No raw cards" text="Everything you have is already graded." />}
    </Page>
  );
}
const styles = StyleSheet.create({ pair: { flexDirection: 'row', gap: space.md }, half: { flex: 1, minWidth: 0 } });
