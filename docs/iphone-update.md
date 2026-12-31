# Putting a new version of CardBase on your iPhone

The phone app is built in the cloud by Expo (EAS) and installed from a link,
outside the App Store. Do the **one-time setup** once; after that, each update
is the short **every update** list.

You need:

- A Windows (or Mac) computer with **Node.js** installed (nodejs.org, the LTS
  version) and **Git** (git-scm.com).
- An **Expo account** (expo.dev, free).
- An **Apple Developer Program** membership (developer.apple.com/programs,
  $99 a year). Apple requires it to install an app outside the App Store.
- Your iPhone, with Developer Mode turned on when iOS asks for it.

Never paste a password, token or key into a chat. The commands below ask for
them in the terminal, which is the only place they're needed.

## One-time setup

1. Open **PowerShell** (or Terminal on a Mac) and get the code:

   ```bash
   git clone https://github.com/ShowtimePro/CardBase3.git
   cd CardBase3
   npm install
   ```

2. Sign in to Expo:

   ```bash
   npx eas-cli login
   ```

3. Register your iPhone. This prints a link: open it **on the iPhone** and
   install the profile it offers (Settings shows "Profile Downloaded").

   ```bash
   npx eas-cli device:create
   ```

4. Optional, for PSA cert lookup: copy `.env.example` to `.env` and put your
   PSA token after `EXPO_PUBLIC_PSA_TOKEN=`. The `.env` file stays on your
   computer; it is never committed (this repository is public).

## Every update

1. Get the latest code:

   ```bash
   cd CardBase3
   git pull
   npm install
   ```

2. Start the build. It runs in Expo's cloud and takes about 15–30 minutes:

   ```bash
   npx eas-cli build --profile preview --platform ios
   ```

   The first time, it asks to sign in to your Apple account and to create a
   certificate and profile: answer **yes** and let Expo manage them. If you
   added a new iPhone since the last build, it asks whether to include it: yes.

3. When it finishes, it prints a link and a QR code. Open the link **on the
   iPhone** (or scan the code with the Camera) and tap **Install**.

4. Open CardBase on the phone. Your cards and pairing stay as they were.

`preview` makes an app that runs on its own. (`development` makes one that
needs `npx expo start` running on the computer, for working on the code.)

## If something goes wrong

- **"Unable to install"** on the iPhone: the phone wasn't in the build. Run
  `npx eas-cli device:create` again, then build again and say yes to
  including the new device.
- **The app won't open, or says it isn't trusted:** on the iPhone, Settings →
  Privacy & Security → **Developer Mode** on, then restart the phone.
- **Apple sign-in fails during the build:** check the membership is active at
  developer.apple.com/account.
- **The build fails:** the build page link in the output shows the error. Send
  the error text (not any passwords) and it can be looked at.
- Expo's free plan includes a set number of cloud builds a month; the usage
  page on expo.dev shows what's left.
