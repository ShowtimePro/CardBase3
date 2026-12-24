import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useCollection } from '../sync/CollectionContext';
import { parsePairingCode } from '../sync/syncCore';
import { colors, common } from '../theme';

export default function PairScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const { pair } = useCollection();
  const [message, setMessage] = useState('Point the camera at the code on your PC.');
  const done = useRef(false);

  if (!permission) return <View />;
  if (!permission.granted) {
    return (
      <View style={common.center}>
        <Text>CardBase needs the camera to read the pairing code.</Text>
        <TouchableOpacity style={common.button} onPress={requestPermission}>
          <Text style={common.buttonText}>Allow Camera</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const onScanned = async ({ data }) => {
    if (done.current) return;
    const cfg = parsePairingCode(data);
    if (!cfg) { setMessage('That isn’t a CardBase pairing code.'); return; }
    done.current = true;
    await pair(cfg);
    navigation.goBack();
  };

  return (
    <View style={styles.flex}>
      <CameraView style={styles.flex} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScanned} />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  message: { padding: 16, textAlign: 'center', color: colors.text },
});
