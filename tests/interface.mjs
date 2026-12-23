// Exercita os eventos da interface com DOM simulado. Não mede layout.
import assert from 'node:assert/strict'
import { GameEngine, visitor, endings } from '../src/stateMachine.js'
const data = new Map(),
  nodes = {},
  events = {}
let frames = 0
const noop = () => {}
const ctx = new Proxy(
  {
    createRadialGradient: () => ({ addColorStop: noop }),
    createLinearGradient: () => ({ addColorStop: noop }),
  },
  { get: (o, k) => o[k] ?? noop }
)
const element = (id) =>
  (nodes[id] ??= {
    dataset: {},
    style: {},
    setAttribute: noop,
    removeAttribute: noop,
    animate: noop,
    clientWidth: Number(process.argv[2]) || 1280,
    clientHeight: Number(process.argv[3]) || 800,
    add: noop,
    replaceChildren: noop,
    append: noop,
    addEventListener: noop,
    querySelectorAll: () => [],
    classList: { contains: () => false, add: noop, remove: noop, toggle: noop },
    getContext: (k) => (k === '2d' ? ctx : null),
    querySelector: (selector) =>
      selector.match(/save|coffee|feed/) ? null : {},
    reportValidity: () => true,
    showModal() {
      this.open = true
    },
    close() {
      this.open = false
    },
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
    body: element('body'),
    querySelectorAll: () => [],
    getElementById: element,
    createElement: element,
    addEventListener: (k, f) => (events[k] = f),
    querySelector: (selector) => (selector === 'main' ? element('main') : null),
  },
  alert: (m) => {
    throw Error(m)
  },
})
await import('../src/main.js')
const click = (key, n = '') => {
  const button = { setAttribute: noop, dataset: { key, n: String(n) } }
  events.click({ target: { closest: () => button } })
  assert.ok(!nodes.panel.innerHTML.includes('<table'))
}
const read = () => {
  const g = new GameEngine()
  assert.ok(g.loadSave())
  return g.getState()
}
assert.equal(document.body.dataset.mode, 'menu')
assert.equal(nodes.panel.innerHTML.match(/<button/g).length, 3)
assert.ok(!nodes.panel.innerHTML.includes('inspect'))
events.keydown({ key: 'F2', preventDefault: noop })
assert.ok(nodes.inspector.open)
events.keydown({ key: 'F2', preventDefault: noop })
assert.ok(!nodes.inspector.open)
click('new')
click('menu')
click('continue')
assert.equal(document.body.dataset.mode, 'tv')
for (let end = 0; end < 5; end++) {
  click('inspect')
  nodes.seed.value = '1'
  click('seed')
  for (let d = 1; d <= 7; d++) {
    click('start')
    if (d === 1) {
      click('room', 1)
      click('coffee')
      assert.equal(read().energy, 4)
      click('save')
      click('room', 0)
      click('pick', 0)
      click('talk', 1)
      for (let x = 0; x < 4; x++) click('test', x)
      click(end === 2 ? 'out' : 'keep')
    }
    if (d === 2 && end === 0) {
      click('room', 0)
      click('pick', 0)
      click('test', 4)
      click('test', 5)
      assert.equal(document.body.dataset.mode, 'aura')
      click('flip')
      click('flip')
      click('keep')
    }
    if (d === 4 && end === 1) {
      click('room', 0)
      click('pick', 0)
      click('out')
    }
    if (d === 3 && end === 4) {
      click('room', 2)
      click('feed')
      for (const id of [1, 4]) {
        click('room', id === 1 ? 0 : 2)
        click('pick', id)
        click('kill')
        assert.equal(document.body.dataset.mode, 'death')
        click('dismiss')
      }
    }
    click('door')
    while (read().phase === 'Noite') {
      const p = visitor(read())
      assert.equal(document.body.dataset.mode, 'door')
      assert.ok(!nodes.panel.innerHTML.includes('data-key="yes"'))
      click('peek')
      assert.equal(document.body.dataset.mode, 'peephole')
      click('ask', 0)
      click('ask', 1)
      assert.match(nodes.panel.innerHTML, /data-key="yes"/)
      click(
        (end === 3 && p.id === 10) || (end === 4 && [1, 4].includes(p.id))
          ? 'yes'
          : 'no'
      )
    }
    if (read().phase === 'Final') break
    assert.match(nodes.panel.innerHTML, /Madrugada/)
    click('next')
    if (read().phase === 'Final') break
  }
  assert.equal(read().end, end)
  assert.ok(nodes.panel.innerHTML.includes(endings[end][0]))
  assert.equal(document.body.dataset.mode, 'ending')
  click('report')
  nodes.credits.close()
  click('menu')
}
document.hidden = true
events.visibilitychange()
const before = frames
document.hidden = false
events.visibilitychange()
assert.ok(frames > before)
console.log('Eventos simulados: cinco finais, exames, retorno e visibilidade.')
