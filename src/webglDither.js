// Motor Gráfico WebGL2 + Casa Walkable 2.5D (Setas/WASD) + Retratos Heightmap Chiaroscuro + Stop-Motion 11 FPS
// Autoria: Deborah Silvério (httpsdebs)

export const LOW_RES_W = 480;
export const LOW_RES_H = 270;
export const STOP_MOTION_FPS = 11;

// Mapa 16x16 da Casa (1=Parede Reboco, 2=Janela Vedada Tábuas, 3=Porta Principal/Olho Mágico, 4=Parede Cozinha/Porão, 0=Livre)
const HOUSE_MAP = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,0,1,0,0,0,0,0,1,0,0,0,1],
  [2,0,0,0,0,1,0,0,0,0,0,1,0,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [2,0,0,0,0,1,0,0,0,0,0,1,0,0,0,1],
  [1,1,0,1,1,1,1,0,1,1,1,1,1,0,1,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,1,0,1,1,1,1,0,1,1,1,1,1,0,1,1],
  [4,0,0,0,0,4,0,0,0,0,4,0,0,0,0,4],
  [4,0,0,0,0,4,0,0,0,0,4,0,0,0,0,4],
  [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
  [4,0,0,0,0,4,0,0,0,0,4,0,0,0,0,4],
  [4,0,0,0,0,4,0,0,0,0,4,0,0,0,0,4],
  [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4]
];

function hash2D(ix, iy, seed = 1) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed = 1) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x, y, seed = 1, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq, seed + i * 31);
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

export class DitherRenderer {
  constructor(canvas = null) {
    this.canvas = null;
    this.gl = null;
    this.program = null;
    this.texture = null;

    this.offscreen = document.createElement('canvas');
    this.offscreen.width = LOW_RES_W;
    this.offscreen.height = LOW_RES_H;
    this.ctx2d = this.offscreen.getContext('2d', { alpha: false });
    this.ctx2d.imageSmoothingEnabled = false;

    // Cache de texturas orgânicas (retratos heightmap chiaroscuro e close-ups)
    this.portraitCache = new Map();
    this.macroCache = new Map();

    // Estado de navegação em primeira pessoa dentro da casa
    this.player = {
      x: 3.5,
      y: 2.8,
      angle: 0.25,
      walkPhase: 0,
      moving: false
    };
    this.keys = new Set();
    this.onRoomChange = null;
    this.onInteractTargetChange = null;
    this.onStepSound = null;
    this.activeInteractable = null;

    this.pointer = { x: 0.5, y: 0.48, targetX: 0.5, targetY: 0.48 };
    this.stopMotionStep = 0;
    this.lastStepTime = 0;
    this.shakeAmount = 0;
    this.flashAmount = 0;
    this.gunFlashAmount = 0;
    this.paused = false;
    this.rafId = null;
    this._eventsBound = false;

    this.sceneState = {
      mode: 'menu', // 'menu' | 'explore' | 'dialogue' | 'inspect' | 'peephole' | 'aura' | 'ending'
      room: 'Sala de Estar',
      character: null,
      zoomTarget: null,
      paranoia: 0.15,
      hasCat: false,
      catFed: false,
      kombuchaReady: true,
      coffeeReady: true,
      doorKnocking: false,
      isTalking: false,
      shelteredList: []
    };

    if (canvas) this.init(canvas);
  }

  init(canvas) {
    if (!canvas) return;
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: false });
    this._setupWebGL();
    this._bindEvents();
    this.resize();
    if (!this.rafId) this._loop(performance.now());
  }

  _bindEvents() {
    if (this._eventsBound) return;
    this._eventsBound = true;

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', (e) => {
      this.pointer.targetX = e.clientX / Math.max(1, window.innerWidth);
      this.pointer.targetY = e.clientY / Math.max(1, window.innerHeight);
    }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      this.paused = document.hidden;
    });
  }

  setKeyState(code, isDown) {
    if (isDown) this.keys.add(code);
    else this.keys.delete(code);
  }

  resize() {
    if (!this.canvas || !this.gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    this.canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  setSceneState(nextState = {}) {
    Object.assign(this.sceneState, nextState);
  }

  triggerKnockShake() { this.shakeAmount = 1.0; }
  triggerAuraFlash() { this.flashAmount = 1.0; }
  triggerGunFlash() { this.gunFlashAmount = 1.0; this.shakeAmount = 1.3; }

  _setupWebGL() {
    const gl = this.gl;
    if (!gl) return;

    const vs = `#version 300 es
      in vec2 a_pos;
      out vec2 v_uv;
      void main() {
        v_uv = a_pos * 0.5 + 0.5;
        v_uv.y = 1.0 - v_uv.y;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fs = `#version 300 es
      precision highp float;
      in vec2 v_uv;
      out vec4 fragColor;

      uniform sampler2D u_tex;
      uniform float u_step;
      uniform float u_peephole;
      uniform float u_aura;
      uniform float u_flash;
      uniform float u_gun_flash;
      uniform float u_paranoia;
      uniform vec2 u_shake;

      float bayer4x4(vec2 pos) {
        int x = int(mod(pos.x, 4.0));
        int y = int(mod(pos.y, 4.0));
        int index = y * 4 + x;
        float m[16] = float[16](
           0.0,  8.0,  2.0, 10.0,
          12.0,  4.0, 14.0,  6.0,
           3.0, 11.0,  1.0,  9.0,
          15.0,  7.0, 13.0,  5.0
        );
        return (m[index] + 0.5) / 16.0;
      }

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec2 uv = v_uv + u_shake;
        vec2 centered = uv * 2.0 - 1.0;
        uv = centered * (1.0 + 0.035 * dot(centered, centered)) * 0.5 + 0.5;

        float peepMask = 1.0;
        float peepRing = 0.0;
        if (u_peephole > 0.5) {
          vec2 p = (uv - 0.5) * vec2(1.777, 1.0);
          float r = length(p);
          float lens = 1.0 + r * r * 1.15;
          uv = (p * lens) / vec2(1.777, 1.0) + 0.5;
          peepMask = 1.0 - smoothstep(0.41, 0.445, r);
          peepRing = smoothstep(0.39, 0.415, r) * (1.0 - smoothstep(0.415, 0.445, r));
        }

        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
          fragColor = vec4(0.02, 0.022, 0.02, 1.0);
          return;
        }

        vec2 grid = vec2(480.0, 270.0);
        float shift = (0.0014 + u_paranoia * 0.003) * length(centered);
        float rCol = texture(u_tex, uv + vec2(shift, 0.0)).r;
        float gCol = texture(u_tex, uv).g;
        float bCol = texture(u_tex, uv - vec2(shift, 0.0)).b;
        vec3 col = vec3(rCol, gCol, bCol);

        float grain = (hash(floor(uv * grid) + u_step * 19.0) - 0.5) * (0.085 + u_paranoia * 0.065);
        float lum = clamp(dot(col, vec3(0.299, 0.587, 0.114)) + grain, 0.0, 1.0);

        float threshold = bayer4x4(floor(uv * grid));
        float dithered = floor(lum * 5.0 + threshold) / 5.0;

        vec3 c0 = vec3(0.030, 0.034, 0.030);
        vec3 c1 = vec3(0.210, 0.245, 0.160);
        vec3 c2 = vec3(0.605, 0.475, 0.265);
        vec3 c3 = vec3(0.865, 0.825, 0.725);

        vec3 graded = mix(c0, c1, smoothstep(0.0, 0.34, dithered));
        graded = mix(graded, c2, smoothstep(0.34, 0.70, dithered));
        graded = mix(graded, c3, smoothstep(0.70, 1.0, dithered));

        float redness = max(0.0, col.r - max(col.g, col.b) * 1.22);
        graded = mix(graded, vec3(0.65, 0.12, 0.12), clamp(redness * 2.5, 0.0, 0.90));

        if (u_aura > 0.5) {
          graded = vec3(0.16, 0.68, 0.52) * (1.0 - dithered) + vec3(0.78, 0.48, 0.18) * dithered;
          if (lum < 0.17) graded = vec3(0.018, 0.018, 0.02);
        }

        float scan = 0.92 + 0.08 * sin(uv.y * 270.0 * 3.14159);
        float vig = 1.0 - smoothstep(0.48, 1.18, length(centered));
        graded *= scan * vig * peepMask;
        graded += vec3(0.22, 0.20, 0.16) * peepRing;
        graded = mix(graded, vec3(0.97, 0.95, 0.90), u_flash);
        graded = mix(graded, vec3(0.95, 0.38, 0.16), u_gun_flash);

        fragColor = vec4(graded, 1.0);
      }
    `;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this.program = prog;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  // Atualiza posição do jogador com Setas / WASD e verifica objetos/pessoas próximos
  _updatePlayerMovement(dt) {
    if (this.sceneState.mode !== 'explore') {
      this.player.moving = false;
      return;
    }

    const turnSpeed = 2.15 * dt;
    const moveSpeed = 3.15 * dt;
    let moved = false;

    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) {
      this.player.angle -= turnSpeed;
    }
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) {
      this.player.angle += turnSpeed;
    }

    let forward = 0;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) forward += 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) forward -= 1;

    if (forward !== 0) {
      const nx = this.player.x + Math.cos(this.player.angle) * moveSpeed * forward;
      const ny = this.player.y + Math.sin(this.player.angle) * moveSpeed * forward;
      const pad = 0.28;
      if (this._isWalkable(nx + Math.sign(nx - this.player.x) * pad, this.player.y)) {
        this.player.x = nx;
        moved = true;
      }
      if (this._isWalkable(this.player.x, ny + Math.sign(ny - this.player.y) * pad)) {
        this.player.y = ny;
        moved = true;
      }
    }

    this.player.moving = moved;
    if (moved) {
      const prevStep = Math.floor(this.player.walkPhase / Math.PI);
      this.player.walkPhase += dt * 9.5;
      const nextStep = Math.floor(this.player.walkPhase / Math.PI);
      if (nextStep !== prevStep && this.onStepSound) {
        this.onStepSound();
      }
    }

    // Identifica cômodo atual pelas coordenadas
    const rx = Math.floor(this.player.x);
    const ry = Math.floor(this.player.y);
    let currentRoom = 'Corredor Principal';
    if (ry <= 4 && rx <= 5) currentRoom = 'Sala de Estar';
    else if (ry <= 4 && rx >= 11) currentRoom = 'Quarto Vedado';
    else if (ry >= 10 && rx <= 5) currentRoom = 'Cozinha';
    else if (ry >= 10 && rx >= 11) currentRoom = 'Porão';

    if (currentRoom !== this.sceneState.room) {
      this.sceneState.room = currentRoom;
      if (this.onRoomChange) this.onRoomChange(currentRoom);
    }

    // Verifica alvos interativos no campo de visão
    this._scanInteractables();
  }

  _isWalkable(x, y) {
    const gx = Math.floor(x);
    const gy = Math.floor(y);
    if (gy < 0 || gy >= HOUSE_MAP.length || gx < 0 || gx >= HOUSE_MAP[0].length) return false;
    return HOUSE_MAP[gy][gx] === 0;
  }

  _getWorldEntities() {
    const entities = [
      { id: 'tv', type: 'tv', label: 'TV DE EMERGÊNCIA', x: 2.3, y: 1.6 },
      { id: 'door', type: 'door', label: 'PORTA PRINCIPAL (OLHO MÁGICO)', x: 14.3, y: 7.5 },
      { id: 'coffee', type: 'coffee', label: 'CAFETEIRA (+1 ENERGIA)', x: 2.2, y: 11.4 },
      { id: 'kombucha', type: 'kombucha', label: 'GARRAFA DE KOMBUCHA (SALVAR)', x: 4.1, y: 13.6 }
    ];
    if (this.sceneState.hasCat) {
      entities.push({ id: 'cat', type: 'cat', label: 'GATO PRETO & POTE DE RAÇÃO', x: 11.5, y: 7.5 });
    }

    // Posições fixas dentro dos cômodos para cada morador abrigado
    const slots = [
      { room: 'Sala de Estar', x: 4.2, y: 3.6 },
      { room: 'Cozinha', x: 3.4, y: 12.2 },
      { room: 'Corredor Principal', x: 8.5, y: 7.4 },
      { room: 'Porão', x: 13.2, y: 12.6 },
      { room: 'Quarto Vedado', x: 13.2, y: 2.8 }
    ];

    (this.sceneState.shelteredList || []).forEach((npc, idx) => {
      const slot = slots[idx % slots.length];
      entities.push({
        id: npc.id,
        type: 'npc',
        label: `${npc.name.toUpperCase()} (${slot.room.toUpperCase()})`,
        x: slot.x,
        y: slot.y,
        npc
      });
    });

    return entities;
  }

  _scanInteractables() {
    const entities = this._getWorldEntities();
    let best = null;
    let bestScore = Infinity;

    for (const ent of entities) {
      const dx = ent.x - this.player.x;
      const dy = ent.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 2.35) continue;

      let angDiff = Math.atan2(dy, dx) - this.player.angle;
      while (angDiff > Math.PI) angDiff -= Math.PI * 2;
      while (angDiff < -Math.PI) angDiff += Math.PI * 2;

      if (Math.abs(angDiff) < 0.72) {
        const score = dist + Math.abs(angDiff);
        if (score < bestScore) {
          bestScore = score;
          best = ent;
        }
      }
    }

    const prevId = this.activeInteractable?.id || null;
    const nextId = best?.id || null;
    this.activeInteractable = best;
    if (prevId !== nextId && this.onInteractTargetChange) {
      this.onInteractTargetChange(best);
    }
  }

  // Gera retrato esculpido por campo de altura 3D + ruído orgânico fBm (zero formas geométricas!)
  _getSculptedPortraitCanvas(char, stepMod) {
    const key = `${char.id || char.name}_${stepMod}`;
    if (this.portraitCache.has(key)) return this.portraitCache.get(key);

    const W = 180;
    const H = 220;
    const cvs = document.createElement('canvas');
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext('2d');
    const img = ctx.createImageData(W, H);
    const data = img.data;

    const seed = Number(char.seed) || 42;
    const app = char.appearance || {};
    const sym = char.symptoms || {};

    const faceW = app.face === 'elongated' ? 0.36 : app.face === 'round' ? 0.48 : 0.42;
    const faceH = app.face === 'elongated' ? 0.56 : 0.47;
    const blink = stepMod === 3;
    const mouthOpen = stepMod === 1 || Boolean(sym.teeth) || Boolean(char.is_alpha);
    const eyeShift = sym.eyes ? (stepMod % 2 === 0 ? -0.025 : 0.025) : 0;

    // Direção de luz dramática vinda de baixo-esquerda (lanterna no escuro)
    const lx = -0.52;
    const ly = 0.38;
    const lz = 0.76;

    const sampleHeight = (nx, ny) => {
      // Distorção orgânica assimétrica no contorno
      const warpX = (fbm2D(nx * 4.5, ny * 4.5, seed, 3) - 0.5) * 0.055;
      const warpY = (fbm2D(nx * 4.5 + 9, ny * 4.5 - 4, seed + 7, 3) - 0.5) * 0.055;
      const x = nx + warpX;
      const y = ny + warpY;

      // Crânio + mandíbula esculpida
      const jawTaper = y > 0 ? 1.0 - y * (app.face === 'square' ? 0.22 : 0.44) : 1.0;
      const rx = x / (faceW * Math.max(0.45, jawTaper));
      const ry = (y + 0.05) / faceH;
      const skullDist = Math.hypot(rx, ry);

      // Tronco / ombros
      const shoulderY = (y - 0.62) / 0.42;
      const shoulderX = x / 0.88;
      const torsoDist = Math.hypot(shoulderX, shoulderY);

      // Pescoço
      const neckDist = Math.max(Math.abs(x) / 0.17, Math.abs(y - 0.44) / 0.24);

      if (skullDist > 1.04 && torsoDist > 1.0 && neckDist > 1.0) return -1;

      let h = 0.15;
      if (torsoDist <= 1.0) {
        const folds = Math.sin(x * 26 + fbm2D(x * 6, y * 6, seed + 21, 2) * 3) * 0.06;
        h = Math.max(h, (1 - torsoDist * torsoDist) * 0.48 + folds);
      }
      if (neckDist <= 1.0) {
        const tendon = Math.exp(-Math.pow((Math.abs(x) - 0.07) * 28, 2)) * 0.08;
        h = Math.max(h, 0.36 + tendon);
      }
      if (skullDist <= 1.04) {
        let headH = Math.sqrt(Math.max(0, 1.05 - skullDist * skullDist)) * 0.88;

        // Maçãs do rosto salientes e bochechas encovadas
        const cheek = Math.exp(-((Math.abs(x) - 0.21) ** 2 * 65 + (y - 0.02) ** 2 * 55)) * 0.16;
        const hollow = Math.exp(-((Math.abs(x) - 0.22) ** 2 * 55 + (y - 0.16) ** 2 * 45)) * 0.15;
        headH += cheek - hollow;

        // Órbitas oculares profundas
        for (const side of [-1, 1]) {
          const ex = x - side * 0.155;
          const ey = y + 0.11;
          const socket = Math.exp(-(ex * ex * 190 + ey * ey * 320));
          headH -= socket * 0.34;
          if (!blink) {
            const eyeball = Math.exp(-(ex * ex * 380 + ey * ey * 720));
            headH += eyeball * 0.26;
          }
        }

        // Arcada supraciliar (sobrancelhas)
        const brow = Math.exp(-((y + 0.185 + Math.abs(x) * 0.08) ** 2 * 700)) * (Math.abs(x) < 0.29 ? 0.12 : 0);
        headH += brow;

        // Ponte e ponta do nariz esculpidas
        const noseBridge = Math.exp(-(x * x * 420 + ((y + 0.01) / 0.14) ** 2)) * 0.28;
        const noseTip = Math.exp(-(x * x * 240 + (y - 0.09) ** 2 * 450)) * 0.22;
        headH += noseBridge + noseTip;

        // Cavidade da boca e lábios
        const mouthRx = x / (mouthOpen ? 0.18 : 0.14);
        const mouthRy = (y - 0.24) / (mouthOpen ? 0.065 : 0.022);
        const mouthD = Math.hypot(mouthRx, mouthRy);
        if (mouthD < 1.0) {
          headH -= (1 - mouthD) * 0.28;
        }

        // Poros, rugas e textura granulada de pele
        const grain = (fbm2D(nx * 28, ny * 28, seed + 99, 3) - 0.5) * 0.09;
        h = Math.max(h, headH + grain);
      }
      return h;
    };

    const eps = 2 / W;
    for (let py = 0; py < H; py++) {
      const ny = (py / H) * 2 - 1;
      for (let px = 0; px < W; px++) {
        const nx = (px / W) * 2 - 1;
        const idx = (py * W + px) * 4;
        const hC = sampleHeight(nx, ny);
        if (hC < 0) {
          data[idx + 3] = 0;
          continue;
        }

        const hR = sampleHeight(nx + eps, ny);
        const hD = sampleHeight(nx, ny + eps);
        const dx = (hR < 0 ? hC : hR) - hC;
        const dy = (hD < 0 ? hC : hD) - hC;
        const invLen = 1 / Math.hypot(dx * 5.2, dy * 5.2, 1);
        const normX = -dx * 5.2 * invLen;
        const normY = -dy * 5.2 * invLen;
        const normZ = invLen;

        // Iluminação difusa chiaroscuro + oclusão ambiental
        let shade = Math.max(0.05, normX * lx + normY * ly + normZ * lz);
        shade = Math.pow(shade, 1.28) * Math.min(1.15, hC * 1.35);

        // Cabelo fibroso escuro no topo
        if (app.hair !== 'bald' && ny < -faceH * 0.52) {
          const strand = fbm2D(nx * 44, ny * 12, seed + 55, 2);
          shade *= 0.22 + strand * 0.25;
        }

        let r = 175 * shade;
        let g = 162 * shade;
        let b = 132 * shade;

        // Detalhes anatômicos internos (olhos e dentes)
        for (const side of [-1, 1]) {
          const ex = nx - side * 0.155;
          const ey = ny + 0.11;
          if (!blink && (ex * ex * 380 + ey * ey * 720) < 0.75) {
            r = sym.eyes ? 195 : 228;
            g = sym.eyes ? 38 : 220;
            b = sym.eyes ? 38 : 196;
            const pxDist = Math.hypot(ex - eyeShift, ey);
            if (pxDist < 0.022) {
              r = 12; g = 13; b = 12;
            }
          }
        }

        // Dentes visíveis na abertura da boca
        if (mouthOpen && Math.abs(nx) < 0.14 && Math.abs(ny - 0.24) < 0.042) {
          const toothGap = Math.abs(Math.sin(nx * 95));
          if (toothGap > 0.22) {
            r = sym.teeth ? 245 : 178;
            g = sym.teeth ? 242 : 166;
            b = sym.teeth ? 232 : 134;
          } else {
            r = sym.teeth ? 148 : 24;
            g = 22;
            b = 22;
          }
        }

        data[idx] = Math.min(255, Math.max(0, r));
        data[idx + 1] = Math.min(255, Math.max(0, g));
        data[idx + 2] = Math.min(255, Math.max(0, b));
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    if (this.portraitCache.size > 36) {
      const firstKey = this.portraitCache.keys().next().value;
      this.portraitCache.delete(firstKey);
    }
    this.portraitCache.set(key, cvs);
    return cvs;
  }

  // Gera cenas macro anatômicas por heightmap 3D (dentes, olhos, mãos, ouvidos, axilas)
  _getMacroTextureCanvas(char, zoomTarget, stepMod) {
    const key = `${char.id || char.name}_${zoomTarget}_${stepMod}`;
    if (this.macroCache.has(key)) return this.macroCache.get(key);

    const W = 240;
    const H = 135;
    const cvs = document.createElement('canvas');
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext('2d');
    const img = ctx.createImageData(W, H);
    const data = img.data;
    const sym = char.symptoms || {};
    const seed = Number(char.seed) || 19;

    for (let py = 0; py < H; py++) {
      const ny = (py / H) * 2 - 1;
      for (let px = 0; px < W; px++) {
        const nx = (px / W) * 2 - 1;
        const idx = (py * W + px) * 4;
        const grain = fbm2D(nx * 18, ny * 18, seed, 3);
        let r = 90 * grain;
        let g = 82 * grain;
        let b = 64 * grain;

        if (zoomTarget === 'mouth') {
          const d = Math.hypot(nx / 0.68, ny / 0.52);
          if (d < 1.0) {
            // Cavidade bucal + gengiva + 10 dentes esculpidos
            r = 28; g = 16; b = 15;
            if (Math.abs(ny) > 0.24) {
              r = sym.teeth ? 168 : 96;
              g = sym.teeth ? 28 : 48;
              b = sym.teeth ? 28 : 44;
            } else if (Math.abs(nx) < 0.56) {
              const toothIdx = Math.floor((nx + 0.56) * 9);
              const localX = ((nx + 0.56) * 9) % 1;
              const gap = sym.teeth ? 0.08 : 0.16;
              const crown = Math.sin(localX * Math.PI);
              if (localX > gap && localX < 1 - gap && Math.abs(ny) > 0.025) {
                const stain = sym.teeth ? 1.0 : 0.72 + hash2D(toothIdx, 3, seed) * 0.25;
                r = 238 * crown * stain;
                g = 232 * crown * stain;
                b = 216 * crown * stain;
              }
            }
          } else {
            // Pele rachada ao redor dos lábios
            const lip = Math.exp(-Math.pow((d - 1.04) * 9, 2));
            r = (130 + lip * 45) * (0.7 + grain * 0.5);
            g = (112 + lip * 22) * (0.7 + grain * 0.5);
            b = (92 + lip * 18) * (0.7 + grain * 0.5);
          }
        } else if (zoomTarget === 'eyes') {
          const eyeD = Math.hypot(nx / 0.66, ny / 0.48);
          if (eyeD < 1.0) {
            const irisShift = sym.eyes ? (stepMod % 2 === 0 ? -0.07 : 0.07) : 0;
            const dIris = Math.hypot(nx - irisShift, ny * 1.45);
            if (dIris < 0.13) {
              r = 10; g = 11; b = 10;
            } else if (dIris < 0.28) {
              const fiber = fbm2D(Math.atan2(ny, nx - irisShift) * 8, dIris * 24, seed + 12, 2);
              r = 65 * fiber; g = 60 * fiber; b = 44 * fiber;
            } else {
              const vein = sym.eyes && fbm2D(nx * 14, ny * 14, seed + 4, 3) > 0.58;
              r = vein ? 185 : 226 * (1 - eyeD * 0.25);
              g = vein ? 28 : 218 * (1 - eyeD * 0.25);
              b = vein ? 28 : 194 * (1 - eyeD * 0.25);
            }
          } else {
            r = 128 * (0.65 + grain * 0.5);
            g = 116 * (0.65 + grain * 0.5);
            b = 92 * (0.65 + grain * 0.5);
          }
        } else if (zoomTarget === 'hands') {
          const col = Math.floor((nx + 0.85) / 0.42);
          const lx = ((nx + 0.85) % 0.42) / 0.42 - 0.5;
          if (col >= 0 && col < 4 && Math.abs(lx) < 0.36 && ny > -0.58) {
            const shade = Math.sqrt(Math.max(0.1, 1 - (lx / 0.36) ** 2));
            r = 152 * shade * (0.8 + grain * 0.3);
            g = 138 * shade * (0.8 + grain * 0.3);
            b = 110 * shade * (0.8 + grain * 0.3);
            if (ny > -0.50 && ny < -0.16 && Math.abs(lx) < 0.24) {
              r = 212 * shade; g = 202 * shade; b = 176 * shade;
              if (sym.hands && ny < -0.41) {
                r = 24; g = 20; b = 15; // Terra incrustada sob a unha
              }
            }
          }
        } else if (zoomTarget === 'ears') {
          const earD = Math.hypot((nx - 0.05) / 0.42, ny / 0.78);
          const canalD = Math.hypot((nx + 0.06) / 0.13, (ny - 0.06) / 0.22);
          if (canalD < 1.0) {
            r = 12; g = 13; b = 12;
            const bugX = -0.06 + Math.sin(stepMod * 1.6) * 0.04;
            const bugY = 0.06 + Math.cos(stepMod * 2.1) * 0.06;
            if (sym.ears && Math.hypot(nx - bugX, ny - bugY) < 0.045) {
              r = 138; g = 124; b = 88;
            }
          } else if (earD < 1.0) {
            const ridge = Math.sin(earD * 14) * 0.2 + 0.8;
            r = 155 * ridge * (0.75 + grain * 0.35);
            g = 140 * ridge * (0.75 + grain * 0.35);
            b = 110 * ridge * (0.75 + grain * 0.35);
          }
        } else if (zoomTarget === 'armpits') {
          const fold = Math.exp(-Math.pow((nx - ny * 0.25) * 9, 2));
          r = (146 - fold * 65) * (0.75 + grain * 0.4);
          g = (132 - fold * 58) * (0.75 + grain * 0.4);
          b = (104 - fold * 45) * (0.75 + grain * 0.4);
          if (!sym.armpits && Math.abs(nx) < 0.34 && Math.abs(ny) < 0.48) {
            if (fbm2D(nx * 46, ny * 26, seed + 8, 2) > 0.62) {
              r = 22; g = 24; b = 19;
            }
          } else if (sym.armpits && Math.abs(nx) < 0.32 && Math.abs(ny) < 0.45) {
            if (fbm2D(nx * 18, ny * 18, seed + 77, 2) > 0.64) {
              r = 225; g = 220; b = 202; // Fungo esbranquiçado
            }
          }
        }

        data[idx] = Math.min(255, Math.max(0, r));
        data[idx + 1] = Math.min(255, Math.max(0, g));
        data[idx + 2] = Math.min(255, Math.max(0, b));
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    if (this.macroCache.size > 24) {
      const firstKey = this.macroCache.keys().next().value;
      this.macroCache.delete(firstKey);
    }
    this.macroCache.set(key, cvs);
    return cvs;
  }

  _drawOffscreenScene() {
    const ctx = this.ctx2d;
    const { mode, character, zoomTarget } = this.sceneState;
    const step = this.stopMotionStep;
    const stepMod = step % 4;

    ctx.fillStyle = '#090a09';
    ctx.fillRect(0, 0, LOW_RES_W, LOW_RES_H);

    // 1. Cena Macro de Inspeção Física
    if (mode === 'inspect' && zoomTarget && zoomTarget !== 'aura' && character) {
      const macroTex = this._getMacroTextureCanvas(character, zoomTarget, stepMod);
      ctx.drawImage(macroTex, 0, 0, LOW_RES_W, LOW_RES_H);
      this._drawFlashlightBeam(ctx, 185);
      return;
    }

    // 2. Renderização Primeira Pessoa 2.5D da Casa Walkable
    if (mode === 'peephole') {
      this._drawPorchScene(ctx, step);
    } else {
      this._drawRaycastedHouse(ctx, step);
    }

    // 3. Retrato Chiaroscuro em Primeiro Plano (Diálogo, Olho Mágico ou Câmera de Aura)
    if (character && (mode === 'dialogue' || mode === 'peephole' || mode === 'aura' || mode === 'inspect')) {
      const talkMod = (this.sceneState.isTalking && step % 2 === 0) ? 1 : stepMod;
      const portrait = this._getSculptedPortraitCanvas(character, talkMod);
      const bobY = Math.sin(step * 0.55) * 3;
      const swayX = Math.cos(step * 0.35) * 2;
      const scale = mode === 'peephole' ? 1.15 : 1.05;
      const pw = Math.floor(180 * scale);
      const ph = Math.floor(220 * scale);
      ctx.drawImage(portrait, Math.floor(LOW_RES_W / 2 - pw / 2 + swayX), Math.floor(LOW_RES_H - ph + 14 + bobY), pw, ph);
    }

    // 4. Mini-mapa discreto no modo exploração
    if (mode === 'explore') {
      this._drawMinimap(ctx);
    }

    this._drawFlashlightBeam(ctx, mode === 'peephole' ? 185 : 225);
  }

  _drawRaycastedHouse(ctx, step) {
    const fov = Math.PI / 3;
    const halfH = LOW_RES_H / 2;
    const bob = this.player.moving ? Math.sin(Math.floor(this.player.walkPhase * 2) * 0.8) * 4 : Math.sin(step * 0.4) * 1;
    const horizon = Math.floor(halfH + bob);

    // Teto e assoalho de madeira com gradiente de profundidade
    ctx.fillStyle = '#11130e';
    ctx.fillRect(0, 0, LOW_RES_W, horizon);
    ctx.fillStyle = '#191b14';
    ctx.fillRect(0, horizon, LOW_RES_W, LOW_RES_H - horizon);

    const zBuffer = new Float32Array(LOW_RES_W);
    const numRays = 160;
    const colW = LOW_RES_W / numRays;

    for (let r = 0; r < numRays; r++) {
      const rayAngle = this.player.angle - fov / 2 + (r / numRays) * fov;
      const rayDirX = Math.cos(rayAngle);
      const rayDirY = Math.sin(rayAngle);

      let mapX = Math.floor(this.player.x);
      let mapY = Math.floor(this.player.y);
      const deltaDistX = Math.abs(1 / (rayDirX || 1e-6));
      const deltaDistY = Math.abs(1 / (rayDirY || 1e-6));

      let stepX, stepY, sideDistX, sideDistY;
      if (rayDirX < 0) {
        stepX = -1;
        sideDistX = (this.player.x - mapX) * deltaDistX;
      } else {
        stepX = 1;
        sideDistX = (mapX + 1.0 - this.player.x) * deltaDistX;
      }
      if (rayDirY < 0) {
        stepY = -1;
        sideDistY = (this.player.y - mapY) * deltaDistY;
      } else {
        stepY = 1;
        sideDistY = (mapY + 1.0 - this.player.y) * deltaDistY;
      }

      let hit = 0;
      let side = 0;
      while (hit === 0) {
        if (sideDistX < sideDistY) {
          sideDistX += deltaDistX;
          mapX += stepX;
          side = 0;
        } else {
          sideDistY += deltaDistY;
          mapY += stepY;
          side = 1;
        }
        if (mapY < 0 || mapY >= HOUSE_MAP.length || mapX < 0 || mapX >= HOUSE_MAP[0].length) {
          hit = 1;
        } else if (HOUSE_MAP[mapY][mapX] > 0) {
          hit = HOUSE_MAP[mapY][mapX];
        }
      }

      const perpDist = Math.max(0.15, (side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY) * Math.cos(rayAngle - this.player.angle));
      const lineH = Math.floor(LOW_RES_H / perpDist);
      const drawStart = Math.max(0, Math.floor(horizon - lineH / 2));
      const drawEnd = Math.min(LOW_RES_H, Math.floor(horizon + lineH / 2));

      let wallX = side === 0 ? this.player.y + perpDist * rayDirY : this.player.x + perpDist * rayDirX;
      wallX -= Math.floor(wallX);

      const shade = Math.max(0.15, 1 / (1 + perpDist * perpDist * 0.14)) * (side === 1 ? 0.78 : 1.0);
      const x0 = Math.floor(r * colW);
      const w0 = Math.ceil(colW);

      for (let px = x0; px < x0 + w0 && px < LOW_RES_W; px++) {
        zBuffer[px] = perpDist;
      }

      // Textura procedural nas paredes (2 = Janela com Tábuas, 3 = Porta Principal)
      if (hit === 2 && wallX > 0.22 && wallX < 0.78) {
        ctx.fillStyle = `rgb(${Math.floor(42 * shade)}, ${Math.floor(38 * shade)}, ${Math.floor(24 * shade)})`;
        ctx.fillRect(x0, drawStart, w0, drawEnd - drawStart);
        // Frestas de sol queimando entre as tábuas
        ctx.fillStyle = `rgb(${Math.floor(215 * shade)}, ${Math.floor(165 * shade)}, ${Math.floor(82 * shade)})`;
        for (let b = 1; b <= 4; b++) {
          const by = drawStart + ((drawEnd - drawStart) * b) / 5;
          ctx.fillRect(x0, by, w0, 2);
        }
      } else if (hit === 3 && wallX > 0.2 && wallX < 0.8) {
        // Porta de madeira pesada + olho mágico brilhando
        ctx.fillStyle = `rgb(${Math.floor(58 * shade)}, ${Math.floor(46 * shade)}, ${Math.floor(31 * shade)})`;
        ctx.fillRect(x0, drawStart, w0, drawEnd - drawStart);
        if (Math.abs(wallX - 0.5) < 0.04) {
          const pyEye = drawStart + (drawEnd - drawStart) * 0.36;
          ctx.fillStyle = this.sceneState.doorKnocking && step % 2 === 0 ? '#c93b3b' : '#b89e64';
          ctx.fillRect(x0, pyEye, w0, 3);
        }
      } else {
        const grain = ((Math.floor(wallX * 16) + mapX + mapY) % 2) * 8;
        const baseR = hit === 4 ? 44 : 56;
        const baseG = hit === 4 ? 48 : 62;
        const baseB = hit === 4 ? 36 : 44;
        ctx.fillStyle = `rgb(${Math.floor((baseR + grain) * shade)}, ${Math.floor((baseG + grain) * shade)}, ${Math.floor((baseB + grain) * shade)})`;
        ctx.fillRect(x0, drawStart, w0, drawEnd - drawStart);
      }
    }

    // Desenha sprites 2.5D dos objetos e moradores abrigados dentro da casa
    const entities = this._getWorldEntities().map((e) => ({
      ...e,
      dist: Math.hypot(e.x - this.player.x, e.y - this.player.y)
    })).sort((a, b) => b.dist - a.dist);

    for (const ent of entities) {
      const dx = ent.x - this.player.x;
      const dy = ent.y - this.player.y;
      let ang = Math.atan2(dy, dx) - this.player.angle;
      while (ang > Math.PI) ang -= Math.PI * 2;
      while (ang < -Math.PI) ang += Math.PI * 2;
      if (Math.abs(ang) > fov * 0.65 || ent.dist < 0.35) continue;

      const screenX = Math.floor((0.5 + ang / fov) * LOW_RES_W);
      if (screenX < 0 || screenX >= LOW_RES_W || zBuffer[screenX] < ent.dist) continue;

      const sprH = Math.min(LOW_RES_H * 0.9, Math.floor((LOW_RES_H * 0.72) / ent.dist));
      const sprW = Math.floor(sprH * 0.78);
      const topY = Math.floor(horizon + (LOW_RES_H * 0.48) / ent.dist - sprH);

      if (ent.type === 'npc' && ent.npc) {
        const pTex = this._getSculptedPortraitCanvas(ent.npc, step % 4);
        ctx.drawImage(pTex, Math.floor(screenX - sprW / 2), topY, sprW, sprH);
      } else if (ent.type === 'tv') {
        ctx.fillStyle = '#181a14';
        ctx.fillRect(screenX - sprW * 0.4, topY + sprH * 0.35, sprW * 0.8, sprH * 0.55);
        ctx.fillStyle = step % 2 === 0 ? '#8c9668' : '#b8b096';
        ctx.fillRect(screenX - sprW * 0.32, topY + sprH * 0.42, sprW * 0.52, sprH * 0.38);
      } else if (ent.type === 'coffee' || ent.type === 'kombucha') {
        ctx.fillStyle = '#242016';
        ctx.fillRect(screenX - sprW * 0.35, topY + sprH * 0.55, sprW * 0.7, sprH * 0.4);
        ctx.fillStyle = ent.type === 'coffee' ? '#b5894c' : '#7f9462';
        ctx.fillRect(screenX - sprW * 0.1, topY + sprH * 0.38, sprW * 0.2, sprH * 0.18);
      } else if (ent.type === 'cat') {
        ctx.fillStyle = '#080908';
        ctx.beginPath();
        ctx.arc(screenX, topY + sprH * 0.86, sprW * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d6b656';
        ctx.fillRect(screenX - 4, topY + sprH * 0.83, 2, 2);
        ctx.fillRect(screenX + 2, topY + sprH * 0.83, 2, 2);
      }
    }
  }

  _drawPorchScene(ctx, step) {
    ctx.fillStyle = '#11140f';
    ctx.fillRect(0, 0, LOW_RES_W, LOW_RES_H);
    ctx.fillStyle = '#080908';
    ctx.fillRect(24, 92, 115, 130);
    ctx.fillRect(340, 80, 120, 140);
    if (step % 15 !== 0) {
      const g = ctx.createRadialGradient(125, 44, 2, 125, 44, 65);
      g.addColorStop(0, 'rgba(215, 190, 125, 0.42)');
      g.addColorStop(1, 'rgba(17, 20, 15, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(60, 0, 130, 110);
    }
  }

  _drawMinimap(ctx) {
    const scale = 3;
    const ox = LOW_RES_W - HOUSE_MAP[0].length * scale - 10;
    const oy = 34;
    ctx.fillStyle = 'rgba(8, 9, 8, 0.78)';
    ctx.fillRect(ox - 2, oy - 2, HOUSE_MAP[0].length * scale + 4, HOUSE_MAP.length * scale + 4);

    for (let y = 0; y < HOUSE_MAP.length; y++) {
      for (let x = 0; x < HOUSE_MAP[0].length; x++) {
        const cell = HOUSE_MAP[y][x];
        if (cell === 0) continue;
        ctx.fillStyle = cell === 3 ? '#c4934b' : '#4a5039';
        ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
      }
    }

    // Posição e direção do jogador
    const px = ox + this.player.x * scale;
    const py = oy + this.player.y * scale;
    ctx.fillStyle = '#efe7d2';
    ctx.fillRect(px - 1, py - 1, 3, 3);
    ctx.strokeStyle = '#efe7d2';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(this.player.angle) * 6, py + Math.sin(this.player.angle) * 6);
    ctx.stroke();
  }

  _drawFlashlightBeam(ctx, radius) {
    const lightX = this.pointer.x * LOW_RES_W;
    const lightY = this.pointer.y * LOW_RES_H;
    const grad = ctx.createRadialGradient(lightX, lightY, 16, lightX, lightY, radius);
    grad.addColorStop(0, 'rgba(240, 232, 208, 0.22)');
    grad.addColorStop(0.55, 'rgba(135, 128, 94, 0.06)');
    grad.addColorStop(1, 'rgba(5, 6, 5, 0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOW_RES_W, LOW_RES_H);
  }

  _loop(now) {
    this.rafId = requestAnimationFrame((t) => this._loop(t));
    if (this.paused || !this.gl) return;

    const dt = Math.min(0.05, (now - (this._lastFrame || now)) / 1000);
    this._lastFrame = now;

    this._updatePlayerMovement(dt);

    if (now - this.lastStepTime >= 1000 / STOP_MOTION_FPS) {
      this.stopMotionStep++;
      this.lastStepTime = now;
    }

    this.pointer.x += (this.pointer.targetX - this.pointer.x) * 0.2;
    this.pointer.y += (this.pointer.targetY - this.pointer.y) * 0.2;
    this.shakeAmount *= 0.84;
    this.flashAmount *= 0.80;
    this.gunFlashAmount *= 0.76;

    this._drawOffscreenScene();

    const gl = this.gl;
    gl.useProgram(this.program);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, this.offscreen);

    const sx = (Math.random() - 0.5) * 0.025 * this.shakeAmount;
    const sy = (Math.random() - 0.5) * 0.025 * this.shakeAmount;

    gl.uniform1f(gl.getUniformLocation(this.program, 'u_step'), this.stopMotionStep);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_peephole'), this.sceneState.mode === 'peephole' ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_aura'), this.sceneState.mode === 'aura' ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_flash'), this.flashAmount);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_gun_flash'), this.gunFlashAmount);
    gl.uniform1f(gl.getUniformLocation(this.program, 'u_paranoia'), this.sceneState.paranoia);
    gl.uniform2f(gl.getUniformLocation(this.program, 'u_shake'), sx, sy);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
