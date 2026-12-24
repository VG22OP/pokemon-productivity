//! Tells the PokeFocus page whether its window is in front, behind the one in use, or completely covered, so it
//! draws less when it is not looked at and stops drawing what nobody sees. (The page cannot tell by itself: WebView2
//! can go on reporting that it has the focus after another window took it.)
//!
//! Windows keeps such a window "visible" and WebView2 keeps drawing it at full speed. This loop runs only while the
//! PokeFocus window exists, looks four times a second, and tells the page when the answer changes (event `view`), and
//! again every few seconds, because a page that is still loading misses it.
//! It only counts one ordinary window covering all of it (a maximised browser, a game): several windows that cover
//! it together are not worth working out, and the page then simply keeps its slower unfocused rate.

use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};
use windows_sys::Win32::Foundation::{HWND, RECT};
use windows_sys::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindow, GetWindowLongW, GetWindowThreadProcessId, IsIconic, IsWindowVisible, GWL_EXSTYLE, GW_HWNDPREV, WS_EX_LAYERED, WS_EX_TRANSPARENT};

use crate::APP;

const TICK: Duration = Duration::from_millis(250);
const REPEAT_TICKS: u32 = 20; // say it again every 5 s

pub fn watch(app: AppHandle) {
    let spawned = std::thread::Builder::new().name("pokefocus-covered".into()).spawn(move || {
        let mut told = "";
        let mut since = 0;
        loop {
            std::thread::sleep(TICK);
            let Some(window) = app.get_webview_window(APP) else { break };
            let Ok(hwnd) = window.hwnd() else { continue };
            let hwnd = hwnd.0 as HWND;
            // the part under the taskbar is never seen, and a maximised window does not reach it
            let screen = window.current_monitor().ok().flatten().map(|m| {
                let a = m.work_area();
                RECT { left: a.position.x, top: a.position.y, right: a.position.x + a.size.width as i32, bottom: a.position.y + a.size.height as i32 }
            });
            // SAFETY: only asks which window is in use
            let view = if unsafe { GetForegroundWindow() } == hwnd {
                "front"
            } else if is_covered(hwnd, screen) {
                "covered"
            } else {
                "back"
            };
            since += 1;
            if (view != told || since >= REPEAT_TICKS) && app.emit_to(APP, "view", view).is_ok() {
                told = view;
                since = 0;
            }
        }
    });
    if let Err(e) = spawned {
        eprintln!("[app] could not watch for a covered window ({e}): it keeps drawing behind others");
    }
}

/// The window as it is seen, without its invisible resize borders.
fn seen_bounds(hwnd: HWND) -> Option<RECT> {
    let mut r = RECT { left: 0, top: 0, right: 0, bottom: 0 };
    // SAFETY: r is a RECT and its size is passed; a window that is gone only makes the call fail
    let hr = unsafe { DwmGetWindowAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS as u32, (&mut r as *mut RECT).cast(), size_of::<RECT>() as u32) };
    (hr == 0).then_some(r)
}

/// Hidden by Windows itself: on another virtual desktop, or a suspended Store app.
fn cloaked(hwnd: HWND) -> bool {
    let mut value = 0u32;
    // SAFETY: as above, with a u32
    let hr = unsafe { DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED as u32, (&mut value as *mut u32).cast(), size_of::<u32>() as u32) };
    hr == 0 && value != 0
}

fn contains(outer: &RECT, inner: &RECT) -> bool {
    outer.left <= inner.left && outer.top <= inner.top && outer.right >= inner.right && outer.bottom >= inner.bottom
}

/// `r` without what is outside `screen`.
fn clip(r: RECT, screen: &RECT) -> RECT {
    RECT { left: r.left.max(screen.left), top: r.top.max(screen.top), right: r.right.min(screen.right), bottom: r.bottom.min(screen.bottom) }
}

/// Belongs to this program (the app or the pet window).
fn is_own_window(hwnd: HWND) -> bool {
    let mut pid = 0u32;
    // SAFETY: writes the owning process id into pid; a window that has closed gives 0
    unsafe { GetWindowThreadProcessId(hwnd, &mut pid) };
    pid == std::process::id()
}

fn is_covered(hwnd: HWND, screen: Option<RECT>) -> bool {
    let Some(mut own) = seen_bounds(hwnd) else { return false };
    if let Some(screen) = screen {
        own = clip(own, &screen);
    }
    // SAFETY: these calls only read window state, and accept handles of windows that have just closed
    unsafe {
        let mut above = GetWindow(hwnd, GW_HWNDPREV);
        // windows can be reordered while we look: never follow the chain for ever
        for _ in 0..1000 {
            if above.is_null() {
                return false;
            }
            // see-through windows hide nothing: overlays. Our own windows never hide the app: the pet's window covers
            // the whole work area while the pet is out, and the app's pictures must stay visible behind it.
            let see_through = GetWindowLongW(above, GWL_EXSTYLE) as u32 & (WS_EX_LAYERED | WS_EX_TRANSPARENT) != 0;
            if !see_through && !is_own_window(above) && IsWindowVisible(above) != 0 && IsIconic(above) == 0 && !cloaked(above) && seen_bounds(above).is_some_and(|r| contains(&r, &own)) {
                return true;
            }
            above = GetWindow(above, GW_HWNDPREV);
        }
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_window_over_all_of_it_covers() {
        let own = RECT { left: 100, top: 100, right: 500, bottom: 900 };
        assert!(contains(&RECT { left: 0, top: 0, right: 2560, bottom: 1400 }, &own));
        assert!(contains(&own, &own));
        assert!(!contains(&RECT { left: 101, top: 0, right: 2560, bottom: 1400 }, &own));
    }

    #[test]
    fn the_part_under_the_taskbar_does_not_count() {
        let screen = RECT { left: 0, top: 0, right: 2560, bottom: 1368 };
        let own = RECT { left: 85, top: 76, right: 779, bottom: 1413 };
        assert!(!contains(&screen, &own));
        assert!(contains(&screen, &clip(own, &screen)));
    }
}
