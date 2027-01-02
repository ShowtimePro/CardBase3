import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View, FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCollection } from '../sync/CollectionContext';
import { cardTitle, gradeLabel } from '../sync/cardModel';
import { filterCards, sortCards } from '../sync/syncCore';
import { tradeTotals } from '../lib/trade';
import { amount, money, pct, plural } from '../lib/format';
import { Button, Empty, Field, Page, Panel, Row, Section, Txt } from '../ui/parts';
import { X } from '../ui/icons';
import Slab from '../ui/Slab';
import { colors, space } from '../theme';

const SAY = { fair: ['Fair trade', colors.text], 'favours-you': ['Good for you', colors.gain], 'favours-them': ['Good for them', colors.loss] };

/** What you give against what you get, at your CardBase prices. */
export default function TradeScreen() {
  const { cards } = useCollection();
  const insets = useSafeAreaInsets();
  const [give, setGive] = useState([]);
  const [get, setGet] = useState([]);
  const [cashGive, setCashGive] = useState('');
  const [cashGet, setCashGet] = useState('');
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const t = tradeTotals(give, get, amount(cashGive), amount(cashGet));
  const started = t.give > 0 && t.get > 0;
  const options = picking ? sortCards(filterCards(cards, query, gradeLabel).filter((c) => !give.some((g) => g.key === c.id)), 'value') : [];
  const pick = (c) => {
    setGive((l) => [...l, { key: c.id, label: cardTitle(c), note: gradeLabel(c), quantity: 1, value: typeof c.marketValue === 'number' ? c.marketValue : undefined }]);
    setPicking(false);
    setQuery('');
  };
  const addGet = () => {
    setGet((l) => [...l, { key: `get-${Date.now()}-${l.length}`, label: name.trim(), quantity: 1, value: amount(value) || undefined }]);
    setName('');
    setValue('');
  };
  const items = (list, setList) => list.length > 0 && (
    <Panel>
      {list.map((i) => (
        <Row key={i.key} title={i.label} note={i.note} right={(
          <View style={styles.right}>
            <Txt variant="number">{i.value === undefined ? 'No price' : money(i.value)}</Txt>
            <Pressable onPress={() => setList((l) => l.filter((x) => x.key !== i.key))} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Take out ${i.label}`}><X size={18} color={colors.muted} /></Pressable>
          </View>
        )} />
      ))}
    </Panel>
  );
  return (
    <Page>
      <View>
        <Txt variant="title" style={started && { color: SAY[t.verdict][1] }}>{started ? SAY[t.verdict][0] : 'Add both sides'}</Txt>
        <Txt variant="small">{started ? `You give ${money(t.give)} and get ${money(t.get)}${t.pct === null ? '' : ` (${pct(t.pct)})`}.` : t.give > 0 ? `You give ${money(t.give)}. Now add what you get.` : t.get > 0 ? `You get ${money(t.get)}. Now add what you give.` : 'CardBase adds up each side and says who comes out ahead.'}</Txt>
        {t.unpriced > 0 && <Txt variant="small" style={{ color: colors.warning }}>{plural(t.unpriced, 'card has', 'cards have')} no price, so this isn’t the full picture.</Txt>}
      </View>
      <Section title="You give">
        {items(give, setGive)}
        <Button title="Choose From My Cards" variant="secondary" onPress={() => setPicking(true)} />
        <Field label="Cash you add" value={cashGive} onChangeText={setCashGive} keyboardType="decimal-pad" placeholder="0.00" />
      </Section>
      <Section title="You get">
        {items(get, setGet)}
        <View style={styles.pair}>
          <Field label="Card" value={name} onChangeText={setName} placeholder="Their card" style={styles.wide} />
          <Field label="Worth" value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder="0.00" style={styles.narrow} />
        </View>
        <Button title="Add Their Card" variant="secondary" disabled={!name.trim()} onPress={addGet} />
        <Field label="Cash they add" value={cashGet} onChangeText={setCashGet} keyboardType="decimal-pad" placeholder="0.00" />
      </Section>

      <Modal visible={picking} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPicking(false)}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
          <View style={styles.sheetTop}>
            <Field label="Search your cards" value={query} onChangeText={setQuery} autoCorrect={false} />
            <Button title="Cancel" variant="secondary" onPress={() => setPicking(false)} />
          </View>
          <FlatList data={options} keyExtractor={(c) => c.id} keyboardShouldPersistTaps="handled" ListEmptyComponent={<Empty title="No cards to choose" />}
            renderItem={({ item }) => (
              <Pressable onPress={() => pick(item)} accessibilityRole="button" style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.raised }]}>
                <Slab card={item} width={42} />
                <View style={styles.wide}><Txt variant="strong" numberOfLines={2}>{cardTitle(item)}</Txt><Txt variant="small">{gradeLabel(item)}</Txt></View>
                <Txt variant="number">{money(item.marketValue)}</Txt>
              </Pressable>
            )} />
        </View>
      </Modal>
    </Page>
  );
}
const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.md },
  wide: { flex: 2, minWidth: 0 },
  narrow: { flex: 1, minWidth: 0 },
  right: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sheet: { flex: 1, backgroundColor: colors.surface },
  sheetTop: { padding: space.lg, gap: space.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, paddingVertical: 10 },
});
