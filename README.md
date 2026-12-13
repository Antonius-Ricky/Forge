<p align="center">
  <img src="docs/anvil-animated.svg" width="200" alt="Forge logo: a dark anvil with glowing lava cracks, dripping lava and rising sparks">
</p>

# Forge

A private gym dashboard for one lifter: protein, training, body weight and progress in one place.
It installs on an iPhone Home Screen like an app, works as a website on any computer, keeps working with no signal, and syncs both ways when the connection returns.

<p>
  <img src="docs/screenshots/02-today-rest-day.png" width="240" alt="Today screen: greeting, week strip, rest-day card with the lava anvil, protein progress">
  <img src="docs/screenshots/11-recovery.png" width="240" alt="Muscle recovery: a front and back body map with tired muscles glowing orange, recovering ones dim, and the day each is ready">
  <img src="docs/screenshots/12-workout-summary.png" width="240" alt="Workout summary: time, sets, volume, a new record and each lift compared with last time">
</p>

> Screenshots use demo data: eight weeks of training on the weekly plan, with food, water and weigh-ins.

## Features

### Today

- Greeting, the date and a week strip: tap any day to see what was planned or trained.
- Today's workout at a glance, with exercise photos. On rest days, an animated lava anvil.
- Protein eaten against a daily target (body weight × a factor from 1.4 to 2.0), and how much is left, with today's calories, carbs, fat and sodium (natrium) beside it. A warning shows near the 2,000 mg daily sodium limit, and an alert once you are over it.
- Muscle recovery: a front and back body map that glows on muscles still tired from recent sets, dims as they recover and cools when they are ready. Each one lists the day it is ready, and a note appears when today's routine hits a tired muscle.
- This week so far: workouts done, volume against last week by the same day, days the protein target was hit, and the body-weight trend.
- Water glasses and creatine taken.

### Food

- Log any food by grams. Protein, calories, carbs and fat are worked out from the per 100 g values: grams × value ÷ 100.
- Calories, carbs, fat and sodium are optional per food, so a label with only protein still works. An optional daily calorie goal lives in Settings.
- About 30 common starter foods with typical values, your own foods, favorites, recents and saved meals.
- "Close the gap": foods and amounts that would cover the protein still missing today.
- Barcode scanning with the camera, or by typing the digits. New products are looked up on Open Food Facts, which fills in protein, calories, carbs, fat and sodium when it has them; a scanned food opens instantly the next time, even offline.
- My stock: meal prep and groceries (raw food from the shop, like chicken breast, vegetables and eggs) in the freezer, fridge or cupboard, each with a photo, amount (portions, packs or grams), the day it was cooked or bought, and an optional use-by date. Meal prep can take the usual date (3 to 4 days in the fridge, about 3 months frozen, from USDA advice), and common groceries have quick picks with their usual keeping times from USDA FoodKeeper. Taking a portion out can log it as one of your foods; moving frozen food to the fridge to thaw sets a new use-by date; Today lists anything to use soon.
- Labels can be entered per 100 g or per serving (the "takaran saji" on Indonesian labels).
- Sodium alerts: a food over 600 mg per 100 g is marked high in sodium (the UK front-of-pack mark for salty food), and logging a portion that would take the day over 2,000 mg (the WHO limit, also used by Indonesia's Ministry of Health) says so before you save it.

### Workout

- A weekly plan: a routine or rest for each weekday, with sets × reps for every exercise. Today can be swapped without changing the rest of the week.
- Photos of the start and end position, step-by-step instructions and the muscles worked, for 40 common exercises.
- Last session's numbers, a next-weight hint (double progression) and a record alert when you beat your best.
- A rest timer that stays at the top of every screen and keeps the phone awake while it runs.
- Finish workout: a summary with the time from first set to finish, total sets and volume, new records, and each lift's top set and volume compared with last session.
- "Not trained lately": main muscles left alone for a week, each with an exercise to add.

### Progress

<p>
  <img src="docs/screenshots/07-progress-streaks.png" width="240" alt="Streaks: training and protein streaks with a month calendar">
  <img src="docs/screenshots/09-body-weight.png" width="240" alt="Body weight chart with daily weigh-ins and a 7-day average line">
  <img src="docs/screenshots/10-weekly-volume.png" width="240" alt="Weekly volume chart of kg × reps per week">
</p>

- Training and protein streaks, with a month calendar of trained days and days the protein target was reached.
- Muscles worked: total sets, sessions, and a front and back body map shaded by sets per muscle, plus a bar for each of 15 muscle groups against the common 10 to 20 sets a week guideline.
- Weekly volume (kg × reps), body weight with a 7-day average, best estimated max per lift, and every personal record.
- Body measurements and progress photos, with a side-by-side compare.
- Every chart can be read with a finger, with the arrow keys, or as a plain list.

### Quick add and more

<p>
  <img src="docs/screenshots/05-workout.png" width="240" alt="Workout screen: today's routine with an exercise card, last session and a new record">
  <img src="docs/screenshots/08-muscles-worked.png" width="240" alt="Muscles worked: set totals and a front and back body map shaded by sets this week">
  <img src="docs/screenshots/04-quick-add.png" width="240" alt="Quick add sheet: log food, scan a barcode, open the workout, add water, log body weight">
  <img src="docs/screenshots/06-exercise-guide.png" width="240" alt="Exercise guide: bench press photo, muscles worked and numbered steps">
  <img src="docs/screenshots/01-sign-in.png" width="240" alt="Sign-in screen with the animated lava anvil">
</p>

- The orange button in the tab bar logs food, scans a barcode, adds water, saves body weight or opens the workout from any screen.
- Settings holds body weight (which sets the protein target), the protein factor, the calorie goal, rest timer and water goal.
- Backup export and import as a single file, checked field by field before anything is written.
- Embers and the dripping anvil stay still when the phone asks for reduced motion, and can be turned off.

## How it is built

| Part | What it uses |
|---|---|
| App | Svelte 5, TypeScript and Vite, installable as a PWA (vite-plugin-pwa) |
| Sign-in and data | Firebase Authentication (Google, basic profile only) and Firestore with an offline cache |
| Hosting | Firebase Hosting on the free Spark plan |
| Barcodes | `@zxing/browser`, loaded only when the scanner opens |
| Charts, body map and icons | Plain SVG drawn by the app; no chart library |
| Fonts | Barlow Condensed and Inter, served by the app itself |

Library versions are pinned exactly (`.npmrc` has `save-exact=true`).

## Privacy and security

- Google sign-in asks for the basic profile only: no Gmail, Drive, Calendar or health data.
- Firestore rules deny everything by default; only one user ID can read or write, and only its own data. Tests check this with the owner, a second account and a signed-out visitor.
- No secret keys in the code. The Firebase web config in `src/lib/data/firebaseConfig.ts` is public by design; the rules protect the data.
- A Content Security Policy allows scripts only from the app and Google sign-in, and network requests only to Firebase and Open Food Facts.
- Nothing typed in is ever shown as HTML or run as code.
- Signing out clears the data cached on the device, and asks what to do with progress photos.

### Where data lives

| Data | Where | In the backup file? |
|---|---|---|
| Food, workouts, plan, weight, measurements, settings | Firestore, under your user ID only, with a copy on each device for offline use | Yes |
| Stock items and their photos | Firestore, the same way; each photo is a small JPEG (about 480 px) redrawn on the phone, so its location and camera details are dropped | Yes |
| Progress photos | Only on the phone that took them (IndexedDB) | No: use Save a copy |
| Barcodes you look up | Sent to Open Food Facts, with no cookies or referrer | Saved with the food |
| Exercise photos and instructions, body map | Inside the app | Not needed |

## First-time setup

1. Install the libraries: `npm install`
2. Install JDK 21 (only needed for the security rule tests).
3. Draw the app icons from `src/assets/anvil.svg`: `npm run icons` (needs Edge or Chrome installed)
4. In the [Firebase console](https://console.firebase.google.com):
   - Create a project on the free Spark plan, with Google Analytics off.
   - Authentication: enable the Google provider.
   - Firestore: create the database in production mode, in the region nearest you (it cannot be changed later).
   - Project settings: add a web app and copy its config into `src/lib/data/firebaseConfig.ts`, with `authDomain` set to `<project-id>.web.app`.
5. In [Google Cloud console](https://console.cloud.google.com/apis/credentials), open the web OAuth client and add `https://<project-id>.web.app/__/auth/handler` as a redirect URI.
6. Connect this folder: `npx firebase login`, then `npx firebase use --add`
7. Deploy: `npm run deploy`
8. Sign in once. Forge will say the app is private. Copy your user ID from Authentication > Users into `firestore.rules` in place of the one there, then deploy again.

## Try it on this PC (no Firebase project needed)

Runs Forge against the Firebase emulators. Test data is saved in `.emulator-data` when you stop them with Ctrl+C.

1. Terminal 1: `npm run emulators`
2. Terminal 2: `npm run dev:local`
3. Open http://localhost:5173 and choose **Sign in as the owner (local test)**.

**Sign in with Google** there opens the emulator's fake account chooser. Any account made in it is refused, which is how a stranger's account behaves.

## Checks

| Command | What it checks |
|---|---|
| `npm test` | Calculations, weekly plan, muscles, backup checks, barcode checks, photo helpers |
| `npm run test:firebase` | Only the owner can read or write, and saving and loading data works (on the emulators) |
| `npm run check` | Types |
| `npm run build` | The app builds |
| `npm audit --omit=dev` | Known problems in the libraries that ship in the app |

`npm audit` without `--omit=dev` also lists problems in build tools (firebase-tools, the service worker builder). Those never reach the phone.

### Updating the copied data

| Command | What it refreshes |
|---|---|
| `npm run exercises` | Exercise photos and instructions; edit the list in `scripts/exercise-library.mjs` first |
| `npm run body-map` | The body map drawing |

## Credits

- Exercise photos and instructions: [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), public domain (Unlicense).
- Starter food values: typical figures close to [USDA FoodData Central](https://fdc.nal.usda.gov/); packs vary, so each food can be edited.
- Body map drawing: [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) by ELABBASSI Hicham, MIT license (copy in `src/lib/seed/bodyMap.LICENSE.txt`).
- Product names and protein values: [Open Food Facts](https://world.openfoodfacts.org), looked up one barcode at a time.
- The anvil logo (animated copy in `docs/anvil-animated.svg`), icons and screens were drawn for Forge.

## Remaining risks

The security rules, headers and checks lower these risks; they do not remove them.

- **Your Google account is the key.** Anyone who gets into it can read and change all your Forge data. Use 2-step verification.
- **An unlocked phone shows everything.** Forge has no lock of its own, and each device keeps an offline copy of your data until you sign out.
- **Data is not end-to-end encrypted.** Google, as the host, could technically read what is in Firestore.
- **The sign-in page is public.** Strangers can't read your data (the rules allow only your user ID), but heavy abuse could use up the free daily limit and pause syncing until the next day. The Spark plan never bills.
- **No automatic backups.** The free plan keeps none. Export a backup file now and then.
- **Photos exist on one phone only.** They are lost if the phone is lost or reset, Forge is removed from the Home Screen, or iOS clears its storage. In Safari (not the Home Screen app), Safari can delete them after 7 days without a visit. Save copies of the ones you care about.
- **Signing out while offline deletes unsynced changes.** Forge warns first.
- **Libraries could be faulty or hijacked.** Few libraries, exact versions and the Content Security Policy limit the damage. The barcode library (zxing) is in maintenance mode and gets few updates.
- **Open Food Facts** sees each barcode you look up and your internet address. Its values can be wrong or missing, especially for Indonesian products: check the label before saving.
- **Exercise photos** need a connection the first time each one is opened; after that they work offline.
- **iPhone updates** can change how web apps handle sign-in, the camera, sound, the wake lock or storage.
- **Your user ID is written into `firestore.rules`.** It is not a secret, but if you ever change Google accounts, update it and deploy the rules again.
# Forge
