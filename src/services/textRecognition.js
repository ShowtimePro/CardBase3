// On-device text recognition: Google ML Kit on Android, Apple Vision on iOS.
// The native module is not in Expo Go, so it is loaded lazily and the app
// reports a clear error there instead of crashing at startup.

let extractor;
function loadExtractor() {
  if (extractor === undefined) {
    try {
      extractor = require('expo-text-extractor');
    } catch {
      extractor = null;
    }
  }
  return extractor;
}

export function isTextRecognitionAvailable() {
  const mod = loadExtractor();
  return Boolean(mod && mod.isSupported);
}

export async function recognizeText(imageUri) {
  const mod = loadExtractor();
  if (!mod || !mod.isSupported) {
    throw new Error('Scanning doesn’t work in Expo Go. Install the CardBase development build to scan cards.');
  }
  const blocks = await mod.extractTextFromImage(imageUri);
  // Blocks can hold several lines; split so each label line stands alone.
  return blocks.flatMap((b) => b.split('\n')).map((l) => l.trim()).filter(Boolean);
}
