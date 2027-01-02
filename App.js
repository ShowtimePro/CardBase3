import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeScreen from './src/screens/HomeScreen';
import CollectionScreen from './src/screens/CollectionScreen';
import SetsScreen from './src/screens/SetsScreen';
import ToolsScreen from './src/screens/ToolsScreen';
import CardScreen from './src/screens/CardScreen';
import ScanScreen from './src/screens/ScanScreen';
import ConfirmScreen from './src/screens/ConfirmScreen';
import EditCardScreen from './src/screens/EditCardScreen';
import SetScreen from './src/screens/SetScreen';
import TcgCardScreen from './src/screens/TcgCardScreen';
import FlipScreen from './src/screens/FlipScreen';
import TradeScreen from './src/screens/TradeScreen';
import WorthScreen from './src/screens/WorthScreen';
import { PlayersScreen, PlayerScreen } from './src/screens/PlayersScreen';
import InsightsScreen from './src/screens/InsightsScreen';
import WatchlistScreen from './src/screens/WatchlistScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import SalesScreen from './src/screens/SalesScreen';
import WatchItemScreen from './src/screens/WatchItemScreen';
import AlertEditScreen from './src/screens/AlertEditScreen';
import SellScreen from './src/screens/SellScreen';
import GradingScreen from './src/screens/GradingScreen';
import SyncScreen from './src/screens/SyncScreen';
import PairScreen from './src/screens/PairScreen';
import { CollectionProvider } from './src/sync/CollectionContext';
import { PREVIEW } from './src/sync/preview';
import { tap } from './src/ui/parts';
import { House, Layers, Library, ScanLine, Wrench } from './src/ui/icons';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, primary: colors.link, background: colors.bg, card: colors.bg, text: colors.text, border: colors.border } };
const icon = (Icon) => ({ color }) => <Icon size={23} color={color} />;

/** The middle button opens the camera over whatever tab you're on. */
const ScanButton = ({ onPress }) => (
  <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel="Scan a card" style={({ pressed }) => [styles.scanSlot, pressed && { opacity: 0.75 }]}>
    <LinearGradient colors={[colors.brandFrom, colors.brandTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.scan}><ScanLine size={25} color="#fff" /></LinearGradient>
  </Pressable>
);
const Nothing = () => null;

function Tabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.text, tabBarInactiveTintColor: colors.muted, tabBarStyle: [styles.bar, { height: 62 + insets.bottom }], tabBarLabel: ({ color, children }) => <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15} style={[styles.tabLabel, { color }]}>{children}</Text> }}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarIcon: icon(House) }} />
      <Tab.Screen name="Collection" component={CollectionScreen} options={{ tabBarIcon: icon(Library) }} />
      <Tab.Screen name="ScanTab" component={Nothing} options={({ navigation }) => ({ tabBarButton: () => <ScanButton onPress={() => navigation.navigate('Scan')} /> })} />
      <Tab.Screen name="Sets" component={SetsScreen} options={{ tabBarIcon: icon(Layers) }} />
      <Tab.Screen name="Tools" component={ToolsScreen} options={{ tabBarIcon: icon(Wrench) }} />
    </Tab.Navigator>
  );
}

/** In the browser preview, the app sits in a phone-sized frame. */
const PhoneFrame = ({ children }) => (PREVIEW
  ? <View style={styles.desk}><View style={styles.phone}>{children}</View></View>
  : children);

export default function App() {
  return (
    <PhoneFrame>
      <StatusBar style="light" />
      <CollectionProvider>
        <NavigationContainer theme={theme}>
          <Stack.Navigator screenOptions={{ headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', headerTintColor: colors.text, headerStyle: { backgroundColor: colors.bg }, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false, title: 'CardBase' }} />
            <Stack.Screen name="Card" component={CardScreen} options={{ title: '', headerTransparent: true, headerStyle: { backgroundColor: 'transparent' } }} />
            <Stack.Screen name="Scan" component={ScanScreen} options={{ title: 'Scan Card' }} />
            <Stack.Screen name="Confirm" component={ConfirmScreen} options={{ title: 'Check Card' }} />
            <Stack.Screen name="EditCard" component={EditCardScreen} options={{ title: 'Edit Card' }} />
            <Stack.Screen name="Set" component={SetScreen} options={({ route }) => ({ title: route.params.name })} />
            <Stack.Screen name="TcgCard" component={TcgCardScreen} options={{ title: '' }} />
            <Stack.Screen name="Flip" component={FlipScreen} options={{ title: 'Flip Calculator' }} />
            <Stack.Screen name="Trade" component={TradeScreen} options={{ title: 'Trade Check' }} />
            <Stack.Screen name="Worth" component={WorthScreen} options={{ title: 'Worth Grading?' }} />
            <Stack.Screen name="Players" component={PlayersScreen} />
            <Stack.Screen name="Player" component={PlayerScreen} options={({ route }) => ({ title: route.params.name })} />
            <Stack.Screen name="Insights" component={InsightsScreen} />
            <Stack.Screen name="Watchlist" component={WatchlistScreen} />
            <Stack.Screen name="WatchItem" component={WatchItemScreen} options={({ route }) => ({ title: route.params?.id ? 'Watching' : 'Watch a Card' })} />
            <Stack.Screen name="AlertEdit" component={AlertEditScreen} options={{ title: 'Price Alert' }} />
            <Stack.Screen name="Sell" component={SellScreen} options={{ title: 'Sold It' }} />
            <Stack.Screen name="Alerts" component={AlertsScreen} options={{ title: 'Price Alerts' }} />
            <Stack.Screen name="Sales" component={SalesScreen} />
            <Stack.Screen name="Grading" component={GradingScreen} options={{ title: 'Grading Batches' }} />
            <Stack.Screen name="Sync" component={SyncScreen} options={{ title: 'Sync' }} />
            <Stack.Screen name="Pair" component={PairScreen} options={{ title: 'Scan Pairing Code' }} />
          </Stack.Navigator>
        </NavigationContainer>
      </CollectionProvider>
    </PhoneFrame>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#242A38' },
  phone: { width: 390, maxWidth: '100%', height: 844, maxHeight: '100%', overflow: 'hidden', backgroundColor: colors.bg },
  bar: { backgroundColor: colors.surface, borderTopColor: colors.border, paddingTop: 4 },
  tabLabel: { fontSize: 11, fontWeight: '600', letterSpacing: -0.2 },
  scanSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scan: { width: 54, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
