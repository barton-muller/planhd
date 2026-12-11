package __PKG__

import android.app.Activity
import android.content.Intent
import androidx.webkit.JavaScriptReplyProxy
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import org.json.JSONObject

// Google sign-in through the accounts already on the phone (Google Play services), so there is no password to type and the
// browser is not involved. The page asks over the bridge; the answer goes back the same way. The app is recognised by its
// package name and signing key, which are registered with an Android OAuth client in the Google Cloud project.
object PlanHDGoogle {
  const val REQUEST = 4711
  private var reply: JavaScriptReplyProxy? = null

  fun authorize(act: Activity, scopes: List<String>, interactive: Boolean, to: JavaScriptReplyProxy) {
    reply = to
    val request = AuthorizationRequest.builder().setRequestedScopes(scopes.map { Scope(it) }).build()
    Identity.getAuthorizationClient(act).authorize(request)
      .addOnSuccessListener { result ->
        if (result.hasResolution()) {
          // Needs the consent screen once; a silent request must not show it.
          if (interactive) act.startIntentSenderForResult(result.pendingIntent!!.intentSender, REQUEST, null, 0, 0, 0)
          else send(null, "needs_sign_in")
        } else send(result.accessToken, null)
      }
      .addOnFailureListener { send(null, it.message ?: "Google sign-in failed") }
  }

  fun onResult(act: Activity, data: Intent?) {
    try {
      send(Identity.getAuthorizationClient(act).getAuthorizationResultFromIntent(data).accessToken, null)
    } catch (e: Exception) {
      send(null, e.message ?: "Google sign-in was cancelled")
    }
  }

  private fun send(token: String?, error: String?) {
    reply?.postMessage(JSONObject().put("t", "google").put("token", token ?: JSONObject.NULL).put("error", error ?: JSONObject.NULL).toString())
  }
}
