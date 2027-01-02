import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { day, money } from '../lib/format';
import { colors } from '../theme';
import { Txt } from './parts';

/** One line over time. Touch it to read a day's value. points: [{ date, value }], oldest first, two or more. */
export function LineChart({ points, width, height = 150 }) {
  const [at, setAt] = useState(null);
  const pad = 8;
  const t = points.map((p) => Date.parse(p.date));
  const v = points.map((p) => p.value);
  const lo = Math.min(...v), hi = Math.max(...v);
  const span = hi - lo || Math.max(1, hi * 0.1);
  const x = (i) => pad + ((t[i] - t[0]) / (t[t.length - 1] - t[0] || 1)) * (width - pad * 2);
  const y = (i) => (hi === lo ? height / 2 : pad + ((hi - v[i]) / span) * (height - pad * 2));
  const line = points.map((_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(i).toFixed(1)}`).join('');
  const last = points.length - 1;
  const touch = (e) => {
    const px = e.nativeEvent.locationX;
    let best = 0;
    for (let i = 1; i <= last; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setAt(best);
  };
  const shown = at !== null && at <= last ? at : last;
  const first = points[0];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Value from ${day(first.date)}, ${money(first.value)}, to ${day(points[last].date)}, ${money(points[last].value)}. Low ${money(lo)}, high ${money(hi)}.`}>
      <View style={styles.read}><Txt variant="small">{day(points[shown].date)}</Txt><Txt variant="number">{money(points[shown].value)}</Txt></View>
      <View style={{ width, height }} onStartShouldSetResponder={() => true} onResponderGrant={touch} onResponderMove={touch} onResponderRelease={() => setAt(null)} onResponderTerminate={() => setAt(null)}>
        <Svg width={width} height={height} pointerEvents="none">
          <Defs><LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={colors.brandFrom} stopOpacity="0.28" /><Stop offset="1" stopColor={colors.brandFrom} stopOpacity="0" /></LinearGradient></Defs>
          <Path d={`${line}L${x(last)} ${height}L${x(0)} ${height}Z`} fill="url(#fade)" />
          <Path d={line} stroke={colors.link} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {at !== null && <Line x1={x(shown)} x2={x(shown)} y1={0} y2={height} stroke={colors.hint} strokeWidth={1} />}
          <Circle cx={x(shown)} cy={y(shown)} r={5} fill={colors.link} stroke={colors.bg} strokeWidth={2} />
        </Svg>
      </View>
      <View style={styles.read}><Txt variant="tiny">{day(first.date)}</Txt><Txt variant="tiny">{day(points[last].date)}</Txt></View>
    </View>
  );
}

/** A tiny trend with no labels, beside a number that says the same. */
export function Spark({ values, width = 64, height = 26, color = colors.link }) {
  if (!Array.isArray(values) || values.length < 2) return null;
  const lo = Math.min(...values), span = Math.max(...values) - lo || 1;
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${(2 + (i / (values.length - 1)) * (width - 4)).toFixed(1)} ${(2 + (1 - (v - lo) / span) * (height - 4)).toFixed(1)}`).join('');
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Svg width={width} height={height}><Path d={d} stroke={color} strokeWidth={1.75} fill="none" strokeLinejoin="round" strokeLinecap="round" /></Svg></View>;
}

const styles = StyleSheet.create({ read: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' } });
