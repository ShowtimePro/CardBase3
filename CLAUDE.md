# CardBase phone app

Expo (SDK 58, React Native 0.88, plain JavaScript) app that scans a trading card
or graded slab, identifies it, and keeps a collection synced with the CardBase
desktop app (`ShowtimePro/card-vision-companion-app`).

**This repo is public.** Never commit keys, tokens or personal data.

## Layout

- `App.js`: five tabs (Home, Collection, Scan, Sets, Tools) with the other screens on top
- `src/theme.js`: every colour, space and text size. `src/ui/`: the shared parts
  (`Slab.js` draws a card in its holder; `parts.js` has buttons, chips, fields, rows).
  Screens use these instead of their own styles. The app is dark only.
- `src/screens/`: one file per screen
- `src/lib/`: maths for Home, Players, Insights and the tools. `flip.js`, `trade.js`
  and `worth.js` copy the desktop app's rules: change both together
- `src/recognition/`: label parsing, name matching (fuse.js)
- `src/services/`: on-device text recognition, PSA cert lookup, `tcgdex.js`
  (free Pokémon sets, pictures and prices, no key)
- `src/sync/`: saved collection (AsyncStorage), sync rules (`syncCore.js`),
  Supabase REST client (`supabase.js`), card model shared in shape with the
  desktop app's `CollectionCard`
- `__tests__/`: jest tests

## Commands

- `npx jest`: tests
- `npx expo export --platform ios --output-dir <tmp>`: checks the JS bundle builds
- `npm run web`: the app in a browser. It shows made-up cards (`src/sync/preview.js`)
  until it's connected to a project under Sync, then the real collection. The made-up
  cards must never be saved or synced; the real ones use their own storage key there.
- Text recognition is a native module, so the app needs a development build
  (EAS); it won't scan in Expo Go. An iPhone install needs an Apple Developer
  membership.

## Sync rules

- Sync goes to the user's own Supabase project, set up from the desktop app
  (Settings → Phone sync) and paired by scanning its QR code (project URL +
  publishable key, both public by design). The sign-in session is kept in
  expo-secure-store.
- The phone sends pending changes first, then pulls rows newer than its cursor
  (with a 2-minute overlap). A pending local change wins until it is sent.
- Each pending change records when it was made; that is sent as `modified_at`.
- The saved cards carry their owner (project URL + user id). Cards saved
  before any sign-in go up to the first account. If a different project or
  account signs in, nothing of the old one is sent: a copy of the old state
  is kept under `cardbase.collection.previous-owner.v1` and the phone starts
  again from the new account's cloud copy.
- If the saved cards can't be read, the raw text is kept under
  `cardbase.collection.unreadable.v1`, and nothing is saved or synced until
  the app is reopened.
- Only an https project address with no path, query or user name, and a
  publishable key (`sb_publishable_…` or an anon JWT), are accepted.
- Network requests give up after 20 seconds.
- The watchlist, alerts, sales, value history and grading batches belong to the PC,
  one row per section in `cardbase_extras` (`src/sync/extras.js`). The phone never
  writes those rows. A change made on the phone (`act()`, `src/sync/actions.js`) is
  queued, sent as its own `phone:…` row and shown as waiting until the PC applies it
  and lists its id under `done`. The desktop's `src/lib/phoneActions.ts` applies them:
  change both together. The queue is saved (`cardbase.phoneActions.v1`) and tied to
  its account. Its copy (`cardbase.extras.v1`) belongs to one
  account and can always be fetched again. Cards still sync without that table.
- Card photos are never stored or synced. A card may carry `imageUrl`, an https
  link to its picture set by the PC; the app shows it. Editing which card it
  is clears the link, like its value.

## ECC skills that fit this project

The ECC plugin (affaan-m/ECC) is installed by the cloud environment's setup script. Most useful here:
`react-native-patterns`, `react-testing`, `tdd-workflow`, `security-review`
(sign-in, secure storage, sync), `frontend-a11y`, `swiftui-patterns` only if
native iOS code is added.
