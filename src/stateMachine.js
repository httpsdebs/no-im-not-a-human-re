// Máquina de Estados de Vigília Solar — Ciclo de 7 Dias/Noites, 6 Exames e 5 Finais
// Autoria: Deborah Silvério (httpsdebs)

const DAILY_BROADCASTS = [
  { day: 1, text: "BOLETIM DIA 01: A radiação solar ultrapassou 68 graus. Não abra para ninguém durante o dia. Primeiro sinal dos Visitantes catalogado: DENTES perfeitamente brancos e simétricos demais, ou gengivas sangrando." },
  { day: 2, text: "BOLETIM DIA 02: Falha elétrica nos bairros periféricos. Segundo marcador confirmado: OLHOS severamente injetados de sangue ou tremor involuntário das pupilas." },
  { day: 3, text: "BOLETIM DIA 03: Movimentos rasos detectados sob o solo. Como escavam para emergir, apresentam MÃOS com terra escura incrustada sob as unhas." },
  { day: 4, text: "BOLETIM DIA 04: Autópsias confirmaram anomalia cutânea: AXILAS completamente lisas sem pelos ou cobertas por crescimento fúngico esbranquiçado." },
  { day: 5, text: "BOLETIM DIA 05: Parasitas subterrâneos buscam cavidades úmidas. Inspecione os OUVIDOS: pequenos insetos no canal auditivo indicam contaminação." },
  { day: 6, text: "BOLETIM DIA 06: Milícias patrulham as ruas. Use a CÂMERA DE AURA em casos duvidosos: organismos miméticos deixam manchas negras na revelação." },
  { day: 7, text: "BOLETIM FINAL DIA 07: Pico da tempestade geomagnética esta noite. Modelos apontam estabilização solar amanhã ao amanhecer. Resista até lá." }
];

const INSPECTION_TOOLS = [
  {
    id: 'teeth',
    label: 'OLHAR DENTES',
    zoom: 'mouth',
    visitor: 'Dentes alinhados demais, brancos como porcelana sintética, com filete escuro na gengiva.',
    human: 'Dentes levemente amarelados e irregulares, com desgaste natural.'
  },
  {
    id: 'eyes',
    label: 'OLHAR OLHOS',
    zoom: 'eyes',
    visitor: 'As pupilas vibram em microespasmos horizontais e a esclera está tomada de sangue.',
    human: 'Olheiras profundas de exaustão, mas reflexo pupilar estável.'
  },
  {
    id: 'hands',
    label: 'OLHAR MÃOS',
    zoom: 'hands',
    visitor: 'Terra úmida e escura compactada fundo sob todas as unhas.',
    human: 'Calos nas palmas e unhas roídas pelo nervosismo, sem terra.'
  },
  {
    id: 'armpits',
    label: 'OLHAR AXILAS',
    zoom: 'armpits',
    visitor: 'Pele lisa como cera sem um único pelo, com pontos fúngicos esbranquiçados.',
    human: 'Suor pelo calor abafado e pelos naturais.'
  },
  {
    id: 'ears',
    label: 'OLHAR OUVIDOS',
    zoom: 'ears',
    visitor: 'Um pequeno inseto quitinoso recua para dentro do canal auditivo sob a luz.',
    human: 'Canal auditivo comum, sem parasitas.'
  },
  {
    id: 'aura',
    label: 'CÂMERA DE AURA',
    zoom: 'aura',
    visitor: 'Manchas negras densas corroem o contorno espectral na revelação polaroid.',
    human: 'Contorno espectral contínuo em âmbar e verde pálido.'
  }
];

const SCRIPTED_NIGHTS = {
  1: {
    id: 'neighbor_1',
    name: 'Artur (Vizinho)',
    role: 'Vizinho da Rua de Baixo',
    isVisitor: false,
    seed: 101,
    appearance: { face: 'oval', hair: 'short' },
    symptoms: {},
    knockText: 'Ei! Sou eu, o Artur da casa 14! O telhado da minha varanda cedeu com o calor, abre antes que eu vire cinzas!',
    questions: [
      { q: 'Como você atravessou a rua sem se queimar?', a: 'Esperei o sol baixar atrás dos prédios e corri rente ao muro. Pode me examinar lá dentro se quiser!' },
      { q: 'Você ouviu o boletim da TV hoje?', a: 'Ouvi no rádio de pilha! Olha meus dentes, meus olhos, o que precisar. Só não me deixa aqui fora.' }
    ],
    houseLine: 'Obrigado por abrir. Se precisar gastar energia para me examinar e ficar tranquilo, eu deixo.'
  },
  2: {
    id: 'cat_woman_2',
    name: 'Helena & o Gato Preto',
    role: 'Refugiada com Gato',
    isVisitor: false,
    bringsCat: true,
    seed: 202,
    appearance: { face: 'narrow', hair: 'bun' },
    symptoms: {},
    knockText: 'Por favor... eu só preciso de um canto no corredor para mim e para o meu gato preto.',
    questions: [
      { q: 'Por que você está carregando um gato numa hora dessas?', a: 'Ele sente quando algo errado se aproxima. Se você alimentar ele de dia, nada encosta na gente à noite.' },
      { q: 'De onde vocês fugiram?', a: 'Do abrigo da estação. Todo mundo lá começou a sorrir igual demais depois da segunda noite.' }
    ],
    houseLine: 'Se tiver ração no corredor, alimente o gato antes de trancar a porta à noite.'
  },
  3: {
    id: 'pale_stranger_3',
    name: 'O Homem Pálido',
    role: 'Visitante Alfa',
    isVisitor: true,
    is_alpha: true,
    seed: 303,
    appearance: { face: 'elongated', hair: 'bald' },
    symptoms: { teeth: true, eyes: true, hands: true, armpits: true, ears: true, aura: true },
    knockText: 'Boa noite. A luz da sua fresta está acesa. Você está completamente sozinho aí dentro?',
    questions: [
      { q: 'Tem gente armada comigo aqui dentro. Vá embora.', a: 'Consigo ouvir mais de uma respiração atrás da madeira. Talvez eu volte quando a casa estiver silenciosa.' },
      { q: 'Quem é você?', a: 'Alguém que sabe esperar. Se você estiver sozinho, essa tranca não vai segurar.' }
    ],
    houseLine: '...'
  },
  4: {
    id: 'fema_4',
    name: 'Agentes de Quarentena',
    role: 'Contenção Sanitária',
    faction: 'fema',
    seed: 404,
    appearance: { face: 'square', hair: 'helmet' },
    symptoms: {},
    knockText: 'Protocolo de contenção sanitária. Precisamos recolher um abrigado para triagem no perímetro central.',
    questions: [
      { q: 'Para onde vocês levam as pessoas?', a: 'Centro de isolamento regional. Entregar um abrigado evita a interdição imediata do seu imóvel.' }
    ],
    houseLine: ''
  },
  6: {
    id: 'vigilante_6',
    name: 'O Vigilante da Milícia',
    role: 'Patrulha Civil',
    faction: 'vigilante',
    seed: 606,
    appearance: { face: 'square', hair: 'short' },
    symptoms: {},
    knockText: 'Encoste o rosto no olho mágico. Estou limpando este quarteirão antes do último amanhecer.',
    questions: [
      { q: 'Eu também estou filtrando quem entra aqui.', a: 'Vamos conferir se você não executou inocentes por puro pânico.' }
    ],
    houseLine: ''
  }
};

const RNG_POOL = [
  { name: 'Carlos (Mecânico)', role: 'Mecânico', appearance: { face: 'square', hair: 'short' }, knock: 'Estava preso no fosso da oficina desde ontem. Tenho ferramentas na mochila.', pool: ['hands', 'teeth', 'aura'] },
  { name: 'Beatriz (Enfermeira)', role: 'Enfermeira', appearance: { face: 'oval', hair: 'bob' }, knock: 'O posto de saúde fechou quando o gerador derreteu. Posso ajudar quem estiver ferido.', pool: ['eyes', 'ears', 'aura'] },
  { name: 'Dona Lourdes', role: 'Moradora', appearance: { face: 'round', hair: 'white_bun' }, knock: 'Meu neto saiu para buscar água e não voltou. Não consigo ficar sozinha no escuro.', pool: ['armpits', 'ears', 'aura'] },
  { name: 'Tiago (Entregador)', role: 'Entregador', appearance: { face: 'narrow', hair: 'short' }, knock: 'Minha moto fundiu a dois quarteirões daqui. Tenho latas de energético na bolsa.', pool: ['teeth', 'eyes', 'hands'] },
  { name: 'Mariana (Professora)', role: 'Professora', appearance: { face: 'oval', hair: 'long' }, knock: 'Passei o dia escondida no porão da escola. Ouvi passos pesados rondando a rua agora pouco.', pool: ['eyes', 'armpits', 'aura'] },
  { name: 'Seu Oswaldo', role: 'Aposentado', appearance: { face: 'elongated', hair: 'bald' }, knock: 'Trouxe uma garrafa de Kombucha caseira. Deixa eu entrar antes que aquelas coisas voltem.', pool: ['teeth', 'hands', 'ears'] }
];

function mulberry32(seed) {
  let a = (Number(seed) || 2026) >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class GameStateMachine {
  constructor(seed = 2026) {
    this.seed = Number(seed) || 2026;
    this.rng = mulberry32(this.seed);
    this.reset(this.seed);
  }

  reset(newSeed = this.seed) {
    this.seed = Number(newSeed) || 2026;
    this.rng = mulberry32(this.seed);
    this.state = {
      day: 1,
      phase: 'MANHÃ', // 'MANHÃ' | 'DIA' | 'NOITE' | 'FIM'
      energy: 3,
      maxEnergy: 4,
      coffeeUsedToday: false,
      kombuchaAvailable: true,
      hasCat: false,
      catFedToday: false,
      sheltered: [],
      nightQueue: [],
      currentDoorVisitor: null,
      innocentKills: 0,
      visitorsEliminated: 0,
      femaTaken: 0,
      ending: null,
      log: []
    };
  }

  getDailyBroadcast() {
    return DAILY_BROADCASTS[Math.min(DAILY_BROADCASTS.length - 1, this.state.day - 1)];
  }

  getInspectionTools() {
    return INSPECTION_TOOLS;
  }

  startDayMorning() {
    this.state.phase = 'MANHÃ';
    this.state.energy = 3;
    this.state.coffeeUsedToday = false;
    this.state.catFedToday = false;
    this.state.nightQueue = [];
    this.state.currentDoorVisitor = null;
  }

  enterDayExploration() {
    this.state.phase = 'DIA';
  }

  drinkCoffee() {
    if (this.state.coffeeUsedToday) return { ok: false, msg: 'A cafeteira já está vazia hoje.' };
    this.state.coffeeUsedToday = true;
    this.state.energy = Math.min(this.state.maxEnergy, this.state.energy + 1);
    return { ok: true, msg: 'Você tomou café forte. (+1 Ponto de Energia)' };
  }

  useKombuchaSave() {
    if (!this.state.kombuchaAvailable) return { ok: false, msg: 'A garrafa de Kombucha já foi consumida.' };
    this.state.kombuchaAvailable = false;
    localStorage.setItem('vigilia_solar_manual_save', JSON.stringify({
      seed: this.seed,
      state: this.state
    }));
    return { ok: true, msg: 'Você bebeu a Kombucha fermentada. Ponto de restauração salvo.' };
  }

  loadManualSave() {
    const raw = localStorage.getItem('vigilia_solar_manual_save');
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw);
      this.seed = parsed.seed || 2026;
      this.rng = mulberry32(this.seed);
      this.state = parsed.state;
      return true;
    } catch (_) {
      return false;
    }
  }

  feedCat() {
    if (!this.state.hasCat) return { ok: false, msg: 'Não há nenhum gato na casa.' };
    if (this.state.catFedToday) return { ok: false, msg: 'O gato já foi alimentado hoje e está vigiando o corredor.' };
    this.state.catFedToday = true;
    return { ok: true, msg: 'O gato preto comeu a ração e ficou alerta junto à porta. A casa está protegida esta noite.' };
  }

  inspectNpc(npcId, toolId) {
    const npc = this.state.sheltered.find((n) => n.id === npcId);
    const tool = INSPECTION_TOOLS.find((t) => t.id === toolId);
    if (!npc || !tool) return { ok: false, msg: 'Alvo inválido.' };
    if (this.state.energy <= 0) return { ok: false, msg: 'Sem energia restante hoje. Tome café ou encerre o dia.' };

    this.state.energy -= 1;
    const positive = Boolean(npc.symptoms && npc.symptoms[tool.id]);
    const clue = positive ? tool.visitor : tool.human;
    npc.inspected = npc.inspected || {};
    npc.inspected[tool.id] = positive ? 'POSITIVO' : 'NORMAL';

    return {
      ok: true,
      positive,
      zoom: tool.zoom,
      msg: `[${tool.label}] ${clue}`
    };
  }

  expelNpc(npcId) {
    const idx = this.state.sheltered.findIndex((n) => n.id === npcId);
    if (idx === -1) return null;
    const [removed] = this.state.sheltered.splice(idx, 1);
    return `${removed.name} foi colocado para fora antes do amanhecer.`;
  }

  eliminateNpc(npcId) {
    const idx = this.state.sheltered.findIndex((n) => n.id === npcId);
    if (idx === -1) return null;
    const [removed] = this.state.sheltered.splice(idx, 1);
    if (removed.isVisitor) {
      this.state.visitorsEliminated += 1;
      return {
        wasVisitor: true,
        msg: `DISPARO EFETUADO. O corpo de ${removed.name} sofre espasmos involuntários no chão — era um Visitante infiltrado.`
      };
    } else {
      this.state.innocentKills += 1;
      return {
        wasVisitor: false,
        msg: `DISPARO EFETUADO. Três sacos mortuários são lacrados no canto. ${removed.name} era um humano inocente.`
      };
    }
  }

  startNight() {
    this.state.phase = 'NOITE';
    const queue = [];

    // Encontro fixo da noite se existir
    const scripted = SCRIPTED_NIGHTS[this.state.day];
    if (scripted) {
      queue.push(JSON.parse(JSON.stringify(scripted)));
    }

    // Completa com 2 civis RNG por noite
    const count = scripted ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const tpl = RNG_POOL[Math.floor(this.rng() * RNG_POOL.length)];
      const isVisitor = this.rng() < (0.38 + this.state.day * 0.04);
      const symptoms = {};
      if (isVisitor) {
        for (const s of tpl.pool) {
          if (this.rng() < 0.72) symptoms[s] = true;
        }
        if (Object.keys(symptoms).length === 0) symptoms[tpl.pool[0]] = true;
      }
      queue.push({
        id: `rng_${this.state.day}_${i}_${Math.floor(this.rng() * 9999)}`,
        name: tpl.name,
        role: tpl.role,
        isVisitor,
        seed: Math.floor(this.rng() * 10000),
        appearance: tpl.appearance,
        symptoms,
        knockText: tpl.knock,
        questions: [
          {
            q: 'Por que você demorou tanto para procurar abrigo?',
            a: isVisitor
              ? 'O calor não me incomoda tanto quanto deveria... mas a noite está fria demais lá fora.'
              : 'Fiquei preso sob os escombros até o sol baixar. Minhas pernas ainda estão tremendo.'
          },
          {
            q: 'Você aceita passar por exames amanhã cedo?',
            a: isVisitor
              ? 'Exames são perda de tempo entre vizinhos. Apenas abra a tranca.'
              : 'Pode olhar meus olhos, dentes e mãos assim que amanhecer.'
          }
        ],
        houseLine: 'Obrigado por me deixar entrar. Vou ficar quieto no meu canto.'
      });
    }

    this.state.nightQueue = queue;
    this.state.currentDoorVisitor = queue[0] || null;
    return this.state.currentDoorVisitor;
  }

  resolveDoorDecision(accept) {
    const v = this.state.currentDoorVisitor;
    if (!v) return { done: true };

    let feedback = '';

    // Regras especiais dos encontros fixos
    if (v.is_alpha) {
      if (this.state.sheltered.length === 0 || accept) {
        this._triggerEnding(
          'FINAL 03 — CASA TOMADA',
          'Você estava sozinho ou abriu a tranca para o Homem Pálido. Antes do amanhecer, os sorrisos imóveis cercam o corredor.',
          '12'
        );
        return { done: true, ending: this.state.ending };
      }
      feedback = 'O Homem Pálido recua para a sombra do poste ao ouvir vozes dentro da casa.';
    } else if (v.faction === 'fema') {
      if (accept && this.state.sheltered.length > 0) {
        const taken = this.state.sheltered.shift();
        this.state.femaTaken += 1;
        feedback = `Os agentes recolheram ${taken.name} para o centro de isolamento.`;
        if (this.state.sheltered.length === 0 && this.state.femaTaken >= 2) {
          this._triggerEnding(
            'FINAL 04 — CONFISCO DE QUARENTENA',
            'Você entregou todos os seus abrigados às equipes de quarentena. Quando a última tranca selou por fora, sua casa virou uma cela.',
            '27'
          );
          return { done: true, ending: this.state.ending };
        }
      } else {
        feedback = 'Os agentes anotam o número da sua casa e se afastam na névoa.';
      }
    } else if (v.faction === 'vigilante') {
      if (this.state.innocentKills >= 2) {
        this._triggerEnding(
          'FINAL 05 — JULGAMENTO DO VIGILANTE',
          'O Vigilante conferiu os sacos mortuários no quintal. O medo transformou sua triagem em execução.',
          '23'
        );
        return { done: true, ending: this.state.ending };
      }
      feedback = 'O Vigilante encara seus olhos pela fresta, assente em silêncio e segue patrulhando a rua.';
    } else {
      if (accept) {
        this.state.sheltered.push(v);
        if (v.bringsCat) this.state.hasCat = true;
        feedback = `Você destrancou a porta e abrigou ${v.name}.`;
      } else {
        feedback = `Você recusou entrada para ${v.name}. Os passos se afastam na rua deserta.`;
      }
    }

    this.state.nightQueue.shift();
    this.state.currentDoorVisitor = this.state.nightQueue[0] || null;

    if (!this.state.currentDoorVisitor) {
      return this._resolveDawn(feedback);
    }

    return {
      done: false,
      feedback,
      nextVisitor: this.state.currentDoorVisitor
    };
  }

  _resolveDawn(lastFeedback) {
    const visitorsInside = this.state.sheltered.filter((n) => n.isVisitor);
    const humansInside = this.state.sheltered.filter((n) => !n.isVisitor);
    let dawnReport = lastFeedback;

    // Regra de infiltração: 2+ Visitantes sem gato alimentado atacam 1 humano
    if (visitorsInside.length >= 2) {
      if (this.state.catFedToday) {
        dawnReport += ' Durante a madrugada, o gato preto miou furiosamente e impediu uma emboscada no corredor.';
      } else if (humansInside.length > 0) {
        const victim = humansInside[0];
        this.state.sheltered = this.state.sheltered.filter((n) => n.id !== victim.id);
        dawnReport += ` MADRUGADA SANGRENTA: Com ${visitorsInside.length} Visitantes infiltrados na casa, ${victim.name} foi atacado antes do amanhecer.`;
      } else {
        this._triggerEnding(
          'FINAL 03 — CASA TOMADA',
          'Apenas Visitantes restaram dentro das paredes vedadas. Quando o sol nasceu, ninguém humano abriu as janelas.',
          '12'
        );
        return { done: true, ending: this.state.ending };
      }
    }

    // Checa conclusão dos 7 dias
    if (this.state.day >= 7) {
      const remainingHumans = this.state.sheltered.filter((n) => !n.isVisitor).length;
      const remainingVisitors = this.state.sheltered.filter((n) => n.isVisitor).length;
      if (remainingVisitors > remainingHumans) {
        this._triggerEnding(
          'FINAL 03 — CASA TOMADA',
          'Os Visitantes superaram os sobreviventes no último amanhecer.',
          '12'
        );
      } else if (remainingHumans >= 1) {
        this._triggerEnding(
          'FINAL 01 — ESTABILIZAÇÃO SOLAR',
          'Na manhã do oitavo dia, a luz solar atravessa as frestas sem queimar a madeira. Você e os sobreviventes abrem a porta juntos.',
          '08'
        );
      } else {
        this._triggerEnding(
          'FINAL 02 — ISOLAMENTO NO PORÃO',
          'A tempestade solar recuou, mas o silêncio dentro da casa é absoluto. Você sobreviveu completamente sozinho.',
          '10'
        );
      }
      return { done: true, ending: this.state.ending };
    }

    this.state.day += 1;
    this.startDayMorning();
    return {
      done: true,
      dawnReport,
      nextDay: this.state.day
    };
  }

  _triggerEnding(title, epilogue, trackPrefix) {
    this.state.phase = 'FIM';
    this.state.ending = { title, epilogue, trackPrefix };
  }
}
