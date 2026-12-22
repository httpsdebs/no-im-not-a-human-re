export const tools = ["Dentes", "Mãos", "Olhos", "Axilas", "Ouvidos", "Aura"];
export const signs = [
  "esmalte espelhado",
  "gengiva azul",
  "unhas magnéticas",
  "pele com escamas",
  "íris dupla",
  "pupila em espiral",
  "sal cristalizado",
  "manchas de cobre",
  "eco metálico",
  "sombra fria",
];
export const channel = [0, 0, 1, 1, 2, 2, 3, 3, 4, 5];
export const odds = signs.map((_, i) => [18 - i, 55 + i * 3]);
export function create(seed) {
  let x = seed >>> 0;
  const rand = () =>
    (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pool = [
    "Iara",
    "Bento",
    "Luz",
    "Nilo",
    "Eva",
    "Rui",
    "Zeca",
    "Lia",
    "Dora",
    "Cris",
  ];
  const crew = Array.from({ length: 10 }, (_, i) => {
    const name =
      i === 0
        ? "Maíra • faroleira"
        : i === 3
          ? "Otto • eletricista"
          : pool.splice(Math.floor(rand() * pool.length), 1)[0];
    const roll = rand(),
      echo = i !== 0 && roll < 0.43;
    return {
      name,
      roll,
      echo,
      signals: odds.map((pair) => 100 * rand() < pair[+echo]),
      notes: {},
      face: rand(),
    };
  });
  return {
    seed: seed >>> 0,
    x,
    crew,
    day: 1,
    phase: "menu",
    next: 0,
    power: 3,
    inside: [],
    shield: false,
    errors: 0,
    log: [],
  };
}
export function step(s, a) {
  const end = (t) => {
    s.phase = "ending";
    s.result = t;
  };
  const p = s.crew[s.next];
  if (s.phase === "ending") return;
  if (s.phase === "menu" && a === "start") s.phase = "radio_broadcast";
  else if (s.phase === "radio_broadcast" && a === "tune")
    s.phase = "night_vigil";
  else if (s.phase === "night_vigil" && a === "open") s.phase = "inspection";
  else if (s.phase === "inspection") {
    if (Number.isInteger(a) && tools[a] && s.power && !(a in p.notes)) {
      s.power--;
      p.notes[a] =
        signs.filter((_, i) => channel[i] === a && p.signals[i]).join(", ") ||
        "normal";
    } else if (["yes", "no", "cut"].includes(a)) {
      if (a === "yes") {
        s.inside.push(s.next);
        if (s.next === 3) s.shield = true;
      }
      if (a === "cut" && !p.echo) s.errors++;
      s.next++;
      s.phase = "night_vigil";
      if (s.errors >= 2)
        end(
          "Interdição. A corregedoria encontrou dois inocentes nas celas de isolamento.",
        );
      else if (s.next % 2 === 0) {
        const echoes = s.inside.filter((i) => s.crew[i].echo).length;
        if (echoes >= 2 && !s.shield)
          end("Maré de vozes. Dois ecos copiaram o código da comporta.");
        else if (s.day === 5)
          end(
            s.inside.length - echoes >= 4
              ? "Travessia. Quatro mãos no guincho e a balsa deixa o cais."
              : "À deriva. Faltou gente para levantar a âncora.",
          );
        else {
          s.day++;
          s.power = 3;
          s.shield = false;
          s.phase = s.day === 4 ? "relay" : "radio_broadcast";
        }
      }
    } else return;
  } else if (s.phase === "relay" && a === "join")
    end(
      "Coro submarino. Você conecta o transmissor e passa a cantar com as boias.",
    );
  else if (s.phase === "relay" && a === "stay") s.phase = "radio_broadcast";
  else return;
  s.log.push(a);
}
export function restore({ seed, log }) {
  if (!Number.isInteger(seed) || !Array.isArray(log) || log.length > 80)
    throw Error();
  const s = create(seed);
  for (const a of log) {
    const n = s.log.length;
    step(s, a);
    if (n === s.log.length) throw Error();
  }
  return s;
}
