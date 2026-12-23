import {
  GameEngine,
  tests,
  clues,
  notes,
  endings,
  rooms,
  home,
  visitor,
  doorScene,
  dialogue,
  reading,
} from './stateMachine.js'
import { AudioEngine } from './audioManager.js'
import { DitherRenderer } from './webglDither.js'

const game = new GameEngine(),
  audio = new AudioEngine(),
  view = new DitherRenderer()
const $ = (id) => document.getElementById(id)
const btn = (key, text, n = '', disabled = false, style = '') =>
  `<button data-key="${key}" data-n="${n}" class="${style}" ${
    disabled ? 'disabled' : ''
  }>${text}</button>`
const primary = (k, t) => btn(k, t, '', false, 'primary')
const table = (rows) =>
  '<table>' +
  rows
    .map(
      (row) => '<tr>' + row.map((x) => '<td>' + x + '</td>').join('') + '</tr>'
    )
    .join('') +
  '</table>'
const scenes = {
  menu: 'Menu',
  day: 'Casa',
  night: 'Porta',
  kill: 'Eliminação',
  pale: 'Aparição',
  agents: 'Agentes',
  cult: 'Coro',
  guard: 'Patrulha',
  credits: 'Relatório',
}
endings.forEach(([title], i) => (scenes['end' + i] = title))
for (const [key, title] of Object.entries(scenes))
  $('scene').add(new Option(title, key))
let menu = true,
  timer
$('sound').onclose = () => {
  const s = game.getState()
  audio.setScene(
    menu
      ? 'menu'
      : s.phase === 'Final'
      ? $('report').hidden
        ? 'end' + s.end
        : 'credits'
      : s.phase === 'Noite'
      ? doorScene(visitor(s))
      : 'day',
    s?.day || 1
  )
}
game.loadSave()
view.init($('screen'))
audio.setVolume(0.6)
function animate(el, name) {
  el.classList.remove('reveal', 'flip', 'stamp')
  void el.offsetWidth
  el.classList.add(name)
}
function house(s) {
  const group = home(s)
  return rooms.map((room) => [
    room,
    group
      .filter((p) => p.room === room)
      .map((p) => (s.phase === 'Dia' ? btn('pick', p.name, p.id) : p.name))
      .join(' ') || '—',
  ])
}
function render(action = '') {
  const s = game.getState(),
    phase = menu ? 'Menu' : s.phase
  $('inspectFooter').hidden = menu
  $('inspectFooter').dataset.key = menu ? '' : 'inspect'
  const p =
    phase === 'Noite' ? visitor(s) : phase === 'Dia' ? s.people[s.choice] : null
  const i = phase === 'Dia' && p ? s.test : null
  const mode = menu
    ? 'menu'
    : phase === 'Noite'
    ? 'peephole'
    : i === 5
    ? 'aura'
    : i != null
    ? 'inspect'
    : 'house'
  let html = '',
    scene = menu
      ? 'menu'
      : phase === 'Noite'
      ? doorScene(p)
      : phase === 'Final'
      ? 'end' + s.end
      : 'day'
  $('meter').textContent = menu
    ? ''
    : `Dia ${s.day}/7 · ${phase} · Energia ${s.energy} · Acordes ${s.signal}/5`
  $('caption').textContent = menu ? 'Serra do Vidro' : p?.name || phase
  if (menu) {
    html =
      '<h1>Vigília <br><em>Solar</em></h1><p>Sete noites até o resgate. Cinco acordes para guiar a equipe. E alguém do outro lado da porta que já sabe a sua voz.</p>' +
      primary('new', 'Novo jogo') +
      btn('continue', s ? 'Continuar · Dia ' + s.day : 'Continuar', '', !s) +
      btn('inspect', 'Inspetor de estados')
  } else if (phase === 'Manhã') {
    html =
      '<h2>Rádio de emergência</h2><blockquote>“' +
      notes[s.day - 1] +
      '”</blockquote><b>' +
      clues[(s.day - 1) % 6] +
      '.</b><p>O calor também altera exames humanos. Compare pistas antes de agir.</p>' +
      table(house(s)) +
      primary('start', 'Entrar na casa')
  } else if (phase === 'Dia' && p) {
    html =
      '<h2>' +
      p.name +
      ' · ' +
      p.room +
      '</h2><p>Cada exame novo custa 1 de energia. Releituras são gratuitas.</p><div class="grid">' +
      tests
        .map((name, j) =>
          btn(
            'test',
            name + (p.seen.includes(j) ? (p.signals[j] ? ' !' : ' ✓') : ''),
            j,
            !s.energy && !p.seen.includes(j),
            j === i ? 'primary' : ''
          )
        )
        .join('') +
      '</div>' +
      (i != null
        ? '<p><b>' +
          (p.signals[i] ? clues[i] : 'Leitura normal') +
          '.</b></p><blockquote>“' +
          reading(p, i) +
          '”</blockquote>'
        : '<p>Escolha uma leitura.</p>') +
      '<div class="row">' +
      btn('keep', 'Manter na casa') +
      btn('out', 'Expulsar') +
      btn('kill', 'Eliminar', '', false, 'danger') +
      '</div>' +
      btn('door', 'Encerrar o dia / Ir para a porta')
  } else if (phase === 'Dia') {
    html =
      '<h2>A casa</h2><p>Selecione um morador para examinar. Para chamar o resgate, reúna dois moradores e envie cinco acordes, um por dia.</p>' +
      table(house(s)) +
      btn(
        'tune',
        s.signal >= 5
          ? 'Frequência completa'
          : s.tuned === s.day
          ? 'Acorde transmitido'
          : 'Transmitir acorde · 1 energia',
        '',
        !s.energy || s.tuned === s.day || home(s).length < 2 || s.signal >= 5
      ) +
      (s.cat
        ? btn(
            'feed',
            s.shield ? 'Gato de vigia' : 'Alimentar gato · Ração ' + s.food,
            '',
            s.shield || !s.food
          )
        : '') +
      btn('save', 'Salvar · Kombucha ' + s.stock, '', !s.stock) +
      primary('door', 'Encerrar o dia / Ir para a porta')
  } else if (phase === 'Noite') {
    const d = dialogue(p)
    html =
      '<h2>' +
      p.name +
      '</h2><blockquote>“' +
      d.intro +
      '”</blockquote>' +
      d.questions.map((t, j) => btn('ask', t, j, s.talk === j)).join('') +
      (s.talk == null
        ? '<p>Interrogue antes de abrir.</p>'
        : '<blockquote>“' +
          d.replies[s.talk] +
          '”</blockquote><div class="row">' +
          primary('yes', 'Abrir a porta') +
          btn('no', 'Recusar entrada') +
          '</div>')
  } else if (phase === 'Madrugada') {
    html =
      '<h2>Madrugada</h2><p>' +
      s.news +
      '</p>' +
      table(house(s)) +
      primary(
        'next',
        s.result === null ? 'Ouvir próximo boletim' : 'Conhecer desfecho'
      )
  } else {
    html =
      '<h2>' +
      endings[s.end][0] +
      '</h2><blockquote>' +
      endings[s.end][1] +
      '</blockquote>' +
      btn('report', 'Relatório forense') +
      '<div id="report" hidden>' +
      table(
        s.people
          .filter((a) => a.status !== 'ausente')
          .map((a) => [a.name, a.v ? 'Visitante' : 'Humano', a.status])
      ) +
      '<p>Deborah Silvério · httpsdebs</p></div>' +
      primary('menu', 'Tela inicial')
  }
  if (!menu && s.log.length)
    html +=
      '<details><summary>' +
      s.log[0] +
      '</summary>' +
      s.log.map((line) => '<p>' + line + '</p>').join('') +
      '</details>'
  $('panel').innerHTML =
    html + (game.storageError ? '<p>Falha ao salvar. Exporte o JSON.</p>' : '')
  const paranoia = menu ? 0 : Math.min(1, (s.day - 1 + s.errors) / 7)
  view.renderPortrait(p || null, { mode, zoomTarget: i, paranoia })
  $('frame').classList.toggle('photo', mode === 'aura')
  clearTimeout(timer)
  audio.setDoorClosed(phase === 'Noite')
  audio.setParanoia(paranoia)
  audio.setScene(scene, s?.day || 1)
  if (action === 'kill') {
    audio.setScene('kill', s.day)
    timer = setTimeout(() => audio.setScene(scene, s.day), 2400)
  }
  if (phase === 'Manhã') audio.playSfx('static')
  if (phase === 'Noite' && action !== 'ask') {
    animate($('frame'), 'reveal')
    animate($('panel'), 'stamp')
    audio.playSfx('knock')
  }
  if (action === 'test') {
    animate($('frame'), i === 5 ? 'flip' : 'reveal')
    if (i === 5) {
      view.triggerAuraFlash()
      audio.playSfx('flash')
    }
  }
  if (['out', 'keep', 'kill', 'yes', 'no'].includes(action))
    animate($('panel'), 'stamp')
}
function inspect() {
  const s = game.getState()
  $('seed').value = s?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]
  $('stats').innerHTML =
    '<p>' +
    (s
      ? 'Semente ' + s.seed + ' · RNG ' + s.rng + ' · ' + s.phase
      : 'Partida ainda não iniciada') +
    '</p><p>Manhã → Dia → Noite → Madrugada<br>↑____________________↵ ou Final<br>Dia → Julgamento</p><p>Visitante por sorteio após Nilo · 38%</p>' +
    table([
      ['Sinal', 'Humano', 'Visitante'],
      ...tests.map((t) => [t, '13%', '75%']),
    ])
  $('inspector').querySelector('[data-key=export]').disabled = !s
  $('inspector').querySelector('output').textContent = ''
  $('inspector').showModal()
}
function error(message) {
  const out = document.querySelector('dialog[open] output')
  if (out) out.textContent = message
  else alert(message)
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const k = b.dataset.key,
    n = b.dataset.n ? Number(b.dataset.n) : undefined
  try {
    if (k === 'close') return b.closest('dialog').close()
    if (k === 'inspect') return inspect()
    if (k === 'export') {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([game.exportForensicJSON()], { type: 'application/json' })
      )
      a.download = 'vigilia.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      return
    }
    audio.unlock().catch(() => {})
    if (k === 'audio') return $('sound').showModal()
    if (k === 'mute') {
      b.textContent = audio.toggleMute() ? 'Ativar som' : 'Silenciar'
      return
    }
    if (k === 'preview') {
      audio.setScene($('scene').value, game.getState()?.day || 1)
      return error('Prévia · ' + scenes[$('scene').value])
    }
    if (k === 'video' || k === 'remove') {
      const id = $('link').value.trim()
      if (k === 'video' && !id) return error('Informe um link ou ID.')
      return error(
        audio.setYoutubeTrack($('scene').value, k === 'remove' ? '' : id)
          ? k === 'remove'
            ? 'Vínculo removido.'
            : 'Vídeo vinculado.'
          : 'Endereço inválido.'
      )
    }
    if (k === 'report') {
      clearTimeout(timer)
      $('report').hidden = !$('report').hidden
      audio.setScene(
        $('report').hidden ? 'end' + game.getState().end : 'credits',
        game.getState().day
      )
      if (!$('report').hidden) animate($('report'), 'flip')
      return
    }
    audio.playSfx('click')
    if (k === 'menu') menu = true
    else if (['new', 'continue', 'seed', 'manual'].includes(k)) {
      if (k === 'seed' && !$('seed').reportValidity()) return
      if (k === 'manual' && !game.loadSave(true))
        return error('Nenhum registro manual disponível.')
      if (k === 'new' || k === 'seed')
        game.newGame(k === 'seed' ? Number($('seed').value) : undefined)
      $('inspector').close()
      menu = false
    } else game.act(k, n)
    render(k)
    if (k !== 'ask') window.scrollTo(0, 0)
  } catch (err) {
    error(err.message)
  }
})
$('volume').oninput = (e) => audio.setVolume(e.target.value / 100)
$('files').onchange = $('folder').onchange = (e) => {
  const map = audio.loadLocalFolder(e.target.files)
  $('tracks').replaceChildren()
  for (const [key, list] of Object.entries(map)) {
    const row = document.createElement('div')
    row.textContent = scenes[key] + ' · ' + (list.join(', ') || 'Sintetizado')
    $('tracks').append(row)
  }
}
$('import').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  try {
    game.importForensicJSON(await file.text())
    menu = false
    $('inspector').close()
    render()
  } catch {
    error('Arquivo de partida inválido.')
  }
  e.target.value = ''
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    view.pause()
    audio.pause()
  } else {
    view.resume()
    audio.resume()
  }
})
render()
