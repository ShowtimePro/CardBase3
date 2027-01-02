import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { autoLabel } from '../recognition/autograph';
import { categoryColors, colors } from '../theme';

const gradeColor = (v) => (v === '10' ? colors.gold : v === '9' || v === '9.5' ? colors.silver : colors.text);
const initials = (name) => String(name || '?').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

/**
 * A card in its holder: the grade on a label across the top when it's graded, and
 * its picture (or its initials and number when there isn't one). `width` sizes it all.
 */
export default function Slab({ card, width, imageUrl = card.imageUrl, dim = false }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [imageUrl]);
  const graded = card.gradeCompany && card.gradeCompany !== 'Raw';
  const auto = autoLabel(card);
  const pad = Math.max(3, Math.round(width * 0.045));
  const label = Math.max(16, Math.round(width * 0.17));
  const inner = width - pad * 2;
  const show = imageUrl && !broken;
  const tone = categoryColors[card.category] || categoryColors.other;
  return (
    <View style={[styles.case, { width, padding: pad, borderRadius: Math.round(width * 0.075) }, dim && styles.dim]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
      {(graded || auto) ? (
        <View style={[styles.label, { height: label, marginBottom: pad, paddingHorizontal: pad }]}>
          <Text allowFontScaling={false} numberOfLines={1} style={[styles.company, { fontSize: label * 0.46 }]}>{[graded ? card.gradeCompany : 'RAW', auto.toUpperCase()].filter(Boolean).join(' · ')}</Text>
          {graded && <Text allowFontScaling={false} style={[styles.grade, { fontSize: card.gradeValue === 'Authentic' ? label * 0.46 : label * 0.72, color: gradeColor(card.gradeValue) }]}>{card.gradeValue === 'Authentic' ? 'AUTH' : card.gradeValue || '–'}</Text>}
        </View>
      ) : null}
      <View style={{ width: inner, height: Math.round(inner * 1.395), borderRadius: Math.round(width * 0.04), overflow: 'hidden' }}>
        {show ? (
          <Image source={{ uri: imageUrl }} style={styles.fill} resizeMode="contain" onError={() => setBroken(true)} />
        ) : (
          <LinearGradient colors={[`${tone}55`, `${tone}14`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.fill, styles.blank]}>
            <Text allowFontScaling={false} style={[styles.initials, { fontSize: width * 0.3 }]}>{initials(card.name)}</Text>
            {card.cardNumber ? <Text allowFontScaling={false} numberOfLines={1} style={[styles.number, { fontSize: Math.max(9, width * 0.085) }]}>#{String(card.cardNumber).replace(/^#/, '')}</Text> : null}
          </LinearGradient>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  case: { backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  dim: { opacity: 0.38 },
  label: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(5,8,16,0.72)', borderRadius: 4 },
  company: { color: colors.muted, fontWeight: '700', letterSpacing: 0.4, flexShrink: 1 },
  grade: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  fill: { width: '100%', height: '100%' },
  blank: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: 'rgba(255,255,255,0.88)', fontWeight: '800', letterSpacing: -1 },
  number: { color: 'rgba(255,255,255,0.7)', fontWeight: '600', marginTop: 2 },
});
