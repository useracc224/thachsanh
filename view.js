// Draws the state in sim.js. Reads the game and its events, never changes them.
import * as THREE from 'three'
import { ENEMIES } from './data.js'
import { GROUND_GLSL, groundY } from './map.js'
import { ENEMY_PARTS, ITEM_PARTS, U, axeGeometry, boss, build, hero, ink, mesh, toon } from './models.js'
import { orbitDiscs } from './sim.js'

const TAU = Math.PI * 2
const o = new THREE.Object3D()
const color = new THREE.Color()
const rand = (a = 1, b = 0) => b + Math.random() * (a - b)
const ease = (t) => 1 - (1 - t) ** 3

// An instanced model plus its ink outline. begin(), add() per item, end().
class Crowd {
  constructor(scene, geo, cap, { anim = false, tint = false, shadow = true, line = true } = {}) {
    this.cap = cap
    this.main = new THREE.InstancedMesh(geo, toon({ anim }), cap)
    this.main.frustumCulled = false
    this.main.castShadow = shadow
    this.main.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    if (anim) {
      this.fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage)
      geo.setAttribute('iFx', this.fx)
    }
    if (tint) this.main.setColorAt(0, color.set('#fff'))
    scene.add(this.main)
    if (line) {
      this.line = new THREE.InstancedMesh(geo, ink({ anim }), cap)
      this.line.instanceMatrix = this.main.instanceMatrix
      this.line.frustumCulled = false
      scene.add(this.line)
    }
  }
  begin() { this.n = 0 }
  add(phase = 0, flash = 0, elite = 0, tint) {
    if (this.n >= this.cap) return
    o.updateMatrix()
    this.main.setMatrixAt(this.n, o.matrix)
    if (this.fx) this.fx.setXYZ(this.n, phase, flash, elite)
    if (tint) this.main.setColorAt(this.n, tint)
    this.n++
  }
  end() {
    this.main.count = this.n
    if (this.line) this.line.count = this.n
    this.main.instanceMatrix.needsUpdate = true
    if (this.fx) this.fx.needsUpdate = true
    if (this.main.instanceColor) this.main.instanceColor.needsUpdate = true
  }
}

// Ground-hugging effects: one quad bent to the terrain, one shader, several looks.
const DECAL = { ring: 0, slash: 1, circle: 2, line: 3, crack: 4, aura: 5 }
const decalGeometry = new THREE.PlaneGeometry(2, 2, 28, 28).rotateX(-Math.PI / 2)
function decalMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      mode: { value: 0 }, t: { value: 0 }, tint: { value: new THREE.Color() }, lift: { value: 0.1 },
      arc: { value: TAU }, dir: { value: 1 }, ratio: { value: 1 }, uTime: U.uTime,
    },
    vertexShader: `${GROUND_GLSL} uniform float lift; varying vec2 q;
      void main(){ q=position.xz; vec4 w=modelMatrix*vec4(position,1.); w.y=groundY(w.xz)+lift; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform int mode; uniform float t,arc,dir,ratio,uTime; uniform vec3 tint; varying vec2 q;
      float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      void main(){
        float r=length(q),a=atan(q.x,q.y),k=0.; vec3 c=tint;
        if(mode==0){
          float e=1.-pow(1.-t,2.), edge=e*.97;
          k=smoothstep(edge-.2,edge-.02,r)*step(r,edge)+.55*smoothstep(.05,.0,abs(r-edge*.72))+.35*smoothstep(.04,.0,abs(r-edge*.5));
          k*=1.-t*t; c*=1.+step(edge-.06,r)*1.3;
        }else if(mode==1){
          float along=dir*a/arc+.5, head=min(1.,t*1.7);
          float trail=smoothstep(head-.75,head,along)*step(along,head)*step(0.,along);
          float blade=smoothstep(.42,.75,r)*smoothstep(1.,.93,r);
          k=trail*blade*(1.-smoothstep(.55,1.,t)); c*=1.+smoothstep(.82,.95,r)*1.6;
        }else if(mode==2){
          k=step(r,1.)*(.22+.35*step(r,t))+smoothstep(.95,.97,r)*step(r,1.)*.9; k*=.8+.2*sin(uTime*22.);
        }else if(mode==3){
          vec2 p=vec2(q.x,q.y*.5+.5); float side=step(abs(p.x),1.);
          k=side*(.2+.35*step(p.y,t)+.8*smoothstep(.88,.93,abs(p.x)));
          float chev=fract(p.y*ratio-abs(p.x)*.5-uTime*2.); k+=side*step(.72,chev)*.35;
        }else if(mode==4){
          float s=a/6.2832*9., i=floor(s+.5), f=(s-i)/9.*6.2832*r;
          float zig=(hash(vec2(i,floor(r*9.)))-.5)*.13*r;
          float limb=smoothstep(.05*(1.1-r),.0,abs(f+zig));
          float grow=step(r,min(1.,t*5.)*(.65+.35*hash(vec2(i,3.))));
          k=limb*grow*(1.-smoothstep(.45,1.,t)); c*=1.+2.*(1.-r);
        }else{
          k=smoothstep(.09,.0,abs(r-.86))*.7+step(r,.86)*.07; k*=.85+.15*sin(uTime*3.);
        }
        if(k<.01)discard; gl_FragColor=vec4(c,min(1.,k));
      }`,
  })
}

const NUMBER_CAP = 700
const GLYPHS = '0123456789+!'
function numberMesh() {
  const c = document.createElement('canvas')
  c.width = 72 * GLYPHS.length; c.height = 96
  const x = c.getContext('2d')
  x.font = '900 82px "Nunito Variable", sans-serif'
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'
  ;[...GLYPHS].forEach((g, i) => {
    x.strokeStyle = '#000'; x.lineWidth = 20; x.strokeText(g, i * 72 + 36, 50)
    x.fillStyle = '#fff'; x.fillText(g, i * 72 + 36, 50)
  })
  const map = new THREE.CanvasTexture(c)
  const geo = new THREE.InstancedBufferGeometry()
  const plane = new THREE.PlaneGeometry(0.75, 1)
  geo.index = plane.index
  geo.attributes.position = plane.attributes.position
  geo.attributes.uv = plane.attributes.uv
  const at = new THREE.InstancedBufferAttribute(new Float32Array(NUMBER_CAP * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const look = new THREE.InstancedBufferAttribute(new Float32Array(NUMBER_CAP * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(NUMBER_CAP * 3), 3).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('at', at); geo.setAttribute('look', look); geo.setAttribute('tint', tint)
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: map } },
    vertexShader: `attribute vec4 at,look; attribute vec3 tint; varying vec2 vUv; varying vec4 vC;
      void main(){ vUv=vec2((uv.x+look.x)/${GLYPHS.length}.,uv.y); vC=vec4(tint,look.w);
        vec4 mv=viewMatrix*vec4(at.xyz,1.); mv.xy+=vec2(position.x+look.y,position.y)*look.z*max(.6,-mv.z*.075); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vC;
      void main(){ vec4 s=texture2D(map,vUv); if(s.a<.05)discard; gl_FragColor=vec4(mix(vec3(.03,.01,.015),vC.rgb,smoothstep(.35,.75,s.r)),s.a*vC.a); }`,
  }))
  m.frustumCulled = false
  m.renderOrder = 10
  return { mesh: m, geo, at, look, tint }
}

function boltGeometry() {
  const pos = [], points = []
  for (let i = 0; i <= 9; i++) points.push([i ? rand(1.5, -1.5) * Math.min(1, i / 4) : 0, i * 1.8, i ? rand(1.5, -1.5) * Math.min(1, i / 4) : 0])
  const ribbon = (list, w) => {
    for (let i = 1; i < list.length; i++) for (const [ux, uz] of [[1, 0], [0, 1]]) {
      const [a, b] = [list[i - 1], list[i]]
      const quad = [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]
      for (const [p, s] of quad) pos.push(p[0] + ux * s * w, p[1], p[2] + uz * s * w)
    }
  }
  ribbon(points, 0.13)
  for (const i of [3, 5]) {
    const [x, y, z] = points[i], a = rand(TAU)
    ribbon([[x, y, z], [x + Math.cos(a) * 1.2, y - 1.1, z + Math.sin(a) * 1.2], [x + Math.cos(a) * 1.7, y - 2.4, z + Math.sin(a) * 1.7]], 0.06)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  return geo
}

const GEM_TINTS = [[1, '#39d98a', 1.2], [3, '#37a8ff', 1.35], [10, '#ffb02e', 1.4], [Infinity, '#ff4f8b', 1.5]]
  .map(([max, hex, k]) => [max, new THREE.Color(hex).multiplyScalar(k)])
const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k)
const TONE = {
  gold: hdr('#ffc043', 1.7), fire: hdr('#ff7a22', 2.2), hot: hdr('#ffe08a', 2.4), smoke: new THREE.Color('#e9ddd0'), soot: new THREE.Color('#7c6a72'),
  jade: hdr('#43ffc4', 1.5), sky: hdr('#8fd4ff', 2.2), blood: hdr('#ff3b30', 1.4), dust: new THREE.Color('#d9c39a'), plum: hdr('#c55cf0', 1.6),
}
const DEATH_TONE = { quy: '#f0784a', matroi: '#7dffe4', cua: '#a9bac6', coc: '#8fd152', dabang: '#b98a5c', chan: '#4fb97b' }

export function createView(scene) {
  const crowds = Object.fromEntries(Object.keys(ENEMY_PARTS).map((k) => [k, new Crowd(scene, build(ENEMY_PARTS[k]()), ENEMIES[k].boss ? 6 : 330, { anim: true })]))
  const items = Object.fromEntries(Object.entries({ arrow: 220, rocket: 60, spit: 90, fire: 160, drum: 16, gem: 360, rice: 24, magnet: 12, chest: 12 })
    .map(([k, cap]) => [k, new Crowd(scene, build(ITEM_PARTS[k]()), cap, { tint: k === 'gem', shadow: !['spit', 'fire', 'gem'].includes(k) })]))

  const puffGeometry = build([[new THREE.IcosahedronGeometry(0.5, 2), '#ffffff']])
  const puffs = new Crowd(scene, puffGeometry, 460, { tint: true, shadow: false, line: false })
  const sparkMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial(), 520)
  sparkMesh.frustumCulled = false
  sparkMesh.setColorAt(0, color.set('#fff'))
  scene.add(sparkMesh)
  const puffList = [], sparkList = [], numbers = [], corpses = [], decals = [], bolts = [], zoneDecals = new Map()

  const h = hero()
  scene.add(h.root)
  const ghostAxe = new THREE.Group()
  const blade = mesh(axeGeometry())
  blade.rotation.set(Math.PI / 2, 0, 0)
  ghostAxe.add(blade)
  ghostAxe.visible = false
  scene.add(ghostAxe)

  const giant = boss()
  giant.root.visible = false
  scene.add(giant.root)
  for (const seg of giant.tail) { seg.visible = false; scene.add(seg) }
  const trail = []

  const text = numberMesh()
  scene.add(text.mesh)

  const decalPool = []
  function decal(kind, x, z, size, tint, life, extra = {}) {
    let m = decalPool.pop()
    if (!m) {
      m = new THREE.Mesh(decalGeometry, decalMaterial())
      m.frustumCulled = false
      scene.add(m)
    }
    const u = m.material.uniforms
    u.mode.value = DECAL[kind]
    u.tint.value.copy(tint)
    u.t.value = 0
    u.lift.value = extra.lift ?? 0.1
    u.arc.value = extra.arc ?? TAU
    u.dir.value = extra.dir ?? 1
    u.ratio.value = (extra.length ?? 1) / 2.5
    m.position.set(x, 0, z)
    m.rotation.y = extra.a ?? 0
    m.scale.set(size, 1, extra.length ? extra.length / 2 : size)
    m.visible = true
    const d = { m, life, age: 0, follow: extra.follow }
    if (life) decals.push(d)
    return d
  }
  const release = (d) => { d.m.visible = false; decalPool.push(d.m) }

  function puff(x, y, z, size, tone, end = tone, life = 0.5, speed = 1.5, up = 1) {
    if (puffList.length >= 450) return
    const a = rand(TAU), v = rand(speed)
    puffList.push({ x, y, z, vx: Math.cos(a) * v, vy: rand(up), vz: Math.sin(a) * v, size: size * rand(1.25, 0.7), tone, end, age: 0, life: life * rand(1.2, 0.8), spin: rand(6) })
  }
  function spark(x, y, z, tone, speed = 7, size = 0.3, life = 0.4) {
    if (sparkList.length >= 510) return
    const a = rand(TAU), v = rand(speed, speed * 0.4)
    sparkList.push({ x, y, z, vx: Math.cos(a) * v, vy: rand(speed * 0.9, 1), vz: Math.sin(a) * v, size, tone, age: 0, life: life * rand(1.3, 0.7) })
  }
  const many = (n, run) => { for (let i = 0; i < n; i++) run(i) }

  const view = { shake: 0, hero: h, dusk: 0 }
  let swing = null, runPhase = 0, lean = 0, bossDying = 0, slam = 0, lastFace = 0
  const aura = decal('aura', 0, 0, 0.95, hdr('#ffd36a', 1.2), 0)

  view.reset = () => {
    for (const list of [puffList, sparkList, numbers, corpses, trail]) list.length = 0
    for (const d of decals.splice(0)) release(d)
    for (const d of zoneDecals.values()) release(d)
    zoneDecals.clear()
    giant.root.visible = false
    for (const seg of giant.tail) seg.visible = false
    swing = null; bossDying = 0; view.dusk = 0; view.shake = 0
    ghostAxe.visible = false
  }

  view.handle = (e, g) => {
    const p = g.player, y = e.x === undefined ? 0 : groundY(e.x, e.z)
    const shake = (k) => { view.shake = Math.min(1, view.shake + k) }
    switch (e.type) {
      case 'hit': {
        const size = e.crit ? 0.62 : 0.4
        if (numbers.length < 170) numbers.push({ text: String(e.amount) + (e.crit ? '!' : ''), x: e.x + rand(0.4, -0.4), y: y + e.h, z: e.z + rand(0.4, -0.4), vx: rand(1.2, -1.2), age: 0, size, tone: e.crit ? '#ff5a35' : e.amount > 60 ? '#ffc93c' : '#ffffff' })
        if (e.source !== 'trong' || Math.random() < 0.4) many(e.crit ? 5 : 2, () => spark(e.x, y + e.h * 0.5, e.z, TONE.hot, 6, 0.24, 0.28))
        break
      }
      case 'death': {
        const q = e.e, tone = color.clone().set(DEATH_TONE[q.kind])
        const ey = groundY(q.x, q.z)
        if (q.kind === 'chan') { bossDying = 0.001; shake(1); break }
        const n = q.elite || q.base.boss ? 22 : 4
        many(n, () => puff(q.x, ey + q.r, q.z, q.r * (n > 4 ? 1.6 : 1.1), tone, TONE.smoke, 0.45, n > 4 ? 6 : 2.4, 2))
        const k = Math.hypot(e.kx, e.kz) || 1
        if (corpses.length < 60) corpses.push({ kind: q.kind, x: q.x, y: ey, z: q.z, vx: (e.kx / k) * 6, vy: rand(8, 5), vz: (e.kz / k) * 6, face: q.face, spin: rand(14, 7), age: 0, scale: q.elite ? 1.8 : 1, elite: q.elite })
        if (n > 4) { shake(0.5); decal('ring', q.x, q.z, 5, TONE.gold, 0.6) }
        break
      }
      case 'swing':
        swing = { ...e, t: 0 }
        decal('slash', p.x, p.z, e.size, hdr('#ffdf9a', 1.3), 0.32, { a: e.a, arc: e.arc, dir: e.dir, lift: 0.95, follow: true })
        break
      case 'crack': decal('crack', e.x, e.z, e.size, TONE.gold, 0.9); shake(0.12); many(10, () => puff(e.x + rand(3, -3), y + 0.2, e.z + rand(3, -3), 0.7, TONE.dust, TONE.dust, 0.5, 2, 2)); break
      case 'wave': decal('ring', e.x, e.z, e.size, e.evolved ? TONE.jade : TONE.sky, 0.5, { lift: 0.35 }); break
      case 'boom': {
        if (e.source !== 'phao') break
        const k = e.size / 2.5
        many(Math.round(9 * k), () => puff(e.x + rand(k, -k), y + rand(1, 0.2), e.z + rand(k, -k), 1.7 * k, Math.random() < 0.45 ? TONE.hot : TONE.fire, TONE.soot, 0.55, 5 * k, 3))
        many(7, () => spark(e.x, y + 0.6, e.z, [TONE.hot, TONE.blood, TONE.jade][(Math.random() * 3) | 0], 13, 0.4, 0.55))
        decal('ring', e.x, e.z, e.size * 1.15, TONE.fire, 0.35)
        shake(0.1 * k)
        break
      }
      case 'launch': many(3, () => puff(e.x, y + 1.6, e.z, 0.5, TONE.smoke, TONE.smoke, 0.4, 1.5, 1)); break
      case 'bolt': {
        const m = bolts.find((b) => b.age >= b.life) ?? (() => {
          const b = { mesh: new THREE.Mesh(boltGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false })), life: 0.24, age: 1 }
          b.mesh.material.color.copy(hdr('#cfe4ff', 3.2))
          b.mesh.frustumCulled = false
          scene.add(b.mesh)
          bolts.push(b)
          return b
        })()
        m.age = 0
        m.mesh.position.set(e.x, y, e.z)
        m.mesh.rotation.y = rand(TAU)
        decal('ring', e.x, e.z, 2, TONE.sky, 0.3)
        many(5, () => spark(e.x, y + 0.3, e.z, TONE.sky, 9, 0.28, 0.35))
        break
      }
      case 'dash': many(9, () => puff(p.x, groundY(p.x, p.z) + 0.3, p.z, 0.75, TONE.dust, TONE.smoke, 0.45, 2.4, 1.2)); break
      case 'hurt': shake(0.4); many(8, () => spark(p.x, groundY(p.x, p.z) + 1.2, p.z, TONE.blood, 8, 0.3)); break
      case 'slam':
        slam = 0.35
        shake(0.85)
        decal('ring', e.x, e.z, e.size * 1.1, TONE.blood, 0.55); decal('crack', e.x, e.z, e.size, TONE.fire, 1.1)
        many(34, () => { const a = rand(TAU), r = rand(e.size, 1); puff(e.x + Math.cos(a) * r, y + 0.3, e.z + Math.sin(a) * r, 1.5, TONE.dust, TONE.smoke, 0.7, 2, 5) })
        break
      case 'charge': shake(0.3); break
      case 'spit': many(3, () => puff(e.x, y + 1.4, e.z, 0.5, TONE.plum, TONE.smoke, 0.3, 2, 1)); break
      case 'arrive': if (e.kind === 'chan') shake(0.9); break
      case 'chosen':
        decal('ring', p.x, p.z, 4.5, e.card.kind === 'evo' ? TONE.blood : TONE.gold, 0.7)
        many(e.card.kind === 'evo' ? 40 : 16, () => spark(p.x, groundY(p.x, p.z) + 0.8, p.z, e.card.kind === 'evo' ? TONE.fire : TONE.gold, 11, 0.4, 0.7))
        break
      case 'rice': case 'magnet': case 'chest':
        decal('ring', e.x, e.z, 3, e.type === 'rice' ? TONE.jade : TONE.gold, 0.5)
        many(16, () => spark(e.x, y + 0.6, e.z, e.type === 'rice' ? TONE.jade : TONE.gold, 9, 0.36, 0.6))
    }
  }

  function drawHero(g, dt, time) {
    const p = g.player, speed = Math.hypot(p.vx, p.vz), k = Math.min(1, speed / 6)
    const y = groundY(p.x, p.z)
    runPhase += dt * (3 + speed * 1.75)
    let turn = p.face - h.root.rotation.y
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    h.root.rotation.y += turn * (1 - Math.exp(-dt * 16))
    lean += ((lastFace === p.face ? 0 : turn) * 0.35 - lean) * Math.min(1, dt * 8)
    lastFace = p.face
    const s = Math.sin(runPhase), dashing = p.dash > 0
    h.root.position.set(p.x, y + Math.abs(Math.cos(runPhase)) * 0.12 * k, p.z)
    h.body.rotation.set(dashing ? 0.75 : 0.2 * k, 0, -THREE.MathUtils.clamp(lean, -0.35, 0.35))
    h.body.scale.y = 1 + Math.sin(time * 3) * 0.012 * (1 - k)
    h.legL.rotation.x = s * 1.05 * k
    h.legR.rotation.x = -s * 1.05 * k
    h.armL.rotation.set(-s * 0.95 * k, 0, -0.18)
    h.armR.rotation.set(s * 0.55 * k - 0.25, 0, 0.2)
    h.head.rotation.x = -0.12 * k
    const blink = p.inv > 0 && g.state === 'play' && p.inv > 0.36 && p.inv < 0.43
    h.root.visible = !blink
    if (g.state === 'over') {
      h.body.rotation.x = -Math.PI / 2 * ease(Math.min(1, view.fall = (view.fall ?? 0) + dt * 2))
      h.root.visible = true
    } else view.fall = 0
    if (swing) {
      swing.t += dt / 0.26
      if (swing.t >= 1) { swing = null; ghostAxe.visible = false } else {
        const u = ease(Math.min(1, swing.t * 1.25))
        const a = swing.a + swing.dir * (u - 0.5) * swing.arc
        ghostAxe.visible = true
        ghostAxe.position.set(p.x, y + 0.95, p.z)
        ghostAxe.rotation.y = a
        const size = swing.size / 1.55
        blade.scale.setScalar(size * Math.min(1, (1 - swing.t) * 5))
        blade.rotation.z = swing.dir > 0 ? -Math.PI / 2 : Math.PI / 2
        blade.position.z = size * 0.32
        h.armR.rotation.set(-1.5, 0, 0.9 - u * 1.8)
      }
    }
    h.axe.visible = !swing
    aura.m.position.set(p.x, 0, p.z)
    aura.m.visible = g.state !== 'over'
    U.uPlayer.value.set(p.x, y + 1, p.z)
  }

  function drawBoss(g, dt, time) {
    const e = g.boss?.kind === 'chan' ? g.boss : null
    if (bossDying) {
      bossDying += dt
      const u = Math.min(1, bossDying / 2.2), { x, z } = giant.root.position
      giant.root.rotation.z = Math.sin(bossDying * 34) * 0.06 * (1 - u)
      giant.root.scale.setScalar(Math.max(0.001, 1 - u ** 4))
      giant.tail.forEach((seg, i) => seg.scale.setScalar(Math.max(0.001, 1 - Math.min(1, u * 1.6 + i * 0.03) ** 3)))
      if (u < 1 && Math.random() < dt * 40) many(3, () => puff(x + rand(2.5, -2.5), groundY(x, z) + rand(5, 0.5), z + rand(2.5, -2.5), 1.8, Math.random() < 0.5 ? TONE.hot : TONE.jade, TONE.smoke, 0.6, 3, 4))
      return
    }
    giant.root.visible = Boolean(e)
    if (!e) return
    const y = groundY(e.x, e.z), rise = ease(Math.min(1, e.born / 1.4))
    giant.root.position.set(e.x, y - (1 - rise) * 6, e.z)
    giant.root.rotation.set(0, e.face, 0)
    giant.root.scale.setScalar(1)
    const slither = Math.sin(time * 3)
    let armL = [-0.35 + slither * 0.18, 0, -0.35], armR = [-0.35 - slither * 0.18, 0, 0.35], jaw = 0.12 + Math.max(0, slither) * 0.12, tilt = 0
    if (e.ai === 'slam') { const u = Math.min(1, (1.15 - e.aiT) * 1.6); armL = [-2.9 * u, 0, -0.25]; armR = [-2.9 * u, 0, 0.25]; tilt = -0.2 * u; jaw = 0.6 }
    else if (slam > 0) { armL = [-0.9, 0, -0.1]; armR = [-0.9, 0, 0.1]; tilt = 0.45 }
    else if (e.ai === 'aim') { tilt = -0.28; armL = [0.6, 0, -0.7]; armR = [0.6, 0, 0.7] }
    else if (e.ai === 'charge') { tilt = 0.55; armL = [-1.5, 0, -0.6]; armR = [-1.5, 0, 0.6]; jaw = 0.7 }
    else if (e.ai === 'spit') { jaw = 0.85; tilt = 0.12 }
    slam -= dt
    const k = 1 - Math.exp(-dt * 13)
    const ease3 = (r, [x, ry, z]) => { r.x += (x - r.x) * k; r.y += (ry - r.y) * k; r.z += (z - r.z) * k }
    ease3(giant.armL.rotation, armL)
    ease3(giant.armR.rotation, armR)
    giant.jaw.rotation.x += (jaw - giant.jaw.rotation.x) * k
    giant.torso.rotation.x += (tilt - giant.torso.rotation.x) * k
    giant.torso.rotation.z = slither * 0.05
    const lift = giant.torso.rotation.x
    giant.head.position.set(0, 3.7 - Math.abs(lift) * 0.6, 0.25 + lift * 3.2)
    giant.head.rotation.set(lift * 0.3, Math.sin(time * 1.7) * 0.12, -slither * 0.06)
    const s = Math.cos(lift)
    for (const arm of [giant.armL, giant.armR]) arm.position.set(Math.sign(arm.position.x) * 1.6, 3.1 * s, lift * 2.6)
    // Tail follows where the body has been.
    const last = trail[0]
    if (!last || Math.hypot(last.x - e.x, last.z - e.z) > 0.25) { trail.unshift({ x: e.x, z: e.z }); trail.length = Math.min(trail.length, 60) }
    let px = e.x, pz = e.z, want = 1.1, i = 0, run = 0
    for (const seg of giant.tail) {
      while (i < trail.length && run + Math.hypot(trail[i].x - px, trail[i].z - pz) < want) { run += Math.hypot(trail[i].x - px, trail[i].z - pz); px = trail[i].x; pz = trail[i].z; i++ }
      let tx, tz
      if (i < trail.length) {
        const d = Math.hypot(trail[i].x - px, trail[i].z - pz) || 1, u = (want - run) / d
        tx = px + (trail[i].x - px) * u; tz = pz + (trail[i].z - pz) * u
      } else { const back = want - run; tx = px - Math.sin(e.face) * back; tz = pz - Math.cos(e.face) * back }
      const sway = Math.sin(time * 4 - want * 0.8) * 0.28
      seg.visible = true
      seg.scale.setScalar(rise || 0.001)
      seg.position.set(tx + Math.cos(e.face) * sway, groundY(tx, tz) - 0.1, tz - Math.sin(e.face) * sway)
      seg.rotation.y = e.face
      want += 0.92
    }
    if (e.ai === 'charge') many(2, () => puff(e.x + rand(2, -2), y + 0.3, e.z + rand(2, -2), 1.3, TONE.dust, TONE.smoke, 0.6, 2, 2))
  }

  view.draw = (g, dt, time) => {
    U.uTime.value = time
    drawHero(g, dt, time)
    drawBoss(g, dt, time)

    for (const k in crowds) crowds[k].begin()
    for (const e of g.enemies) {
      const crowd = crowds[e.kind]
      if (!crowd) continue
      const grow = ease(Math.min(1, e.born * 2.5)), size = grow * (e.elite ? 1.8 : 1) * (e.flash > 0 ? 1.1 : 1)
      const hop = e.kind === 'coc' ? Math.abs(Math.sin(e.phase * 0.5)) * 0.55 : e.kind === 'matroi' ? 0.45 + Math.sin(e.phase * 0.6) * 0.2
        : e.kind === 'dabang' ? 1.1 + Math.sin(e.phase * 0.7) * 0.25 : Math.abs(Math.sin(e.phase)) * 0.12
      o.position.set(e.x, groundY(e.x, e.z) + hop, e.z)
      const dive = e.kind === 'dabang' ? (e.ai === 'charge' ? 0.4 : e.ai === 'aim' ? -0.35 : 0) : 0
      o.rotation.set(dive, e.kind === 'cua' ? e.face + Math.sin(e.phase * 0.25) * 0.35 : e.face, e.kind === 'quy' ? Math.sin(e.phase) * 0.1 : 0)
      const squash = e.kind === 'coc' ? 1 + Math.cos(e.phase) * 0.1 : 1
      o.scale.set(size / squash, size * squash, size / squash)
      crowd.add(e.phase, e.flash > 0 ? 1 : 0, e.elite || e.base.boss ? 1 : e.slow > 0 ? 0.3 : 0)
    }
    for (const c of corpses) {
      c.age += dt
      c.vy -= 24 * dt
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt
      const u = c.age / 0.55
      if (u >= 1) { c.dead = true; continue }
      o.position.set(c.x, c.y + 0.5, c.z)
      o.rotation.set(-c.age * c.spin, c.face, 0)
      o.scale.setScalar(c.scale * (1 - u ** 3))
      crowds[c.kind]?.add(0, u < 0.25 ? 1 : 0, 0)
    }
    for (const k in crowds) crowds[k].end()

    for (const k in items) items[k].begin()
    for (const s of g.shots) {
      const u = s.t / s.life
      let y = groundY(s.x, s.z) + 1, pitch = 0
      let face = Math.atan2(s.vx, s.vz)
      if (s.kind === 'rocket') {
        const top = s.small ? 2.4 : 6.5
        y = groundY(s.x, s.z) + (s.small ? 0.3 : 1.5) * (1 - u) + 4 * top * u * (1 - u)
        face = Math.atan2(s.x1 - s.x0, s.z1 - s.z0)
        const run = Math.hypot(s.x1 - s.x0, s.z1 - s.z0) || 1
        pitch = -Math.atan2(4 * top * (1 - 2 * u), run)
        if (Math.random() < dt * 60) puff(s.x, y, s.z, 0.42, TONE.hot, TONE.smoke, 0.35, 0.6, 0.2)
      } else if (s.kind === 'fire' && Math.random() < dt * 14) spark(s.x, y, s.z, TONE.fire, 2, 0.25, 0.4)
      o.position.set(s.x, y, s.z)
      o.rotation.set(pitch, face, 0, 'YXZ')
      o.scale.setScalar(s.small ? 0.65 : 1)
      items[s.kind].add()
      o.rotation.order = 'XYZ'
    }
    for (const d of orbitDiscs(g)) {
      o.position.set(d.x, groundY(d.x, d.z) + 0.85, d.z)
      o.rotation.set(0.25, time * 9, 0)
      o.scale.setScalar(1)
      items.drum.add()
    }
    for (const gem of g.gems) {
      o.position.set(gem.x, groundY(gem.x, gem.z) + 0.5 + Math.sin(time * 3 + gem.phase) * 0.12, gem.z)
      o.rotation.set(0, time * 2 + gem.phase, 0)
      o.scale.setScalar(gem.value > 9 ? 1.7 : gem.value > 2 ? 1.25 : 1)
      items.gem.add(0, 0, 0, GEM_TINTS.find(([max]) => gem.value <= max)[1])
    }
    for (const d of g.drops) {
      o.position.set(d.x, groundY(d.x, d.z) + 0.1 + Math.abs(Math.sin(time * 2.6)) * 0.25, d.z)
      o.rotation.set(0, d.kind === 'chest' ? Math.sin(time * 5) * 0.12 : time * 1.4, 0)
      o.scale.setScalar(1.15)
      items[d.kind].add()
      if (Math.random() < dt * 5) spark(d.x + rand(0.8, -0.8), groundY(d.x, d.z) + 0.4, d.z + rand(0.8, -0.8), TONE.gold, 1.6, 0.18, 0.8)
    }
    for (const k in items) items[k].end()

    puffs.begin()
    for (const f of puffList) {
      f.age += dt
      const u = f.age / f.life
      if (u >= 1) { f.dead = true; continue }
      const slow = Math.exp(-dt * 3)
      f.vx *= slow; f.vz *= slow
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt
      o.position.set(f.x, f.y, f.z)
      o.rotation.set(f.spin, f.spin + f.age, 0)
      o.scale.setScalar(f.size * (u < 0.2 ? 0.4 + u * 3 : 1 - ((u - 0.2) / 0.8) ** 2))
      puffs.add(0, 0, 0, color.lerpColors(f.tone, f.end, Math.min(1, u * 1.7)))
    }
    puffs.end()
    let n = 0
    for (const f of sparkList) {
      f.age += dt
      const u = f.age / f.life
      if (u >= 1) { f.dead = true; continue }
      f.vy -= 16 * dt
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt
      o.position.set(f.x, f.y, f.z)
      o.lookAt(f.x + f.vx, f.y + f.vy, f.z + f.vz)
      const s = f.size * (1 - u)
      o.scale.set(s * 0.45, s * 0.45, s * 1.9)
      o.updateMatrix()
      sparkMesh.setMatrixAt(n, o.matrix)
      sparkMesh.setColorAt(n++, f.tone)
    }
    sparkMesh.count = n
    sparkMesh.instanceMatrix.needsUpdate = true
    sparkMesh.instanceColor.needsUpdate = true

    for (const d of decals) {
      d.age += dt
      d.m.material.uniforms.t.value = Math.min(1, d.age / d.life)
      if (d.follow) d.m.position.set(g.player.x, 0, g.player.z)
      if (d.age >= d.life) { d.dead = true; release(d) }
    }
    for (const zone of g.zones) {
      let d = zoneDecals.get(zone)
      if (!d) {
        d = zone.kind === 'circle' ? decal('circle', zone.x, zone.z, zone.r, TONE.blood, 0)
          : decal('line', zone.x + Math.sin(zone.a) * zone.length / 2, zone.z + Math.cos(zone.a) * zone.length / 2, zone.r, TONE.blood, 0, { a: zone.a, length: zone.length })
        zoneDecals.set(zone, d)
      }
      d.m.material.uniforms.t.value = 1 - zone.t / zone.max
    }
    for (const [zone, d] of zoneDecals) if (!g.zones.includes(zone)) { release(d); zoneDecals.delete(zone) }

    for (const b of bolts) {
      b.age += dt
      b.mesh.visible = b.age < b.life
      const k = 1 - b.age / b.life
      b.mesh.scale.set(k * 1.5, 1, k * 1.5)
    }

    let glyphs = 0
    for (const v of numbers) {
      v.age += dt
      const u = v.age / 0.7
      if (u >= 1) { v.dead = true; continue }
      v.x += v.vx * dt
      const pop = u < 0.15 ? 0.6 + u * 5 : 1.35 - Math.min(0.35, (u - 0.15) * 2)
      color.set(v.tone)
      for (let i = 0; i < v.text.length && glyphs < NUMBER_CAP; i++, glyphs++) {
        text.at.setXYZW(glyphs, v.x, v.y + ease(u) * 1.3, v.z, 0)
        text.look.setXYZW(glyphs, GLYPHS.indexOf(v.text[i]), (i - (v.text.length - 1) / 2) * 0.6, v.size * pop, 1 - Math.max(0, u - 0.7) / 0.3)
        text.tint.setXYZ(glyphs, color.r, color.g, color.b)
      }
    }
    text.geo.instanceCount = glyphs
    for (const k of ['at', 'look', 'tint']) text[k].needsUpdate = true

    for (const list of [puffList, sparkList, numbers, corpses, decals]) {
      let m = 0
      for (const v of list) if (!v.dead) list[m++] = v
      list.length = m
    }
    view.shake = Math.max(0, view.shake - dt * 1.9)
    const wantDusk = g.t >= 300 && g.state !== 'win' ? 1 : 0
    view.dusk += THREE.MathUtils.clamp(wantDusk - view.dusk, -dt * 0.4, dt * 0.4)
  }
  return view
}
