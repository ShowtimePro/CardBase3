import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, Vibration, View } from 'react-native';
import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import { recognizeText } from '../services/textRecognition';
import { recognizeCard } from '../recognition/recognizeCard';
import { createScanGate, extractCert, guessGrader, slabResult, SLAB_BARCODES } from '../recognition/slabBarcode';
import { CARD_CATALOGUE } from '../data/cards';
import SlabSheet from './SlabSheet';
import { Txt } from '../ui/parts';
import { colors, common } from '../theme';

const LABEL_BARCODES = ['code128', 'code39', 'qr', 'datamatrix'];
// A barcode seen in the live preview counts for the next scan if this recent.
const LIVE_BARCODE_MAX_AGE_MS = 3000;
const MODES = [['card', 'Card'], ['slab', 'Slab barcode']];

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

  const [mode, setMode] = useState('card');
  const [slab, setSlab] = useState(null); // { cert, grader } while the sheet is open
  const [looking, setLooking] = useState(false);
  const gate = useRef(null);
  if (!gate.current) gate.current = createScanGate();
  const lookupId = useRef(0); // bumped to drop a lookup that was cancelled

  const onBarcodeScanned = ({ data }) => {
    if (mode !== 'slab') {
      liveBarcode.current = { data, seenAt: Date.now() };
      return;
    }
    const cert = extractCert(data);
    // The camera stays live under the Check Card screen.
    if (!cert || !navigation.isFocused() || !gate.current.accept(cert)) return;
    Vibration.vibrate(80);
    setSlab({ cert, grader: guessGrader(cert, data) });
  };

  const closeSlab = () => {
    lookupId.current += 1;
    gate.current.release();
    setLooking(false);
    setSlab(null);
  };

  const continueSlab = async (grader) => {
    lookupId.current += 1;
    const id = lookupId.current;
    setLooking(true);
    const result = await slabResult({ grader, cert: slab.cert });
    if (id !== lookupId.current) return;
    closeSlab();
    if (navigation.isFocused()) navigation.navigate('Confirm', { result, photoUri: null, lines: [] });
  };

  // Coming back to this screen, don't reopen for the slab still in view.
  useEffect(() => navigation.addListener('focus', () => gate.current.release()), [navigation]);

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

  if (!permission) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (!permission.granted) {
    return (
      <View style={common.center}>
        <Txt style={{ textAlign: 'center' }}>CardBase needs the camera to scan cards.</Txt>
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
        barcodeScannerSettings={{ barcodeTypes: mode === 'slab' ? SLAB_BARCODES : LABEL_BARCODES }}
        onBarcodeScanned={onBarcodeScanned}
      />
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.modes} accessibilityRole="radiogroup" accessibilityLabel="Scan mode">
          {MODES.map(([id, label]) => (
            <TouchableOpacity
              key={id}
              style={[styles.mode, mode === id && styles.modeOn]}
              onPress={() => {
                liveBarcode.current = null;
                setError(null);
                setMode(id);
              }}
              disabled={busy}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ selected: mode === id, checked: mode === id, disabled: busy }}
            >
              <Text style={[styles.modeText, mode === id && styles.modeTextOn]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={[styles.frame, mode === 'slab' && styles.barcodeFrame, slab && styles.frameFound]} pointerEvents="none" />
        <Text style={styles.hint} accessibilityLiveRegion="polite">
          {mode === 'card' ? 'Fill the frame with the card or slab label' : slab ? 'Barcode read' : 'Point at the slab’s barcode or QR code'}
        </Text>
        {error && <Text style={styles.error}>{error}</Text>}
        {mode === 'card' && (
          <TouchableOpacity onPress={scan} style={common.button} disabled={busy} accessibilityRole="button" accessibilityLabel={busy ? 'Scanning card' : 'Scan Card'} accessibilityState={{ disabled: busy, busy }}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={common.buttonText}>Scan Card</Text>}
          </TouchableOpacity>
        )}
      </View>
      {slab && (
        <SlabSheet cert={slab.cert} initialGrader={slab.grader} busy={looking} onContinue={continueSlab} onCancel={closeSlab} />
      )}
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
    borderRadius: 18,
  },
  modes: {
    position: 'absolute',
    top: 12,
    flexDirection: 'row',
    backgroundColor: 'rgba(10,13,22,0.72)',
    borderRadius: 999,
    padding: 3,
  },
  mode: { paddingVertical: 8, paddingHorizontal: 18, minHeight: 38, justifyContent: 'center', borderRadius: 999 },
  modeOn: { backgroundColor: '#fff' },
  modeText: { color: '#fff' },
  modeTextOn: { fontWeight: '700', color: colors.bg },
  barcodeFrame: { top: '30%', aspectRatio: 2.2 },
  frameFound: { borderColor: colors.success, borderWidth: 4 },
  hint: { color: '#fff', marginBottom: 8, textShadowColor: '#000', textShadowRadius: 4 },
  error: {
    color: '#fff',
    backgroundColor: colors.dangerFill,
    padding: 8,
    borderRadius: 6,
    marginHorizontal: 24,
    textAlign: 'center',
  },
});
