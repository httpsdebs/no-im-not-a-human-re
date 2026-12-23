// Ponto de Entrada Principal — Vigília Solar
// Autoria: Deborah Silvério (httpsdebs)

import { DitherRenderer } from './webglDither.js';
import { GameStateMachine } from './stateMachine.js';
import { AudioEngine } from './audioManager.js';

const canvas = document.getElementById('game-canvas');
const renderer = new DitherRenderer(canvas);
const game = new GameStateMachine(2026);
const audio = new AudioEngine();

// Elementos HUD e UI
const hudDay = document.getElementById('hud-day');
const hudPhase = document.getElementById('hud-phase');
const hudRoom = document.getElementById('hud-room');
const hudEnergy = document.getElementById('hud-energy');
const hudSheltered = document.getElementById('hud-sheltered');
const doorAlert = document.getElementById('door-alert');
const interactPrompt = document.getElementById('interact-prompt');
const interactText = document.getElementById('interact-text');

const titleScreen = document.getElementById('title-screen');
const dialogueBox = document.getElementById('dialogue-box');
const speakerName = document.getElementById('speaker-name');
const speakerRole = document.getElementById('speaker-role');
const dialogueText = document.getElementById('dialogue-text');
const dialogueChoices = document.getElementById('dialogue-choices');
const dialogueActions = document.getElementById('dialogue-actions');
const btnCloseDialogue = document.getElementById('btn-close-dialogue');

const polaroidOverlay = document.getElementById('polaroid-overlay');
const polaroidCard = document.getElementById('polaroid-card');
const polaroidCanvas = document.getElementById('polaroid-canvas');
const polaroidNotes = document.getElementById('polaroid-notes');

const endingScreen = document.getElementById('ending-screen');
const endingTitle = document.getElementById('ending-title');
const endingEpilogue = document.getElementById('ending-epilogue');
const endingStats = document.getElementById('ending-stats');

const devDrawer = document.getElementById('dev-drawer');
const devStateDump = document.getElementById('dev-state-dump');

let typewriterTimer = null;
let fullTextBuffer = '';

function typeText(text, onDone = null) {
  clearInterval(typewriterTimer);
  fullTextBuffer = text;
  dialogueText.textContent = '';
  renderer.setSceneState({ isTalking: true });

  let i = 0;
  typewriterTimer = setInterval(() => {
    i += 2;
    dialogueText.textContent = fullTextBuffer.slice(0, i);
    if (i >= fullTextBuffer.length) {
      clearInterval(typewriterTimer);
      renderer.setSceneState({ isTalking: false });
      if (onDone) onDone();
    }
  }, 18);
}

dialogueText.addEventListener('click', () => {
  if (dialogueText.textContent.length < fullTextBuffer.length) {
    clearInterval(typewriterTimer);
    dialogueText.textContent = fullTextBuffer;
    renderer.setSceneState({ isTalking: false });
  }
});

function syncHud() {
  const s = game.state;
  hudDay.textContent = `DIA 0${s.day} / 07`;
  hudPhase.textContent = s.phase;
  hudRoom.textContent = renderer.sceneState.room.toUpperCase();
  hudEnergy.textContent = `ENERGIA: ${'●'.repeat(s.energy)}${'○'.repeat(Math.max(0, 3 - s.energy))}`;
  hudSheltered.textContent = `ABRIGADOS: ${s.sheltered.length}`;

  renderer.setSceneState({
    hasCat: s.hasCat,
    catFed: s.catFedToday,
    kombuchaReady: s.kombuchaAvailable,
    coffeeReady: !s.coffeeUsedToday,
    doorKnocking: s.phase === 'NOITE' && Boolean(s.currentDoorVisitor),
    shelteredList: s.sheltered,
    paranoia: Math.min(1, 0.12 + s.day * 0.08 + s.innocentKills * 0.18)
  });

  if (s.phase === 'NOITE' && s.currentDoorVisitor && renderer.sceneState.mode === 'explore') {
    doorAlert.classList.remove('hidden');
  } else {
    doorAlert.classList.add('hidden');
  }

  devStateDump.textContent = JSON.stringify({
    seed: game.seed,
    day: s.day,
    phase: s.phase,
    energy: s.energy,
    playerPos: { x: Number(renderer.player.x.toFixed(2)), y: Number(renderer.player.y.toFixed(2)) },
    sheltered: s.sheltered.map((n) => ({ name: n.name, isVisitor: n.isVisitor }))
  }, null, 2);
}

function enterExploreMode() {
  dialogueBox.classList.add('hidden');
  polaroidOverlay.classList.add('hidden');
  btnCloseDialogue.classList.add('hidden');
  renderer.setSceneState({
    mode: 'explore',
    character: null,
    zoomTarget: null
  });
  audio.setDoorClosed(true);
  syncHud();
}

function openMorningBroadcast() {
  const bc = game.getDailyBroadcast();
  dialogueBox.classList.remove('hidden');
  btnCloseDialogue.classList.add('hidden');
  speakerName.textContent = 'TRANSMISSÃO DE EMERGÊNCIA';
  speakerRole.textContent = `DIA 0${game.state.day}`;
  dialogueChoices.innerHTML = '';
  dialogueActions.innerHTML = '';

  renderer.setSceneState({ mode: 'dialogue', character: null, zoomTarget: null });
  audio.setScene('day_house', game.state.day);
  typeText(bc.text);

  const btnWalk = document.createElement('button');
  btnWalk.type = 'button';
  btnWalk.className = 'action-btn action-btn-primary';
  btnWalk.textContent = 'LEVANTAR E ANDAR PELA CASA (SETAS / WASD)';
  btnWalk.onclick = () => {
    game.enterDayExploration();
    enterExploreMode();
  };
  dialogueActions.appendChild(btnWalk);
  syncHud();
}

function openNpcInspection(npc) {
  dialogueBox.classList.remove('hidden');
  btnCloseDialogue.classList.remove('hidden');
  speakerName.textContent = npc.name.toUpperCase();
  speakerRole.textContent = `${npc.role.toUpperCase()} · ABRIGADO`;
  dialogueChoices.innerHTML = '';
  dialogueActions.innerHTML = '';

  renderer.setSceneState({ mode: 'dialogue', character: npc, zoomTarget: null });
  audio.setScene('inspection_closeup', game.state.day);
  typeText(npc.houseLine || 'Estou aguardando suas ordens aqui dentro.');

  // Botões dos 6 exames físicos
  for (const tool of game.getInspectionTools()) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'action-btn';
    const doneTag = npc.inspected?.[tool.id] ? ` [${npc.inspected[tool.id]}]` : '';
    btn.textContent = `${tool.label} (-1)${doneTag}`;
    btn.disabled = game.state.energy <= 0;
    btn.onclick = () => {
      const res = game.inspectNpc(npc.id, tool.id);
      if (!res.ok) {
        typeText(res.msg);
        return;
      }
      if (tool.id === 'aura') {
        audio.playSfx('camera_flash');
        renderer.triggerAuraFlash();
        renderer.setSceneState({ mode: 'aura', character: npc, zoomTarget: 'aura' });
        showPolaroid(npc, res.positive, res.msg);
      } else {
        audio.playSfx('click');
        renderer.setSceneState({ mode: 'inspect', character: npc, zoomTarget: res.zoom });
      }
      typeText(res.msg);
      openNpcInspectionButtonsOnly(npc);
      syncHud();
    };
    dialogueChoices.appendChild(btn);
  }

  openNpcInspectionButtonsOnly(npc);
  syncHud();
}

function openNpcInspectionButtonsOnly(npc) {
  dialogueActions.innerHTML = '';

  const btnKeep = document.createElement('button');
  btnKeep.type = 'button';
  btnKeep.className = 'action-btn action-btn-primary';
  btnKeep.textContent = 'MANTER NA CASA [ESC]';
  btnKeep.onclick = () => enterExploreMode();

  const btnExpel = document.createElement('button');
  btnExpel.type = 'button';
  btnExpel.className = 'action-btn';
  btnExpel.textContent = 'EXPULSAR DA CASA';
  btnExpel.onclick = () => {
    const msg = game.expelNpc(npc.id);
    audio.playSfx('knock');
    enterExploreMode();
    if (msg) showQuickNotice(msg);
  };

  const btnShoot = document.createElement('button');
  btnShoot.type = 'button';
  btnShoot.className = 'action-btn action-btn-danger';
  btnShoot.textContent = 'ELIMINAR (ARMA)';
  btnShoot.onclick = () => {
    const res = game.eliminateNpc(npc.id);
    audio.playSfx('gunshot');
    renderer.triggerGunFlash();
    enterExploreMode();
    if (res) showQuickNotice(res.msg);
  };

  dialogueActions.append(btnKeep, btnExpel, btnShoot);
}

function showPolaroid(npc, isPositive, notes) {
  polaroidOverlay.classList.remove('hidden');
  polaroidCard.classList.remove('flipped');
  polaroidNotes.textContent = notes;
  const pCtx = polaroidCanvas.getContext('2d');
  pCtx.fillStyle = '#0c1f1a';
  pCtx.fillRect(0, 0, 200, 200);
  const portrait = renderer._getSculptedPortraitCanvas(npc, 0);
  pCtx.filter = 'invert(1) contrast(1.4)';
  pCtx.drawImage(portrait, 10, 0, 180, 200);
  pCtx.filter = 'none';
  if (isPositive) {
    pCtx.fillStyle = '#070807';
    pCtx.fillRect(68, 72, 64, 58);
  }
}

function showQuickNotice(text) {
  dialogueBox.classList.remove('hidden');
  btnCloseDialogue.classList.remove('hidden');
  speakerName.textContent = 'REGISTRO DA CASA';
  speakerRole.textContent = `DIA 0${game.state.day}`;
  dialogueChoices.innerHTML = '';
  dialogueActions.innerHTML = '';
  typeText(text);

  const btnOk = document.createElement('button');
  btnOk.type = 'button';
  btnOk.className = 'action-btn action-btn-primary';
  btnOk.textContent = 'CONTINUAR ANDANDO [ESC]';
  btnOk.onclick = () => enterExploreMode();
  dialogueActions.appendChild(btnOk);
  syncHud();
}

function beginNightPhase() {
  const first = game.startNight();
  audio.playSfx('knock');
  renderer.triggerKnockShake();
  audio.setScene('night_peephole', game.state.day);
  enterExploreMode();
  if (first) {
    showQuickNotice('ANOITECEU. Alguém está batendo na porta principal (TOC TOC TOC). Caminhe pelo corredor até a porta à direita e aperte ESPAÇO para olhar pelo olho mágico.');
  }
}

function openPeepholeDoor() {
  const v = game.state.currentDoorVisitor;
  if (!v) return;

  dialogueBox.classList.remove('hidden');
  btnCloseDialogue.classList.remove('hidden');
  speakerName.textContent = `${v.name.toUpperCase()} (LADO DE FORA)`;
  speakerRole.textContent = 'OLHO MÁGICO';
  dialogueChoices.innerHTML = '';
  dialogueActions.innerHTML = '';

  renderer.setSceneState({ mode: 'peephole', character: v, zoomTarget: null });
  audio.setDoorClosed(false);
  typeText(`"${v.knockText}"`);

  (v.questions || []).forEach((item, idx) => {
    const qBtn = document.createElement('button');
    qBtn.type = 'button';
    qBtn.className = 'action-btn';
    qBtn.textContent = `PERGUNTA ${idx + 1}: ${item.q}`;
    qBtn.onclick = () => {
      qBtn.disabled = true;
      typeText(`"${item.a}"`);
    };
    dialogueChoices.appendChild(qBtn);
  });

  const btnOpen = document.createElement('button');
  btnOpen.type = 'button';
  btnOpen.className = 'action-btn action-btn-primary';
  btnOpen.textContent = v.faction === 'fema' ? 'ENTREGAR ABRIGADO' : 'ABRIR A PORTA';
  btnOpen.onclick = () => handleDoorChoice(true);

  const btnRefuse = document.createElement('button');
  btnRefuse.type = 'button';
  btnRefuse.className = 'action-btn action-btn-danger';
  btnRefuse.textContent = 'RECUSAR ENTRADA';
  btnRefuse.onclick = () => handleDoorChoice(false);

  dialogueActions.append(btnOpen, btnRefuse);
  syncHud();
}

function handleDoorChoice(accept) {
  const res = game.resolveDoorDecision(accept);
  if (res.ending) {
    showEnding(res.ending);
    return;
  }
  if (!res.done && res.nextVisitor) {
    audio.playSfx('knock');
    renderer.triggerKnockShake();
    openPeepholeDoor();
    typeText(`${res.feedback} Nova batida na porta: "${res.nextVisitor.knockText}"`);
    return;
  }
  if (res.dawnReport) {
    openMorningBroadcast();
    typeText(`${res.dawnReport}\n\n${game.getDailyBroadcast().text}`);
  }
}

function showEnding(ending) {
  dialogueBox.classList.add('hidden');
  endingScreen.classList.remove('hidden');
  endingTitle.textContent = ending.title;
  endingEpilogue.textContent = ending.epilogue;
  endingStats.textContent = `Dias sobrevividos: ${game.state.day}/7 · Sobreviventes abrigados: ${game.state.sheltered.length} · Visitantes eliminados: ${game.state.visitorsEliminated} · Inocentes executados: ${game.state.innocentKills}`;
  renderer.setSceneState({ mode: 'ending', character: null });
  audio.setScene(`ending_${ending.trackPrefix}`, game.state.day);
  syncHud();
}

function triggerCurrentInteraction() {
  if (renderer.sceneState.mode !== 'explore') return;
  const target = renderer.activeInteractable;
  if (!target) return;

  audio.playSfx('click');
  if (target.type === 'tv') {
    if (game.state.phase === 'MANHÃ') {
      openMorningBroadcast();
    } else {
      showQuickNotice(`${game.getDailyBroadcast().text}\n\nDeseja trancar todas as janelas e encerrar o dia para aguardar a noite?`, true);
      const btnNight = document.createElement('button');
      btnNight.type = 'button';
      btnNight.className = 'action-btn action-btn-danger';
      btnNight.textContent = 'ANOITECER / TRANCAR PORTAS';
      btnNight.onclick = () => beginNightPhase();
      dialogueActions.appendChild(btnNight);
    }
  } else if (target.type === 'door') {
    if (game.state.phase === 'NOITE' && game.state.currentDoorVisitor) {
      openPeepholeDoor();
    } else if (game.state.phase === 'DIA') {
      showQuickNotice('O sol ainda queima lá fora. Deseja trancar a porta e avançar para a noite?');
      const btnNight = document.createElement('button');
      btnNight.type = 'button';
      btnNight.className = 'action-btn action-btn-danger';
      btnNight.textContent = 'ANOITECER AGORA';
      btnNight.onclick = () => beginNightPhase();
      dialogueActions.appendChild(btnNight);
    } else {
      showQuickNotice('A porta está trancada com tábuas e ferrolhos.');
    }
  } else if (target.type === 'coffee') {
    const res = game.drinkCoffee();
    showQuickNotice(res.msg);
  } else if (target.type === 'kombucha') {
    const res = game.useKombuchaSave();
    showQuickNotice(res.msg);
  } else if (target.type === 'cat') {
    const res = game.feedCat();
    showQuickNotice(res.msg);
  } else if (target.type === 'npc' && target.npc) {
    openNpcInspection(target.npc);
  }
}

// Callbacks do motor 2.5D
renderer.onRoomChange = () => syncHud();
renderer.onStepSound = () => audio.playSfx('click');
renderer.onInteractTargetChange = (target) => {
  if (target && renderer.sceneState.mode === 'explore') {
    interactText.textContent = `[ ESPAÇO / E ] ${target.label}`;
    interactPrompt.classList.remove('hidden');
  } else {
    interactPrompt.classList.add('hidden');
  }
};

// Teclado: Setas, WASD, Espaço/E, ESC e F2
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  renderer.setKeyState(e.code, true);

  if (e.code === 'Space' || e.code === 'KeyE') {
    triggerCurrentInteraction();
  } else if (e.code === 'Escape' && renderer.sceneState.mode !== 'explore' && !titleScreen.classList.contains('hidden') === false) {
    if (game.state.phase !== 'FIM') enterExploreMode();
  } else if (e.code === 'F2') {
    devDrawer.classList.toggle('hidden');
  }
});

window.addEventListener('keyup', (e) => {
  renderer.setKeyState(e.code, false);
});

// Botões visuais de navegação (para clique ou toque no celular)
document.querySelectorAll('.nav-key').forEach((btn) => {
  const code = btn.dataset.key;
  const press = () => {
    btn.classList.add('active');
    if (code === 'Space') triggerCurrentInteraction();
    else renderer.setKeyState(code, true);
  };
  const release = () => {
    btn.classList.remove('active');
    renderer.setKeyState(code, false);
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
});

// Botões de interface
document.getElementById('btn-start-game').addEventListener('click', async () => {
  await audio.unlock();
  titleScreen.classList.add('hidden');
  game.reset(game.seed);
  openMorningBroadcast();
});

document.getElementById('btn-load-manual').addEventListener('click', async () => {
  await audio.unlock();
  if (game.loadManualSave()) {
    titleScreen.classList.add('hidden');
    enterExploreMode();
    showQuickNotice('Registro manual da Kombucha restaurado.');
  } else {
    alert('Nenhum registro manual salvo encontrado.');
  }
});

document.getElementById('btn-restart').addEventListener('click', () => {
  endingScreen.classList.add('hidden');
  game.reset(game.seed + 1);
  openMorningBroadcast();
});

btnCloseDialogue.addEventListener('click', () => enterExploreMode());

polaroidCard.addEventListener('click', () => polaroidCard.classList.toggle('flipped'));
document.getElementById('btn-close-polaroid').addEventListener('click', () => {
  polaroidOverlay.classList.add('hidden');
});

document.getElementById('trilha-folder-input').addEventListener('change', async (e) => {
  await audio.unlock();
  const count = audio.loadLocalFolder(e.target.files);
  if (count > 0) showQuickNotice(`${count} faixas locais carregadas na trilha sonora.`);
});

document.getElementById('btn-mute').addEventListener('click', async (e) => {
  await audio.unlock();
  const muted = audio.toggleMute();
  e.target.textContent = muted ? 'SOM: OFF' : 'SOM: ON';
});

document.getElementById('btn-dev').addEventListener('click', () => devDrawer.classList.toggle('hidden'));
document.getElementById('btn-close-dev').addEventListener('click', () => devDrawer.classList.add('hidden'));
document.getElementById('btn-dev-apply-seed').addEventListener('click', () => {
  const val = Number(document.getElementById('dev-seed-input').value) || 2026;
  game.reset(val);
  openMorningBroadcast();
});
document.getElementById('btn-dev-next-night').addEventListener('click', () => beginNightPhase());

syncHud();
