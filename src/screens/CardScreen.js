import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useHeaderHeight } from '@react-navigation/elements';
import { LinearGradient } from 'expo-linear-gradient';
import { useCollection } from '../sync/CollectionContext';
import { cardTitle, gradeLabel } from '../sync/cardModel';
import { verifyUrl } from '../recognition/slabBarcode';
import { cardChange, lineValue } from '../lib/portfolio';
import { day, money, plural, signedMoney } from '../lib/format';
import { openLink, soldUrl } from '../lib/links';
import { worthGrading } from '../lib/worth';
import { tcgdex } from '../services/tcgdex';
import { Button, Change, Empty, Fact, Page, Panel, Row, Section, toneOf, Txt } from '../ui/parts';
import { Award, Banknote, Bell, Calculator, ExternalLink } from '../ui/icons';
import Slab from '../ui/Slab';
import { colors, space } from '../theme';

const VERDICT = { yes: ['Worth grading', colors.gain], maybe: ['Close call', colors.warning], no: ['Not worth grading', colors.loss], unknown: ['Not known yet', colors.muted] };
export const variantName = (v) => v.replace(/([A-Z])/g, ' $1').replace('1st', '1st ').replace(/\s+/g, ' ').trim().replace(/^./, (x) => x.toUpperCase());

/** One card: big picture, what it's worth, and everything known about it. */
export default function CardScreen({ route, navigation }) {
  const { cards, extras, canEdit } = useCollection();
  const header = useHeaderHeight();
  const card = cards.find((c) => c.id === route.params.cardId);
  const tcg = card?.category === 'pokemon' ? card.pokemonTcgId : null;
  const [prices, setPrices] = useState(null);
  useEffect(() => {
    let live = true;
    setPrices(null);
    if (tcg) tcgdex.card(tcg).then((p) => live && setPrices(p.variants.filter((v) => v.market !== null))).catch(() => undefined);
    return () => { live = false; };
  }, [tcg]);
  if (!card) return <Page style={{ paddingTop: header }}><Empty title="This card is gone" text="It’s no longer in your collection." /></Page>;

  const alerts = extras.alerts.filter((a) => a.kind === 'card' && a.targetId === card.id);
  const q = card.quantity || 1;
  const priced = typeof card.marketValue === 'number';
  const cost = typeof card.purchasePrice === 'number' ? card.purchasePrice : null;
  const graded = card.gradeCompany && card.gradeCompany !== 'Raw';
  const verify = graded && card.certNumber ? verifyUrl(card.gradeCompany, card.certNumber) : null;
  const pop = card.gradeCompany === 'PSA' && card.psaPop?.cert === card.certNumber && typeof card.psaPop?.total === 'number' ? card.psaPop : null;
  const worth = !graded && card.gradeCheck ? worthGrading(card.marketValue, card.gradeCheck) : null;

  return (
    <Page style={styles.page}>
      <LinearGradient colors={[`${colors.brandFrom}40`, `${colors.brandTo}1F`, colors.bg]} locations={[0, 0.5, 1]} style={styles.glow} />
      <View style={[styles.stage, { paddingTop: header + space.sm }]}><Slab card={card} width={212} /></View>
      <View style={styles.head}>
        <Txt variant="title" style={styles.centre} accessibilityRole="header">{card.name}</Txt>
        <Txt variant="small" style={styles.centre}>{cardTitle({ ...card, name: '' }) || 'No set details'}</Txt>
        <Txt variant="hero" style={styles.value}>{priced ? money(card.marketValue) : 'Not priced'}</Txt>
        {priced ? <Change change={cardChange(card)} /> : <Txt variant="small" style={styles.centre}>Your PC prices it at its next price update.</Txt>}
      </View>

      <View style={styles.actions}>
        <Button title="Edit" variant="secondary" style={styles.action} onPress={() => navigation.navigate('EditCard', { cardId: card.id })} />
        <Button title="Sold Prices" icon={ExternalLink} variant="secondary" style={styles.action} accessibilityLabel="See sold prices on eBay" onPress={() => openLink(soldUrl(card))} />
      </View>

      {canEdit && (
        <View style={styles.actions}>
          <Button title="Sold It" icon={Banknote} variant="secondary" style={styles.action} accessibilityLabel="Record a sale of this card" onPress={() => navigation.navigate('Sell', { cardId: card.id })} />
          <Button title="Price Alert" icon={Bell} variant="secondary" style={styles.action} onPress={() => navigation.navigate('AlertEdit', { cardId: card.id })} />
        </View>
      )}

      <Panel>
        <Fact label="Grade" value={gradeLabel(card)} />
        {q > 1 && <Fact label="Copies" value={priced ? `${q} · ${money(lineValue(card))} in all` : String(q)} />}
        <Fact label="You paid" value={cost === null ? 'Not added' : `${money(cost)}${q > 1 ? ' each' : ''}`} />
        {cost !== null && priced && <Fact label="Gain" value={signedMoney((card.marketValue - cost) * q)} tone={toneOf(card.marketValue - cost)} />}
        {card.certNumber ? <Fact label="Cert number" value={card.certNumber} /> : null}
        {pop ? <Fact label="PSA population" value={`${pop.total.toLocaleString('en-US')}${typeof pop.higher === 'number' ? ` · ${pop.higher.toLocaleString('en-US')} higher` : ''}`} /> : null}
        {alerts.map((a) => <Fact key={a.id} label={a.triggeredAt ? 'Alert went off' : 'Alert'} value={`${a.direction === 'above' ? 'Rises to' : 'Drops to'} ${money(a.price)}`} />)}
        {card.binder ? <Fact label="Binder" value={card.binder} /> : null}
        {priced && day(card.marketUpdatedAt) ? <Fact label="Priced" value={`${day(card.marketUpdatedAt)}${card.marketCount > 0 ? ` from ${plural(card.marketCount, 'sale')}` : ''}`} /> : null}
        {day(card.addedAt) ? <Fact label="Added" value={day(card.addedAt)} /> : null}
      </Panel>

      {worth && (
        <Section title="Worth grading?">
          <Panel>
            <Row icon={Award} tint={VERDICT[worth.verdict][1]} title={VERDICT[worth.verdict][0]} note={worth.note || 'After $35 in fees and shipping, at typical odds'} right={worth.gain === null ? undefined : signedMoney(worth.gain, { short: true })} />
            {['psa10', 'psa9', 'psa8'].filter((k) => typeof card.gradeCheck[k] === 'number').map((k) => <Fact key={k} label={`PSA ${k.slice(3)} sells for`} value={money(card.gradeCheck[k])} />)}
          </Panel>
        </Section>
      )}

      {prices?.length > 0 && (
        <Section title="TCGplayer today">
          <Panel>{prices.map((v) => <Fact key={v.variant} label={variantName(v.variant)} value={money(v.market)} />)}</Panel>
          <Txt variant="tiny">Prices for ungraded copies.</Txt>
        </Section>
      )}

      <Panel>
        <Row icon={Calculator} title="What would I make selling it?" onPress={() => navigation.navigate('Flip', { sale: card.marketValue, buy: cost })} />
        {verify && <Row icon={ExternalLink} title={`Check the cert with ${card.gradeCompany}`} onPress={() => openLink(verify)} />}
      </Panel>
      {card.notes ? <Section title="Notes"><Txt>{card.notes}</Txt></Section> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 0 },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 470 },
  stage: { alignItems: 'center' },
  head: { alignItems: 'center', gap: 2 },
  centre: { textAlign: 'center' },
  value: { marginTop: space.sm },
  actions: { flexDirection: 'row', gap: space.md },
  action: { flex: 1 },
});
