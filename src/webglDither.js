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
const int grid[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
void main(){
 vec2 p=uv-lens.zw;
 float r=length(p*lens.xy)*2.;
 bool door=scene.y==1.;
 if(scene.y==3.)p+=vec2(.004,.012)*sin(scene.x*8.)*step(.62,fract(scene.x*.065))*(1.-smoothstep(.05,.35,length(p)));
 if(scene.y==4.)p.x+=.005*sin(39.*p.y+scene.x)*step(.955,fract(p.y*5.+scene.x*.13));
 vec2 st=lens.zw+p*(door?.71+.27*r*r:.983+.06*dot(p,p));
 float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233))+scene.x)*43758.54);
 st.x+=step(.998,fract(sin(floor(st.y*180.)+scene.x)*4573.))*.005;
 vec3 col=texture(picture,clamp(st,.0,1.)).rgb;
 if(scene.y==2.)col=(1.-col.bgr)*vec3(.81,.88,.76);
 ivec2 idx=ivec2(gl_FragCoord.xy)%4;
 float d=(float(grid[idx.x+idx.y*4])-.5)/16.;
 col*=1.-.56*dot(p,p);
 col+=(grain-.5)*(.085+scene.z*.1)+.016*sin(gl_FragCoord.y*2.09);
 col=floor(col*14.+d)/14.;
 if(door)col=mix(col,vec3(.067,.075,.08),smoothstep(.925,.964,r));
 pixel=vec4(mix(max(col,vec3(.045)),vec3(1.,.96,.8),scene.w),1.);
}`
export class DitherRenderer {
  init(canvas) {
    this.canvas = canvas
    this.art = document.createElement('canvas')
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
      this.scene = g.getUniformLocation(program, 'scene')
      this.lens = g.getUniformLocation(program, 'lens')
      g.bindTexture(g.TEXTURE_2D, g.createTexture())
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
    }
    this.observer = new ResizeObserver(() => this.paint())
    this.observer.observe(canvas)
    this.motion.onchange = () => {
      if (!document.hidden) this.resume()
    }
    this.resume()
  }
  renderPortrait(person, options = {}) {
    this.person = person
    this.options = options
    this.paint()
  }
  paint() {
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
    this.art.width = w
    this.art.height = h
    const b = this.art.getContext('2d'),
      scale = Math.min(w, h) / 600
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
    illustrate(b, this.person, this.options, w / scale, h / scale, cx, cy)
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
        fallback.arc(w * cx, h * cy, 0.47 * Math.min(w, h), 0, 2 * Math.PI)
        fallback.clip()
      }
      if (this.options.mode === 'aura') fallback.filter = 'invert(1) sepia(.45)'
      fallback.drawImage(this.art, 0, 0)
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
      this.motion.matches ? 0 : Math.floor(t / 80),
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
    g.drawArrays(g.TRIANGLES, 0, 3)
  }
  triggerAuraFlash() {
    this.flash = performance.now() + 330
    this.draw()
  }
  pause() {
    cancelAnimationFrame(this.frame)
  }
  resume() {
    this.pause()
    const loop = (t) => {
      if (!this.last || t - this.last > 65) {
        this.draw()
        this.last = t
      }
      if (!this.motion.matches && this.gl)
        this.frame = requestAnimationFrame(loop)
    }
    this.frame = requestAnimationFrame(loop)
  }
}
function illustrate(b, p, o, width, height, cx, cy) {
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
  if (interior || (o.mode === 'ending' && o.end !== 0)) {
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
      o,
      p,
    })
    b.restore()
    if (!p || !['house', 'inspect', 'aura'].includes(o.mode)) return
  } else {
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
  if (interior) b.translate(0, offset)
  if (o.mode === 'house') {
    b.translate(225, 316)
    b.scale(0.63, 0.63)
    b.translate(-300, -300)
  }
  const k = p.face || 0,
    z = Number(o.zoomTarget),
    exam = o.mode === 'inspect' || o.mode === 'aura',
    odd = exam && p.signals?.[z]
  b.save()
  if (exam && z < 4) {
    b.translate(300, 249)
    b.scale(1.45, 1.45)
    b.translate(-300, -325)
  }
  const skin = ['#d29a67', '#9b6449', '#d2ae87', '#ad7860'][k % 4]
  const hair = ['#302320', '#1d1a1a', '#765343', '#908375'][(k >> 2) % 4]
  const coat = ['#5d4735', '#5f665a', '#7b392a', '#41474a'][(k >> 4) % 4],
    a = 86 + ((k >> 6) % 23)
  if (z === 4 && exam)
    for (const x of odd ? [175, 425] : [175]) oval(ink, x, 289, 102, 162)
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
  if (k & 512) oval(hair, 300, 276, a + 28, 184)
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
  for (const side of [-1, 1]) {
    let x = 300 + side * a * 0.45,
      y = 264 + (k % 9)
    oval('#56392f', x, y - 4, 34, 19, side * 0.12)
    oval('#dfc598', x, y, 21, 6 + (k % 5))
    oval(ink, x + ((k >> 7) % 9) - 4, y, 7, 8)
    oval(light, x + 3, y - 2, 2, 2)
    path(
      hair,
      [x - 29, y - 21 - side * (k % 14), x + 29, y - 21 + side * (k % 14)],
      8
    )
    path('#5a372d', [x - 19, y + 14, x + 14, y + 17, x + 25, y + 9], 2)
  }
  path('#63382c', [296, 272, 281, 320, 305, 327, 323, 318], 4)
  path('#392222', [263, 359, 292, 351 + (k % 11), 337, 360, 298, 367])
  path('#724737', [279, 377, 317, 378], 3)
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
  if (k & 4096)
    for (const x of [252, 348]) {
      b.beginPath()
      b.arc(x, 265 + (k % 9), 34, 0, 7)
      b.strokeStyle = ink
      b.lineWidth = 4
      b.stroke()
    }
  if (z === 5 && odd)
    for (let i = 0; i < 45; i++)
      oval(
        '#fff8dc',
        346 + rand() * 64,
        288 + rand() * 72,
        rand() * 26,
        rand() * 18
      )
  b.restore()
  b.restore()
  if (exam && z < 4) {
    const spot = b.createRadialGradient(300, 220, 65, 300, 220, 269)
    spot.addColorStop(0, '#fff4ba11')
    spot.addColorStop(0.6, '#27190322')
    spot.addColorStop(1, '#0b0b0de0')
    rect(spot, left, top, width, height)
    b.save()
    b.translate(0, offset - (height > 750 ? 65 : 89))
    rect('#161818', 68, 441, 464, 105)
    for (let x = 78; x < 530; x += 20) rect('#463b31', x, 449, 1, 92)
    for (let y = 453; y < 542; y += 20) rect('#463b31', 78, y, 442, 1)
    const wave = []
    for (let x = 0; x < 440; x++) {
      const t = x % 110
      const v = [
        Math.sin(x * 0.53) * Math.exp(-Math.abs(x - 220) / 30),
        Math.sin(x * 0.066),
        Math.exp(-((t - 38) ** 2) / 21) - 0.4 * Math.exp(-((t - 46) ** 2) / 21),
        Math.sin(x * 0.29) * 0.66,
      ][z]
      const change = [
        Math.sin(x * 0.53) * Math.exp(-Math.abs(x - 118) / 27),
        x > 135 && x < 310 ? -v : 0,
        Math.exp(-((t - 71) ** 2) / 26),
        Math.sin(x * 0.8) * 0.4,
      ][z]
      wave.push(x + 80, 495 - (v + (odd ? change : 0)) * 36)
    }
    path(light, wave, 2.6)
    b.restore()
  }
}

// Fixed vanishing point with a wider field of view on landscape screens.
function drawRoom({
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
      b.translate(204, 102 + n * 49)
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
    b.translate(300, 247)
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
  if (o.mode === 'house') {
    board(left, 441, right - left, 134, '#39261e')
    const x = right - Math.min(128, (right - left) * 0.18)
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
