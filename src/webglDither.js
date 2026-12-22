export function monitor(c) {
  const g = c.getContext("webgl2", { preserveDrawingBuffer: true });
  if (!g)
    return () => {
      c.style.background = "center/cover url(assets/cover.svg)";
    };
  const p = g.createProgram();
  function shader(type, code) {
    const s = g.createShader(type);
    g.shaderSource(s, "#version 300 es\n" + code);
    g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS))
      throw Error(g.getShaderInfoLog(s));
    g.attachShader(p, s);
  }
  shader(
    g.VERTEX_SHADER,
    `void main(){
 vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(2.*v-1.,0.,1.);
}`,
  );
  shader(
    g.FRAGMENT_SHADER,
    `precision highp float;
uniform float t,f,a,mark;
out vec4 color;
float disk(vec2 q,vec2 r){return 1.-smoothstep(.98,1.,length(q/r));}
float face(vec2 q){
 float bg=.12+.08*cos(q.x*21.)+.06*sin(q.y*49.);
 float h=length(q/vec2(.39+.09*f,.65));
 float l=clamp(.58-q.x*.94+q.y*.22-h*h*.31,0.,1.);
 float v=mix(bg,.22-.15*q.x,disk(q+vec2(0,.99),vec2(.87,.48)));
 v=mix(v,l,1.-smoothstep(.98,1.,h));
 vec2 e=vec2(abs(q.x)-.19,q.y-.06+.04*f);
 v=mix(v,.03,disk(e,vec2(.145,.095)));
 v=mix(v,.87,disk(e,vec2(.092,.026+.023*f)));
 v*=1.-.97*disk(e,vec2(.033,.045));
 v+=.8*disk(e-.012,vec2(.009));
 v*=1.-.9*disk(vec2(e.x,e.y-.12+e.x*.27),vec2(.16,.023));
 v+=disk(q+vec2(.03,.1),vec2(.038,.16))*.21;
 v*=1.-.84*disk(q+vec2(0,.24),vec2(.08,.022));
 v*=1.-.93*disk(vec2(q.x,q.y+.39+q.x*q.x*(f-.5)*3.),vec2(.165,.018));
 if(h<1.06&&q.y>.34+.2*f+.08*sin(6.*q.x)-q.x*q.x)v=.04;
 return v;
}
void main(){
 vec2 q=gl_FragCoord.xy/260.-1.;
 q*=1.+.14*dot(q,q);
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.1,71.3))+t)*43758.);
 q.x+=.004*n;
 int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
 ivec2 i=ivec2(gl_FragCoord.xy/2.)%4;
 float d=float(b[i.x+4*i.y])/16.;
 float v=face(q);
 vec3 rgb=vec3(face(q+.007),v,face(q-.007))*vec3(.71,1.,.78);
 if(a>.5)rgb=vec3(1.-v,v*.58,.15+v*.4)*(1.-mark*disk(q-.36,vec2(.22,.32)));
 rgb=floor(rgb*5.+d+n*.54-.25)/4.;
 color=vec4(rgb*(.86+.14*sin(gl_FragCoord.y*2.))*(1.-smoothstep(.67,1.04,length(q))),1.);
}`,
  );
  g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS))
    throw Error(g.getProgramInfoLog(p));
  g.useProgram(p);
  const set = (k, v) => g.uniform1f(g.getUniformLocation(p, k), v);
  let id;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  function draw() {
    cancelAnimationFrame(id);
    if (document.hidden) return;
    set("t", performance.now() / 500);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (!reduce.matches) id = requestAnimationFrame(draw);
  }
  document.addEventListener("visibilitychange", draw);
  reduce.onchange = draw;
  return (person, aura) => {
    set("f", person.face);
    set("a", +aura);
    set("mark", +person.signals[9]);
    draw();
  };
}
