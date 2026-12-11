# Forge Levels

A levelling-up personal growth app: quests, levels, stats, evidence and reviews, with optional sign-in sync (Supabase) and local notifications. Packaged for Android with Capacitor (`app.forgelevels.android`).

- `www/`: the full app source. `www/index.html` loads `src/core/` (levels, quests, stats, state, storage) and `src/ui/` (screens, cloud sync, setup). Open it in a browser to run it.
- `www/src/config.js`: the sync project's URL and its **publishable** key. That key is meant to ship inside apps; each person's data is protected by sign-in and row-level rules.
- `capacitor.config.json`: the Capacitor settings used for the Android build.

## Rebuild the Android app
```bash
npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/local-notifications
npx cap add android
npx cap sync android
cd android && ./gradlew assembleRelease
```

## Source
Recovered on 11 Dec 2026 from the released APK (version 1.0), after the original project folder was lost with a reformatted laptop. The app code is the original, unminified; the generated Capacitor Android project was not kept, and is recreated by `npx cap add android`.
