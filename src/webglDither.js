// Motor Gráfico WebGL2 + Arte Anatômica Claro-Escuro (480x270) + Stop-Motion 11 FPS
// Autoria: Deborah Silvério (httpsdebs)

export const LOW_RES_W = 480;
export const LOW_RES_H = 270;
export const STOP_MOTION_FPS = 11;

function mulberry32(seed) {
  let a = (Number(seed) || 1337) >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
      mode: 'menu', // 'menu' | 'morning_tv' | 'house' | 'inspect' | 'peephole' | 'aura' | 'ending'
      room: 'Sala',
      character: null,
      zoomTarget: null, // 'mouth' | 'eyes' | 'hands' | 'armpits' | 'ears' | 'aura'
      paranoia: 0.15,
      hasCat: false,
      kombuchaReady: true,
      isTalking: false,
      day: 1,
      endingId: null
    };

    if (canvas) {
      this.init(canvas);
    }
  }

  init(canvas) {
    if (!canvas) return;
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: false });
    this._setupWebGL();
    this._bindEvents();
    this.resize();
    if (!this.rafId) {
      this._loop(performance.now());
    }
  }

  _bindEvents() {
    if (this._eventsBound) return;
    this._eventsBound = true;

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', (e) => {
      this.pointer.targetX = e.clientX / Math.max(1, window.innerWidth);
      this.pointer.targetY = e.clientY / Math.max(1, window.innerHeight);
    }, { passive: true });
    window.addEventListener('pointerdown', (e) => {
      this.pointer.targetX = e.clientX / Math.max(1, window.innerWidth);
      this.pointer.targetY = e.clientY / Math.max(1, window.innerHeight);
    }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      this.paused = document.hidden;
    });
  }

  resize() {
    if (!this.canvas || !this.gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    this.canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  // Contratos compatíveis com múltiplas chamadas do main.js
  setSceneState(nextState = {}) {
    Object.assign(this.sceneState, nextState);
  }

  renderPortrait(characterData, viewOptions = {}) {
    this.sceneState.character = characterData || null;
    if (viewOptions && typeof viewOptions === 'object') {
      Object.assign(this.sceneState, viewOptions);
    }
  }

  setCharacter(characterData) {
    this.sceneState.character = characterData || null;
  }

  setMode(mode) {
    this.sceneState.mode = mode;
  }

  setZoomTarget(zoomTarget) {
    this.sceneState.zoomTarget = zoomTarget;
  }

  setRoom(room) {
    this.sceneState.room = room;
  }

  setParanoia(level) {
    this.sceneState.paranoia = Math.max(0, Math.min(1, Number(level) || 0));
  }

  setTalking(isTalking) {
    this.sceneState.isTalking = Boolean(isTalking);
  }

  triggerKnockShake() {
    this.shakeAmount = 1.0;
  }

  triggerShake() {
    this.shakeAmount = 1.0;
  }

  triggerAuraFlash() {
    this.flashAmount = 1.0;
  }

  triggerGunFlash() {
    this.gunFlashAmount = 1.0;
    this.shakeAmount = 1.25;
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
  }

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
      uniform float u_time;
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

        // Curvatura sutil de tubo CRT
        vec2 centered = uv * 2.0 - 1.0;
        uv = centered * (1.0 + 0.04 * dot(centered, centered)) * 0.5 + 0.5;

        // Distorção olho-de-peixe acentuada no Olho Mágico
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

        // Aberração cromática analógica nas bordas
        float shift = (0.0014 + u_paranoia * 0.0032) * length(centered);
        float rCol = texture(u_tex, uv + vec2(shift, 0.0)).r;
        float gCol = texture(u_tex, uv).g;
        float bCol = texture(u_tex, uv - vec2(shift, 0.0)).b;
        vec3 col = vec3(rCol, gCol, bCol);

        // Granulação VHS travada no passo stop-motion
        float grain = (hash(floor(uv * grid) + u_step * 19.0) - 0.5) * (0.09 + u_paranoia * 0.07);
        float lum = clamp(dot(col, vec3(0.299, 0.587, 0.114)) + grain, 0.0, 1.0);

        // Ordered Dithering Bayer 4x4 na grade 480x270
        float threshold = bayer4x4(floor(uv * grid));
        float dithered = floor(lum * 5.0 + threshold) / 5.0;

        // Paleta doentia de terror analógico (preto breu -> verde musgo -> ocre -> papel envelhecido)
        vec3 c0 = vec3(0.032, 0.036, 0.032);
        vec3 c1 = vec3(0.215, 0.248, 0.165);
        vec3 c2 = vec3(0.610, 0.480, 0.270);
        vec3 c3 = vec3(0.865, 0.825, 0.725);

        vec3 graded = mix(c0, c1, smoothstep(0.0, 0.34, dithered));
        graded = mix(graded, c2, smoothstep(0.34, 0.70, dithered));
        graded = mix(graded, c3, smoothstep(0.70, 1.0, dithered));

        // Preserva vermelho coagulado para olhos injetados e gengivas sangrando
        float redness = max(0.0, col.r - max(col.g, col.b) * 1.22);
        graded = mix(graded, vec3(0.64, 0.13, 0.13), clamp(redness * 2.4, 0.0, 0.88));

        // Inversão espectral na Câmera de Aura
        if (u_aura > 0.5) {
          graded = vec3(0.16, 0.68, 0.52) * (1.0 - dithered) + vec3(0.78, 0.48, 0.18) * dithered;
          if (lum < 0.17) graded = vec3(0.018, 0.018, 0.02);
        }

        // Scanlines CRT e vinheta
        float scan = 0.91 + 0.09 * sin(uv.y * 270.0 * 3.14159);
        float vig = 1.0 - smoothstep(0.48, 1.18, length(centered));
        graded *= scan * vig * peepMask;

        // Aro metálico do olho mágico
        graded += vec3(0.22, 0.20, 0.16) * peepRing;

        // Clarões de câmera e disparo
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

  _drawHatching(ctx, x, y, w, h, stepAngle, spacing, alpha = 0.45) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = `rgba(10, 11, 10, ${alpha})`;
    ctx.lineWidth = 1;
    for (let i = -h; i < w + h; i += spacing) {
      ctx.beginPath();
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i + h * stepAngle, y + h);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawOffscreenScene() {
    const ctx = this.ctx2d;
    const { mode, room, character, zoomTarget, hasCat, kombuchaReady } = this.sceneState;
    const step = this.stopMotionStep;

    const px = (this.pointer.x - 0.5) * 18;
    const py = (this.pointer.y - 0.5) * 10;
    const boilX = ((step * 7) % 3) - 1;
    const boilY = ((step * 13) % 3) - 1;

    ctx.fillStyle = '#090a09';
    ctx.fillRect(0, 0, LOW_RES_W, LOW_RES_H);

    // 1. Cenas Macro Exclusivas para Exames Físicos (close-ups dedicados em tela cheia)
    if (mode === 'inspect' && zoomTarget && zoomTarget !== 'aura' && character) {
      this._drawMacroInspectionScene(ctx, character, zoomTarget, step, px, py, boilX, boilY);
      this._drawFlashlightBeam(ctx, boilX, boilY, 155);
      return;
    }

    // 2. Cenário do Cômodo em Primeira Pessoa (ou Varanda Externa no Olho Mágico)
    if (mode === 'peephole') {
      this._drawPorchBackdrop(ctx, px * 0.4, py * 0.4, step);
    } else {
      this._drawRoomBackdrop(ctx, room, px * 0.35, py * 0.35, step, hasCat, kombuchaReady);
    }

    // 3. Elementos Centrais conforme o Modo
    if (mode === 'morning_tv') {
      this._drawEmergencyTV(ctx, px * 0.65, py * 0.65, step);
    } else if (character && (mode === 'house' || mode === 'peephole' || mode === 'aura' || mode === 'inspect')) {
      this._drawAnatomicalPortrait(ctx, character, step, px * 0.75, py * 0.75, boilX, boilY, mode === 'peephole');
    } else if (mode === 'ending') {
      this._drawEndingTableau(ctx, px * 0.4, py * 0.4, step);
    }

    // 4. Feixe de Lanterna Interativo
    this._drawFlashlightBeam(ctx, boilX, boilY, mode === 'peephole' ? 190 : 215);
  }

  _drawFlashlightBeam(ctx, boilX, boilY, radius) {
    const lightX = this.pointer.x * LOW_RES_W + boilX;
    const lightY = this.pointer.y * LOW_RES_H + boilY;
    const grad = ctx.createRadialGradient(lightX, lightY, 14, lightX, lightY, radius);
    grad.addColorStop(0, 'rgba(240, 232, 208, 0.24)');
    grad.addColorStop(0.55, 'rgba(135, 128, 94, 0.07)');
    grad.addColorStop(1, 'rgba(5, 6, 5, 0.80)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOW_RES_W, LOW_RES_H);
  }

  _drawRoomBackdrop(ctx, room, ox, oy, step, hasCat, kombuchaReady) {
    // Perspectiva de parede e teto
    ctx.fillStyle = '#151812';
    ctx.fillRect(18 + ox, 12 + oy, 444, 246);

    // Linhas de perspectiva do canto da sala
    ctx.strokeStyle = '#25291f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(44 + ox, 26 + oy);
    ctx.moveTo(LOW_RES_W, 0);
    ctx.lineTo(436 + ox, 26 + oy);
    ctx.moveTo(44 + ox, 26 + oy);
    ctx.lineTo(44 + ox, 232 + oy);
    ctx.moveTo(436 + ox, 26 + oy);
    ctx.lineTo(436 + ox, 232 + oy);
    ctx.stroke();

    // Janela vedada por tábuas à esquerda com frestas de luz solar
    ctx.fillStyle = '#2a2417';
    ctx.fillRect(58 + ox, 40 + oy, 92, 118);
    ctx.fillStyle = '#c4934b';
    ctx.fillRect(60 + ox, 64 + oy, 88, 2);
    ctx.fillRect(60 + ox, 98 + oy, 88, 2);
    ctx.fillRect(60 + ox, 132 + oy, 88, 2);

    ctx.fillStyle = '#0f100d';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(52 + ox, 44 + i * 23 + oy, 104, 13);
      // Cabeças de pregos
      ctx.fillStyle = '#5a5f49';
      ctx.fillRect(56 + ox, 49 + i * 23 + oy, 2, 2);
      ctx.fillRect(150 + ox, 49 + i * 23 + oy, 2, 2);
      ctx.fillStyle = '#0f100d';
    }

    // Porta principal à direita
    ctx.fillStyle = '#11120f';
    ctx.fillRect(344 + ox, 32 + oy, 82, 200);
    ctx.strokeStyle = '#383d2e';
    ctx.strokeRect(344 + ox, 32 + oy, 82, 200);
    // Lente do olho mágico na porta
    ctx.fillStyle = '#6c6648';
    ctx.beginPath();
    ctx.arc(385 + ox, 108 + oy, 3, 0, Math.PI * 2);
    ctx.fill();

    // Mesa baixa com garrafa de Kombucha e rádio
    ctx.fillStyle = '#141511';
    ctx.fillRect(54 + ox, 194 + oy, 110, 56);
    if (kombuchaReady) {
      ctx.fillStyle = '#7c6538';
      ctx.fillRect(82 + ox, 174 + oy, 10, 20);
      ctx.fillStyle = '#c8b894';
      ctx.fillRect(84 + ox, 170 + oy, 6, 4);
    }

    // Gato preto no canto se abrigado (olhos brilhando no ritmo 11 FPS)
    if (hasCat) {
      const catBob = (step % 4 === 0) ? 1 : 0;
      ctx.fillStyle = '#070807';
      ctx.beginPath();
      ctx.ellipse(322 + ox, 224 + oy + catBob, 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(316 + ox, 213 + oy + catBob, 7, 0, Math.PI * 2);
      ctx.fill();
      // Orelhas pontudas
      ctx.beginPath();
      ctx.moveTo(311 + ox, 209 + oy + catBob);
      ctx.lineTo(312 + ox, 202 + oy + catBob);
      ctx.lineTo(316 + ox, 207 + oy + catBob);
      ctx.moveTo(317 + ox, 207 + oy + catBob);
      ctx.lineTo(321 + ox, 202 + oy + catBob);
      ctx.lineTo(322 + ox, 209 + oy + catBob);
      ctx.fill();
      // Olhos amarelos
      ctx.fillStyle = '#d4b459';
      ctx.fillRect(313 + ox, 212 + oy + catBob, 2, 2);
      ctx.fillRect(318 + ox, 212 + oy + catBob, 2, 2);
    }

    this._drawHatching(ctx, 20 + ox, 14 + oy, 440, 240, 0.35, 9, 0.22);

    ctx.fillStyle = '#6f774c';
    ctx.font = '9px monospace';
    ctx.fillText(`SETOR // ${String(room || 'SALA').toUpperCase()}`, 28 + ox, 26 + oy);
  }

  _drawPorchBackdrop(ctx, ox, oy, step) {
    // Céu noturno sufocante e postes tortos vistos pelo olho mágico
    ctx.fillStyle = '#121510';
    ctx.fillRect(0, 0, LOW_RES_W, LOW_RES_H);

    // Casas vizinhas em silhueta
    ctx.fillStyle = '#090a09';
    ctx.fillRect(30 + ox, 86 + oy, 110, 120);
    ctx.fillRect(330 + ox, 74 + oy, 120, 130);

    // Poste de luz piscando em stop-motion
    ctx.fillStyle = '#1e2119';
    ctx.fillRect(118 + ox, 34 + oy, 5, 170);
    if (step % 17 !== 0) {
      const lampGrad = ctx.createRadialGradient(120 + ox, 38 + oy, 2, 120 + ox, 38 + oy, 55);
      lampGrad.addColorStop(0, 'rgba(220, 195, 130, 0.45)');
      lampGrad.addColorStop(1, 'rgba(18, 21, 16, 0)');
      ctx.fillStyle = lampGrad;
      ctx.fillRect(65 + ox, 0, 110, 95);
    }
  }

  _drawEmergencyTV(ctx, ox, oy, step) {
    const cx = 240 + ox;
    const cy = 132 + oy;

    // Gabinete pesado da TV de tubo
    ctx.fillStyle = '#11120f';
    ctx.fillRect(cx - 98, cy - 72, 196, 144);
    ctx.strokeStyle = '#3c4130';
    ctx.strokeRect(cx - 98, cy - 72, 196, 144);

    // Tela CRT
    ctx.fillStyle = '#262b1f';
    ctx.fillRect(cx - 86, cy - 60, 142, 114);

    // Silhueta anatômica do âncora na transmissão
    const jitter = (step % 2 === 0) ? -1 : 1;
    ctx.fillStyle = '#7f895c';
    ctx.beginPath();
    ctx.ellipse(cx - 15 + jitter, cy - 18, 16, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - 15, cy + 32, 34, 24, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Óculos e boca falando em stop-motion
    ctx.fillStyle = '#121410';
    ctx.fillRect(cx - 26 + jitter, cy - 22, 9, 5);
    ctx.fillRect(cx - 13 + jitter, cy - 22, 9, 5);
    ctx.fillRect(cx - 21 + jitter, cy - 7, 12, (step % 3 === 0) ? 4 : 2);

    // Faixa de interferência rolando
    ctx.fillStyle = 'rgba(220, 212, 188, 0.35)';
    ctx.fillRect(cx - 86, cy - 56 + ((step * 23) % 104), 142, 4);

    // Botões giratórios da TV à direita
    ctx.fillStyle = '#474c39';
    ctx.beginPath();
    ctx.arc(cx + 76, cy - 32, 9, 0, Math.PI * 2);
    ctx.arc(cx + 76, cy - 4, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawAnatomicalPortrait(ctx, char, step, px, py, boilX, boilY, isPeephole) {
    const rng = mulberry32((char.seed || 77) + 303);
    const app = char.appearance || {};
    const sym = char.symptoms || {};

    // Eixos articulados independentes em stop-motion (11 FPS)
    const torsoY = Math.sin(step * 0.52) * 2.4;
    const headX = Math.cos(step * 0.34) * 1.8 + boilX * 0.5;
    const headY = Math.sin(step * 0.52 - 0.6) * 2.8 + boilY * 0.5;
    const scale = isPeephole ? 1.18 : 1.0;

    ctx.save();
    ctx.translate(240 + px, 134 + py + (isPeephole ? 12 : 0));
    ctx.scale(scale, scale);

    // 1. Tórax e ombros pesados com dobras de roupa
    ctx.save();
    ctx.translate(0, torsoY);
    ctx.fillStyle = app.coat === 'hazmat' ? '#6d6944' : app.coat === 'scrubs' ? '#495a4c' : '#1f2219';
    ctx.beginPath();
    ctx.moveTo(-108, 140);
    ctx.quadraticCurveTo(-96, 56, -42, 44);
    ctx.lineTo(42, 44);
    ctx.quadraticCurveTo(96, 56, 108, 140);
    ctx.closePath();
    ctx.fill();

    // Gola e dobras do casaco
    ctx.strokeStyle = '#0d0e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-34, 46);
    ctx.lineTo(-12, 92);
    ctx.lineTo(0, 138);
    ctx.moveTo(34, 46);
    ctx.lineTo(12, 92);
    ctx.stroke();

    this._drawHatching(ctx, -95, 45, 190, 95, 0.4, 6, 0.35);

    // Pescoço com tendões marcados
    ctx.fillStyle = '#5e5842';
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.lineTo(-26, 54);
    ctx.lineTo(26, 54);
    ctx.lineTo(22, 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1b1d15';
    ctx.beginPath();
    ctx.moveTo(-9, 22);
    ctx.lineTo(-13, 50);
    ctx.moveTo(9, 22);
    ctx.lineTo(13, 50);
    ctx.stroke();
    ctx.restore();

    // 2. Cabeça Esculpida (crânio, maçãs do rosto, mandíbula articulada)
    ctx.save();
    ctx.translate(headX, headY);

    const isElongated = app.face === 'elongated';
    const isRound = app.face === 'round';
    const isSquare = app.face === 'square';
    const w = isElongated ? 40 : isRound ? 54 : isSquare ? 50 : 45;
    const h = isElongated ? 76 : isRound ? 60 : 65;

    // Silhueta craniana anatômica (testa + zigomático + queixo)
    ctx.fillStyle = isElongated ? '#b5ad96' : '#968a6f';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.bezierCurveTo(w * 0.95, -h, w * 1.05, -h * 0.25, w * 0.96, 0);
    ctx.bezierCurveTo(w * 0.92, h * 0.35, w * (isSquare ? 0.82 : 0.62), h * 0.78, 0, h);
    ctx.bezierCurveTo(-w * (isSquare ? 0.82 : 0.62), h * 0.78, -w * 0.92, h * 0.35, -w * 0.96, 0);
    ctx.bezierCurveTo(-w * 1.05, -h * 0.25, -w * 0.95, -h, 0, -h);
    ctx.closePath();
    ctx.fill();

    // Sombra chiaroscuro profunda no lado direito do rosto
    ctx.fillStyle = 'rgba(10, 11, 9, 0.56)';
    ctx.beginPath();
    ctx.moveTo(4, -h + 2);
    ctx.bezierCurveTo(w * 0.95, -h, w * 1.04, -h * 0.2, w * 0.94, 4);
    ctx.bezierCurveTo(w * 0.86, h * 0.4, w * 0.65, h * 0.78, 0, h - 1);
    ctx.quadraticCurveTo(14, 12, 4, -h + 2);
    ctx.closePath();
    ctx.fill();

    // Hachuras de gravura nas bochechas e testa
    this._drawHatching(ctx, 2, -h + 8, w, h * 1.8, -0.35, 5, 0.32);

    // Orelhas com detalhe de hélice
    for (const side of [-1, 1]) {
      ctx.fillStyle = side === 1 ? '#57503c' : '#857960';
      ctx.beginPath();
      ctx.ellipse(side * (w - 1), -2, 6, 15, side * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Órbitas oculares profundas + olheiras
    const blink = (step % 27 === 0) || (step % 27 === 1);
    const pupilTwitch = sym.eyes
      ? ((step % 2 === 0) ? -2.8 : 2.8)
      : (this.pointer.x - 0.5) * 3.2;

    for (const side of [-1, 1]) {
      const ex = side * 18;
      const ey = -14;

      // Cavidade ocular sombreada
      ctx.fillStyle = '#171913';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 1, 13, 9, side * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Sobrancelha expressiva
      ctx.strokeStyle = '#11120e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ex - 11, ey - 8 + (side * -1.2));
      ctx.lineTo(ex + 11, ey - 10 + (side * 1.2));
      ctx.stroke();

      if (!blink) {
        // Esclera
        ctx.fillStyle = sym.eyes ? '#ab2626' : '#dfd8c3';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 9.5, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Íris e pupila
        ctx.fillStyle = '#2d2b20';
        ctx.beginPath();
        ctx.arc(ex + pupilTwitch, ey, 3.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#070807';
        ctx.beginPath();
        ctx.arc(ex + pupilTwitch, ey, 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Reflexo minúsculo da lanterna
        ctx.fillStyle = '#f2ede0';
        ctx.fillRect(ex + pupilTwitch - 1, ey - 2, 1.5, 1.5);
      } else {
        // Pálpebra fechada
        ctx.strokeStyle = '#0d0e0b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ex - 9, ey);
        ctx.lineTo(ex + 9, ey + 1);
        ctx.stroke();
      }
    }

    // Nariz esculpido com ponte e narinas
    ctx.strokeStyle = '#171913';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2, -14);
    ctx.lineTo(-6, 9);
    ctx.lineTo(2, 13);
    ctx.lineTo(7, 10);
    ctx.stroke();

    // Sulcos nasolabiais
    ctx.strokeStyle = 'rgba(18, 20, 15, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.quadraticCurveTo(-22, 22, -19, 34);
    ctx.moveTo(14, 8);
    ctx.quadraticCurveTo(22, 22, 19, 34);
    ctx.stroke();

    // Boca e mandíbula articulada (abre ao falar ou se for Visitante sorrindo)
    const talkingOpen = this.sceneState.isTalking && (step % 2 === 0);
    const wideSmile = Boolean(sym.teeth) || Boolean(char.is_alpha);
    const mouthW = wideSmile ? 23 : 16;
    const mouthH = talkingOpen ? 10 : wideSmile ? 9 : 3;

    ctx.fillStyle = '#10110e';
    ctx.beginPath();
    ctx.ellipse(0, 26, mouthW, mouthH, 0, 0, Math.PI * 2);
    ctx.fill();

    if (mouthH >= 6) {
      ctx.fillStyle = sym.teeth ? '#f5f2ea' : '#9c9274';
      const stepTooth = sym.teeth ? 4.2 : 4.8;
      for (let tx = -mouthW + 4; tx <= mouthW - 6; tx += stepTooth) {
        const th = sym.teeth ? 3.8 : 2.2 + rng() * 2.2;
        ctx.fillRect(tx, 26 - mouthH + 1, 3.2, th);
        ctx.fillRect(tx, 26 + mouthH - th - 1, 3.2, th);
      }
    }

    // Cabelo / Capuz / Capacete
    this._drawHairAndHeadgear(ctx, app, w, h);

    ctx.restore();
    ctx.restore();
  }

  _drawHairAndHeadgear(ctx, app, w, h) {
    const hair = app.hair || 'short';
    if (hair === 'bald') return;

    ctx.fillStyle = hair === 'white_bun' ? '#b8b09c' : hair === 'helmet' ? '#5c593b' : '#12130f';

    if (hair === 'helmet') {
      ctx.beginPath();
      ctx.arc(0, -14, w + 8, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8fa089';
      ctx.fillRect(-w + 8, -26, (w - 8) * 2, 18);
      return;
    }

    // Topo e laterais do cabelo em mechas irregulares
    ctx.beginPath();
    ctx.moveTo(-w - 2, -6);
    ctx.bezierCurveTo(-w - 4, -h - 14, w + 4, -h - 14, w + 2, -6);
    ctx.lineTo(w - 2, -26);
    ctx.quadraticCurveTo(0, -h + 14, -w + 2, -26);
    ctx.closePath();
    ctx.fill();

    if (hair === 'long' || hair === 'bob') {
      const len = hair === 'long' ? 54 : 24;
      ctx.fillRect(-w - 4, -12, 10, len);
      ctx.fillRect(w - 6, -12, 10, len);
    } else if (hair === 'bun' || hair === 'white_bun') {
      ctx.beginPath();
      ctx.arc(0, -h - 6, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cenas Macro Exclusivas para Inspeção Física
  _drawMacroInspectionScene(ctx, char, zoomTarget, step, px, py, boilX, boilY) {
    const sym = char.symptoms || {};
    const cx = 240 + px * 0.4 + boilX;
    const cy = 135 + py * 0.4 + boilY;

    ctx.fillStyle = '#141511';
    ctx.fillRect(0, 0, LOW_RES_W, LOW_RES_H);

    if (zoomTarget === 'mouth') {
      // Close-up macro da boca aberta com lanterna
      ctx.fillStyle = '#7c6e56';
      ctx.fillRect(60, 20, 360, 230);
      this._drawHatching(ctx, 60, 20, 360, 230, 0.3, 6, 0.35);

      // Lábios rachados e cavidade bucal
      ctx.fillStyle = '#261816';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 128, 66, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gengivas (sangrando se sintoma ativo)
      ctx.fillStyle = sym.teeth ? '#8f2222' : '#4d332d';
      ctx.fillRect(cx - 108, cy - 52, 216, 22);
      ctx.fillRect(cx - 108, cy + 30, 216, 22);

      // Fileiras de dentes individuais
      const count = 12;
      const toothW = 16;
      for (let i = 0; i < count; i++) {
        const tx = cx - (count * toothW) / 2 + i * toothW;
        const jitterH = sym.teeth ? 0 : ((i * 7) % 6) - 2;
        const gap = sym.teeth ? 1 : 2.5;
        ctx.fillStyle = sym.teeth ? '#f6f3eb' : (i === 3 ? '#595548' : '#b8ac8a');
        ctx.fillRect(tx + gap, cy - 34, toothW - gap * 2, 26 + jitterH);
        ctx.fillRect(tx + gap, cy + 8 - jitterH, toothW - gap * 2, 26 + jitterH);
      }
    } else if (zoomTarget === 'eyes') {
      // Close-up macro de um olho gigante
      ctx.fillStyle = '#7e725a';
      ctx.fillRect(40, 15, 400, 240);
      this._drawHatching(ctx, 40, 15, 400, 240, -0.35, 6, 0.38);

      // Esclera gigante
      ctx.fillStyle = sym.eyes ? '#b22929' : '#e2dbc6';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 148, 72, 0, 0, Math.PI * 2);
      ctx.fill();

      // Vasos sanguíneos ramificados se houver sintoma
      if (sym.eyes) {
        ctx.strokeStyle = '#5e0e0e';
        ctx.lineWidth = 2;
        for (let v = 0; v < 10; v++) {
          const ang = (v / 10) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * 135, cy + Math.sin(ang) * 64);
          ctx.lineTo(cx + Math.cos(ang + 0.15) * 75, cy + Math.sin(ang + 0.15) * 38);
          ctx.stroke();
        }
      }

      // Íris e pupila com micro-espasmos
      const twitch = sym.eyes ? ((step % 2 === 0) ? -11 : 11) : (this.pointer.x - 0.5) * 26;
      ctx.fillStyle = '#383426';
      ctx.beginPath();
      ctx.arc(cx + twitch, cy, 46, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#070807';
      ctx.beginPath();
      ctx.arc(cx + twitch, cy, 22, 0, Math.PI * 2);
      ctx.fill();

      // Brilho da lanterna na córnea
      ctx.fillStyle = '#f5f1e4';
      ctx.beginPath();
      ctx.arc(cx + twitch - 14, cy - 14, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (zoomTarget === 'hands') {
      // Close-up macro das mãos e pontas dos dedos
      ctx.fillStyle = '#12130f';
      ctx.fillRect(0, 0, LOW_RES_W, LOW_RES_H);

      for (let f = 0; f < 4; f++) {
        const fx = 115 + f * 64 + boilX;
        const fy = 68 + Math.abs(f - 1.5) * 14 + boilY;
        ctx.fillStyle = '#8b7e64';
        ctx.beginPath();
        ctx.roundRect(fx, fy, 46, 175, 22);
        ctx.fill();
        this._drawHatching(ctx, fx, fy + 40, 46, 130, 0.25, 5, 0.35);

        // Unha
        ctx.fillStyle = '#cfc5ab';
        ctx.beginPath();
        ctx.roundRect(fx + 8, fy + 8, 30, 34, 10);
        ctx.fill();

        // Terra escura sob a unha se Visitante
        if (sym.hands) {
          ctx.fillStyle = '#12100c';
          ctx.fillRect(fx + 9, fy + 5, 28, 8);
        }
      }
    } else if (zoomTarget === 'ears') {
      // Close-up macro da orelha de perfil + parasita animado no canal auditivo
      ctx.fillStyle = '#756a52';
      ctx.fillRect(50, 15, 380, 240);

      ctx.fillStyle = '#8f8268';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 88, 114, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1a1c15';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Canal auditivo escuro
      ctx.fillStyle = '#090a09';
      ctx.beginPath();
      ctx.ellipse(cx - 12, cy + 8, 24, 34, -0.1, 0, Math.PI * 2);
      ctx.fill();

      if (sym.ears) {
        // Inseto quitinoso se movendo a 11 FPS
        const bugX = cx - 12 + Math.sin(step * 1.4) * 6;
        const bugY = cy + 8 + Math.cos(step * 1.9) * 8;
        ctx.fillStyle = '#5e563c';
        ctx.beginPath();
        ctx.ellipse(bugX, bugY, 7, 4, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9c9272';
        ctx.lineWidth = 1;
        for (let leg = -1; leg <= 1; leg++) {
          ctx.beginPath();
          ctx.moveTo(bugX + leg * 3, bugY - 4);
          ctx.lineTo(bugX + leg * 5, bugY - 9);
          ctx.moveTo(bugX + leg * 3, bugY + 4);
          ctx.lineTo(bugX + leg * 5, bugY + 9);
          ctx.stroke();
        }
      }
    } else if (zoomTarget === 'armpits') {
      // Close-up macro da dobra axilar
      ctx.fillStyle = '#8a7e64';
      ctx.fillRect(60, 15, 360, 240);
      this._drawHatching(ctx, 60, 15, 360, 240, 0.45, 6, 0.35);

      ctx.strokeStyle = '#151712';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(140, 30);
      ctx.quadraticCurveTo(235, 145, 175, 250);
      ctx.stroke();

      if (!sym.armpits) {
        // Pelos naturais humanos
        ctx.strokeStyle = '#141510';
        ctx.lineWidth = 1.4;
        for (let h = 0; h < 36; h++) {
          const hx = 175 + (h % 6) * 11;
          const hy = 95 + Math.floor(h / 6) * 14;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.quadraticCurveTo(hx + 6, hy + 5, hx + 3, hy + 11);
          ctx.stroke();
        }
      } else {
        // Placas fúngicas esbranquiçadas
        ctx.fillStyle = '#d4ceb8';
        for (let m = 0; m < 9; m++) {
          ctx.beginPath();
          ctx.arc(185 + (m % 3) * 18, 110 + Math.floor(m / 3) * 20, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  _drawEndingTableau(ctx, ox, oy, step) {
    this._drawRoomBackdrop(ctx, 'Fim da Vigília', ox, oy, step, false, false);
  }

  _loop(now) {
    this.rafId = requestAnimationFrame((t) => this._loop(t));
    if (this.paused || !this.gl) return;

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

    const sx = (Math.random() - 0.5) * 0.028 * this.shakeAmount;
    const sy = (Math.random() - 0.5) * 0.028 * this.shakeAmount;

    gl.uniform1f(gl.getUniformLocation(this.program, 'u_time'), now * 0.001);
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
