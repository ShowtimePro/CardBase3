import React, { useMemo } from 'react';
import { useCollection } from '../sync/CollectionContext';
import { alertRows } from '../lib/extras';
import { day, money } from '../lib/format';
import { Page, Panel, Row, Section, Txt } from '../ui/parts';
import { FromPcEmpty } from '../ui/FromPc';
import { Bell, BellRing } from '../ui/icons';
import { colors } from '../theme';

/** Price alerts set on the PC: the ones that went off, then the ones waiting. */
export default function AlertsScreen({ navigation }) {
  const { cards, extras } = useCollection();
  const { hit, waiting } = useMemo(() => alertRows(extras.alerts, cards, extras.watchlist), [extras, cards]);
  if (!hit.length && !waiting.length) return <FromPcEmpty navigation={navigation} title="No price alerts" text="Set one on a card or watchlist item on your PC and it shows up here." />;
  const rows = (list, icon, tint) => (
    <Panel>
      {list.map(({ alert: a, value }) => {
        const mine = a.kind === 'card' && cards.some((c) => c.id === a.targetId);
        return (
          <Row key={a.id} icon={icon} tint={tint} title={a.label}
            note={a.triggeredAt ? `${a.direction === 'above' ? 'Rose to' : 'Dropped to'} ${money(a.triggeredValue ?? a.price)} on ${day(a.triggeredAt)}` : `${a.direction === 'above' ? 'When it rises to' : 'When it drops to'} ${money(a.price)}`}
            right={typeof value === 'number' ? money(value) : undefined}
            onPress={mine ? () => navigation.navigate('Card', { cardId: a.targetId }) : undefined} />
        );
      })}
    </Panel>
  );
  return (
    <Page>
      {hit.length > 0 && <Section title="Went off">{rows(hit, BellRing, colors.gain)}</Section>}
      {waiting.length > 0 && <Section title="Waiting">{rows(waiting, Bell, colors.muted)}</Section>}
      <Txt variant="small">Your PC checks these when it updates prices. Set or change them there.</Txt>
    </Page>
  );
}
