package ie.getyakk.yakkie

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.widget.RemoteViews
import android.widget.Toast
import java.util.Calendar
import java.util.Locale

private val languages = listOf("hu", "en", "es", "fr").map { Locale.forLanguageTag(it) }
private val words = listOf(
    "oroszlán|lion|león|lion",
    "víz|water|agua|eau",
    "kenyér|bread|pan|pain",
    "leves|soup|sopa|soupe",
    "alma|apple|manzana|pomme",
    "vacsora|dinner|cena|dîner",
    "kávé|coffee|café|café",
    "asztal|table|mesa|table",
    "tej|milk|leche|lait",
    "család|family|familia|famille",
    "barát|friend|amigo|ami",
    "kert|garden|jardín|jardin",
    "kanál|spoon|cuchara|cuillère",
    "madár|bird|pájaro|oiseau",
    "sajt|cheese|queso|fromage",
    "hal|fish|pescado|poisson",
    "só|salt|sal|sel",
    "torta|cake|tarta|gâteau",
    "pohár|glass|vaso|verre",
    "virág|flower|flor|fleur",
    "köszönöm|thank you|gracias|merci",
    "reggeli|breakfast|desayuno|petit déjeuner",
    "ház|house|casa|maison",
    "vaj|butter|mantequilla|beurre",
    "tányér|plate|plato|assiette",
    "méz|honey|miel|miel",
    "villa|fork|tenedor|fourchette",
    "csirke|chicken|pollo|poulet",
    "szőlő|grapes|uvas|raisin",
    "ebéd|lunch|almuerzo|déjeuner",
    "kés|knife|cuchillo|couteau"
).map { it.split('|') }

private const val LEARN = "ie.getyakk.yakkie.LEARN"
private const val GLOSS = "ie.getyakk.yakkie.GLOSS"
private const val PLAY = "ie.getyakk.yakkie.PLAY"
private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

class LimeWordWidget : WordWidget()
class PaperWordWidget : WordWidget()

open class WordWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { render(context, it, null) }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context, manager: AppWidgetManager, id: Int, options: android.os.Bundle
    ) {
        render(context, id, null)
    }

    override fun onDeleted(context: Context, ids: IntArray) {
        ids.forEach { context.getSharedPreferences("word-$it", 0).edit().clear().apply() }
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action !in listOf(PLAY, LEARN, GLOSS)) {
            super.onReceive(context, intent)
            return
        }
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, -1)
        if (id <= 0) return
        if (intent.action == PLAY) {
            // Speak exactly the displayed word even if Android deferred today's refresh.
            val word = intent.getStringExtra("word") ?: return
            val lang = languages.getOrNull(intent.getIntExtra("language", -1)) ?: return
            pronounce(context.applicationContext, word, lang)
        } else {
            render(context, id, intent.action)
        }
    }

    private fun render(context: Context, id: Int, action: String?) {
        val prefs = context.getSharedPreferences("word-$id", 0)
        var from = prefs.getInt("learn", 0)
        var to = prefs.getInt("gloss", 1)
        fun next(start: Int, skip: Int): Int {
            val candidate = (start + 1) % languages.size
            return if (candidate == skip) (candidate + 1) % languages.size else candidate
        }
        if (action == LEARN) from = next(from, to)
        if (action == GLOSS) to = next(to, from)
        if (action != null) prefs.edit().putInt("learn", from).putInt("gloss", to).apply()
        val now = Calendar.getInstance()
        val day = (now.timeInMillis + now.timeZone.getOffset(now.timeInMillis)) / 86400000L
        val row = words[Math.floorMod(day - 20808L, words.size.toLong()).toInt()]
        fun click(command: String): PendingIntent {
            val intent = Intent(context, javaClass).setAction(command)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                .putExtra("word", row[from]).putExtra("language", from)
            return PendingIntent.getBroadcast(context, id, intent, FLAGS)
        }
        val display = context.resources.configuration.locales[0]
        val options = AppWidgetManager.getInstance(context).getAppWidgetOptions(id)
        val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 280)
        val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 130)
        val layout = when {
            width < 230 -> R.layout.yak_compact
            height >= 185 -> R.layout.yak_large
            else -> R.layout.yak_widget
        }
        val themed = when (this) {
            is LimeWordWidget -> when (layout) {
                R.layout.yak_compact -> R.layout.yak_compact_lime
                R.layout.yak_large -> R.layout.yak_large_lime
                else -> R.layout.yak_widget_lime
            }
            is PaperWordWidget -> when (layout) {
                R.layout.yak_compact -> R.layout.yak_compact_paper
                R.layout.yak_large -> R.layout.yak_large_paper
                else -> R.layout.yak_widget_paper
            }
            else -> layout
        }
        val view = RemoteViews(context.packageName, themed)
        if (layout == R.layout.yak_large) {
            val names = listOf(from, to).joinToString(" → ") { languages[it].getDisplayLanguage(display) }
            view.setTextViewText(R.id.yak_pair, names)
        }
        fun langControl(viewId: Int, language: Locale, label: Int, command: String) {
            view.setTextViewText(viewId, language.language.uppercase(Locale.ROOT))
            view.setContentDescription(viewId, context.getString(label) + " · " + language.getDisplayLanguage(display))
            view.setOnClickPendingIntent(viewId, click(command))
        }
        langControl(R.id.yak_from, languages[from], R.string.yak_learn, LEARN)
        langControl(R.id.yak_to, languages[to], R.string.yak_translate, GLOSS)
        view.setTextViewText(R.id.yak_word, row[from])
        view.setTextViewText(R.id.yak_meaning, row[to])
        view.setContentDescription(R.id.yak_speak, context.getString(R.string.yak_say) + " · " + row[from])
        view.setOnClickPendingIntent(R.id.yak_speak, click(PLAY))
        val launch = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val open = PendingIntent.getActivity(context, id, launch, FLAGS)
        view.setOnClickPendingIntent(R.id.yak_open, open)
        if (layout != R.layout.yak_compact) view.setOnClickPendingIntent(R.id.yak_title, open)
        AppWidgetManager.getInstance(context).updateAppWidget(id, view)
    }

    private fun pronounce(context: Context, word: String, language: Locale) {
        val pending = goAsync()
        val handler = Handler(Looper.getMainLooper())
        var engine: TextToSpeech? = null
        var done = false
        fun finish(failed: Boolean) {
            if (done) return
            done = true
            handler.removeCallbacksAndMessages(null)
            engine?.shutdown()
            if (failed) Toast.makeText(context, context.getString(R.string.yak_missing) +
                " " + language.displayLanguage, Toast.LENGTH_SHORT).show()
            pending.finish()
        }
        handler.postDelayed({ finish(true) }, 8000L)
        engine = TextToSpeech(context) { status ->
            handler.post {
                if (done) return@post
                val tts = engine
                if (tts == null || status != TextToSpeech.SUCCESS) {
                    finish(true)
                    return@post
                }
                val localVoice = tts.voices?.firstOrNull {
                    it.locale.language == language.language && !it.isNetworkConnectionRequired &&
                        TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty()
                }
                if (localVoice == null || tts.setVoice(localVoice) != TextToSpeech.SUCCESS) {
                    finish(true)
                    return@post
                }
                tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(id: String?) {}
                    override fun onDone(id: String?) { handler.post { finish(false) } }
                    @Deprecated("Android compatibility")
                    override fun onError(id: String?) { handler.post { finish(true) } }
                })
                if (tts.speak(word, TextToSpeech.QUEUE_FLUSH, null, "word") != TextToSpeech.SUCCESS) finish(true)
            }
        }
    }
}
