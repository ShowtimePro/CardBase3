import React, { useState } from 'react';
import { useCollection } from '../sync/CollectionContext';
import { byGrade, bySet, byYearBought, mostValuable, performers, players, summary } from '../lib/portfolio';
import { cardTitle } from '../sync/cardModel';
import { money, pct, plural, signedMoney } from '../lib/format';
import { Chips, Empty, Page, Panel, Row, Section, ShareRow, toneOf, Txt } from '../ui/parts';

const SPLITS = { grade: ['By grade', byGrade], set: ['By set', bySet], year: ['By year bought', byYearBought] };

/** Which buys worked, and where the value sits. */
export default function InsightsScreen({ navigation }) {
  const { cards } = useCollection();
  const [split, setSplit] = useState('grade');
  const s = summary(cards);
  if (!s.value) return <Page><Empty title="Nothing to work out yet" text="Insights start once your PC has priced some cards." /></Page>;
  const { best, worst } = performers(cards);
  const top5 = mostValuable(cards, 5).length === 5 ? Math.round((summary(mostValuable(cards, 5)).value / s.value) * 100) : null;
  const lead = players(cards)[0];
  const rows = (list) => <Panel>{list.map((p) => <Row key={p.card.id} title={cardTitle(p.card)} note={`Paid ${money(p.card.purchasePrice)}, now ${money(p.card.marketValue)}`} right={<Txt variant="number" style={{ color: toneOf(p.gain) }}>{pct(p.roi)}</Txt>} onPress={() => navigation.navigate('Card', { cardId: p.card.id })} />)}</Panel>;
  return (
    <Page>
      <Txt>{lead ? `${lead.label} is ${Math.round(lead.share)}% of your collection’s value.` : ''}{top5 !== null && cards.length > 5 ? ` Your five most valuable cards are ${top5}%.` : ''}</Txt>
      {best.length > 0 && <Section title="Best buys">{rows(best)}</Section>}
      {worst.length > 0 && <Section title="Losing buys">{rows(worst)}</Section>}
      {!best.length && !worst.length && <Txt variant="small">Add what you paid for your cards to see which buys worked.</Txt>}
      <Section title="Where the value is">
        <Chips options={Object.entries(SPLITS).map(([id, [name]]) => [id, name])} value={split} onChange={setSplit} label="Split by" />
        <Panel>
          {SPLITS[split][1](cards).slice(0, 12).map((b) => <ShareRow key={b.label} label={b.label} value={money(b.value, { short: true })} share={b.share} note={<Txt variant="small">{plural(b.count, 'card')} · {Math.round(b.share)}%{b.gainPct === null ? '' : ` · ${signedMoney(b.gain, { short: true })} (${pct(b.gainPct)})`}</Txt>} />)}
        </Panel>
      </Section>
    </Page>
  );
}
