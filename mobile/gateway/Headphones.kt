package ie.getyakk.yakkie

import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.media.AudioRouting
import android.media.MediaPlayer
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.util.Locale

class Headphones(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "YakkieHeadphones"
    private val main = Handler(Looper.getMainLooper())
    private var active: Playback? = null

    @ReactMethod
    fun hear(text: String, language: Int, promise: Promise) =
        start(text, language, true, true, promise)

    @ReactMethod
    fun playLocal(text: String, language: Int, slow: Boolean, promise: Promise) =
        start(text, language, false, slow, promise)

    private fun start(text: String, language: Int, headset: Boolean, slow: Boolean, promise: Promise) {
        main.post {
            active?.finish("CANCELLED")
            val session = Playback(promise, headset, slow)
            active = session
            session.guard { session.begin(text, language) }
        }
    }

    @ReactMethod
    fun stopHear() {
        main.post { active?.takeIf { it.headset }?.finish("CANCELLED") }
    }

    @ReactMethod
    fun stopAll() {
        main.post { active?.finish("CANCELLED") }
    }

    override fun invalidate() {
        stopAll()
        super.invalidate()
    }

    private inner class Playback(private val promise: Promise, val headset: Boolean, private val slow: Boolean) {
        private var engine: TextToSpeech? = null
        private var file: File? = null
        private var player: MediaPlayer? = null
        private val timeout = Runnable { finish("TIMEOUT") }
        private var verified = false
        private var probes = 0

        fun guard(action: () -> Unit) {
            if (active !== this) return
            try {
                action()
            } catch (_: Exception) {
                finish("PLAYBACK")
            }
        }

        fun finish(error: String? = null) {
            if (active !== this) return
            active = null
            main.removeCallbacks(timeout)
            runCatching { player?.release() }
            runCatching { engine?.stop() }
            runCatching { engine?.shutdown() }
            file?.delete()
            if (error == null || error == "CANCELLED") promise.resolve(null)
            else promise.reject(error, "Headphone playback unavailable")
        }

        fun begin(text: String, language: Int) {
            if (headset && Build.VERSION.SDK_INT < 28) return finish("UNSUPPORTED")
            val manager = requireNotNull(context.getSystemService(AudioManager::class.java))
            val device = if (!headset) null else {
                manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).firstOrNull {
                    it.type in listOf(AudioDeviceInfo.TYPE_WIRED_HEADSET,
                        AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_USB_HEADSET,
                        AudioDeviceInfo.TYPE_BLE_HEADSET, AudioDeviceInfo.TYPE_HEARING_AID,
                        AudioDeviceInfo.TYPE_BLUETOOTH_A2DP)
                } ?: return finish("NO_HEADPHONES")
            }
            val locale = Locale.forLanguageTag(listOf("en-GB", "hu-HU", "es-ES", "fr-FR")[language])
            main.postDelayed(timeout, 90000)
            engine = TextToSpeech(context) { status ->
                main.post {
                    guard {
                        val tts = requireNotNull(engine)
                        if (status != TextToSpeech.SUCCESS) return@guard finish("NO_VOICE")
                        val voice = tts.voices.orEmpty().filter {
                            !it.isNetworkConnectionRequired && it.locale.language == locale.language &&
                                TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty()
                        }.maxByOrNull { it.quality + if (it.locale == locale) 1000 else 0 }
                        if (voice == null || tts.setVoice(voice) != TextToSpeech.SUCCESS ||
                            tts.voice?.name != voice.name || tts.voice?.locale?.language != locale.language)
                            return@guard finish("NO_VOICE")
                        check(tts.setSpeechRate(if (slow) 0.76f else 0.95f) == TextToSpeech.SUCCESS)
                        tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                            override fun onStart(id: String) {}
                            override fun onError(id: String) {
                                main.post { finish("NO_VOICE") }
                            }
                            override fun onDone(id: String) {
                                main.post {
                                    guard {
                                        if (device == null) finish()
                                        else play(requireNotNull(file), device)
                                    }
                                }
                            }
                        })
                        if (device == null) {
                            check(tts.speak(text, TextToSpeech.QUEUE_FLUSH, Bundle(), "play") == TextToSpeech.SUCCESS)
                        } else {
                            val output = File.createTempFile("hear", ".wav", context.cacheDir)
                            file = output
                            check(tts.synthesizeToFile(text, Bundle(), output, "hear") == TextToSpeech.SUCCESS)
                        }
                    }
                }
            }
        }

        @android.annotation.TargetApi(28)
        private fun play(output: File, device: AudioDeviceInfo) {
            val audio = MediaPlayer()
            player = audio
            audio.setAudioAttributes(AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            audio.setDataSource(output.absolutePath)
            output.delete()
            audio.setVolume(0f, 0f)
            audio.setOnErrorListener { _, _, _ -> finish("PLAYBACK"); true }
            audio.setOnCompletionListener { finish(if (verified) null else "ROUTE") }
            audio.addOnRoutingChangedListener(AudioRouting.OnRoutingChangedListener {
                guard {
                    if (verified && audio.routedDevice?.id != device.id) finish("ROUTE")
                }
            }, main)
            audio.setOnPreparedListener {
                guard {
                    if (!audio.setPreferredDevice(device)) return@guard finish("ROUTE")
                    // A preferred output is only a request. Verify while muted before playing.
                    audio.start()
                    probe(audio, device)
                }
            }
            audio.setOnSeekCompleteListener {
                guard {
                    if (audio.routedDevice?.id != device.id) return@guard finish("ROUTE")
                    verified = true
                    audio.setVolume(1f, 1f)
                }
            }
            audio.prepareAsync()
        }

        @android.annotation.TargetApi(28)
        private fun probe(audio: MediaPlayer, device: AudioDeviceInfo) {
            if (audio.routedDevice?.id == device.id) {
                audio.seekTo(0)
            } else if (++probes < 10) {
                main.postDelayed({ guard { probe(audio, device) } }, 20)
            } else finish("ROUTE")
        }
    }
}
