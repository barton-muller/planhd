package __PKG__

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.SystemClock
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import org.json.JSONObject

// Flexoki, the 400 shades that read well on the dark card.
fun flexoki(name: String): Int = Color.parseColor(
  when (name) {
    "red" -> "#D14D41"; "orange" -> "#DA702C"; "yellow" -> "#D0A215"; "green" -> "#879A39"; "cyan" -> "#3AA99F"
    "blue" -> "#4385BE"; "purple" -> "#8B7EC8"; "magenta" -> "#CE5D97"; else -> "#878580"
  }
)
private val PRIO = arrayOf("base", "blue", "yellow", "red")

class TodayWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = refresh(context)

  companion object {
    const val ACTION_ROW = "__PKG__.ROW"
    const val ACTION_STOP = "__PKG__.STOP"

    fun refresh(ctx: Context) {
      val mgr = AppWidgetManager.getInstance(ctx)
      val ids = mgr.getAppWidgetIds(ComponentName(ctx, TodayWidget::class.java))
      if (ids.isEmpty()) return
      for (id in ids) mgr.updateAppWidget(id, build(ctx, id))
      mgr.notifyAppWidgetViewDataChanged(ids, R.id.list)
    }

    private fun launch(ctx: Context): PendingIntent =
      PendingIntent.getActivity(ctx, 0, ctx.packageManager.getLaunchIntentForPackage(ctx.packageName), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun broadcast(ctx: Context, action: String, mutable: Boolean): PendingIntent =
      PendingIntent.getBroadcast(ctx, 0, Intent(ctx, ActionReceiver::class.java).setAction(action),
        PendingIntent.FLAG_UPDATE_CURRENT or (if (mutable) PendingIntent.FLAG_MUTABLE else PendingIntent.FLAG_IMMUTABLE))

    private fun build(ctx: Context, widgetId: Int): RemoteViews {
      val m = WidgetStore.model(ctx)
      val v = RemoteViews(ctx.packageName, R.layout.widget_today)
      val quick = PendingIntent.getActivity(ctx, 1, Intent(ctx, QuickAddActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      v.setTextViewText(R.id.date, m.date)
      v.setOnClickPendingIntent(R.id.head, launch(ctx))
      v.setOnClickPendingIntent(R.id.add, quick)
      v.setOnClickPendingIntent(R.id.input, quick)

      val r = m.running
      if (r != null) {
        v.setViewVisibility(R.id.timer, android.view.View.VISIBLE)
        v.setTextViewText(R.id.timer_desc, r.desc.ifBlank { "Working" })
        v.setInt(R.id.timer, "setBackgroundColor", (flexoki(r.color) and 0x00FFFFFF) or 0x55000000)
        v.setChronometer(R.id.timer_clock, SystemClock.elapsedRealtime() - (System.currentTimeMillis() - r.start), null, true)
        v.setOnClickPendingIntent(R.id.timer_stop, broadcast(ctx, ACTION_STOP, false))
      } else {
        v.setChronometer(R.id.timer_clock, SystemClock.elapsedRealtime(), null, false)
        v.setViewVisibility(R.id.timer, android.view.View.GONE)
      }

      val svc = Intent(ctx, TodayService::class.java).apply {
        putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
        data = Uri.parse(toUri(Intent.URI_INTENT_SCHEME))
      }
      v.setRemoteAdapter(R.id.list, svc)
      v.setEmptyView(R.id.list, R.id.empty)
      v.setPendingIntentTemplate(R.id.list, broadcast(ctx, ACTION_ROW, true))
      return v
    }
  }
}

// Taps on the widget arrive here. Kept apart from the provider so that it does not need to be exported.
class ActionReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    val now = System.currentTimeMillis()
    when (intent.action) {
      TodayWidget.ACTION_STOP -> WidgetStore.push(ctx, JSONObject().put("t", "stop").put("ts", now))
      TodayWidget.ACTION_ROW -> {
        val id = intent.getStringExtra("id") ?: return
        when (intent.getStringExtra("op")) {
          "done" -> WidgetStore.push(ctx, JSONObject().put("t", "done").put("id", id).put("ts", now))
          "start" -> WidgetStore.push(ctx, JSONObject().put("t", "start").put("id", id).put("ts", now))
          "open" -> ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.let { ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }
      }
      else -> return
    }
    TodayWidget.refresh(ctx)
  }
}

class TodayService : RemoteViewsService() {
  override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Factory(applicationContext)

  private class Factory(private val ctx: Context) : RemoteViewsFactory {
    private var rows: List<Row> = emptyList()
    override fun onCreate() {}
    override fun onDataSetChanged() { rows = WidgetStore.model(ctx).rows }
    override fun onDestroy() {}
    override fun getCount() = rows.size
    override fun getLoadingView(): RemoteViews? = null
    override fun getViewTypeCount() = 1
    override fun getItemId(position: Int) = position.toLong()
    override fun hasStableIds() = true

    override fun getViewAt(position: Int): RemoteViews {
      val r = rows[position]
      val v = RemoteViews(ctx.packageName, R.layout.widget_row)
      v.setTextViewText(R.id.title, r.title)
      v.setTextViewText(R.id.meta, r.meta)
      v.setViewVisibility(R.id.meta, if (r.meta.isBlank()) android.view.View.GONE else android.view.View.VISIBLE)
      v.setTextColor(R.id.meta, if (r.over) flexoki("red") else flexoki(r.project))
      v.setInt(R.id.ring, "setColorFilter", flexoki(PRIO[r.prio.coerceIn(0, 3)]))
      fun fill(op: String) = Intent().putExtra("op", op).putExtra("id", r.id)
      v.setOnClickFillInIntent(R.id.ring, fill("done"))
      v.setOnClickFillInIntent(R.id.play, fill("start"))
      v.setOnClickFillInIntent(R.id.text, fill("open"))
      return v
    }
  }
}
