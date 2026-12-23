import {
  GameEngine,
  tests,
  clues,
  dailyClues,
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
let room = rooms[0],
  peek = false,
  victim = null,
  question = null
let menu = true,
  timer
$('sound').onclose = () => {
  const s = game.getState()
  audio.setScene(
    menu
      ? 'menu'
      : s.phase === 'Final'
      ? !$('credits').open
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
function occupants(s) {
  const group = home(s)
  return (
    '<p>' +
    (group.map((p) => p.name + ' (' + p.room + ')').join(' · ') ||
      'A casa está vazia.') +
    '</p>'
  )
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let typing
function typeDialogue() {
  clearInterval(typing)
  const quote = $('panel').querySelector('blockquote:last-of-type')
  if (!quote || reduced.matches) return
  const text = quote.textContent
  quote.setAttribute('aria-label', text)
  const spoken = document.createElement('span'),
    rest = document.createElement('span')
  rest.style.visibility = 'hidden'
  rest.textContent = text
  quote.replaceChildren(spoken, rest)
  let index = 0
  const complete = () => {
    clearInterval(typing)
    quote.textContent = text
    quote.onclick = null
  }
  quote.onclick = complete
  typing = setInterval(() => {
    if (index % 8 === 0 && !document.hidden) audio.playSfx('beep')
    index += 1
    spoken.textContent = text.slice(0, index)
    rest.textContent = text.slice(index)
    if (index >= text.length) complete()
  }, 21)
}

function render(action = '') {
  const s = game.getState(),
    phase = menu ? 'Menu' : victim ? 'Morte' : s.phase
  $('inspectFooter').hidden = menu
  $('menuHeader').hidden = phase === 'Final'
  $('menuHeader').dataset.key = phase === 'Final' ? '' : 'menu'
  $('audioHeader').dataset.key = menu ? '' : 'audio'
  $('inspectFooter').dataset.key = menu ? '' : 'inspect'
  const p =
    victim ||
    (phase === 'Noite'
      ? visitor(s)
      : phase === 'Dia'
      ? s.people[s.choice]
      : null)
  const i = phase === 'Dia' && p ? s.test : null
  const mode = menu
    ? 'menu'
    : phase === 'Noite'
    ? peek
      ? 'peephole'
      : 'door'
    : phase === 'Manhã'
    ? 'tv'
    : phase === 'Final'
    ? 'ending'
    : victim
    ? 'death'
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
  if (phase === 'Dia' && p) room = p.room
  $('meter').textContent = menu
    ? ''
    : `Dia ${s.day}/7 · ${phase} · Energia ${s.energy} · Acordes ${s.signal}/5`
  document.body.dataset.mode = mode
  if (menu) {
    html =
      '<h1>Vigília <br><em>Solar</em></h1>' +
      primary('new', 'Iniciar vigília') +
      btn('continue', 'Continuar', '', !s) +
      btn('audio', 'Pasta de trilha')
  } else if (victim) {
    html =
      '<h2>' +
      victim.name +
      '</h2><blockquote>' +
      s.log[0] +
      '</blockquote>' +
      primary('dismiss', 'Baixar a arma')
  } else if (phase === 'Manhã') {
    html =
      '<h2>TV de emergência</h2><blockquote>“' +
      notes[s.day - 1] +
      '”</blockquote><b>' +
      dailyClues[s.day - 1] +
      '.</b><p>O calor também altera exames humanos. Compare pistas antes de agir.</p>' +
      occupants(s) +
      primary('start', 'Entrar na casa')
  } else if (phase === 'Dia' && p) {
    const d = dialogue(p)
    html =
      '<h2>' +
      p.name +
      ' · ' +
      p.room +
      '</h2><div class="row">' +
      d.questions.map((t, j) => btn('talk', t, j, question === j)).join('') +
      '</div>' +
      '<blockquote>“' +
      (question == null ? d.intro : d.replies[question]) +
      '”</blockquote>' +
      '<p>Exame · 1 energia. Releitura gratuita.</p><div class="grid">' +
      tests
        .map((name, j) =>
          btn(
            'test',
            (j === 5 ? 'Câmera de aura' : name) +
              (p.seen.includes(j) ? (p.signals[j] ? ' !' : ' ✓') : ''),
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
    const group = home(s)
    const residents = group.filter((a) => a.room === room)
    html =
      '<h2>' +
      room +
      '</h2><div class="grid">' +
      rooms
        .map((r, j) =>
          btn(
            'room',
            r + ' · ' + group.filter((a) => a.room === r).length,
            j,
            r === room
          )
        )
        .join('') +
      '</div>' +
      '<p>Reúna dois moradores para enviar cinco acordes de resgate, um por dia.</p>' +
      (residents.length
        ? '<div class="row">' +
          residents
            .map((a) => btn('pick', 'Falar com ' + a.name, a.id))
            .join('') +
          '</div>'
        : '<p>Ninguém aqui.</p>') +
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
  } else if (phase === 'Noite' && !peek) {
    html = '<h2>TOC. TOC. TOC.</h2>' + primary('peek', 'Olhar pelo olho mágico')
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
          btn('no', 'Mandar embora') +
          '</div>')
  } else if (phase === 'Madrugada') {
    html =
      '<h2>Madrugada</h2><p>' +
      s.news +
      '</p>' +
      occupants(s) +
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
      btn('report', 'Relatório e créditos') +
      primary('menu', 'Tela inicial')
    $('report').innerHTML =
      table(
        s.people
          .filter((a) => a.status !== 'ausente')
          .map((a) => [a.name, a.v ? 'Visitante' : 'Humano', a.status])
      ) + s.log.map((line) => '<p>' + line + '</p>').join('')
  }
  if (!menu && !victim && phase === 'Dia' && !p && s.log.length)
    html +=
      '<details><summary>' +
      s.log[0] +
      '</summary>' +
      s.log.map((line) => '<p>' + line + '</p>').join('') +
      '</details>'
  document.querySelector('main > [data-key=save]')?.remove()
  $('panel').innerHTML =
    html + (game.storageError ? '<p>Falha ao salvar. Exporte o JSON.</p>' : '')
  typeDialogue()
  document.body.classList.toggle('speaking', !!p && mode !== 'door')
  if (!reduced.matches && (mode === 'door' || action === 'kill')) {
    $('frame').animate(
      [0, -6, 4, -4, 2, 0].map((x) => ({
        transform: 'translate(' + x + 'px,' + Math.abs(x) + 'px)',
      })),
      {
        duration: action === 'kill' ? 310 : 185,
        iterations: action === 'kill' ? 1 : 2,
      }
    )
  }
  const paranoia = menu ? 0 : Math.min(1, (s.day - 1 + s.errors) / 7)
  view.renderPortrait(mode === 'door' ? null : p || null, {
    mode,
    zoomTarget: i,
    paranoia,
    room: p?.room || room,
    end: s?.end,
    day: s?.day || 1,
  })
  $('panel').scrollTop = 0
  const flask = $('panel').querySelector('[data-key=save]')
  if (flask) {
    flask.title = 'Beber Kombucha e salvar'
    document.querySelector('main').append(flask)
  }
  $('frame').classList.toggle('photo', mode === 'aura')
  clearTimeout(timer)
  audio.setDoorClosed(phase === 'Noite')
  audio.setParanoia(paranoia)
  audio.setScene(scene, s?.day || 1)
  if (action === 'kill') {
    audio.playSfx('shot')
    if (!reduced.matches) view.triggerAuraFlash()
    audio.setScene('kill', s.day)
    timer = setTimeout(() => audio.setScene(scene, s.day), 2400)
  }
  if (phase === 'Manhã') {
    audio.playSfx('static')
    audio.playSfx('beep')
  }
  if (action === 'tune') audio.playSfx('beep')
  if (action === 'peek') animate($('frame'), 'reveal')
  if (mode === 'door') {
    animate($('panel'), 'stamp')
    audio.playSfx('knock')
  }
  if (action === 'test') {
    animate($('frame'), i === 5 ? 'flip' : 'reveal')
    if (i !== 5 && !reduced.matches)
      $('screen').animate(
        [{ transform: 'scale(.77)' }, { transform: 'scale(1)' }],
        { duration: 470, easing: 'ease-out' }
      )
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
      $('credits').showModal()
      audio.setScene('credits', game.getState().day)
      animate($('report'), 'flip')
      return
    }
    audio.playSfx('click')
    if (k !== 'ask') peek = k === 'peek'
    if (k !== 'test') question = null
    if (k === 'room') room = rooms[n]
    else if (k === 'talk') question = n
    else if (k === 'peek') peek = true
    else if (k === 'dismiss') victim = null
    else if (k === 'menu') {
      menu = true
      victim = null
    } else if (['new', 'continue', 'seed', 'manual'].includes(k)) {
      if (k === 'seed' && !$('seed').reportValidity()) return
      if (k === 'manual' && !game.loadSave(true))
        return error('Nenhum registro manual disponível.')
      if (k === 'new' || k === 'seed')
        game.newGame(k === 'seed' ? Number($('seed').value) : undefined)
      $('inspector').close()
      menu = false
      victim = null
      room = rooms[0]
    } else {
      if (k === 'kill') victim = game.getState().people[game.getState().choice]
      game.act(k, n)
    }
    render(k)
    if (k !== 'ask') window.scrollTo(0, 0)
  } catch (err) {
    error(err.message)
  }
})
$('volume').oninput = (e) => audio.setVolume(e.target.value / 100)
$('files').onchange = $('folder').onchange = (e) => {
  showTracks(audio.loadLocalFolder(e.target.files))
}
function showTracks(map) {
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
    victim = null
    peek = false
    room = rooms[0]
    question = null
    $('inspector').close()
    render()
  } catch {
    error('Arquivo de partida inválido.')
  }
  e.target.value = ''
}
$('credits').onclose = () =>
  audio.setScene('end' + game.getState().end, game.getState().day)
audio.ready?.then(() => showTracks(audio.mapping()))
document.addEventListener('keydown', (e) => {
  if (e.key !== 'F2' || e.repeat) return
  e.preventDefault()
  if ($('inspector').open) $('inspector').close()
  else if (!document.querySelector('dialog[open]')) inspect()
})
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
