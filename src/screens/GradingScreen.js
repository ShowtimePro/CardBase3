import React from 'react';
import { useCollection } from '../sync/CollectionContext';
import { daysOut } from '../lib/extras';
import { day, plural } from '../lib/format';
import { Fact, Page, Panel, Section, Txt } from '../ui/parts';
import { FromPcEmpty } from '../ui/FromPc';

const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Batches at the grader, then the ones that came back. */
export default function GradingScreen({ navigation }) {
  const { extras } = useCollection();
  if (!extras.grading.length) return <FromPcEmpty navigation={navigation} title="No grading batches" text="Record a submission under Grading on your PC and it shows up here." />;
  const list = [...extras.grading].sort((a, b) => (a.status === 'sent' ? 0 : 1) - (b.status === 'sent' ? 0 : 1) || String(b.sentAt).localeCompare(String(a.sentAt)));
  return (
    <Page>
      {list.map((b) => {
        const days = daysOut(b, localDay());
        const items = Array.isArray(b.items) ? b.items : [];
        return (
          <Section key={b.id} title={[b.company, b.service].filter(Boolean).join(' ')}>
            <Txt variant="small">{b.status === 'sent' ? `Sent ${day(b.sentAt)}${days === null ? '' : ` · out ${plural(days, 'day')}`}` : `Back ${day(b.returnedAt) || ''}${days === null ? '' : ` · took ${plural(days, 'day')}`}`}</Txt>
            <Panel>{items.map((i, n) => <Fact key={n} label={i.label} value={i.result || (b.status === 'sent' ? 'At the grader' : '—')} />)}</Panel>
          </Section>
        );
      })}
    </Page>
  );
}
