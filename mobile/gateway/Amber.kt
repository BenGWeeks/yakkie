package ie.getyakk.yakkie

import android.app.Activity
import android.content.Intent
import android.net.Uri
import com.facebook.react.bridge.*
import org.json.JSONObject

// Only request the public key and a single HTTP login signature. No relay permissions.
class Amber(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "YakkieSigner"
    private var pending: Promise? = null
    private var request = 0
    private var signer: String? = null

    private val listener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != request) return
            val promise = pending ?: return
            pending = null
            if (resultCode != Activity.RESULT_OK || data == null || data.getBooleanExtra("rejected",false)) {
                promise.reject("CANCELLED", "Signing cancelled")
                return
            }
            try {
                if (requestCode == 38012) {
                    signer = requireNotNull(data.getStringExtra("package"))
                    require(!signer.isNullOrBlank())
                    promise.resolve(requireNotNull(data.getStringExtra("result")))
                } else {
                    val event = JSONObject(requireNotNull(data.getStringExtra("event")))
                    require(event.getInt("kind") == 27235)
                    promise.resolve(android.util.Base64.encodeToString(event.toString().toByteArray(),android.util.Base64.NO_WRAP))
                }
            } catch (_: Exception) { promise.reject("SIGNER", "Invalid signer response") }
        }
    }
    init { context.addActivityEventListener(listener) }
    override fun invalidate() {
        context.removeActivityEventListener(listener)
        pending?.reject("CANCELLED", "Closed")
        pending = null
        super.invalidate()
    }
    private fun launch(intent:Intent, code:Int, promise:Promise) {
        context.runOnUiQueueThread {
            if (pending != null) {
                promise.reject("BUSY", "Signing in progress")
                return@runOnUiQueueThread
            }
            try {
                pending = promise
                request = code
                requireNotNull(context.currentActivity).startActivityForResult(intent, code)
            } catch (_: Exception) {
                pending = null
                promise.reject("SIGNER", "No signer available")
            }
        }
    }
    @ReactMethod fun publicKey(promise:Promise) {
        val intent = Intent(Intent.ACTION_VIEW,Uri.parse("nostrsigner:")).putExtra("type","get_public_key")
        launch(intent,38012,promise)
    }
    @ReactMethod fun sign(payload:String, pubkey:String, promise:Promise) {
        val pkg = signer ?: return promise.reject("SIGNER", "Choose signer first")
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("nostrsigner:"+payload))
            .setPackage(pkg).putExtra("type","sign_event").putExtra("current_user",pubkey)
        launch(intent,38013,promise)
    }
}
