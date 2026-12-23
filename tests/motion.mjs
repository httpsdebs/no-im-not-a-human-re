import assert from 'node:assert/strict'
import {
  DitherRenderer,
  LOW_RES_W,
  LOW_RES_H,
  STOP_MOTION_FPS,
} from '../src/webglDither.js'
let callback,
  paintCount = 0
const calls = []
const effect = { matches: false }
const no = () => {}
const ctx = new Proxy(
  {
    createLinearGradient: () => ({ addColorStop: no }),
    createRadialGradient: (...a) => {
      calls.push(a)
      return { addColorStop: no }
    },
    drawImage: () => paintCount++,
    ellipse: (x, y, w, h) => {
      assert.ok([x, y, w, h].every(Number.isFinite) && w >= 0 && h >= 0)
    },
  },
  { get: (o, k) => o[k] ?? no }
)
const screen = {
  clientWidth: 1280,
  clientHeight: 800,
  getContext: (k) => (k === '2d' ? ctx : null),
}
Object.assign(globalThis, {
  devicePixelRatio: 1,
  matchMedia: () => effect,
  document: { createElement: () => ({ getContext: () => ctx }) },
  requestAnimationFrame: (cb) => {
    callback = cb
    return 1
  },
  cancelAnimationFrame: () => {
    callback = null
  },
  ResizeObserver: class {
    observe() {}
  },
})
const view = new DitherRenderer()
view.init(screen)
assert.deepEqual([LOW_RES_W, LOW_RES_H, STOP_MOTION_FPS], [360, 202, 11])
assert.deepEqual([view.art.width, view.art.height], [360, 202])
const resident = {
  face: 721,
  signals: Array(6).fill(true),
  variant: Array(6).fill(0),
  appearance: { hair: 'bun' },
}
view.renderPortrait(resident, { mode: 'peephole' })
const start = view.last,
  before = paintCount
for (let i = 1; i <= 120; i++) callback(start + (i * 1000) / 120)
assert.equal(view.stopMotionStep, 11)
assert.equal(paintCount - before, 11)
view.point(0.75, 0.25)
view.triggerKnockShake()
view.paint()
assert.notEqual(view.kick, 0)
assert.ok(Math.abs(calls.at(-1)[0] - 270) <= 1)
view.pause()
assert.equal(callback, null)
view.resume()
screen.clientWidth = 375
screen.clientHeight = 812
for (const sign of [true, false])
  for (const variant of [0, 1]) {
    resident.signals.fill(sign)
    resident.variant.fill(variant)
    for (let i = 0; i < 6; i++) {
      view.renderPortrait(resident, {
        mode: i === 5 ? 'aura' : 'inspect',
        zoomTarget: i,
      })
      assert.deepEqual([view.art.width, view.art.height], [360, 202])
    }
  }
effect.matches = true
effect.onchange()
const frame = view.stopMotionStep
callback(view.last + 1500)
assert.equal(view.stopMotionStep, frame)
assert.equal(view.kick, 0)
console.log(
  '360 × 202, 11 FPS, pausa, lanterna, impacto, exames e movimento reduzido verificados.'
)
