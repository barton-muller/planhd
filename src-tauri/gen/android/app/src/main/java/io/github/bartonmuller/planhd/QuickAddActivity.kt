package io.github.bartonmuller.planhd

import android.app.Activity
import android.app.DatePickerDialog
import android.graphics.Color
import android.os.Bundle
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.PopupMenu
import android.widget.TextView
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject
import java.util.Calendar

// The sheet behind the widget's input line: it sits at the top of the screen, with the same options on the line below
// (priority, date, project, time, today). + makes a task, play starts tracking. Nothing here opens the app; the widget updates at once
// and the app picks the action up later.
class QuickAddActivity : Activity() {
  private var prio = 0
  private var proj: Proj? = null
  private var due: String? = null
  private var est = 0
  private var today = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.activity_quick_add)
    // The sheet sits at the top, below the status bar, so neither the keyboard nor the gesture bar can ever cover it.
    val gap = (10 * resources.displayMetrics.density).toInt()
    ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.root)) { v, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      v.setPadding(bars.left + gap, bars.top + gap, bars.right + gap, 0)
      insets
    }
    val box = findViewById<EditText>(R.id.q)
    val projects = WidgetStore.model(this).projects
    val oPrio = findViewById<TextView>(R.id.o_prio)
    val oDue = findViewById<TextView>(R.id.o_due)
    val oProj = findViewById<TextView>(R.id.o_proj)
    val oEst = findViewById<TextView>(R.id.o_est)
    val oToday = findViewById<TextView>(R.id.o_today)
    val names = arrayOf("No priority", "Low", "Medium", "High")
    val tints = arrayOf("base", "blue", "yellow", "red")

    fun tint(v: TextView, color: Int) = v.compoundDrawablesRelative[0]?.mutate()?.setTint(color)
    fun refresh() {
      oPrio.text = if (prio == 0) "Priority" else names[prio]
      tint(oPrio, flexoki(tints[prio]))
      oDue.text = due?.let { d -> d.substring(8) + "/" + d.substring(5, 7) } ?: "Date"
      oProj.text = proj?.name ?: "Project"
      tint(oProj, if (proj != null) flexoki(proj!!.color) else Color.parseColor("#CECDC3"))
      oEst.text = if (est == 0) "Time" else hours(est * 60000L)
      oToday.setBackgroundResource(if (today) R.drawable.chip_on else R.drawable.chip_bg)
    }
    refresh()

    oPrio.setOnClickListener { v ->
      PopupMenu(this, v).apply { names.forEachIndexed { i, n -> menu.add(0, i, i, n) }; setOnMenuItemClickListener { prio = it.itemId; refresh(); true }; show() }
    }
    oProj.setOnClickListener { v ->
      PopupMenu(this, v).apply {
        menu.add(0, -1, 0, "No project")
        projects.forEachIndexed { i, p -> menu.add(0, i, i + 1, p.name) }
        setOnMenuItemClickListener { proj = projects.getOrNull(it.itemId); refresh(); true }
        show()
      }
    }
    oEst.setOnClickListener { v ->
      val steps = intArrayOf(0, 15, 30, 45, 60, 90, 120, 180)
      PopupMenu(this, v).apply { steps.forEachIndexed { i, m -> menu.add(0, i, i, if (m == 0) "No estimate" else hours(m * 60000L)) }; setOnMenuItemClickListener { est = steps[it.itemId]; refresh(); true }; show() }
    }
    oDue.setOnClickListener { v ->
      fun day(add: Int): String { val c = Calendar.getInstance(); c.add(Calendar.DAY_OF_MONTH, add); return "%04d-%02d-%02d".format(c[Calendar.YEAR], c[Calendar.MONTH] + 1, c[Calendar.DAY_OF_MONTH]) }
      PopupMenu(this, v).apply {
        menu.add(0, 0, 0, "Today"); menu.add(0, 1, 1, "Tomorrow"); menu.add(0, 2, 2, "In a week"); menu.add(0, 3, 3, "Pick a date…"); menu.add(0, 4, 4, "No date")
        setOnMenuItemClickListener {
          when (it.itemId) {
            0 -> { due = day(0); refresh() }
            1 -> { due = day(1); refresh() }
            2 -> { due = day(7); refresh() }
            3 -> { val c = Calendar.getInstance(); DatePickerDialog(this@QuickAddActivity, { _, y, m, d -> due = "%04d-%02d-%02d".format(y, m + 1, d); refresh() }, c[Calendar.YEAR], c[Calendar.MONTH], c[Calendar.DAY_OF_MONTH]).show() }
            else -> { due = null; refresh() }
          }
          true
        }
        show()
      }
    }
    oToday.setOnClickListener { today = !today; refresh() }

    val go = { kind: String ->
      val text = box.text.toString().trim()
      if (text.isNotEmpty()) {
        val op = JSONObject().put("t", kind).put("title", text).put("ts", System.currentTimeMillis())
        proj?.let { op.put("project", it.id) }
        if (kind == "add") {
          op.put("prio", prio).put("today", today)
          due?.let { op.put("due", it) }
          if (est > 0) op.put("est", est)
        }
        WidgetStore.push(this, op)
        TodayWidget.refresh(this)
      }
      finish()
    }
    // The keyboard opens straight away.
    box.requestFocus()
    box.postDelayed({ WindowInsetsControllerCompat(window, box).show(androidx.core.view.WindowInsetsCompat.Type.ime()) }, 150)
    findViewById<android.view.View>(R.id.root).setOnClickListener { finish() }
    findViewById<android.view.View>(R.id.b_add).setOnClickListener { go("add") }
    findViewById<android.view.View>(R.id.b_track).setOnClickListener { go("track") }
    box.setOnEditorActionListener { _, action, _ -> if (action == EditorInfo.IME_ACTION_DONE) { go("add"); true } else false }
  }

  override fun finish() {
    super.finish()
    overridePendingTransition(0, 0)
  }
}
