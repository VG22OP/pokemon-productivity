import test from 'node:test'
import assert from 'node:assert/strict'
import { layoutFor, COLUMN_MAX, RAIL_WIDTH, PANEL_MIN, PANEL_MAX, SIDE_GAP, TABLET_MIN, DESKTOP_MIN } from '../src/logic/layout.js'

const centre = (l) => l.columnLeft + l.contentWidth / 2

test('native is always the phone layout, whatever the width', () => {
  assert.equal(layoutFor(390, false).kind, 'phone')
  assert.equal(layoutFor(390, false).contentWidth, 390)
  assert.equal(layoutFor(1400, false).kind, 'phone')
})

test('a narrow browser window is laid out like a phone, full width', () => {
  const l = layoutFor(TABLET_MIN - 1, true)
  assert.equal(l.kind, 'phone')
  assert.equal(l.contentWidth, TABLET_MIN - 1)
  assert.equal(l.rail, false)
})

test('tablet width: centred column, bottom tab bar kept, no panel', () => {
  const l = layoutFor(TABLET_MIN, true)
  assert.equal(l.kind, 'tablet')
  assert.equal(l.contentWidth, COLUMN_MAX)
  assert.equal(l.rail, false)
  assert.equal(l.panel, false)
  assert.equal(layoutFor(DESKTOP_MIN - 1, true).kind, 'tablet')
})

test('desktop: the column is centred on the whole window (under the camera), not beside the rail', () => {
  for (const w of [1280, 1366, 1440, 1536, 1920]) assert.ok(Math.abs(centre(layoutFor(w, true)) - w / 2) <= 1, `centred at ${w}`)
})

test('desktop: the column never runs under the rail', () => {
  for (const w of [DESKTOP_MIN, 1100, 1280, 1920]) assert.ok(layoutFor(w, true).columnLeft >= RAIL_WIDTH + SIDE_GAP, `clear of the rail at ${w}`)
})

test('desktop: the achievements panel appears only with room for it, and never overlaps the column', () => {
  assert.equal(layoutFor(DESKTOP_MIN, true).panel, false)
  for (const w of [1280, 1440, 1920]) {
    const l = layoutFor(w, true)
    assert.equal(l.panel, true, `panel at ${w}`)
    assert.ok(l.panelWidth >= PANEL_MIN && l.panelWidth <= PANEL_MAX)
    assert.ok(l.columnLeft + l.contentWidth + SIDE_GAP <= w - l.panelWidth, `no overlap at ${w}`)
  }
})
