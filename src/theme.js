import { StyleSheet } from 'react-native';

// A dark display case: the cards bring the colour. Every colour, space and text
// size used on more than one screen lives here.
export const colors = {
  bg: '#0A0D16',
  surface: '#131826', // panels and rows
  raised: '#1C2334', // inputs, chips, pressed rows
  border: '#283146',
  text: '#F3F5FA',
  muted: '#9BA6BC',
  hint: '#6F7B93', // placeholder text: dimmer than typed text
  primary: '#2F6BF2', // filled buttons, with white text
  link: '#82AEFF', // the same blue as text on the dark background
  brandFrom: '#3B82F6',
  brandTo: '#7C3AED',
  gain: '#45D69A',
  loss: '#FF7D8C',
  gold: '#F4CB6B', // a 10
  silver: '#CBD5E6', // 9 and 9.5
  warning: '#F7BE57',
  danger: '#FF7D8C',
  // Fills behind white text.
  successFill: '#1A7F4B',
  warningFill: '#945A06',
  dangerFill: '#B3261E',
  success: '#45D69A',
};

/** One colour per kind of card, used in charts and on cards with no picture. */
export const categoryColors = { sports: '#4B8DF8', pokemon: '#E8A13A', other: '#8B7BE8' };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 18, full: 999 };

const numbers = { fontVariant: ['tabular-nums'] };
export const type = {
  hero: { fontSize: 42, fontWeight: '700', letterSpacing: -1.2, color: colors.text, ...numbers },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, color: colors.text },
  heading: { fontSize: 19, fontWeight: '700', letterSpacing: -0.2, color: colors.text },
  strong: { fontSize: 16, fontWeight: '600', color: colors.text },
  body: { fontSize: 16, color: colors.text, lineHeight: 22 },
  small: { fontSize: 14, color: colors.muted, lineHeight: 19 },
  tiny: { fontSize: 12, color: colors.muted },
  number: { fontSize: 16, fontWeight: '600', color: colors.text, ...numbers },
};

export const common = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colors.bg },
  button: {
    backgroundColor: colors.primary,
    minHeight: 50,
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: radius.md,
    marginTop: 16,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16, textAlign: 'center' },
});
