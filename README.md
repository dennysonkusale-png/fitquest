# FitQuest — Fitness Challenge, Workout Generator & Performance Tracker

**Live web app:** https://dennysonkusale-png.github.io/fitquest/
**Android APK:** https://github.com/dennysonkusale-png/fitquest/releases/latest

Version 1.2.3 — voice: workouts, exercises and chatbot replies can be read aloud (browser speech on the web, a native TextToSpeech plugin in the Android app).

## Install

- **Web / PWA:** open the live link, then "Install app" or "Add to Home screen". Works offline after the first load.
- **Android:** download `fitquest.apk` from the latest release, allow installs from unknown sources, then open it. The app runs fully offline and asks for no permissions.
- **Desktop:** download `index.html` from this repo and open it in any browser.

A complete offline, responsive fitness platform built as a single self-contained HTML file
(`index.html`). No build step, no server, no external libraries, no network calls.

## Run it locally

1. Open `index.html` in any modern browser (Chrome, Edge, Firefox, Safari, Android/iOS).
2. Finish the 60-second onboarding (name, age, experience, time, goals, equipment, limitations).
3. Everything is saved in this browser's `localStorage` under the key `fitquest_v1`.

Tip: on Android, open the live link in Chrome and use "Add to Home screen" for an app-like launch.

## What is inside (MVP)

| Module | What it does |
| --- | --- |
| Home dashboard | Greeting, today's challenge, streak, points, weekly activity chart, fitness snapshot, active challenges, recovery prompt, next milestone, readiness check |
| Challenge Center | Six modes — Instant (1–30 min + custom), Daily, Weekly (8 programs), Monthly (10 programs, 28/30/31 days), Yearly (8 programs, 365 days), Infinite (15 pathways) — plus pause, resume, restart, delete, share and certificates |
| Workout generator | Focus, time, difficulty, equipment and safety filters; seeded deterministic generation; Shuffle, Surprise Me and Challenge Wheel |
| Exercise library | 113 seed exercises in 14 categories with instructions, breathing, mistakes, easier/harder variations, safety notes and pose illustrations; search and filters |
| Active workout | Large timer, exercise demonstration, round/set counter, rest timer, progress, pause, skip, replace, safety stop, RPE and notes |
| Fitness assessment | 10 dimensions, 11 tests, age/sex-adjusted reference bands, instructions, conditions, safe alternatives, sources, result history, insufficient-data states |
| Progress | Weekly/monthly/quarterly/yearly views, frequency chart, session-length trend, personal records, optional measurements, CSV/JSON export, printable report |
| Achievements | 16 badges, points, levels, milestone timeline, opt-in sample leaderboard, friend-challenge layout, completion certificates |
| AI Coach | Offline rule-based assistant: explains exercises, alternatives, plans, week summary, assessment explanation, recovery; refuses diagnosis and escalates red flags |
| Voice / speech | Text-to-speech with the device's built-in voice (no internet, no key): the runner reads each exercise name, target, round and rest cue aloud; Listen buttons on the generator preview, day card, exercise detail and every chatbot reply; speed and voice pickers plus two toggles in Settings → Voice & speech; optional voice input (mic) in the chatbot where the browser supports it |
| Floating chatbot | Chat bubble on every screen (bottom-right on desktop, above the tab bar on mobile) that opens the same assistant in a panel, with contextual quick-action chips that open a screen or start a 5-minute workout, mobility or breathing session. It shares the AI Coach conversation and safety rules |
| Custom builder | Name, schedule, duration, weekly pattern, categories, exercises, equipment, difficulty, volume, recovery, visibility, reminder; conflict and load warnings |
| Profile and Settings | Profile fields with reasons, theme, accent, reduced motion, sound, reminders, privacy, data export/import/reset, built-in self-tests |
| Safety | Readiness screen, limitation/age/equipment filters, swimming ability gate, breathing-practice cautions, stop-workout prompt, no training through pain |

## Architecture (single file, separate sections)

```
1. CSS design tokens + responsive layout (dark/light, 4 accents)
2. HTML shell (sidebar, topbar, 10 views, bottom tab bar, runner overlay, modal, toast)
3. Exercise seed library (EX_RAW → EXERCISES, categories, equipment, limitations, goals)
4. Focus map, challenge templates, assessment standards, badges, sample social data
5. Core engine
   - helpers, date maths (local date strings, leap-safe)
   - seeded RNG (mulberry32 + FNV hash) — same seed = same workout
   - state + localStorage persistence
   - safety filters (isExerciseSafe, eligibleExercises)
   - workout generator (generateWorkout)
   - challenge scheduling (instant/daily/weekly/monthly/yearly/infinite, custom)
   - scoring, streaks, PRs, badges, sample data
6. UI core: pose illustrations, SVG charts, router, home, Challenge Center, generator
7. Views: library, assessment, progress, achievements, coach, profile, settings, self-tests
8. Workout runner, completion and summary, onboarding, init
```

## Self-tests

Settings → **Run self-tests** runs 25 assertions in the browser: generator determinism and
variation, duplicate prevention, time budget, knee/equipment/swimming/beginner safety filters,
month lengths and leap years, weekly/monthly/yearly/infinite scheduling, assessment bands and
age adjustment, level formula, streak maths, PR updates, persistence round-trip, and data integrity.
All 25 pass on the delivered build.

## QA checklist used

- All 10 views render with data and with empty state; no dead-end screens.
- Onboarding → profile → generator → instant challenge → workout runner → summary → saved session.
- Weekly (7), monthly (28/30/31), yearly (365) and infinite (rolling 7-day) schedules created and inspected.
- Runner: pause, skip, replace, safety stop, early finish, completion %, RPE and notes saved.
- Assessment: all 11 tests save and classify; dimensions without results show insufficient data.
- Export CSV/JSON, import backup, clear sample data, reset all data, theme and accent switching.
- Responsive at 1280 px (sidebar) and 390 px (bottom tab bar), dark and light themes.
- Headless Chromium run: no console or page errors.

## Repository layout

```
index.html                 the whole web app (single file, offline)
manifest.webmanifest       PWA manifest
sw.js                      service worker (offline cache)
icons/                     app icons (192, 512, maskable, apple-touch)
capacitor.config.json      Android wrapper config (appId com.denny.fitquest)
package.json               Capacitor dependencies and the build script
scripts/build-web.js       copies the web files into www/ for Capacitor
scripts/patch-android.js   adds the stable signing config + version, the NativeTts plugin (Android text-to-speech) and the TTS <queries> entry to the Android project
signing/                   the project signing key (see signing/README.md)
.github/workflows/android.yml  builds the signed APK on every push to main and attaches it to the release
```

## Android build

Every push to `main` runs the **Build Android APK** workflow: Capacitor wraps `www/` into an
Android project, `scripts/patch-android.js` signs it with `signing/fitquest.p12` and sets the
version, and the signed `fitquest.apk` is attached to the `v1.1.0` release. Because the signing
key is fixed, later builds install over the previous one as an update.

Build it yourself:

```bash
npm install
npm run build
npx cap add android
npx cap sync android
node scripts/patch-android.js
cd android && ./gradlew assembleRelease
```

The APK is at `android/app/build/outputs/apk/release/app-release.apk`.

## MVP vs production

**In this build:** everything above, fully offline, single device.

**Needs a backend or device APIs:** accounts and cloud sync, admin console with audit trail,
push notifications (reminders here only work while the page is open), live friend challenges and
real leaderboards, Health Connect / wearable sync, hosted AI model, media storage, server-side
rate limiting and secrets handling.

## Known limitations

- Assessment bands are simplified, age/sex-adjusted adult references adapted from published tests
  (Cooper 12-min run, YMCA 3-min step test, ACSM push-up and sit-and-reach norms, plank hold
  norms, heart-rate recovery). They are descriptive, not clinical, and can be wrong for an individual.
- Calories are a rough MET-based estimate and are labelled as such.
- Exercise illustrations are simple pose diagrams, not video demonstrations.
- Shared challenge links carry the template name only; live sync needs a server.
- Not medical advice. Stop and seek qualified help for chest pain, faintness, dizziness, unusual
  breathlessness or significant pain.
