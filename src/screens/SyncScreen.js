import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { parsePairingCode } from '../sync/syncCore';
import { colors, common } from '../theme';
import { showMessage } from '../dialogs';

export default function SyncScreen({ navigation }) {
  const c = useCollection();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true);
    try { await fn(); } catch (e) { showMessage('Sync', e.message); } finally { setBusy(false); }
  };

  if (!c.config) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Pair with CardBase on your PC</Text>
        <Text style={styles.text}>On the PC open Settings → Phone sync, sign in, and click Pair phone. Then scan the code it shows.</Text>
        <TouchableOpacity style={common.button} onPress={() => navigation.navigate('Pair')}>
          <Text style={common.buttonText}>Scan Pairing Code</Text>
        </TouchableOpacity>
        <Text style={[styles.text, styles.gap]}>Can’t scan? Paste the pairing text instead:</Text>
        <TextInput style={styles.input} value={manual} onChangeText={setManual} accessibilityLabel="Pairing text" placeholderTextColor={colors.hint} placeholder='{"cardbase":1,…}' autoCapitalize="none" autoCorrect={false} multiline />
        <TouchableOpacity
          style={[common.button, styles.secondary]}
          disabled={!manual.trim()}
          onPress={() => run(async () => {
            const cfg = parsePairingCode(manual.trim());
            if (!cfg) throw new Error('That isn’t a CardBase pairing code.');
            await c.pair(cfg);
          })}
        >
          <Text style={[common.buttonText, { color: colors.primary }]}>Use Pasted Code</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (!c.account) {
    return (
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Sign in</Text>
        <Text style={styles.text}>Use the same email and password as CardBase on your PC.</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} accessibilityLabel="Email" placeholderTextColor={colors.hint} placeholder="Email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" />
        <TextInput style={styles.input} value={password} onChangeText={setPassword} accessibilityLabel="Password" placeholderTextColor={colors.hint} placeholder="Password" secureTextEntry textContentType="password" />
        <TouchableOpacity style={common.button} disabled={busy || !email || !password} accessibilityRole="button" accessibilityLabel={busy ? 'Signing in' : 'Sign In'} accessibilityState={{ disabled: busy || !email || !password, busy }} onPress={() => run(async () => { await c.signIn(email, password); setPassword(''); navigation.goBack(); })}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={common.buttonText}>Sign In</Text>}
        </TouchableOpacity>
        <TouchableOpacity onPress={() => run(c.unpair)}>
          <Text style={styles.link}>Pair with a different PC</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Synced with your PC</Text>
      <Text style={styles.text}>Signed in as {c.account.email}.</Text>
      <Text style={styles.text}>
        {c.lastSyncAt ? `Last synced ${new Date(c.lastSyncAt).toLocaleString()}.` : 'Not synced yet.'}
        {c.pendingCount ? ` ${c.pendingCount} change${c.pendingCount === 1 ? '' : 's'} waiting to send.` : ''}
      </Text>
      {c.error && <Text style={[styles.text, { color: colors.warning }]}>{c.error}</Text>}
      <Text style={[styles.text, styles.gap]}>Cards you scan go to your PC. Values are worked out on the PC and show here after it updates prices.</Text>
      <TouchableOpacity style={common.button} disabled={c.syncing} onPress={c.sync} accessibilityRole="button" accessibilityLabel={c.syncing ? 'Syncing' : 'Sync Now'} accessibilityState={{ disabled: c.syncing, busy: c.syncing }}>
        {c.syncing ? <ActivityIndicator color="#fff" /> : <Text style={common.buttonText}>Sync Now</Text>}
      </TouchableOpacity>
      <View style={styles.gap} />
      <TouchableOpacity onPress={() => run(c.signOut)}>
        <Text style={styles.link}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20 },
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  text: { color: colors.muted, marginTop: 8, lineHeight: 20 },
  gap: { marginTop: 24 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 6, padding: 10, fontSize: 16, color: colors.text, marginTop: 12 },
  secondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.primary },
  link: { color: colors.primary, textAlign: 'center', marginTop: 20 },
});
