const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {
  WINDOW_MIN_SIZES,
  clampSize,
  clampWindowBounds,
  resolveWindowBounds,
  dragPosition,
  resizeBoundsFromEdge,
  isDragMovement,
  isDoubleRelease,
} = require('../src/services/windowBounds')

const WA = { x: 0, y: 0, width: 1920, height: 1080 }
const MIN = { minWidth: 400, minHeight: 300 }

test('dragPosition moves only: size is never an input to the result', () => {
  const next = dragPosition({ x: 100, y: 50, width: 960, height: 72 }, 30, -10,
    { width: 960, height: 72 }, WA)
  assert.deepEqual(next, { x: 130, y: 40 })
})

test('dragPosition keeps at least 80x40 px of the window on screen', () => {
  const next = dragPosition({ x: 100, y: 50, width: 960, height: 72 }, -5000, 5000,
    { width: 960, height: 72 }, WA)
  assert.equal(next.x, -(960 - 80))
  assert.equal(next.y, 1080 - 40)
})

test('resizeBoundsFromEdge: east keeps the west edge anchored', () => {
  const start = { x: 100, y: 100, width: 400, height: 300 }
  assert.deepEqual(resizeBoundsFromEdge(start, 'e', 120, 999, MIN, WA),
    { x: 100, y: 100, width: 520, height: 300 })
})

test('resizeBoundsFromEdge: west moves the edge and keeps the east edge anchored', () => {
  const start = { x: 100, y: 100, width: 600, height: 300 }
  const next = resizeBoundsFromEdge(start, 'w', 60, 0, MIN, WA)
  assert.deepEqual(next, { x: 160, y: 100, width: 540, height: 300 })
  assert.equal(next.x + next.width, start.x + start.width)
})

test('resizeBoundsFromEdge: north keeps the south edge anchored', () => {
  const start = { x: 100, y: 100, width: 400, height: 400 }
  const next = resizeBoundsFromEdge(start, 'n', 0, 40, MIN, WA)
  assert.deepEqual(next, { x: 100, y: 140, width: 400, height: 360 })
  assert.equal(next.y + next.height, start.y + start.height)
})

test('resizeBoundsFromEdge floors at the minimum size and caps at the work area', () => {
  const start = { x: 100, y: 100, width: 400, height: 300 }
  assert.deepEqual(resizeBoundsFromEdge(start, 'se', -9999, -9999, MIN, WA),
    { x: 100, y: 100, width: 400, height: 300 })
  assert.deepEqual(resizeBoundsFromEdge(start, 'se', 99999, 99999, MIN, WA),
    { x: 100, y: 100, width: 1820, height: 980 })
})

test('clampWindowBounds clamps size to min..work area and position on screen', () => {
  const next = clampWindowBounds({ x: 5000, y: -5000, width: 50, height: 99999 }, WA, MIN)
  assert.deepEqual(next, { x: 1920 - 80, y: -(1080 - 40), width: 400, height: 1080 })
})

test('resolveWindowBounds uses usable saved bounds, falls back otherwise, always clamps', () => {
  const fallback = { x: 480, y: 40, width: 960, height: 72 }
  const min = { minWidth: 480, minHeight: 60 }
  assert.deepEqual(
    resolveWindowBounds({ x: 10, y: 10, width: 700, height: 80 }, fallback, WA, min),
    { x: 10, y: 10, width: 700, height: 80 })
  assert.deepEqual(
    resolveWindowBounds({ x: 10, y: 10, width: 'wide', height: 80 }, fallback, WA, min),
    fallback)
  assert.deepEqual(
    resolveWindowBounds({ x: 9999, y: 9999, width: 960, height: 72 }, fallback, WA, min),
    { x: 1920 - 80, y: 1080 - 40, width: 960, height: 72 })
})

test('clampSize never returns below the minimum', () => {
  assert.deepEqual(clampSize(10, 10, MIN, WA), { width: 400, height: 300 })
})

test('grip movement threshold separates a press from a drag', () => {
  assert.equal(isDragMovement(2, 2), false)
  assert.equal(isDragMovement(3, 3), false)
  assert.equal(isDragMovement(4, 3), true)
  assert.equal(isDragMovement(7, 0), true)
  assert.equal(isDragMovement(0, -7), true)
})

test('only a second grip release inside the window toggles collapse', () => {
  assert.equal(isDoubleRelease(1000, 1200), true)
  assert.equal(isDoubleRelease(1000, 1400), false)
  assert.equal(isDoubleRelease(1000, 999), false)
  assert.equal(isDoubleRelease(0, 10000), false)
  assert.equal(isDoubleRelease(undefined, 100), false)
})

test('every interactive window has a minimum size below its default', () => {
  const defaults = {
    main: [960, 72], controlPanel: [460, 228], aiSetup: [580, 640],
    info: [430, 360], recentGames: [400, 280], champSelect: [760, 415],
    gameScout: [920, 620], dashboard: [420, 560], postGame: [880, 480],
    battleLog: [660, 480],
  }
  for (const [key, [w, h]] of Object.entries(defaults)) {
    const min = WINDOW_MIN_SIZES[key]
    assert.ok(min, `${key} has no minimum size`)
    assert.ok(min.minWidth <= w && min.minHeight <= h, `${key} minimum exceeds its default`)
  }
  assert.equal(WINDOW_MIN_SIZES.notif, undefined)
  assert.equal(WINDOW_MIN_SIZES.callout, undefined)
})

test('main.js creates every window resizable with a minimum and persists its bounds', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8')
  for (const key of Object.keys(WINDOW_MIN_SIZES)) {
    assert.match(src, new RegExp(`WINDOW_MIN_SIZES\\.${key}`), `${key} not wired in main.js`)
  }
  assert.equal((src.match(/resizable: true/g) || []).length, Object.keys(WINDOW_MIN_SIZES).length)
  // Only the two display-only windows (notif, callout) stay fixed-size.
  assert.equal((src.match(/resizable: false/g) || []).length, 2)
  for (const key of ['battleLog', 'controlPanel', 'aiSetup', 'info', 'recentGames',
    'champSelect', 'gameScout', 'dashboard', 'postGame', 'bar']) {
    assert.match(src, new RegExp(`trackWindowBounds\\([^)]*['"]${key}['"]`), `${key} not tracked`)
  }
  // The grip drag must move with setPosition only — no size call in its handler.
  const drag = src.slice(src.indexOf("ipcMain.on('bar-drag-move'"), src.indexOf("ipcMain.on('bar-drag-end'"))
  assert.match(drag, /setPosition/)
  assert.doesNotMatch(drag, /setBounds|setSize/)
})

test('resize handles are wired into every resizable window page', () => {
  const root = path.join(__dirname, '..')
  for (const page of ['index', 'control-panel', 'ai-setup', 'info', 'battle-log',
    'champ-select', 'game-scout', 'dashboard', 'post-game', 'recent-games']) {
    const html = fs.readFileSync(path.join(root, 'src', `${page}.html`), 'utf8')
    assert.match(html, /window-resize\.css/, `${page} missing resize css`)
    assert.match(html, /window-resize\.js/, `${page} missing resize js`)
  }
  const notif = fs.readFileSync(path.join(root, 'src', 'notif.html'), 'utf8')
  const callout = fs.readFileSync(path.join(root, 'src', 'callout.html'), 'utf8')
  assert.doesNotMatch(notif, /window-resize/)
  assert.doesNotMatch(callout, /window-resize/)
  for (const preload of ['preload.js', 'control-panel-preload.js', 'ai-setup-preload.js',
    'info-preload.js', 'battle-log-preload.js', 'champ-select-preload.js',
    'game-scout-preload.js', 'dashboard-preload.js', 'post-game-preload.js',
    'recent-games-preload.js']) {
    assert.match(fs.readFileSync(path.join(root, preload), 'utf8'), /window-resize-start/,
      `${preload} missing resize IPC`)
  }
})

test('drag grip no longer widens on hover', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8')
  assert.doesNotMatch(css, /#drag-grip:hover \{[^}]*width:\s*24px/)
})
