package io.github.bartonmuller.planhd

import android.content.Intent
import android.os.Bundle
import org.json.JSONObject
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.webkit.WebView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (savedInstanceState == null) queueRoute(intent)
    // Android 13 and later ask before showing notifications; the running timer is one.
    if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 5)
    WindowCompat.setDecorFitsSystemWindows(window, false)
    val content = findViewById<View>(android.R.id.content)
    // Keep the page below the status bar, above the gesture bar, and above the keyboard when it is open.
    ViewCompat.setOnApplyWindowInsetsListener(content) { v, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
      v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }
    // The web view is created by the framework; connect the widget bridge once it exists.
    content.viewTreeObserver.addOnGlobalLayoutListener(object : ViewTreeObserver.OnGlobalLayoutListener {
      override fun onGlobalLayout() {
        val web = findWebView(content) ?: return
        content.viewTreeObserver.removeOnGlobalLayoutListener(this)
        PlanHDBridge.activity = this@MainActivity
        PlanHDBridge.install(web)
      }
    })
  }

  @Deprecated("Deprecated in Java")
  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    if (requestCode == PlanHDGoogle.REQUEST) PlanHDGoogle.onResult(this, data)
  }

  // A tap on part of the widget asks the app to open at a certain page; the page picks the request up like any other widget action.
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    queueRoute(intent)
  }

  private fun queueRoute(i: Intent?) {
    val route = i?.getStringExtra("planhd_route") ?: return
    i.removeExtra("planhd_route")
    WidgetStore.push(this, JSONObject().put("t", "route").put("route", route).put("ts", System.currentTimeMillis()))
  }

  private fun findWebView(v: View): WebView? {
    if (v is WebView) return v
    if (v is ViewGroup) for (i in 0 until v.childCount) findWebView(v.getChildAt(i))?.let { return it }
    return null
  }
}
