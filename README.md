```text
 __   __      _    _    _
 \ \ / /__ _ | | _| | _(_) ___
  \ V / _ ` || |/ / |/ / |/ _ \
   | | (_| ||   <|   <| |  __/
   |_|\__,_||_|\_\_|\_\_|\___|
```

# Yakkie

**Any language. Still you.** A local AI conversation assistant for Android and iOS, with a Next.js companion website. Both interfaces support English, Hungarian, Spanish and French. Android supports live conversation and short clips. iOS is in development.

## Try the mobile app

1. Use Node.js 24. Run `npm ci --prefix mobile` and `npm start --prefix mobile`. Open the project in a matching Expo client or development build.
2. Start on Home to hear the word of the day, review recent words or begin a conversation. In Conversation, tap the language icon to change languages. Swipe from the left edge for the menu. Open the [Phrasebook](docs/ANDROID_GUIDE.md) for everyday, travel, shopping, work and dining phrases in four languages, including approximate Hungarian pronunciation for English readers. Tap a phrase to use the device voice. Explore the sample conversation without a server. Tap the speaker label to rename a speaker for the clip or change the assignment for one line. Overlapping voices or missing speaker information appear as uncertain. No voice enrolment is required.
3. For server recognition, configure a [private gateway](gateway/README.md) and connect from your trusted network. Enter the gateway and token in settings. Choose the source and target languages separately. Automatic detection assumes one dominant language per clip.
4. Ask everyone before recording. Capture one short turn, stop and check the original alongside the translation. Use playback only when you choose to speak. Voice availability and processing depend on the device's speech engine. Choose installed offline voices for private playback.

Android users can [compare live speech recognition modes](docs/ANDROID_GUIDE.md). By default the phone sends clips to the selected gateway. The gateway uses existing speech recognition, speaker diarization and translation services. It can use a configured local language model for French. Gateway WAV imports use the same authenticated private gateway. The on-device WAV test runs locally. The Cloud preview cannot receive audio or payments. Speaker labels are scoped to a clip and should be reviewed. Audio and names are sensitive. Check the data retention of each service.

## Android home screen

Long-press an empty space on the home screen and choose Widgets, then Yakkie. Choose Midnight, Lime or Paper and drag the edges to resize. Tap either language code to cycle through the four languages, the speaker to hear the word with a local voice, or the word to open the app. Install an offline voice for the learning language. Android may defer daily refresh. This widget requires a native Android build with the widget plugin.

The app and website start in dark mode. Use the theme control to switch. See the [visual guidelines](docs/BRAND_GUIDELINES.adoc).

## Try the website

Run `npm ci --prefix website` and `npm run dev --prefix website`. Use `npm run build` from the root to generate and validate the static site in `website/out/`. The website uses the Next.js App Router, React, TypeScript, Tailwind CSS via PostCSS and Lucide, with interactive conversation examples and a text translation form.

The conversation demo uses built-in examples. For real text translation, supply the full HTTPS URL of your own OpenAI-compatible endpoint ending in `/chat/completions`, plus a model name. Leave the source blank for model-based language detection. Language support and translation quality depend on your model.

The browser sends the text, language instructions and model name directly to your selected server. Use a trusted private gateway that allows the site origin and JSON POST requests. Browser network policies may restrict access. This version omits credentials and requires no API key. Do not expose an unauthenticated model to the public internet. The site has no analytics, persistent conversation store or hosted fallback. Your browser or provider may retain data.

Yakkie Cloud is coming soon. The [Lightning adapter](gateway/README.md) is tested with simulated invoices only. No payments are offered. See [CONTRIBUTE.md](CONTRIBUTE.md) for development and checks, and [SECURITY.md](SECURITY.md) for reporting issues.

## Conversation roadmap

- Set my language to English. Detect the spoken language or choose Hungarian. Keep the reply destination visible and ask before switching it on ambiguous speech.
- Show a speaker-labelled English transcript with the original underneath. Allow corrections to speaker assignments. Mark overlap and uncertainty. Language alone cannot identify the owner.
- Offer short, context-sensitive replies with meaning, pronunciation and deliberate playback. Pause recognition during playback. Keep listening controls visible.
- Let people tap a word, see its dictionary form and meaning in context, and opt into review after a conversation. Save selected words only by default.

## Validation plan

Test a two-speaker Hungarian and English recording with consent through a self-hosted speech pipeline. Measure time to first readable translation, speaker errors and playback feedback. Validate each language pair separately for transcription, translation, voice, pronunciation and reply quality. Add local reply generation as a separate service. Fully offline phone inference needs separate device testing.

## Proposed personalised replies across languages

- Let the user pick an intent first or browse alternatives. Keep the intended meaning fixed when changing tone. Show the meaning in the user's language before playback, including any added joke or implication.
- Offer distinct choices such as direct, warm, playful and curious. Keep at least one plain option. Adapt humour and formality to the local language, relationship and situation. Avoid jokes in sensitive contexts.
- Learn from confirmed use (played to the group or marked as said), including the final wording after edits. Opening, rehearsing, skipping and listening to others are not training signals. Allow undo.
- Start with opt-in local counts for style and length by context. Share broad preferences across languages but keep forms of address language-specific. Give recent choices more weight and use preferences to reorder suggestions without removing variety.
- Offer “More like this”, “Less like this”, pause and reset. Avoid storing raw conversations or inferring personal attributes. Never play a suggested reply automatically.
- Acceptance test: after repeated playful choices with friends, show a playful reply first in similar casual settings, retain a neutral alternative, and leave work preferences untouched.

## Glasses roadmap

Keep audio capture separate from transcription, speaker assignment and display. An Even G2 adapter could eventually receive partial captions, final corrections and a single suggested reply with pronunciation. Start with centred, speaker-labelled text. Treat a direction hint as optional, never infer position from a voice label, and avoid displaying stale cues after head movement. The current clip API does not stream or track people. Verify hardware access and latency before implementing a glasses client.
