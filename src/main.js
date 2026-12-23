import {
  GameEngine,
  tests,
  finding,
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
  intro: 'Boletim',
  inspect: 'Exames',
  killer: 'Confronto',
  death: 'Morte',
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
let activeScene = 'menu',
  initialized = false
function sceneForDoor(p) {
  const id = doorScene(p)
  return (
    {
      special_pale_visitor: 'pale',
      special_fema: 'agents',
      special_cult: 'cult',
      special_vigilante: 'guard',
      night_peephole: 'night',
    }[id] || id
  )
}
$('sound').onclose = () =>
  audio.setScene(activeScene, game.getState()?.day || 1)
function unlockAudio() {
  audio.unlock().catch(() => {})
  if (initialized) return
  initialized = true
  audio.ready?.then(() => showTracks(audio.mapping()))
}
game.loadSave()
view.init($('screen'))
function aim(event) {
  if (
    event.isPrimary === false ||
    event.target.closest('button,dialog,summary,input,select') ||
    document.querySelector('dialog[open]')
  )
    return
  const bounds = $('screen').getBoundingClientRect()
  view.point(
    (event.clientX - bounds.left) / Math.max(1, bounds.width),
    (event.clientY - bounds.top) / Math.max(1, bounds.height)
  )
}
for (const type of ['pointerdown', 'pointermove'])
  document.addEventListener(type, aim, { passive: true })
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
      ? sceneForDoor(p)
      : phase === 'Final'
      ? 'end' + s.end
      : phase === 'Manhã'
      ? 'intro'
      : victim
      ? 'death'
      : i != null
      ? 'inspect'
      : 'day'
  activeScene = scene
  if (phase === 'Dia' && p) room = p.room
  $('meter').textContent = menu
    ? ''
    : `DIA ${s.day}/7 · ${phase.toUpperCase()} · Energia ${'●'.repeat(
        s.energy
      )}${'○'.repeat(Math.max(0, 4 - s.energy))} · Abrigados ${home(s).length}`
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
      '<h2>' +
      dailyClues[s.day - 1] +
      '</h2><blockquote>“' +
      notes[s.day - 1] +
      '”</blockquote><p>O calor também altera exames humanos. Compare pistas antes de agir.</p>' +
      occupants(s) +
      s.verdicts
        .filter((v) => v.day === s.day - 1)
        .map(
          (v) =>
            '<p>' +
            v.name +
            (v.visitor
              ? ' · Espasmos confirmados. Visitante.'
              : ' · Três sacos mortuários. Humano inocente.') +
            '</p>'
        )
        .join('') +
      primary('start', 'Entrar na casa')
  } else if (phase === 'Dia' && p) {
    const d = dialogue(p, true)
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
            (j === 2 ? 'Olhar mãos / unhas' : name) +
              (p.seen.includes(j) ? ' ✓' : ''),
            j,
            !s.energy && !p.seen.includes(j),
            j === i ? 'primary' : ''
          )
        )
        .join('') +
      '</div>' +
      (i != null
        ? '<p><b>' +
          finding(p, i) +
          '</b></p><blockquote>“' +
          reading(p, i) +
          '”</blockquote>'
        : '<p>Escolha uma leitura.</p>') +
      '<div class="row">' +
      btn('keep', 'Manter na casa') +
      btn('out', 'Expulsar') +
      btn('kill', 'Eliminar', '', false, 'danger') +
      '</div>' +
      btn('door', 'Trancar portas / Anoitecer')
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
      '<p>Café e Kombucha na cozinha. Ração no corredor. Compare os sinais antes de decidir.</p>' +
      (residents.length
        ? '<div class="row">' +
          residents
            .map((a) => btn('pick', 'Falar com ' + a.name, a.id))
            .join('') +
          '</div>'
        : '<p>Ninguém aqui.</p>') +
      (room === 'Cozinha'
        ? btn(
            'coffee',
            s.coffee ? 'Café · +1 energia' : 'Café consumido',
            '',
            !s.coffee || s.energy >= 4
          ) + btn('save', 'Salvar · Kombucha ' + s.stock, '', !s.stock)
        : '') +
      (room === 'Corredor' && s.cat
        ? btn(
            'feed',
            s.shield ? 'Gato de vigia' : 'Ração · ' + s.food,
            '',
            s.shield || !s.food
          )
        : '') +
      primary('door', 'Trancar portas / Anoitecer')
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
      d.questions
        .map((t, j) => btn('ask', t, j, s.asked.includes(j)))
        .join('') +
      (s.talk == null
        ? ''
        : '<blockquote>“' + d.replies[s.talk] + '”</blockquote>') +
      (scene === 'guard' && s.asked.length === 2
        ? '<p>O Vigilante ilumina seus olhos, mãos e dentes. ' +
          (s.errors >= 2
            ? 'Ele encontra o sangue. A arma continua apontada.'
            : 'Ele baixa a lanterna.') +
          '</p>'
        : '') +
      (s.asked.length < 2
        ? '<p>Faça as duas perguntas antes de decidir.</p>'
        : '<div class="row">' +
          primary(
            'yes',
            scene === 'agents' && home(s).length
              ? 'Abrir a porta · Entregar ' + home(s)[0].name
              : 'Abrir a porta'
          ) +
          btn('no', 'Recusar entrada') +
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
  document.querySelectorAll('main > .supply').forEach((el) => el.remove())
  $('panel').innerHTML =
    html + (game.storageError ? '<p>Falha ao salvar. Exporte o JSON.</p>' : '')
  typeDialogue()
  document.body.classList.toggle('speaking', !!p && mode !== 'door')
  if (!reduced.matches && (mode === 'door' || action === 'kill')) {
    view.triggerKnockShake(action === 'kill')
  }
  const paranoia = menu ? 0 : Math.min(1, (s.day - 1 + s.errors) / 7)
  view.renderPortrait(mode === 'door' ? null : p || null, {
    mode,
    zoomTarget: i,
    paranoia,
    room: p?.room || room,
    cat: s?.cat,
    end: s?.end,
    day: s?.day || 1,
  })
  $('panel').scrollTop = 0
  for (const k of ['save', 'coffee', 'feed']) {
    const item = $('panel').querySelector('[data-key=' + k + ']')
    if (item) {
      item.classList.add('supply')
      document.querySelector('main').append(item)
    }
  }
  $('frame').classList.remove('back')
  $('turnPhoto').setAttribute('aria-pressed', 'false')
  $('turnPhoto').textContent = 'Virar fotografia'
  $('annotation').textContent =
    mode === 'aura' ? p.name + ' · Dia ' + s.day + ' — ' + finding(p, 5) : ''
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
  if (['coffee', 'save', 'feed'].includes(action)) audio.playSfx('beep')
  if (action === 'peek') animate($('frame'), 'reveal')
  if (mode === 'door') {
    animate($('panel'), 'stamp')
    audio.playSfx('knock')
  }
  if (action === 'test') {
    $('frame').classList.remove('reveal', 'flip')
    if (i !== 5) audio.playSfx('snap')
    if (i === 5) {
      animate($('frame'), 'flip')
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
    '</p><p>Manhã → Dia → Noite → Madrugada<br>↑____________________↵ ou Final<br>Noite → Desfecho especial</p><p>Civil sorteado · 38% de chance de ser Visitante. Cada sinal elegível tem 75% de chance antes da garantia de ao menos um sinal. Nos humanos, as condições pessoais podem confundir a leitura.</p>' +
    table([
      ['Região', 'Possível confusão', 'Elegível'],
      ...tests.map((t, j) => [
        t,
        ['Dentadura', 'Cansaço', 'Graxa', 'Atrito', 'Poeira', 'Granulação'][j],
        '75%',
      ]),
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
    unlockAudio()
    if (k === 'flip') {
      $('frame').classList.remove('flip')
      const back = $('frame').classList.toggle('back')
      b.setAttribute('aria-pressed', String(back))
      b.textContent = back ? 'Ver fotografia' : 'Virar fotografia'
      audio.playSfx('click')
      return
    }
    if (k === 'audio') return $('sound').showModal()
    if (k === 'mute' || k === 'muteHUD') {
      const muted = audio.toggleMute()
      $('muteHUD').textContent = muted ? 'Som: OFF' : 'Som: ON'
      document.querySelector('[data-key=mute]').textContent = muted
        ? 'Ativar som'
        : 'Silenciar'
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
    unlockAudio()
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
