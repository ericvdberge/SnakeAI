import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import type { Ref } from 'vue'

/**
 * Three.js visualisation of a feed-forward network:
 *  - neurons glow with their activation (chosen output action in gold),
 *  - connections are coloured by weight sign/magnitude and flash white-gold when a weight changes,
 *  - particles stream input -> output, hopping along strong, active connections,
 *  - a ring per layer pulses with how much that layer's weights moved,
 *  - bloom post-processing, an orbiting camera and an optional fly-through along the stream.
 */

export interface NetworkSceneData {
  /** Per layer, [out][in] row-major. */
  weights: Float32Array[]
  /** Activations per layer, input first. */
  activations: Float32Array[]
  /** Index of the chosen output neuron. */
  action: number
}

export interface ScreenPoint {
  x: number
  y: number
  visible: boolean
}

export interface NetworkSceneOptions {
  flyThrough: Ref<boolean>
  stream: Ref<boolean>
  /** Called after each rendered frame, e.g. to position HTML labels with `project`. */
  onFrame?: () => void
  /** Frame the network in the middle (default: shifted right to leave room for a HUD on the left). */
  centered?: boolean
}

const LAYER_SPACING = 6.5
const PARTICLE_COUNT = 1600
const FLY_PERIOD = 18

const POSITIVE = new THREE.Color(0.05, 0.6, 1.0)
const NEGATIVE = new THREE.Color(1.0, 0.12, 0.62)
const FLASH = new THREE.Color(1.0, 0.85, 0.45)
const NEURON_IDLE = new THREE.Color(0.07, 0.1, 0.26)
const NEURON_HOT = new THREE.Color(0.3, 1.2, 2.0)
const INPUT_HOT = new THREE.Color(0.35, 1.8, 1.0)
const ACTION_HOT = new THREE.Color(2.4, 1.5, 0.3)

interface Topology {
  sizes: number[]
  /** World position per neuron, per layer. */
  positions: THREE.Vector3[][]
  /** First neuron index of each layer in the instanced mesh. */
  neuronOffset: number[]
  /** First connection index of each weight matrix. */
  connectionOffset: number[]
  connectionCount: number
  /** Radius of each layer, for the rings. */
  radius: number[]
}

function layoutLayer(n: number, x: number): { points: THREE.Vector3[], radius: number } {
  const points: THREE.Vector3[] = []
  if (n <= 16) {
    // Small layers (inputs/outputs) as a readable vertical column.
    const gap = 0.95
    for (let i = 0; i < n; i++) points.push(new THREE.Vector3(x, ((n - 1) / 2 - i) * gap, 0))
    return { points, radius: ((n - 1) / 2) * gap + 0.6 }
  }
  // Larger layers as a sunflower disc facing the stream.
  const c = Math.min(0.8, 4.8 / Math.sqrt(n))
  for (let i = 0; i < n; i++) {
    const r = c * Math.sqrt(i + 0.5)
    const theta = i * 2.399963
    points.push(new THREE.Vector3(x, r * Math.cos(theta), r * Math.sin(theta)))
  }
  return { points, radius: c * Math.sqrt(n) + 0.6 }
}

function buildTopology(sizes: number[]): Topology {
  const positions: THREE.Vector3[][] = []
  const radius: number[] = []
  const neuronOffset: number[] = []
  const connectionOffset: number[] = []
  let neurons = 0
  let connections = 0
  sizes.forEach((n, l) => {
    const { points, radius: r } = layoutLayer(n, (l - (sizes.length - 1) / 2) * LAYER_SPACING)
    positions.push(points)
    radius.push(r)
    neuronOffset.push(neurons)
    neurons += n
    if (l > 0) {
      connectionOffset.push(connections)
      connections += n * sizes[l - 1]!
    }
  })
  return { sizes, positions, neuronOffset, connectionOffset, connectionCount: connections, radius }
}

const particleVertex = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  varying vec3 vColor;
  uniform float uPixelRatio;
  void main() {
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (260.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`
const particleFragment = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    gl_FragColor = vec4(vColor * a, a);
  }
`

export function useNetworkScene(container: Ref<HTMLElement | undefined>, options: NetworkSceneOptions) {
  let renderer: THREE.WebGLRenderer | null = null
  let composer: EffectComposer | null = null
  let bloom: UnrealBloomPass | null = null
  let controls: OrbitControls | null = null
  let observer: ResizeObserver | null = null
  let frameId = 0
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400)
  const timer = new THREE.Timer()
  const network = new THREE.Group()
  scene.add(network)

  // Topology-dependent objects
  let topo: Topology | null = null
  let neurons: THREE.InstancedMesh | null = null
  let lines: THREE.LineSegments | null = null
  let particles: THREE.Points | null = null
  let rings: THREE.Mesh[] = []

  // Data (targets come from update(), displayed values ease towards them)
  let weights: Float32Array[] = []
  let normWeights: Float32Array[] = []
  let targetActivation = new Float32Array(0)
  let shownActivation = new Float32Array(0)
  let flash = new Float32Array(0)
  let layerPulse: number[] = []
  let runningMaxDelta = 1e-6
  let action = 0

  // Particle state
  let pConn = new Int32Array(0)
  let pT = new Float32Array(0)
  let pSpeed = new Float32Array(0)
  let pJitter = new Float32Array(0)

  const tmpColor = new THREE.Color()
  const tmpMatrix = new THREE.Matrix4()
  const tmpVec = new THREE.Vector3()
  const homeCamera = options.centered ? new THREE.Vector3(-8, 4.5, 18) : new THREE.Vector3(-12, 6, 24)
  /** Orbit around a point left of the network so it sits right of the HUD (unless centered). */
  const homeTarget = new THREE.Vector3(options.centered ? 0 : -3.5, 0, 0)

  function disposeTopology() {
    for (const obj of [neurons, lines, particles, ...rings]) {
      if (!obj) continue
      network.remove(obj)
      obj.geometry.dispose()
      const material = obj.material as THREE.Material | THREE.Material[]
      if (Array.isArray(material)) material.forEach(m => m.dispose())
      else material.dispose()
    }
    neurons = lines = particles = null
    rings = []
  }

  function setTopology(sizes: number[]) {
    if (topo && topo.sizes.join() === sizes.join()) return
    disposeTopology()
    topo = buildTopology(sizes)
    const total = sizes.reduce((a, b) => a + b, 0)

    // Neurons
    neurons = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.2, 20, 14),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      total,
    )
    neurons.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(total * 3), 3)
    network.add(neurons)

    // Connections
    const positions = new Float32Array(topo.connectionCount * 6)
    for (let l = 1; l < sizes.length; l++) {
      const from = topo.positions[l - 1]!
      const to = topo.positions[l]!
      const nIn = sizes[l - 1]!
      for (let o = 0; o < to.length; o++) {
        for (let i = 0; i < nIn; i++) {
          const c = topo.connectionOffset[l - 1]! + o * nIn + i
          from[i]!.toArray(positions, c * 6)
          to[o]!.toArray(positions, c * 6 + 3)
        }
      }
    }
    const lineGeometry = new THREE.BufferGeometry()
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    lineGeometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(topo.connectionCount * 6), 3))
    lines = new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }))
    network.add(lines)

    // Layer rings
    rings = topo.radius.map((r) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.08, 96),
        new THREE.MeshBasicMaterial({ color: 0x3dffc5, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
      )
      ring.rotation.y = Math.PI / 2
      network.add(ring)
      return ring
    })
    topo.radius.forEach((_, l) => (rings[l]!.position.x = topo!.positions[l]![0]!.x))

    // Particles
    const particleGeometry = new THREE.BufferGeometry()
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3))
    particleGeometry.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3))
    particleGeometry.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(PARTICLE_COUNT), 1))
    particles = new THREE.Points(particleGeometry, new THREE.ShaderMaterial({
      vertexShader: particleVertex,
      fragmentShader: particleFragment,
      uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }))
    particles.frustumCulled = false
    network.add(particles)

    targetActivation = new Float32Array(total)
    shownActivation = new Float32Array(total)
    flash = new Float32Array(topo.connectionCount)
    layerPulse = sizes.map(() => 0)
    weights = []
    normWeights = sizes.slice(1).map((n, l) => new Float32Array(n * sizes[l]!))
    pConn = new Int32Array(PARTICLE_COUNT).fill(-1)
    pT = new Float32Array(PARTICLE_COUNT)
    pSpeed = new Float32Array(PARTICLE_COUNT)
    pJitter = Float32Array.from({ length: PARTICLE_COUNT * 3 }, () => (Math.random() - 0.5) * 0.18)
  }

  /** Feed new weights/activations (e.g. each training frame or a history snapshot). */
  function update(data: NetworkSceneData) {
    if (!topo) return
    const { sizes } = topo
    action = data.action

    // Weight deltas -> connection flashes (0..1) and layer pulses
    const comparable = data.weights.every((w, l) => weights[l]?.length === w.length)
    if (comparable && weights.length === data.weights.length) {
      let maxDelta = 0
      const meanDeltas = data.weights.map((w, l) => {
        const prev = weights[l]!
        let sum = 0
        for (let c = 0; c < w.length; c++) {
          const d = Math.abs(w[c]! - prev[c]!)
          sum += d
          if (d > maxDelta) maxDelta = d
        }
        return w.length ? sum / w.length : 0
      })
      if (maxDelta > 0) {
        // Slowly decaying reference so flashes stay visible as learning settles down.
        runningMaxDelta = Math.max(maxDelta, runningMaxDelta * 0.97)
        const scale = 1 / runningMaxDelta
        data.weights.forEach((w, l) => {
          const prev = weights[l]!
          const offset = topo!.connectionOffset[l]!
          for (let c = 0; c < w.length; c++) {
            // squared so only the connections that moved the most light up
            const f = Math.min(1, (Math.abs(w[c]! - prev[c]!) * scale) ** 2)
            if (f > flash[offset + c]!) flash[offset + c] = f
          }
        })
        const top = Math.max(...meanDeltas, 1e-12)
        meanDeltas.forEach((d, l) => (layerPulse[l + 1] = Math.max(layerPulse[l + 1]!, d / top)))
      }
    }
    weights = data.weights.map(w => w.slice())

    // Normalised weights per layer, [-1, 1]
    data.weights.forEach((w, l) => {
      let max = 1e-6
      for (let i = 0; i < w.length; i++) max = Math.max(max, Math.abs(w[i]!))
      const target = normWeights[l]
      if (!target || target.length !== w.length) return
      for (let i = 0; i < w.length; i++) target[i] = w[i]! / max
    })

    // Normalised activations per layer, [0, 1]; the output layer is min-max scaled Q-values
    data.activations.forEach((a, l) => {
      if (l >= sizes.length || a.length !== sizes[l]) return
      const offset = topo!.neuronOffset[l]!
      if (l === sizes.length - 1) {
        let min = Infinity
        let max = -Infinity
        for (const v of a) {
          min = Math.min(min, v)
          max = Math.max(max, v)
        }
        for (let i = 0; i < a.length; i++) targetActivation[offset + i] = max - min < 1e-9 ? 0.5 : 0.15 + 0.85 * (a[i]! - min) / (max - min)
      }
      else {
        let max = 1e-6
        for (const v of a) max = Math.max(max, Math.abs(v))
        for (let i = 0; i < a.length; i++) targetActivation[offset + i] = Math.abs(a[i]!) / max
      }
    })
  }

  function neuronActivation(layer: number, index: number): number {
    return shownActivation[topo!.neuronOffset[layer]! + index] ?? 0
  }

  /** Picks an index with probability proportional to weight(i). */
  function weightedPick(count: number, weight: (i: number) => number): number {
    let total = 0
    for (let i = 0; i < count; i++) total += weight(i)
    let r = Math.random() * total
    for (let i = 0; i < count; i++) {
      r -= weight(i)
      if (r <= 0) return i
    }
    return count - 1
  }

  /** Choose the outgoing connection from neuron `from` of layer `layer` (weights matrix `layer`). */
  function pickOutgoing(layer: number, from: number): number {
    const t = topo!
    const nIn = t.sizes[layer]!
    const nOut = t.sizes[layer + 1]!
    const w = normWeights[layer]!
    const o = weightedPick(nOut, k => 0.02 + Math.abs(w[k * nIn + from]!) * (0.25 + neuronActivation(layer + 1, k)))
    return t.connectionOffset[layer]! + o * nIn + from
  }

  function spawnParticle(p: number, anyLayer: boolean) {
    const t = topo!
    const layer = anyLayer ? Math.floor(Math.random() * (t.sizes.length - 1)) : 0
    const from = weightedPick(t.sizes[layer]!, i => 0.1 + neuronActivation(layer, i))
    pConn[p] = pickOutgoing(layer, from)
    pT[p] = anyLayer ? Math.random() : 0
    pSpeed[p] = 0.55 + Math.random() * 0.6
  }

  /** Which weight matrix a connection belongs to, and its (o, i). */
  function locate(c: number): { layer: number, o: number, i: number } {
    const t = topo!
    let layer = t.connectionOffset.length - 1
    while (layer > 0 && t.connectionOffset[layer]! > c) layer--
    const local = c - t.connectionOffset[layer]!
    const nIn = t.sizes[layer]!
    return { layer, o: Math.floor(local / nIn), i: local % nIn }
  }

  function animateParticles(dt: number) {
    if (!particles || !topo) return
    const t = topo
    const visible = options.stream.value && normWeights.length > 0
    particles.visible = visible
    if (!visible) return
    const pos = particles.geometry.getAttribute('position') as THREE.BufferAttribute
    const col = particles.geometry.getAttribute('aColor') as THREE.BufferAttribute
    const size = particles.geometry.getAttribute('aSize') as THREE.BufferAttribute
    const posArray = pos.array as Float32Array
    const colArray = col.array as Float32Array
    const sizeArray = size.array as Float32Array

    for (let p = 0; p < PARTICLE_COUNT; p++) {
      if (pConn[p]! < 0) spawnParticle(p, true)
      pT[p]! += dt * pSpeed[p]!
      let where = locate(pConn[p]!)
      if (pT[p]! >= 1) {
        // Arrived: hop onwards from the target neuron, or restart at the inputs after the output layer.
        if (where.layer + 1 < t.sizes.length - 1) {
          pConn[p] = pickOutgoing(where.layer + 1, where.o)
          pT[p] = 0
        }
        else {
          spawnParticle(p, false)
        }
        where = locate(pConn[p]!)
      }
      const a = t.positions[where.layer]![where.i]!
      const b = t.positions[where.layer + 1]![where.o]!
      const k = pT[p]!
      const eased = k * k * (3 - 2 * k)
      posArray[p * 3] = a.x + (b.x - a.x) * eased + pJitter[p * 3]!
      posArray[p * 3 + 1] = a.y + (b.y - a.y) * eased + pJitter[p * 3 + 1]!
      posArray[p * 3 + 2] = a.z + (b.z - a.z) * eased + pJitter[p * 3 + 2]!

      const w = normWeights[where.layer]![where.o * t.sizes[where.layer]! + where.i]!
      const strength = Math.abs(w) * (0.3 + neuronActivation(where.layer, where.i))
      const fade = Math.sin(Math.PI * k)
      tmpColor.copy(w >= 0 ? POSITIVE : NEGATIVE).multiplyScalar(0.35 + 1.1 * strength)
      colArray[p * 3] = tmpColor.r * fade
      colArray[p * 3 + 1] = tmpColor.g * fade
      colArray[p * 3 + 2] = tmpColor.b * fade
      sizeArray[p] = 0.3 + 0.75 * strength
    }
    pos.needsUpdate = true
    col.needsUpdate = true
    size.needsUpdate = true
  }

  function animateNetwork(dt: number, time: number) {
    if (!topo || !neurons || !lines) return
    const t = topo
    const ease = 1 - Math.exp(-dt * 8)
    const last = t.sizes.length - 1

    // Neurons
    for (let l = 0; l < t.sizes.length; l++) {
      const offset = t.neuronOffset[l]!
      for (let i = 0; i < t.sizes[l]!; i++) {
        const n = offset + i
        shownActivation[n]! += (targetActivation[n]! - shownActivation[n]!) * ease
        const a = shownActivation[n]!
        const isAction = l === last && i === action
        const hot = isAction ? ACTION_HOT : l === 0 ? INPUT_HOT : NEURON_HOT
        tmpColor.copy(NEURON_IDLE).lerp(hot, isAction ? Math.max(a, 0.85) : a)
        neurons.setColorAt(n, tmpColor)
        const breathe = 1 + 0.06 * Math.sin(time * 2.2 + n)
        const s = (0.75 + 1.1 * a + (isAction ? 0.5 : 0)) * breathe
        tmpMatrix.makeScale(s, s, s).setPosition(t.positions[l]![i]!)
        neurons.setMatrixAt(n, tmpMatrix)
      }
    }
    neurons.instanceMatrix.needsUpdate = true
    if (neurons.instanceColor) neurons.instanceColor.needsUpdate = true

    // Connections
    const colorAttr = lines.geometry.getAttribute('color') as THREE.BufferAttribute
    const colors = colorAttr.array as Float32Array
    const flashDecay = Math.exp(-dt * 2.2)
    for (let l = 0; l < normWeights.length; l++) {
      const w = normWeights[l]!
      const nIn = t.sizes[l]!
      const offset = t.connectionOffset[l]!
      for (let c = 0; c < w.length; c++) {
        const conn = offset + c
        const wn = w[c]!
        const aIn = neuronActivation(l, c % nIn)
        const mag = Math.abs(wn)
        const base = 0.006 + 0.16 * mag * mag * (0.2 + aIn)
        const f = flash[conn]!
        flash[conn] = f * flashDecay
        const src = wn >= 0 ? POSITIVE : NEGATIVE
        const r = src.r * base + FLASH.r * f * 0.35
        const g = src.g * base + FLASH.g * f * 0.35
        const b = src.b * base + FLASH.b * f * 0.35
        colors[conn * 6] = r * (0.5 + aIn)
        colors[conn * 6 + 1] = g * (0.5 + aIn)
        colors[conn * 6 + 2] = b * (0.5 + aIn)
        colors[conn * 6 + 3] = r
        colors[conn * 6 + 4] = g
        colors[conn * 6 + 5] = b
      }
    }
    colorAttr.needsUpdate = true

    // Rings pulse with weight movement
    rings.forEach((ring, l) => {
      layerPulse[l] = (layerPulse[l] ?? 0) * Math.exp(-dt * 1.8)
      const p = layerPulse[l]!
      const material = ring.material as THREE.MeshBasicMaterial
      material.opacity = 0.08 + 0.5 * p
      material.color.setRGB(0.25 + 0.75 * p, 1, 0.8 - 0.4 * p)
      const s = 1 + 0.08 * p + 0.015 * Math.sin(time * 1.5 + l)
      ring.scale.set(s, s, s)
    })
  }

  function animateCamera(dt: number, time: number) {
    if (!controls || !topo) return
    if (options.flyThrough.value) {
      controls.enabled = false
      const firstX = topo.positions[0]![0]!.x
      const lastX = topo.positions[topo.sizes.length - 1]![0]!.x
      const k = (time % FLY_PERIOD) / FLY_PERIOD
      const x = firstX - 10 + (lastX - firstX + 20) * k
      const swirl = time * 0.35
      camera.position.lerp(tmpVec.set(x, 0.9 * Math.sin(swirl), 1.2 * Math.cos(swirl)), 1 - Math.exp(-dt * 3))
      camera.lookAt(x + 6, 0, 0)
    }
    else {
      if (!controls.enabled) {
        controls.enabled = true
        camera.position.copy(homeCamera)
        controls.target.copy(homeTarget)
      }
      controls.update()
    }
  }

  function resize() {
    const el = container.value
    if (!el || !renderer || !composer) return
    const w = el.clientWidth
    const h = el.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    composer.setSize(w, h)
    bloom?.setSize(w, h)
  }

  function loop(timestamp?: number) {
    frameId = requestAnimationFrame(loop)
    timer.update(timestamp)
    const dt = Math.min(timer.getDelta(), 0.1)
    const time = timer.getElapsed()
    animateNetwork(dt, time)
    animateParticles(dt)
    animateCamera(dt, time)
    starfield.rotation.y += dt * 0.01
    composer?.render(dt)
    options.onFrame?.()
  }

  /** Screen position (px, relative to the container) of a neuron, for HTML labels. */
  function project(layer: number, index: number): ScreenPoint {
    const el = container.value
    const p = topo?.positions[layer]?.[index]
    if (!el || !p) return { x: 0, y: 0, visible: false }
    tmpVec.copy(p).project(camera)
    return {
      x: (tmpVec.x * 0.5 + 0.5) * el.clientWidth,
      y: (-tmpVec.y * 0.5 + 0.5) * el.clientHeight,
      visible: tmpVec.z < 1 && Math.abs(tmpVec.x) < 1.1 && Math.abs(tmpVec.y) < 1.1,
    }
  }

  // Static decoration
  scene.background = new THREE.Color(0x03050c)
  scene.fog = new THREE.FogExp2(0x03050c, 0.012)
  const starfield = (() => {
    const count = 1800
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const r = 60 + Math.random() * 80
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.cos(phi)
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return new THREE.Points(g, new THREE.PointsMaterial({ color: 0x6f86ff, size: 0.35, transparent: true, opacity: 0.7, fog: false }))
  })()
  scene.add(starfield)
  const grid = new THREE.PolarGridHelper(34, 24, 14, 96, 0x1b2a5a, 0x101a3a)
  grid.position.y = -9
  scene.add(grid)

  onMounted(() => {
    const el = container.value
    if (!el) return
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    el.appendChild(renderer.domElement)
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'

    camera.position.copy(homeCamera)
    controls = new OrbitControls(camera, renderer.domElement)
    controls.target.copy(homeTarget)
    controls.enableDamping = true
    controls.autoRotate = true
    controls.autoRotateSpeed = 0.45
    controls.minDistance = 6
    controls.maxDistance = 80

    composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    bloom = new UnrealBloomPass(new THREE.Vector2(el.clientWidth || 1, el.clientHeight || 1), 0.85, 0.5, 0.3)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())

    observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    timer.connect(document)
    loop()
  })

  onBeforeUnmount(() => {
    cancelAnimationFrame(frameId)
    timer.dispose()
    observer?.disconnect()
    controls?.dispose()
    disposeTopology()
    starfield.geometry.dispose()
    ;(starfield.material as THREE.Material).dispose()
    grid.dispose()
    composer?.dispose()
    renderer?.dispose()
    renderer?.domElement.remove()
  })

  return { setTopology, update, project }
}
