import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// The script the desktop shell injects into its windows, run against a stand-in for Tauri.
const bridge = readFileSync(new URL('../desktop/src-tauri/src/bridge.js', import.meta.url), 'utf8')

test('a window only hears what the shell sends to it', () => {
  const heard = new Map()
  const global = []
  const window = {
    __TAURI__: {
      event: { listen: (name) => global.push(name) },
      webviewWindow: { getCurrentWebviewWindow: () => ({ listen: (name, fn) => heard.set(name, fn) }) },
    },
  }
  runInNewContext(bridge, { window, console })
  const views = []
  window.pokefocusDesktop.onView((view) => views.push(view))
  window.pokefocusDesktop.onPetOut(() => {})
  heard.get('view')({ payload: 'covered' })

  assert.deepEqual(global, [], 'a global listener also gets the other window’s events')
  assert.deepEqual([...heard.keys()], ['view', 'pet-out'])
  assert.deepEqual(views, ['covered'])
})
