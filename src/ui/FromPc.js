import React from 'react';
import { useCollection } from '../sync/CollectionContext';
import { Button, Empty, Page } from './parts';

/** Shown when a list the PC sends is empty: says why, and what to do about it. */
export function FromPcEmpty({ navigation, title, text, children }) {
  const { config, account, extras, showingSamples } = useCollection();
  if (!showingSamples && (!config || !account)) {
    return <Page><Empty title="Comes from your PC" text="Pair this phone with CardBase on your PC and sign in to see it here."><Button title="Go to Sync" onPress={() => navigation.navigate('Sync')} /></Empty></Page>;
  }
  if (extras.missing) {
    return <Page><Empty title="One step left on your PC" text="Open CardBase on your PC, go to Settings → Phone sync, and follow the step shown there. Then sync again."><Button title="Go to Sync" variant="secondary" onPress={() => navigation.navigate('Sync')} /></Empty></Page>;
  }
  return <Page><Empty title={title} text={text}>{children}</Empty></Page>;
}
