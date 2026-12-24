// Injected into PokeFocus's windows before the page loads (main.rs). It gives the web app
// `window.pokefocusDesktop`, the only way the page talks to the shell (src/services/desktopShell.js), on top of
// Tauri's own IPC (window.__TAURI__, available because the capability allows this app's own origins).
;(() => {
  if (window.pokefocusDesktop) return
  const tauri = () => window.__TAURI__
  const invoke = (cmd, args) => {
    const t = tauri()
    return t ? t.core.invoke(cmd, args) : Promise.reject(new Error('PokeFocus: the desktop shell is not ready'))
  }
  // fire-and-forget calls never throw into the page; a failure is logged once per command
  const failed = new Set()
  const quiet = (cmd) => (error) => {
    if (failed.has(cmd)) return
    failed.add(cmd)
    console.error(`PokeFocus: the desktop shell refused ${cmd}`, error)
  }
  const send = (cmd, args) => invoke(cmd, args).catch(quiet(cmd))

  // one Tauri listener per shell event, shared by every subscriber in the page. It listens as this window: the global
  // `event.listen` would also get what the shell sends to the other window only, and the pet would hide its picture
  // whenever the app window is covered.
  const subscribe = (() => {
    const groups = new Map()
    return (event, fn) => {
      let group = groups.get(event)
      if (!group) {
        group = new Set()
        groups.set(event, group)
        tauri()?.webviewWindow.getCurrentWebviewWindow().listen(event, (e) => group.forEach((cb) => cb(e.payload)))
      }
      group.add(fn)
      return () => group.delete(fn)
    }
  })()

  window.pokefocusDesktop = Object.freeze({
    reportStatus: (status) => send('report_status', { status: String(status) }),
    setPetRect: (rect) => send('set_pet_rect', { rect }),
    setInteractive: (on) => send('set_interactive', { on: on === true }),
    getPetOut: () => invoke('get_pet_out'),
    // ball: where the Poké Ball is in this window ({ x, y } px) or null; the shell passes it to the pet's window
    setPetOut: (out, ball) => send('set_pet_out', { out: out === true, ball: ball ?? null }),
    onPetOut: (fn) => subscribe('pet-out', (out) => fn(out === true)),
    onPetBall: (fn) => subscribe('pet-ball', fn),
    getPetScale: () => invoke('get_pet_scale'),
    setPetScale: (scale) => send('set_pet_scale', { scale: Number(scale) }),
    onPetScale: (fn) => subscribe('pet-scale', fn),
    // where the app window is: 'front' (in use), 'back' (in view behind another) or 'covered' (covered.rs)
    onView: (fn) => subscribe('view', (view) => fn(String(view))),
    petReturned: () => send('pet_returned'),
    // the session this page is timing, for the tray and the shell's wake at its end; null for none
    setSession: (session) => send('set_session', { session: session ?? null }),
  })
})()
