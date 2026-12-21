package ie.getyakk.yakkie

import android.app.*
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder

// One explicitly started live session. Never restart capture after process death.
class ListeningService : Service() {
    private var session: String? = null

    companion object {
        private const val CHANNEL = "live_translation"
        private const val ID = 1824
        private class Owner(val session: String, val stop: () -> Unit)
        @Volatile private var owner: Owner? = null

        fun start(context: Context, session: String, title: String, label: String, stop: () -> Unit) {
            val manager = context.getSystemService(NotificationManager::class.java)
            check(manager.areNotificationsEnabled())
            if (Build.VERSION.SDK_INT >= 26) {
                manager.createNotificationChannel(NotificationChannel(CHANNEL, "Yakkie", NotificationManager.IMPORTANCE_LOW))
                check(manager.getNotificationChannel(CHANNEL).importance != NotificationManager.IMPORTANCE_NONE)
            }
            val intent = Intent(context, ListeningService::class.java).putExtra("session",session)
                .putExtra("title",title).putExtra("label",label)
            owner = Owner(session,stop)
            try {
                if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent) else context.startService(intent)
            } catch (e: Exception) {
                owner = null
                throw e
            }
        }
        fun end(context: Context, session: String) {
            if (owner?.session != session) return
            owner = null
            context.stopService(Intent(context, ListeningService::class.java))
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val id = intent?.getStringExtra("session")
        val running = owner
        if (id == null || running == null || id != running.session) {
            if (running == null) stopSelf(startId)
            return START_NOT_STICKY
        }
        session = id
        if (intent.action == "stop") {
            running.stop()
            stopSelf(startId)
            return START_NOT_STICKY
        }
        try {
            val immutable = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            val stop = PendingIntent.getService(this, ID,
                Intent(this, ListeningService::class.java).setAction("stop").putExtra("session",id), immutable)
            val open = PendingIntent.getActivity(this, ID, Intent(this, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), immutable)
            val builder = if(Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CHANNEL) else Notification.Builder(this)
            builder.setContentTitle(intent.getStringExtra("title"))
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setOngoing(true).setContentIntent(open).setDeleteIntent(stop)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .addAction(Notification.Action.Builder(null, intent.getStringExtra("label"), stop).build())
            if(Build.VERSION.SDK_INT >= 31) builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
            startForeground(ID,builder.build())
        } catch (_: Exception) {
            running.stop()
            stopSelf(startId)
        }
        return START_NOT_STICKY
    }
    override fun onTaskRemoved(rootIntent: Intent?) {
        owner?.takeIf { it.session == session }?.stop?.invoke()
        stopSelf()
    }
    override fun onDestroy() {
        owner?.takeIf { it.session == session }?.stop?.invoke()
        super.onDestroy()
    }
}
