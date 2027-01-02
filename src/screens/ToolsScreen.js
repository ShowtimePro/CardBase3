import React from 'react';
import { useCollection } from '../sync/CollectionContext';
import { Page, Panel, Row, Section, Txt } from '../ui/parts';
import { ArrowLeftRight, Award, Banknote, Bell, Calculator, Eye, Lightbulb, Package, RefreshCw, Users } from '../ui/icons';

export default function ToolsScreen({ navigation }) {
  const { extras } = useCollection();
  const count = (list) => (list.length ? list.length.toLocaleString('en-US') : undefined);
  const go = (name) => () => navigation.navigate(name);
  return (
    <Page top>
      <Txt variant="title" accessibilityRole="header">Tools</Txt>
      <Section title="From your PC">
        <Panel>
          <Row icon={Eye} title="Watchlist" note="Values and buy targets" right={count(extras.watchlist)} onPress={go('Watchlist')} />
          <Row icon={Bell} title="Price alerts" note="What went off, what’s waiting" right={count(extras.alerts)} onPress={go('Alerts')} />
          <Row icon={Banknote} title="Sales" note="What sold and what it made" right={count(extras.sales)} onPress={go('Sales')} />
          <Row icon={Package} title="Grading batches" note="What’s out and what came back" right={count(extras.grading)} onPress={go('Grading')} />
        </Panel>
      </Section>
      <Section title="Before you deal">
        <Panel>
          <Row icon={Calculator} title="Flip calculator" note="What you keep after fees" onPress={go('Flip')} />
          <Row icon={ArrowLeftRight} title="Trade check" note="Is this trade fair?" onPress={go('Trade')} />
          <Row icon={Award} title="Worth grading?" note="Which raw cards to send in" onPress={go('Worth')} />
        </Panel>
      </Section>
      <Section title="Your collection">
        <Panel>
          <Row icon={Users} title="Players" note="Value by player or Pokémon" onPress={go('Players')} />
          <Row icon={Lightbulb} title="Insights" note="Best buys, grades and sets" onPress={go('Insights')} />
        </Panel>
      </Section>
      <Section title="This phone"><Panel><Row icon={RefreshCw} title="Sync" note="Pair, sign in, sync now" onPress={go('Sync')} /></Panel></Section>
    </Page>
  );
}
