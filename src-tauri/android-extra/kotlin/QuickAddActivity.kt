package __PKG__

import android.app.Activity
import android.os.Bundle
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import org.json.JSONObject

// The sheet behind the widget's input line: it rises above the keyboard like the app's own bar. Type one line, then + makes it a task
// and play starts tracking it. Nothing here opens the app; the widget updates at once and the app picks the action up later.
class QuickAddActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.activity_quick_add)
    val box = findViewById<EditText>(R.id.q)
    val go = { kind: String ->
      val text = box.text.toString().trim()
      if (text.isNotEmpty()) {
        WidgetStore.push(this, JSONObject().put("t", kind).put("title", text).put("ts", System.currentTimeMillis()))
        TodayWidget.refresh(this)
      }
      finish()
    }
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
