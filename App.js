import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import CollectionScreen from './src/screens/CollectionScreen';
import ScanScreen from './src/screens/ScanScreen';
import ConfirmScreen from './src/screens/ConfirmScreen';
import EditCardScreen from './src/screens/EditCardScreen';
import SyncScreen from './src/screens/SyncScreen';
import PairScreen from './src/screens/PairScreen';
import { CollectionProvider } from './src/sync/CollectionContext';
import { PREVIEW } from './src/sync/preview';

const Stack = createNativeStackNavigator();

/** In the browser preview, the app sits in a phone-sized frame. */
const PhoneFrame = ({ children }) => (PREVIEW
  ? <View style={styles.desk}><View style={styles.phone}>{children}</View></View>
  : children);

export default function App() {
  return (
    <PhoneFrame>
    <CollectionProvider>
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name="Collection" component={CollectionScreen} options={{ title: 'My Cards' }} />
          <Stack.Screen name="Scan" component={ScanScreen} options={{ title: 'Scan Card' }} />
          <Stack.Screen name="Confirm" component={ConfirmScreen} options={{ title: 'Check Card' }} />
          <Stack.Screen name="EditCard" component={EditCardScreen} options={{ title: 'Edit Card' }} />
          <Stack.Screen name="Sync" component={SyncScreen} options={{ title: 'Sync' }} />
          <Stack.Screen name="Pair" component={PairScreen} options={{ title: 'Scan Pairing Code' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </CollectionProvider>
    </PhoneFrame>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#3a3f47' },
  phone: { width: 390, maxWidth: '100%', height: 844, maxHeight: '100%', overflow: 'hidden', backgroundColor: '#fff' },
});
