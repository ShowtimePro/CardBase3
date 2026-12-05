import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Fuse from 'fuse.js';

const cardNames = [
  "Charizard V PSA 10", "Pikachu V PSA 9", "Blastoise GX PSA 10",
  "Mewtwo EX PSA 10", "Gengar VMAX PSA 9", "Lugia VSTAR PSA 10"
];

const fuse = new Fuse(cardNames, {
  includeScore: true,
  threshold: 0.4
});

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [photoUri, setPhotoUri] = useState(null);
  const [cardName, setCardName] = useState('');
  const [loading, setLoading] = useState(false);
  const cameraRef = useRef(null);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      requestPermission();
    }
  }, [permission]);

  const runOCR = async (base64Image) => {
    const response = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: {
        'apikey': 'helloworld',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `base64Image=data:image/jpg;base64,${encodeURIComponent(base64Image)}&OCREngine=2`,
    });

    if (!response.ok) {
      throw new Error(`OCR request failed with status ${response.status}`);
    }
    const result = await response.json();
    if (result?.IsErroredOnProcessing) {
      throw new Error(`OCR error: ${result?.ErrorMessage}`);
    }
    const text = result?.ParsedResults?.[0]?.ParsedText || '';
    return text.trim();
  };

  const matchCardName = (text) => {
    const results = fuse.search(text);
    return results.length > 0 ? results[0].item : 'No match found';
  };

  const takePhotoAndExtractText = async () => {
    if (cameraRef.current) {
      setLoading(true);
      try {
        // Lower quality keeps the upload under OCR.space's free-tier size limit.
        const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.5 });
        setPhotoUri(photo.uri);
        const detectedText = await runOCR(photo.base64);
        const matchedCard = matchCardName(detectedText);
        setCardName(matchedCard);
      } catch (error) {
        setCardName('OCR failed');
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
  };

  if (!permission) return <View />;
  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text>No access to camera</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.button}>
          <Text style={styles.text}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#00387D" />
          <Text>Processing...</Text>
        </View>
      ) : photoUri ? (
        <View style={styles.center}>
          <Image source={{ uri: photoUri }} style={{ width: 300, height: 400 }} />
          <Text style={styles.cardText}>Matched Card:</Text>
          <Text style={styles.cardName}>{cardName}</Text>
          <TouchableOpacity onPress={() => { setPhotoUri(null); setCardName(''); }} style={styles.button}>
            <Text style={styles.text}>Retake</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <CameraView style={{ flex: 1 }} ref={cameraRef} facing="back" />
          <View style={styles.cameraOverlay}>
            <TouchableOpacity onPress={takePhotoAndExtractText} style={styles.button}>
              <Text style={styles.text}>Scan Card</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#00387D',
    padding: 12,
    borderRadius: 8,
    marginTop: 20
  },
  text: {
    color: '#fff',
    fontWeight: 'bold',
    textAlign: 'center'
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 20
  },
  cardText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 10
  },
  cardName: {
    fontSize: 16,
    color: '#222',
    textAlign: 'center',
    margin: 10
  }
});
