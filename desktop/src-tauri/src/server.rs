//! The desktop app's own local server, on 127.0.0.1 only. It replaces the Node dev server for the desktop app:
//!
//!  * serves the built web app (`npx expo export --platform web`, the `dist/` folder), so nothing else has to run;
//!  * proxies sign-in to Neon Auth on `/neon-auth/*`, like metro.config.js does in development.
//!
//! The sign-in is held here, not in the windows: Neon Auth's cookies are kept in this jar (saved to `auth.json`
//! in the app's data folder) and added to every request the proxy makes, and the browser windows never see them.
//! That is how the app window (http://127.0.0.1:PORT) and the pet window (http://localhost:PORT) share one
//! sign-in while keeping their own storage: two origins, so the pet never loads the app window's running session
//! as its own.
//!
//! Only pages served from here may use the proxy: requests must be same-origin (Sec-Fetch-Site / Origin), so a
//! website open in a browser cannot use the sign-in.

use std::collections::BTreeMap;
use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tiny_http::{Header, Method, Request, Response, Server};

pub const PORT: u16 = 47813;
/// Neon Auth, through the web app's site (hosting/functions/neon-auth): some networks refuse to look up Neon's own address.
const AUTH_HOST: &str = "https://pokefocus-85g.pages.dev/neon-auth";
const PREFIX: &str = "/neon-auth";
/// The origin Neon Auth trusts for this app (registered with `neon neon-auth domain add`; src/config.js).
const TRUSTED_ORIGIN: &str = "https://app.pokefocus.local";

pub fn app_origin() -> String {
    format!("http://127.0.0.1:{PORT}")
}
pub fn pet_origin() -> String {
    format!("http://localhost:{PORT}")
}

// ---------------------------------------------------------------------------------------------------------------
// The cookie jar: name -> value (+ expiry), saved as JSON.

#[derive(Serialize, Deserialize, Clone)]
struct Cookie {
    value: String,
    /// seconds since the Unix epoch; None = until signed out
    expires: Option<u64>,
}

pub struct Jar {
    file: PathBuf,
    cookies: BTreeMap<String, Cookie>,
}

fn now_secs() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

impl Jar {
    pub fn load(file: PathBuf) -> Self {
        let cookies = match fs::read_to_string(&file) {
            Ok(text) => serde_json::from_str(&text).unwrap_or_else(|e| {
                eprintln!("[auth] auth.json is unreadable ({e}): starting signed out");
                BTreeMap::new()
            }),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => BTreeMap::new(),
            Err(e) => {
                eprintln!("[auth] could not read auth.json ({e}): starting signed out");
                BTreeMap::new()
            }
        };
        let mut jar = Jar { file, cookies };
        jar.drop_expired();
        jar
    }

    fn drop_expired(&mut self) {
        let now = now_secs();
        self.cookies.retain(|_, c| c.expires.map_or(true, |t| t > now));
    }

    fn header(&mut self) -> Option<String> {
        self.drop_expired();
        if self.cookies.is_empty() {
            return None;
        }
        Some(self.cookies.iter().map(|(k, c)| format!("{k}={}", c.value)).collect::<Vec<_>>().join("; "))
    }

    /// The session's own cookie value, to tell a sign-in or sign-out from a routine refresh.
    fn session(&self) -> Option<String> {
        self.cookies.iter().find(|(k, _)| k.contains("session_token")).map(|(_, c)| c.value.clone())
    }

    /// Apply one Set-Cookie line from Neon Auth.
    fn set(&mut self, line: &str) {
        let mut parts = line.split(';').map(str::trim);
        let Some((name, value)) = parts.next().and_then(|p| p.split_once('=')) else { return };
        let mut expires: Option<u64> = None;
        let mut gone = value.is_empty();
        for attr in parts {
            let (key, val) = attr.split_once('=').unwrap_or((attr, ""));
            match key.to_ascii_lowercase().as_str() {
                // Max-Age wins over Expires, as in browsers
                "max-age" => match val.trim().parse::<i64>() {
                    Ok(age) if age <= 0 => gone = true,
                    Ok(age) => expires = Some(now_secs() + age as u64),
                    Err(_) => {}
                },
                "expires" if expires.is_none() => {
                    if let Some(t) = parse_http_date(val.trim()) {
                        if t <= now_secs() {
                            gone = true
                        } else {
                            expires = Some(t)
                        }
                    }
                }
                _ => {}
            }
        }
        if gone {
            self.cookies.remove(name);
        } else {
            self.cookies.insert(name.to_string(), Cookie { value: value.to_string(), expires });
        }
    }

    fn save(&self) {
        let write = || -> std::io::Result<()> {
            if let Some(dir) = self.file.parent() {
                fs::create_dir_all(dir)?;
            }
            fs::write(&self.file, serde_json::to_string(&self.cookies).unwrap_or_else(|_| "{}".into()))
        };
        if let Err(e) = write() {
            eprintln!("[auth] could not save the sign-in ({e}): it will not survive a restart");
        }
    }
}

/// "Wed, 21 Oct 2026 07:28:00 GMT" -> seconds since the epoch.
fn parse_http_date(s: &str) -> Option<u64> {
    let parts: Vec<&str> = s.split(|c: char| c == ' ' || c == ',' || c == '-').filter(|p| !p.is_empty()).collect();
    // [Wed, 21, Oct, 2026, 07:28:00, GMT]
    if parts.len() < 5 {
        return None;
    }
    let day: u64 = parts[1].parse().ok()?;
    let month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
        .iter()
        .position(|m| parts[2].to_ascii_lowercase().starts_with(m))? as u64
        + 1;
    let year: u64 = parts[3].parse().ok()?;
    let hms: Vec<u64> = parts[4].split(':').filter_map(|p| p.parse().ok()).collect();
    if hms.len() != 3 {
        return None;
    }
    // days from civil date (Howard Hinnant's algorithm)
    let (y, m) = if month <= 2 { (year - 1, month + 9) } else { (year, month - 3) };
    let era = y / 400;
    let yoe = y - era * 400;
    let doy = (153 * m + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146097 + doe - 719468;
    Some(days * 86400 + hms[0] * 3600 + hms[1] * 60 + hms[2])
}

// ---------------------------------------------------------------------------------------------------------------
// The server

pub struct Config {
    pub web_dir: PathBuf,
    pub jar_file: PathBuf,
    /// called (on a server thread) when the sign-in changes: someone signed in or out
    pub on_sign_in_change: Box<dyn Fn() + Send + Sync>,
}

/// Starts the server on its own threads. Fails if the port is taken.
pub fn start(config: Config) -> Result<(), String> {
    let server = Server::http(("127.0.0.1", PORT)).map_err(|e| format!("port {PORT} is not free: {e}"))?;
    if !config.web_dir.join("index.html").is_file() {
        return Err(format!("the built app is missing: no index.html in {}", config.web_dir.display()));
    }
    let shared = Arc::new(Shared {
        web_dir: config.web_dir,
        jar: Mutex::new(Jar::load(config.jar_file)),
        agent: ureq::AgentBuilder::new()
            .tls_connector(Arc::new(native_tls::TlsConnector::new().map_err(|e| format!("TLS is unavailable: {e}"))?))
            .redirects(0)
            .timeout(Duration::from_secs(20))
            .build(),
        on_sign_in_change: config.on_sign_in_change,
    });
    std::thread::Builder::new()
        .name("pokefocus-server".into())
        .spawn(move || {
            for request in server.incoming_requests() {
                let shared = shared.clone();
                // a request to Neon Auth can take a while: never hold up the files behind it
                let _ = std::thread::Builder::new().name("pokefocus-request".into()).spawn(move || shared.handle(request));
            }
        })
        .map_err(|e| format!("could not start the server thread: {e}"))?;
    Ok(())
}

struct Shared {
    web_dir: PathBuf,
    jar: Mutex<Jar>,
    agent: ureq::Agent,
    on_sign_in_change: Box<dyn Fn() + Send + Sync>,
}

fn header(name: &str, value: &str) -> Header {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).expect("valid header")
}

fn request_header<'a>(request: &'a Request, name: &'static str) -> Option<&'a str> {
    request.headers().iter().find(|h| h.field.equiv(name)).map(|h| h.value.as_str())
}

impl Shared {
    fn handle(&self, request: Request) {
        let url = request.url().to_string();
        let result = if url == PREFIX || url.starts_with(&format!("{PREFIX}/")) {
            self.proxy(request, &url)
        } else {
            self.file(request, &url)
        };
        if let Err(e) = result {
            eprintln!("[server] {url}: {e}");
        }
    }

    // ---- the built app ----
    fn file(&self, request: Request, url: &str) -> std::io::Result<()> {
        if !matches!(request.method(), Method::Get | Method::Head) {
            return request.respond(Response::from_string("Method not allowed").with_status_code(405));
        }
        let path = url.split(['?', '#']).next().unwrap_or("/");
        let path = percent_decode(path);
        let file = safe_join(&self.web_dir, &path)
            .filter(|p| p.is_file())
            // the app is a single page: any other path is the app itself
            .unwrap_or_else(|| self.web_dir.join("index.html"));
        let body = fs::read(&file)?;
        let mut response = Response::from_data(body).with_header(header("Content-Type", content_type(&file)));
        // the built files are named by their content (they never change); the page itself always revalidates
        let cache = if file.ends_with("index.html") { "no-cache" } else { "public, max-age=31536000, immutable" };
        response.add_header(header("Cache-Control", cache));
        request.respond(response)
    }

    // ---- sign-in ----
    fn proxy(&self, mut request: Request, url: &str) -> std::io::Result<()> {
        // only the app's own pages: a site in a browser must not be able to act with this sign-in
        let site = request_header(&request, "Sec-Fetch-Site");
        let origin = request_header(&request, "Origin");
        let own_origin = |o: &str| o == app_origin() || o == pet_origin();
        let allowed = site.map_or(true, |s| s == "same-origin") && origin.map_or(true, own_origin);
        if !allowed {
            return request.respond(Response::from_string("Forbidden").with_status_code(403));
        }

        let method = request.method().as_str().to_string();
        let content_type = request_header(&request, "Content-Type").unwrap_or("application/json").to_string();
        let mut body = Vec::new();
        if !matches!(request.method(), Method::Get | Method::Head) {
            request.as_reader().read_to_end(&mut body)?;
        }

        let target = format!("{AUTH_HOST}{}", &url[PREFIX.len()..]);
        let mut upstream = self.agent.request(&method, &target).set("Origin", TRUSTED_ORIGIN).set("Content-Type", &content_type);
        let (cookie, before) = {
            let mut jar = self.jar.lock().unwrap();
            (jar.header(), jar.session())
        };
        if let Some(cookie) = cookie {
            upstream = upstream.set("Cookie", &cookie);
        }
        let sent = if body.is_empty() { upstream.call() } else { upstream.send_bytes(&body) };
        let response = match sent {
            Ok(r) => r,
            Err(ureq::Error::Status(_, r)) => r, // 4xx/5xx from Neon Auth: pass it on as it is
            Err(e) => {
                eprintln!("[auth] Neon Auth is unreachable: {e}");
                let body = r#"{"code":"PROXY_ERROR","message":"Could not reach the sign-in service. Check your connection."}"#;
                return request.respond(Response::from_string(body).with_status_code(502).with_header(header("Content-Type", "application/json")));
            }
        };

        let status = response.status();
        let response_type = response.header("Content-Type").unwrap_or("application/json").to_string();
        let set_cookies: Vec<String> = response.all("set-cookie").into_iter().map(String::from).collect();
        let mut out = Vec::new();
        response.into_reader().take(16 * 1024 * 1024).read_to_end(&mut out)?;

        if !set_cookies.is_empty() {
            let changed = {
                let mut jar = self.jar.lock().unwrap();
                for line in &set_cookies {
                    jar.set(line);
                }
                jar.save();
                jar.session() != before
            };
            if changed {
                (self.on_sign_in_change)();
            }
        }
        request.respond(Response::from_data(out).with_status_code(status).with_header(header("Content-Type", &response_type)))
    }
}

/// `root` + `path`, refusing anything that would leave `root` (`..`, drive letters, absolute paths).
fn safe_join(root: &Path, path: &str) -> Option<PathBuf> {
    let mut out = root.to_path_buf();
    for part in Path::new(path.trim_start_matches('/')).components() {
        match part {
            Component::Normal(p) => out.push(p),
            Component::CurDir => {}
            _ => return None,
        }
    }
    Some(out)
}

fn percent_decode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(b) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                out.push(b);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn content_type(path: &Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).map(str::to_ascii_lowercase).as_deref() {
        Some("html") => "text/html; charset=utf-8",
        Some("js") | Some("mjs") => "text/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("json") | Some("map") => "application/json",
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("gif") => "image/gif",
        Some("webp") => "image/webp",
        Some("svg") => "image/svg+xml",
        Some("ico") => "image/x-icon",
        Some("wav") => "audio/wav",
        Some("mp3") => "audio/mpeg",
        Some("ogg") => "audio/ogg",
        Some("ttf") => "font/ttf",
        Some("otf") => "font/otf",
        Some("woff") => "font/woff",
        Some("woff2") => "font/woff2",
        Some("txt") => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn paths_never_leave_the_app_folder() {
        let root = Path::new("C:/web");
        assert_eq!(safe_join(root, "/_expo/static/js/app.js"), Some(PathBuf::from("C:/web/_expo/static/js/app.js")));
        assert_eq!(safe_join(root, "/../secret.txt"), None);
        assert_eq!(safe_join(root, "/a/../../secret.txt"), None);
    }

    #[test]
    fn http_dates_parse() {
        assert_eq!(parse_http_date("Thu, 01 Jan 1970 00:00:00 GMT"), Some(0));
        assert_eq!(parse_http_date("Wed, 21 Oct 2015 07:28:00 GMT"), Some(1445412480));
    }

    #[test]
    fn the_jar_follows_set_cookie() {
        let mut jar = Jar { file: PathBuf::from("unused.json"), cookies: BTreeMap::new() };
        jar.set("__Secure-neon-auth.session_token=abc; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=604800");
        assert_eq!(jar.session().as_deref(), Some("abc"));
        assert_eq!(jar.header().as_deref(), Some("__Secure-neon-auth.session_token=abc"));
        jar.set("__Secure-neon-auth.session_token=; Path=/; Max-Age=0");
        assert_eq!(jar.session(), None);
        assert_eq!(jar.header(), None);
    }

    #[test]
    fn percent_decoding() {
        assert_eq!(percent_decode("/assets/Pok%C3%A9%20Ball.png"), "/assets/Poké Ball.png");
        assert_eq!(percent_decode("/50%"), "/50%");
    }
}
