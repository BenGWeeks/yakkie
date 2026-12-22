package ie.getyakk.yakkie

import android.net.Uri
import android.util.Base64
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.io.File
import java.io.IOException
import java.security.KeyStore
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import javax.net.ssl.*
import okhttp3.*
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.asRequestBody

class GatewayPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext) = listOf<NativeModule>(GatewayModule(context), Amber(context), Headphones(context))
    override fun createViewManagers(context: ReactApplicationContext) = emptyList<ViewManager<*, *>>()
}

class GatewayModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "YakkieGateway"
    private val calls = ConcurrentHashMap<String, Call>()

    private val live = LiveAudio(context)
    // App-private, excluded from Android backup. Only an explicit download can use the network.
    private data class Model(val name: String,val bytes:Long,val hash:String)
    private val models = mapOf(
        "Tiny" to Model("ggml-tiny-q5_1.bin",32152673L,"818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7"),
        "Base" to Model("ggml-base-q5_1.bin",59707625L,"422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898"),
        "Small" to Model("ggml-small-q5_1.bin",190085487L,"ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb")
    )
    private val downloading = java.util.concurrent.atomic.AtomicBoolean(false)

    @ReactMethod fun modelPath(key:String,promise: Promise) {
        val spec = models[key] ?: return promise.resolve(null)
        val model = File(context.noBackupFilesDir,spec.name)
        val modelBytes = spec.bytes
        promise.resolve(if (model.length() == modelBytes) model.absolutePath else null)
    }

    @ReactMethod fun downloadModel(key:String,promise: Promise) {
        val spec = models[key] ?: return promise.reject("MODEL","Unknown model")
        val model = File(context.noBackupFilesDir,spec.name)
        val modelBytes = spec.bytes
        if (!downloading.compareAndSet(false, true)) {
            promise.reject("BUSY", "Download in progress")
            return
        }
        Thread({
            val temp = File(context.noBackupFilesDir, "whisper.partial")
            try {
                val request = Request.Builder().url("https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/${spec.name}").build()
                val digest = java.security.MessageDigest.getInstance("SHA-256")
                val client = OkHttpClient.Builder().followSslRedirects(false)
                    .callTimeout(20, TimeUnit.MINUTES).build()
                client.newCall(request).execute().use { response ->
                    check(response.code == 200)
                    requireNotNull(response.body).byteStream().use { input ->
                        temp.outputStream().buffered().use { output ->
                            val buffer = ByteArray(65536)
                            var total = 0L
                            while (true) {
                                val n = input.read(buffer)
                                if (n < 0) break
                                total += n
                                check(total <= modelBytes)
                                digest.update(buffer, 0, n)
                                output.write(buffer, 0, n)
                            }
                            check(total == modelBytes)
                        }
                    }
                }
                check(digest.digest().joinToString("") { "%02x".format(it) } == spec.hash)
                check(temp.renameTo(model))
                promise.resolve(model.absolutePath)
            } catch (_: Exception) {
                promise.reject("MODEL", "Model download failed")
            } finally {
                temp.delete()
                downloading.set(false)
            }
        }, "YakkieModel").start()
    }
    private var conversation = ""
    @ReactMethod fun startLive(session: String, background:Boolean,title:String,label:String,promise: Promise) {
        conversation = java.util.UUID.randomUUID().toString()
        live.start(session,background,title,label,promise)
    }
    @ReactMethod fun stopLive(session: String, flush: Boolean, promise: Promise) = live.stop(session, flush, promise)
    @ReactMethod fun muteLive(session: String, muted: Boolean, promise: Promise) = live.mute(session, muted, promise)

    override fun invalidate() {
        live.close()
        calls.values.forEach { it.cancel() }
        super.invalidate()
    }

    @ReactMethod fun cancel(id: String) { calls.remove(id)?.cancel() }

    @ReactMethod
    fun upload(id: String, address: String, token: String, certificate: String, uri: String,
               from: String, to: String, reply: String, style: String, promise: Promise) {
        try {
            val pairing = uri.isEmpty() && address.endsWith("/pair")
            val login = uri.isEmpty() && address.endsWith("/session")
            val probe = uri.isEmpty() && !pairing && !login
            val client = OkHttpClient.Builder()
            if (certificate.isNotEmpty()) {
                val der = Base64.decode(certificate, Base64.NO_WRAP)
                val cert = CertificateFactory.getInstance("X.509").generateCertificate(der.inputStream()) as X509Certificate
                try {
                    cert.checkValidity()
                } catch (_: java.security.cert.CertificateExpiredException) {
                    promise.reject("CERT_EXPIRED", "Saved gateway certificate expired")
                    return
                }
                val store = KeyStore.getInstance(KeyStore.getDefaultType()).apply {
                    load(null, null)
                    setCertificateEntry("gateway", cert)
                }
                val manager = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm()).apply {
                    init(store)
                }.trustManagers.filterIsInstance<X509TrustManager>().single()
                val tls = SSLContext.getInstance("TLS").apply { init(null, arrayOf<TrustManager>(manager), null) }
                client.sslSocketFactory(tls.socketFactory, manager)
                    .certificatePinner(CertificatePinner.Builder().add(HttpUrl.Builder().scheme("https").host(java.net.URL(address).host).build().host, CertificatePinner.pin(cert)).build())
            }
            val form = if (address.endsWith("/text")) uri.toRequestBody("application/json".toMediaType()) else if (uri.isEmpty()) ByteArray(0).toRequestBody() else {
                val file = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
                require(file.startsWith(context.cacheDir.canonicalFile) && file.extension in setOf("m4a", "wav"))
                val mime = if (file.extension == "wav") "audio/wav" else "audio/mp4"
                MultipartBody.Builder().setType(MultipartBody.FORM)
                    .addFormDataPart("file", "clip.${file.extension}", file.asRequestBody(mime.toMediaType()))
                    .addFormDataPart("from", from).addFormDataPart("to", to).build()
            }
            val request = Request.Builder().url(address).header("Authorization", if (login) "Nostr $token" else "Bearer $token").apply { if (reply.isNotEmpty()) header("X-Yakkie-Reply", reply) }.apply { if (style.isNotEmpty()) {
                header("X-Yakkie-Style", style)
                if (conversation.isNotEmpty()) header("X-Yakkie-Conversation", conversation)
            } }.post(form).build()
            require(request.url.isHttps)
            val call = client
                .followRedirects(false).followSslRedirects(false).retryOnConnectionFailure(false)
                .callTimeout(if (probe) 12L else if (style.isNotEmpty()) 20L else 90L, TimeUnit.SECONDS).readTimeout(90, TimeUnit.SECONDS).build().newCall(request)
            calls[id] = call
            call.enqueue(object : okhttp3.Callback {
                override fun onFailure(call: Call, e: IOException) {
                    calls.remove(id)
                    val code = when (e) {
                        is java.net.UnknownHostException -> "DNS"
                        is SSLException -> "TLS"
                        is java.io.InterruptedIOException -> "TIMEOUT"
                        is java.net.ConnectException, is java.net.NoRouteToHostException -> "CONNECT"
                        else -> "IO"
                    }
                    promise.reject(code, "Connection failed")
                }
                override fun onResponse(call: Call, response: Response) {
                    try {
                        response.use {
                            if (probe && it.code == 413) {
                                promise.resolve("OK")
                                return
                            }
                            if (!it.isSuccessful || probe) {
                                promise.reject("HTTP_"+it.code, "Gateway response")
                                return
                            }
                            val body = requireNotNull(it.body)
                            if (pairing || login) require(body.contentLength() in 1L..512L)
                            promise.resolve(body.string())
                        }
                    } catch (_: Exception) {
                        promise.reject("gateway", "Response failed")
                    } finally { calls.remove(id) }
                }
            })
        } catch (_: Exception) {
            calls.remove(id)
            promise.reject("SETUP", "Check private setup")
        }
    }
}
