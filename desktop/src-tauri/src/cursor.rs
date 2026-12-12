//! Lets the pet be picked up while every other click goes through to the desktop.
//!
//! The pet's window ignores the mouse (clicks fall through to the apps underneath). The page reports where the pet
//! is (set_pet_rect) and when a press on it is in progress (set_interactive). This loop compares the cursor with
//! that rectangle and makes the window take the mouse only while the cursor is over the pet or a press is held.
//!
//! It runs only while the pet's window exists, about 30 times a second, and only touches the window when the
//! answer changes, so it costs next to nothing.

use std::sync::atomic::Ordering;
use std::time::Duration;

use tauri::{AppHandle, Manager};

use crate::{Shell, PET};

const TICK: Duration = Duration::from_millis(33);
const PAD: f64 = 4.0; // physical px of slack around the sprite, so the edge is easy to grab

pub fn watch(app: AppHandle) {
    let spawned = std::thread::Builder::new().name("pokefocus-cursor".into()).spawn(move || {
        let mut interactive = false;
        loop {
            std::thread::sleep(TICK);
            let Some(pet) = app.get_webview_window(PET) else { break };
            let shell = app.state::<Shell>();
            let held = shell.held.load(Ordering::Relaxed);
            let rect = *shell.rect.lock().unwrap();
            let over = match (rect, pet.cursor_position(), pet.inner_position(), pet.scale_factor()) {
                (Some(r), Ok(cursor), Ok(origin), Ok(scale)) => {
                    let left = origin.x as f64 + r.x * scale - PAD;
                    let top = origin.y as f64 + r.y * scale - PAD;
                    let right = left + r.w * scale + 2.0 * PAD;
                    let bottom = top + r.h * scale + 2.0 * PAD;
                    cursor.x >= left && cursor.x <= right && cursor.y >= top && cursor.y <= bottom
                }
                _ => false,
            };
            let want = held || over;
            if want != interactive && pet.set_ignore_cursor_events(!want).is_ok() {
                interactive = want;
            }
        }
    });
    if let Err(e) = spawned {
        eprintln!("[pet] could not watch the cursor ({e}): the pet cannot be dragged");
    }
}
