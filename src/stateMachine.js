import rules from './rules.js'

const { meta, inspection_tools: tools, rng_civilian_pool: pool } = rules
const tests = tools.map((t) => t.label)
const clues = tools.map((t) => t.visitor_clues.join(' '))
const notes = rules.daily_broadcasts.map((b) => b.anchor_text)
export const dailyClues = rules.daily_broadcasts.map((b) => b.headline)
const endings = rules.endings.map((e) => [e.title, e.epilogue])
const rooms = ['Sala', 'Cozinha', 'Corredor', 'Porão']
const jobs = [
  'Mecânico',
  'Enfermeira',
  'Avó',
  'Entregador',
  'Professora',
  'Produtor de kombucha',
]
const aliases = [
  ['Mateus', 'Rafael', 'Vicente'],
  ['Nádia', 'Lúcia', 'Vera'],
  ['Dona Neide', 'Dona Marta', 'Dona Inês'],
  ['Rui', 'João', 'Davi'],
  ['Maíra', 'Silvia', 'Ana'],
  ['Seu Bento', 'Seu Rui', 'Seu Afonso'],
]
const cast = {
  0: {
    name: 'Iara',
    room: 'Sala',
    role: 'Moradora',
    house_dialogue: 'Fiquei de guarda desde o amanhecer. Pode começar por mim.',
    appearance: { face: 'oval', hair: 'long', coat: 'sweater' },
  },
  13: {
    name: 'O Pregador',
    room: 'Porão',
    role: 'Pregador',
    appearance: { face: 'long', hair: 'short', coat: 'trench', beard: true },
    door_knock: 'O solo já se abriu. Por que esta casa continua fechada?',
    door_dialogues: [
      {
        player: 'Quem vem com você?',
        npc:
          'A próxima humanidade. Você chama de Visitantes os seus herdeiros.',
      },
      {
        player: 'O que pretende aqui?',
        npc: 'Sair do sol. E ensinar vocês a acolher quem vem da terra.',
      },
    ],
  },
}
for (const p of rules.scripted_encounters) cast[p.night * 3 - 2] = p

function fresh(seed) {
  const s = {
    seed,
    rng: seed,
    day: 1,
    phase: 'Manhã',
    energy: meta.base_daily_energy,
    coffee: true,
    bonus: 0,
    asked: [],
    people: [],
    queue: [],
    log: [],
    moves: [],
    shield: false,
    stock: 2,
    errors: 0,
    verdicts: [],
    food: 2,
    cat: false,
  }
  function random() {
    s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0
    return s.rng / 4294967296
  }
  let deck = []
  const counts = Array(pool.length).fill(0)
  for (let i = 0; i <= meta.total_days * 3; i++) {
    if (!deck.length) deck = pool.map((_, j) => j)
    const job = cast[i]
      ? -1
      : deck.splice(Math.floor(random() * deck.length), 1)[0]
    const person = cast[i] || pool[job]
    const v = job < 0 ? !!person.is_visitor : random() < 0.38
    const possible = person.visitor_symptom_pool || tools.map((t) => t.id)
    const signals = tools.map(
      (t) =>
        person.symptoms?.[t.id] ??
        (v && possible.includes(t.id) && random() < 0.75)
    )
    if (v && !signals.some(Boolean))
      signals[tools.findIndex((t) => t.id === possible[0])] = true
    const variant = tools.map(() => Number(random() < 0.5))
    if (!v && job >= 0 && job < 3) {
      signals[2 - job] = true
      variant[2 - job] = Number(job === 1)
    }
    const repeat = job < 0 ? 0 : counts[job]++
    s.people.push({
      id: i,
      job,
      v,
      signals,
      variant,
      name: repeat ? aliases[job][repeat - 1] : person.name,
      role: person.role || jobs[job],
      appearance: person.appearance,
      brings_cat: !!person.brings_cat,
      is_alpha: !!person.is_alpha,
      is_faction: person.is_faction || false,
      room: person.room || rooms[i % 4],
      status: i ? 'ausente' : 'abrigado',
      seen: [],
      face: Math.floor(random() * 65536),
    })
  }
  return s
}
const home = (s) => s.people.filter((p) => p.status === 'abrigado')
const visitor = (s) => s.people[s.queue[0]]
function prepare(s) {
  s.phase = 'Noite'
  s.talk = null
  s.asked = []
  s.choice = null
  s.test = null
  const start = 1 + 3 * (s.day - 1)
  s.queue = [start, start + 1]
  if ((s.people[start].face & 1) === 1) s.queue.push(start + 2)
}
function act(s, key, n) {
  const p = s.people[n],
    inside = home(s),
    q = visitor(s)
  function finish(i) {
    s.end = i
    s.phase = 'Final'
  }
  function spend(cost) {
    if (s.energy < cost) throw Error('Energia insuficiente')
    s.energy -= cost
  }
  function log(t) {
    s.log.unshift('Dia ' + s.day + ' · ' + t)
  }
  function check(ok) {
    if (!ok) throw Error('Ação inválida')
  }
  if (s.moves.length >= 20000) throw Error('Limite do registro atingido')
  if (s.phase === 'Manhã' && key === 'start') {
    s.phase = 'Dia'
    s.choice = null
  } else if (s.phase === 'Dia') {
    if (key === 'pick' && inside.includes(p)) {
      s.choice = n
      s.test = null
    } else if (key === 'coffee' && s.coffee && s.energy < 4) {
      s.coffee = false
      s.energy += meta.coffee_bonus_energy
      log('Café consumido. Energia +1.')
    } else if (key === 'feed' && s.cat && s.food && !s.shield) {
      s.food--
      s.shield = true
      log('O gato vigia o piso.')
    } else if (key === 'save' && s.stock) {
      s.stock--
      log('Kombucha consumida. Registro manual.')
    } else if (key === 'door') prepare(s)
    else {
      const a = s.people[s.choice]
      check(inside.includes(a))
      if (key === 'test' && Number.isInteger(n) && tests[n]) {
        if (!a.seen.includes(n)) {
          spend(tools[n].energy_cost)
          a.seen.push(n)
        }
        s.test = n
      } else if (['keep', 'out', 'kill'].includes(key)) {
        if (key !== 'keep') a.status = key === 'out' ? 'expulso' : 'eliminado'
        log(
          a.name +
            ' · ' +
            (key === 'kill'
              ? a.v
                ? 'Espasmos involuntários. Era um Visitante.'
                : 'Três sacos mortuários. Era uma pessoa inocente.'
              : a.status)
        )
        if (key === 'kill') {
          s.verdicts.push({ day: s.day, name: a.name, visitor: a.v })
          if (!a.v) s.errors++
        }
        s.choice = null
      } else throw Error('Decisão inválida')
    }
  } else if (s.phase === 'Noite' && q) {
    if (key === 'ask' && [0, 1].includes(n)) {
      s.talk = n
      if (!s.asked.includes(n)) s.asked.push(n)
    } else {
      check(s.asked.length === 2 && ['yes', 'no'].includes(key))
      const open = key === 'yes'
      q.status = open ? 'abrigado' : 'recusado'
      if (q.is_alpha && !inside.length) {
        q.status = 'arrombou a porta'
        finish(2)
      } else if (q.is_faction === 'fema' && open) {
        q.status = 'inspeção'
        if (inside.length) {
          inside[0].status = 'confiscado'
          log(inside[0].name + ' foi levado pela quarentena.')
          if (inside.length === 1) finish(3)
        }
      } else if (q.is_faction === 'vigilante') {
        log(
          'Vistoria do Vigilante · pupilas estáveis, dentes naturais, mãos ' +
            (s.errors ? 'manchadas de sangue.' : 'limpas.')
        )
        q.status = s.errors >= 2 ? 'condenação' : 'vistoria concluída'
        if (s.errors >= 2) finish(4)
      } else if (open) {
        if (q.brings_cat) s.cat = true
        if (!q.v && q.job === 3) s.bonus = 1
        if (!q.v && q.job === 5) s.stock++
      }
      log(q.name + ' · ' + q.status)
      s.queue.shift()
      s.talk = null
      s.asked = []
      if (s.phase === 'Final') s.queue = []
      else if (!s.queue.length) {
        s.phase = 'Madrugada'
        const group = home(s),
          bad = group.filter((a) => a.v),
          good = group.filter((a) => !a.v)
        s.news = 'Nada se moveu no corredor até o amanhecer.'
        if (
          bad.length >= meta.visitor_kill_threshold &&
          good.length &&
          !s.shield
        ) {
          const victim = good.pop()
          victim.status = 'morto'
          s.news = victim.name + ' caiu quando o piso se abriu.'
        } else if (s.shield)
          s.news = 'O gato riscou o assoalho. Nada atravessou.'
        s.shield = false
        log(s.news)
        s.result =
          bad.length > good.length
            ? 2
            : s.day < meta.total_days
            ? null
            : !good.length
            ? 1
            : 0
      }
    }
  } else if (s.phase === 'Madrugada' && key === 'next') {
    if (s.result !== null) finish(s.result)
    else {
      s.day++
      s.phase = 'Manhã'
      s.energy = meta.base_daily_energy + s.bonus
      s.bonus = 0
      s.coffee = true
    }
  } else throw Error('Fase inválida')
  s.moves.push([key, n ?? null])
}
function restore(raw) {
  const { seed, moves, version } = JSON.parse(raw)
  if (
    version !== 2 ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 4294967295 ||
    !Array.isArray(moves) ||
    moves.length > 20000
  )
    throw Error()
  const s = fresh(seed)
  for (const [k, n] of moves) {
    if (typeof k !== 'string' || (n !== null && !Number.isInteger(n)))
      throw Error()
    act(s, k, n)
  }
  return s
}

export { tests, clues, notes, endings, rooms, jobs, home, visitor }

export function doorScene(p) {
  if (p?.is_alpha) return 'special_pale_visitor'
  if (p?.is_faction) return 'special_' + p.is_faction
  return p?.id === 13 ? 'special_cult' : 'night_peephole'
}
const stories = [
  'Desci no fosso da oficina. A graxa não sai das unhas.',
  'Fiquei dois dias sem dormir no posto. Meus olhos ardem.',
  'Uso dentadura. Meu neto guardava a caixa para mim.',
  'A moto fundiu. Guardei uma lata de energético para amanhã.',
  'Na escola, eu anotava os boletins para a turma.',
  'Trouxe uma garrafa de kombucha. Fermentou no escuro.',
]
export function dialogue(p, house = false) {
  const source = cast[p.id] || pool[p.job]
  const story = source.house_dialogue || stories[p.job] || source.door_knock
  const exchanges = [...(source.door_dialogues || [])]
  if (p.is_faction === 'fema')
    exchanges.push({
      player: 'Quantos vão levar?',
      npc: 'Um. O primeiro da lista. Se for o último, a casa será interditada.',
    })
  if (p.is_faction === 'vigilante')
    exchanges.push({
      player: 'O que quer examinar?',
      npc: 'Olhos, mãos e dentes. Agora me explique cada morte nesta casa.',
    })
  if (!exchanges.length)
    exchanges.push(
      { player: 'Onde passou o dia?', npc: story },
      {
        player: 'O que lembra da transmissão?',
        npc: p.v
          ? 'Nada. Só aquele chiado debaixo do chão.'
          : p.job === 4
          ? notes[0]
          : 'O calor passou de 68 graus. Mandaram vedar tudo.',
      }
    )
  return {
    intro: house ? story : source.door_knock,
    questions: exchanges.map((e) => e.player),
    replies: exchanges.map((e) => e.npc),
  }
}
const misleading = [
  'Graxa seca sob as unhas. O cheiro de óleo ainda é forte.',
  'Olhos vermelhos após dois dias sem sono. O foco permanece estável.',
  'Dentes brancos e uniformes. A borda da prótese aparece junto à gengiva.',
]
export function finding(p, i) {
  if (!p.v && p.job >= 0 && p.job < 3 && i === 2 - p.job)
    return misleading[p.job]
  return tools[i][p.signals[i] ? 'visitor_clues' : 'human_clues'][p.variant[i]]
}
export function reading(p, i) {
  return [
    'Posso fechar a boca agora?',
    'Essa luz machuca.',
    'Não tenho água para lavar as mãos.',
    'Está muito quente aqui.',
    'O chiado ainda não passou.',
    'O que apareceu na foto?',
  ][i]
}

function serialize(s) {
  return JSON.stringify({ version: 2, seed: s.seed, moves: s.moves })
}

export class GameEngine {
  state = null
  storageError = false

  newGame(seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
    this.state = fresh(Number(seed) >>> 0)
    this.persist()
    return this.state
  }
  getState() {
    return this.state
  }
  persist() {
    try {
      localStorage.setItem('vigilia.v2.auto', serialize(this.state))
      this.storageError = false
    } catch {
      this.storageError = true
    }
  }
  loadSave(manual = false) {
    try {
      this.state = restore(
        localStorage.getItem(manual ? 'vigilia.v2.manual' : 'vigilia.v2.auto')
      )
      return true
    } catch {
      return false
    }
  }
  act(key, n) {
    if (key === 'save') return this.saveWithKombucha()
    if (n != null && !Number.isInteger(n)) throw Error('Índice inválido')
    act(this.state, key, n)
    this.persist()
    return this.state
  }
  saveWithKombucha() {
    const copy = structuredClone(this.state)
    act(copy, 'save')
    localStorage.setItem('vigilia.v2.manual', serialize(copy))
    this.state = copy
    this.persist()
    return copy
  }
  inspectResident(residentId, toolId) {
    const i =
      typeof toolId === 'string'
        ? tools.findIndex(
            (t, j) =>
              t.id === toolId ||
              tests[j] === toolId ||
              tests[j].replace('OLHAR ', '') === toolId
          )
        : toolId
    if (!tests[i] || !Number.isInteger(i)) throw Error('Exame inválido')
    if (this.state.choice !== residentId) this.act('pick', residentId)
    return this.act('test', i)
  }
  decideResident(residentId, action) {
    if (this.state.choice !== residentId) this.act('pick', residentId)
    return this.act({ expel: 'out', eliminate: 'kill' }[action] ?? action)
  }
  advanceToNight() {
    return this.act('door')
  }
  chooseDoorDialogue(optionIndex) {
    return this.act('ask', optionIndex)
  }
  decideDoor(action) {
    return this.act({ open: 'yes', refuse: 'no' }[action] ?? action)
  }
  resolveDawn() {
    return this.act('next')
  }
  exportForensicJSON() {
    if (!this.state) throw Error('Inicie uma partida')
    const s = this.state
    return JSON.stringify(
      {
        ...JSON.parse(serialize(s)),
        phase: s.phase,
        day: s.day,
        log: s.log,
        report:
          s.phase === 'Final'
            ? s.people.filter((p) => p.status !== 'ausente')
            : undefined,
      },
      null,
      2
    )
  }
  importForensicJSON(payload) {
    this.state = restore(
      typeof payload === 'string' ? payload : JSON.stringify(payload)
    )
    this.persist()
    return this.state
  }
}
