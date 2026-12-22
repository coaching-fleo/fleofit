// Il palco del promo. window.disegna(scena, t) disegna un istante: tutto dipende da t, niente orologio vero.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
const W = 3840, H = 2160, GIALLO = new THREE.Color('#F1C517'), CHIARO = new THREE.Color('#FFF3B8'), VIOLA = new THREE.Color('#A855F7')
const V = (...a) => new THREE.Vector3(...a)
let seme = 7; const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647 }
const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
r.setPixelRatio(1); r.setSize(W, H); r.toneMapping = THREE.NoToneMapping; document.getElementById('gl').append(r.domElement)

// ── luce: un piccolo studio buio con pannelli, riflesso da vetro e metallo ──
const studio = new THREE.Scene(); studio.background = new THREE.Color('#050505')
const pannello = (x, y, z, w, h, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m) }
pannello(-6, 3, 2, 1.2, 7, '#ffffff', 9); pannello(6, 2.5, 1, .8, 6, '#FFF3B8', 7); pannello(0, 7, -1, 7, 1.4, '#ffffff', 5); pannello(3, -1, -7, 6, .5, '#F1C517', 8); pannello(-4, -3, -6, 4, .4, '#F1C517', 5)
const ambiente = new THREE.PMREMGenerator(r).fromScene(studio, .02).texture

const carica = new THREE.TextureLoader(), memoria = new Map()
async function foto(url) { if (!memoria.has(url)) memoria.set(url, carica.loadAsync(url).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t })); return memoria.get(url) }
const fotogramma = (clip, f) => foto(`/fot/${clip}/${String(f).padStart(5, '0')}.jpg`)

function rett(w, h, q) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + q, y); s.lineTo(x + w - q, y); s.absarc(x + w - q, y + q, q, -Math.PI / 2, 0); s.lineTo(x + w, y + h - q); s.absarc(x + w - q, y + h - q, q, 0, Math.PI / 2); s.lineTo(x + q, y + h); s.absarc(x + q, y + h - q, q, Math.PI / 2, Math.PI); s.lineTo(x, y + q); s.absarc(x + q, y + q, q, Math.PI, Math.PI * 1.5); return s }
// Un foglio con la cattura sopra; `taglio` = [x, y, w, h] in frazioni dell'immagine (y dall'alto).
function foglio(w, h, q, tex, taglio = [0, 0, 1, 1], extra = {}) {
  const g = new THREE.ShapeGeometry(rett(w, h, q), 24), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, taglio[0] + (p.getX(i) / w + .5) * taglio[2], 1 - taglio[1] - (.5 - p.getY(i) / h) * taglio[3])
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, ...extra }))
}
function lastra(w, h, q, d, mat, smusso = .006) { const g = new THREE.ExtrudeGeometry(rett(w - 2 * smusso, h - 2 * smusso, Math.max(.001, q - smusso)), { depth: d - 2 * smusso, bevelEnabled: true, bevelSize: smusso, bevelThickness: smusso, bevelSegments: 6, curveSegments: 24 }); g.translate(0, 0, -d / 2 + smusso); return new THREE.Mesh(g, mat) }
const metallo = (c = '#1b1b1d', ruv = .28) => new THREE.MeshPhysicalMaterial({ color: c, metalness: .9, roughness: ruv, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: 1 })
const vetroScuro = () => new THREE.MeshPhysicalMaterial({ color: '#15140f', metalness: .1, roughness: .16, clearcoat: 1, transparent: true, opacity: .82, envMapIntensity: 1.1 })

function telefono(tex) {
  const g = new THREE.Group(); g.add(lastra(.43, .902, .066, .048, metallo('#2a2a2d', .22)))
  const nero = foglio(.422, .894, .062, null, undefined, { map: null, color: '#020202' }); nero.position.z = .0245; g.add(nero)
  const s = foglio(.402, .874, .052, tex); s.position.z = .0252; g.add(s)
  const riflesso = new THREE.Mesh(s.geometry, new THREE.MeshPhysicalMaterial({ color: 0, metalness: 0, roughness: .05, clearcoat: 1, transparent: true, opacity: .06, envMapIntensity: 1.6, blending: THREE.AdditiveBlending, depthWrite: false })); riflesso.position.z = .0258; g.add(riflesso)
  for (const [x, y, h] of [[.217, .12, .1], [-.217, .2, .06], [-.217, .11, .06]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.006, h, .014), metallo('#333')); b.position.set(x, y, 0); g.add(b) }
  g.schermo = s; return g
}
function portatile(tex, apertura = 1.9) {
  const g = new THREE.Group(), co = new THREE.Group()
  const base = lastra(1.56, 1.02, .05, .03, metallo('#242427', .34)); base.rotation.x = -Math.PI / 2; base.position.set(0, -.015, .51); g.add(base)
  const tasto = lastra(.082, .072, .012, .006, new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: .6 }), .002), n = 14 * 5, k = new THREE.InstancedMesh(tasto.geometry, tasto.material, n), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
  for (let i = 0; i < n; i++) k.setMatrixAt(i, m.compose(V((i % 14 - 6.5) * .095, .003, .14 + Math.floor(i / 14) * .085), q, V(1, 1, 1))); g.add(k)
  const pad = foglio(.5, .3, .02, null, undefined, { map: null, color: '#1a1a1c' }); pad.rotation.x = -Math.PI / 2; pad.position.set(0, .0012, .78); g.add(pad)
  const cop = lastra(1.52, .99, .045, .022, metallo('#1d1d20', .3)); cop.position.y = .495; co.add(cop)
  const nero = foglio(1.505, .975, .04, null, undefined, { map: null, color: '#020202' }); nero.position.set(0, .495, .0115); co.add(nero)
  const s = foglio(1.44, .9, .016, tex); s.position.set(0, .507, .0122); co.add(s)
  co.rotation.x = Math.PI / 2 - apertura; g.add(co); g.coperchio = co; g.schermo = s; return g
}
const luminoso = (c, k, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), ...o })

// La sagoma è un pezzo solo: pancia, spalle e manico fusi con un'unione morbida (surface nets su una griglia).
let sagoma; function formaKettlebell() {
  if (sagoma) return sagoma
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
  const seg = (x, y, z, ax, ay, bx, by, q) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - dx * t, y - ay - dy * t, z) - q }
  const d = (x, y, z) => {
    const pancia = Math.hypot(x, y, z) - 1; let m = Infinity
    // manico: due montanti inclinati e la presa in alto, con gli angoli raccordati
    const X = Math.abs(x); m = Math.min(seg(X, y, z, .56, .62, .7, 1.22, .15), seg(X, y, z, .44, 1.62, -.1, 1.65, .15))
    if (true) { const cx = .42, cy = 1.3, q = .315; const a = Math.atan2(y - cy, X - cx); const e = Math.max(-.27, Math.min(1.5, a)); m = Math.min(m, Math.hypot(X - cx - Math.cos(e) * q, y - cy - Math.sin(e) * q, z) - .15) }
    const u = smin(pancia, m, .34); return -smin(-u, y + .86, .1)                       // base piatta, spigolo morbido
  }
  const L = [-1.2, -1, -1.2], P = [2.4, 2.95, 2.4], N = [132, 162, 132], h = P.map((p, i) => p / N[i]), n1 = N.map(n => n + 1), F = new Float32Array(n1[0] * n1[1] * n1[2]), id = (i, j, k) => i + n1[0] * (j + n1[1] * k)
  for (let k = 0; k <= N[2]; k++) for (let j = 0; j <= N[1]; j++) for (let i = 0; i <= N[0]; i++) F[id(i, j, k)] = d(L[0] + i * h[0], L[1] + j * h[1], L[2] + k * h[2])
  const cella = new Int32Array(N[0] * N[1] * N[2]).fill(-1), ci = (i, j, k) => i + N[0] * (j + N[1] * k), pos = [], nor = [], idx = []
  for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const v = (q) => F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2 & 1))]
    for (let q = 0; q < 8; q++) for (const e of [1, 2, 4]) if (!(q & e)) { const A = v(q), B = v(q | e); if (A < 0 !== B < 0) { const t = A / (A - B); sx += (q & 1) + (e === 1 ? t : 0); sy += (q >> 1 & 1) + (e === 2 ? t : 0); sz += (q >> 2 & 1) + (e === 4 ? t : 0); c++ } }
    if (!c) continue
    let p = [L[0] + (i + sx / c) * h[0], L[1] + (j + sy / c) * h[1], L[2] + (k + sz / c) * h[2]], g; const o = .004
    for (let r = 0; r < 3; r++) { g = [d(p[0] + o, p[1], p[2]) - d(p[0] - o, p[1], p[2]), d(p[0], p[1] + o, p[2]) - d(p[0], p[1] - o, p[2]), d(p[0], p[1], p[2] + o) - d(p[0], p[1], p[2] - o)]; const l = Math.hypot(...g) || 1; g = g.map(x => x / l); const e = d(...p); p = p.map((x, q) => x - g[q] * e) }
    cella[ci(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(...g)
  }
  const quad = (a, b, c, e, inv) => { if (Math.min(a, b, c, e) < 0) return; inv ? idx.push(a, c, b, a, e, c) : idx.push(a, b, c, a, c, e) }
  for (let k = 1; k < N[2]; k++) for (let j = 1; j < N[1]; j++) for (let i = 1; i < N[0]; i++) { const A = F[id(i, j, k)] < 0
    if (A !== F[id(i + 1, j, k)] < 0) quad(cella[ci(i, j - 1, k - 1)], cella[ci(i, j, k - 1)], cella[ci(i, j, k)], cella[ci(i, j - 1, k)], !A)
    if (A !== F[id(i, j + 1, k)] < 0) quad(cella[ci(i - 1, j, k - 1)], cella[ci(i - 1, j, k)], cella[ci(i, j, k)], cella[ci(i, j, k - 1)], !A)
    if (A !== F[id(i, j, k + 1)] < 0) quad(cella[ci(i - 1, j - 1, k)], cella[ci(i, j - 1, k)], cella[ci(i, j, k)], cella[ci(i - 1, j, k)], !A) }
  sagoma = new THREE.BufferGeometry(); sagoma.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sagoma.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); sagoma.setIndex(idx); return sagoma
}
function kettlebell(accesa = 1) {
  const g = new THREE.Group()
  const vetro = new THREE.MeshPhysicalMaterial({ color: '#fff9e6', transmission: 1, thickness: .9, ior: 1.32, roughness: .035, attenuationColor: new THREE.Color('#c99b10'), attenuationDistance: 2.6, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.25, specularIntensity: 1 })
  g.add(new THREE.Mesh(formaKettlebell(), vetro))
  // filamenti: rami dal nucleo verso la superficie, accesi uno dopo l'altro
  seme = 11; const fil = new THREE.Group(), N = 46
  for (let i = 0; i < N; i++) {
    const on = THREE.MathUtils.clamp(accesa * N * 1.25 - i, 0, 1); if (!on) continue
    const y = 1 - 2 * (i + .5) / N, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(q * Math.cos(a), y, q * Math.sin(a)), pts = [V()]
    for (let k = 1; k <= 5; k++) pts.push(d.clone().multiplyScalar(k * .152).add(V(caso() - .5, caso() - .5, caso() - .5).multiplyScalar(.17)))
    const c = new THREE.CatmullRomCurve3(pts); fil.add(new THREE.Mesh(new THREE.TubeGeometry(c, 50, .0065 + caso() * .006, 8), luminoso('#F1C517', (1.3 + caso() * 1.5) * on)))
    const nodo = new THREE.Mesh(new THREE.SphereGeometry(.02 + caso() * .016, 16, 16), luminoso('#FFE27a', 3.2 * on)); nodo.position.copy(pts[5]); fil.add(nodo)
    if (i % 2) { const l = pts[3].clone().add(V(caso() - .5, caso() - .5, caso() - .5).multiplyScalar(.5)); fil.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pts[3], pts[3].clone().lerp(l, .5).add(V(.03, .04, 0)), l]), 24, .0045, 6), luminoso('#F1C517', 1.4 * on))) }
  }
  fil.add(new THREE.Mesh(new THREE.SphereGeometry(Math.max(.0001, .13 * Math.min(1, accesa * 3)), 40, 40), luminoso('#FFD84a', 3.4 * Math.min(1, .35 + accesa * 3)))); fil.position.y = -.02; g.add(fil)
  g.fil = fil; return g
}
function anello(raggio, fase, k = 2.4, spesso = .006, coda = 5) { return new THREE.Mesh(new THREE.TorusGeometry(raggio, spesso, 10, 360), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { f: { value: fase }, k: { value: k }, c: { value: GIALLO }, e: { value: coda } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float f,k,e;uniform vec3 c;void main(){float a=pow(fract(v.x-f),e);gl_FragColor=vec4(c*(.16+a*k)+vec3(.9,.8,.5)*pow(a,8.)*k,1.);}' })) }
function scia(curva, testa, lung, c, k, spesso = .006) { return new THREE.Mesh(new THREE.TubeGeometry(curva, 300, spesso, 10), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { h: { value: testa }, l: { value: lung }, k: { value: k }, c: { value: new THREE.Color(c) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float h,l,k;uniform vec3 c;void main(){float d=h-v.x;float a=d<0.?0.:exp(-d/l);gl_FragColor=vec4(c*a*k+vec3(1.,.95,.75)*pow(a,14.)*k,1.);}' })) }
const alone = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), g = x.createRadialGradient(256, 256, 0, 256, 256, 256); for (let i = 0; i <= 40; i++) { const r = i / 40; g.addColorStop(r, `rgba(255,255,255,${(Math.exp(-r * r * 5.5) * .75 + .25 * Math.exp(-r * 9)) * (1 - r * r) ** 1.5})`) } x.fillStyle = g; x.fillRect(0, 0, 512, 512); return new THREE.CanvasTexture(c) })()
function polvere(n, lato, t, c = '#FFE9A0', k = .5, taglia = .02) { seme = 91; const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = caso() * 6.28; p[i * 3] = (caso() - .5) * lato[0] + Math.sin(t * .22 + a) * .06; p[i * 3 + 1] = (((caso() + t * .006) % 1) - .5) * lato[1]; p[i * 3 + 2] = (caso() - .5) * lato[2] + Math.cos(t * .18 + a) * .06 } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ map: alone, size: taglia, color: new THREE.Color(c).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })) }
function bagliore(x, y, z, s, c, k) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: alone, color: new THREE.Color(c).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.scale.set(s[0] ?? s, s[1] ?? s, 1); return m }
const macchia = (w, h, c, k) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: alone, color: new THREE.Color(c).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
function scintille(n, tau, forza, c = '#FFE27a', sw = 1, sh = 1) { seme = 33; const g = new THREE.Group(); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + caso() * .2, v = forza * (.45 + caso() * .75), z = (caso() - .3) * .8, d = V(Math.cos(a), Math.sin(a), z), s = v * (1 - Math.exp(-3.2 * tau)), l = .015 + .09 * caso() * Math.exp(-2 * tau), p = d.clone().multiplyScalar(s).add(V(Math.cos(a) * sw, Math.sin(a) * sh, 0)); const m = new THREE.Mesh(new THREE.CapsuleGeometry(.0016 + caso() * .0022, l, 4, 8), luminoso(caso() > .3 ? c : '#F1C517', 1.2 + caso() * 2.6)); m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(m) } return g }
// Pavimento lucido: copia specchiata sotto un velo scuro.
function conRiflesso(s, g, y, velo = .84) { const q = g.clone(); const c = new THREE.Group(); c.add(q); c.scale.y = -1; c.position.y = 2 * y; s.add(g, c); c.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.side = 2 } }); const p = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: '#0B0B0B', transparent: true, opacity: velo })); p.rotation.x = -Math.PI / 2; p.position.y = y; p.renderOrder = -1; s.add(p); return c }

const cam = new THREE.PerspectiveCamera(28, W / H, .05, 100)
const mira = (p, a, fov = 28) => { cam.fov = fov; cam.position.set(...p); cam.lookAt(...a); cam.updateProjectionMatrix() }
const html = document.getElementById('sopra')
const LOGO = '/logo.png'
const sfumaAlto = (a = .96, h = 40) => `<div class="velo" style="background:linear-gradient(180deg,rgba(11,11,11,${a}) 0%,rgba(11,11,11,${a * .86}) ${h * .5}%,rgba(11,11,11,0) ${h}%)"></div>`
const vignetta = `<div class="velo" style="background:radial-gradient(ellipse at 50% 48%,rgba(0,0,0,0) 52%,rgba(0,0,0,.55) 100%)"></div>`
const freccia = (x, y) => `<svg class="cursore" style="left:${x}px;top:${y}px" viewBox="0 0 24 24"><path d="M4 2.5l15.5 9.2-6.9 1.7-3.4 6.4z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>`
const schermoXY = (o, x, y, z = 0) => { const p = o.localToWorld(V(x, y, z)).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H] }

// ── tempo ── T va da 0 a 44; ogni scena riceve il suo t locale.
const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), tra = (t, a, b) => lim((t - a) / (b - a)), mix = (a, b, p) => a + (b - a) * p
const esci = p => 1 - (1 - p) ** 4, dolce = p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, entra = p => p ** 3
const molla = (t, f = 9, d = 6.5) => t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(f * t)          // scatta e si assesta
const mescola = (A, B, p) => A.map((a, i) => mix(a, B[i], p))
// Posizione del puntatore al fotogramma f, con la stessa curva usata registrando.
function puntatore(ev, f) { let p = null; for (let i = 0; i < ev.length; i++) { const e = ev[i]; if (e.tipo === 'da') { const b = ev[i + 1]; if (f < e.f) return p; if (f < b.f) { const q = dolce((f - e.f + 1) / (b.f - e.f)); return [mix(e.x, b.x, q) + Math.sin(q * Math.PI) * 24, mix(e.y, b.y, q)] } p = [b.x, b.y] } else if (e.tipo === 'rilascio') { const a = ev[i - 1]; if (f >= a.f && f < e.f) { const q = dolce((f - a.f + 1) / (e.f - a.f)); return [mix(a.x, e.x, q), mix(a.y, e.y, q)] } if (f >= e.f) p = [e.x, e.y] } else if (f >= e.f) p = [e.x, e.y] } return p }
const ultimoTocco = (ev, f) => ev.filter(e => ['clic', 'tocco', 'presa'].includes(e.tipo) && e.f <= f).pop()
// Le lettere del logo, ritagliate dal file vero: ogni macchia staccata è una lettera.
const LX = 3000, LY = Math.round(3000 * 825 / 6625); let lettere
async function tagliaLogo() {
  const im = new Image(); im.src = '/logo.png'; await im.decode(); const c = document.createElement('canvas'); c.width = LX; c.height = LY; const x = c.getContext('2d'); x.drawImage(im, 0, 0, LX, LY)
  const d = x.getImageData(0, 0, LX, LY), id = new Int32Array(LX * LY), out = []; let n = 0
  for (let s = 0; s < id.length; s++) { if (id[s] || d.data[s * 4 + 3] < 24) continue; n++; const pila = [s]; id[s] = n; let c = 0, a = LX, b = 0
    while (pila.length) { const q = pila.pop(), i = q % LX; c++; a = Math.min(a, i); b = Math.max(b, i); for (const o of [q - 1, q + 1, q - LX, q + LX]) if (o >= 0 && o < id.length && Math.abs(o % LX - i) < 2 && !id[o] && d.data[o * 4 + 3] >= 24) { id[o] = n; pila.push(o) } }
    if (c > 400) out.push({ n, a, b }) }
  out.sort((p, q) => p.a - q.a)
  lettere = out.map(l => { const k = document.createElement('canvas'); k.width = LX; k.height = LY; const y = k.getContext('2d'), e = y.createImageData(LX, LY); for (let i = 0; i < id.length; i++) { let ok = id[i] === l.n; if (!ok && !id[i] && d.data[i * 4 + 3]) ok = id[i - 1] === l.n || id[i + 1] === l.n || id[i - LX] === l.n || id[i + LX] === l.n; if (ok) e.data.set(d.data.subarray(i * 4, i * 4 + 4), i * 4) } y.putImageData(e, 0, 0); return k.toDataURL() })
  return lettere.length
}
const logoLettere = (t, da, top, w, via = 0) => lettere.map((u, i) => { const p = esci(tra(t, da + i * .085, da + i * .085 + .75)); return `<img src="${u}" style="position:absolute;left:${(W - w) / 2}px;top:${top}px;width:${w}px;opacity:${p * (1 - via)};transform:translateY(${(1 - p) * 120 - via * 40}px);filter:blur(${(1 - p) * 34 + via * 24}px)">` }).join('')
// Titolo parola per parola: [[testo, giallo, istante]]. `fine` = quando se ne va.
const titolo = (t, top, px, parole, fine = 99) => { const v = entra(tra(t, fine - .4, fine)); return `<div class="titolo" style="top:${top}px;font-size:${px}px;opacity:${1 - v};transform:translateY(${-v * 50}px)">` + parole.map(([x, g, da]) => { const p = esci(tra(t, da, da + .8)), st = `style="opacity:${p};transform:translateY(${(1 - p) * 90}px);filter:blur(${((1 - p) * 26 + v * 20).toFixed(2)}px)"`; return g ? `<b ${st}>${x}</b>` : `<span ${st}>${x}</span>` }).join(' ') + '</div>' }
const onda = (x, y, q, c = '241,197,23', r = 130) => q <= 0 || q >= 1 ? '' : `<div style="position:absolute;left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;border-radius:50%;border:${6 * (1 - q) + 1}px solid rgba(${c},${.9 * (1 - q)});background:rgba(${c},${.22 * (1 - q)});transform:scale(${esci(q)})"></div>`
const dito = (x, y, a, giu) => `<div style="position:absolute;left:${x - 52}px;top:${y - 52}px;width:104px;height:104px;border-radius:50%;opacity:${a};transform:scale(${giu ? .8 : 1});background:radial-gradient(circle,rgba(255,255,255,.62),rgba(255,255,255,.26) 62%,rgba(255,255,255,.5) 66%,rgba(255,255,255,0) 72%)"></div>`
const frecciaP = (x, y, premi = 0, a = 1) => `<svg class="cursore" style="left:${x - 15}px;top:${y - 9}px;opacity:${a};transform-origin:15px 9px;transform:scale(${1 - .16 * premi})" viewBox="0 0 24 24"><path d="M4 2.5l15.5 9.2-6.9 1.7-3.4 6.4z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>`
const premuto = (t) => t < 0 || t > .3 ? 0 : Math.sin(t / .3 * Math.PI)
const luceBase = (s, k = 1) => s.add(bagliore(0, .55, -1.5, [5.4, 3], '#F1C517', .15 * k))
const sulPC = (p, x, y, z = .002) => { cam.updateMatrixWorld(); p.updateWorldMatrix(true, true); return schermoXY(p.schermo, x / 1000 - .72, .45 - y / 1000, z) }
const sulTel = (f, x, y) => { cam.updateMatrixWorld(); f.updateWorldMatrix(true, true); return schermoXY(f.schermo, x / 1000 - .201, .437 - y / 1000, .002) }
const orloChiuso = (w, h, q, z, testa, coda, c, k, sp) => scia(new THREE.CatmullRomCurve3(rett(w, h, q).getPoints(60).map(v => V(v.x, v.y, z)), true), testa, coda, c, k, sp)

const scene = {
  async 1(s, t) {
    const acc = tra(t, 1.35, 3.1), viv = esci(tra(t, 1.35, 2.2)), k = kettlebell(acc); k.rotation.y = -.5 + t * .075; conRiflesso(s, k, -.88, .92)
    const riga = new THREE.CatmullRomCurve3([V(-9, -.865, -2.4), V(-5, -.865, -.6), V(-2.6, -.865, .55), V(-.6, -.865, .62)])
    s.add(scia(riga, mix(-.05, 1, dolce(tra(t, .1, 1.4)) * .35 + tra(t, .1, 1.4) ** 2 * .65), .4 + .15 * viv, '#F1C517', 2.6 * (1 - .45 * tra(t, 2.4, 3.6)), .013))
    ;[[1.95, 1.32, .22, .12, 2.6], [2.25, 1.2, -.42, .55, 2], [2.62, 1.36, .62, .82, 1.5]].forEach(([q, rx, rz, f, kk], i) => { const z = molla(t - 1.65 - i * .2, 8, 5); if (z <= .001) return; const a = anello(q, f + t * .14, kk, .0065); a.rotation.set(rx + (1 - z) * 1.1, 0, rz - (1 - z) * .8); a.scale.setScalar(Math.max(.01, z)); a.position.y = .1; s.add(a) })
    if (t > 1.35 && t < 3) { const e = scintille(70, t - 1.35, .9, '#FFE27a', .02, .02); e.position.set(-.55, -.72, .72); e.scale.setScalar(1.6 * (1 - entra(tra(t, 2, 3)))); s.add(e) }
    const lampo = t < 1.35 ? 0 : Math.exp(-(t - 1.35) * 4.5); const la = bagliore(-.3, -.4, .9, [7, 5], '#FFD84a', lampo * .16); la.material.depthTest = false; la.renderOrder = 9; s.add(la, bagliore(0, 0, -1.3, [10, 8], '#F1C517', lampo * .6))
    s.add(bagliore(0, .1, -1.6, 7, '#F1C517', .03 + .13 * viv), polvere(420, [11, 6, 6], t, '#FFE9A0', .25 + .35 * viv, .032))
    const v = tra(t, 3.75, 5) ** 3.2, a = t * .035; mira(mescola([.95 - a * 3, .82, 9.3 - t * .16], [.02, .04, .9], v), mescola([0, .3, 0], [0, -.02, 0], Math.min(1, v * 2)))
    html.innerHTML = vignetta; return { luce: entra(tra(t, 4.35, 5)) }
  },
  async 2(s, t) {
    const p = portatile(await foto('/catture/desktop/home.png'), mix(.06, 1.87, esci(tra(t, .35, 1.75)))), f = telefono(await foto('/catture/mobile/atleta-home.png'))
    const a = esci(tra(t, 0, 1.3)), b = molla(t - .75, 5.2, 4.6), sv = esci(tra(t, 1, 1.7)); p.schermo.material.color.setScalar(sv); f.schermo.material.color.setScalar(esci(tra(t, 1.1, 1.7)))
    p.position.set(-.18, 0, mix(-3.2, -.18, a)); p.rotation.y = mix(.75, .2, a) + Math.sin(t * .5) * .012
    f.position.set(mix(2.6, .8, b), .458 + Math.abs(1 - b) * .08, mix(1.1, .52, b)); f.rotation.set(-.03, mix(-1.5, -.3, b) + Math.sin(t * .6 + 1) * .02, 0)
    const g = new THREE.Group(); g.add(p, f); conRiflesso(s, g, -.032, .88); luceBase(s); s.add(polvere(260, [5, 2.6, 2.6], t, '#FFE9A0', .5, .012))
    const z = molla(t - 1.5, 6, 5); if (z > .01) { const o = anello(1.55, .2 + t * .12, 2.2, .0032); o.scale.setScalar(z); o.rotation.set(1.5, .05, 0); o.position.y = .04; s.add(o) }
    const v = tra(t, 7.25, 8) ** 3, d = (t - 4) * .035; mira(mescola([.12 + d, .73, 4.3 - t * .035], [-.1, .62, 1.75], v), mescola([.08, .655, 0], [-.18, .55, -.18], Math.min(1, v * 1.6)), 27)
    html.innerHTML = vignetta + logoLettere(t, .7, 150, 1240, entra(tra(t, 7.1, 7.5))) + titolo(t, 392, 138, [['Allenati', 0, 1.7], ['con', 0, 1.8], ['un', 0, 1.88], ['piano,', 0, 1.96], ['non', 1, 2.4], ['a', 1, 2.5], ['caso.', 1, 2.6]], 7.5)
    return { luce: 1 - esci(tra(t, 0, .7)) }
  },
  async 3(s, t, d) { // clip A: prima un po' svelta (cambio del tipo), a velocità vera il trascinamento
    const ev = d.eventi, f = Math.min(628, Math.round(t < 3.45 ? mix(186, 474, t / 3.45) : 474 + (t - 3.45) * 60)), tex = await fotogramma('A-costruttore', f), p = portatile(tex, Math.PI / 2 + .12); s.add(p); p.updateMatrixWorld(true)
    const PR = 504, RI = 558, su = f < PR ? 0 : f < RI ? esci(tra(f, PR, PR + 16)) : 1 - dolce(tra(f, RI, RI + 17)), [bx, by, bw, bh] = d.blocco
    s.add(polvere(160, [2.2, 1.4, .8], t, '#FFE9A0', .4, .006))
    const q = dolce(tra(t, 0, 3.6)); mira(mescola([.12, .66, 2.5], [.36, .72, 1.86], q).map((x, i) => x + (i === 0 ? Math.sin(t * .5) * .012 : 0)), mescola([.02, .6, 0], [.115, .665, 0], q), 28)
    if (su > .001) {
      const pt = puntatore(ev, f), prima = await fotogramma('A-costruttore', PR - 2), l = new THREE.Group(), w = bw / 1000, h = bh / 1000, y = pt[1] - 30, m = vetroScuro(); m.opacity = .82 * Math.min(1, su * 2)
      l.add(lastra(w + .012, h + .012, .02, .016, m, .005)); const c = foglio(w, h, .015, prima, [bx / 1440, by / 900, bw / 1440, bh / 900]); c.position.z = .0086; l.add(c)
      const o = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rett(w + .012, h + .012, .02).getPoints(24)), new THREE.LineBasicMaterial({ color: GIALLO.clone().multiplyScalar(1.5 * su), transparent: true, opacity: su })); o.position.z = .009; l.add(o)
      l.position.set((bx + bw / 2) / 1000 - .72, .45 - (y + bh / 2) / 1000, .009 + .141 * su); l.rotation.set(-.05 * su, .1 * su, -.018 * su); p.schermo.add(l)
      const om = macchia(w * 1.3, h * 4.6, '#F1C517', .15 * su); om.position.set(l.position.x, l.position.y - .02, .004); p.schermo.add(om)
    }
    const at = (f - RI - 12) / 60; if (at > 0 && at < .8) { for (const x of [-1, 1]) { const e = scintille(12, at + .06, .3, '#FFD84a', .01, .01); e.position.set(.186 + x * .392, .45 - .325, .02); e.scale.setScalar(.24 * (1 - at / .8)); p.schermo.add(e) } }
    p.updateMatrixWorld(true); const c = puntatore(ev, f), [cx, cy] = sulPC(p, ...c, .002 + .16 * su), u = ultimoTocco(ev, f), [ux, uy] = u ? sulPC(p, u.x, u.y) : [0, 0], du = u ? (f - u.f) / 60 : 9
    html.innerHTML = sfumaAlto(.98, 38) + vignetta + titolo(t, 165, 172, [['Scrivi', 0, .35], ['la', 0, .45], ['seduta.', 0, .53], ["O", 1, 99], ['chiedila', 1, 99], ["all'IA.", 1, 99]]) + (u && u.tipo !== 'presa' ? onda(ux, uy, du / .55) : '') + frecciaP(cx, cy, Math.max(premuto(du), su), tra(t, .2, .5)); return {}
  },
  async '3b'(s, t, d) { // clip B: la frase si scrive, luce viola, la corsa esce dal foglio
    const CL = 2.15, ev = d.eventi, f = Math.min(556, Math.round(t < CL ? mix(202, 402, t / CL) : 403 + (t - CL) * 60)), tex = await fotogramma('B-prepara-ia', f), p = portatile(tex, Math.PI / 2 + .1); s.add(p); p.updateMatrixWorld(true)
    const q = dolce(tra(t, CL - .05, CL + .75)), g = molla(t - CL - .6, 6.5, 5.5), [bx, by, bw, bh] = d.scheda, w = bw / 1000, h = bh / 1000
    mira(mescola([.36, .74, 1.42], [.27, .46, 1.5 - (t - CL) * .02], q), mescola([.37, .7, 0], [.27, .37, 0], q), 28)
    // Un velo viola copre il foglio mentre l'IA lavora.
    const ve = Math.min(tra(t, CL - .06, CL), 1 - dolce(tra(t, CL + .55, CL + .95))); if (ve > 0) { const v = foglio(.44, .815, .02, null, undefined, { map: null, color: '#150c20', transparent: true, opacity: ve }); v.position.set(.5, -.043, .003); p.schermo.add(v)
      for (let i = 0; i < 9; i++) { const l = macchia(.5, i % 3 ? .05 : .2, i % 3 ? '#C98BFF' : '#A855F7', ve * (i % 3 ? .5 : .55) * (.6 + .4 * Math.sin(t * 9 + i * 2))); l.position.set(.5, .34 - ((t - CL) * (.7 + (i % 4) * .16) + i * .137) % .76, .005 + i * .0004); p.schermo.add(l) }
      const b = new THREE.Group(); b.add(orloChiuso(.436, .81, .02, 0, 1, 1.2, '#A855F7', 1.1 * ve, .0011), orloChiuso(.436, .81, .02, .001, ((t - CL) * 1.5) % 1.25, .22, '#D9B8FF', 2.6 * ve, .0019)); b.position.set(.5, -.043, .01); p.schermo.add(b) }
    const lav = tra(t, CL - .1, CL + .15) * (1 - .55 * tra(t, CL + 1.2, CL + 2)), al = macchia(w * 1.9, h * 2, '#A855F7', .34 * lav); al.position.set(mix(.5, (bx + bw / 2) / 1000 - .88, q), mix(.25, .45 - (by + bh / 2) / 1000 + .03, q), .006); p.schermo.add(al)
    if (g > .001) { const l = new THREE.Group(); l.add(lastra(w + .01, h + .01, .022, .014, vetroScuro(), .005)); const c = foglio(w, h, .018, tex, [bx / 1440, by / 900, bw / 1440, bh / 900]); c.position.z = .0076; l.add(c)
      const gi = tra(t, CL + 1.3, CL + 2.1); l.add(orloChiuso(w + .01, h + .01, .022, .008, 1, 1.2, new THREE.Color('#A855F7').lerp(GIALLO, gi), 1.5, .0013), orloChiuso(w + .01, h + .01, .022, .0085, (t * .75) % 1.25, .16, new THREE.Color('#C98BFF').lerp(CHIARO, gi), 2.2, .0017))
      l.position.set((bx + bw / 2) / 1000 - .72 - .16 * g, .45 - (by + bh / 2) / 1000 + .03 * g, .012 + .158 * g + Math.sin(t * 1.6) * .004); l.rotation.set(-.03 * g, .16 * g, 0); l.visible = t > CL + .6; p.schermo.add(l) }
    s.add(polvere(160, [2.2, 1.4, .8], t, '#D9B8FF', .4, .006)); p.updateMatrixWorld(true)
    const c = puntatore(ev, f), [cx, cy] = sulPC(p, ...c), u = ev.find(e => e.tipo === 'risposta'), [ux, uy] = sulPC(p, u.x, u.y)
    html.innerHTML = sfumaAlto(1, 34) + vignetta + titolo(t, 165, 172, [['Scrivi', 0, -9], ['la', 0, -9], ['seduta.', 0, -9], ['O', 1, .25], ['chiedila', 1, .35], ["all'IA.", 1, .47]], 4.6) + onda(ux, uy, (t - CL) / .5, '168,85,247') + frecciaP(cx, cy, premuto(t - CL), 1 - tra(t, CL + .15, CL + .4)); return {}
  },
  async 4(s, t, d) { // clip C1, mezzo giro del telefono, clip C2. Il timer va sempre a velocità vera.
    const GI = 1.75, ZERO = 6, f1 = Math.round(30 + t * 60), f2 = lim(Math.round(420 + (t - ZERO) * 60), 0, 539), tex = t < GI ? await fotogramma('C1-avvio-timer', f1) : await fotogramma('C2-cambio-giro', f2), f = telefono(tex)
    const giro = dolce(tra(t, GI - .5, GI + .5)), g = molla(t - 2.75, 5, 5), via = dolce(tra(t, 2.6, 3.5)); f.rotation.set(-.02, mix(.12, .38, via) + giro * Math.PI * 2 + Math.sin(t * .7) * .02, .015); f.position.set(mix(.02, -.36, via), -.03 + Math.sin(t * .9) * .006, mix(-.05, 0, via)); s.add(f)
    const po = t < ZERO ? 0 : Math.exp(-(t - ZERO) * 3.2), [tx, ty, tw, th] = d.timer
    if (t > 2.75) { const l = new THREE.Group(), w = .78, h = .33, mv = vetroScuro(); mv.opacity = .93; l.add(lastra(w, h, .06, .03, mv, .01))
      const c = foglio(w * .9, w * .9 * th / tw, .001, tex, [tx / 402, ty / 874, tw / 402, th / 874], { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); c.material.onBeforeCompile = (m) => { m.fragmentShader = m.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = max(vec3(0.), diffuseColor.rgb - .012) * 1.02;') }; c.position.z = .018; l.add(c)
      const giroT = (((420 - f2) % 3600) + 3600) % 3600 / 3600, resta = f2 < 420 ? 1 - giroT : (f2 - 420) / 3600   // il bordo si riempie col minuto
      l.add(orloChiuso(w, h, .06, .012, 1, 9, '#F1C517', .55 + po, .0022), orloChiuso(w, h, .06, .013, Math.max(.02, resta), .9, '#F1C517', 2.1 + po * 3, .0028))
      const A = V(-.36, -.02, .05), B = V(.2, -.02, .3); l.position.lerpVectors(A, B, g); l.position.y += Math.sin(t * 1.3) * .006; l.rotation.y = mix(.38, -.14, g); l.scale.setScalar(mix(.36, 1, g) * (1 + .055 * po)); s.add(l)
      s.add(bagliore(.2, -.02, -.5, [2.4, 1.7], '#F1C517', .2 * Math.min(1, g) + .5 * po))
      if (t > ZERO && t < ZERO + 1.7) { const e = scintille(84, t - ZERO + .02, .42, '#FFE27a', .46, .22), k = 1 - entra(tra(t, ZERO + .7, ZERO + 1.7)); e.position.set(.2, -.02, -.32); e.children.forEach(m => m.scale.setScalar(Math.max(.001, k))); s.add(e) } }
    s.add(bagliore(0, 0, -.9, 3, '#F1C517', .09), polvere(200, [3, 1.8, 1.6], t, '#FFE9A0', .5, .009))
    const v = tra(t, 7.4, 8) ** 3; mira(mescola(mescola([.05, .03, 2.45], [.1 - (t - 4) * .015, .03, 2.7], via), [-.3, 0, 1.2], v), mescola([0, .09, 0], [-.3, 0, 0], v), 27)
    let tocchi = ''; if (t < GI - .45) { const u = ultimoTocco(d.eventi, f1), pt = puntatore(d.eventi, f1); if (pt && t < 1.1) tocchi += dito(...sulTel(f, ...pt), tra(t, 0, .2) * (1 - tra(t, .6, .8)), u && f1 - u.f < 10); if (u) tocchi += onda(...sulTel(f, u.x, u.y), (f1 - u.f) / 33, '255,255,255') }
    html.innerHTML = sfumaAlto(.9, 24) + vignetta + titolo(t, 130, 172, [['Il', 0, .5], ['timer', 0, .6], ['ti', 1, .85], ['guida.', 1, .95]], 7.7) + tocchi; return {}
  },
  async 5(s, t, d) { // clip D sul telefono, fascio, clip E sul portatile
    const D0 = 100, fd = Math.min(425, Math.round(D0 + t * 60)), TAP = (252 - D0) / 60, PARTE = TAP + .55, ARR = PARTE + .75, fe = t < ARR ? 225 : Math.min(508, Math.round(228 + (t - ARR) * 72))
    const f = telefono(await fotogramma('D-fine-allenamento', fd)), p = portatile(await fotogramma('E-coach-report', fe), 1.84), al = dolce(tra(t, TAP - .1, ARR - .05))
    f.position.set(-.98, .47, .5); f.rotation.set(-.02, mix(.12, .34, al), 0); p.position.set(.42, 0, -.12); p.rotation.y = -.2
    const gr = new THREE.Group(); gr.add(f, p); conRiflesso(s, gr, -.032, .88)
    const pun = [V(-.79, .47, .43), V(-.66, .76, .7), V(-.45, .84, .6), V(-.27, .62, .1)], testa = dolce(tra(t, PARTE, ARR)), sp = 1 - tra(t, ARR + .5, ARR + 1.5)
    if (t > PARTE && sp > 0) { const cu = new THREE.CatmullRomCurve3(pun); s.add(scia(cu, testa * (1 + .9 * (1 - sp)), .42, '#F1C517', 3 * sp, .0055)); for (const o of [.02, -.025]) s.add(scia(new THREE.CatmullRomCurve3(pun.map((v, i) => v.clone().add(V(0, o * Math.sin(i * 1.05) * 2.2, o)))), testa * (.95 + .9 * (1 - sp)), .22, '#F1C517', 1.6 * sp, .0018)); s.add(bagliore(-.79, .47, .44, .2, '#F1C517', .3 * sp)) }
    const di = t - ARR; if (di > 0 && di < 1.2) { const e = scintille(26, di + .02, .16, '#FFE27a', .006, .006); e.children.forEach(m => m.scale.setScalar(Math.max(.001, 1 - di / 1.2))); e.position.set(-.27, .62, .11); s.add(e, bagliore(-.27, .62, .12, .3, '#FFE27a', Math.exp(-di * 4))) }
    s.add(bagliore(0, .5, -1.6, [5.4, 2.8], '#F1C517', .13), polvere(240, [5, 2.6, 2.4], t, '#FFE9A0', .5, .012))
    const fin = dolce(tra(t, ARR + .1, ARR + 1.7)), ve = mescola([-.9, .52, 2.45 - t * .03], [-.05, .72, 3.75], al), vm = mescola([-.97, .56, .5], [-.05, .6, 0], al), v = tra(t, 6.5, 7) ** 3
    mira(mescola(mescola(ve, [.02, .7, 3.05], fin), [.4, .55, 1.6], v), mescola(vm, [.14, .625, 0], fin), 27)
    let so = ''; const u = ultimoTocco(d.eventi, fd), pt = puntatore(d.eventi, fd); if (t < TAP + .5) { const giu = u && (fd - u.f < 10 || (fd >= 138 && fd < 192)); so += dito(...sulTel(f, ...pt), tra(t, .15, .35) * (1 - tra(t, TAP + .15, TAP + .4)), giu); so += onda(...sulTel(f, u.x, u.y), (fd - u.f) / 33, '255,255,255') }
    if (t > ARR) { const c = puntatore(d.eventiE, fe) || [1000, 620], k = d.eventiE.find(e => e.tipo === 'clic'); so += onda(...sulPC(p, k.x, k.y), (fe - k.f) / 33, undefined, 80) + frecciaP(...sulPC(p, ...c), premuto((fe - k.f) / 60), tra(t, ARR, ARR + .2) * (1 - tra(fe, 300, 330))) }
    html.innerHTML = sfumaAlto(.96, 25) + vignetta + titolo(t, 130, 172, [['Il', 0, .4], ['coach', 0, .5], ['vede', 0, .6], ["com'è", 1, TAP + .5], ['andata.', 1, TAP + .62]], 6.75) + so; return {}
  },
  async 6(s, t) {
    const su = esci(tra(t, 0, 1.7)), ks = esci(tra(t, .35, 2.2)), CL = 4.05, k = kettlebell(1); k.position.y = mix(-1.25, 1.02, ks) + Math.sin(t * 1.1) * .012; k.scale.setScalar(.66); k.rotation.y = -.35 + t * .12; s.add(k)
    const im = t < CL ? 0 : dolce(tra(t, CL, CL + .22)) * Math.exp(-Math.max(0, t - CL - .22) * 2.2), pian = new THREE.Mesh(new THREE.SphereGeometry(16, 200, 200), new THREE.ShaderMaterial({ transparent: true, uniforms: { a: { value: .25 + .75 * su + im * .7 } }, vertexShader: 'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform float a;varying vec3 n,p;void main(){float f=1.-max(0.,dot(normalize(n),normalize(-p)));float c=exp(-pow(p.x/3.6,2.));vec3 col=vec3(.02,.019,.015)+a*(vec3(.945,.772,.09)*pow(f,15.)*(.2+1.3*c)+vec3(1.,.95,.72)*pow(f,46.)*(.3+3.2*c));gl_FragColor=vec4(col,1.);}' })); pian.position.set(0, mix(-17.6, -15.78, su), -1.2); s.add(pian)
    s.add(bagliore(0, mix(-1.5, .3, su), -2.4, [13, 3.4], '#F1C517', .34 * su + im * .2), bagliore(0, k.position.y + .1, -2.6, 6.5, '#F1C517', .2 * ks), polvere(380, [11, 6, 5], t, '#FFE9A0', .55, .03))
    const z = molla(t - 1.7, 7, 5); if (z > .01) { const a = anello(1.32, .3 + t * .14, 2.2, .005); a.scale.setScalar(z); a.rotation.set(1.38, 0, .16); a.position.y = 1.1; s.add(a) }
    mira([Math.sin(t * .4) * .1, .55, 9.45 - t * .055], [0, .1, 0])
    const b = molla(t - 2.65, 8.5, 7), pr = premuto(t - CL), si = esci(tra(t, 2.35, 3.1)), m = dolce(tra(t, 3, CL - .08)), cx = mix(3050, 2150, m) + Math.sin(m * Math.PI) * 60, cy = mix(2230, 1872, m) - Math.sin(m * Math.PI) * 50, hov = tra(m, .85, 1)
    html.innerHTML = vignetta + logoLettere(t, 1.25, 1290, 1500) + `<div class="sito" style="top:1580px;opacity:${si};filter:blur(${(1 - si) * 20}px);transform:translateY(${(1 - si) * 60}px)">pushfit.it</div>` + [0, .16].map(o => { const q = tra(t, CL + o, CL + o + 1.1); return q > 0 && q < 1 ? `<div style="position:absolute;left:1920px;top:1819px;width:584px;height:164px;margin:-82px 0 0 -292px;border-radius:44px;border:${7 * (1 - q)}px solid rgba(255,226,122,${.8 * (1 - q)});transform:scale(${1 + .16 * esci(q)},${1 + .5 * esci(q)})"></div>` : '' }).join('') + `<div class="bottone" style="top:1735px;opacity:${tra(t, 2.65, 2.8)};transform:translateX(-50%) translateY(${-hov * 8 * (1 - pr)}px) scale(${Math.max(.01, b) * (1 + .025 * hov) * (1 - .07 * pr)});filter:brightness(${1 + .03 * hov + .03 * pr})">Scarica l'app</div>` + frecciaP(cx, cy, pr, tra(t, 3, 3.2)); return { nero: dolce(tra(t, 5.3, 5.95)) }
  },
}
const SCALETTA = [[1, 0, 5], [2, 5, 13], [3, 13, 18.4], ['3b', 18.4, 23], [4, 23, 31], [5, 31, 38], [6, 38, 44]]
const comp = new EffectComposer(r, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 })), passo = new RenderPass(new THREE.Scene(), cam)
comp.addPass(passo); comp.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .42, .75, 1.0)); 
// Sopra 1 il colore tiene la sua tinta e schiarisce verso il giallo pallido: senza, il giallo diventa acido. Sotto 1 (le schermate) non cambia niente.
comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 v;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float m=max(c.r,max(c.g,c.b));if(m>1.){c=mix(c/m,vec3(1.,.93,.7),1.-exp(-(m-1.)*.34));}gl_FragColor=vec4(c,1.);}' }))
comp.addPass(new OutputPass())

const recenti = []; const fissi = new Set()
const libera = (sc) => sc.traverse(o => { if (o.geometry && o.geometry !== sagoma) o.geometry.dispose(); for (const m of [o.material].flat()) m?.dispose?.() })
const velo = document.createElement('div'); velo.className = 'velo'; document.body.append(velo)
// Un fotogramma del video all'istante T. Fra una scena e l'altra: spinta in avanti e sfocatura.
window.disegnaT = async (T, dati) => {
  const [n, da, a] = SCALETTA.find(x => T < x[2] - 1e-6) || SCALETTA.at(-1), t = T - da, s = new THREE.Scene(); s.background = new THREE.Color('#0B0B0B'); s.environment = ambiente
  if (!lettere) console.log('lettere del logo', await tagliaLogo())
  const v = await scene[n](s, t, dati[n] || {}); passo.scene = s; comp.render(); libera(s)
  const ing = n === 1 ? 0 : 1 - esci(tra(t, 0, .5)), usc = n === 6 ? 0 : entra(tra(T, a - .35, a)), sf = Math.max(ing, usc), gl = document.getElementById('gl')
  gl.style.cssText = `position:absolute;inset:0;transform:scale(${1 + .1 * usc + .05 * ing});filter:${sf > .004 ? `blur(${(sf * 46).toFixed(2)}px)` : 'none'}`
  velo.style.background = v.luce ? `radial-gradient(circle at 50% 50%,rgba(255,243,184,${v.luce}),rgba(241,197,23,${v.luce * .92}) 60%,rgba(190,140,10,${v.luce * .9}))` : v.nero ? `rgba(0,0,0,${v.nero})` : t < .35 && n === 1 ? `rgba(0,0,0,${1 - tra(t, 0, .35)})` : 'none'
  const g = document.getElementById('grana').getContext('2d'), im = g.createImageData(1920, 1080), px = new Uint32Array(im.data.buffer); let k = (Math.round(T * 30) * 2654435761 + 12345) >>> 0
  for (let i = 0; i < px.length; i++) { k ^= k << 13; k ^= k >>> 17; k ^= k << 5; const q = k & 255; px[i] = 0xff000000 | q << 16 | q << 8 | q } g.putImageData(im, 0, 0)
  // Le immagini dei video passano: si tengono solo le ultime.
  for (const u of memoria.keys()) if (u.startsWith('/fot/') && !recenti.includes(u)) recenti.push(u)
  while (recenti.length > 5) { const u = recenti.shift(); (await memoria.get(u)).dispose(); memoria.delete(u) }
  await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); return n
}
await document.fonts.load('900 172px Inter'); await document.fonts.load('600 66px Inter')
window.pronto = true
