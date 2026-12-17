package io.github.bartonmuller.planhd

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class Row(val id: String, val title: String, val prio: Int, val meta: String, val over: Boolean, val project: String)
data class Running(val desc: String, val start: Long, val color: String, val task: String = "")
data class Proj(val id: String, val name: String, val color: String)
// Totals for today in milliseconds (-1 when unknown): calendar events, planned, tracked.
data class Model(val running: Running?, val rows: List<Row>, val projects: List<Proj>, val cal: Long, val plan: Long, val tracked: Long)

// What the widget shows. The app writes a snapshot; taps on the widget are queued as actions with their time and applied to the
// snapshot here at once, so the widget reacts instantly, and handed to the app the next time it opens.
object WidgetStore {
  private fun prefs(c: Context) = c.getSharedPreferences("planhd_widget", Context.MODE_PRIVATE)

  fun setSnapshot(c: Context, json: String) { prefs(c).edit().putString("snap", json).apply() }

  fun push(c: Context, op: JSONObject) = synchronized(this) {
    val q = queue(c)
    q.put(op)
    prefs(c).edit().putString("queue", q.toString()).apply()
  }

  fun drain(c: Context): String = synchronized(this) {
    val s = prefs(c).getString("queue", "[]") ?: "[]"
    prefs(c).edit().putString("queue", "[]").apply()
    s
  }

  private fun queue(c: Context): JSONArray = try { JSONArray(prefs(c).getString("queue", "[]")) } catch (e: Exception) { JSONArray() }

  fun model(c: Context): Model {
    val snap = try { JSONObject(prefs(c).getString("snap", "{}") ?: "{}") } catch (e: Exception) { JSONObject() }
    val rows = ArrayList<Row>()
    val ts = snap.optJSONArray("tasks") ?: JSONArray()
    for (i in 0 until ts.length()) {
      val t = ts.getJSONObject(i)
      rows.add(Row(t.optString("id"), t.optString("title"), t.optInt("prio"), t.optString("meta"), t.optBoolean("over"), t.optString("pc", "base")))
    }
    val projects = ArrayList<Proj>()
    snap.optJSONArray("projects")?.let { for (i in 0 until it.length()) it.getJSONObject(i).let { p -> projects.add(Proj(p.optString("id"), p.optString("name"), p.optString("color", "base"))) } }
    var running: Running? = snap.optJSONObject("running")?.let { Running(it.optString("desc"), it.optLong("start"), it.optString("color", "blue"), it.optString("task")) }
    val q = queue(c)
    for (i in 0 until q.length()) {
      val a = q.getJSONObject(i)
      val at = a.optLong("ts")
      when (a.optString("t")) {
        "start" -> rows.firstOrNull { it.id == a.optString("id") }?.let { running = Running(it.title, at, it.project, it.id) }
        "track" -> running = Running(a.optString("title"), at, projects.firstOrNull { it.id == a.optString("project") }?.color ?: "blue")
        "stop" -> running = null
        "done" -> rows.removeAll { it.id == a.optString("id") }
        "add" -> {
          val p = projects.firstOrNull { it.id == a.optString("project") }
          rows.add(Row("q$at", a.optString("title"), a.optInt("prio"), p?.name ?: "", false, p?.color ?: "base"))
          rows.sortByDescending { it.prio }
        }
      }
    }
    val tot = snap.optJSONObject("tot")
    return Model(running, rows, projects, tot?.optLong("cal", -1) ?: -1, tot?.optLong("plan", -1) ?: -1, tot?.optLong("trk", -1) ?: -1)
  }
}
