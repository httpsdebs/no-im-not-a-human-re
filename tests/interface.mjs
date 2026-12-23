// Exercita os eventos da interface com DOM simulado. Não mede layout.
import assert from 'node:assert/strict'
import { GameEngine, visitor, endings } from '../src/stateMachine.js'
const data = new Map(),
  nodes = {},
  events = {}
let frames = 0
const noop = () => {}
const ctx = new Proxy(
  { createLinearGradient: () => ({ addColorStop: noop }) },
  { get: (o, k) => o[k] ?? noop }
)
const element = (id) =>
  (nodes[id] ??= {
    dataset: {},
    clientWidth: 520,
    clientHeight: 520,
    add: noop,
    classList: { add: noop, remove: noop, toggle: noop },
    getContext: (k) => (k === '2d' ? ctx : null),
    querySelector: () => ({}),
    reportValidity: () => true,
    showModal: noop,
    close: noop,
  })
Object.assign(globalThis, {
  window: { scrollTo: noop },
  devicePixelRatio: 1,
  Option: class {},
  ResizeObserver: class {
    observe() {}
  },
  matchMedia: () => ({ matches: true }),
  requestAnimationFrame: () => ++frames,
  cancelAnimationFrame: noop,
  localStorage: {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  },
  document: {
    getElementById: element,
    createElement: element,
    addEventListener: (k, f) => (events[k] = f),
    querySelector: () => null,
  },
  alert: (m) => {
    throw Error(m)
  },
})
await import('../src/main.js')
const click = (key, n = '') => {
  const button = { dataset: { key, n: String(n) } }
  events.click({ target: { closest: () => button } })
}
const read = () => {
  const g = new GameEngine()
  assert.ok(g.loadSave())
  return g.getState()
}
click('new')
click('menu')
click('continue')
assert.match(nodes.panel.innerHTML, /emergência/)
for (let end = 0; end < 5; end++) {
  click('inspect')
  nodes.seed.value = '1'
  click('seed')
  for (let d = 1; d <= 7; d++) {
    click('start')
    if (d === 1) {
      click('save')
      click('pick', 0)
      for (let x = 0; x < 4; x++) click('test', x)
      click(end === 1 ? 'out' : 'keep')
    } else if (end === 0) {
      if (d < 7) click('tune')
      if (d === 2) {
        click('feed')
        click('pick', 0)
        click('test', 4)
        click('test', 5)
        click('keep')
      }
    } else if (end === 4) {
      for (const id of [0, 1]) {
        click('pick', id)
        click('kill')
      }
      break
    }
    click('door')
    while (read().phase === 'Noite') {
      const p = visitor(read())
      click('ask', p.id % 2)
      assert.match(nodes.panel.innerHTML, /Abrir a porta/)
      click(
        (end === 2 ? p.v : [0, 4].includes(end) && p.id === 1) ? 'yes' : 'no'
      )
    }
    assert.match(nodes.panel.innerHTML, /Madrugada/)
    click('next')
    if (read().phase === 'Final') break
  }
  assert.equal(read().end, end)
  assert.ok(nodes.panel.innerHTML.includes(endings[end][0]))
  click('report')
  click('menu')
}
document.hidden = true
events.visibilitychange()
const before = frames
document.hidden = false
events.visibilitychange()
assert.ok(frames > before)
console.log('Eventos simulados: cinco finais, exames, retorno e visibilidade.')
