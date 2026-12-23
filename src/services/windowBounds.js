'use strict'

// Pure window geometry helpers: no Electron dependency, so they are unit-tested
// in tests/windowBounds.test.js and shared by main.js (restore / drag / resize).

// How much of a window must stay inside the work area so it can be grabbed again.
const MIN_VISIBLE_X = 80
const MIN_VISIBLE_Y = 40

const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v)

function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value))
}

// Minimum sizes for every resizable window. Defaults live at the creation sites
// (they depend on the display / content); this table is the single source for
// the floors so a restore or an edge drag can never shrink a window below it.
const WINDOW_MIN_SIZES = {
  main:         { minWidth: 480, minHeight: 60 },  // overlay bar
  controlPanel: { minWidth: 360, minHeight: 180 },
  aiSetup:      { minWidth: 420, minHeight: 420 },
  info:         { minWidth: 320, minHeight: 360 },
  recentGames:  { minWidth: 300, minHeight: 200 },
  champSelect:  { minWidth: 560, minHeight: 320 },
  gameScout:    { minWidth: 520, minHeight: 360 },
  dashboard:    { minWidth: 280, minHeight: 320 },
  postGame:     { minWidth: 740, minHeight: 360 },
  battleLog:    { minWidth: 660, minHeight: 480 },
  // notif / callout are intentionally absent: focusable:false, click-through,
  // size is content-driven (notif) or full-screen (callout) — not user-sized.
}

function clampSize(width, height, min, workArea) {
  const maxW = isFiniteNumber(workArea?.width) ? workArea.width : Infinity
  const maxH = isFiniteNumber(workArea?.height) ? workArea.height : Infinity
  return {
    width: clamp(Math.round(width), min.minWidth, maxW),
    height: clamp(Math.round(height), min.minHeight, maxH),
  }
}

// Clamp a full bounds rect into a work area: size first (min..work area), then
// position, keeping at least MIN_VISIBLE_* pixels reachable on screen so a
// saved position from a disconnected second monitor can never strand the window.
function clampWindowBounds(bounds, workArea, min) {
  if (!workArea || !isFiniteNumber(workArea.x) || !isFiniteNumber(workArea.y)) {
    return { ...bounds }
  }
  const size = clampSize(bounds.width, bounds.height, min, workArea)
  const x = clamp(
    Math.round(bounds.x),
    workArea.x - (size.width - MIN_VISIBLE_X),
    workArea.x + workArea.width - MIN_VISIBLE_X,
  )
  const y = clamp(
    Math.round(bounds.y),
    workArea.y - (size.height - MIN_VISIBLE_Y),
    workArea.y + workArea.height - MIN_VISIBLE_Y,
  )
  return { x, y, width: size.width, height: size.height }
}

// Saved bounds win when all four fields are usable numbers; otherwise fall
// back to the caller-computed default (centered on the current display).
function resolveWindowBounds(saved, fallback, workArea, min) {
  const usable = saved
    && isFiniteNumber(saved.x) && isFiniteNumber(saved.y)
    && isFiniteNumber(saved.width) && isFiniteNumber(saved.height)
  return clampWindowBounds(usable ? saved : fallback, workArea, min)
}

// Dragging a window only ever moves it: the size is carried through untouched
// and only the position is clamped into the work area.
function dragPosition(origin, dx, dy, size, workArea) {
  if (!workArea || !isFiniteNumber(workArea.x) || !isFiniteNumber(workArea.y)) {
    return { x: Math.round(origin.x + dx), y: Math.round(origin.y + dy) }
  }
  return {
    x: clamp(
      Math.round(origin.x + dx),
      workArea.x - (size.width - MIN_VISIBLE_X),
      workArea.x + workArea.width - MIN_VISIBLE_X,
    ),
    y: clamp(
      Math.round(origin.y + dy),
      workArea.y - (size.height - MIN_VISIBLE_Y),
      workArea.y + workArea.height - MIN_VISIBLE_Y,
    ),
  }
}

// Resize from one edge/corner: the opposite edge stays anchored, the size is
// floored at `min`, and the dragged edge never leaves the work area.
function resizeBoundsFromEdge(start, edge, dx, dy, min, workArea) {
  const wa = workArea || { x: -Infinity, y: -Infinity, width: Infinity, height: Infinity }
  let { x, y, width, height } = start
  const right = start.x + start.width
  const bottom = start.y + start.height

  if (edge.includes('e')) {
    width = clamp(start.width + dx, min.minWidth, wa.x + wa.width - start.x)
  }
  if (edge.includes('w')) {
    const nx = clamp(start.x + dx, wa.x, right - min.minWidth)
    width = right - nx
    x = nx
  }
  if (edge.includes('s')) {
    height = clamp(start.height + dy, min.minHeight, wa.y + wa.height - start.y)
  }
  if (edge.includes('n')) {
    const ny = clamp(start.y + dy, wa.y, bottom - min.minHeight)
    height = bottom - ny
    y = ny
  }
  return {
    x: Math.round(x), y: Math.round(y),
    width: Math.round(width), height: Math.round(height),
  }
}

// A grip press only counts as a move once the pointer has travelled past the
// threshold — sub-threshold releases are clicks, not drags.
function isDragMovement(dx, dy, threshold = 6) {
  return Math.abs(dx) + Math.abs(dy) > threshold
}

// Two grip clicks within the window toggle collapse/expand; a lone click is a
// (possibly accidental) press and must not resize the bar.
function isDoubleRelease(lastAt, now, windowMs = 350) {
  return isFiniteNumber(lastAt) && now - lastAt >= 0 && now - lastAt <= windowMs
}

const api = {
  MIN_VISIBLE_X,
  MIN_VISIBLE_Y,
  WINDOW_MIN_SIZES,
  clampSize,
  clampWindowBounds,
  resolveWindowBounds,
  dragPosition,
  resizeBoundsFromEdge,
  isDragMovement,
  isDoubleRelease,
}
if (typeof module !== 'undefined' && module.exports) module.exports = api
if (typeof window !== 'undefined') window.WindowBounds = api
