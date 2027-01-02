import React from 'react';
import { Page, Panel, Row, Section, Txt } from '../ui/parts';
import { ArrowLeftRight, Award, Calculator, Lightbulb, RefreshCw, Users } from '../ui/icons';

export default function ToolsScreen({ navigation }) {
  const go = (name) => () => navigation.navigate(name);
  return (
    <Page top>
      <Txt variant="title" accessibilityRole="header">Tools</Txt>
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
      <Section title="Your PC"><Panel><Row icon={RefreshCw} title="Sync" note="Pair, sign in, sync now" onPress={go('Sync')} /></Panel></Section>
    </Page>
  );
}
