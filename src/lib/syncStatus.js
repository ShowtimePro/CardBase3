function ago(iso) {
  if (!iso) return 'not yet';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(iso).toLocaleDateString();
}

/** Where sync stands: `short` for the Home button, `text` in full. */
export function syncStatus(c) {
  if (c.storageError) return { short: 'Problem', text: c.storageError, problem: true };
  if (!c.config) return { short: 'Not paired', text: 'Not synced with your PC. Tap Sync to pair.' };
  if (!c.account) return { short: 'Sign in', text: 'Sign in to sync. Tap Sync.', problem: true };
  if (c.syncing) return { short: 'Syncing…', text: 'Syncing…', ok: true };
  if (c.error) return { short: 'Sync problem', text: c.error, problem: true };
  const waiting = c.pendingCount ? ` · ${c.pendingCount} waiting to send` : '';
  return { short: `Synced ${ago(c.lastSyncAt)}`, text: `Synced ${ago(c.lastSyncAt)}${waiting}`, ok: true };
}
