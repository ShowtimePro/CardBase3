import React, { useRef, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useCollection } from '../sync/CollectionContext';
import { parsePairingCode } from '../sync/syncCore';
import { colors, common } from '../theme';

export default function PairScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const { pair } = useCollection();
  const [message, setMessage] = useState('Point the camera at the code on your PC.');
  const done = useRef(false);

  if (!permission) return <View style={styles.flex} />;
  if (!permission.granted) {
    return (
      <View style={common.center}>
        <Text style={styles.message}>CardBase needs the camera to read the pairing code.</Text>
        {/* After a permanent "no" the system won't ask again; only Settings can turn it on. */}
        <TouchableOpacity style={common.button} onPress={permission.canAskAgain ? requestPermission : () => Linking.openSettings()}>
          <Text style={common.buttonText}>{permission.canAskAgain ? 'Allow Camera' : 'Open Settings'}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const onScanned = async ({ data }) => {
    if (done.current) return;
    const cfg = parsePairingCode(data);
    if (!cfg) { setMessage('That isn’t a CardBase pairing code.'); return; }
    done.current = true;
    try {
      await pair(cfg);
    } catch (e) {
      done.current = false;
      setMessage(`Couldn’t save the pairing: ${e.message} Try again.`);
      return;
    }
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
  flex: { flex: 1, backgroundColor: colors.bg },
  message: { padding: 16, textAlign: 'center', color: colors.text },
});
