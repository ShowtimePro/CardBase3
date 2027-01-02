# CardBase

Scan a trading card or graded slab with your phone and identify it.

## How scanning works

1. Take a photo inside the on-screen frame.
2. Text is read **on the phone** (Google ML Kit on Android, Apple Vision on iOS).
   No photo leaves the device.
3. If a **PSA cert number** is found (from the label barcode or the printed
   number) and a PSA token is set, the card is looked up with PSA: exact card,
   set, year and grade.
4. Otherwise the card name is matched against the catalogue in
   `src/data/cards.js`, and the grade is read off the label.
5. You check the result, correct any field, choose whether it's signed
   (**No auto**, **Auto**, or **Auto graded** with the signature grade, picked
   for you when the label or PSA says so), and confirm.

No camera? **Add by Hand** on My Cards opens the same screen with empty fields.

## Slab barcodes

Switch the Scan screen to **Slab barcode** and point it at the slab's barcode
or QR code. Pick the grader (PSA, BGS, SGC or CGC). PSA certs are looked up as
above; for the others the grader and cert number are filled in, you type the
rest, and a button opens the grader's verification page.

## Running it

On-device text recognition is a native module, so the app needs a
**development build**. It will not scan in Expo Go.

```bash
npm install
```

Then either build locally (needs Android Studio or Xcode):

```bash
npx expo run:android
```

or build in the cloud with EAS and install the result on your phone:

```bash
npx eas-cli build --profile development --platform android
```

After the development build is installed, start the dev server with:

```bash
npx expo start
```

### In a browser, to look at the screens

```bash
npm run web
```

shows the app in a phone-sized frame on your computer, with made-up cards. It
never syncs, and card photos can't be read there. It's for checking how things
look and taking screenshots.

### On an iPhone

Step-by-step, including updating to a new version: [docs/iphone-update.md](docs/iphone-update.md).

Apple only lets you install an app outside the App Store with an **Apple
Developer Program** membership ($99 a year, developer.apple.com/programs).
With it:

```bash
npx eas-cli device:create
```

(open the link it gives on the iPhone to register it), then

```bash
npx eas-cli build --profile development --platform ios
```

and open the build's link on the iPhone to install it. For an app that runs
without the dev server, use `--profile preview` instead.

## Your collection and sync with the PC

Cards you confirm are saved on the phone under **My Cards**. To see them in
CardBase on your PC (and your PC collection and values on the phone):

1. On the PC, open Settings → **Phone sync**, follow the steps to set up your
   free Supabase project, and sign in.
2. Click **Pair phone** on the PC. On the phone tap **Sync** → **Scan Pairing
   Code** and point it at the code.
3. Sign in on the phone with the same email and password.

The phone syncs when it opens, every 2 minutes while open, and right after you
add or remove a card. Scans made offline wait and send later. Values are
worked out on the PC and show on the phone after its next price update.
Card pictures found on the PC show here too. Long-press a card to remove it (on both). Tap a card to see what the PC knows
about it (value, change, cost and gain, PSA population) and to **edit** its
details, grade, autograph or copies; edits sync too. Search and sort (newest,
value, name) at the top of My Cards, with All / Graded / Raw / Signed. Check
Card says when a card is already in your collection.

The pairing code holds only the project address and publishable key, which
are meant to be inside apps; your cards are protected by your sign-in. The
sign-in is kept in the phone's secure storage.

## PSA cert lookup (optional)

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_PSA_TOKEN` to a token from
https://www.psacard.com/publicapi. Without it, scanning still works by name.

`EXPO_PUBLIC_` values are bundled into the app, so only use your token in a
personal build.

## Tests

```bash
npm test
```

## Layout

- `src/screens/`: My Cards, Scan, Check Card, Sync and pairing screens
- `src/sync/`: the saved collection, sync rules and the Supabase client
- `src/recognition/`: label parsing, name matching, and how they combine
- `src/services/`: on-device text recognition and the PSA API
- `src/data/cards.js`: placeholder card catalogue
