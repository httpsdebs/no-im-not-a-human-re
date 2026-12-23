import assert from 'node:assert/strict'
import {
  GameEngine,
  visitor,
  dialogue,
  finding,
  home,
  tests,
  endings,
} from '../src/stateMachine.js'
const memory = new Map()
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
}
const game = new GameEngine()
const state = () => game.getState()
for (let target = 0; target < 5; target++) {
  game.newGame(1)
  while (state().phase !== 'Final') {
    const s = state()
    assert.equal(s.phase, 'Manhã')
    assert.ok(s.day <= 7)
    game.act('start')
    if ((target === 1 && s.day === 4) || (target === 2 && s.day === 1))
      game.decideResident(0, 'expel')
    if (target === 4 && s.day === 3) {
      game.decideResident(1, 'eliminate')
      game.decideResident(4, 'eliminate')
      assert.equal(s.errors, 2)
    }
    game.advanceToNight()
    assert.throws(() => game.decideDoor('open'))
    assert.ok([2, 3].includes(s.queue.length))
    while (s.phase === 'Noite') {
      const p = visitor(s)
      assert.equal(dialogue(p).questions.length, 2)
      game.chooseDoorDialogue(0)
      game.chooseDoorDialogue(0)
      assert.throws(() => game.decideDoor('refuse'))
      game.chooseDoorDialogue(1)
      const open =
        target === 3 ? p.id === 10 : target === 4 && [1, 4].includes(p.id)
      game.decideDoor(open ? 'open' : 'refuse')
    }
    if (state().phase === 'Final') break
    assert.equal(s.phase, 'Madrugada')
    game.resolveDawn()
  }
  assert.equal(state().end, target)
  const data = game.exportForensicJSON()
  assert.ok(JSON.parse(data).report.length)
  game.importForensicJSON(data)
  assert.equal(game.exportForensicJSON(), data)
  assert.equal(game.loadSave(), true)
  assert.equal(state().end, target)
  console.log(endings[target][0], state().day)
}
game.newGame(12)
game.act('start')
assert.equal(state().energy, 3)
game.act('coffee')
assert.throws(() => game.act('coffee'))
game.saveWithKombucha()
for (let i = 0; i < 4; i++) game.inspectResident(0, i)
assert.equal(state().energy, 0)
assert.throws(() => game.inspectResident(0, 4))
assert.equal(game.loadSave(true), true)
assert.equal(state().stock, 1)
assert.equal(state().energy, 4)
for (let i = 4; i < tests.length; i++) game.inspectResident(0, i)
const checkpoint = game.exportForensicJSON()
assert.throws(() =>
  game.importForensicJSON({ seed: 1, moves: [['yes', null]] })
)
assert.equal(game.exportForensicJSON(), checkpoint)
assert.equal(home(state()).length, 1)
console.log('Exames, energia, salvamento e importação verificados.')

function admit(ids) {
  game.advanceToNight()
  while (visitor(state())) {
    game.chooseDoorDialogue(0)
    game.chooseDoorDialogue(1)
    game.decideDoor(ids.includes(visitor(state()).id) ? 'open' : 'refuse')
  }
}
const victims = () => state().people.filter((p) => p.status === 'morto')
for (const protectedNight of [true, false]) {
  game.newGame(8)
  game.act('start')
  admit([1, 2])
  assert.equal(home(state()).filter((p) => p.v).length, 1)
  assert.equal(victims().length, 0)
  game.resolveDawn()
  game.act('start')
  admit([4])
  assert.equal(state().cat, true)
  game.resolveDawn()
  game.act('start')
  if (protectedNight) {
    game.act('feed')
    assert.equal(state().food, 1)
    assert.throws(() => game.act('feed'))
    assert.equal(game.loadSave(), true)
    assert.equal(state().shield, true)
  }
  admit([8])
  assert.equal(home(state()).filter((p) => p.v).length, 2)
  assert.equal(state().shield, false)
  assert.equal(victims().length, protectedNight ? 0 : 1)
  if (protectedNight) {
    game.resolveDawn()
    game.act('start')
    admit([])
    assert.equal(victims().length, 1)
  }
  assert.equal(victims()[0].v, false)
  assert.equal(state().result, null)
}
game.newGame(7)
game.act('start')
game.saveWithKombucha()
game.saveWithKombucha()
assert.throws(() => game.saveWithKombucha())
assert.equal(state().stock, 0)
game.advanceToNight()
game.chooseDoorDialogue(1)
const night = game.exportForensicJSON()
assert.equal(game.loadSave(true), true)
assert.equal(state().phase, 'Dia')
assert.equal(state().stock, 0)
assert.equal(game.loadSave(), true)
assert.equal(game.exportForensicJSON(), night)
memory.set('vigilia.v2.auto', '{')
assert.equal(game.loadSave(), false)
assert.equal(game.exportForensicJSON(), night)
console.log(
  'Ataques, proteção de uma noite e integridade dos registros verificados.'
)

for (let seed = 0; seed < 50; seed++) {
  const s = game.newGame(seed)
  for (const p of s.people) {
    assert.ok(dialogue(p, true).intro)
    assert.ok(p.appearance)
    if (p.v) assert.ok(p.signals.some(Boolean))
    for (let i = 0; i < 6; i++) assert.ok(finding(p, i))
  }
}
