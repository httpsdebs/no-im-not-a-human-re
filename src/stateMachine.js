const tests = ['Eco', 'Fôlego', 'Pulso', 'Voz', 'Sombra', 'Fotografia']
const clues = [
  'A resposta chega antes do chamado',
  'A respiração para entre frases',
  'Dois pulsos no mesmo peito',
  'A voz carrega uma segunda nota',
  'A sombra se divide',
  'A emulsão revela manchas frias',
]
export const dailyClues = [
  ...clues,
  'Eco e Voz juntos: a segunda nota começa antes da pergunta',
]
const notes = [
  'Aqui é Miro, o Vigilante da rede. A radiação já derreteu as antenas. Não saia durante o dia. À noite, os Visitantes emergem do solo e imitam nossas vozes. Para orientar o resgate, transmitam em dupla em cinco dias distintos.',
  'O microfone enterrado na serra captou uma conversa de seis minutos. Entre as frases, ninguém puxou ar. Confira o fôlego. A fumaça também confunde a leitura.',
  'A enfermeira da mina gravou dois ritmos cardíacos num só mineiro. Um acelerou quando ela se aproximou. O outro continuou marcando os segundos.',
  'Uma cantora pediu abrigo na repetidora. O técnico isolou a voz dela e encontrou um dueto. Antes de decidir, descarte a rouquidão pelo esforço.',
  'A luz de emergência projetou duas silhuetas atrás de um operador. Apague as lâmpadas extras antes de observar a sombra.',
  'Na fotografia do plantão há manchas frias sobre os rostos. Um rolo de filme estragou no calor. Compare a foto com outro exame.',
  'Última chamada de Miro. Sobrepus duas fitas da torre. Na primeira, eu ainda ia falar. Na segunda, a outra voz já me respondia em duas notas. Cruze os exames antes de abrir a porta.',
]
const endings = [
  [
    'Estabilização solar',
    'A equipe segue os acordes até seu telhado. Pela primeira vez em uma semana, a luz atravessa o vidro sem derretê-lo. Vocês descem a rua juntos.',
  ],
  [
    'Isolamento no porão',
    'Você corta a antena e fecha a escotilha. O silêncio dura até a manhã. Na parede, anota os nomes de quem ficou lá fora.',
  ],
  [
    'Casa tomada',
    'O rádio desligado anuncia seu nome. Debaixo das tábuas, um coro ensaia sua última frase.',
  ],
  [
    'Quarentena compulsória',
    'Sem a sequência completa, a equipe sela a casa por fora. A comida chega por um tubo. Os dias passam a ser medidos por entregas.',
  ],
  [
    'Julgamento do Vigilante',
    'Miro, o Vigilante da rede, reproduz as últimas palavras das duas pessoas inocentes que você eliminou. Depois lê a sentença. Seu indicativo foi cassado. Você desliga o transmissor, mas a fita continua girando.',
  ],
]
const rooms = ['Sala', 'Cozinha', 'Corredor', 'Porão']
const names = 'Iara Nilo Lídia Davi Zélia Bento Inês Rui Cora Ari Olívia Teo Alba Caio Elisa Ravi Dora Ivo Flora Raul Lúcia Mara'.split(
  ' '
)
const jobs = [
  'afino os sinos da escola',
  'cuido das estufas',
  'conserto relógios',
  'faço pão no forno da praça',
  'opero o elevador da mina',
  'gravo cantos de aves',
]
function fresh(seed) {
  const s = {
    seed,
    rng: seed,
    day: 1,
    phase: 'Manhã',
    energy: 4,
    people: [],
    queue: [],
    log: [],
    moves: [],
    signal: 0,
    shield: false,
    stock: 2,
    errors: 0,
    food: 2,
    cat: false,
  }
  function random() {
    s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0
    return s.rng / 4294967296
  }
  for (let i = 0; i < 22; i++) {
    const v = i > 1 && random() < 0.38,
      job = Math.floor(random() * 6),
      signals = tests.map(() => random() < (v ? 0.75 : 0.13))
    s.people.push({
      id: i,
      name: names[i],
      job,
      v,
      signals,
      room: rooms[i % 4],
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
  function spend() {
    if (!s.energy) throw Error('Energia insuficiente')
    s.energy--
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
    } else if (key === 'tune' && s.signal < 5 && s.tuned !== s.day) {
      if (inside.length < 2)
        throw Error('São necessárias duas pessoas para transmitir.')
      spend()
      s.signal++
      s.tuned = s.day
      log('Acorde enviado à rede.')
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
          spend()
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
                ? 'Espasmos. A transmissão cessou.'
                : 'Três sacos mortuários. Era uma pessoa inocente.'
              : a.status)
        )
        if (key === 'kill' && !a.v && ++s.errors >= 2) finish(4)
        s.choice = null
      } else throw Error('Decisão inválida')
    }
  } else if (s.phase === 'Noite' && q) {
    if (key === 'ask' && [0, 1].includes(n)) s.talk = n
    else {
      check(s.talk !== null && ['yes', 'no'].includes(key))
      q.status = key === 'yes' ? 'abrigado' : 'recusado'
      if (q.id === 1 && key === 'yes') s.cat = true
      log(q.name + ' · ' + q.status)
      s.queue.shift()
      s.talk = null
      if (!s.queue.length) {
        s.phase = 'Madrugada'
        const group = home(s),
          bad = group.filter((a) => a.v),
          good = group.filter((a) => !a.v)
        s.news = 'Os cabos resistiram até a manhã.'
        if (bad.length >= 2 && good.length && !s.shield) {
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
            : s.day < 7
            ? null
            : !good.length
            ? 1
            : s.signal >= 5
            ? 0
            : 3
      }
    }
  } else if (s.phase === 'Madrugada' && key === 'next') {
    if (s.result !== null) finish(s.result)
    else {
      s.day++
      s.phase = 'Manhã'
      s.energy = 3 + (s.day % 2)
    }
  } else throw Error('Fase inválida')
  s.moves.push([key, n ?? null])
}
function restore(raw) {
  const { seed, moves } = JSON.parse(raw)
  if (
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

const calls = [
  'Os sinos tocaram debaixo da escola. Trouxe o último badalo.',
  'As flores viraram para baixo. Guardei as sementes no forro.',
  'Todos os relógios pararam. Só o meu continua andando para trás.',
  'A massa cresceu com o forno apagado. Eu trouxe farinha.',
  'O elevador subiu vazio. Alguém tinha apertado o botão do fundo.',
  'Minha fita gravou um pássaro que desapareceu no primeiro dia.',
]
const memories = [
  'A corda arrancou a pele da minha mão quando o sino caiu.',
  'Enterrei as mudas na sombra e vim pelo muro da horta.',
  'A mola do relógio cortou meu polegar. Ainda dói.',
  'Dormi no saco de farinha. Sacuda meu casaco se quiser ver.',
  'Saí pelo cabo de aço. O último degrau cedeu.',
  'Tentei soltar as aves. Nenhuma quis sair.',
]
const broadcasts = [
  'A sirene falhou na segunda nota.',
  'Um pedido de socorro no meio da previsão do tempo.',
  'O barulho de uma pá raspando numa pedra.',
  'O hino do vale tocado numa flauta de barro.',
  'Uma criança contando janelas.',
  'O apito das seis. Fazia anos que eu não ouvia.',
]
const relays = {
  4: [
    'pale',
    'Trouxe a bobina da antena. Quando passo perto de um espelho, ela capta a voz de quem está atrás de mim.',
    'O que o espelho disse?',
    'Uma rua inteira pediu para entrar. Não virei para olhar.',
  ],
  7: [
    'agents',
    'Trabalho no arquivo da estação. Aqui estão as fitas de cada casa que deixou de responder.',
    'Pode tocar a última fita?',
    'É só ruído. Se ouvir com atenção, parece chuva num telhado de zinco.',
  ],
  10: [
    'cult',
    'O coral da escola aprendeu a sustentar uma nota durante o dia todo. Na saída, contei uma voz a mais.',
    'Como calar essa nota?',
    'Cante outra meio tom abaixo. A interferência confunde o solo.',
  ],
  13: [
    'pale',
    'A sombra da torre chegou até a minha janela. Moro do outro lado da serra.',
    'A torre ainda está lá?',
    'Só a sombra. Os cabos estão pendurados no ar.',
  ],
  16: [
    'guard',
    'Passei a noite vigiando os repetidores. Um deles liga sempre que alguém adormece.',
    'Quem está transmitindo?',
    'O último operador. Enterramos o gravador com ele.',
  ],
  19: [
    'agents',
    'Sou a última pessoa do arquivo. Os diários de amanhã já estão escritos.',
    'Como termina o meu?',
    'Há uma página em branco. Ela ainda está quente.',
  ],
}
export const doorScene = (p) => relays[p?.id]?.[0] ?? 'night'
export function dialogue(p) {
  const intro =
    p.id === 1
      ? 'Sou Nilo, do andar de cima. Meu gato ouviu o piso cantar. Posso entrar com ele?'
      : 'Eu ' + jobs[p.job] + '. ' + calls[p.job]
  const questions = ['Como você escapou?', 'O que ouviu no rádio?']
  const replies = [
    p.id === 1
      ? 'Segui o gato pela escada. Com ração ele vigia as tábuas a noite toda.'
      : p.signals[1]
      ? 'Não sei. Corri até perder o ar. Agora a rua toda parece respirar comigo.'
      : memories[p.job],
    p.signals[0]
      ? 'Ouvi você fazer essa pergunta. Uns minutos antes de chegar aqui.'
      : broadcasts[p.face % broadcasts.length],
  ]
  const relay = relays[p.id]
  if (relay) {
    questions[0] = relay[2]
    replies[0] =
      relay[3] +
      (p.signals[1]
        ? ' [O peito não se move durante a fala.]'
        : ' [Respira fundo.]')
  }
  return { intro: relay?.[1] ?? intro, questions, replies }
}
const excuses = [
  'O retorno do seu rádio está atrasado. Já tentou desligar?',
  'Tenho medo de puxar o ar. Ainda sinto a fumaça.',
  'É o medo. Encoste a mão, vai sentir os dois.',
  'Gritei a tarde inteira. Minha garganta está em carne viva.',
  'Olhe a janela. O vidro rachou no meio.',
  'O filme pegou calor. Tente outro rolo.',
]
const ordinary = [
  'Esperei o sinal. Posso falar agora?',
  'O ar aqui dentro é melhor.',
  'Está mais lento agora. Obrigado.',
  'Quer que eu repita a nota?',
  'Posso baixar os braços?',
  'Posso guardar essa foto?',
]
export function reading(p, i) {
  return (p.signals[i] ? excuses : ordinary)[i]
}

function serialize(s) {
  return JSON.stringify({ version: 1, seed: s.seed, moves: s.moves })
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
      localStorage.setItem('vigilia.auto', serialize(this.state))
      this.storageError = false
    } catch {
      this.storageError = true
    }
  }
  loadSave(manual = false) {
    try {
      this.state = restore(
        localStorage.getItem(manual ? 'vigilia.manual' : 'vigilia.auto')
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
    localStorage.setItem('vigilia.manual', serialize(copy))
    this.state = copy
    this.persist()
    return copy
  }
  inspectResident(residentId, toolId) {
    const i = typeof toolId === 'string' ? tests.indexOf(toolId) : toolId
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
