import { StyleSheet } from 'react-native';

export const colors = {
  primary: '#00387D',
  danger: '#B3261E',
  warning: '#B26A00',
  success: '#1E7B34',
  text: '#222',
  muted: '#666',
  border: '#ccc',
  hint: '#8E8E93', // placeholder text: lighter than typed text
};

export const common = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 16,
    minWidth: 160,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: 'bold', textAlign: 'center' },
});
