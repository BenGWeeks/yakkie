package ie.getyakk.yakkie

import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.net.Uri
import com.facebook.react.bridge.*
import com.facebook.react.common.LifecycleState
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.sqrt

private const val RATE = 16000
private const val FRAME = RATE / 50 // 20 ms

internal class LiveAudio(private val context: ReactApplicationContext) : LifecycleEventListener {
    private class Run(val session: String,val background:Boolean) {
        @Volatile var stopping = false
        @Volatile var flush = false
        @Volatile var muted = false
        @Volatile var generation = 0
        val stops = mutableListOf<Promise>()
    }

    private var active: Run? = null
    private var closed = false
    private val cache = File(context.cacheDir, "YakkieLive")

    init {
        context.addLifecycleEventListener(this)
        // Sweep any orphaned audio left behind by a killed process.
        cache.listFiles()?.filter { it.extension == "wav" }?.forEach { it.delete() }
    }

    @Synchronized fun start(session: String, background:Boolean,title:String,label:String,promise: Promise) {
        if (active != null || closed || context.lifecycleState != LifecycleState.RESUMED ||
            context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            promise.reject("MIC", "Microphone unavailable")
            return
        }
        val run = Run(session,background)
        if (background) {
            try {
                ListeningService.start(context,session,title,label) { stop(session,false,null) }
            } catch (_:Exception) {
                promise.reject("NOTIFICATIONS","Notification unavailable")
                return
            }
        }
        active = run
        Thread({ capture(run, promise) }, "YakkieLive").start()
    }

    @Synchronized fun stop(session: String?, flush: Boolean, promise: Promise?) {
        val run = active
        if (run == null || (session != null && session != run.session)) {
            promise?.resolve(null)
            return
        }
        if (!run.stopping || !flush) run.flush = flush
        run.stopping = true
        if (promise != null) run.stops.add(promise)
    }

    @Synchronized fun mute(session: String, muted: Boolean, promise: Promise) {
        active?.takeIf { it.session == session }?.let {
            it.muted = muted
            it.generation++
        }
        promise.resolve(null)
    }

    @Synchronized override fun onHostPause() { if(active?.background != true) stop(null,false,null) }
    override fun onHostDestroy() = stop(null, false, null)
    override fun onHostResume() {}

    @Synchronized fun close() {
        closed = true
        context.removeLifecycleEventListener(this)
        stop(null, false, null)
    }

    private fun emit(run: Run, kind: String, fields: WritableMap.() -> Unit = {}) {
        if (context.hasActiveReactInstance()) {
            context.emitDeviceEvent("YakkieLive", Arguments.createMap().apply {
                putString("session", run.session)
                putString("kind", kind)
                fields()
            })
        }
    }

    private fun capture(run: Run, promise: Promise) {
        var source: AudioRecord? = null
        var started = false
        try {
            val channel = AudioFormat.CHANNEL_IN_MONO
            val encoding = AudioFormat.ENCODING_PCM_16BIT
            val minimum = AudioRecord.getMinBufferSize(RATE, channel, encoding)
            require(minimum > 0)
            val mic = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,
                RATE, channel, encoding, maxOf(minimum, RATE))
            source = mic
            synchronized(this) {
                check(!run.stopping && mic.state == AudioRecord.STATE_INITIALIZED)
                mic.startRecording()
                check(mic.recordingState == AudioRecord.RECORDSTATE_RECORDING)
                started = true
                promise.resolve(null)
            }
            val frame = ShortArray(FRAME)
            val detector = Utterance()
            var generation = run.generation
            var elapsed = 0L
            // Keep Stop responsive even when the audio route stops returning samples.
            var filled = 0
            var lastFrame = android.os.SystemClock.elapsedRealtime()
            while (!run.stopping) {
                val n = mic.read(frame, filled, FRAME - filled, AudioRecord.READ_NON_BLOCKING)
                if (run.stopping) break
                check(n >= 0)
                filled += n
                val now = android.os.SystemClock.elapsedRealtime()
                if (filled < FRAME) {
                    check(now - lastFrame < 10000L)
                    Thread.sleep(10)
                    continue
                }
                lastFrame = now
                filled = 0
                elapsed += FRAME
                if (generation != run.generation || run.muted) {
                    generation = run.generation
                    detector.reset()
                    continue
                }
                val rms = sqrt(frame.sumOf { it.toDouble() * it } / FRAME)
                if (elapsed % (FRAME * 5) == 0L) {
                    emit(run, "level") { putDouble("value", (rms / 4000).coerceIn(0.0, 1.0)) }
                }
                if (detector.accept(frame, rms)) deliver(run, generation, detector, elapsed)
            }
            if (run.flush && detector.hasSpeech()) deliver(run, generation, detector, elapsed)
        } catch (_: Exception) {
            if (!started) promise.reject("MIC", "Microphone unavailable")
            else if (!run.stopping) emit(run, "error")
        } finally {
            runCatching { source?.stop() }
            source?.release()
            synchronized(this) {
                if(run.background) ListeningService.end(context,run.session)
                active = null
                runCatching { emit(run, "stopped") }
                run.stops.forEach { it.resolve(null) }
            }
        }
    }

    private fun deliver(run: Run, generation: Int, detector: Utterance, elapsed: Long) {
        val offset = (elapsed - detector.samples).toDouble() / RATE
        cache.mkdirs()
        val file = File.createTempFile("turn-", ".wav", cache)
        var sent = false
        try {
            file.writeBytes(detector.wav())
            synchronized(this) {
                if (generation == run.generation && !run.muted && (!run.stopping || run.flush) &&
                    !closed && context.hasActiveReactInstance()) {
                    emit(run, "chunk") {
                        putString("uri", Uri.fromFile(file).toString())
                        putDouble("offset", offset)
                        putInt("durationMs", detector.samples * 1000 / RATE)
                    }
                    sent = true
                }
            }
        } finally {
            detector.reset()
            if (!sent) file.delete()
        }
    }
}

private class Utterance {
    private val data = ShortArray(RATE * 6)
    private var voiced = 0
    private var quiet = 0
    private var noise = 95.0
    var samples = 0
        private set

    fun reset() {
        samples = 0
        voiced = 0
        quiet = 0
    }

    fun hasSpeech() = voiced >= 9

    fun accept(frame: ShortArray, rms: Double): Boolean {
        if (rms >= maxOf(170.0, noise * 2.3)) {
            voiced++
            quiet = 0
        } else {
            quiet++
            if (!hasSpeech()) {
                noise = 0.96 * noise + 0.04 * rms
                if (quiet >= 5) voiced = 0
            }
        }
        // Preserve 300 ms of context before speech, never enqueue a silent clip.
        val lead = 15 * FRAME
        if (voiced == 0 && samples >= lead) {
            data.copyInto(data, 0, samples - lead, samples)
            samples = lead
        }
        frame.copyInto(data, samples)
        samples += frame.size
        return hasSpeech() && (quiet >= 30 || samples == data.size)
    }

    fun wav(): ByteArray {
        val bytes = samples * 2
        return ByteBuffer.allocate(44 + bytes).order(ByteOrder.LITTLE_ENDIAN).apply {
            put("RIFF".toByteArray())
            putInt(36 + bytes)
            put("WAVEfmt ".toByteArray())
            putInt(16)
            putShort(1)
            putShort(1)
            putInt(RATE)
            putInt(RATE * 2)
            putShort(2)
            putShort(16)
            put("data".toByteArray())
            putInt(bytes)
            asShortBuffer().put(data, 0, samples)
        }.array()
    }
}
