import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { alertRows } from '../lib/extras';
import { day, money } from '../lib/format';
import { Button, Page, Panel, Row, Section, Txt } from '../ui/parts';
import { FromPcEmpty } from '../ui/FromPc';
import { Bell, BellRing, X } from '../ui/icons';
import { confirmAsk } from '../dialogs';
import { colors } from '../theme';

/** Price alerts set on the PC: the ones that went off, then the ones waiting. */
export default function AlertsScreen({ navigation }) {
  const { cards, extras, act, canEdit } = useCollection();
  const { hit, waiting } = useMemo(() => alertRows(extras.alerts, cards, extras.watchlist), [extras, cards]);
  if (!hit.length && !waiting.length) return <FromPcEmpty navigation={navigation} title="No price alerts" text="Open one of your cards and tap Price Alert, or set a target on your watchlist."><Button title="Choose a Card" onPress={() => navigation.navigate('Collection')} /></FromPcEmpty>;
  const rows = (list, icon, tint) => (
    <Panel>
      {list.map(({ alert: a, value }) => {
        const mine = a.kind === 'card' && cards.some((c) => c.id === a.targetId);
        return (
          <Row key={a.id} icon={icon} tint={tint} title={a.label}
            note={a.waiting ? `${a.direction === 'above' ? 'When it rises to' : 'When it drops to'} ${money(a.price)} · waiting for your PC` : a.triggeredAt ? `${a.direction === 'above' ? 'Rose to' : 'Dropped to'} ${money(a.triggeredValue ?? a.price)} on ${day(a.triggeredAt)}` : `${a.direction === 'above' ? 'When it rises to' : 'When it drops to'} ${money(a.price)}`}
            right={(
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                {typeof value === 'number' && <Txt variant="number">{money(value)}</Txt>}
                {canEdit && <Pressable hitSlop={12} accessibilityRole="button" accessibilityLabel={`Delete the alert on ${a.label}`} onPress={() => confirmAsk('Delete this alert?', a.label, 'Delete', () => act({ type: 'removeAlert', id: a.id }))}><X size={18} color={colors.muted} /></Pressable>}
              </View>
            )}
            onPress={mine ? () => navigation.navigate('Card', { cardId: a.targetId }) : a.kind === 'watch' ? () => navigation.navigate('WatchItem', { id: a.targetId }) : undefined} />
        );
      })}
    </Panel>
  );
  return (
    <Page>
      {hit.length > 0 && <Section title="Went off">{rows(hit, BellRing, colors.gain)}</Section>}
      {waiting.length > 0 && <Section title="Waiting">{rows(waiting, Bell, colors.muted)}</Section>}
      <Txt variant="small">Your PC checks these when it updates prices.</Txt>
    </Page>
  );
}
