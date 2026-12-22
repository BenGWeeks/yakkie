# Yakkie for Android

## Compare live speech recognition

Install the Android preview and stop listening before changing **Settings → Live speech recognition**. Your choice is saved separately from your gateway and language settings.

- **Gateway** is the default. It sends clips to your server for recognition, speaker labels and translation.
- **On device** keeps live audio and transcripts on this phone. Tap **Download** beside Whisper Tiny (32 MB), Base (60 MB) or Small (190 MB). Each download comes from Hugging Face and selects that model for your next local session. Yakkie verifies the model before use. Select **On device** and choose Hungarian → English for a first test. No gateway or VPN is required for live recognition. Local translation into English is experimental and can be seriously wrong. Other targets show the source transcript only. This mode has no speaker identification or server-generated replies. Custom replies and practice checks are separate actions which still use your server.
- **Auto** requires a paired gateway and the downloaded model. It sends audio to the gateway first. On connection failure or temporary service errors it switches to the phone for the rest of the session. A failed request may already have delivered audio. Stop and start again to retry the gateway. Certificate and authentication failures remain visible.

To compare the same short sample, choose a mono 16 kHz PCM WAV with everyone's permission. In **On device** tap **Test offline with a WAV file**. Then switch to **Gateway** and use **Select WAV** if you want to send that file to your gateway. Compare the original wording before judging the translation. Diagnostics shows **DEVICE** or **CLIP** with elapsed milliseconds. Phone timing can include loading the model and a second pass for English translation.

The Android preview uses [whisper.rn](https://github.com/mybigday/whisper.rn) and the [quantized multilingual Whisper models](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1).

## Install and connect to a private gateway

1. Open the ARM64 APK from the GitHub release. Uninstall the private development build first if you have one, because the public signing key is different. Uninstalling removes app data. Choose **Install** or **Update**. If Android asks for permission, allow installation for the app opening the file, then turn that permission off again after installation.
2. Turn on your WireGuard tunnel. Leave it connected while translating.
3. Open **Settings → Self-hosted**. Your private setup remains selected when you preview Cloud. Yakkie never switches to Cloud automatically.
4. In the gateway portal, choose **Create pairing code** or **Invite a guest**. Tap **Scan QR code** on the phone, or use **Paste link** with the private `yakkie://setup` link. Verify the address before tapping **Connect**. The link is single-use and expires after two minutes. An administrator must enable pairing first. Keep the link private.
5. For a gateway that accepts Amber, expand **Manual setup & Amber**, enter its HTTPS origin under **Private gateway**, choose **Connect with Amber** on Android and approve the login in your signer. Ask the administrator to approve your public key first. Never paste a private key. If using an older gateway, **Import setup file** is still available. **Test connection** checks the gateway and token without sending audio. It does not test the translation models. Return to **Conversation**.
6. Tap the language icon at the top right of **Conversation**. Set **From** to **Hungarian** and **Translate to** to **English**. Tap **Done**, then **Listen**, confirm everyone agrees, then grant microphone access. Try saying “Köszönöm” and pause. Look for “Thank you”.

## Share a word

Open **Learn** and tap the share icon beside a word. Choose an installed app from the system share sheet. Yakkie supplies the dictionary entry, its meaning and the public site link. No transcript, speaker name, private address or frequency data is included.

## Menu and shortcuts

Open the three-line menu or swipe in from the left edge to switch sections. Swipe left, tap outside the drawer or press Back to close it. The book beside the microphone opens **Phrases** directly. Tap the graduation cap beside a recognised word to open it in **Learn**. The speaker still plays the word slowly.

- **Home** opens on launch. Choose the language pair, then tap **Start conversation**. With a configured gateway this starts the listening flow. Without one it opens Conversation. Use the gear to set up your gateway.
- The daily word follows the same 31-day rotation as the Android widget. Play it or save it with the bookmark icon. The starter list changes to **Heard recently** when dictionary matches are available. Select **Review** to reveal meanings one at a time. **Saved words** shares bookmarks with Learn.
- **Conversation** keeps your transcript, suggested replies and microphone together. The coloured edge matches the speaker label. Grey means the speaker is uncertain. Speaker numbers can change between audio clips. Tap the pencil beside a numbered speaker while listening to name that label. A name applies to that speaker number throughout the conversation. Stop first to reassign a single line.
- **Phrases** uses the languages from Conversation. Pin a phrase to bring it back to the conversation.
- **Learn** groups words recognised in both the original and its translation. Tap a word for slow playback. Tap the bookmark to save or remove it. Bookmarks stay on this phone.
- **Settings** includes appearance, connection details and diagnostics. Stop listening before changing the connection.

While listening, opening the menu or switching sections keeps capture active. The microphone status and **Stop** stay visible. Android Back returns to Conversation from Learn, Phrases or Settings. Press Back again to reach Home.

## Setup shortcuts

Open `yakkie://setup?from=hu&to=en` to review Hungarian to English. Choose **Apply settings**. The optional `gateway` parameter accepts a URL-encoded HTTPS origin. Changing it clears the old token and certificate. Paste the full private setup line separately. Never put a permanent token in a link. Use portal-generated links for one-time pairing.

## Learn as you listen

Open **Learn → Heard recently** after a conversation. Words appear newest first with the day you last heard them. The count shows how many translated lines contained that word. A line can teach several words. Only entries that match both the original and the translation qualify. Your own dictated replies and the built-in example are excluded.

**Remember recent words** is on by default. The phone keeps the last 256 matches from the past seven calendar days as dictionary numbers, language numbers and days. Older entries expire when Yakkie opens, resumes or processes speech. This feature saves no recordings, sentences or speaker names. Clearing the transcript leaves your word list available. Tap **Clear recent words** in Learn to forget matches across all languages, or turn off the switch to clear them and stop collecting. Bookmarks are separate.

When a known word appears in both the original and translation, tap its vocabulary chip to hear it slowly. Hungarian hints use approximate English pronunciation. Use **Hear slowly** for slow playback. The speaker beside the original plays the source language, and the one beside the translation plays the translated text. Those playback buttons use the phone’s active media output. On Android 9 and later, **Hear** in the reply panel requests a headset output and a local voice. Check which device is connected first. Bluetooth media devices can include speakers. A disconnect may briefly change the output. Use **Play** for regular playback. Check your earphones before playing anything private.

## Live listening on Android

Tap **Listen** once. By default, leave Yakkie in the foreground. To switch apps, enable **Keep listening in other apps** in Settings before starting. Allow notifications, agree with everyone present and start listening with Yakkie open. The microphone stays active when switching apps or locking the screen. Tap **Stop** in the Android notification to end capture. Yakkie remembers this choice. Reopening the app never starts the microphone by itself. In Gateway mode it captures speech continuously and sends short audio segments to your private gateway. The microphone level updates as you speak. A pause of about 0.6 seconds or six seconds of speech triggers translation. A number beside the spinner shows pending segments. Long sentences can split across cards. Background noise, overlapping voices and very short utterances can confuse recognition.

The transcript follows new speech automatically. Drag back to hold your place while listening continues. Tap the floating **↓** above the replies or scroll back to the bottom to catch up and resume following. The transcript holds up to 160 recent lines. The top bar shows microphone status. **Common phrases** contains everyday phrases. Suggestions stay below the scrolling transcript. Playback temporarily mutes speech capture. The main **Listen** button starts or retries listening. When a gateway check fails, a warning stays above the conversation until dismissed or retried. Tap **Settings** for diagnostics. After a network failure, the warning checks for recovery up to three times without sending audio. The microphone stays off until you retry. A successful connection test verifies only the gateway and access token. **Stop** ends microphone capture and allows up to eight seconds for gateway translations or 90 seconds for on-device work. **Cancel** discards pending results. With background listening disabled, leaving the app stops capture and discards pending results. Audio already sent may still be processed. Temporary audio files are deleted after use. A slow or disconnected gateway can stop listening. Check **Your services → Test connection** and restart with **Listen**.

## Type your own reply

Tap the keyboard next to **Say something**. Write up to 500 characters in your app language, check the language codes and tap the send icon. Listening can continue while you type. The translation appears in the bottom panel. The gateway must support authenticated **POST /text**. On failure, your draft stays in the editor. Cancel to discard it. Reply style learning uses local category counts when enabled.

## Translate any conversation

Use the same controls at work, while travelling, in a shop or when catching up with friends. **App language** changes the language of the menus. **From** is the language you hear. **Translate to** is the language you want to read.

| Situation          | How to use Yakkie                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Meeting someone    | Pick the other person's language under **From**. Record a greeting, then reverse the languages to introduce yourself. |
| Getting directions | Ask a question with playback and switch back before recording the answer.                                             |
| Shopping           | Translate a short question about price or payment. Confirm numbers on the display.                                    |
| Work               | With permission, record a short question or instruction. Check names and dates before acting on a translation.        |
| Social gatherings  | Capture one turn at a time. Ask people to repeat overlapping speech.                                                  |

## Say something in your own words

Tap the microphone at the bottom of the conversation. It says **Say something else** under suggested answers and **Say something** when there are no suggestions. This pauses live listening while you speak. The recorder expands below the transcript. Tap **Translate** when ready. Yakkie sends the clip automatically at 30 seconds. **Cancel** discards the clip. If you were listening, Yakkie resumes when the app is in the foreground.

For Hungarian, set **App language** to **English** and **From** to **Hungarian**. Speak in English. Your card shows the Hungarian, its approximate pronunciation and your English words. Tap the speaker to play it aloud or say the phrase yourself.

With an English interface and **From** set to **Auto**, you can also tap **Listen** and start with “Yakkie, how do I say…” or “How do I say…”. Speak the rest of your message in English in the same breath and pause. A compatible gateway removes the cue and translates the rest. With **Auto** and English as the reading language, the reply defaults to Hungarian. For another language, set **From** to that language and use the bottom microphone. The mic only listens during an active recording.

Use **Auto** for one language at a time. Changing the target clears displayed translations.

To tag a person, tap their speaker label. For **Uncertain**, choose **New speaker**, then tap the new label. Enter a name and tap **Save**. Use **Change speaker** to correct one line. Edit labels after stopping. Speaker labels are local to a segment. A speaker can have a different label in another segment.

## Keep a reply ready

The green divider separates the transcript from your replies. Tap the downward chevron or the **Suggested replies** or **Pinned** heading to collapse the panel. The compact row shows the selected phrase. You can play it normally or slowly, dismiss it with **×**, speak your own words or open **Phrases**. Tap the upward chevron or phrase preview to restore the full pronunciation guide and choices. Collapsing keeps your selection. Choosing a phrase from **Phrases** opens the full panel again.

While listening, two numbered choices can appear at the bottom. An untouched suggestion expires when a new question takes its place or after three more transcript lines. Tap a choice to keep it pinned. Swipe left or right to browse available replies. Tap **Dismiss** to hide the question and its replies until you clear the conversation. A close spoken match to either option also dismisses it. This does not verify the speaker. For focused practice, stop listening first.

Your gateway can use a local language model to suggest two English answers and translate them into the speaker’s language. Check suggestions before playing them. The app also has built-in answers for common Hungarian questions. **Your services → Learn my reply style** stores only broad style counts on this phone from selected options and your English reply requests. It shares a style label with your gateway. Switching it off clears the counts. No conversation history is saved for learning.

With an English interface, set **From** to **Hungarian** and **Translate to** to **English**. A recognised question can offer two suggested answers. Tap either English option to see the Hungarian, its approximate pronunciation and the English meaning. Use **Dismiss** to move to the next question. When the conversation is empty, open **Settings → Your services → Try an example** to try this offline. Built-in replies cover common questions and thanks. If there are no suitable options, Yakkie leaves the space available for the conversation.

Tap the pin beside a translation or **Pin phrase** in Common phrases. English-to-Hungarian translations include an approximate sound guide. Your reply stays at the bottom as you scroll, rotate the phone or translate another clip. Tap the speaker to say it aloud. Playback keeps it pinned and leaves the microphone off.

- Choose up to three distinct replies. Skip moves the first to the back. Adding a fourth manually asks before replacing the last one. When all three slots are full, Yakkie skips new automatic suggestions.
- Tap **Try saying it** in the bottom bar to record yourself. Pause after speaking or tap **Check**. The gateway transcribes the attempt. A close text match dismisses only that reply. Anyone nearby saying the phrase could trigger a match. This checks words, not pronunciation quality or speaker identity.
- Tap **×** to dismiss one idle reply. With several queued, use the list with an × to clear them all. During recording, × discards the attempt and keeps your reply.
- **Clear conversation** removes the transcript and speaker labels. It also removes automatic question cards. Manually pinned replies and your connection stay available.

## Learn without a connection

- Open **Phrases** and choose a topic such as **Travel**. With Hungarian to English selected, each card shows Hungarian, a pronunciation guide and the English meaning. Auto uses the most recent supported language heard from others when you open the list. Tap a phrase to hear it. **Pin phrase** brings it back to the conversation. Tap **Conversation** or use Android Back to return.
- Long-press an empty area of the Android home screen, choose **Widgets** and find **Yakkie**. Drag **Word of the day**, **Lime** or **Paper** onto the screen. Resize using the handles. Tap the language codes to change the pair. Tap the speaker to hear the word.
- On Android, install the offline voice for the language you want to hear in the system text-to-speech settings. For Hungarian, look for Magyar. Play uses normal media output and Hear uses a headset. If the voice is missing, Yakkie will ask you to install it.

## If translation fails

Under **Your services**, choose **Test connection**. Expand **Diagnostics** to see the newest eight events. **Show all events** reveals up to 24 activity events and 12 settings changes. Times use UTC (Z) with milliseconds. Event times mark when the app logged each result. Speech summaries show their last update time.

**Share diagnostics** includes the full retained history, even when collapsed. Review it first. It includes version, platform, timing, status codes, TLS mode, language choices, model selection, theme, background listening, reply learning and connection state changes. It omits addresses, tokens, certificates, audio and transcripts. Entries stay in memory until **Clear logs** or the app process ends.

- **TEST · custom TLS · OK** means the gateway accepted the token.
- **HTTP_401** means the gateway rejected the token. Paste the full setup line again.
- **DNS**, **CONNECT** or **TIMEOUT** can indicate a network, routing or firewall problem.
- **SETUP** or **TLS** can indicate missing settings or a certificate problem. Verify the setup line and phone clock.
- **HTTP_502** during a clip indicates that the gateway could not process it.

Check that the gateway is still running, your WireGuard tunnel is active and microphone access is allowed. Reopen **Your services** and paste the complete setup line again if either field is empty. From 0.2.8, the private gateway, token and certificate are saved together in secure device storage. After upgrading from an older version, paste the setup line once and check for **Saved securely on this device**. Choose **Forget connection** to erase it. The built-in example works without a connection, so test with a new recording.

## Compare live recognition on your phone

1. Use the same short, non-sensitive speech sample for each run. Keep distance, volume and languages consistent. Choose **On device**, select an installed model, then start listening. For a gateway comparison, select **Gateway** only if you want to send the audio to your server.
2. Press **Stop** and let processing finish. Repeat with the next model. Open **Settings → Diagnostics** before closing Yakkie. The latest run per engine stays in memory. **Clear logs** removes the results.
3. Compare the words and translations against the original. For battery comparisons, use longer runs with the same screen brightness and note the battery change separately.

Mean delay runs from delivery of a complete clip to its processing result, including time in the queue. Peak queue measures seconds of waiting audio. Missed clips counts queue overflow and skipped transient uploads. It cannot detect speech the microphone or speech detector missed. Processing / audio below 1× means processing took less time than the submitted audio lasted. An Auto switch may include the failed gateway wait in the first local result. Use explicit modes for comparisons.

## Typed replies and capture timing

Tap the keyboard icon and enter a word or phrase. Yakkie checks for a complete match in its bundled vocabulary and phrasebook first. For example, typing “Scorpion” in English with Hungarian selected returns “skorpió” locally. Other typed replies go to your configured gateway, including when live recognition runs on the phone. The gateway needs the authenticated `/text` route. Diagnostics records the request status and elapsed time without the text.

Conversation times follow captured audio. Restarting Listen with the conversation still open continues from the previous card, excluding the paused interval. A group of clips shares its first timestamp. When the phone falls behind, it can process up to six nearby clips together within 18 seconds of audio. Up to 18 clips or 54 seconds of audio can wait. If **Missed clips** increases, try Tiny or your gateway for the next session.

## Voice replies

**Say something** pauses live capture while you dictate. Wait for **Listening to you** before speaking. Voice replies use the gateway even when conversation recognition runs on the phone. After you submit, the translation appears in the reply panel. If translation fails, the panel shows the reason and offers **Record again**, **Type a reply** and **Settings**. The temporary recording is deleted after the attempt. Recording again makes a fresh clip.

In **Settings → Diagnostics**, look for the most recent **VOICE** result. **NO_AUDIO** means no translated speech came back. **CERT_EXPIRED** means the saved gateway certificate has expired. Check the phone clock and pair again using the current trusted setup.
