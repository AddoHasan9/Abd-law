/** الأرض من الفضاء: خريطة حقيقية، والليل والنهار عليها حسب موقع الشمس الآن. ضغط مطوّل ثم سحب = تدوير الكرة */
import { BAGHDAD, RAD, subsolar } from '../time'
import { addCanvas, clamp, DATE_HTML, labels, reduced, TIME_HTML, type MountFace } from '../kit'

const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
/* C مركز الكرة · r نصف القطر · st بُعد النقاط · o جيب وجيب تمام الميل والدوران · S الشمس بإحداثيات الأرض · V الشمس بإحداثيات الشاشة · B بغداد · T اليابسة (أحمر) والمدن (أخضر) */
const FRAGMENT = `precision highp float;
uniform vec2 C;uniform float r,st,t;uniform vec4 o;uniform vec3 S,V,B;uniform sampler2D T;
float rnd(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
  vec2 p=(gl_FragCoord.xy-C)/r;float d=length(p),px=1./r;
  vec2 cell=gl_FragCoord.xy/5.;float star=rnd(floor(cell));
  vec3 c=vec3(.012,.018,.036)+vec3(.8,.87,1.)*step(.985,star)*smoothstep(.34,0.,length(fract(cell)-.5))*(.25+.5*fract(star*71.))*(.75+.25*sin(t*.9+star*400.));
  float lit=smoothstep(-.55,.75,dot(p/max(d,.001),V.xy)+V.z*.45),out1=max(d-1.,0.);
  c+=vec3(.2,.48,1.)*(exp(-out1*15.)*.62+exp(-out1*55.)*.5)*(.1+lit);
  if(d<1.+px){
    float z=sqrt(max(1.-d*d,0.));vec3 n=vec3(p,z);
    float y=n.y*o.x+n.z*o.y,q=-n.y*o.y+n.z*o.x;vec3 e=vec3(n.x*o.z+q*o.w,y,-n.x*o.w+q*o.z);
    float lat=asin(clamp(e.y,-1.,1.)),lon=atan(e.x,e.z),la=(floor(lat/st)+.5)*st,count=floor(6.2831853*cos(la)/st),lo=(floor((lon+3.14159265)/6.2831853*count)+.5)/count*6.2831853-3.14159265;
    vec3 m=vec3(cos(la)*sin(lo),sin(la),cos(la)*cos(lo));vec4 map=texture2D(T,vec2(lo/6.2831853+.5,.5-la/3.14159265));
    float sun=dot(e,S),day=smoothstep(-.14,.22,sun),dusk=exp(-pow((sun+.02)*7.,2.)),w=px*1.3/max(z,.22);
    float dot1=smoothstep(st*.37+w,st*.37-w,length(e-m))*smoothstep(.35,.6,map.r);
    vec3 sea=mix(vec3(.016,.027,.06),vec3(.05,.235,.56)*(.5+.72*max(sun,0.)),day);
    vec3 land=mix(vec3(.16,.22,.36),mix(vec3(.72,.86,.98),vec3(1.,.97,.9),max(sun,0.)),day)+vec3(1.,.66,.32)*map.g*(1.-day)*1.15;
    vec3 g=mix(sea,land,dot1*mix(.82,.95,day))+vec3(.95,.42,.18)*dusk*.13+vec3(.3,.62,1.)*pow(1.-z,2.6)*(.07+.85*lit);
    float b=length(e-B)*r,wave=fract(t*.42);vec3 hot=vec3(1.,.62,.36);
    g=mix(g,hot,smoothstep(1.6,0.,abs(b-5.-wave*30.)*.8)*(1.-wave)*.9);g=mix(g,hot,smoothstep(7.2,5.6,b));g=mix(g,vec3(1.),smoothstep(4.2,2.8,b));
    c=mix(c,g,smoothstep(1.+px,1.-px,d));
  }
  gl_FragColor=vec4(pow(c,vec3(.92)),1.);
}`
const UNIFORMS = ['C', 'r', 'st', 't', 'o', 'S', 'V', 'B'] as const

// المدن الكبرى (عرض، طول) تضيء في الجانب الليلي
const CITIES = [33.3, 44.4, 30.5, 47.8, 36.3, 43.1, 36.2, 44, 24.7, 46.7, 21.5, 39.2, 25.2, 55.3, 29.4, 48, 35.7, 51.4, 32.6, 51.7, 33.5, 36.3, 33.9, 35.5, 31.9, 35.9, 30, 31.2, 31.2, 29.9, 15.6, 32.5, 39.9, 32.9, 41, 29, 38.4, 27.1, 37.9, 23.7, 41.9, 12.5, 45.5, 9.2, 40.4, -3.7, 41.4, 2.2, 48.9, 2.4, 50.9, 4.4, 52.4, 4.9, 51.5, -.1, 53.5, -2.2, 52.5, 13.4, 50.1, 8.7, 48.2, 16.4, 52.2, 21, 50.5, 30.5, 55.8, 37.6, 59.9, 30.3, 59.3, 18.1, 44.4, 26.1, 36.8, 3, 33.6, -7.6, 36.8, 10.2, 32.9, 13.2, 6.5, 3.4, 9.1, 7.4, 5.6, -.2, 9, 38.7, -1.3, 36.8, -4.3, 15.3, -26.2, 28, -33.9, 18.4, -29.9, 31, 28.6, 77.2, 19.1, 72.9, 13, 80.3, 13, 77.6, 22.6, 88.4, 23.8, 90.4, 24.9, 67, 31.5, 74.3, 33.7, 73.1, 34.5, 69.2, 41.3, 69.2, 43.2, 76.9, 39.9, 116.4, 31.2, 121.5, 23.1, 113.3, 22.3, 114.2, 30.6, 104.1, 37.6, 127, 35.7, 139.7, 34.7, 135.5, 13.8, 100.5, 21, 105.8, 10.8, 106.7, 3.1, 101.7, 1.4, 103.8, -6.2, 106.8, 14.6, 121, -33.9, 151.2, -37.8, 145, 40.7, -74, 41.9, -87.6, 34, -118.2, 29.8, -95.4, 43.7, -79.4, 19.4, -99.1, 4.7, -74.1, -12, -77, -23.5, -46.6, -22.9, -43.2, -34.6, -58.4, -33.4, -70.7]

let map: Promise<HTMLCanvasElement> | undefined
const loadMap = () => map ??= new Promise((done, fail) => {
  const img = new Image()
  img.onerror = () => { map = undefined; fail(new Error('earth-land.png')) }
  img.onload = () => {
    const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 512, g = c.getContext('2d')!
    g.drawImage(img, 0, 0, W, H)
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#FF0000'; g.fillRect(0, 0, W, H)
    g.globalCompositeOperation = 'lighter'
    for (let i = 0; i < CITIES.length; i += 2) {
      const x = (CITIES[i + 1] + 180) / 360 * W, y = (90 - CITIES[i]) / 180 * H, f = g.createRadialGradient(x, y, 0, x, y, 7)
      f.addColorStop(0, '#00FF00'); f.addColorStop(.35, '#007800'); f.addColorStop(1, '#000000')
      g.fillStyle = f; g.fillRect(x - 7, y - 7, 14, 14)
    }
    done(c)
  }
  img.src = '/earth-land.png'
})

/** يجهّز الرسم على كرت الشاشة؛ يُعاد استدعاؤه إذا سحب الآيفون الكرت والتطبيق بالخلفية */
function setup(gl: WebGLRenderingContext) {
  const program = gl.createProgram()!
  for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s)
  }
  gl.bindAttribLocation(program, 0, 'a'); gl.linkProgram(program); gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  loadMap().then(c => { if (!gl.isContextLost()) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c) }).catch(() => { /* بلا خريطة: تبقى الكرة والوقت */ })
  return Object.fromEntries(UNIFORMS.map(u => [u, gl.getUniformLocation(program, u)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>
}

const onSphere = (lat: number, lon: number) => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]

export const mountGlobe: MountFace = host => {
  host.innerHTML = `<div class="clock-high">${TIME_HTML}${DATE_HTML}</div>`
  const canvas = addCanvas(host, 2), write = labels(host), calm = reduced(), home = onSphere(BAGHDAD.lat, BAGHDAD.lon)
  const gl = canvas.el.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
  let u = gl && setup(gl)
  canvas.el.addEventListener('webglcontextlost', e => { e.preventDefault(); u = null })
  canvas.el.addEventListener('webglcontextrestored', () => { if (gl) u = setup(gl) })

  const radius = () => Math.min(canvas.size.w * .66, canvas.size.h * 1.35)
  let spin = 0, speed = 0, held = false, free = 0

  return {
    fps: 30,
    hold(dx) { held = true; speed = 0; spin -= dx / radius() },
    release(v) { held = false; speed = -v / radius(); free = 1500 },
    destroy() { u = null; gl?.getExtension('WEBGL_lose_context')?.loseContext(); canvas.destroy(); host.replaceChildren() },
    frame(time, dt, now) {
      write(now)
      if (!gl || !u) return
      // بعد الترك: يكمل بزخمه ثم يرجع لبغداد
      if (!held && free > 0) { spin += speed * dt; speed *= Math.exp(-dt / 320); free -= dt }
      else if (!held) for (let n = Math.ceil(dt / 8), h = dt / n / 1000, v = speed * 1000; n--;) { v += (-spin * 26 - v * 10.2) * h; spin += v * h; speed = v / 1000 }

      const { w, h, d } = canvas.size, W = w * d, H = h * d, r = radius() * d, cy = H * .58 - r
      const tilt = BAGHDAD.lat - Math.asin(clamp((H * .33 - cy) / r, -1, 1)), turn = BAGHDAD.lon + spin + (calm ? 0 : Math.sin(time / 5200) * .05)
      const a = Math.cos(tilt), b = Math.sin(tilt), c = Math.cos(turn), s = Math.sin(turn), sun = subsolar(now), S = onSphere(sun.lat, sun.lon)
      const x = S[0] * c - S[2] * s, z = S[0] * s + S[2] * c
      gl.viewport(0, 0, canvas.el.width, canvas.el.height)
      gl.uniform2f(u.C, W / 2, cy); gl.uniform1f(u.r, r); gl.uniform1f(u.st, clamp(5.4 * d / r, .75 * RAD, 2.3 * RAD)); gl.uniform1f(u.t, calm ? 1 : time / 1000 % 1000)
      gl.uniform4f(u.o, a, b, c, s); gl.uniform3fv(u.S, S); gl.uniform3f(u.V, x, S[1] * a - z * b, S[1] * b + z * a); gl.uniform3fv(u.B, home)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
