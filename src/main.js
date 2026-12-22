import { create, step, restore, signs, tools, odds } from "./stateMachine.js";
import { monitor } from "./webglDither.js";
import * as audio from "./audioManager.js";
const $ = (q) => document.querySelector(q),
  draw = monitor($("canvas"));
let s = create(crypto.getRandomValues(new Uint32Array(1))[0]);
function button(label, a, style = "") {
  const b = document.createElement("button");
  b.textContent = label;
  b.className = style;
  b.onclick = () => {
    if (a === "start") audio.toggle(true);
    step(s, a);
    render(a);
  };
  $("#actions").append(b);
  return b;
}
function render(a) {
  const p = s.crew[Math.min(9, s.next)],
    photo = $("#photo");
  photo.classList.remove("flip", "reveal");
  void photo.offsetWidth;
  photo.classList.add("reveal");
  draw(p, a === 5);
  audio.update(
    s.phase === "relay" ? "radio_broadcast" : s.phase,
    s.day + s.errors,
  );
  $("#actions").replaceChildren();
  $("#status").textContent =
    "CICLO 0" + s.day + " / 05     •     ENERGIA " + s.power + "/3";
  $("#tag").textContent =
    a === 5 ? "FOTO ESPECTRAL" : "FITA " + String(s.next + 1).padStart(2, "0");
  let title, story;
  switch (s.phase) {
    case "menu":
      title = "Última balsa";
      story =
        "O mar aprendeu a imitar nossas vozes. Recrute quatro humanos em cinco noites. Dois ecos a bordo abrem a comporta. Você tem três exames por noite para duas pessoas.";
      button("Iniciar vigília →", "start", "primary");
      break;
    case "radio_broadcast":
      title = "Rádio costeira";
      story =
        "Boletim 0" +
        s.day +
        " — Sinais associados aos ecos: " +
        signs.slice(2 * s.day - 2, 2 * s.day).join(" e ") +
        ". O sal também deixa marcas em humanos.";
      button("Sintonizar 91,9 FM", "tune", "primary");
      break;
    case "night_vigil":
      title = "Batidas no cais";
      story = "Há alguém na eclusa. Chamada " + ((s.next % 2) + 1) + " de 2.";
      button("Olho mágico [O]", "open", "primary");
      break;
    case "inspection":
      title = p.name;
      story =
        [
          "“Acendi o farol. Alguém respondeu do fundo.”",
          "“Eu ouvi meu nome no casco.”",
          "“Não me deixe aqui com a maré.”",
          "“Meu fusível bloqueia os ecos por uma noite.”",
        ][s.next] || "“A voz no rádio é a minha. Eu nunca entrei na cabine.”";
      tools.forEach(
        (t, i) =>
          (button(i + 1 + " " + t, i).disabled = !s.power || i in p.notes),
      );
      button("Autorizar entrada", "yes", "primary");
      button("Recusar", "no");
      button("Eliminar da fila", "cut", "danger");
      story += " Isolar dois inocentes encerra a missão.";
      break;
    case "relay":
      title = "Canal pirata";
      story = "O coro das boias oferece uma saída. Abandonar a balsa?";
      button("Entrar no coro", "join");
      button("Cortar sinal", "stay");
      break;
    case "ending":
      title = "Fim da vigília";
      story = s.result;
      button("Outra maré", "again").onclick = () => {
        s = create(crypto.getRandomValues(new Uint32Array(1))[0]);
        render();
      };
  }
  $("h1").textContent = title;
  $("#story").textContent = story;
  const notes = Object.entries(p.notes)
    .map(([i, v]) => tools[i] + " • " + v)
    .join(" / ");
  $("#notes").textContent = s.phase === "inspection" ? notes : "";
  $("#back").textContent =
    p.name +
    "\n" +
    (notes || "Sem exames") +
    "\n" +
    (Object.values(p.notes).some((v) => v !== "normal")
      ? "Indício inconclusivo. Confira outro canal."
      : "Sem contradições registradas.");
  $("#crew").replaceChildren();
  for (const i of s.inside) {
    const q = s.crew[i],
      b = document.createElement("button");
    b.textContent = q.name;
    b.onclick = () => {
      b.classList.toggle("flip");
      b.replaceChildren(document.createElement("span"));
      b.firstChild.style.display = "block";
      b.firstChild.style.transform = b.className ? "rotateY(180deg)" : "none";
      b.firstChild.textContent = b.className
        ? Object.values(q.notes).join(" / ") || "Sem exames"
        : q.name;
    };
    $("#crew").append(b);
  }
  if (s.shield) $("#crew").append("Fusível ativo");
}
$("#photo").onclick = () => $("#photo").classList.toggle("flip");
$("#inspect").onclick = () => {
  $("#seed").value = s.seed;
  $("pre").textContent =
    "Menu → rádio → vigília ⇄ inspeção → rádio ou fim\nApós o ciclo 3 → canal pirata → rádio ou fim\n\nSinal / humano / eco\n" +
    signs.map((v, i) => v + "  " + odds[i].join("% / ") + "%").join("\n") +
    "\n" +
    JSON.stringify(s, null, 2);
  $("#lab").showModal();
};
$("#reset").onclick = () => {
  s = create(Number($("#seed").value));
  $("#lab").close();
  render();
};
$("#save").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(s)], { type: "application/json" }),
  );
  link.download = "posto9-" + s.seed + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
$("#load").onchange = (e) => {
  const r = new FileReader();
  r.onload = () => {
    try {
      s = restore(JSON.parse(r.result));
      $("#lab").close();
      render();
    } catch {
      alert("Registro inválido");
    }
  };
  if (e.target.files.length) r.readAsText(e.target.files[0]);
};
$("#sound").onclick = () => $("#audio").showModal();
document
  .querySelectorAll(".close")
  .forEach((b) => (b.onclick = () => b.parentNode.close()));
for (const key in audio.SOUNDTRACK_TRACKS)
  $("select").add(new Option(key, key));
$("#mute").onclick = () => audio.toggle();
async function bind(v) {
  try {
    await audio.assign($("select").value, v);
    $("#info").textContent = "Configuração atualizada.";
  } catch {
    $("#info").textContent = "Confira o arquivo ou ID.";
  }
}
$("#file").onchange = (e) => bind(e.target.files[0]);
$("#drop").ondragover = (e) => e.preventDefault();
$("#drop").ondrop = (e) => {
  e.preventDefault();
  bind(e.dataTransfer.files[0]);
};
$("#apply").onclick = () => bind($("#url").value);
document.onkeydown = (e) => {
  if (e.repeat || $("dialog[open]") || e.ctrlKey || e.metaKey) return;
  if (e.key === "i") $("#inspect").click();
  if (e.key === "o" && s.phase === "night_vigil") $("#actions button").click();
  if (s.phase === "inspection" && /^[1-6]$/.test(e.key))
    $("#actions").children[e.key - 1].click();
};
document.addEventListener("click", (e) => {
  if (
    e.target.closest("button") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    $("main").animate(
      [
        { translate: "0 4px" },
        { translate: "0 -2px" },
        { translate: "0 1px" },
        { translate: "0 0" },
      ],
      260,
    );
});
render();
