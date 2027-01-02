// The small set of parts every screen is built from.
import React from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { money, pct, signedMoney } from '../lib/format';
import { cardTitle, gradeLabel } from '../sync/cardModel';
import { cardChange, lineValue } from '../lib/portfolio';
import { colors, radius, space, type } from '../theme';
import { ChevronRight } from './icons';
import Slab from './Slab';

export const tap = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined); };
export const done = () => { if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); };

export const Txt = ({ variant = 'body', style, ...props }) => <Text style={[type[variant], style]} {...props} />;

/** A scrolling page. Tab pages set `top` for the space above their own title. */
export function Page({ top = false, children, style, ...props }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.page} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.pageInner, { paddingTop: top ? insets.top + space.lg : space.lg, paddingBottom: (top ? 0 : insets.bottom) + space.xxl }, style]} {...props}>
      {children}
    </ScrollView>
  );
}

const press = (pressed) => (pressed ? { opacity: 0.65 } : null);

export function Button({ title, onPress, variant = 'primary', disabled, busy, icon: Icon, style, accessibilityLabel, ...props }) {
  const ink = { primary: '#fff', secondary: colors.link, danger: colors.danger }[variant];
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={accessibilityLabel || title} accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      style={({ pressed }) => [styles.button, variant === 'primary' ? styles.primary : styles.outline, disabled && styles.off, press(pressed), style]} {...props}>
      {busy ? <ActivityIndicator color={ink} /> : <>{Icon && <Icon size={18} color={ink} />}<Text style={[styles.buttonText, { color: ink }]}>{title}</Text></>}
    </Pressable>
  );
}

/** One choice out of a few, as pills. options: [[id, label], …] */
export function Chips({ options, value, onChange, label, scroll = false, style }) {
  const chips = options.map(([id, text]) => (
    <Pressable key={id} onPress={() => { tap(); onChange(id); }} hitSlop={{ top: 4, bottom: 4 }} accessibilityRole="radio" accessibilityLabel={text} accessibilityState={{ selected: value === id, checked: value === id }}
      style={({ pressed }) => [styles.chip, value === id && styles.chipOn, press(pressed)]}>
      <Text style={[styles.chipText, value === id && styles.chipTextOn]}>{text}</Text>
    </Pressable>
  ));
  const group = { accessibilityRole: 'radiogroup', accessibilityLabel: label };
  if (scroll) return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.bleed, style]} contentContainerStyle={styles.chipsScroll} {...group}>{chips}</ScrollView>;
  return <View style={[styles.chips, style]} {...group}>{chips}</View>;
}

export function Field({ label, style, inputStyle, ...props }) {
  return (
    <View style={[styles.field, style]}>
      <Txt variant="small">{label}</Txt>
      <TextInput style={[styles.input, props.multiline && styles.multiline, inputStyle]} accessibilityLabel={label} placeholderTextColor={colors.hint} {...props} />
    </View>
  );
}

export const Section = ({ title, action, children, style }) => (
  <View style={[styles.section, style]}>
    <View style={styles.sectionHead}><Txt variant="heading" accessibilityRole="header">{title}</Txt>{action}</View>
    {children}
  </View>
);
export const LinkText = ({ children, onPress, ...props }) => (
  <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button" style={({ pressed }) => press(pressed)} {...props}><Text style={styles.link}>{children}</Text></Pressable>
);

/** Rows on one panel, with lines between them. */
export const Panel = ({ children, style }) => <View style={[styles.panel, style]}>{React.Children.toArray(children).map((c, i) => <View key={c.key ?? i} style={i > 0 && styles.line}>{c}</View>)}</View>;

export function Row({ icon: Icon, tint = colors.link, title, note, right, onPress, accessibilityLabel }) {
  const body = (
    <>
      {Icon && <Icon size={22} color={tint} />}
      <View style={styles.flex}><Txt variant="strong" numberOfLines={2}>{title}</Txt>{note ? <Txt variant="small">{note}</Txt> : null}</View>
      {typeof right === 'string' ? <Txt variant="number">{right}</Txt> : right}
      {onPress && <ChevronRight size={18} color={colors.hint} />}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [styles.row, pressed && styles.rowOn]}>{body}</Pressable>;
}
/** A fact and its value, e.g. on the card page. */
export const Fact = ({ label, value, tone }) => <View style={styles.fact} accessible><Txt variant="small">{label}</Txt><Txt variant="number" style={[styles.factValue, tone && { color: tone }]}>{value}</Txt></View>;

export const toneOf = (n) => (n > 0 ? colors.gain : n < 0 ? colors.loss : colors.muted);
/** "+$10.00 (+12.5%)", coloured; the sign carries the meaning without the colour. */
export const Change = ({ change, short, percentOnly, style }) => (change ? (
  <Text style={[styles.change, { color: toneOf(change.diff) }, style]}>{percentOnly ? pct(change.pct) : `${signedMoney(change.diff, { short })} (${pct(change.pct)})`}</Text>
) : null);

export const cardLabel = (c) => `${cardTitle(c)}, ${gradeLabel(c)}${typeof c.marketValue === 'number' ? `, ${money(c.marketValue)}` : ', not priced'}`;

/** A card on a shelf or in the grid: slab, name, value. */
export function CardTile({ card, width, onPress, onLongPress }) {
  const change = cardChange(card);
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400} accessibilityRole="button" accessibilityLabel={cardLabel(card)} style={({ pressed }) => [{ width, gap: 6 }, press(pressed)]}>
      <Slab card={card} width={width} />
      <View>
        <Text numberOfLines={1} style={styles.tileName}>{card.name}</Text>
        <Text numberOfLines={1} style={type.tiny}>{[card.year, card.set].filter(Boolean).join(' ') || ' '}</Text>
      </View>
      <View style={styles.tileValue}>
        <Text style={styles.tileMoney}>{typeof card.marketValue === 'number' ? money(lineValue(card), { short: true }) : 'Not priced'}</Text>
        {change ? <Change change={change} percentOnly style={styles.tileChange} /> : null}
      </View>
    </Pressable>
  );
}

/** Cards side by side, running off the edge of the screen. */
export const Shelf = ({ cards, onOpen, width = 118 }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.shelf}>
    {cards.map((c) => <CardTile key={c.id} card={c} width={width} onPress={() => onOpen(c)} />)}
  </ScrollView>
);

/** One row per group with a bar for its share of the value. */
export const ShareRow = ({ label, value, share, note, color = colors.brandFrom, onPress }) => {
  const body = (
    <>
      <View style={styles.shareHead}><Txt variant="strong" numberOfLines={1} style={styles.flex}>{label}</Txt><Txt variant="number">{value}</Txt></View>
      <View style={styles.track}><View style={[styles.bar, { width: `${Math.min(100, Math.max(share, share > 0 ? 1.5 : 0))}%`, backgroundColor: color }]} /></View>
      {note ? <View>{note}</View> : null}
    </>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.share, pressed && styles.rowOn]}>{body}</Pressable> : <View style={styles.share}>{body}</View>;
};

/** How many copies, from 1 up to `max`. */
export function Stepper({ value, onChange, max = Infinity }) {
  const step = (sign, label, next, disabled) => (
    <Pressable onPress={() => { tap(); onChange(next); }} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={({ pressed }) => [styles.step, disabled && { opacity: 0.35 }, press(pressed)]}><Txt variant="heading">{sign}</Txt></Pressable>
  );
  return (
    <View style={styles.stepper}>
      {step('−', 'One fewer copy', value - 1, value <= 1)}
      <Txt variant="heading" style={styles.stepCount} accessibilityLabel={`${value} cop${value === 1 ? 'y' : 'ies'}`}>{value}</Txt>
      {step('+', 'One more copy', value + 1, value >= max)}
    </View>
  );
}
/** Beside something changed here that the PC hasn't applied yet. */
export const Waiting = () => <Txt variant="tiny" style={{ color: colors.link }}>Waiting for your PC</Txt>;

export const Empty = ({ title, text, children }) => <View style={styles.empty}><Txt variant="heading" style={styles.centre}>{title}</Txt>{text ? <Txt variant="small" style={styles.centre}>{text}</Txt> : null}{children}</View>;
export const Loading = ({ text }) => <View style={styles.empty}><ActivityIndicator color={colors.link} /><Txt variant="small">{text}</Txt></View>;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centre: { textAlign: 'center' },
  page: { flex: 1, backgroundColor: colors.bg },
  pageInner: { paddingHorizontal: space.lg, gap: space.lg },
  bleed: { marginHorizontal: -space.lg, flexGrow: 0 },
  button: { minHeight: 50, borderRadius: radius.md, paddingHorizontal: space.lg, flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: colors.primary },
  outline: { backgroundColor: colors.raised },
  buttonText: { fontSize: 16, fontWeight: '700' },
  off: { opacity: 0.45 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chipsScroll: { gap: space.sm, paddingHorizontal: space.lg },
  chip: { minHeight: 38, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.raised },
  chipOn: { backgroundColor: colors.text },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  chipTextOn: { color: colors.bg },
  field: { gap: 6 },
  input: { backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  section: { gap: space.md, marginTop: space.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { color: colors.link, fontSize: 15, fontWeight: '600' },
  panel: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, paddingVertical: 13, minHeight: 56 },
  rowOn: { backgroundColor: colors.raised },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.lg, paddingHorizontal: space.lg, paddingVertical: 13 },
  factValue: { flexShrink: 1, textAlign: 'right' },
  change: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  tileName: { color: colors.text, fontSize: 14, fontWeight: '600' },
  tileValue: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 4, flexWrap: 'wrap' },
  tileMoney: { color: colors.text, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  tileChange: { fontSize: 12 },
  shelf: { alignItems: 'flex-end', gap: 14, paddingHorizontal: space.lg },
  share: { paddingHorizontal: space.lg, paddingVertical: 13, gap: 8 },
  shareHead: { flexDirection: 'row', gap: space.md, alignItems: 'baseline' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.raised, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  step: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  stepCount: { minWidth: 32, textAlign: 'center' },
  empty: { alignItems: 'center', gap: space.md, paddingVertical: 48, paddingHorizontal: space.lg },
});
