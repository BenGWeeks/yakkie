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
                cert.checkValidity()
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
