import React, { useState } from 'react';
import { View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { newId } from '../sync/actions';
import { gradeLabel, parseGrade } from '../sync/cardModel';
import { watchRows } from '../lib/extras';
import { amount, money } from '../lib/format';
import { openLink, soldUrl } from '../lib/links';
import { confirmAsk } from '../dialogs';
import { Button, Change, Chips, done, Empty, Field, Page, Txt } from '../ui/parts';
import { ExternalLink } from '../ui/icons';
import { colors } from '../theme';

const CATEGORIES = [['sports', 'Sports'], ['pokemon', 'Pokémon'], ['other', 'Other']];

/** Adds a card to the watchlist, or changes the buy target of one that's there. params: { id } or { query, category } to start from. */
export default function WatchItemScreen({ route, navigation }) {
  const { id, query: startQuery = '', category: startCategory = 'sports' } = route.params || {};
  const { extras, act, canEdit } = useCollection();
  const row = id ? watchRows(extras.watchlist, extras.alerts).find((r) => r.item.id === id) : null;
  const [query, setQuery] = useState(startQuery);
  const [grade, setGrade] = useState('');
  const [category, setCategory] = useState(startCategory);
  const [target, setTarget] = useState(row?.target ? String(row.target) : '');
  if (id && !row) return <Page><Empty title="Not on your watchlist" text="It was taken off." /></Page>;
  if (!canEdit) return <Page><Empty title="Sign in first" text="Your watchlist belongs to your account. Pair and sign in to change it."><Button title="Go to Sync" onPress={() => navigation.navigate('Sync')} /></Empty></Page>;

  const price = amount(target);
  const badTarget = target.trim() !== '' && price <= 0;
  const targetFor = (item) => act({ type: 'setTarget', watchId: item.id, alert: price > 0 ? { id: newId(), kind: 'watch', targetId: item.id, label: `${item.query} ${gradeLabel(item)}`, direction: 'below', price } : null });
  const save = () => {
    if (row) {
      if (price !== (row.target || 0)) targetFor(row.item);
    } else {
      const g = parseGrade(grade);
      const item = { id: newId(), query: query.trim().slice(0, 250), category, gradeCompany: g.gradeCompany, gradeValue: g.gradeValue };
      act({ type: 'addWatch', watch: item });
      if (price > 0) targetFor(item);
    }
    done();
    navigation.goBack();
  };
  const remove = () => confirmAsk('Stop watching?', `${row.item.query} will come off your watchlist, here and on your PC.`, 'Remove', () => { navigation.goBack(); act({ type: 'removeWatch', id }); });

  return (
    <Page>
      {row ? (
        <View>
          <Txt variant="heading">{row.item.query}</Txt>
          <Txt variant="small">{gradeLabel(row.item)}</Txt>
          <Txt variant="hero">{row.value === null ? 'Not priced' : money(row.value)}</Txt>
          {row.value === null ? <Txt variant="small">Your PC prices it at its next price update.</Txt> : <Change change={row.change} />}
        </View>
      ) : (
        <>
          <Field label="Card" value={query} onChangeText={setQuery} placeholder="2020 Example Chrome Player #12" maxLength={250} autoCorrect={false} />
          <Field label="Grade (like PSA 10; empty for raw)" value={grade} onChangeText={setGrade} placeholder="Raw" autoCorrect={false} />
          <View style={{ gap: 8 }}><Txt variant="small">Type</Txt><Chips options={CATEGORIES} value={category} onChange={setCategory} label="Type" /></View>
        </>
      )}
      <Field label="Buy at (your target price)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="No target" />
      <Txt variant="small" style={badTarget && { color: colors.warning }}>{badTarget ? 'Enter a price, like 45.50.' : 'Your PC tells you when it drops to this price. Leave it empty for no target.'}</Txt>
      <Button title={row ? 'Save' : 'Add to Watchlist'} disabled={badTarget || (!row && !query.trim())} onPress={save} />
      {row && <Button title="See Sold Prices" icon={ExternalLink} variant="secondary" onPress={() => openLink(soldUrl({ ...row.item, name: row.item.query }))} />}
      {row && <Button title="Remove From Watchlist" variant="danger" onPress={remove} />}
    </Page>
  );
}
