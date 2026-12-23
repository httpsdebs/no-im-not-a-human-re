export default {
  meta: {
    title: 'Vigília Solar',
    author: 'Deborah Silvério',
    github_user: 'httpsdebs',
    total_days: 7,
    base_daily_energy: 3,
    coffee_bonus_energy: 1,
    visitor_kill_threshold: 2,
    cat_protection_nights: 1,
  },
  daily_broadcasts: [
    {
      day: 1,
      headline: 'BOLETIM DE EMERGÊNCIA — DIA 01',
      anchor_text:
        'A temperatura externa ultrapassou 68 graus. Permaneçam em ambientes vedados. Relatos confirmam criaturas imitando sobreviventes após o pôr do sol. Primeiro sinal catalogado: DENTES perfeitamente brancos e simétricos demais, ou gengivas sangrando sem trauma.',
      unlocked_symptom: 'teeth',
    },
    {
      day: 2,
      headline: 'BOLETIM DE EMERGÊNCIA — DIA 02',
      anchor_text:
        'As redes elétricas do setor norte colapsaram. Equipes médicas identificaram um segundo marcador nos infiltrados: OLHOS severamente injetados de sangue ou tremor involuntário e rápido das pupilas sob luz direta.',
      unlocked_symptom: 'eyes',
    },
    {
      day: 3,
      headline: 'BOLETIM DE EMERGÊNCIA — DIA 03',
      anchor_text:
        'Sismógrafos detectaram movimentos rasos sob o solo durante a madrugada. Como emergem da terra, muitos apresentam MÃOS com terra escura incrustada sob as unhas ou irritação cutânea severa.',
      unlocked_symptom: 'hands',
    },
    {
      day: 4,
      headline: 'BOLETIM DE EMERGÊNCIA — DIA 04',
      anchor_text:
        'Autópsias em abrigos comprometidos revelaram anomalias na estrutura corporal: AXILAS completamente desprovidas de pelos ou cobertas por crescimento fúngico esbranquiçado.',
      unlocked_symptom: 'armpits',
    },
    {
      day: 5,
      headline: 'BOLETIM DE EMERGÊNCIA — DIA 05',
      anchor_text:
        'O calor do solo está forçando parasitas subterrâneos a buscarem cavidades úmidas. Inspecione os OUVIDOS dos abrigados: presença de pequenos insetos no canal auditivo é indício crítico.',
      unlocked_symptom: 'ears',
    },
    {
      day: 6,
      headline: 'BOLETIM DE EMERGÊNCIA — DIA 06',
      anchor_text:
        'Milícias civis estão patrulhando os bairros ao anoitecer. Utilize a CÂMERA DE AURA em casos duvidosos: organismos miméticos absorvem a radiação espectral, deixando manchas pretas na revelação.',
      unlocked_symptom: 'aura',
    },
    {
      day: 7,
      headline: 'BOLETIM FINAL — DIA 07',
      anchor_text:
        'Pico da tempestade geomagnética previsto para esta madrugada. Modelos indicam estabilização solar ao amanhecer do oitavo dia. Resista apenas mais esta noite.',
      unlocked_symptom: 'all',
    },
  ],
  inspection_tools: [
    {
      id: 'teeth',
      label: 'OLHAR DENTES',
      energy_cost: 1,
      zoom_region: 'mouth',
      visitor_clues: [
        'Os dentes são brancos demais, alinhados como teclas de piano sintéticas.',
        'Um filete escuro escorre da gengiva inchada quando ele abre a boca.',
      ],
      human_clues: [
        'Dentes levemente amarelados e desgastados, com uma obturação antiga no molar.',
        'Boca seca e lábios rachados pelo calor, mas dentição perfeitamente comum.',
      ],
    },
    {
      id: 'eyes',
      label: 'OLHAR OLHOS',
      energy_cost: 1,
      zoom_region: 'eyes',
      visitor_clues: [
        'As pupilas vibram em microespasmos horizontais que não acompanham a lanterna.',
        'A esclera está completamente tomada por vasos vermelhos sem sinal de lágrima.',
      ],
      human_clues: [
        'Olheiras profundas de quem não dorme há três noites, mas reflexo pupilar normal.',
        'Olhos marejados pela fumaça dos incêndios externos, foco estável.',
      ],
    },
    {
      id: 'hands',
      label: 'OLHAR MÃOS',
      energy_cost: 1,
      zoom_region: 'hands',
      visitor_clues: [
        'Há terra úmida e escura compactada fundo sob todas as unhas.',
        'A pele dos dedos descama revelando uma camada acinzentada por baixo.',
      ],
      human_clues: [
        'Calos nas palmas e manchas secas de graxa de oficina nas juntas.',
        'Unhas roídas até o sabugo por puro nervosismo, mas sem terra.',
      ],
    },
    {
      id: 'armpits',
      label: 'OLHAR AXILAS',
      energy_cost: 1,
      zoom_region: 'armpits',
      visitor_clues: [
        'A pele sob o braço é lisa como cera, sem um único folículo piloso.',
        'Filamentos esbranquiçados semelhantes a mofo cobrem a dobra da pele.',
      ],
      human_clues: [
        'Suor abundante e odor forte pelo calor abafado dentro da casa.',
        'Pele irritada pelo atrito da camisa suada, aparência humana normal.',
      ],
    },
    {
      id: 'ears',
      label: 'OLHAR OUVIDOS',
      energy_cost: 1,
      zoom_region: 'ears',
      visitor_clues: [
        'Algo pequeno e quitinoso recua para dentro do canal auditivo quando a luz bate.',
        'Secreção escura e movimento minúsculo visível logo após o tímpano.',
      ],
      human_clues: [
        'Apenas cera comum e poeira seca acumulada na orelha externa.',
        'Canal auditivo limpo; o morador recua incomodado com a luz fria.',
      ],
    },
    {
      id: 'aura',
      label: 'CÂMERA DE AURA',
      energy_cost: 1,
      zoom_region: 'aura',
      visitor_clues: [
        'Na revelação polaroid, manchas negras densas corroem o contorno ao redor do pescoço e rosto.',
        'A emulsão da foto escureceu em blocos geométricos onde deveria haver calor corporal.',
      ],
      human_clues: [
        'Contorno espectral contínuo em âmbar e verde pálido ao redor dos ombros.',
        'Leve granulação pela temperatura alta do ambiente, mas silhueta íntegra.',
      ],
    },
  ],
  scripted_encounters: [
    {
      id: 'neighbor_night1',
      night: 1,
      name: 'Artur (Vizinho da Rua de Baixo)',
      role: 'Vizinho',
      is_visitor: false,
      room: 'Sala',
      appearance: {
        face: 'oval',
        hair: 'receding',
        coat: 'flannel',
        beard: true,
      },
      door_knock:
        'Ei! Sou eu, o Artur da casa 14! O telhado da minha varanda cedeu com o calor, por favor, abre antes que eu vire cinzas!',
      door_dialogues: [
        {
          player: 'Como você atravessou a rua sem se queimar?',
          npc:
            'Esperei o sol baixar atrás dos prédios e vim correndo rente ao muro. Minhas mãos estão ardendo, mas eu sou eu!',
        },
        {
          player: 'Você ouviu o boletim da TV hoje?',
          npc:
            'Ouvi no rádio de pilha! Pode olhar meus dentes, meus olhos, o que quiser quando eu entrar. Só não me deixa aqui fora.',
        },
      ],
      house_dialogue:
        'Obrigado por abrir. Se precisar, me examina logo para tirar qualquer dúvida da cabeça.',
      symptoms: {
        teeth: false,
        eyes: false,
        hands: false,
        armpits: false,
        ears: false,
        aura: false,
      },
    },
    {
      id: 'cat_woman_night2',
      night: 2,
      name: 'Helena & o Gato Preto',
      role: 'Refugiada com Gato',
      is_visitor: false,
      brings_cat: true,
      room: 'Corredor',
      appearance: {
        face: 'narrow',
        hair: 'bun',
        coat: 'shawl',
        beard: false,
      },
      door_knock:
        'Por favor... não precisa nem falar alto, eu só preciso de um canto no corredor para mim e para o meu gato.',
      door_dialogues: [
        {
          player:
            'Por que você ainda está carregando um animal numa hora dessas?',
          npc:
            'Ele sente quando tem algo errado perto da casa. Enquanto ele estiver alimentado, nada encosta na gente durante a noite.',
        },
        {
          player: 'De onde vocês vieram?',
          npc:
            'Do prédio da estação. Todo mundo lá dentro começou a sorrir igual demais depois da segunda noite... eu fugi.',
        },
      ],
      house_dialogue:
        'Se tiver qualquer lata de ração na cozinha, dá para ele antes de dormir. Ele vigia o corredor por nós.',
      symptoms: {
        teeth: false,
        eyes: false,
        hands: false,
        armpits: false,
        ears: false,
        aura: false,
      },
    },
    {
      id: 'pale_stranger_night3',
      night: 3,
      name: 'O Homem Pálido',
      role: 'Visitante Alfa',
      is_visitor: true,
      is_alpha: true,
      appearance: {
        face: 'elongated',
        hair: 'bald',
        coat: 'trench',
        beard: false,
      },
      door_knock:
        'Boa noite. A luz da sua fresta está acesa. Você está sozinho aí dentro?',
      door_dialogues: [
        {
          player: 'Tem gente armada comigo aqui dentro. Vá embora.',
          npc:
            'Interessante. Consigo ouvir mais de uma respiração atrás da madeira. Talvez eu volte quando a casa estiver mais silenciosa.',
        },
        {
          player: 'Quem é você?',
          npc:
            'Apenas alguém que sabe esperar. Se você estiver sozinho, não há motivo para manter essa tranca fechada.',
        },
      ],
      special_rule:
        "Se houver 0 moradores abrigados na casa quando ele bater, ele arromba a porta e dispara o final 'Casa Tomada'.",
    },
    {
      id: 'quarantine_agents_night4',
      night: 4,
      name: 'Agentes do Setor de Quarentena',
      role: 'Autoridade',
      is_faction: 'fema',
      appearance: {
        face: 'masked',
        hair: 'helmet',
        coat: 'hazmat',
        beard: false,
      },
      door_knock:
        'Protocolo de contenção sanitária. Precisamos recolher um abrigado para triagem no perímetro central.',
      door_dialogues: [
        {
          player: 'Para onde vocês levam as pessoas?',
          npc:
            'Centro de isolamento regional. A entrega de um civil garante que sua residência não seja interditada hoje.',
        },
      ],
      special_rule:
        "Remove 1 morador da casa. Se todos os moradores forem entregues, ativa o final 'Confisco de Quarentena'.",
    },
    {
      id: 'vigilante_night6',
      night: 6,
      name: 'O Vigilante da Milícia',
      role: 'Milícia',
      is_faction: 'vigilante',
      appearance: {
        face: 'square',
        hair: 'short',
        coat: 'tactical',
        beard: true,
      },
      door_knock:
        'Abra o olho mágico e encoste o rosto na fresta. Estou limpando este quarteirão antes do último amanhecer.',
      door_dialogues: [
        {
          player: 'Eu também estou filtrando quem entra aqui.',
          npc:
            'Vamos ver se você não sujou as mãos com sangue de gente inocente — ou se já não virou um deles.',
        },
      ],
      special_rule:
        "Se innocent_kills >= 2, ativa o final 'Julgamento do Vigilante'.",
    },
  ],
  rng_civilian_pool: [
    {
      name: 'Carlos (Mecânico)',
      room: 'Cozinha',
      appearance: {
        face: 'square',
        hair: 'short',
        coat: 'jacket',
        beard: true,
      },
      door_knock:
        'Estava preso no fosso da oficina desde ontem. Tenho ferramentas na mochila se precisar reforçar as tábuas.',
      false_positive_note:
        'Se for humano, tem graxa sob as unhas que pode ser confundida com terra.',
      visitor_symptom_pool: ['hands', 'teeth', 'aura'],
    },
    {
      name: 'Beatriz (Enfermeira)',
      room: 'Sala',
      appearance: {
        face: 'oval',
        hair: 'bob',
        coat: 'scrubs',
        beard: false,
      },
      door_knock:
        'O posto de saúde fechou quando o gerador derreteu. Posso ajudar a cuidar de quem estiver ferido.',
      false_positive_note:
        'Se for humana, tem olhos vermelhos por 48 horas sem dormir.',
      visitor_symptom_pool: ['eyes', 'ears', 'aura'],
    },
    {
      name: 'Dona Lourdes',
      room: 'Sala',
      appearance: {
        face: 'round',
        hair: 'white_bun',
        coat: 'cardigan',
        beard: false,
      },
      door_knock:
        'Meu neto saiu para buscar água e não voltou. Não consigo ficar sozinha no escuro.',
      false_positive_note:
        'Se for humana, tem dentadura muito branca que pode parecer suspeita no exame de dentes.',
      visitor_symptom_pool: ['armpits', 'ears', 'aura'],
    },
    {
      name: 'Tiago (Entregador)',
      room: 'Corredor',
      appearance: {
        face: 'narrow',
        hair: 'cap',
        coat: 'windbreaker',
        beard: false,
      },
      door_knock:
        'Minha moto fundiu a dois quarteirões daqui. Tenho duas latas de energético na bolsa.',
      false_positive_note:
        'Se for humano, traz +1 Ponto de Energia extra na manhã seguinte.',
      visitor_symptom_pool: ['teeth', 'eyes', 'hands'],
    },
    {
      name: 'Mariana (Professora)',
      room: 'Porão',
      appearance: {
        face: 'oval',
        hair: 'long',
        coat: 'sweater',
        beard: false,
      },
      door_knock:
        'Passei o dia inteiro escondida no porão da escola. Ouvi passos pesados rondando a calçada agora pouco.',
      false_positive_note:
        'Se for humana, conhece detalhes reais dos boletins de rádio.',
      visitor_symptom_pool: ['eyes', 'armpits', 'aura'],
    },
    {
      name: 'Seu Oswaldo',
      room: 'Porão',
      appearance: {
        face: 'long',
        hair: 'bald',
        coat: 'vest',
        beard: true,
      },
      door_knock:
        'Tenho uma garrafa de Kombucha caseira comigo. Deixa eu entrar antes que aquelas coisas voltem.',
      false_positive_note:
        'Se for humano, fornece 1 uso extra de salvamento manual com Kombucha.',
      visitor_symptom_pool: ['teeth', 'hands', 'ears'],
    },
  ],
  endings: [
    {
      id: 'ending_humans',
      title: 'FINAL 01 — ESTABILIZAÇÃO SOLAR',
      track_prefix: '08',
      condition:
        'Sobreviver ao Dia 7 com pelo menos 1 humano vivo abrigado e 0 Visitantes dominando a casa.',
      epilogue:
        'Na manhã do oitavo dia, a luz que atravessa as frestas das tábuas não queima mais a madeira. Os sobreviventes que você protegeu abrem a porta juntos para reconstruir o quarteirão.',
    },
    {
      id: 'ending_alone',
      title: 'FINAL 02 — ISOLAMENTO NO PORÃO',
      track_prefix: '10',
      condition:
        'Chegar ao fim do Dia 7 sozinho, sem Visitantes infiltrados e tendo sobrevivido à terceira noite.',
      epilogue:
        'A tempestade solar recua, mas o silêncio dentro da casa permanece absoluto. Você sobreviveu trancado atrás de tábuas e fechaduras, sem saber se ainda resta alguém lá fora.',
    },
    {
      id: 'ending_visitors',
      title: 'FINAL 03 — CASA TOMADA',
      track_prefix: '12',
      condition:
        'Visitantes atingirem maioria dentro de casa na madrugada ou a Figura Pálida encontrar a casa vazia na Noite 3.',
      epilogue:
        'Você trancou a porta para proteger quem estava dentro, sem perceber que já havia aberto espaço para o que deveria ficar do lado de fora. Antes do amanhecer, os sorrisos imóveis cercam o corredor.',
    },
    {
      id: 'ending_fema',
      title: 'FINAL 04 — CONFISCO DE QUARENTENA',
      track_prefix: '27',
      condition: 'Entregar todos os abrigados às equipes de quarentena.',
      epilogue:
        'Os caminhões blindados levaram cada pessoa que bateu à sua porta. Quando a última tranca foi selada pelo lado de fora, você percebeu que sua casa havia virado apenas mais uma cela.',
    },
    {
      id: 'ending_vigilante',
      title: 'FINAL 05 — JULGAMENTO DO VIGILANTE',
      track_prefix: '23',
      condition:
        'Eliminar 2 ou mais humanos inocentes durante a semana e enfrentar o Vigilante na Noite 6.',
      epilogue:
        'O medo transformou a triagem em execução. Quando o Vigilante conferiu os sacos mortuários no quintal, não houve mais diferença entre os monstros da terra e quem segurava a arma.',
    },
  ],
}
