package __PKG__

import android.app.Activity
import android.os.Bundle
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import org.json.JSONObject

// The text box behind the widget's + and input line: one line, then either add it as a task or start tracking it.
class QuickAddActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.activity_quick_add)
    setFinishOnTouchOutside(true)
    val box = findViewById<EditText>(R.id.q)
    val go = { kind: String ->
      val text = box.text.toString().trim()
      if (text.isNotEmpty()) {
        WidgetStore.push(this, JSONObject().put("t", kind).put("title", text).put("ts", System.currentTimeMillis()))
        TodayWidget.refresh(this)
      }
      finish()
    }
    findViewById<Button>(R.id.b_add).setOnClickListener { go("add") }
    findViewById<Button>(R.id.b_track).setOnClickListener { go("track") }
    box.setOnEditorActionListener { _, action, _ -> if (action == EditorInfo.IME_ACTION_DONE) { go("add"); true } else false }
  }
}
