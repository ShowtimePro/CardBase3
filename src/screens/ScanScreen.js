import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import { recognizeText } from '../services/textRecognition';
import { recognizeCard } from '../recognition/recognizeCard';
import { CARD_CATALOGUE } from '../data/cards';
import { colors, common } from '../theme';

const LABEL_BARCODES = ['code128', 'code39', 'qr', 'datamatrix'];
// A barcode seen in the live preview counts for the next scan if this recent.
const LIVE_BARCODE_MAX_AGE_MS = 3000;

// Reading barcodes from a still photo only handles QR codes on iOS, so the
// live preview's reading (all label types, both platforms) is used as well.
async function readPhotoBarcodes(uri) {
  try {
    const results = await scanFromURLAsync(uri, LABEL_BARCODES);
    return results.map((r) => r.data);
  } catch {
    return []; // Barcodes are a bonus; text recognition still runs.
  }
}

export default function ScanScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const cameraRef = useRef(null);
  const liveBarcode = useRef(null);

  const onBarcodeScanned = ({ data }) => {
    liveBarcode.current = { data, seenAt: Date.now() };
  };

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [permission]);

  const scan = async () => {
    if (!cameraRef.current || busy) return;
    setBusy(true);
    setError(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      const [lines, photoBarcodes] = await Promise.all([recognizeText(photo.uri), readPhotoBarcodes(photo.uri)]);
      const live = liveBarcode.current;
      const barcodes = live && Date.now() - live.seenAt < LIVE_BARCODE_MAX_AGE_MS
        ? [live.data, ...photoBarcodes]
        : photoBarcodes;
      const result = await recognizeCard({ lines, barcodes, catalogue: CARD_CATALOGUE });
      navigation.navigate('Confirm', { result, photoUri: photo.uri, lines });
    } catch (e) {
      console.error(e);
      setError(e.message || 'Scan failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (!permission) return <View />;
  if (!permission.granted) {
    return (
      <View style={common.center}>
        <Text>CardBase needs the camera to scan cards.</Text>
        {/* After a permanent "no" the system won't ask again; only Settings can turn it on. */}
        <TouchableOpacity onPress={permission.canAskAgain ? requestPermission : () => Linking.openSettings()} style={common.button}>
          <Text style={common.buttonText}>{permission.canAskAgain ? 'Allow Camera' : 'Open Settings'}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <CameraView
        style={{ flex: 1 }}
        ref={cameraRef}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: LABEL_BARCODES }}
        onBarcodeScanned={onBarcodeScanned}
      />
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.frame} pointerEvents="none" />
        <Text style={styles.hint}>Fill the frame with the card or slab label</Text>
        {error && <Text style={styles.error}>{error}</Text>}
        <TouchableOpacity onPress={scan} style={common.button} disabled={busy} accessibilityRole="button" accessibilityLabel={busy ? 'Scanning card' : 'Scan Card'} accessibilityState={{ disabled: busy, busy }}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={common.buttonText}>Scan Card</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 32,
  },
  frame: {
    position: 'absolute',
    top: '12%',
    width: '78%',
    aspectRatio: 0.63,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.8)',
    borderRadius: 12,
  },
  hint: { color: '#fff', marginBottom: 8, textShadowColor: '#000', textShadowRadius: 4 },
  error: {
    color: '#fff',
    backgroundColor: colors.danger,
    padding: 8,
    borderRadius: 6,
    marginHorizontal: 24,
    textAlign: 'center',
  },
});
