import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { AudioEngine } from '../src/audioManager.js'

const names = Array.from(
  { length: 33 },
  (_, i) => String(i + 2).padStart(2, '0') + ' som ： — # ? %.mp3'
)
const parameter = () => ({
  setValueAtTime(v) {
    this.value = v
  },
  setTargetAtTime(v) {
    this.value = v
  },
  exponentialRampToValueAtTime() {},
  linearRampToValueAtTime() {},
})
const node = () => ({
  gain: parameter(),
  frequency: parameter(),
  detune: parameter(),
  connect(next) {
    return next
  },
  disconnect() {},
  start() {},
  stop() {},
})
class Context {
  currentTime = 0
  sampleRate = 8000
  createGain = node
  createBiquadFilter = node
  createMediaElementSource = node
  createOscillator = node
  createBufferSource = node
  createBuffer(_, size) {
    return { getChannelData: () => new Float32Array(size) }
  }
  resume() {}
  suspend() {}
}
class Player {
  constructor(url) {
    this.src = url
  }
  async play() {
    this.paused = false
  }
  pause() {
    this.paused = true
  }
}
globalThis.AudioContext = Context
globalThis.Audio = Player
globalThis.window = { AudioContext: Context }
globalThis.document = { getElementById: () => null }
const manifest = (files) => async (path) => {
  assert.equal(path, './trilha_manifest.json')
  return { ok: true, json: async () => files }
}
globalThis.fetch = manifest([
  ...names,
  '01 fora.mp3',
  '35 fora.mp3',
  '04/../invalid.mp3',
])
const audio = new AudioEngine()
assert.equal(audio.ready, null)
assert.equal(await audio.unlock(), true)
assert.equal(Object.keys(audio.files).length, 33)
await audio.unlock()
clearInterval(audio.timer)
for (const [scene, prefixes] of Object.entries({
  intro: [2],
  menu: [3],
  inspect: [5],
  day: [4],
  kill: [6],
  night: [7, 7, 11, 11, 21, 21, 26],
  pale: [5],
  agents: [9],
  cult: [19],
  guard: [20],
  end0: [8],
  end1: [10],
  end2: [12],
  end3: [27],
  end4: [23],
  killer: [28],
  death: [30],
  credits: [32],
})) {
  for (const [index, id] of prefixes.entries()) {
    audio.setScene(scene, index + 1)
    assert.equal(
      audio.song.src,
      './trilha/' + encodeURIComponent(names[id - 2])
    )
  }
}
audio.setDoorClosed(true)
assert.equal(audio.filter.frequency.value, 680)
audio.setParanoia(1)
assert.ok(audio.song.playbackRate < 1)
for (const effect of [
  'knock',
  'shot',
  'flash',
  'click',
  'pulse',
  'beep',
  'static',
])
  audio.playSfx(effect)
audio.song.onerror()
assert.equal(audio.song, null)
globalThis.fetch = async () => ({ ok: false })
assert.equal(await new AudioEngine().initManifest(), false)
const calls = []
globalThis.fetch = async (url) => {
  calls.push(url)
  return {
    ok: true,
    json: async () =>
      url.includes('_')
        ? ['01 ignorar.mp3']
        : ['16 — reserva.mp3', '24 ： noite.mp3'],
  }
}
const alt = new AudioEngine()
await Promise.all([alt.unlock(), alt.initManifest()])
clearInterval(alt.timer)
assert.deepEqual(calls, ['./trilha_manifest.json', './trilha/manifest.json'])
alt.setScene('day')
assert.ok(alt.song.src.includes('16%20'))
alt.setScene('pale')
assert.ok(alt.song.src.includes('24%20'))
globalThis.fetch = manifest(names)
const manual = new AudioEngine()
manual.loadLocalFolder([{ name: '03 escolha.ogg' }])
await manual.initManifest()
assert.deepEqual(manual.mapping().menu, ['03 escolha.ogg'])
if (process.argv.includes('--local')) {
  const titles = JSON.parse(await readFile('trilha_manifest.json', 'utf8'))
  globalThis.fetch = manifest(titles)
  const actual = new AudioEngine()
  await actual.initManifest()
  assert.equal(Object.keys(actual.files).length, 33)
  for (const { src } of Object.values(actual.files))
    await access(decodeURIComponent(src))
  console.log('Manifesto local e 33 caminhos conferidos.')
}
console.log(
  'Áudio simulado: cenas, efeitos, filtro, falha de mídia e seleção manual.'
)
