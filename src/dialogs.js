import { Alert, Platform } from 'react-native';

// Browsers have no Alert, so the preview uses the browser's own boxes.

export function showMessage(title, text) {
  if (Platform.OS === 'web') globalThis.alert(`${title}\n\n${text}`);
  else Alert.alert(title, text);
}

/** Asks before removing a card. */
export function confirmRemove(card, onRemove) {
  const text = `${card.name} will be removed here and on your PC.`;
  if (Platform.OS === 'web') {
    if (globalThis.confirm(`Remove card?\n\n${text}`)) onRemove();
    return;
  }
  Alert.alert('Remove card?', text, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: onRemove },
  ]);
}
