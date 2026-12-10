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
5. You check the result, correct any field, and confirm.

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

- `src/screens/`: Scan and Check Card screens
- `src/recognition/`: label parsing, name matching, and how they combine
- `src/services/`: on-device text recognition and the PSA API
- `src/data/cards.js`: placeholder card catalogue
