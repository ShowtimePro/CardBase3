import React, { useState } from 'react';
import { View } from 'react-native';
import { useCollection } from '../sync/CollectionContext';
import { checkConfig, parsePairingCode } from '../sync/syncCore';
import { PREVIEW } from '../sync/preview';
import { Button, Fact, Field, LinkText, Page, Panel, Section, Txt } from '../ui/parts';
import { colors } from '../theme';
import { showMessage } from '../dialogs';

export default function SyncScreen({ navigation }) {
  const c = useCollection();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [manual, setManual] = useState('');
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true);
    try { await fn(); } catch (e) { showMessage('Sync', e.message); } finally { setBusy(false); }
  };

  if (!c.config && PREVIEW) {
    return (
      <Page>
        <Txt variant="title">See your real cards</Txt>
        <Txt>Connect to your Supabase project, the same one CardBase on your PC uses. The made-up cards go away and your own show here.</Txt>
        <Field label="Project URL" value={url} onChangeText={setUrl} placeholder="https://abcdefgh.supabase.co" autoCapitalize="none" autoCorrect={false} />
        <Field label="Publishable key" value={key} onChangeText={setKey} placeholder="sb_publishable_…" autoCapitalize="none" autoCorrect={false} />
        <Button title="Connect" disabled={!url.trim() || !key.trim()} onPress={() => run(async () => {
          const cfg = checkConfig({ url: url.trim(), key: key.trim() });
          if (!cfg) throw new Error('Check what you typed in both fields. The project URL looks like https://abcdefgh.supabase.co, and the key starts with sb_publishable_ (not the secret key).');
          await c.pair(cfg);
          setKey('');
        })} />
        <Txt variant="small">Find both in Supabase: the address under Project Settings → Data API, the key under API Keys. This browser remembers them and your sign-in until you sign out, so use it only on your own computer.</Txt>
      </Page>
    );
  }

  if (!c.config) {
    return (
      <Page>
        <Txt variant="title">Bring in your PC’s collection</Txt>
        <Txt>On your PC, open CardBase and go to Settings → Phone sync. Sign in, click Pair phone, then scan the code it shows.</Txt>
        <Button title="Scan Pairing Code" onPress={() => navigation.navigate('Pair')} />
        <Section title="Can’t scan it?">
          <Field label="Pairing text" value={manual} onChangeText={setManual} placeholder='{"cardbase":1,…}' autoCapitalize="none" autoCorrect={false} multiline />
          <Button title="Use Pasted Code" variant="secondary" disabled={!manual.trim()} onPress={() => run(async () => {
            const cfg = parsePairingCode(manual.trim());
            if (!cfg) throw new Error('That isn’t a CardBase pairing code.');
            await c.pair(cfg);
          })} />
        </Section>
      </Page>
    );
  }

  if (!c.account) {
    return (
      <Page>
        <Txt variant="title">Sign in</Txt>
        <Txt>Use the same email and password as CardBase on your PC.</Txt>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry textContentType="password" />
        <Button title="Sign In" busy={busy} accessibilityLabel={busy ? 'Signing in' : 'Sign In'} disabled={!email || !password} onPress={() => run(async () => { await c.signIn(email, password); setPassword(''); navigation.goBack(); })} />
        <View style={centre}><LinkText onPress={() => run(c.unpair)}>{PREVIEW ? 'Disconnect this browser' : 'Pair with a different PC'}</LinkText></View>
      </Page>
    );
  }

  return (
    <Page>
      <Txt variant="title">Synced with your PC</Txt>
      <Panel>
        <Fact label="Signed in as" value={c.account.email} />
        <Fact label="Last synced" value={c.lastSyncAt ? new Date(c.lastSyncAt).toLocaleString() : 'Not yet'} />
        {c.pendingCount ? <Fact label="Waiting to send" value={`${c.pendingCount} change${c.pendingCount === 1 ? '' : 's'}`} /> : null}
      </Panel>
      {c.waitingCount > 0 && <Txt variant="small">{c.waitingCount === 1 ? '1 watchlist, alert or sale change is' : `${c.waitingCount} watchlist, alert or sale changes are`} waiting for your PC. Open CardBase there (version 0.2.32 or newer) and it picks them up within a few minutes.</Txt>}
      {c.error && <Txt style={{ color: colors.warning }}>{c.error}</Txt>}
      <Txt variant="small">Cards you scan go to your PC. Values are worked out on the PC and show here after it updates prices.</Txt>
      <Button title="Sync Now" busy={c.syncing} accessibilityLabel={c.syncing ? 'Syncing' : 'Sync Now'} onPress={c.sync} />
      <View style={centre}><LinkText onPress={() => run(c.signOut)}>Sign out</LinkText></View>
    </Page>
  );
}

const centre = { alignItems: 'center' };
