import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import CollectionScreen from './src/screens/CollectionScreen';
import ScanScreen from './src/screens/ScanScreen';
import ConfirmScreen from './src/screens/ConfirmScreen';
import EditCardScreen from './src/screens/EditCardScreen';
import SyncScreen from './src/screens/SyncScreen';
import PairScreen from './src/screens/PairScreen';
import { CollectionProvider } from './src/sync/CollectionContext';

const Stack = createNativeStackNavigator();

export default function App() {
  return (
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
  );
}
