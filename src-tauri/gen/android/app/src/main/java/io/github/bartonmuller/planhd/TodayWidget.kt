package io.github.bartonmuller.planhd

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
private val RINGS = intArrayOf(R.drawable.ring_0, R.drawable.ring_1, R.drawable.ring_2, R.drawable.ring_3)
private val PRIO_LABEL = arrayOf("NO PRIORITY", "LOW", "MEDIUM", "HIGH")

fun hours(ms: Long): String {
  if (ms < 0) return "–"
  val m = ms / 60000
  return if (m < 60) "${m}m" else if (m % 60 == 0L) "${m / 60}h" else "${m / 60}h ${m % 60}m"
}

// The list as the widget draws it: a heading for each priority, then its tasks (already in date order).
sealed class Item {
  data class Group(val prio: Int) : Item()
  data class Task(val row: Row) : Item()
}
fun grouped(rows: List<Row>): List<Item> {
  val out = ArrayList<Item>()
  var last = -1
  for (r in rows) {
    val p = r.prio.coerceIn(0, 3)
    if (p != last) { out.add(Item.Group(p)); last = p }
    out.add(Item.Task(r))
  }
  return out
}

class TodayWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = refresh(context)

  companion object {
    const val ACTION_ROW = "io.github.bartonmuller.planhd.ROW"
    const val ACTION_STOP = "io.github.bartonmuller.planhd.STOP"

    fun refresh(ctx: Context) {
      TimerNotification.update(ctx)
      val mgr = AppWidgetManager.getInstance(ctx)
      val ids = mgr.getAppWidgetIds(ComponentName(ctx, TodayWidget::class.java))
      if (ids.isEmpty()) return
      for (id in ids) mgr.updateAppWidget(id, build(ctx, id))
      mgr.notifyAppWidgetViewDataChanged(ids, R.id.list)
    }

    private fun launch(ctx: Context, route: String?): PendingIntent {
      val i = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)!!
      if (route != null) i.putExtra("planhd_route", route)
      return PendingIntent.getActivity(ctx, if (route == null) 0 else 2, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun broadcast(ctx: Context, action: String, mutable: Boolean): PendingIntent =
      PendingIntent.getBroadcast(ctx, 0, Intent(ctx, ActionReceiver::class.java).setAction(action),
        PendingIntent.FLAG_UPDATE_CURRENT or (if (mutable) PendingIntent.FLAG_MUTABLE else PendingIntent.FLAG_IMMUTABLE))

    private fun build(ctx: Context, widgetId: Int): RemoteViews {
      val m = WidgetStore.model(ctx)
      val v = RemoteViews(ctx.packageName, R.layout.widget_today)
      val quick = PendingIntent.getActivity(ctx, 1, Intent(ctx, QuickAddActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      v.setTextViewText(R.id.t_cal, hours(m.cal))
      v.setTextViewText(R.id.t_plan, hours(m.plan))
      v.setTextViewText(R.id.t_trk, hours(m.tracked))
      v.setOnClickPendingIntent(R.id.head, launch(ctx, "plan"))
      v.setOnClickPendingIntent(R.id.input, quick)

      val r = m.running
      if (r != null) {
        v.setViewVisibility(R.id.timer, android.view.View.VISIBLE)
        v.setTextViewText(R.id.timer_desc, r.desc.ifBlank { "Working" })
        v.setInt(R.id.timer_bg, "setColorFilter", (flexoki(r.color) and 0x00FFFFFF) or 0xFF000000.toInt())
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
          "stop" -> WidgetStore.push(ctx, JSONObject().put("t", "stop").put("ts", now))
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
    private var items: List<Item> = emptyList()
    private var tracking: String = ""
    override fun onCreate() {}
    override fun onDataSetChanged() { val m = WidgetStore.model(ctx); items = grouped(m.rows); tracking = m.running?.task ?: "" }
    override fun onDestroy() {}
    override fun getCount() = items.size
    override fun getLoadingView(): RemoteViews? = null
    override fun getViewTypeCount() = 2
    override fun getItemId(position: Int) = position.toLong()
    override fun hasStableIds() = true

    override fun getViewAt(position: Int): RemoteViews {
      return when (val item = items[position]) {
        is Item.Group -> {
          val v = RemoteViews(ctx.packageName, R.layout.widget_group)
          val c = flexoki(PRIO[item.prio])
          v.setTextViewText(R.id.label, PRIO_LABEL[item.prio])
          v.setTextColor(R.id.label, c)
          v.setInt(R.id.flag, "setColorFilter", c)
          v
        }
        is Item.Task -> {
          val r = item.row
          val v = RemoteViews(ctx.packageName, R.layout.widget_row)
          v.setTextViewText(R.id.title, r.title)
          v.setTextViewText(R.id.meta, r.meta)
          v.setViewVisibility(R.id.meta, if (r.meta.isBlank()) android.view.View.GONE else android.view.View.VISIBLE)
          v.setTextColor(R.id.meta, if (r.over) flexoki("red") else flexoki(r.project))
          v.setImageViewResource(R.id.ring, RINGS[r.prio.coerceIn(0, 3)])
          val on = tracking.isNotEmpty() && tracking == r.id
          v.setImageViewResource(R.id.play, if (on) R.drawable.ic_stop_orange else R.drawable.ic_play)
          fun fill(op: String) = Intent().putExtra("op", op).putExtra("id", r.id)
          v.setOnClickFillInIntent(R.id.ring, fill("done"))
          v.setOnClickFillInIntent(R.id.play, fill(if (on) "stop" else "start"))
          v.setOnClickFillInIntent(R.id.text, fill("open"))
          v
        }
      }
    }
  }
}
