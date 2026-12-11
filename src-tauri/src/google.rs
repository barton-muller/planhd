// Google sign-in for the desktop app through the system browser, so the accounts and passwords you already use there are reused
// (the app's own web view has none of them). Authorisation code with PKCE, answered on a local address; the refresh token stays on
// this computer in the app's data folder so later renewals are silent.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::{Read, Write};
use std::net::TcpListener;
use std::time::{Duration, Instant};
use tauri::Manager;
use url::Url;

// A "Desktop app" OAuth client. Google does not treat the secret of such a client as confidential, but it is kept out of the
// repository anyway: the build supplies it in PLANHD_GOOGLE_DESKTOP_SECRET.
const CLIENT_ID: &str = "1066519369127-rehrc3km5nf2b6sfnan8qco0744nevh7.apps.googleusercontent.com";
const SECRET: Option<&str> = option_env!("PLANHD_GOOGLE_DESKTOP_SECRET");

#[derive(Serialize)]
pub struct Token {
    access_token: String,
    expires_in: u64,
}

#[derive(Serialize, Deserialize)]
struct Saved {
    refresh_token: String,
    scopes: Vec<String>,
}

fn secret() -> Result<&'static str, String> {
    SECRET.filter(|s| !s.is_empty()).ok_or_else(|| "This build has no Google desktop credentials.".to_string())
}

fn random(n: usize) -> String {
    let mut b = vec![0u8; n];
    rand::thread_rng().fill_bytes(&mut b);
    URL_SAFE_NO_PAD.encode(b)
}

fn sorted(scopes: &[String]) -> Vec<String> {
    let mut v = scopes.to_vec();
    v.sort();
    v
}

fn saved_path(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    let dir = app.path().app_data_dir().ok()?;
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join("google-refresh.json"))
}

fn load(app: &tauri::AppHandle, scopes: &[String]) -> Option<String> {
    let s: Saved = serde_json::from_slice(&std::fs::read(saved_path(app)?).ok()?).ok()?;
    (s.scopes == sorted(scopes)).then_some(s.refresh_token)
}

fn save(app: &tauri::AppHandle, refresh_token: &str, scopes: &[String]) {
    if let Some(p) = saved_path(app) {
        let data = serde_json::to_vec(&Saved { refresh_token: refresh_token.to_string(), scopes: sorted(scopes) }).unwrap_or_default();
        if std::fs::write(&p, data).is_ok() {
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ = std::fs::set_permissions(&p, std::fs::Permissions::from_mode(0o600));
            }
        }
    }
}

fn token_from(v: &serde_json::Value) -> Result<Token, String> {
    match v["access_token"].as_str() {
        Some(t) => Ok(Token { access_token: t.to_string(), expires_in: v["expires_in"].as_u64().unwrap_or(3600) }),
        None => Err(v["error_description"].as_str().or(v["error"].as_str()).unwrap_or("Google did not return a token").to_string()),
    }
}

fn post(form: &[(&str, &str)]) -> Result<serde_json::Value, String> {
    match ureq::post("https://oauth2.googleapis.com/token").send_form(form) {
        Ok(r) => r.into_json().map_err(|e| e.to_string()),
        Err(ureq::Error::Status(_, r)) => r.into_json().map_err(|e| e.to_string()),
        Err(e) => Err(e.to_string()),
    }
}

fn refresh(refresh_token: &str) -> Result<Token, String> {
    let v = post(&[("client_id", CLIENT_ID), ("client_secret", secret()?), ("refresh_token", refresh_token), ("grant_type", "refresh_token")])?;
    token_from(&v)
}

fn browser(app: &tauri::AppHandle, scopes: &[String]) -> Result<Token, String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let redirect = format!("http://127.0.0.1:{}", listener.local_addr().map_err(|e| e.to_string())?.port());
    let verifier = random(48);
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let state = random(16);
    let url = Url::parse_with_params(
        "https://accounts.google.com/o/oauth2/v2/auth",
        &[
            ("client_id", CLIENT_ID),
            ("redirect_uri", redirect.as_str()),
            ("response_type", "code"),
            ("scope", scopes.join(" ").as_str()),
            ("state", state.as_str()),
            ("code_challenge", challenge.as_str()),
            ("code_challenge_method", "S256"),
            ("access_type", "offline"),
            ("prompt", "consent"),
        ],
    )
    .map_err(|e| e.to_string())?;
    open::that(url.as_str()).map_err(|e| format!("Could not open the browser: {e}"))?;

    let deadline = Instant::now() + Duration::from_secs(300);
    let code = loop {
        if Instant::now() > deadline {
            return Err("Google sign-in timed out.".to_string());
        }
        match listener.accept() {
            Ok((mut stream, _)) => {
                let _ = stream.set_nonblocking(false);
                let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                let mut buf = [0u8; 4096];
                let n = stream.read(&mut buf).unwrap_or(0);
                let head = String::from_utf8_lossy(&buf[..n]).to_string();
                let path = head.lines().next().and_then(|l| l.split_whitespace().nth(1)).unwrap_or("/").to_string();
                let q = Url::parse(&format!("http://127.0.0.1{path}")).ok();
                let get = |k: &str| q.as_ref().and_then(|u| u.query_pairs().find(|(a, _)| a == k).map(|(_, v)| v.to_string()));
                if get("code").is_none() && get("error").is_none() {
                    let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                    continue;
                }
                let body = "<!doctype html><meta charset=utf-8><title>PlanHD</title><body style=\"font-family:system-ui;text-align:center;margin-top:20vh\"><h2>Signed in</h2><p>You can close this tab and go back to PlanHD.</p>";
                let _ = write!(stream, "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
                if get("state").as_deref() != Some(state.as_str()) {
                    return Err("Google sign-in was not for this app. Try again.".to_string());
                }
                if let Some(e) = get("error") {
                    return Err(format!("Google sign-in failed: {e}"));
                }
                break get("code").unwrap_or_default();
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(150)),
            Err(e) => return Err(e.to_string()),
        }
    };

    let v = post(&[
        ("client_id", CLIENT_ID),
        ("client_secret", secret()?),
        ("code", code.as_str()),
        ("code_verifier", verifier.as_str()),
        ("redirect_uri", redirect.as_str()),
        ("grant_type", "authorization_code"),
    ])?;
    if let Some(rt) = v["refresh_token"].as_str() {
        save(app, rt, scopes);
    }
    token_from(&v)
}

// Silent when a refresh token is on file for the same scopes; otherwise opens the browser (only when `interactive`).
#[tauri::command]
pub async fn google_sign_in(app: tauri::AppHandle, scopes: Vec<String>, interactive: bool) -> Result<Token, String> {
    tauri::async_runtime::spawn_blocking(move || {
        secret()?;
        if let Some(rt) = load(&app, &scopes) {
            if let Ok(t) = refresh(&rt) {
                return Ok(t);
            }
        }
        if !interactive {
            return Err("needs_sign_in".to_string());
        }
        browser(&app, &scopes)
    })
    .await
    .map_err(|e| e.to_string())?
}
