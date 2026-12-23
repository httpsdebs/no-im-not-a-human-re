export const LOW_RES_W = 360
export const LOW_RES_H = 202
export const STOP_MOTION_FPS = 11 // ~90.9ms por quadro discreto

// Gerador determinístico por seed para traços faciais, hachuras e tremor
function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const vertex = `#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
 uv=vec2(p.x,1.-p.y);
 gl_Position=vec4(p*2.-1.,0.,1.);
}`
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D picture;
uniform vec4 scene;
uniform vec4 lens;
out vec4 pixel;
uniform float exam;
uniform vec2 offset;
uniform bool portrait;
vec2 sampleUV(vec2 st){return portrait ? vec2(1.-st.y,st.x) : st;}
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


void main(){
 vec2 p=uv-lens.zw+offset;
 float r=length(p*lens.xy)*2.;
 bool door=scene.y==1.;
 if(scene.y==3.)p+=vec2(.004,.012)*sin(scene.x*8.)*step(.62,fract(scene.x*.065))*(1.-smoothstep(.05,.35,length(p)));
 if(scene.y==4.)p.x+=.005*sin(39.*p.y+scene.x)*step(.955,fract(p.y*5.+scene.x*.13));
 vec2 st=lens.zw+p*(door?.71+.29*r*r:.99+.055*dot(p,p));
 vec2 cells=floor(sampleUV(st)*vec2(360.,202.));
 float noise=hash(vec2(floor(st.y*202.),scene.x));
 st.x+=step(.991,noise)*.006;
 float shift=(.0018+.0035*scene.z)*length(p);
 vec3 col=texture(picture,sampleUV(st)).rgb;
 col.r=texture(picture,sampleUV(st+vec2(shift,0.))).r;
 col.b=texture(picture,sampleUV(st-vec2(shift,0.))).b;
 float grain=(hash(cells+scene.x*17.)-.5)*(.105+scene.z*.08);
 float lum=clamp(dot(col,vec3(.299,.587,.114))+grain+.025*(noise-.5),0.,1.);
 float d=floor(lum*7.+bayer4x4(max(cells,vec2(0.))))/7.;
 vec3 black=vec3(9.,10.,9.)/255.;
 vec3 graded=mix(black,vec3(122.,132.,80.)/255.,smoothstep(.02,.47,d));
 graded=mix(graded,vec3(184.,137.,74.)/255.,smoothstep(.46,.64,d));
 graded=mix(graded,vec3(207.,198.,176.)/255.,smoothstep(.62,.93,d));
 float blood=smoothstep(.06,.27,col.r-1.55*max(col.g,col.b));
 if(exam>0.)graded=mix(graded,vec3(143.,36.,36.)/255.,blood);
 if(scene.y==2.) {
   graded=mix(vec3(.04,.05,.035),vec3(.62,.75,.45),smoothstep(.07,.56,1.-d));
   graded=mix(graded,vec3(.95,.64,.28),smoothstep(.58,.9,1.-d));
 }
 float scan=.93+.07*sin(st.y*(portrait?360.:202.)*3.14159);
 float vig=1.-.92*smoothstep(.46,1.32,length(uv*2.-1.));
 if(door)vig*=1.-smoothstep(.735,.79,r);
 pixel=vec4(mix(mix(black,graded,scan*vig),vec3(.96,.95,.90),scene.w),1.);
}`
export class DitherRenderer {
  init(canvas) {
    this.canvas = canvas
    this.art = document.createElement('canvas')
    this.art.width = LOW_RES_W
    this.art.height = LOW_RES_H
    this.ctx = this.art.getContext('2d', { alpha: false })
    this.ctx.imageSmoothingEnabled = false
    this.pointer = { x: 0.5, y: 0.4 }
    this.stopMotionStep = 0
    this.paused = false
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    this.options = { mode: 'menu' }
    const g = (this.gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
    }))
    if (g) {
      const program = g.createProgram()
      for (const [kind, src] of [
        [g.VERTEX_SHADER, vertex],
        [g.FRAGMENT_SHADER, fragment],
      ]) {
        const shader = g.createShader(kind)
        g.shaderSource(shader, src)
        g.compileShader(shader)
        if (!g.getShaderParameter(shader, g.COMPILE_STATUS))
          throw Error(g.getShaderInfoLog(shader))
        g.attachShader(program, shader)
      }
      g.linkProgram(program)
      g.useProgram(program)
      if (!g.getProgramParameter(program, g.LINK_STATUS))
        throw Error(g.getProgramInfoLog(program))
      this.portrait = g.getUniformLocation(program, 'portrait')
      this.offset = g.getUniformLocation(program, 'offset')
      this.scene = g.getUniformLocation(program, 'scene')
      this.exam = g.getUniformLocation(program, 'exam')
      this.lens = g.getUniformLocation(program, 'lens')
      g.bindTexture(g.TEXTURE_2D, g.createTexture())
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST)
      for (const axis of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
        g.texParameteri(g.TEXTURE_2D, axis, g.CLAMP_TO_EDGE)
    }
    this.observer = new ResizeObserver(() => this.paint())
    this.observer.observe(canvas)
    this.motion.onchange = () => {
      if (!document.hidden) this.resume()
    }
    this.resume()
  }
  renderPortrait(person, options = {}) {
    if (
      options.mode !== this.options.mode ||
      options.zoomTarget !== this.options.zoomTarget
    ) {
      this.pointer = {
        x: options.mode === 'menu' ? 0.67 : 0.5,
        y:
          this.canvas.clientHeight > this.canvas.clientWidth * 1.24
            ? 0.275
            : 0.4,
      }
    }
    this.person = person
    this.options = options
    this.paint()
  }
  point(x, y) {
    this.pointer = {
      x: Math.max(0, Math.min(1, x)),
      y: Math.max(0, Math.min(1, y)),
    }
    if (this.motion.matches && !this.paused) this.paint()
  }
  triggerKnockShake(shot = false) {
    if (this.motion.matches) return
    this.shakeStart = this.stopMotionStep
    this.shot = shot
  }
  paint() {
    if (this.paused) return
    const c = this.canvas,
      g = this.gl
    const ratio = Math.min(
      devicePixelRatio || 1,
      2,
      1400 / Math.max(1, c.clientWidth, c.clientHeight)
    )
    const w = Math.max(1, Math.round(c.clientWidth * ratio)),
      h = Math.max(1, Math.round(c.clientHeight * ratio))
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
    }
    // O eixo longo do mesmo buffer acompanha a orientação da tela.
    const portrait = h > w
    const W = portrait ? LOW_RES_H : LOW_RES_W,
      H = portrait ? LOW_RES_W : LOW_RES_H
    const b = this.ctx,
      scale = Math.min(w, h) / 600
    b.setTransform(1, 0, 0, 1, 0, 0)
    b.fillStyle = '#090a09'
    b.fillRect(0, 0, LOW_RES_W, LOW_RES_H)
    if (portrait) {
      b.translate(LOW_RES_W, 0)
      b.rotate(Math.PI / 2)
    }
    b.save()
    b.scale(W / w, H / h)
    const cx = c.clientWidth > 760 && this.options.mode === 'menu' ? 0.67 : 0.5
    const cy =
      this.options.mode === 'aura'
        ? 0.5
        : h > w * 1.24
        ? 0.275
        : this.options.mode === 'menu'
        ? 0.5
        : 0.4
    b.translate(w * cx, h * cy)
    b.scale(scale, scale)
    b.translate(-300, -300)
    const frozen = this.motion.matches || this.options.mode === 'aura'
    const step = frozen ? 0 : this.stopMotionStep
    const { x, y } = this.pointer
    const dx = frozen ? 0 : (x - 0.5) * 40,
      dy = frozen ? 0 : (y - 0.5) * 24
    const motion = { step, dx, dy, x, y, frozen }
    b.translate(dx * 0.3, dy * 0.3)
    illustrate(
      b,
      this.person,
      this.options,
      w / scale,
      h / scale,
      cx,
      cy,
      motion
    )
    b.restore()
    const mode = this.options.mode
    if (mode === 'peephole') {
      b.beginPath()
      b.arc(W * cx + dx * 0.15, H * cy + dy * 0.15, 76, 0, Math.PI * 2)
      b.lineWidth = 3
      b.strokeStyle = '#9a7a46a8'
      b.stroke()
    }
    if (!['aura', 'door'].includes(mode)) {
      const rng = mulberry32(137 + (step % 5))
      for (let j = 0; j < 1350; j++) {
        b.fillStyle = j % 5 ? '#090a0929' : '#dfd7c223'
        b.fillRect(rng() * W, rng() * H, rng() * 2 + 0.3, 0.8)
      }
      const lightX = x * W + ((step % 3) - 1),
        lightY = y * H
      const beam = b.createRadialGradient(
        lightX,
        lightY,
        10,
        lightX,
        lightY,
        mode === 'inspect' ? 112 : 167
      )
      beam.addColorStop(0, step % 7 === 2 ? '#ebe2c84d' : '#ebe2c836')
      beam.addColorStop(0.53, '#827d5c0c')
      beam.addColorStop(0.69, '#0a0b092d')
      beam.addColorStop(1, '#050605a9')
      b.fillStyle = beam
      b.fillRect(0, 0, W, H)
    }
    const age = this.stopMotionStep - this.shakeStart
    const impact = this.motion.matches
      ? 0
      : (this.shot
          ? [1, -0.65, 0.29]
          : [0.62, -0.32, 0.65, -0.25, 0, 0, 0.85, -0.41, 0.18])[age] || 0
    this.kick = impact
    if (g) g.uniform1i(this.portrait, portrait ? 1 : 0)
    if (g) {
      g.viewport(0, 0, w, h)
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, this.art)
      g.uniform4f(this.lens, w / Math.min(w, h), h / Math.min(w, h), cx, cy)
    } else {
      const fallback = c.getContext('2d')
      fallback.save()
      fallback.fillStyle = '#111315'
      fallback.fillRect(0, 0, w, h)
      if (this.options.mode === 'peephole') {
        fallback.beginPath()
        fallback.arc(w * cx, h * cy, 0.39 * Math.min(w, h), 0, 2 * Math.PI)
        fallback.clip()
      }
      if (this.options.mode === 'aura') fallback.filter = 'invert(1) sepia(.45)'
      fallback.imageSmoothingEnabled = false
      fallback.translate(impact * 6, impact * 3)
      if (portrait) {
        fallback.translate(0, h)
        fallback.rotate(-Math.PI / 2)
      }
      fallback.drawImage(this.art, 0, 0, portrait ? h : w, portrait ? w : h)
      if (!this.motion.matches && performance.now() < this.flash) {
        fallback.fillStyle = '#fff4dfaa'
        fallback.fillRect(0, 0, portrait ? h : w, portrait ? w : h)
      }
      fallback.restore()
    }
    this.draw()
  }
  draw() {
    const g = this.gl
    if (!g) return
    const t = performance.now(),
      o = this.options
    g.uniform4f(
      this.scene,
      this.motion.matches ? 0 : this.stopMotionStep,
      o.mode === 'peephole'
        ? 1
        : o.mode === 'aura'
        ? 2
        : o.mode === 'death' && this.person?.v && !this.motion.matches
        ? 3
        : o.mode === 'tv' && !this.motion.matches
        ? 4
        : 0,
      o.paranoia || 0,
      this.motion.matches ? 0 : Math.max(0, ((this.flash || 0) - t) / 330)
    )
    g.uniform1f(this.exam, o.mode === 'inspect' ? 1 : 0)
    g.uniform2f(this.offset, this.kick * 0.012, this.kick * -0.008)
    g.drawArrays(g.TRIANGLES, 0, 3)
  }
  triggerAuraFlash() {
    this.flash = performance.now() + 330
    this.paint()
  }
  pause() {
    this.paused = true
    cancelAnimationFrame(this.frame)
  }
  resume() {
    this.pause()
    this.paused = false
    this.last = performance.now()
    this.paint()
    const interval = 1000 / STOP_MOTION_FPS
    const loop = (now) => {
      if (this.paused || this.motion.matches) return
      const ticks = Math.floor((now - this.last + 0.00001) / interval)
      if (ticks > 0) {
        this.last += ticks * interval
        this.stopMotionStep += ticks
        this.paint()
      }
      this.frame = requestAnimationFrame(loop)
    }
    this.frame = requestAnimationFrame(loop)
  }
}
function illustrate(b, p, o, width, height, cx, cy, motion) {
  const { step, dx, dy, frozen } = motion
  const ink = '#17191a',
    dark = '#292526',
    light = '#ffda94',
    night = o.mode === 'peephole'
  const rect = (color, ...args) => {
    b.fillStyle = color
    b.fillRect(...args)
  }
  function oval(color, x, y, w, h, a = 0) {
    b.beginPath()
    b.ellipse(x, y, w, h, a, 0, 7)
    b.fillStyle = color
    b.fill()
  }
  function path(color, points, stroke = 0) {
    b.beginPath()
    for (let i = 0; i < points.length; i += 2)
      b.lineTo(points[i], points[i + 1])
    if (stroke) {
      b.strokeStyle = color
      b.lineWidth = stroke
      b.stroke()
    } else {
      b.fillStyle = color
      b.fill()
    }
  }
  let seed = 281
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const left = 300 - width * cx,
    right = left + width
  const top = 300 - height * cy,
    bottom = top + height
  const offset = height > 750 ? 0 : -32
  const interior = [
    'menu',
    'house',
    'door',
    'tv',
    'death',
    'inspect',
    'aura',
  ].includes(o.mode)
  if (
    (interior && o.mode !== 'inspect' && o.mode !== 'aura') ||
    (o.mode === 'ending' && o.end !== 0)
  ) {
    b.save()
    b.translate(0, offset)
    drawRoom({
      b,
      rect,
      path,
      oval,
      rand,
      left,
      right,
      top: top - offset,
      bottom: bottom - offset,
      motion,
      o,
      p,
    })
    b.restore()
    if (!p || !['house', 'inspect', 'aura'].includes(o.mode)) return
  } else if (!interior) {
    const sky = b.createLinearGradient(0, 0, 0, 480)
    sky.addColorStop(0, night ? '#15191b' : '#632927')
    sky.addColorStop(1, night ? '#868076' : '#f08942')
    rect(sky, left, top, width, height)
    oval(night ? '#998869' : light, 348, 224, 159, 159)
    for (let i = 0; i < 190; i++)
      rect(
        '#51252332',
        left + rand() * width,
        rand() * 405,
        rand() * 280,
        rand() * 4
      )
    for (let i = 0; i < 3; i++) {
      let ridge = [left, 430]
      for (let x = left; x < right + 10; x += 7)
        ridge.push(x, 312 + 37 * i + Math.sin(x / 65 + i) * 20 + rand() * 16)
      path(['#59342f', '#382729', dark][i], ridge.concat(right, 600))
    }
    rect(ink, left, 454, width, height)
    for (let i = 0; i < 95; i++) {
      const x = left + rand() * width,
        y = 330 + rand() * 146
      rect(dark, x, y, 2, 150)
      for (let j = 0; j < 6; j++)
        path(dark, [
          x,
          y + j * 9,
          x - j * 3,
          y + j * 13 + 17,
          x + j * 3,
          y + j * 13 + 17,
        ])
    }
    for (let i = 0; i < 3; i++) {
      b.beginPath()
      b.moveTo(left, 118 + i * 16)
      b.quadraticCurveTo(30, 206 + i * 22, 119, 168 + i * 14)
      b.quadraticCurveTo(340, 322 + i * 18, right, 103 + i * 19)
      b.strokeStyle = ink
      b.lineWidth = 2
      b.stroke()
    }
    rect(ink, 114, 139, 11, 345)
    rect(ink, 83, 165, 73, 6)
    path(ink, [97, 172, 119, 211, 143, 171], 4)
    rect(ink, 157, 380, 324, 137)
    path(ink, [132, 389, 248, 292, 413, 292, 504, 389])
    path('#48302a', [156, 389, 248, 303, 338, 389, 338, 457, 156, 457])
    path(ink, [222, 452, 222, 387, 273, 387, 273, 452])
    for (const x of [175, 284, 389, 427]) {
      rect('#e89247', x, 404, 26, 31)
      rect(ink, x + 11, 404, 3, 31)
      rect(ink, x, 418, 26, 3)
    }
    rect(ink, 362, 208, 4, 102)
    path(ink, [336, 226, 392, 208], 3)
    for (let i = 0; i < 5; i++)
      path(ink, [338 + i * 12, 216 - i * 4, 345 + i * 12, 236 - i * 4], 2)
    for (let i = 0; i < 650; i++) {
      const x = left + rand() * width,
        y = 447 + rand() * 200
      path(
        rand() < 0.6 ? ink : '#432f27',
        [x, y, x + rand() * 23 - 10, y - rand() * 32],
        1
      )
    }
    if (o.mode === 'ending') {
      for (let i = 0; i < 18; i++) {
        const x = rand() * 500 + 50,
          y = 80 + rand() * 120
        path(ink, [x - 9, y - 5, x, y, x + 10, y - 6], 2)
      }
      return
    }
    if (!p || o.mode === 'menu') return
    rect('#151b1dbb', left, top, width, height)
  }
  b.save()
  b.translate(dx * 0.4, dy * 0.4)
  if (interior && o.mode !== 'inspect') b.translate(0, offset)
  if (o.mode === 'house') {
    b.translate(300, 316)
    b.scale(0.94, 0.94)
    b.translate(-300, -300)
  }
  const k = Number(p.face) || 0,
    attrs = p.appearance || {},
    z = Number(o.zoomTarget)
  const odd = p.signals?.[z],
    alt = p.variant?.[z]
  const skin = p.is_alpha
    ? '#e1dcc4'
    : ['#d29a67', '#9b6449', '#d2ae87', '#ad7860'][k % 4]
  const hair =
    attrs.hair === 'white_bun'
      ? '#b8b3a3'
      : ['#302320', '#1d1a1a', '#765343', '#908375'][(k >> 2) % 4]
  const coat =
    {
      flannel: '#8d3f2b',
      shawl: '#564437',
      trench: '#414138',
      hazmat: '#b8873f',
      tactical: '#3d4538',
      scrubs: '#607469',
      cardigan: '#79513f',
      windbreaker: '#ae6840',
    }[attrs.coat] || ['#5d4735', '#5f665a', '#7b392a', '#41474a'][(k >> 4) % 4]
  const a =
    { square: 112, narrow: 79, elongated: 74, long: 88, round: 119, oval: 98 }[
      attrs.face
    ] || 86 + ((k >> 6) % 23)
  if (o.mode === 'inspect' && z < 5) {
    rect('#090a09', left - 30, top - 30, width + 60, height + 60)
    // As pranchas já são ampliações macro. Corte direto, sem transição.
    const zoom = [2.45, 2.35, 2.1, 2.1, 2.5][z] / 2.3
    b.translate(300, 300)
    b.scale(zoom, zoom)
    b.translate(-300, -300)
    physical({
      b,
      rect,
      oval,
      path,
      motion,
      skin,
      hair,
      odd,
      alt,
      z,
      rand,
      left,
      top,
      width,
      height,
    })
    b.restore()
    return
  }
  b.save()
  if (o.mode === 'aura') {
    rect('#ebe5d1', left, top - 80, width, height + 160)
    oval('#557a52', 300, 269, a + 39, 189)
    path('#557a52', [31, 630, 51, 479, 300, 349, 549, 479, 569, 630])
  }
  if (p.is_alpha) {
    b.translate(0, -57)
    b.scale(1, 1.16)
  }
  const brush = mulberry32(k + 101)
  const boil = mulberry32(k + (step % 7) * 199)
  const breath = frozen ? 0 : Math.round(Math.sin(step * 0.32 + k) * 3) * 2.4
  const jaw = frozen ? 0 : [0, 1, 2, -1, 0, 0, 0, 3, 1][step % 9]
  b.save()
  b.translate(0, breath)
  b.rotate(breath * 0.001)
  path(coat, [
    35,
    700,
    79,
    492,
    205,
    425,
    242,
    398,
    358,
    398,
    395,
    425,
    521,
    492,
    565,
    700,
  ])
  path(dark, [244, 331, 356, 331, 369, 441, 300, 554, 232, 441])
  path(ink, [
    203,
    423,
    300,
    552,
    387,
    416,
    455,
    463,
    366,
    485,
    300,
    615,
    217,
    490,
    144,
    468,
  ])
  if (attrs.coat === 'flannel') {
    for (let i = 0; i < 8; i++)
      for (const x of [135, 438]) rect('#2a17185a', x + i * 8, 487, 3, 128)
    for (let i = 0; i < 6; i++) rect('#291c1b70', 90, 506 + i * 18, 420, 7)
  }
  for (let n = 0; n < 144; n++) {
    const side = n % 2 ? 1 : -1
    const x = 300 + side * (110 + brush() * 105),
      y = 500 + brush() * 132
    path(
      n % 4 < 2 ? '#10110ec2' : '#cfbe893b',
      [x, y, x - side * 23, y - 25, x - side * 52, y - 33 - brush() * 42],
      0.6 + brush() * 4
    )
  }
  b.restore()
  if (!frozen) {
    b.translate(
      300 + Math.cos(step * 0.35 + k) * 4 + boil() * 2,
      287 + breath * 0.4
    )
    b.rotate(Math.sin(step * 0.18 + k) * 0.029)
    b.translate(-300, -287)
  }
  if (attrs.hair?.includes('bun')) oval(hair, 320, 98, 59, 50)
  if (attrs.hair === 'long' || attrs.hair === 'bob')
    rect(hair, 300 - a - 16, 210, a * 2 + 32, attrs.hair === 'bob' ? 155 : 240)
  if (!attrs.hair && k & 512) oval(hair, 300, 276, a + 28, 184)
  for (const x of [300 - a, 300 + a]) oval('#7b4c38', x, 289, 19, 36)
  oval(skin, 300, 255, a, 139)
  path(skin, [
    300 - a,
    266,
    300 + a,
    266,
    300 + a * 0.74,
    365,
    330,
    410,
    272,
    410,
    300 - a * 0.74,
    365,
  ])
  path('#482b28a8', [
    288,
    161,
    300 + a,
    205,
    300 + a,
    300,
    300 + a * 0.74,
    365,
    330,
    410,
    295,
    410,
    318,
    356,
    290,
    326,
    307,
    264,
  ])
  // A luz rasante deixa uma das faces em sombra.
  path('#171a13a8', [
    298,
    179,
    300 + a * 0.85,
    199,
    300 + a * 0.93,
    285,
    345,
    322,
    356,
    367,
    318,
    405,
    288,
    396,
    311,
    352,
    304,
    317,
    320,
    294,
  ])
  path('#f2deb285', [
    300 - a * 0.79,
    289,
    260,
    306,
    285,
    292,
    267,
    322,
    243,
    329,
  ])
  path('#1714108a', [300 - a * 0.76, 323, 254, 339, 277, 375, 244, 357])
  path('#f8e1b28c', [282, 383, 311, 381, 322, 395, 290, 399])
  for (let n = 0; n < 660; n++) {
    const y = 186 + brush() * 204,
      span = a * Math.sqrt(Math.max(0, 1 - ((y - 262) / 149) ** 2)) * 0.94
    const x = 300 + (brush() * 2 - 1) * span
    const shade = x > 300 || y < 245 || n % 4
    rect(
      shade ? '#130e0b4b' : '#fae5b574',
      x,
      y,
      1 + brush() * 3,
      1 + brush() * 3
    )
  }
  for (const side of [-1, 1]) {
    const x = 300 + side * a * 0.45,
      y = 260 + (k % 9) + side * (2 + (k % 4))
    const shut = !frozen && (step + k + (side === 1 ? 1 : 0)) % 37 < 2
    const pupil =
      x +
      (frozen
        ? 0
        : (motion.x - 0.5) * 13 + (p.signals?.[1] ? (step % 2 ? 5 : -5) : 0))
    oval('#171612cc', x, y, 40, 32, side * 0.16)
    path('#211c17', [
      x - 38,
      y - 8,
      x - 23,
      y - 34,
      x + 33,
      y - 28,
      x + 40,
      y - 4,
      x + 19,
      y + 25,
      x - 8,
      y + 22,
    ])
    for (let j = 0; j < 35; j++) {
      const xx = x + brush() * 55 - 27,
        yy = y + 14 + brush() * 32
      path(
        j % 5 ? '#130e0a69' : '#c5aa7566',
        [xx, yy, xx + side * (5 + boil() * 4), yy + brush() * 16],
        1 + brush()
      )
    }
    if (!shut) {
      oval(
        p.signals?.[1] ? '#b6745e' : '#e4daba',
        x,
        y,
        22,
        8 + (k % 4),
        side * 0.09
      )
      oval('#675432', pupil, y, 11, 11)
      oval('#090a09', pupil, y, 7, 10)
      oval('#fff5d3', pupil - 3, y - 3, 2.7, 2.7)
    }
    path(
      '#201a12',
      [
        x - 27,
        y + 1,
        x - 14,
        y - (shut ? 1 : 9),
        x + 7,
        y - (shut ? 0 : 10),
        x + 26,
        y - 2,
      ],
      4
    )
    path(
      '#35271d',
      [x - 30, y - 20, x - 14, y - 28 + side * 7, x + 25, y - 26 - side * 6],
      10
    )
    path('#6c4831', [x - 21, y + 14, x - 4, y + 21, x + 25, y + 14], 4)
    for (let j = 0; j < 18; j++) {
      const xx = x + side * (24 + brush() * 12),
        yy = y + brush() * 9
      path('#2519137a', [xx, yy, xx + side * 11, yy + 8 + brush() * 12], 1)
    }
  }
  path('#efd2a695', [291, 265, 282, 314, 298, 323, 308, 312])
  path('#311b13', [302, 267, 319, 314, 304, 329, 279, 319, 293, 318, 308, 311])
  oval('#1a1511', 289, 317, 6, 3)
  path('#573424', [272, 323, 258, 337, 252, 357], 3)
  path('#573424', [319, 321, 340, 335, 346, 358], 4)
  const grin = p.is_alpha || p.signals?.[0]
  const gape = (grin ? 13 : 3) + jaw
  path('#241413', [
    249,
    349,
    277,
    352,
    299,
    350,
    324,
    351,
    348,
    344,
    328,
    355 + gape,
    292,
    358 + gape,
    267,
    353 + gape,
  ])
  if (grin)
    for (let j = 0; j < 10; j++) {
      rect(
        '#e7d9b7',
        263 + j * 7,
        353 - Math.abs(j - 5) * 0.55,
        6,
        6 + brush() * 3
      )
    }
  path('#67372b', [271, 360 + gape, 295, 364 + gape, 325, 357 + gape], 3)
  if (attrs.beard) {
    path(hair, [
      300 - a * 0.83,
      312,
      251,
      350,
      300,
      382,
      350,
      349,
      300 + a * 0.83,
      309,
      365,
      386,
      320,
      434,
      277,
      434,
      234,
      389,
    ])
    path(hair, [252, 354, 280, 336, 321, 336, 350, 354, 300, 349])
  }
  if (attrs.hair === 'receding') {
    for (const side of [-1, 1])
      oval(hair, 300 + side * a * 0.85, 206, 19, 44, 0.3 * side)
  } else if (attrs.hair !== 'bald') {
    oval(hair, 300, 173, a + 3, 67)
    for (let i = 0; i < 42; i++) {
      const x = rand() * a * 1.87 - a * 0.93
      oval(
        hair,
        300 + x,
        157 + Math.abs(x) * 0.32,
        14,
        27 + rand() * (k & 1024 ? 61 : 29),
        k & 2048 ? 0.44 : -0.28
      )
    }
  }
  if (attrs.hair !== 'bald') {
    for (let j = 0; j < 104; j++) {
      const x = (brush() - 0.5) * a * 1.87,
        y = 143 + brush() * 29 + x * x * 0.003
      if (attrs.hair === 'receding' && Math.abs(x) < a * 0.69) continue
      const bend = (boil() - 0.5) * 5
      path(
        j % 4 ? '#140f0e99' : '#b79f6f66',
        [
          300 + x,
          y - 23,
          288 + x + bend,
          y + 13,
          296 + x + bend,
          y + 41 + brush() * 28,
        ],
        1 + brush() * 2
      )
    }
  }
  if (p.is_alpha)
    path(ink, [
      244,
      328,
      270,
      353,
      301,
      361,
      334,
      350,
      354,
      329,
      332,
      364,
      299,
      375,
      263,
      361,
    ])
  if (attrs.hair === 'cap' || attrs.hair === 'helmet') {
    oval(coat, 300, 175, a + 17, 81)
    rect(ink, 178, 216, 252, 17)
  }
  if (attrs.face === 'masked') {
    rect('#22302d', 194, 230, 212, 66)
    rect('#8a9380', 202, 237, 196, 45)
    path('#31332f', [210, 299, 390, 299, 359, 392, 246, 392])
    for (const x of [223, 377]) {
      oval(ink, x, 356, 40, 41)
      oval('#67533a', x, 356, 31, 31)
      for (let i = -2; i <= 2; i++) rect(ink, x - 22, 356 + i * 9, 44, 4)
    }
  }
  if (p.role === 'Pregador') {
    path('#4f3026', [
      163,
      457,
      166,
      211,
      247,
      72,
      360,
      78,
      439,
      230,
      437,
      453,
      388,
      376,
      399,
      237,
      299,
      160,
      200,
      237,
      216,
      389,
    ])
  }
  if (p.is_faction === 'vigilante') {
    path(ink, [375, 610, 453, 321], 21)
    path('#715338', [376, 584, 419, 423], 30)
  }
  if (p.brings_cat && night) blackCat(oval, path, 374, 465)
  if (!attrs.hair && k & 4096)
    for (const x of [252, 348]) {
      b.beginPath()
      b.arc(x, 265 + (k % 9), 34, 0, 7)
      b.strokeStyle = ink
      b.lineWidth = 4
      b.stroke()
    }
  if (o.mode === 'aura') {
    if (odd)
      for (let i = 0; i < 90; i++) {
        const x = 350 + rand() * 75,
          y = 222 + rand() * 207
        if (alt)
          rect(
            '#fffefa',
            Math.floor(x / 24) * 24,
            Math.floor(y / 24) * 24,
            24,
            24
          )
        else oval('#fffefa', x, y, rand() * 24, rand() * 31)
      }
    else if (alt)
      for (let i = 0; i < 2400; i++)
        rect('#fffefa55', rand() * 600, rand() * 600, 2, 2)
  }
  b.restore()
  b.restore()
}

function blackCat(oval, path, x, y) {
  const fur = '#121416'
  oval(fur, x, y + 38, 53, 65)
  path(fur, [
    x - 41,
    y,
    x - 46,
    y - 57,
    x - 12,
    y - 31,
    x + 12,
    y - 31,
    x + 46,
    y - 57,
    x + 41,
    y,
  ])
  oval(fur, x, y, 45, 36)
  for (const side of [-1, 1]) {
    oval('#d6b859', x + side * 18, y, 9, 5, -side * 0.3)
    oval(fur, x + side * 18, y, 2, 5)
    for (let i = 0; i < 3; i++)
      path('#afa58a', [x + side * 11, y + 14, x + side * 58, y + 8 + i * 8], 1)
  }
}

// Fixed vanishing point with a wider field of view on landscape screens.
function drawRoom({
  motion,
  b,
  rect,
  path,
  oval,
  rand,
  left,
  right,
  top,
  bottom,
  o,
  p,
}) {
  const coal = '#111315',
    brass = '#ae8152',
    wood = '#533a2d',
    rust = '#7c4634'
  const cellar =
    (o.mode !== 'menu' &&
      o.mode !== 'tv' &&
      o.mode !== 'ending' &&
      o.room === 'Porão') ||
    (o.mode === 'ending' && o.end === 1)
  const corridor =
    (o.mode !== 'menu' &&
      o.mode !== 'tv' &&
      o.mode !== 'ending' &&
      o.room === 'Corredor') ||
    o.mode === 'door'
  const kitchen =
    o.mode !== 'menu' &&
    o.mode !== 'tv' &&
    o.mode !== 'ending' &&
    o.room === 'Cozinha'
  const dark =
    cellar || o.mode === 'door' || o.mode === 'death' || o.mode === 'ending'
  const edge = corridor ? 165 : 36
  const far = 600 - edge
  function glow(x, y, r, color) {
    const g = b.createRadialGradient(x, y, 1, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, '#100f0e00')
    rect(g, x - r, y - r, r * 2, r * 2)
  }
  function label(text, x, y, sz, color) {
    b.font = 'bold ' + sz + 'px monospace'
    b.fillStyle = color
    b.fillText(text, x, y)
  }
  function board(x, y, w, h, color) {
    rect(color, x, y, w, h)
    rect('#ffc87652', x, y, w, 2)
    rect('#100d0b99', x, y + h - 4, w, 4)
    for (let n = 0; n < 16; n++)
      rect(
        '#22170e33',
        x + rand() * w * 0.75,
        y + rand() * h,
        rand() * w * 0.25,
        1
      )
    for (const side of [x + 6, x + w - 6]) oval(coal, side, y + h / 2, 1.8, 1.8)
  }
  rect('#211f1d', left, top, right - left, bottom - top)
  rect(
    dark ? '#34312d' : kitchen ? '#6f7261' : '#70523d',
    edge,
    61,
    far - edge,
    337
  )
  for (let x = edge; x < far; x += 22) rect('#21140e35', x, 62, 2, 335)
  for (const [x, X] of [
    [edge, left],
    [far, right],
  ]) {
    const depth = Math.abs(X - x) / (300 - edge)
    const lo = 398 + depth * 145,
      hi = 61 - depth * 190
    path('#413329', [x, 61, X, hi, X, lo, x, 398])
    for (let y = 72; y < 400; y += 30)
      path('#21171077', [x, y, X, y + depth * (y - 253)], 2)
    path(coal, [x, 398, X, lo], 9)
  }
  rect('#382a22', left, 398, right - left, bottom - 398)
  for (let x = edge - 500; x < far + 550; x += 55)
    path(
      '#151517',
      [x, 399, 300 + ((x - 300) * (bottom - 245)) / 154, bottom],
      3
    )
  for (let y = 405; y < bottom; y += (y - 370) * 0.42)
    rect('#17151499', left, y, right - left, 2)
  rect(coal, edge, 384, far - edge, 16)
  if (cellar) {
    for (let j = 0; j < 10; j++) {
      rect('#15171a99', edge, 68 + j * 31, far - edge, 2)
      for (let i = 0; i < 5; i++)
        rect('#15171a99', edge + i * 121 + 56 * (j % 2), 68 + j * 31, 2, 31)
    }
    for (let j = 0; j < 3; j++) {
      const y = 110 + j * 31
      path(coal, [left, y, 364, y, 390, y + 28, 390, 388], 22)
      path('#695043', [left, y - 6, 366, y - 6, 396, y + 25, 396, 388], 4)
    }
    for (let x = 74; x < 260; x += 64) rect(coal, x, 112, 9, 287)
    for (let y = 118; y < 399; y += 39) rect('#66584a', 75, y, 136, 10)
  } else if (!corridor) {
    glow(345, 185, 380, '#ff9d3c99')
    rect(coal, 214, 89, 257, 217)
    rect('#fabc68', 227, 99, 231, 193)
    for (let y = 104; y < 290; y += 25) rect('#a64428', 227, y, 231, 8)
    rect(coal, 338, 95, 10, 201)
    for (let n = 0; n < 4; n++) {
      b.save()
      b.translate(204 + motion.dx * 0.7, 102 + n * 49 + motion.dy * 0.7)
      b.rotate(n % 2 ? 0.08 : -0.09)
      board(0, 0, 278, 38, wood)
      b.restore()
    }
    for (let j = 0; j < 5; j++)
      path('#ffc07415', [
        220,
        131 + j * 31,
        465,
        135 + j * 31,
        105,
        480 + j * 27,
        left,
        465 + j * 23,
      ])
    if (kitchen) {
      for (const x of [48, 122, 478]) board(x, 75, 69, 126, '#575748')
      rect('#21231f', 45, 309, 508, 78)
      rect('#aa997d', 45, 306, 508, 6)
      for (let x = 52; x < 540; x += 83) {
        board(x, 319, 77, 64, '#47483e')
        rect(brass, x + 21, 325, 36, 4)
      }
      path('#322924', [154, 305, 154, 273, 166, 262, 185, 262, 185, 275], 7)
      for (let x = 374; x < 528; x += 27) {
        rect('#342619', x, 270, 21, 36)
        rect(brass, x + 1, 268, 19, 4)
      }
    } else {
      rect(coal, 45, 74, 125, 317)
      for (let y = 94; y < 380; y += 70) {
        for (let x = 51; x < 152; x += 12) {
          const h = 22 + rand() * 38
          rect(
            [wood, '#4e5548', '#594137'][Math.floor(rand() * 3)],
            x,
            y + 54 - h,
            10,
            h
          )
          rect(brass, x, y + 45, 10, 2)
        }
        board(46, y + 54, 122, 9, wood)
      }
      rect('#36231f', 204, 338, 294, 69)
      rect('#663c2f', 214, 319, 258, 61)
      for (let x = 221; x < 476; x += 85) board(x, 369, 80, 23, '#714335')
    }
  }
  if (corridor || (o.mode === 'ending' && o.end === 3)) {
    const close = o.mode === 'door'
    b.save()
    b.translate(300 + motion.dx * 0.7, 247 + motion.dy * 0.7)
    b.scale(close ? 1.83 : 1, close ? 1.83 : 1)
    b.translate(-300, -247)
    rect(coal, 193, 67, 214, 333)
    rect('#946d43', 204, 78, 192, 314)
    rect('#39271f', 206, 79, 189, 310)
    for (const x of [216, 304])
      for (const y of [95, 256]) {
        rect('#211916', x, y, 78, 119)
        board(x + 5, y + 6, 68, 107, '#443125')
      }
    for (let i = 0; i < 80; i++)
      rect('#140e0c42', 210 + rand() * 176, 92 + rand() * 245, 1, rand() * 60)
    for (const [r, color] of [
      [11, coal],
      [9, brass],
      [6, coal],
      [2, '#e7af6f'],
    ])
      oval(color, 300, 222, r, r)
    rect(coal, 363, 224, 21, 53)
    oval(brass, 374, 238, 10, 10)
    oval(wood, 376, 241, 7, 7)
    for (let i = 0; i < 14; i++)
      oval(
        i % 2 ? brass : coal,
        352 + i * 4,
        178 + 17 * Math.sin(i * 0.23),
        4,
        2,
        i * 0.18
      )
    rect('#ffbe76', 205, 389, 190, 2)
    if (o.mode === 'ending')
      for (let i = 0; i < 2; i++) {
        b.save()
        b.translate(300, 224)
        b.rotate(i ? 0.48 : -0.48)
        board(-134, -12, 268, 24, '#ae7b33')
        label('QUARENTENA', -49, 6, 16, coal)
        b.restore()
      }
    b.restore()
  }
  if (dark) rect('#080c10a9', left, top, right - left, bottom - top)
  if (o.mode === 'menu') {
    rect('#100f12a6', left, top, right - left, bottom - top)
    glow(348, 217, 265, '#e98f434c')
    for (let i = 0; i < 94; i++) {
      const x = rand() * 380 + 85,
        y = rand() * 310 + 120
      oval('#fbd48c64', x, y, 0.4 + rand() * 0.9, 0.55)
    }
    // A receiver, a loose wire and the empty chair in front of the player.
    path('#131414', [
      left,
      475,
      530,
      460,
      right,
      505,
      right,
      bottom,
      left,
      bottom,
    ])
    board(37, 382, 211, 88, '#39291e')
    rect(coal, 44, 390, 197, 71)
    rect('#a26a37', 52, 397, 118, 21)
    for (let j = 0; j < 28; j++)
      rect('#302219', 55 + j * 4, 398, 1, j % 4 ? 7 : 14)
    rect('#f6c773', 128, 396, 2, 24)
    for (let j = 0; j < 7; j++) rect('#3d3329', 53, 425 + j * 4, 118, 2)
    for (const x of [194, 224]) oval('#604331', x, 434, 12, 12)
    oval('#f7af5c', 223, 407, 3, 3)
    path(coal, [73, 382, 58, 298, 23, 250], 3)
    path(coal, [187, 469, 259, 484, 280, 489, 329, 487, 391, 501], 3)
    for (let i = 0; i < 4; i++) board(370 + i * 37, 389, 12, 199, '#211c18')
    board(355, 359, 163, 38, '#30231d')
    board(352, 504, 164, 25, '#201c18')
    return
  }
  if (o.mode === 'door') {
    rect('#090a0bf5', left, top, right - left, bottom - top)
    glow(300, 210, 150, '#70341929')
    oval('#b57842', 300, 201, 3, 3)
  }
  if (o.mode === 'tv') {
    rect('#111516ac', left, top, right - left, bottom - top)
    glow(280, 245, 356, '#c9cc9266')
    path(coal, [205, 40, 298, 130, 385, 19], 5)
    board(37, 417, 526, 46, wood)
    rect(coal, 69, 117, 461, 302)
    board(74, 119, 451, 284, wood)
    rect(coal, 87, 133, 353, 257)
    b.save()
    b.beginPath()
    b.roundRect(100, 146, 326, 230, 37)
    b.clip()
    rect('#768275', 100, 145, 326, 234)
    for (let i = 0; i < 5000; i++)
      rect(
        rand() > 0.5 ? '#e2e2ca2e' : '#17191136',
        100 + rand() * 326,
        145 + rand() * 230,
        rand() * 8,
        1.6
      )
    glow(264, 225, 127, '#e7e7bb9e')
    path('#222920', [
      148,
      329,
      167,
      283,
      229,
      261,
      244,
      250,
      288,
      251,
      304,
      263,
      368,
      284,
      384,
      333,
    ])
    rect('#30352a', 246, 234, 40, 43)
    oval('#202721', 265, 212, 44, 58)
    oval('#202721', 224, 217, 7, 12)
    oval('#202721', 305, 217, 7, 12)
    path('#444b3b', [
      286,
      173,
      302,
      199,
      295,
      232,
      277,
      252,
      263,
      254,
      283,
      230,
      278,
      202,
    ])
    path('#879379', [236, 211, 251, 209, 254, 212], 2)
    path('#879379', [276, 211, 292, 210], 2)
    path('#888f76', [227, 262, 265, 283, 302, 262, 270, 315, 259, 315])
    path('#21231d', [
      257,
      281,
      272,
      281,
      270,
      298,
      277,
      321,
      254,
      321,
      261,
      298,
    ])
    for (let i = 0; i < 9; i++)
      rect(
        '#e8e5cc44',
        100 + rand() * 120,
        156 + rand() * 145,
        182 + rand() * 31,
        1 + rand() * 3
      )
    rect('#252d25', 100, 310, 326, 39)
    label('BOLETIM  /  0' + (o.day || 1), 157, 337, 23, '#c9d6b6')
    rect('#dfd7c288', 100, 150 + ((motion.step * 19) % 215), 326, 4)
    for (let y = 146; y < 376; y += 4) rect('#18201877', 100, y, 326, 1.25)
    b.restore()
    for (const y of [175, 240]) {
      oval(coal, 483, y, 27, 27)
      oval('#937352', 483, y, 22, 22)
      path('#36271b', [473, y + 16, 493, y - 16], 7)
    }
    for (let y = 283; y < 363; y += 7) rect(coal, 450, y, 60, 4)
    oval('#e3894d', 483, 380, 4, 4)
  }
  if (o.mode === 'house' && corridor && o.cat) {
    const x = left + (right - left) * 0.82
    blackCat(oval, path, x - 47, 349)
    rect('#9b7549', x - 24, 403, 51, 54)
    oval('#b9ac84', x + 2, 402, 26, 7)
    label('RAÇÃO', x - 19, 434, 14, coal)
  }
  if (o.mode === 'house' && kitchen) {
    board(left, 441, right - left, 134, '#39261e')
    const x = left + (right - left) * 0.82
    const mug = left + (right - left) * 0.68
    oval('#d2bea0', mug + 27, 424, 20, 19)
    oval(wood, mug + 27, 424, 14, 13)
    rect('#bba37e', mug - 26, 397, 52, 55)
    oval('#e4d7bc', mug, 397, 26, 7)
    oval('#37241a', mug, 397, 23, 5)
    label('CAFÉ', mug - 17, 433, 14, coal)
    b.save()
    b.translate(x, 453)
    oval(coal, -11, 0, 65, 11)
    path('#241d11', [
      -30,
      0,
      -30,
      -94,
      -12,
      -121,
      -12,
      -159,
      12,
      -159,
      12,
      -121,
      30,
      -94,
      30,
      0,
    ])
    rect('#6d3a19', -25, -90, 50, 84)
    rect('#cea56d', -27, -77, 54, 53)
    label('KOMBUCHA', -24, -49, 10, '#422515')
    rect('#ffd88e77', -20, -95, 4, 83)
    rect('#ffd88e77', -9, -146, 3, 25)
    board(-15, -163, 30, 11, rust)
    b.restore()
  }
  if (o.mode === 'death') {
    glow(288, 302, 260, '#b13b2899')
    if (p?.v) {
      oval(coal, 147, 329, 43, 36)
      path(coal, [179, 331, 265, 291, 323, 354, 401, 283, 493, 343], 37)
      path(coal, [241, 325, 191, 271, 144, 303], 16)
      for (let i = 0; i < 8; i++)
        path('#d69a6e', [222 + i * 13, 277, 212 + i * 13, 255 - rand() * 44], 2)
    } else
      for (const x of [148, 283, 418]) {
        b.save()
        b.translate(x, 324)
        b.rotate(0.36)
        path('#121518', [
          -54,
          139,
          -55,
          -47,
          -29,
          -115,
          18,
          -119,
          51,
          -68,
          46,
          138,
        ])
        path('#5a5851', [
          -44,
          119,
          -43,
          -47,
          -25,
          -105,
          11,
          -110,
          30,
          -74,
          -16,
          -61,
        ])
        path('#999383', [0, -98, 5, 124], 2)
        rect('#c8ad82', -20, 72, 38, 25)
        b.restore()
      }
  }
  if (o.mode === 'ending' && o.end === 2)
    for (let i = 0; i < 5; i++) {
      const x = 73 + i * 111,
        y = 219 + rand() * 80
      oval(coal, x, y, 52, 79)
      oval(coal, x, y + 170, 89, 137)
      for (const dx of [-19, 19]) oval('#d5975f', x + dx, y, 5, 2)
    }
  if (o.mode === 'ending' && o.end === 4) {
    board(96, 208, 407, 154, wood)
    rect(coal, 111, 222, 376, 123)
    for (let i = 0; i < 26; i++) rect('#493c2a', 127 + 6 * i, 235, 3, 98)
    rect('#bf8d52', 303, 238, 165, 40)
    for (let i = 0; i < 32; i++) rect(coal, 309 + i * 5, 240, 1, i % 5 ? 8 : 17)
    for (let x = 327; x < 473; x += 55) oval('#6d6151', x, 309, 20, 20)
    path(coal, [467, 208, 467, 171, 443, 147], 6)
    path(coal, [397, 114, 346, 77], 6)
  }
  for (let i = 0; i < 205; i++)
    rect(
      '#ffdd962d',
      left + rand() * (right - left),
      rand() * 465,
      rand() * 2,
      1.6
    )
}

// Anatomical plates share the resident's palette. Light and movement are applied
// in the fragment shader, so the underlying evidence is stable between frames.
function physical({
  motion,
  b,
  rect,
  oval,
  path,
  skin,
  hair,
  odd,
  alt,
  z,
  rand,
  left,
  top,
  width,
  height,
}) {
  const { step, frozen } = motion
  const jaw = frozen ? 0 : [0, 3, 4, 0, -2, 1, 0, 0, 2][step % 9]
  const shade = '#733d30',
    bone = '#dbc196',
    ink = '#24191a',
    red = '#992d26'
  rect('#141515', left, top, width, height)
  const flesh = b.createRadialGradient(285, 250, 25, 300, 300, 300)
  flesh.addColorStop(0, skin)
  flesh.addColorStop(0.82, shade)
  flesh.addColorStop(1, '#21181a')
  if (z < 2) oval(flesh, 300, 300, 313, 310)
  if (z === 0) {
    for (const x of [258, 342]) oval(shade, x, 164, 23, 10)
    path(shade, [178, 214, 138, 241, 99, 324], 5)
    path(shade, [421, 214, 462, 241, 501, 324], 5)
    oval('#803b33', 300, 307, 181, 93)
    oval(ink, 300, 308, 168, 71)
    oval(odd && alt ? red : '#af6052', 300, 262, 137, 30)
    oval('#a64c48', 300, 350, 112, 21)
    for (let i = 0; i < 8; i++) {
      const x = 300 + (i - 3.5) * 34,
        dy = (i - 3.5) ** 2 * 1.7
      b.save()
      b.translate(x, 300)
      if (!odd) b.rotate((rand() - 0.5) * 0.25)
      for (const row of [-1, 1]) {
        const y = row === 1 ? 24 + jaw - dy * 0.5 : -51 + dy
        const h = row === 1 ? 33 - dy * 0.4 : 55 - dy * 0.6
        b.fillStyle = odd && !alt ? '#fffefa' : bone
        b.beginPath()
        b.roundRect(-16, y, 32, h - (odd ? 0 : rand() * 8), 7)
        b.fill()
        rect('#fff5cb70', -12, y + 7, 4, h * 0.4)
      }
      b.restore()
    }
    if (!odd && !alt) oval('#766b58', 181, 287, 11, 9)
    if (!odd && alt)
      for (let i = 0; i < 13; i++)
        path('#4c3027', [241 + i * 9, 379, 237 + i * 9, 388 + rand() * 8], 2)
    if (odd && alt) {
      path(red, [331, 252, 336, 294, 332, 310, 337, 356, 342, 304, 340, 253])
      oval(red, 337, 356, 5, 9)
    }
  } else if (z === 1) {
    path(shade, [299, 252, 273, 389, 312, 409, 336, 394], 6)
    for (const x of [193, 407]) {
      oval('#542e29', x, 301, 97, 62)
      oval(odd && alt ? '#cf6758' : '#d4c4a3', x, 300, 83, 38)
      if (odd && alt)
        for (let i = 0; i < 20; i++) {
          const side = i % 2 ? 1 : -1,
            y = rand() * 48 + 276
          path(
            red,
            [
              x + side * 68,
              y,
              x + side * 56,
              y + 5,
              x + side * 42,
              y - 3,
              x + side * 32,
              y + 2,
            ],
            2
          )
        }
      b.save()
      b.translate(
        frozen
          ? 0
          : motion.dx * 0.62 + (odd && !alt ? (step % 2 ? 10 : -10) : 0),
        motion.dy * 0.5
      )
      oval('#615e3c', x, 300, 34, 36)
      oval(ink, x, 300, 20, 24)
      oval('#fffbd5', x - 12, 288, 7, 7)
      b.restore()
      if (!frozen && (step + (x === 193 ? 1 : 0)) % 41 === 39)
        oval(shade, x, 300, 84, 40)
      path(hair, [x - 92, 249, x - 55, 220, x + 28, 216, x + 88, 238], 15)
      if (!odd && alt)
        path('#ffe6bb', [x - 46, 327, x - 20, 334, x + 23, 334, x + 56, 325], 4)
      if (!odd && !alt)
        path(
          '#563932',
          [x - 74, 350, x - 37, 376, x + 21, 380, x + 71, 356],
          11
        )
    }
  } else if (z === 2) {
    oval(flesh, 300, 397, 151, 166)
    oval(flesh, 152, 373, 43, 98, -0.55)
    for (let i = 0; i < 4; i++) {
      const x = 199 + 68 * i,
        y = [171, 143, 169, 220][i]
      oval(skin, x, y + 137, 34, 150)
      rect(skin, x - 33, y + 24, 66, 196)
      oval('#ddac86', x, y + 38, 25, !odd && alt ? 16 : 35)
      if (odd && !alt)
        for (let j = 0; j < 37; j++)
          oval(
            '#292019',
            x + rand() * 38 - 19,
            y + rand() * 10 + 12,
            rand() * 5,
            rand() * 7
          )
      for (let j = 0; j < 3; j++)
        path(
          shade,
          [
            x - 22,
            y + 101 + j * 5,
            x + 6,
            y + 108 + j * 5,
            x + 23,
            y + 101 + j * 5,
          ],
          2
        )
      if (odd && alt)
        for (let j = 0; j < 21; j++) {
          const u = x + rand() * 44 - 22,
            v = y + 78 + rand() * 90
          path(j % 2 ? '#a44732' : '#99927b', [
            u,
            v,
            u + 9,
            v - 4,
            u + 6,
            v + 16,
            u - 5,
            v + 9,
          ])
        }
      if (!odd && !alt)
        for (let j = 0; j < 7; j++)
          oval(
            '#514034a8',
            x + rand() * 27 - 19,
            y + rand() * 47 + 91,
            rand() * 11,
            6
          )
    }
  } else if (z === 3) {
    path('#535747', [44, 570, 132, 149, 428, 51, 576, 442, 543, 588])
    oval(flesh, 230, 383, 178, 213, 0.4)
    oval(flesh, 369, 187, 95, 231, 0.64)
    path(skin, [165, 287, 255, 148, 388, 252, 355, 423, 231, 464])
    path(shade, [183, 209, 239, 284, 306, 313, 351, 395], 10)
    if (odd && alt)
      for (let i = 0; i < 130; i++) {
        const x = 214 + rand() * 126,
          y = 288 + (x - 266) * 0.79 + rand() * 52
        path('#e2dcb3', [x, y, x + 5, y - 13, x + 16, y - 20], 1 + rand() * 3)
      }
    if (!odd) {
      if (alt) oval('#aa352a70', 276, 310, 107, 53, 0.61)
      for (let i = 0; i < 96; i++) {
        const x = 209 + rand() * 145,
          y = 285 + (x - 260) * 0.65 + rand() * 34
        path(hair, [x, y, x - 11, y + 13, x - 7, y + 26], 1.6)
      }
      if (!alt)
        for (let i = 0; i < 13; i++)
          oval('#f8e3b89a', 184 + rand() * 142, 300 + rand() * 83, 2, 7)
    }
  } else if (z === 4) {
    oval(flesh, 423, 282, 242, 301)
    oval(skin, 291, 298, 127, 176, 0.24)
    oval(shade, 290, 279, 102, 139, 0.21)
    path(
      '#ce916d',
      [233, 289, 236, 219, 290, 176, 351, 196, 370, 259, 332, 367, 286, 399],
      18
    )
    oval('#482b23', 290, 299, 62, 77)
    oval(ink, 300, 300, 40, 49)
    oval(skin, 243, 337, 27, 42, -0.3)
    if (odd) {
      if (alt) path('#301f1a', [291, 322, 314, 321, 292, 412])
      b.save()
      if (!frozen)
        b.translate(
          Math.round(Math.sin(step * 0.58) * 10),
          Math.round(Math.cos(step * 0.37) * 12)
        )
      for (const dir of [-1, 1])
        for (let i = -1; i <= 1; i++)
          path(
            '#c69252',
            [
              300,
              300 + i * 9,
              300 + dir * 16,
              294 + i * 11,
              300 + dir * 22,
              300 + i * 13,
            ],
            2
          )
      oval('#92542c', 300, 300, 11, 19)
      oval('#221711', 300, 282, 8, 7)
      rect(ink, 299, 285, 2, 31)
      b.restore()
    } else if (!alt)
      for (let i = 0; i < 25; i++)
        oval('#bd8240', 311 + rand() * 29, 336 + rand() * 28, rand() * 6, 4)
  }
  const scratch = mulberry32(102 + z)
  for (let i = 0; i < 1450; i++) {
    const x = scratch() * 580,
      y = scratch() * 580
    rect(
      i % 4 ? '#23181143' : '#efdbb354',
      x,
      y,
      scratch() * 4 + 0.7,
      scratch() * 5 + 0.5
    )
  }
  const beam = b.createRadialGradient(300, 300, 100, 300, 300, 286)
  beam.addColorStop(0, '#ffe9ae0c')
  beam.addColorStop(0.7, '#10111244')
  beam.addColorStop(1, '#0d1010fa')
  rect(beam, left, top, width, height)
}
