import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, ActivityIndicator } from 'react-native';
import { Camera } from 'expo-camera';
import * as FileSystem from 'expo-file-system';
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
  const [hasPermission, setHasPermission] = useState(null);
  const [photoUri, setPhotoUri] = useState(null);
  const [cardName, setCardName] = useState('');
  const [loading, setLoading] = useState(false);
  const cameraRef = useRef(null);

  useEffect(() => {
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === 'granted');
    })();
  }, []);

  const runOCR = async (base64Image) => {
    const response = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: {
        'apikey': 'helloworld',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `base64Image=data:image/jpg;base64,${encodeURIComponent(base64Image)}&OCREngine=2`,
    });

    const result = await response.json();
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
      const photo = await cameraRef.current.takePictureAsync({ base64: true });
      setPhotoUri(photo.uri);

      try {
        const detectedText = await runOCR(photo.base64);
        const matchedCard = matchCardName(detectedText);
        setCardName(matchedCard);
      } catch (error) {
        setCardName('OCR failed');
        console.error(error);
      }
      setLoading(false);
    }
  };

  if (hasPermission === null) return <View />;
  if (hasPermission === false) return <Text>No access to camera</Text>;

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
        <Camera style={{ flex: 1 }} ref={cameraRef}>
          <View style={styles.cameraOverlay}>
            <TouchableOpacity onPress={takePhotoAndExtractText} style={styles.button}>
              <Text style={styles.text}>Scan Card</Text>
            </TouchableOpacity>
          </View>
        </Camera>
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
    flex: 1,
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
