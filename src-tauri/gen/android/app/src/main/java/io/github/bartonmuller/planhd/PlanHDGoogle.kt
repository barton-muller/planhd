package io.github.bartonmuller.planhd

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.webkit.JavaScriptReplyProxy
import net.openid.appauth.AuthState
import net.openid.appauth.AuthorizationException
import net.openid.appauth.AuthorizationRequest
import net.openid.appauth.AuthorizationResponse
import net.openid.appauth.AuthorizationService
import net.openid.appauth.AuthorizationServiceConfiguration
import net.openid.appauth.ResponseTypeValues
import org.json.JSONObject

// Google sign-in through the system browser with AppAuth (OAuth code flow with PKCE): no Google Play services, so the app stays free of
// proprietary libraries. The browser tab reuses the Google account you are already signed in to there. The page asks over the bridge and the
// answer goes back the same way. The refresh token stays in the app's private storage, so later renewals are silent.
object PlanHDGoogle {
  const val REQUEST = 4711
  // An "Android" OAuth client of the Google Cloud project (package name and signing key registered, custom URI scheme enabled). Public, not a secret.
  private const val CLIENT_ID = "1066519369127-qg94ced87q4irg92fn6lnanl987mke5u.apps.googleusercontent.com"
  private val REDIRECT: Uri = Uri.parse("com.googleusercontent.apps.1066519369127-qg94ced87q4irg92fn6lnanl987mke5u:/oauth2redirect")
  private val CONFIG = AuthorizationServiceConfiguration(Uri.parse("https://accounts.google.com/o/oauth2/v2/auth"), Uri.parse("https://oauth2.googleapis.com/token"))
  private var reply: JavaScriptReplyProxy? = null
  private var service: AuthorizationService? = null
  private var wanted: List<String> = emptyList()

  private fun prefs(ctx: Context) = ctx.getSharedPreferences("planhd_google", Context.MODE_PRIVATE)
  private fun svc(act: Activity) = service ?: AuthorizationService(act.applicationContext).also { service = it }

  private fun saved(ctx: Context, scopes: List<String>): AuthState? {
    val p = prefs(ctx)
    if (p.getString("scopes", null) != scopes.sorted().joinToString(" ")) return null
    return try { AuthState.jsonDeserialize(p.getString("state", null) ?: return null) } catch (e: Exception) { null }
  }

  private fun save(ctx: Context, state: AuthState, scopes: List<String>) {
    prefs(ctx).edit().putString("state", state.jsonSerializeString()).putString("scopes", scopes.sorted().joinToString(" ")).apply()
  }

  fun authorize(act: Activity, scopes: List<String>, interactive: Boolean, to: JavaScriptReplyProxy) {
    reply = to
    wanted = scopes
    val state = saved(act, scopes)
    if (state != null && state.refreshToken != null) {
      // Silent: a fresh access token from the refresh token.
      state.performActionWithFreshTokens(svc(act)) { token, _, ex ->
        if (token != null) { save(act, state, scopes); send(token, null) }
        else if (interactive) start(act, scopes)
        else send(null, if (ex != null) "needs_sign_in" else "Google sign-in failed")
      }
    } else if (interactive) start(act, scopes) else send(null, "needs_sign_in")
  }

  private fun start(act: Activity, scopes: List<String>) {
    val request = AuthorizationRequest.Builder(CONFIG, CLIENT_ID, ResponseTypeValues.CODE, REDIRECT).setScope(scopes.joinToString(" ")).build()
    act.startActivityForResult(svc(act).getAuthorizationRequestIntent(request), REQUEST)
  }

  fun onResult(act: Activity, data: Intent?) {
    val response = data?.let { AuthorizationResponse.fromIntent(it) }
    val error = data?.let { AuthorizationException.fromIntent(it) }
    if (response == null) { send(null, error?.errorDescription ?: error?.error ?: "Google sign-in was cancelled"); return }
    val state = AuthState(response, error)
    svc(act).performTokenRequest(response.createTokenExchangeRequest()) { tokenResponse, ex ->
      state.update(tokenResponse, ex)
      if (tokenResponse?.accessToken != null) { save(act, state, wanted); send(tokenResponse.accessToken, null) }
      else send(null, ex?.errorDescription ?: ex?.error ?: "Google sign-in failed")
    }
  }

  private fun send(token: String?, error: String?) {
    reply?.postMessage(JSONObject().put("t", "google").put("token", token ?: JSONObject.NULL).put("error", error ?: JSONObject.NULL).toString())
  }
}
