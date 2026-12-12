package __PKG__

import android.net.Uri
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

// A message channel between the PlanHD page and the widget. Only the app's own site may use it (the origin rule below), unlike a
// plain JavaScript interface, which every page loaded in the web view could call.
//   page -> app: {"t":"snapshot","data":{...}}  today's list and the running timer, for the widget to show
//   page -> app: {"t":"pull"}                    the app answers with the actions taken on the widget since last time
//   page -> app: {"t":"google","scopes":[...],"interactive":bool}   the app answers with a Google access token
object PlanHDBridge {
  var activity: android.app.Activity? = null
  private val ORIGINS = setOf("https://barton-muller.github.io")
  private var installed = false

  private fun notificationsGranted(ctx: android.content.Context) =
    android.os.Build.VERSION.SDK_INT < 33 || ctx.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED

  // Ask for the permission if Android still lets us; otherwise open this app's notification settings.
  private fun askNotifications(act: android.app.Activity) {
    if (android.os.Build.VERSION.SDK_INT >= 33 && !notificationsGranted(act) && act.shouldShowRequestPermissionRationale(android.Manifest.permission.POST_NOTIFICATIONS).not() && !askedBefore(act)) {
      act.getSharedPreferences("planhd_notif", android.content.Context.MODE_PRIVATE).edit().putBoolean("asked", true).apply()
      act.requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 5)
    } else {
      act.startActivity(android.content.Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, act.packageName))
    }
  }

  private fun askedBefore(act: android.app.Activity) = act.getSharedPreferences("planhd_notif", android.content.Context.MODE_PRIVATE).getBoolean("asked", false)

  fun install(web: WebView) {
    if (installed || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
    installed = true
    val ctx = web.context.applicationContext
    WebViewCompat.addWebMessageListener(web, "PlanHDBridge", ORIGINS) { _: WebView, message: WebMessageCompat, _: Uri, isMainFrame: Boolean, reply: JavaScriptReplyProxy ->
      if (isMainFrame) {
        val o = try { JSONObject(message.data ?: "") } catch (e: Exception) { null }
        when (o?.optString("t")) {
          "snapshot" -> o.optJSONObject("data")?.let { WidgetStore.setSnapshot(ctx, it.toString()); TodayWidget.refresh(ctx) }
          "pull" -> reply.postMessage(WidgetStore.drain(ctx))
          "notif" -> reply.postMessage(JSONObject().put("t", "notif").put("granted", notificationsGranted(ctx)).put("enabled", ctx.getSystemService(android.app.NotificationManager::class.java)?.areNotificationsEnabled() ?: false).put("sdk", android.os.Build.VERSION.SDK_INT).toString())
          "notif-ask" -> activity?.let { askNotifications(it) }
          "info" -> reply.postMessage(JSONObject().put("t", "info").put("shell", ShellInfo.BUILD).toString())
          "google" -> {
            val list = o.optJSONArray("scopes")
            val scopes = (0 until (list?.length() ?: 0)).map { list!!.getString(it) }
            val act = activity
            if (act != null) PlanHDGoogle.authorize(act, scopes, o.optBoolean("interactive"), reply)
          }
        }
      }
    }
    // A listener only reaches pages loaded after it was added, so load the page once more.
    web.post { web.reload() }
  }
}
