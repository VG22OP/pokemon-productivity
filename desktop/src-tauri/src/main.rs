//! PokeFocus for the desktop (Tauri): the app in a window, and your partner roaming the screen.
//!
//! Built to sit in the background lightly:
//!  * no Node or dev server: the shell serves the built web app itself (server.rs);
//!  * windows exist only while they are needed. The PokeFocus window closes for real (it is not hidden), and the
//!    pet's window is created when the pet is taken out of its Poké Ball and closed when it goes back in. With
//!    both closed, only this small process and its tray icon remain. A session still running then is kept here
//!    as just its end time: the tray counts it down and, when it ends, the window is reopened to ring the alarm.
//!  * a window completely behind another one is told so (covered.rs) and all but stops drawing;
//!  * a minimised window's page is paused and asked to keep its memory low (pause_while_minimised).
//!
//! Two windows, loading the web app from the local server:
//!  * "app": the full app (http://127.0.0.1:PORT/?shell=desktop). Its Poké Ball button takes the pet out.
//!  * "pet": transparent, frameless, always on top, over the primary display's work area
//!    (http://localhost:PORT/?mode=pet, src/pet/PetApp.js). Clicks pass through it except on the pet (cursor.rs).
//!    Another origin than the app window, so it has its own storage, while the server shares the sign-in.
//!
//! The page talks to the shell only through `window.pokefocusDesktop` (bridge.js; src/services/desktopShell.js).
//! Everything the shell keeps (the sign-in, whether the pet is out, the windows' web storage) lives in a `data`
//! folder next to the app, so nothing is written to C:.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(windows)]
mod covered;
mod cursor;
mod server;

use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent, Wry};

pub const APP: &str = "app";
pub const PET: &str = "pet";
const TRAY: &str = "main";
const BRIDGE: &str = include_str!("bridge.js");
/// If the page never reports the return animation finished, the pet's window still closes after this long.
const RETURN_FALLBACK: Duration = Duration::from_millis(2500);
/// Both windows share one WebView2 environment, so they must be made with the same arguments. Tauri's own defaults,
/// plus sound without a click first: when a session ends with the PokeFocus window closed, the shell opens it
/// (session_ended) and its alarm has to ring although nobody has touched the new page yet.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required";

/// The session the app page is timing (set_session), so the shell can count it down in the tray and wake the app at
/// its end even while the PokeFocus window is closed. Closing the window frees the whole page; this is all that
/// stays behind of it. Sent by src/services/desktopAlerts.web.js (src/logic/desktopAlerts.js shellSession).
#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SessionInfo {
    /// what the tray says: "Focus", "Break on another device", "Focus paused at 12:34"
    label: String,
    /// when it ends, in ms since 1970 on this computer's clock; None while paused
    ends_at: Option<f64>,
    /// this computer owns the session, so its end is this computer's alarm to ring
    ring: bool,
    /// bring the window to the front at the end (otherwise its taskbar button flashes)
    raise: bool,
}

#[derive(Deserialize, Clone, Copy)]
pub struct PetRect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// Where the Poké Ball was pressed, in a window's own px (CSS px from its top-left). The app window sends it with
/// set_pet_out; the shell turns it into the pet window's px, so the ball is thrown from (and the pet recalled
/// into) the button even though the pet lives in another window.
#[derive(Serialize, Deserialize, Clone, Copy)]
pub struct BallPoint {
    pub x: f64,
    pub y: f64,
}

/// The pet choices the shell keeps across restarts (pet-state.json): whether it is out of its Poké Ball, and how
/// big it is drawn (src/logic/pet.js PET_SCALES; the page keeps the value to those sizes).
#[derive(Serialize, Deserialize, Clone, Copy)]
#[serde(default)]
struct PetState {
    out: bool,
    scale: f64,
}

impl Default for PetState {
    fn default() -> Self {
        PetState { out: false, scale: 1.0 }
    }
}

const SCALE_RANGE: std::ops::RangeInclusive<f64> = 0.25..=3.0;

/// What the shell keeps while it runs.
pub struct Shell {
    data_dir: PathBuf,
    pet: Mutex<PetState>,
    status: Mutex<String>,
    pub rect: Mutex<Option<PetRect>>,
    pub held: AtomicBool,
    session: Mutex<Option<SessionInfo>>,
    /// bumped on every set_session; a session watcher whose number is no longer current stops
    session_gen: AtomicU64,
}

impl Shell {
    fn is_out(&self) -> bool {
        self.pet.lock().unwrap().out
    }
    fn state_file(&self) -> PathBuf {
        self.data_dir.join("pet-state.json")
    }
    fn webview_dir(&self) -> PathBuf {
        self.data_dir.join("webview")
    }
}

// ---------------------------------------------------------------------------------------------------------------
// Where things live

/// The shell's data folder: `data` next to the app (D: for this install), or POKEFOCUS_DATA_DIR.
fn data_dir() -> PathBuf {
    if let Ok(dir) = std::env::var("POKEFOCUS_DATA_DIR") {
        return PathBuf::from(dir);
    }
    let exe = std::env::current_exe().ok().and_then(|p| p.parent().map(PathBuf::from)).unwrap_or_else(|| PathBuf::from("."));
    exe.join("data")
}

/// The built web app (`npm run desktop:web`): POKEFOCUS_WEB_DIR, a `web` folder beside the app (an installed
/// app's resources), or the project's `desktop/web` (development builds).
fn web_dir(app: &AppHandle) -> PathBuf {
    if let Ok(dir) = std::env::var("POKEFOCUS_WEB_DIR") {
        return PathBuf::from(dir);
    }
    if let Ok(resources) = app.path().resource_dir() {
        let bundled = resources.join("web");
        if bundled.join("index.html").is_file() {
            return bundled;
        }
    }
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..").join("web")
}

fn load_pet_state(shell: &Shell) -> PetState {
    let state = match fs::read_to_string(shell.state_file()) {
        Ok(text) => serde_json::from_str::<PetState>(&text).unwrap_or_else(|e| {
            eprintln!("[pet] pet-state.json is unreadable ({e}): the pet starts inside its Poké Ball, at normal size");
            PetState::default()
        }),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => PetState::default(),
        Err(e) => {
            eprintln!("[pet] could not read pet-state.json ({e}): the pet starts inside its Poké Ball, at normal size");
            PetState::default()
        }
    };
    let scale = if SCALE_RANGE.contains(&state.scale) { state.scale } else { 1.0 };
    PetState { scale, ..state }
}

fn save_pet_state(shell: &Shell) {
    let state = *shell.pet.lock().unwrap();
    let write = || -> std::io::Result<()> {
        fs::create_dir_all(&shell.data_dir)?;
        fs::write(shell.state_file(), serde_json::to_string(&state).map_err(std::io::Error::other)?)
    };
    if let Err(e) = write() {
        eprintln!("[pet] could not save pet-state.json ({e}): the choice will not survive a restart");
    }
}

// ---------------------------------------------------------------------------------------------------------------
// Windows

fn url(origin: String, query: &str) -> WebviewUrl {
    WebviewUrl::External(format!("{origin}/{query}").parse().expect("a valid local URL"))
}

/// The PokeFocus window: brought back if it is open, made if not.
fn open_app(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(APP) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        return;
    }
    let shell = app.state::<Shell>();
    let built = WebviewWindowBuilder::new(app, APP, url(server::app_origin(), "?shell=desktop"))
        .title("PokeFocus")
        .inner_size(460.0, 860.0)
        .min_inner_size(360.0, 600.0)
        .background_color(tauri::window::Color(14, 16, 19, 255))
        .data_directory(shell.webview_dir())
        .additional_browser_args(BROWSER_ARGS)
        .initialization_script(BRIDGE)
        .build();
    match built {
        #[cfg(windows)]
        Ok(_) => covered::watch(app.clone()),
        #[cfg(not(windows))]
        Ok(_) => {}
        Err(e) => eprintln!("[app] could not open the PokeFocus window: {e}"),
    }
}

/// Where the pet's window goes: the primary display's work area (the screen minus the taskbar), in physical px,
/// and that display's scale factor.
fn pet_area(app: &AppHandle) -> Option<(tauri::PhysicalRect<i32, u32>, f64)> {
    match app.primary_monitor() {
        Ok(Some(m)) => Some((m.work_area().clone(), m.scale_factor())),
        Ok(None) => {
            eprintln!("[pet] no display found");
            None
        }
        Err(e) => {
            eprintln!("[pet] could not read the display ({e})");
            None
        }
    }
}

/// A point in `from`'s page px, as the same spot on screen in the pet window's page px.
fn to_pet_window(app: &AppHandle, from: &WebviewWindow, point: BallPoint) -> Option<BallPoint> {
    let origin = from.inner_position().ok()?;
    let from_scale = from.scale_factor().ok()?;
    let (area, pet_scale) = pet_area(app)?;
    let screen_x = origin.x as f64 + point.x * from_scale;
    let screen_y = origin.y as f64 + point.y * from_scale;
    Some(BallPoint { x: (screen_x - area.position.x as f64) / pet_scale, y: (screen_y - area.position.y as f64) / pet_scale })
}

/// The pet's window, over the primary display's work area.
/// `arrive`: it was just taken out, so it comes out with its animation and cry; `ball`: thrown from there.
fn open_pet(app: &AppHandle, arrive: bool, ball: Option<BallPoint>) {
    if app.get_webview_window(PET).is_some() {
        return;
    }
    let shell = app.state::<Shell>();
    let Some((area, scale)) = pet_area(app) else {
        return eprintln!("[pet] the pet stays in its Poké Ball");
    };
    let query = match (arrive, ball) {
        (true, Some(b)) => format!("?mode=pet&arrive=1&bx={:.0}&by={:.0}", b.x, b.y),
        (true, None) => String::from("?mode=pet&arrive=1"),
        (false, _) => String::from("?mode=pet"),
    };
    let built = WebviewWindowBuilder::new(app, PET, url(server::pet_origin(), &query))
        .title("PokeFocus pet")
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .visible_on_all_workspaces(true)
        .focused(false) // never takes focus from what you are working in
        .visible(false)
        .position(area.position.x as f64 / scale, area.position.y as f64 / scale)
        .inner_size(area.size.width as f64 / scale, area.size.height as f64 / scale)
        .data_directory(shell.webview_dir())
        .additional_browser_args(BROWSER_ARGS)
        .initialization_script(BRIDGE)
        .build();
    let pet: WebviewWindow = match built {
        Ok(w) => w,
        Err(e) => return eprintln!("[pet] could not open the pet's window: {e}"),
    };
    // clicks go through to the desktop; cursor.rs takes them only over the pet
    if let Err(e) = pet.set_ignore_cursor_events(true) {
        eprintln!("[pet] could not make the pet's window click-through: {e}");
    }
    let _ = pet.show();
    cursor::watch(app.clone());
}

/// A minimised window's page keeps running at full speed in WebView2 (animations, timers). Telling WebView2 it is
/// hidden pauses it like a background browser tab: animation frames stop and timers slow down, while the
/// session timer still works (it is based on the clock, not on ticking) and its alarm still rings.
/// It also asks WebView2 to keep the page's memory low meanwhile: it trims caches and pages out what it can, and
/// goes back to normal when the window is restored. (WebView2 runtimes before 1.0.2210 lack this; they only pause.)
#[cfg(windows)]
fn pause_while_minimised(window: &WebviewWindow) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL};
    use windows_core::Interface;

    let visible = !window.is_minimized().unwrap_or(false);
    let applied = window.with_webview(move |webview| {
        let controller = webview.controller();
        // SAFETY: the controller belongs to this webview and is used on the thread with_webview runs this on
        if let Err(e) = unsafe { controller.SetIsVisible(visible) } {
            eprintln!("[app] could not {} the page: {e}", if visible { "resume" } else { "pause" });
        }
        // SAFETY: as above; cast only asks the same COM object for a newer interface
        let Ok(core) = (unsafe { controller.CoreWebView2() }).and_then(|core| core.cast::<ICoreWebView2_19>()) else {
            return; // an older WebView2 runtime: pausing alone still applies
        };
        let level = if visible { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW };
        // SAFETY: as above
        if let Err(e) = unsafe { core.SetMemoryUsageTargetLevel(level) } {
            eprintln!("[app] could not change the page's memory target: {e}");
        }
    });
    if let Err(e) = applied {
        eprintln!("[app] could not reach the page to pause it: {e}");
    }
}

#[cfg(not(windows))]
fn pause_while_minimised(_window: &WebviewWindow) {}

fn close_pet(app: &AppHandle) {
    let shell = app.state::<Shell>();
    *shell.rect.lock().unwrap() = None;
    shell.held.store(false, Ordering::Relaxed);
    if let Some(pet) = app.get_webview_window(PET) {
        let _ = pet.destroy();
    }
}

// ---------------------------------------------------------------------------------------------------------------
// Out of the Poké Ball, or in it

/// `ball`: where the Poké Ball was pressed, in the pet window's px, or None (the tray has no ball on screen).
fn set_out(app: &AppHandle, out: bool, ball: Option<BallPoint>) {
    let shell = app.state::<Shell>();
    {
        let mut pet = shell.pet.lock().unwrap();
        if pet.out == out {
            return;
        }
        pet.out = out;
    }
    save_pet_state(&shell);
    if out {
        open_pet(app, true, ball);
    } else {
        // sent before pet-out, so the pet's window knows where to be recalled to when the change arrives
        if let Err(e) = app.emit_to(PET, "pet-ball", ball) {
            eprintln!("[pet] could not tell the pet where its Poké Ball is: {e}");
        }
        // the page plays the return animation and then calls pet_returned; this is the safety net
        let handle = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(RETURN_FALLBACK);
            if !handle.state::<Shell>().is_out() {
                close_pet(&handle);
            }
        });
    }
    if let Err(e) = app.emit("pet-out", out) {
        eprintln!("[pet] could not tell the windows: {e}");
    }
    refresh_tray(app);
}

// ---------------------------------------------------------------------------------------------------------------
// Commands the page calls (bridge.js)

#[tauri::command]
fn get_pet_out(shell: State<Shell>) -> bool {
    shell.is_out()
}

#[tauri::command]
fn get_pet_scale(shell: State<Shell>) -> f64 {
    shell.pet.lock().unwrap().scale
}

/// Settings > Desktop pet > Size, chosen in the app window: saved, and passed to the pet's window at once.
#[tauri::command]
fn set_pet_scale(app: AppHandle, shell: State<Shell>, scale: f64) -> Result<(), String> {
    if !SCALE_RANGE.contains(&scale) {
        return Err(format!("pet size {scale} is out of range"));
    }
    {
        let mut pet = shell.pet.lock().unwrap();
        if pet.scale == scale {
            return Ok(());
        }
        pet.scale = scale;
    }
    save_pet_state(&shell);
    app.emit("pet-scale", scale).map_err(|e| format!("could not tell the windows: {e}"))
}

// Commands that open or close windows are async: on Windows a window made from a synchronous command
// deadlocks the webview that called it.

#[tauri::command]
async fn set_pet_out(app: AppHandle, window: WebviewWindow, out: bool, ball: Option<BallPoint>) {
    let ball = ball.and_then(|b| to_pet_window(&app, &window, b));
    set_out(&app, out, ball);
}

#[tauri::command]
async fn pet_returned(app: AppHandle) {
    let back_in = !app.state::<Shell>().is_out();
    if back_in {
        close_pet(&app);
    }
}

#[tauri::command]
fn set_pet_rect(window: WebviewWindow, shell: State<Shell>, rect: Option<PetRect>) {
    if window.label() == PET {
        *shell.rect.lock().unwrap() = rect;
    }
}

#[tauri::command]
fn set_interactive(window: WebviewWindow, shell: State<Shell>, on: bool) {
    if window.label() == PET {
        shell.held.store(on, Ordering::Relaxed);
    }
}

/// The pet page's account status: it needs the app to sign in, finish the trainer, or choose a partner.
#[tauri::command]
async fn report_status(app: AppHandle, window: WebviewWindow, status: String) {
    if window.label() != PET {
        return;
    }
    let changed = {
        let shell = app.state::<Shell>();
        let mut current = shell.status.lock().unwrap();
        let changed = *current != status;
        *current = status.clone();
        changed
    };
    if changed && matches!(status.as_str(), "signedOut" | "needsUsername" | "noPartner") {
        open_app(&app);
    }
    refresh_tray(&app);
}

// ---------------------------------------------------------------------------------------------------------------
// The session's end, kept by the shell

/// The app page's current session (src/logic/desktopAlerts.js shellSession), or None for none. Only the app window
/// may set it: the pet's page does not time sessions.
#[tauri::command]
fn set_session(app: AppHandle, window: WebviewWindow, shell: State<Shell>, session: Option<SessionInfo>) {
    if window.label() != APP {
        return;
    }
    *shell.session.lock().unwrap() = session;
    let gen = shell.session_gen.fetch_add(1, Ordering::SeqCst) + 1;
    watch_session(app, gen);
}

fn now_ms() -> f64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs_f64() * 1000.0).unwrap_or(0.0)
}

/// What the tray says about `left` ms, and how long until that changes. Whole minutes while more than one is left,
/// so the watcher wakes once a minute; seconds in the last minute.
fn tray_left(left: f64) -> (String, f64) {
    if left > 60_000.0 {
        let minutes = (left / 60_000.0).ceil();
        (format!("{minutes} min left"), left - (minutes - 1.0) * 60_000.0)
    } else {
        let seconds = (left / 1000.0).ceil();
        (format!("0:{seconds:02} left"), left - (seconds - 1.0) * 1000.0)
    }
}

fn set_tooltip(app: &AppHandle, text: &str) {
    if let Some(tray) = app.tray_by_id(TRAY) {
        let _ = tray.set_tooltip(Some(text));
    }
}

/// One small thread per session change: keeps the tray's countdown and wakes the app when the session ends. It sleeps
/// between changes of what the tray says, and stops as soon as a newer set_session replaces it.
fn watch_session(app: AppHandle, gen: u64) {
    std::thread::spawn(move || loop {
        let shell = app.state::<Shell>();
        let session = shell.session.lock().unwrap().clone();
        if shell.session_gen.load(Ordering::SeqCst) != gen {
            return;
        }
        let Some(session) = session else {
            return set_tooltip(&app, "PokeFocus");
        };
        let Some(ends_at) = session.ends_at else {
            return set_tooltip(&app, &format!("PokeFocus · {}", session.label));
        };
        let left = ends_at - now_ms();
        if left <= 0.0 {
            set_tooltip(&app, "PokeFocus");
            if session.ring {
                session_ended(&app, session.raise);
            }
            return;
        }
        let (text, until_change) = tray_left(left);
        set_tooltip(&app, &format!("PokeFocus · {} · {text}", session.label));
        std::thread::sleep(Duration::from_millis(until_change.clamp(1.0, left).ceil() as u64));
    });
}

/// This computer's session is over. A closed PokeFocus window is opened: its page then finishes the session and
/// rings the alarm, as if it had been open all along. An open one comes to the front, or, with Pop up when time's
/// up turned off, flashes its taskbar button instead.
fn session_ended(app: &AppHandle, raise: bool) {
    match app.get_webview_window(APP) {
        Some(window) if !raise => {
            let _ = window.request_user_attention(Some(tauri::UserAttentionType::Informational));
        }
        _ => open_app(app),
    }
}

// ---------------------------------------------------------------------------------------------------------------
// Tray

fn tray_menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let shell = app.state::<Shell>();
    let out = shell.is_out();
    let signed_out = shell.status.lock().unwrap().as_str() == "signedOut";
    Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "toggle", if out { "Return to Poké Ball" } else { "Take out of Poké Ball" }, true, None::<&str>)?,
            &MenuItem::with_id(app, "open", if signed_out { "Sign in..." } else { "Open PokeFocus" }, true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "quit", "Quit PokeFocus", true, None::<&str>)?,
        ],
    )
}

fn refresh_tray(app: &AppHandle) {
    if let (Some(tray), Ok(menu)) = (app.tray_by_id(TRAY), tray_menu(app)) {
        let _ = tray.set_menu(Some(menu));
    }
}

fn make_tray(app: &AppHandle) -> tauri::Result<()> {
    let mut builder = TrayIconBuilder::with_id(TRAY)
        .tooltip("PokeFocus")
        .menu(&tray_menu(app)?)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "toggle" => {
                let out = app.state::<Shell>().is_out();
                set_out(app, !out, None);
            }
            "open" => open_app(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                open_app(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

// ---------------------------------------------------------------------------------------------------------------

fn main() {
    let data = data_dir();
    let app = tauri::Builder::default()
        // one PokeFocus at a time: starting it again brings the window back
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| open_app(app)))
        .manage(Shell { data_dir: data.clone(), pet: Mutex::new(PetState::default()), status: Mutex::new(String::from("loading")), rect: Mutex::new(None), held: AtomicBool::new(false), session: Mutex::new(None), session_gen: AtomicU64::new(0) })
        .on_window_event(|window, event| {
            if window.label() == APP && matches!(event, WindowEvent::Resized(_)) {
                if let Some(app) = window.app_handle().get_webview_window(APP) {
                    pause_while_minimised(&app);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![get_pet_out, set_pet_out, get_pet_scale, set_pet_scale, pet_returned, set_pet_rect, set_interactive, report_status, set_session])
        .setup(move |app| {
            let handle = app.handle().clone();
            let shell = app.state::<Shell>();
            *shell.pet.lock().unwrap() = load_pet_state(&shell);

            // signing in or out reloads the pet, so it follows straight away
            let reload = handle.clone();
            server::start(server::Config {
                web_dir: web_dir(&handle),
                jar_file: data.join("auth.json"),
                on_sign_in_change: Box::new(move || {
                    if let Some(pet) = reload.get_webview_window(PET) {
                        let _ = pet.eval("location.reload()");
                    }
                }),
            })?;

            make_tray(&handle)?;
            open_app(&handle);
            if shell.is_out() {
                open_pet(&handle, false, None);
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("PokeFocus could not start");

    app.run(|_app, event| {
        // closing the windows does not quit: PokeFocus stays in the tray until Quit
        if let RunEvent::ExitRequested { code: None, api, .. } = event {
            api.prevent_exit();
        }
    });
}
