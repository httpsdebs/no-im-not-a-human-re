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
uniform vec2 lens;
out vec4 pixel;
const int grid[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
void main(){
 vec2 p=uv-.5;
 float r=length(p*lens)*2.;
 bool door=scene.y==1.;
 vec2 st=.5+p*(door?.71+.27*r*r:.983+.06*dot(p,p));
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
    b.translate(w / 2, h / 2)
    b.scale(scale, scale)
    b.translate(-300, -300)
    illustrate(b, this.person, this.options, w / scale, h / scale)
    if (g) {
      g.viewport(0, 0, w, h)
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, this.art)
      g.uniform2f(this.lens, w / Math.min(w, h), h / Math.min(w, h))
    } else {
      const fallback = c.getContext('2d')
      fallback.save()
      fallback.fillStyle = '#111315'
      fallback.fillRect(0, 0, w, h)
      if (this.options.mode === 'peephole') {
        fallback.beginPath()
        fallback.arc(w / 2, h / 2, 0.47 * Math.min(w, h), 0, 2 * Math.PI)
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
      o.mode === 'peephole' ? 1 : o.mode === 'aura' ? 2 : 0,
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
function illustrate(b, p, o, width, height) {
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
  const left = 300 - width / 2,
    right = 300 + width / 2
  const sky = b.createLinearGradient(0, 0, 0, 480)
  sky.addColorStop(0, night ? '#15191b' : '#632927')
  sky.addColorStop(1, night ? '#868076' : '#f08942')
  rect(sky, left, 300 - height / 2, width, height)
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
  if (!p || o.mode === 'menu') return
  rect('#151b1dbb', left, 300 - height / 2, width, height)
  const k = p.face || 0,
    z = Number(o.zoomTarget),
    exam = o.mode === 'inspect' || o.mode === 'aura',
    odd = exam && p.signals?.[z]
  b.save()
  if (exam && z < 4) {
    b.translate(300, 270)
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
  if (exam && z < 4) {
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
  }
}
