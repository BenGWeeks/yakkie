# Word of the day on Android

Long-press the home screen, open Widgets and look for Yakkie. Pick the standard midnight widget, Lime or Paper. Resize on the home screen for compact, medium or large layouts. Cell counts and resizing depend on the launcher.

- Tap the first language code to change the word language and the second to change the translation. The two languages stay distinct. Each widget starts with Hungarian and English and stores its pair separately.
- Tap the speaker to hear the displayed word. Install an offline voice for that language in Android speech settings first. The widget skips voices that require network access.
- Tap the word to open Yakkie. Android supplies the language for widget labels and accessibility descriptions.

The 31 words rotate by local calendar date without a server. Android schedules hourly refreshes and may defer them. A new native build is required after changes to this plugin. Expo Go cannot install a home screen widget. To regenerate the Android project, run `npx expo prebuild --platform android` from the mobile directory. The plugin generates three providers and nine size and colour combinations.

Run `node --test tests/widget.test.js` from the repository root. On a device, verify the three widget styles, each size, language cycling and playback both with and without a local voice installed.
