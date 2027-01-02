import { Alert, Platform } from 'react-native';

// Browsers have no Alert, so the preview uses the browser's own boxes.

export function showMessage(title, text) {
  if (Platform.OS === 'web') globalThis.alert(`${title}\n\n${text}`);
  else Alert.alert(title, text);
}

/** Asks before doing something that takes a thing away. */
export function confirmAsk(title, text, action, onYes) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm(`${title}\n\n${text}`)) onYes();
    return;
  }
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onYes },
  ]);
}

export const confirmRemove = (card, onRemove) => confirmAsk('Remove card?', `${card.name} will be removed here and on your PC.`, 'Remove', onRemove);
