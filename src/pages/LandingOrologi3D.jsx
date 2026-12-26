import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { COLORI_ZONE } from '../components/corsa/analisi/formato'
import { DURATA, FASI, SEDUTA, sullArco } from './landingSeduta'
import { ridotto } from './useInVista'

/* ─────────────────────────────────────────────────────────────────────────
   I due orologi della landing in 3D vero (three.js), costruiti qui a mano e
   senza loghi. Mostrano un punto fermo della corsa di landingSeduta.js: la
   barra la scorre, il mouse inclina SOLO l'orologio che ha sotto.
   🔴 Niente che lampeggi, pulsi o corra da solo: bocciato dal committente il
   23/12/2026. La forma dell'Apple Watch è una sua scelta, contro le regole di
   marketing di Apple (docs/memoria/landing.md). ⚠️ Solo con React.lazy.
   ───────────────────────────────────────────────────────────────────────── */

const FONT = 'Inter, system-ui, sans-serif'
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`

function schermo(w, h, disegna) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const x = c.getContext('2d')
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const testo = (t, px, py, misura, colore, peso = 800, dove = 'center') => {
    x.font = `${peso} ${misura}px ${FONT}`; x.fillStyle = colore; x.textAlign = dove; x.textBaseline = 'middle'
    x.fillText(t, px, py)
  }
  return { texture, aggiorna: (d) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); disegna(x, testo, d); texture.needsUpdate = true } }
}

// Tondo: la fase scritta dal coach. L'arco acceso è la zona chiesta, la lancetta il battito vero.
const schermoTondo = () => schermo(640, 640, (x, testo, t) => {
  const f = FASI[SEDUTA.fase[t]], colore = COLORI_ZONE[f.zona - 1]
  COLORI_ZONE.forEach((c, i) => {
    const sua = i === f.zona - 1, da = Math.PI * (0.8 + i * 0.28)
    x.beginPath(); x.arc(320, 320, 286, da, da + Math.PI * 0.265); x.lineWidth = sua ? 42 : 24; x.strokeStyle = c; x.globalAlpha = sua ? 1 : 0.4; x.stroke()
  })
  x.globalAlpha = 1
  const a = Math.PI * (0.8 + sullArco(SEDUTA.fc[t]) * 0.28)
  for (const [largo, c] of [[26, '#000'], [12, '#fff']]) {
    x.beginPath(); x.moveTo(320 + 250 * Math.cos(a), 320 + 250 * Math.sin(a)); x.lineTo(320 + 314 * Math.cos(a), 320 + 314 * Math.sin(a))
    x.lineWidth = largo; x.strokeStyle = c; x.lineCap = 'round'; x.stroke()
  }
  x.lineCap = 'butt'
  testo(f.nome.toUpperCase(), 320, 156, 34, '#9ca3af')
  testo(mmss(SEDUTA.resto[t]), 320, 264, SEDUTA.resto[t] >= 600 ? 142 : 168, '#fff', 900)
  testo(`Zona ${f.zona}`, 320, 370, 46, f.zona === 1 ? '#aab0b9' : colore)
  x.fillStyle = '#2a2a2a'; x.fillRect(120, 412, 400, 3); x.fillRect(319, 428, 3, 92)
  testo(String(Math.round(SEDUTA.fc[t])), 226, 460, 62, '#fff'); testo('bpm', 226, 506, 28, '#9ca3af', 700)
  testo(mmss(SEDUTA.passo[t]), 414, 460, 62, '#fff'); testo('/km', 414, 506, 28, '#9ca3af', 700)
})

// Squadrato: i numeri della corsa registrata.
const schermoQuadro = () => schermo(560, 688, (x, testo, t) => {
  testo('Corsa', 50, 82, 44, '#f1c517', 800, 'left')
  testo(mmss(t), 50, 196, 128, '#f1c517', 800, 'left')
  const riga = (v, u, y) => { testo(v, 50, y, 104, '#fff', 700, 'left'); const l = x.measureText(v).width; testo(u, 64 + l, y + 18, 42, '#fff', 700, 'left') }
  riga(String(Math.round(SEDUTA.fc[t])), 'bpm', 330)
  riga(mmss(SEDUTA.passo[t]), '/km', 456)
  riga(SEDUTA.km[t].toFixed(2).replace('.', ','), 'km', 582)
})

function rettangolo(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r)
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r)
  s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y)
  return s
}
function solido(w, h, r, spessore, smusso) {
  const g = new THREE.ExtrudeGeometry(rettangolo(w - 2 * smusso, h - 2 * smusso, r - smusso), { depth: spessore - 2 * smusso, bevelEnabled: true, bevelThickness: smusso, bevelSize: smusso, bevelSegments: 10, curveSegments: 28 })
  g.center()
  return g
}
// Il cinturino: un nastro che gira dietro il polso, da un attacco all'altro.
function cinturino(largo, attacco, materiale) {
  const punti = [new THREE.Vector3(0, attacco, -0.05)]
  for (let g = 52; g <= 308; g += 16) {
    const a = g * Math.PI / 180
    punti.push(new THREE.Vector3(0, 1.3 * Math.sin(a), -1.2 + 1.12 * Math.cos(a)))
  }
  punti.push(new THREE.Vector3(0, -attacco, -0.05))
  return new THREE.Mesh(new THREE.ExtrudeGeometry(rettangolo(largo, 0.12, 0.055), { steps: 110, bevelEnabled: false, curveSegments: 6, extrudePath: new THREE.CatmullRomCurve3(punti) }), materiale)
}
const tornio = (punti, materiale) => {
  const m = new THREE.Mesh(new THREE.LatheGeometry(punti.map(([r, y]) => new THREE.Vector2(r, y)), 96), materiale)
  m.rotation.x = Math.PI / 2
  return m
}
const metallo = (color, roughness, metalness = 1) => new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide })
const gomma = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0 })
const luminoso = (map) => new THREE.MeshBasicMaterial({ map, toneMapped: false })

function tondo() {
  const g = new THREE.Group(), s = schermoTondo()
  const cassa = metallo('#3b3e45', 0.42, 0.75), ghiera = metallo('#a4a8b0', 0.24)
  g.add(tornio([[0, -0.2], [0.8, -0.2], [0.95, -0.13], [1, -0.02], [1, 0.05], [0.97, 0.1]], cassa))
  g.add(tornio([[0.985, 0.08], [0.975, 0.14], [0.93, 0.18], [0.88, 0.175], [0.85, 0.14]], ghiera))
  g.add(tornio([[0, 0.142], [0.87, 0.142]], new THREE.MeshStandardMaterial({ color: '#050505', roughness: 0.12, metalness: 0.2, side: THREE.DoubleSide })))
  const vista = new THREE.Mesh(new THREE.CircleGeometry(0.83, 96), luminoso(s.texture))
  vista.position.z = 0.15; g.add(vista)
  for (const [gradi, giallo] of [[32, true], [-32, false], [148, false], [180, false], [212, false]]) {
    const a = gradi * Math.PI / 180
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.13, 6, 16), giallo ? metallo('#f1c517', 0.35, 0.6) : ghiera)
    t.position.set(1.02 * Math.cos(a), 1.02 * Math.sin(a), -0.03); t.rotation.z = a; g.add(t)
  }
  const nero = gomma('#34373e')
  for (const v of [1, -1]) { const l = new THREE.Mesh(solido(0.98, 0.3, 0.1, 0.24, 0.05), cassa); l.position.set(0, v * 0.98, -0.08); g.add(l) }
  g.add(cinturino(0.86, 1.02, nero))
  return { gruppo: g, schermo: s }
}

function quadro() {
  const g = new THREE.Group(), s = schermoQuadro()
  const alluminio = metallo('#c4c7cd', 0.3), scuro = metallo('#8b8f97', 0.4)
  g.add(new THREE.Mesh(solido(1.66, 1.98, 0.52, 0.42, 0.15), alluminio))
  const vetro = new THREE.Mesh(solido(1.56, 1.88, 0.47, 0.12, 0.055), new THREE.MeshStandardMaterial({ color: '#030303', roughness: 0.08, metalness: 0.3 }))
  vetro.position.z = 0.19; g.add(vetro)
  const forma = new THREE.ShapeGeometry(rettangolo(1.4, 1.72, 0.38), 24), p = forma.attributes.position, uv = forma.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.4 + 0.5, p.getY(i) / 1.72 + 0.5)
  const vista = new THREE.Mesh(forma, luminoso(s.texture)); vista.position.z = 0.254; g.add(vista)
  const corona = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.13, 40), alluminio)
  corona.rotation.z = Math.PI / 2; corona.position.set(0.87, 0.42, 0); g.add(corona)
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, d = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.018), scuro)
    d.position.set(0.87, 0.42 + 0.157 * Math.cos(a), 0.157 * Math.sin(a)); d.rotation.x = a; g.add(d)
  }
  const tasto = new THREE.Mesh(solido(0.05, 0.44, 0.024, 0.13, 0.02), alluminio); tasto.position.set(0.835, -0.3, 0); g.add(tasto)
  g.add(cinturino(1.16, 0.95, gomma('#d8d4cb')))
  return { gruppo: g, schermo: s }
}

export default function Orologi3D({ scelto, onScegli, attivo }) {
  const tela = useRef(null)
  const linea = useRef(null), fatto = useRef(null), nome = useRef(null), ora = useRef(null), cursore = useRef(null)
  // Il ciclo di disegno legge di qui: cambiare orologio non ricostruisce la scena.
  const stato = useRef({})
  useEffect(() => { Object.assign(stato.current, { scelto, onScegli, attivo }); stato.current.riparti?.() }, [scelto, onScegli, attivo])

  useEffect(() => {
    const el = tela.current, st = stato.current
    let renderer
    try { renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true }) } catch { return } // niente WebGL: restano i testi
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    const scena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50)
    const pmrem = new THREE.PMREMGenerator(renderer), stanza = pmrem.fromScene(new RoomEnvironment(), 0.03)
    scena.environment = stanza.texture
    const luce = new THREE.DirectionalLight('#fff', 2.2); luce.position.set(-3, 4, 5); scena.add(luce)
    const bordo = new THREE.DirectionalLight('#ffe9a0', 1.6); bordo.position.set(4, 1, -2); scena.add(bordo)

    const modelli = { garmin: tondo(), apple: quadro() }
    for (const [id, m] of Object.entries(modelli)) {
      scena.add(m.gruppo)
      Object.assign(m, { avanti: st.scelto === id ? 1 : 0, giro: 0, spinta: 0, vx: 0, vy: 0, x: 0, y: 0 })
    }

    const misura = () => {
      const { clientWidth: w, clientHeight: h } = el
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      // La coppia sta sempre dentro: su uno schermo stretto la camera si allontana.
      camera.position.set(0, 0.25, Math.max(8.8, 12.8 / camera.aspect)); camera.lookAt(0, -0.02, -0.3)
      camera.updateProjectionMatrix()
      renderer.render(scena, camera) // cambiare misura svuota la tela: si ridisegna subito, anche a orologi fermi
    }
    const oss = new ResizeObserver(misura); oss.observe(el); misura()

    let id = 0, prima = performance.now(), presa = null, sopra = null, visto = -1
    const perno = new THREE.Vector3()
    const topo = new THREE.Vector3() // quanto inclina il mouse: zero al centro e zero al bordo, così entrando e uscendo non c'è scatto
    const fotogramma = (adesso) => {
      id = 0
      const calmo = ridotto(), dt = Math.min((adesso - prima) / 1000, 0.05), s = adesso / 1000
      prima = adesso
      const verso = (da, a, forza) => (calmo ? a : da + (a - da) * (1 - Math.exp(-dt * forza)))

      const k = Number(cursore.current.value)
      if (k !== visto) { // solo quando si muove la barra
        visto = k
        const f = FASI[SEDUTA.fase[k]]
        for (const m of Object.values(modelli)) m.schermo.aggiorna(k)
        nome.current.textContent = `${f.nome} · Z${f.zona}`
        ora.current.textContent = mmss(k)
        fatto.current.style.clipPath = `inset(0 ${100 - k / (DURATA - 1) * 100}% 0 0)`
        linea.current.style.setProperty('--qui', k / (DURATA - 1))
        cursore.current.setAttribute('aria-valuetext', `${f.nome}, minuto ${Math.floor(k / 60)}`)
      }

      for (const [chi, m] of Object.entries(modelli)) {
        const lato = chi === 'garmin' ? -1 : 1, suo = sopra === chi && !presa && !calmo
        m.avanti = verso(m.avanti, st.scelto === chi ? 1 : 0, 7)
        // Due passaggi lenti in fila: l'orologio parte e si ferma piano, senza inseguire ogni tremolio della mano.
        m.vx = verso(m.vx, suo ? topo.x : 0, 3); m.vy = verso(m.vy, suo ? topo.y : 0, 3)
        m.x = verso(m.x, m.vx, 3); m.y = verso(m.y, m.vy, 3)
        if (presa?.nome !== chi) {
          // Lasciato: tiene lo slancio, poi torna di fronte con una molla smorzata.
          m.spinta += (-m.giro * 14 - m.spinta * 5) * dt
          m.giro += m.spinta * dt
        }
        const a = m.avanti, onda = calmo ? 0 : Math.sin(s * 0.6 + lato) * 0.03
        m.gruppo.position.set(lato * (1.4 - 0.3 * a), 0.02, -1.5 + 1.75 * a)
        m.gruppo.rotation.set(0.13 - m.y * 0.16, -lato * (0.62 - 0.3 * a) + m.x * 0.24, lato * -0.05)
        // Trascinato, gira attorno al centro dell'anello cassa + cinturino e non attorno alla cassa: così a ogni
        // angolo resta nella sua metà, senza entrare nell'altro orologio né uscire dalla tela.
        m.gruppo.position.add(perno.set(0, 0, -1).applyEuler(m.gruppo.rotation))
        m.gruppo.rotation.y += m.giro + onda
        m.gruppo.position.sub(perno.set(0, 0, -1).applyEuler(m.gruppo.rotation))
      }
      renderer.render(scena, camera)
      if (st.attivo && !(calmo && !presa && Object.values(modelli).every((m) => Math.abs(m.giro) < 0.002))) id = requestAnimationFrame(fotogramma)
    }
    st.riparti = () => { if (!id) { prima = performance.now(); id = requestAnimationFrame(fotogramma) } }
    st.riparti()

    const raggio = new THREE.Raycaster(), sfera = new THREE.Sphere(undefined, 1.12), punto = new THREE.Vector2()
    const sotto = (e) => {
      const r = el.getBoundingClientRect()
      raggio.setFromCamera(punto.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera)
      return Object.keys(modelli).filter((n) => { sfera.center.copy(modelli[n].gruppo.position); return raggio.ray.intersectsSphere(sfera) })
        .sort((a, b) => raggio.ray.distanceToPoint(modelli[a].gruppo.position) - raggio.ray.distanceToPoint(modelli[b].gruppo.position))[0] || null
    }
    const giu = (e) => {
      const chi = sotto(e); if (!chi) return
      presa = { nome: chi, x: e.clientX, da: e.clientX, t: e.timeStamp }; modelli[chi].spinta = 0
      el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; st.riparti()
    }
    const muovi = (e) => {
      if (!presa) { if (e.pointerType === 'mouse') {
        sopra = sotto(e); el.style.cursor = sopra ? 'grab' : ''
        if (sopra) {
          const c = modelli[sopra].gruppo.position
          raggio.ray.closestPointToPoint(c, topo).sub(c).divideScalar(sfera.radius)
          topo.multiplyScalar(Math.max(0, 1 - topo.lengthSq()))
        }
      } return }
      const d = (e.clientX - presa.x) * 0.012, m = modelli[presa.nome]
      m.giro += d; m.spinta = d / Math.max((e.timeStamp - presa.t) / 1000, 0.008); presa.x = e.clientX; presa.t = e.timeStamp
    }
    const su = (e) => {
      if (!presa) return
      if (Math.abs(e.clientX - presa.da) < 6 && e.type === 'pointerup') st.onScegli(presa.nome)
      const m = modelli[presa.nome]
      m.giro = Math.atan2(Math.sin(m.giro), Math.cos(m.giro)) // dopo più giri torna per la via più corta
      presa = null; el.style.cursor = ''; st.riparti()
    }
    const via = () => { sopra = null }
    const barra = () => st.riparti() // il ciclo legge la barra; con «riduci movimento» è fermo e va svegliato
    const ascolti = [
      [el, 'pointerdown', giu], [el, 'pointermove', muovi], [el, 'pointerup', su], [el, 'pointercancel', su], [el, 'pointerleave', via],
      [cursore.current, 'input', barra],
    ]
    for (const [dove, cosa, fai] of ascolti) dove.addEventListener(cosa, fai)

    return () => {
      cancelAnimationFrame(id); st.riparti = null; oss.disconnect()
      for (const [dove, cosa, fai] of ascolti) dove.removeEventListener(cosa, fai)
      scena.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose() } })
      stanza.dispose(); pmrem.dispose(); renderer.dispose()
    }
  }, [])

  const fasi = FASI.map((f, i) => <i key={i} style={{ flexGrow: f.min, height: `${[40, 66, 100][f.zona - 1]}%`, background: COLORI_ZONE[f.zona - 1] }} />)
  return (
    <div className="lo-scena">
      <div className="lo-vista"><canvas ref={tela} className="lo-tela" aria-hidden="true" /></div>
      <div className="lo-tempo">
        <p><b ref={nome} /><span ref={ora} /><em className="lo-invito">Trascina la barra</em></p>
        <div className="lo-linea" ref={linea}>
          <div className="lo-fasi" aria-hidden="true">{fasi}</div>
          <div className="lo-fasi fatto" ref={fatto} aria-hidden="true">{fasi}</div>
          <input ref={cursore} type="range" min="0" max={DURATA - 1} step="5" defaultValue="1235" aria-label="Scorri la corsa di esempio" />
        </div>
      </div>
    </div>
  )
}
