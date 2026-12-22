// Draws the state in sim.js. Reads the game and its events, never changes them.
import * as THREE from 'three'
import { STORY_FOES, STORY_ITEMS, STORY_TONE } from './bestiary.js'
import { CHARACTERS, ENEMIES, MID_BOSSES } from './data.js'
import { GROUND_GLSL, groundY } from './map.js'
import { ENEMY_PARTS, ITEM_PARTS, U, axeGeometry, boss, build, hero, ink, mesh, spikeGeometry, staffGeometry, toon } from './models.js'
import { dragonPath, flying, orbitDiscs, riding } from './sim.js'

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
    this.main.visible = this.n > 0
    if (this.line) { this.line.count = this.n; this.line.visible = this.n > 0 }
    if (!this.n) return
    this.main.instanceMatrix.needsUpdate = true
    if (this.fx) this.fx.needsUpdate = true
    if (this.main.instanceColor) this.main.instanceColor.needsUpdate = true
  }
}

// Ground-hugging effects: one quad bent to the terrain, one shader, several looks.
const DECAL = { ring: 0, slash: 1, circle: 2, line: 3, crack: 4, aura: 5, rift: 6, ember: 7 }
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
        }else if(mode==6){
          float y=q.y*.5+.5, cell=floor(y*14.), f=fract(y*14.);
          float zig=mix(hash(vec2(cell,2.)),hash(vec2(cell+1.,2.)),f)-.5;
          float d=abs(q.x-zig*.7), open=step(y,min(1.,t*7.))*smoothstep(1.,.85,y);
          float core=smoothstep(.2,.05,d), side=smoothstep(.75,.1,d)*.4*step(.35,hash(vec2(cell,floor(q.x*5.))));
          k=(core+side)*open*(1.-smoothstep(.4,1.,t)); c=mix(c,vec3(3.,2.6,1.5),core);
        }else if(mode==7){
          float n=hash(floor(q*5.+vec2(0.,-uTime*2.)))*.5+.5*sin(uTime*9.+q.x*7.+q.y*5.);
          k=smoothstep(1.,.35,r+n*.18)*(.55+.35*n)*smoothstep(0.,.08,t)*(1.-smoothstep(.7,1.,t)); c=mix(c,vec3(2.6,1.7,.5),smoothstep(.6,.1,r));
        }else{
          k=smoothstep(.09,.0,abs(r-.86))*.7+step(r,.86)*.07; k*=.85+.15*sin(uTime*3.);
        }
        if(k<.01)discard; gl_FragColor=vec4(c,min(1.,k));
      }`,
  })
}

// A tube of light round the hero: a slow swirl while the skill is ready, a burst when it is used.
function beam(height, burst) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, height, 32, 1, true).translate(0, height / 2, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, k: { value: 0 }, tint: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime,k; uniform vec3 tint; varying vec2 q;
      void main(){
        float a=q.x*6.2832, up=clamp(1.-q.y,0.,1.);
        ${burst
    ? 'float s=.4+.35*sin(a*7.+uTime*9.)+.25*sin(a*13.-uTime*14.+q.y*4.); float l=max(0.,s)*up*up;'
    : 'float s=smoothstep(.45,1.,sin(a*3.+q.y*7.-uTime*5.)); float l=s*up*sqrt(up)*.75+smoothstep(.12,0.,q.y)*.35;'}
        gl_FragColor=vec4(tint*l*k,1.);
      }`,
  }))
  m.frustumCulled = false
  m.visible = false
  m.renderOrder = 7
  return m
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
const DEATH_TONE = { quy: '#f0784a', matroi: '#7dffe4', cua: '#a9bac6', coc: '#8fd152', dabang: '#b98a5c', chan: '#4fb97b', lon: '#96624a', bo: '#ff8a1f', rom: '#f0cf6e', mo: '#7c4aa8', ho: '#ffd9e6', ...STORY_TONE }
// What a boss's blow throws up when it lands.
const STRIKE = { ho: TONE.plum, di: TONE.plum, cui: TONE.plum, thuy: TONE.sky, ngu: TONE.sky, ran: TONE.sky, sua: TONE.sky, moc: TONE.jade, an: TONE.fire, ga: TONE.gold }

const SKILL_TONE = { sanh: hdr('#ffb52e', 1), giong: hdr('#ff5a1f', 1.25), tam: hdr('#ffe23a', 1), son: hdr('#8fe05a', 1.1), long: hdr('#4fd8ff', 1.15), tiem: hdr('#ff6a5a', 1.15) }
const CAST_LIFE = { sanh: 0.55, giong: 0.7, tam: 0.45, son: 0.7, long: 0.8, tiem: 0.7 }

const MELON = new THREE.Color('#ffb0a0')
const SPARKLE = { fire: TONE.fire, fox: TONE.plum, water: TONE.sky, leaf: TONE.jade, web: TONE.plum, dragon: TONE.sky }
const HOVER = { doi: 0.7, sua: 0.55 }

export function createView(scene, camera) {
  // Built the first time a kind is needed; reset() asks for a run's kinds before it starts.
  const shapes = { ...ENEMY_PARTS, ...STORY_FOES }, crowds = {}
  const crowdOf = (k) => (shapes[k] ? crowds[k] ??= new Crowd(scene, build(shapes[k]()), ENEMIES[k].boss ? 6 : 330, { anim: true }) : null)
  const itemParts = { ...ITEM_PARTS, ...STORY_ITEMS }
  const items = Object.fromEntries(Object.entries({ dart: 90, web: 60, water: 160, leaf: 90, melon: 60, dragon: 14, coil: 90, peak: 160, arrow: 220, quarrel: 160, fish: 8, cake: 26, shield: 260, rocket: 60, spit: 90, fire: 160, fox: 90, drum: 16, gem: 360, rice: 24, magnet: 12, chest: 12 })
    .map(([k, cap]) => [k, new Crowd(scene, build(itemParts[k]()), cap, { tint: k === 'gem', shadow: !['spit', 'fire', 'fox', 'gem', 'web', 'water', 'leaf'].includes(k) })]))

  const puffGeometry = build([[new THREE.IcosahedronGeometry(0.5, 2), '#ffffff']])
  const puffs = new Crowd(scene, puffGeometry, 460, { tint: true, shadow: false, line: false })
  const sparkMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial(), 520)
  sparkMesh.frustumCulled = false
  sparkMesh.setColorAt(0, color.set('#fff'))
  scene.add(sparkMesh)
  const spikes = new Crowd(scene, spikeGeometry(), 90)
  // Star-shaped flash on every hit, always facing the camera.
  const star = new THREE.CircleGeometry(1, 16)
  for (let i = 1; i < star.attributes.position.count; i++) {
    const k = (i - 1) % 4 === 0 ? 1 : (i - 1) % 2 === 0 ? 0.55 : 0.2
    star.attributes.position.setXY(i, star.attributes.position.getX(i) * k, star.attributes.position.getY(i) * k)
  }
  const starMesh = new THREE.InstancedMesh(star, new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, fog: false }), 80)
  starMesh.frustumCulled = false
  starMesh.renderOrder = 9
  starMesh.setColorAt(0, color.set('#fff'))
  scene.add(starMesh)
  const peakList = [], fallList = [], wakes = new WeakMap()
  const spikeList = [], starList = [], fireDecals = new Map()
  const puffList = [], sparkList = [], numbers = [], corpses = [], decals = [], bolts = [], zoneDecals = new Map()

  const heroes = Object.fromEntries(Object.keys(CHARACTERS).map((k) => [k, hero(k)]))
  for (const k in heroes) { heroes[k].root.visible = false; scene.add(heroes[k].root) }
  let h = heroes.sanh
  // The weapon drawn full size while it strikes, in place of the one in hand.
  const ghost = (geometry) => {
    const group = new THREE.Group(), part = mesh(geometry)
    part.rotation.set(Math.PI / 2, 0, 0)
    group.add(part)
    group.visible = false
    scene.add(group)
    return [group, part]
  }
  const [ghostAxe, blade] = ghost(axeGeometry())
  const [ghostStaff, staff] = ghost(staffGeometry())

  const giant = boss()
  giant.root.visible = false
  scene.add(giant.root)
  for (const seg of giant.tail) { seg.visible = false; scene.add(seg) }
  const trail = []

  // One mesh per kind of ward or thing to find, made when first shown.
  const stands = {}
  const stand = (kind) => {
    if (!stands[kind]) { stands[kind] = mesh(itemParts[kind]()); scene.add(stands[kind]) }
    return stands[kind]
  }
  const beacon = beam(16, false)
  beacon.material.depthTest = false
  scene.add(beacon)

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

  const swirl = beam(2.9, false), burst = beam(8, true)
  swirl.material.depthTest = burst.material.depthTest = false // a crowd must not hide them
  scene.add(swirl, burst)

  // punch pulls the camera in for a moment; main.js reads it.
  const view = { shake: 0, mood: 0.4, freeze: 0, punch: 0 }
  // What the hero is acting out: 'ready', 'cast' or 'land', with t running 0 to 1 over life seconds.
  let act = null, burstAge = 1, burstPower = 1, glowing = 0, wasRiding = false
  let swing = null, thrust = null, runPhase = 0, lean = 0, bossDying = 0, slam = 0, lastFace = 0
  const aura = decal('aura', 0, 0, 0.95, hdr('#ffd36a', 1.2), 0)

  view.reset = (g) => {
    // Everyone who may turn up, those that bosses call and tree stumps split into included, so no shape is built mid-fight.
    const chapter = g?.level
    const cast = chapter ? [...Object.keys(chapter.foes), ...chapter.boss.map((b) => b.k)] : [...Object.keys(ENEMIES).filter((k) => ENEMIES[k].weight), ...MID_BOSSES]
    for (const k of cast) for (const kind of [k, ENEMIES[k].minion, k === 'goc' && 'mam']) if (kind) crowdOf(kind)
    peakList.length = fallList.length = 0
    for (const list of [puffList, sparkList, numbers, corpses, trail, spikeList, starList]) list.length = 0
    for (const d of decals.splice(0)) release(d)
    for (const d of zoneDecals.values()) release(d)
    zoneDecals.clear()
    for (const d of fireDecals.values()) release(d)
    fireDecals.clear()
    giant.root.visible = false
    for (const seg of giant.tail) seg.visible = false
    swing = thrust = null; bossDying = 0; view.mood = chapter?.mood[0] ?? 0.4; view.shake = view.freeze = view.punch = 0
    act = null; burstAge = 1; glowing = 0; wasRiding = false
    ghostAxe.visible = ghostStaff.visible = false
  }

  view.handle = (e, g) => {
    const p = g.player, y = e.x === undefined ? 0 : groundY(e.x, e.z)
    const shake = (k) => { view.shake = Math.min(1, view.shake + k) }
    switch (e.type) {
      case 'hit': {
        const size = e.crit ? 0.62 : 0.4
        if (numbers.length < 170) numbers.push({ text: String(e.amount) + (e.crit ? '!' : ''), x: e.x + rand(0.4, -0.4), y: y + e.h, z: e.z + rand(0.4, -0.4), vx: rand(1.2, -1.2), age: 0, size, tone: e.crit ? '#ff5a35' : e.amount > 60 ? '#ffc93c' : '#ffffff' })
        if (starList.length < 80 && (e.crit || e.source !== 'trong')) starList.push({ x: e.x, y: y + e.h * 0.55, z: e.z, spin: rand(TAU), size: e.crit ? 1.15 : 0.55, tone: e.crit ? TONE.fire : TONE.gold, age: 0 })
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
        if (corpses.length < 60 && crowdOf(q.kind)) corpses.push({ kind: q.kind, x: q.x, y: ey, z: q.z, vx: (e.kx / k) * 6, vy: rand(8, 5), vz: (e.kz / k) * 6, face: q.face, spin: rand(14, 7), age: 0, scale: q.elite ? 1.8 : 1, elite: q.elite })
        if (n > 4) { shake(0.5); view.freeze = 0.09; decal('ring', q.x, q.z, 5, TONE.gold, 0.6) }
        break
      }
      case 'swing':
        swing = { ...e, t: 0 }
        decal('slash', p.x, p.z, e.size, hdr('#ffdf9a', 1.3), 0.32, { a: e.a, arc: e.arc, dir: e.dir, lift: 0.95, follow: true })
        break
      case 'crack': decal('crack', e.x, e.z, e.size, TONE.gold, 0.9); shake(0.12); many(10, () => puff(e.x + rand(3, -3), y + 0.2, e.z + rand(3, -3), 0.7, TONE.dust, TONE.dust, 0.5, 2, 2)); break
      case 'wave': decal('ring', e.x, e.z, e.size, e.evolved ? TONE.jade : TONE.sky, 0.5, { lift: 0.35 }); break
      case 'boom': {
        if (e.source === 'skill' || e.source === 'riu' || e.source === 'gay') break
        const k = e.size / 2.5
        if (e.source === 'banh') {
          // It goes off at the hero's feet, so keep the smoke low and small.
          many(12, () => { const a = rand(TAU), r = rand(e.size, e.size * 0.45); puff(e.x + Math.cos(a) * r, y + 0.25, e.z + Math.sin(a) * r, 0.75, Math.random() < 0.5 ? TONE.jade : TONE.hot, TONE.smoke, 0.4, 2, 1.5) })
          many(8, () => spark(e.x, y + 0.5, e.z, [TONE.jade, TONE.hot, TONE.smoke][(Math.random() * 3) | 0], 9, 0.4, 0.5))
          decal('ring', e.x, e.z, e.size * 1.1, hdr('#a8e05a', 1.5), 0.35)
          shake(0.08 * k)
          break
        }
        many(Math.round(9 * k), () => puff(e.x + rand(k, -k), y + rand(1, 0.2), e.z + rand(k, -k), 1.7 * k, Math.random() < 0.45 ? TONE.hot : TONE.fire, TONE.soot, 0.55, 5 * k, 3))
        many(7, () => spark(e.x, y + 0.6, e.z, [TONE.hot, TONE.blood, TONE.jade][(Math.random() * 3) | 0], 13, 0.4, 0.55))
        decal('ring', e.x, e.z, e.size * 1.15, TONE.fire, 0.35)
        shake(0.1 * k)
        break
      }
      case 'thrust':
        thrust = { ...e, t: 0 }
        decal('line', p.x + Math.sin(e.a) * e.size / 2, p.z + Math.cos(e.a) * e.size / 2, 0.7, hdr('#e8f0a0', 1.1), 0.2, { a: e.a, length: e.size, lift: 0.8 })
        many(5, () => spark(p.x + Math.sin(e.a) * e.size, groundY(p.x, p.z) + 1, p.z + Math.cos(e.a) * e.size, TONE.hot, 7, 0.28, 0.3))
        break
      case 'bamboo':
        many(9, (i) => { const a = i * 2.4, r = 0.35 + (i / 9) * e.size * 0.75; spikeList.push({ x: e.x + Math.cos(a) * r, z: e.z + Math.sin(a) * r, lean: Math.sin(a) * 0.35, tilt: -Math.cos(a) * 0.35, size: rand(1.3, 0.8), age: 0, life: 0.6 }) })
        decal('crack', e.x, e.z, e.size, hdr('#cfe07a', 1.3), 0.6)
        many(8, () => puff(e.x + rand(1.5, -1.5), y + 0.2, e.z + rand(1.5, -1.5), 0.7, TONE.dust, TONE.dust, 0.45, 2, 2))
        break
      case 'cleave':
        view.freeze = 0.07
        shake(0.6)
        decal('rift', e.x + Math.sin(e.a) * e.length / 2, e.z + Math.cos(e.a) * e.length / 2, e.half, TONE.fire, 1.1, { a: e.a, length: e.length })
        many(30, (i) => {
          const d = (i / 30) * e.length, x = e.x + Math.sin(e.a) * d + rand(1, -1), z = e.z + Math.cos(e.a) * d + rand(1, -1)
          if (i % 3) puff(x, groundY(x, z) + 0.2, z, rand(0.8, 0.4), TONE.dust, TONE.smoke, 0.5, 1.5, 4)
          if (i % 2) spark(x, groundY(x, z) + 0.4, z, TONE.hot, 9, 0.4, 0.55)
        })
        break
      case 'ready':
        act = { kind: 'ready', t: 0, life: 0.75 }
        burstAge = 0; burstPower = 0.6
        decal('ring', p.x, p.z, 2.6, SKILL_TONE[g.char], 0.55, { follow: true })
        many(18, () => spark(p.x + rand(0.7, -0.7), groundY(p.x, p.z) + rand(0.8, 0.1), p.z + rand(0.7, -0.7), SKILL_TONE[g.char], 4, 0.34, 0.75))
        break
      case 'cast':
        act = { kind: 'cast', t: 0, life: CAST_LIFE[g.char] }
        burstAge = 0; burstPower = 1
        view.punch = 1
        view.freeze = 0.06
        decal('ring', p.x, p.z, 5, SKILL_TONE[g.char], 0.5, { follow: true })
        many(26, (i) => { const a = (i / 26) * TAU, r = 1.5; spark(p.x + Math.cos(a) * r, groundY(p.x, p.z) + 0.2, p.z + Math.sin(a) * r, SKILL_TONE[g.char], 6, 0.42, 0.7) })
        break
      case 'rock': {
        peakList.push({ x: e.x, z: e.z, size: e.size * 0.62, spin: rand(TAU), age: 0, life: 0.6 })
        many(e.quiet ? 1 : 3, () => puff(e.x + rand(0.6, -0.6), y + 0.2, e.z + rand(0.6, -0.6), 0.6, TONE.dust, TONE.dust, 0.4, 1.5, 2))
        break
      }
      case 'peaks': {
        const n = Math.round(e.r * 1.9)
        shake(0.35)
        decal('crack', e.x, e.z, e.r * 1.15, SKILL_TONE.son, 0.8)
        many(n, (i) => {
          const a = (i / n) * TAU + e.r, x = e.x + Math.sin(a) * e.r, z = e.z + Math.cos(a) * e.r
          peakList.push({ x, z, size: rand(1.5, 1.05) * (0.8 + e.r * 0.06), spin: a, age: 0, life: 1.3 })
          puff(x, groundY(x, z) + 0.3, z, 1.1, TONE.dust, TONE.smoke, 0.6, 2, 4)
        })
        break
      }
      case 'melonfall': fallList.push({ x: e.x, z: e.z, spin: rand(TAU), age: 0, life: e.t }); break
      case 'splat':
        shake(0.12)
        decal('ring', e.x, e.z, e.size * 1.1, TONE.blood, 0.4)
        many(9, () => puff(e.x + rand(0.8, -0.8), y + 0.4, e.z + rand(0.8, -0.8), 0.8, TONE.blood, MELON, 0.45, 5, 4))
        many(5, () => spark(e.x, y + 0.5, e.z, TONE.jade, 9, 0.35, 0.5))
        break
      case 'summon':
        shake(0.3)
        decal('ring', p.x, p.z, 6, TONE.sky, 0.6)
        many(20, () => puff(p.x + rand(1.5, -1.5), groundY(p.x, p.z) + rand(1.5, 0.2), p.z + rand(1.5, -1.5), 0.9, TONE.sky, TONE.smoke, 0.5, 5, 4))
        break
      case 'gash': {
        const tone = STRIKE[e.from] ?? TONE.blood, mx = e.x + Math.sin(e.a) * e.length / 2, mz = e.z + Math.cos(e.a) * e.length / 2
        shake(0.14)
        decal('rift', mx, mz, e.half, tone, 0.6, { a: e.a, length: e.length })
        many(10, (i) => { const d = (i / 10) * e.length, x = e.x + Math.sin(e.a) * d, z = e.z + Math.cos(e.a) * d; puff(x, groundY(x, z) + 0.3, z, 0.9, tone, TONE.smoke, 0.45, 2, 5) })
        break
      }
      case 'called': decal('ring', e.x, e.z, 5, TONE.plum, 0.5); many(14, () => puff(e.x + rand(3, -3), y + 0.4, e.z + rand(3, -3), 1, TONE.plum, TONE.smoke, 0.5, 2, 4)); break
      case 'gnaw': many(4, () => puff(e.x + rand(1.6, -1.6), y + rand(1.8, 0.4), e.z + rand(1.6, -1.6), 0.45, TONE.dust, TONE.smoke, 0.35, 2, 2)); break
      case 'fallen': shake(0.9); decal('ring', e.x, e.z, 7, TONE.blood, 0.8); many(34, () => puff(e.x + rand(1.5, -1.5), y + rand(2, 0.2), e.z + rand(1.5, -1.5), 1.6, TONE.dust, TONE.soot, 0.9, 6, 5)); break
      case 'found': decal('ring', e.x, e.z, 3.4, TONE.gold, 0.6); many(26, () => spark(e.x, y + 0.8, e.z, TONE.gold, 10, 0.4, 0.8)); break
      case 'done': decal('ring', p.x, p.z, 8, TONE.jade, 0.9); many(30, () => spark(p.x, groundY(p.x, p.z) + 1, p.z, TONE.jade, 11, 0.4, 0.8)); break
      case 'mount':
        shake(0.35)
        decal('ring', p.x, p.z, 4, TONE.fire, 0.5)
        many(22, () => puff(p.x + rand(1, -1), groundY(p.x, p.z) + rand(1.5, 0.2), p.z + rand(1, -1), 1.2, TONE.fire, TONE.soot, 0.5, 4, 4))
        break
      case 'bird': case 'land': {
        const size = e.size ?? 3
        decal('ring', p.x, p.z, size, TONE.gold, 0.5, { lift: 0.3 })
        many(e.type === 'land' ? 34 : 18, () => spark(p.x, groundY(p.x, p.z) + 1.1, p.z, TONE.gold, size * 3, 0.5, 0.6))
        many(10, () => puff(p.x, groundY(p.x, p.z) + 1, p.z, 0.8, TONE.hot, TONE.gold, 0.4, 3, 2))
        if (e.type === 'land') { shake(0.2); act = { kind: 'land', t: 0, life: 0.4 } }
        break
      }
      case 'place': many(4, () => puff(e.x, y + 0.2, e.z, 0.4, TONE.dust, TONE.smoke, 0.3, 1.5, 1)); break
      case 'bite': many(e.evolved ? 5 : 2, () => spark(e.x, y + 0.8, e.z, e.evolved ? TONE.gold : TONE.sky, 6, 0.3, 0.3)); break
      case 'block': many(3, () => spark(e.x, y + 1, e.z, TONE.hot, 5, 0.22, 0.22)); break
      case 'break': many(9, () => puff(e.x, y + 1, e.z, 0.5, TONE.dust, TONE.dust, 0.5, 4, 4)); decal('ring', e.x, e.z, 1.6, TONE.hot, 0.25); break
      case 'mend': decal('ring', e.x, e.z, e.size, TONE.jade, 0.7); many(10, () => spark(e.x + rand(3, -3), y + 0.4, e.z + rand(3, -3), TONE.jade, 3, 0.3, 0.7)); break
      case 'blink': many(16, () => puff(e.x, y + 1, e.z, 1.3, TONE.plum, TONE.smoke, 0.5, 4, 3)); break
      case 'power': decal('ring', p.x, p.z, 3, TONE.gold, 0.5); break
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
        if (e.from === 'bo') {
          shake(0.18)
          decal('ring', e.x, e.z, e.size * 1.1, TONE.fire, 0.35)
          many(12, () => puff(e.x + rand(1, -1), y + rand(1, 0.2), e.z + rand(1, -1), 1, Math.random() < 0.4 ? TONE.hot : TONE.fire, TONE.soot, 0.4, 5, 3))
          break
        }
        if (!e.big) {
          const tone = STRIKE[e.from] ?? TONE.dust
          shake(0.2)
          decal('ring', e.x, e.z, e.size * 1.2, tone, 0.45)
          many(12, () => puff(e.x + rand(1.5, -1.5), y + rand(1.4, 0.2), e.z + rand(1.5, -1.5), 1.1, tone, TONE.smoke, 0.5, 4, 3))
          break
        }
        if (e.from === 'chan') slam = 0.35
        shake(0.85)
        decal('ring', e.x, e.z, e.size * 1.1, TONE.blood, 0.55); decal('crack', e.x, e.z, e.size, TONE.fire, 1.1)
        many(34, () => { const a = rand(TAU), r = rand(e.size, 1); puff(e.x + Math.cos(a) * r, y + 0.3, e.z + Math.sin(a) * r, 1.5, TONE.dust, TONE.smoke, 0.7, 2, 5) })
        break
      case 'charge': shake(0.3); break
      case 'spit': many(3, () => puff(e.x, y + 1.4, e.z, 0.5, TONE.plum, TONE.smoke, 0.3, 2, 1)); break
      case 'arrive':
        // It may be back after dying earlier in the same run.
        if (e.final && e.kind !== 'chan') shake(0.7)
        if (e.kind === 'chan') { shake(0.9); bossDying = 0; trail.length = 0; for (const seg of giant.tail) seg.scale.setScalar(1) }
        break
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
    if (h !== heroes[g.char]) { h.root.visible = false; h = heroes[g.char] }
    const ride = riding(g), fly = flying(g)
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
    h.body.position.set(0, ride ? 0.78 : 0, 0)
    h.body.visible = !fly
    if (h.mount) {
      h.mount.root.visible = ride
      if (ride) {
        const gallop = time * 17
        h.mount.root.rotation.x = Math.sin(gallop) * 0.09
        h.mount.root.position.y = Math.abs(Math.sin(gallop / 2)) * 0.18
        h.body.position.y += h.mount.root.position.y
        h.mount.legs.forEach((l, i) => { l.rotation.x = Math.sin(gallop + (i > 1 ? 1.9 : 0) + (i % 2) * 0.5) * 0.95 })
        h.body.rotation.x = 0.28
        h.legL.rotation.set(-0.7, 0, -0.75)
        h.legR.rotation.set(-0.7, 0, 0.75)
        if (Math.random() < dt * 50) puff(p.x + rand(0.5, -0.5), y + rand(1, 0.2), p.z + rand(0.5, -0.5), 0.8, TONE.fire, TONE.soot, 0.45, 1, 2)
      } else h.legL.rotation.z = h.legR.rotation.z = 0
    }
    if (h.bird) {
      h.bird.root.visible = fly
      if (fly) {
        h.bird.root.position.y = 1.7 + Math.sin(time * 7) * 0.12
        h.bird.root.rotation.set(0.12, 0, -THREE.MathUtils.clamp(lean * 1.5, -0.6, 0.6))
        h.bird.root.scale.setScalar(1.45)
        h.bird.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(time * 24) * 0.75 })
        if (Math.random() < dt * 45) spark(p.x, y + 1.7, p.z, TONE.gold, 1.6, 0.3, 0.6)
      }
    }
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
    if (thrust) {
      thrust.t += dt / 0.24
      if (thrust.t >= 1) { thrust = null; ghostStaff.visible = false } else {
        const u = Math.sin(Math.min(1, thrust.t * 1.15) * Math.PI), reach = thrust.size - 1.7
        ghostStaff.visible = true
        ghostStaff.position.set(p.x + Math.sin(thrust.a) * reach * u, y + 1 + (ride ? 0.8 : 0), p.z + Math.cos(thrust.a) * reach * u)
        ghostStaff.rotation.y = thrust.a
        staff.scale.setScalar(1.25)
        h.armR.rotation.set(-1.5, 0, 0)
      }
    }
    if (h.held) h.held.visible = !swing && !thrust
    playAct(p, dt, ride, fly)
    drawAura(g, dt, y)
    if (wasRiding && !ride) many(16, () => puff(p.x + rand(0.8, -0.8), y + rand(1.4, 0.2), p.z + rand(0.8, -0.8), 1, TONE.fire, TONE.soot, 0.45, 3, 3))
    wasRiding = ride
    aura.m.position.set(p.x, 0, p.z)
    aura.m.visible = g.state !== 'over'
    U.uPlayer.value.set(p.x, y + 1, p.z)
  }

  // Laid over the running pose. Everything it touches is set afresh here or in drawHero each frame.
  function playAct(p, dt, ride, fly) {
    h.body.scale.x = h.body.scale.z = 1
    if (h.held) { h.held.scale.setScalar(h.heldSize); h.held.rotation.x = h.grip }
    if (h.mount) h.mount.root.scale.setScalar(1)
    if (!act) return
    act.t += dt / act.life
    if (act.t >= 1) { act = null; return }
    const t = act.t, wave = Math.sin(t * Math.PI), hold = Math.min(1, t * 5, (1 - t) * 4)
    const arms = (r, l, out = 0) => { h.armR.rotation.set(r, 0, 0.2 + out); h.armL.rotation.set(l, 0, -0.18 - out) }
    if (act.kind === 'ready') {
      // Skill is back: a hop with the weapon thrust at the sky, or a twirl for Tấm.
      if (fly) return
      h.body.position.y += wave * 0.45
      if (h === heroes.tam || !h.held) {
        h.body.rotation.y = ease(t) * TAU
        arms(-0.4, -0.4, hold * 1.7)
      } else {
        h.body.rotation.x -= hold * 0.18
        arms(-2.9 * hold, h === heroes.giong ? -0.3 : -2.7 * hold, hold * 0.25)
        h.head.rotation.x = -0.35 * hold
        h.held.visible = true
        h.held.scale.setScalar(h.heldSize * (1 + wave * 0.35))
      }
    } else if (act.kind === 'land') {
      const u = ease(t)
      h.body.scale.set(0.3 + 0.7 * u, 0.3 + 0.7 * u, 0.3 + 0.7 * u)
      h.body.rotation.y = (1 - u) * -TAU
      h.body.position.y += (1 - u) * 1.3
      arms(-0.4, -0.4, (1 - t) * 1.7)
    } else if (h === heroes.son) {
      // Staff up, then driven into the ground as the first ring comes up.
      const down = Math.min(1, Math.max(0, (t - 0.1) / 0.12)), rest = Math.max(0, (t - 0.7) / 0.3)
      h.body.position.y += Math.sin(Math.min(1, t * 5) * Math.PI) * 0.5
      h.body.rotation.x = 0.55 * down * (1 - rest)
      arms(-2.9 * (1 - down) - 0.75 * down * (1 - rest), -2.7 * (1 - down) - 0.75 * down * (1 - rest), -0.2)
      h.held.visible = true
      h.held.rotation.x = h.grip + (Math.PI - h.grip - 0.2) * down * (1 - rest)
      h.held.scale.setScalar(h.heldSize * (1 + 0.9 * hold))
    } else if (h === heroes.long) {
      // Rises off the ground, sword to the sky, while the dragon uncoils.
      h.body.position.y += wave * 1.2
      h.body.rotation.y = ease(t) * TAU
      h.body.rotation.x = -0.25 * hold
      arms(-3 * hold, -0.4, 0.5 * hold)
      h.held.visible = true
      h.held.scale.setScalar(h.heldSize * (1 + 0.7 * wave))
    } else if (h === heroes.tiem) {
      // Two heaves, as if tossing melons at the sky.
      const heave = Math.abs(Math.sin(t * TAU))
      h.body.position.y += heave * 0.35
      h.body.rotation.x = 0.35 - heave * 0.6
      arms(-0.6 - heave * 2.4, -0.6 - heave * 2.4, 0.15)
      h.legL.rotation.x = -0.3
      h.legR.rotation.x = 0.3
    } else if (h === heroes.sanh) {
      // Leap with the axe overhead, then bring it down. The blow lands 0.24 s in, at t = 0.44.
      h.held.visible = true
      const up = Math.min(1, t / 0.44), down = Math.min(1, Math.max(0, (t - 0.36) / 0.1)), rest = Math.max(0, (t - 0.75) / 0.25)
      h.body.position.y += Math.sin(up * Math.PI) * 1.5
      h.body.rotation.x = (-0.4 * (1 - down) + 0.75 * down) * (1 - rest)
      const arm = (-3.1 * (1 - down) - 0.5 * down) * Math.min(1, t * 8)
      arms(arm, arm, -0.3)
      h.legL.rotation.x = -0.9 * (1 - down)
      h.legR.rotation.x = 0.7 * (1 - down)
      h.held.scale.setScalar(h.heldSize * (1 + 1.1 * Math.min(1, t * 6) * (1 - rest)))
    } else if (h === heroes.giong && ride) {
      // The horse bursts out of the fire and rears.
      const rear = Math.sin(Math.min(1, t * 1.15) * Math.PI)
      h.mount.root.scale.setScalar(ease(Math.min(1, t * 4)))
      h.mount.root.rotation.x = -0.62 * rear
      h.mount.root.position.y += 0.4 * rear
      h.mount.legs[0].rotation.x = h.mount.legs[1].rotation.x = -1.3 * rear
      h.body.position.y += 0.55 * rear
      h.body.position.z = -0.35 * rear
      h.body.rotation.x = -0.4 * rear
      arms(-2.9 * hold, -0.6, 0.2 * hold)
      h.held.visible = true
      h.held.scale.setScalar(h.heldSize * (1 + 0.4 * wave))
    } else if (h === heroes.tam && fly) {
      // She spins into light, and the oriole comes out of it.
      const turn = Math.min(1, t / 0.4), grow = ease(Math.max(0, (t - 0.3) / 0.7))
      h.body.visible = turn < 1
      h.body.scale.setScalar(Math.max(0.05, 1 - turn))
      h.body.position.y += turn * 1.3
      h.body.rotation.y = turn * TAU * 1.5
      arms(-0.4, -0.4, 1.7)
      h.bird.root.visible = grow > 0
      h.bird.root.scale.setScalar(1.45 * Math.max(0.05, grow))
      h.bird.root.rotation.y = (1 - grow) * TAU
    }
  }

  function drawAura(g, dt, y) {
    const p = g.player, tone = SKILL_TONE[g.char]
    const on = p.rage >= 1 && p.skill <= 0 && g.state !== 'over'
    glowing += ((on ? 1 : 0) - glowing) * Math.min(1, dt * 7)
    swirl.visible = glowing > 0.02
    swirl.position.set(p.x, y, p.z)
    swirl.scale.set(0.95, 1, 0.95)
    swirl.material.uniforms.k.value = glowing * (0.75 + (act?.kind === 'ready' ? Math.sin(act.t * Math.PI) * 1.6 : 0))
    swirl.material.uniforms.tint.value.copy(tone)
    if (on && Math.random() < dt * 9) spark(p.x + rand(0.8, -0.8), y + 0.1, p.z + rand(0.8, -0.8), tone, 1.2, 0.2, 0.7)
    burstAge += dt / 0.6
    burst.visible = burstAge < 1
    if (!burst.visible) return
    const u = ease(burstAge)
    burst.position.set(p.x, y, p.z)
    burst.scale.set(0.7 + u * 1.5, 0.5 + u * 0.6, 0.7 + u * 1.5)
    burst.material.uniforms.k.value = (1 - burstAge) * 1.5 * burstPower
    burst.material.uniforms.tint.value.copy(tone)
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
      const crowd = crowdOf(e.kind)
      if (!crowd) continue
      const grow = ease(Math.min(1, e.born * 2.5)), size = grow * (e.elite ? 1.8 : 1) * (e.flash > 0 ? 1.1 : 1)
      const hop = HOVER[e.kind] ? HOVER[e.kind] + Math.sin(e.phase * 0.6) * 0.2 : e.kind === 'coc' ? Math.abs(Math.sin(e.phase * 0.5)) * 0.55 : e.kind === 'matroi' ? 0.45 + Math.sin(e.phase * 0.6) * 0.2
        : e.kind === 'dabang' ? 1.1 + Math.sin(e.phase * 0.7) * 0.25 : e.kind === 'mo' ? 0.18 + Math.sin(e.phase * 0.5) * 0.1
        : e.kind === 'rom' ? Math.abs(Math.sin(e.phase * 0.6)) * 0.3 : Math.abs(Math.sin(e.phase)) * 0.12
      o.position.set(e.x, groundY(e.x, e.z) + hop, e.z)
      const boar = Boolean(e.base.dash)
      // Lean back before a rush, forward into it; rear up over anything else a boss does.
      const dive = e.ai === 'charge' ? (e.kind === 'dabang' ? 0.4 : 0.2) : e.ai === 'aim' ? (e.kind === 'dabang' ? -0.35 : -0.2)
        : e.ai === 'slam' ? -0.3 : e.base.boss && e.ai !== 'chase' ? -0.18 + Math.sin(time * 14) * 0.04 : 0
      const wobble = e.kind === 'quy' || e.kind === 'rom' || e.kind === 'goc' || e.kind === 'mam' ? Math.sin(e.phase) * 0.1 : boar && e.ai === 'aim' ? Math.sin(time * 50) * 0.05 : 0
      o.rotation.set(dive, e.kind === 'cua' ? e.face + Math.sin(e.phase * 0.25) * 0.35 : e.face, wobble)
      if (boar && e.ai === 'charge' && Math.random() < dt * 22) puff(e.x, groundY(e.x, e.z) + 0.3, e.z, 0.7, TONE.dust, TONE.smoke, 0.4, 1.5, 1.5)
      // Hits flatten it for a moment; Hồ Tinh thins out before she vanishes.
      const squash = (e.kind === 'coc' ? 1 + Math.cos(e.phase) * 0.1 : 1) * (e.flash > 0 ? 1 - e.flash * 1.6 : 1)
      if (e.shell > 0) o.position.y -= 0.18
      const fade = e.shell > 0 ? 0.86 : e.ai === 'blink' ? Math.min(1, Math.max(0.05, e.aiT * 3)) : 1
      o.scale.set(size * fade / squash, size * squash, size * fade / squash)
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
    for (const pk of peakList) {
      pk.age += dt
      const u = pk.age / pk.life
      if (u >= 1) { pk.dead = true; continue }
      const up = u < 0.16 ? ease(u / 0.16) : 1 - Math.max(0, (u - 0.6) / 0.4) ** 2
      o.position.set(pk.x, groundY(pk.x, pk.z) - (1 - up) * 1.4 * pk.size, pk.z)
      o.rotation.set(0, pk.spin, 0)
      o.scale.set(pk.size, pk.size * Math.max(0.05, up), pk.size)
      items.peak.add()
    }
    for (const f of fallList) {
      f.age += dt
      const u = f.age / f.life
      if (u >= 1) { f.dead = true; continue }
      o.position.set(f.x, groundY(f.x, f.z) + 0.6 + (1 - u * u) * 13, f.z)
      o.rotation.set(f.age * 9, f.spin, 0)
      o.scale.setScalar(2)
      items.melon.add()
    }
    // Three links between each pair of points the rules hand over, so the body reads as one piece.
    const path = dragonPath(g), last = path.length - 1
    for (let i = 0; i <= last * 3; i++) {
      const at = path[Math.floor(i / 3)], next = path[Math.min(last, Math.floor(i / 3) + 1)], u = (i % 3) / 3
      const x = at.x + (next.x - at.x) * u, z = at.z + (next.z - at.z) * u, thick = 2.7 * (1 - i / 3 * 0.055) * Math.min(1, at.u * 14)
      if (thick <= 0.05) continue
      const gap = Math.hypot(at.x - next.x, at.z - next.z) / 3
      o.position.set(x, groundY(x, z) + 1.7 + Math.sin(time * 9 - i * 0.3) * 0.5, z)
      o.rotation.set(0, i < last * 3 ? Math.atan2(at.x - next.x, at.z - next.z) : at.a + Math.PI / 2, 0)
      if (i) o.scale.set(thick, thick, Math.max(thick, gap * 2.1))
      else o.scale.setScalar(thick * 1.25)
      items[i ? 'coil' : 'dragon'].add()
      if (Math.random() < dt * 3) spark(x, groundY(x, z) + 1.4, z, TONE.sky, 3, 0.3, 0.5)
    }
    for (const e of g.enemies) {
      if (!(e.guard > 0)) continue
      const size = (e.elite ? 1.8 : 1) * Math.min(1, e.born * 2.5), d = 0.62 * size
      o.position.set(e.x + Math.sin(e.face) * d, groundY(e.x, e.z) + 0.85 * size + Math.abs(Math.sin(e.phase * 0.6)) * 0.3, e.z + Math.cos(e.face) * d)
      o.rotation.set(0, e.face, Math.sin(e.phase) * 0.1)
      o.scale.setScalar(size * (e.flash > 0 ? 1.12 : 1))
      items.shield.add()
    }
    for (const [i, pet] of g.pets.entries()) {
      o.position.set(pet.x, groundY(pet.x, pet.z) + 0.95 + Math.sin(time * 5 + i * 1.7) * 0.14, pet.z)
      o.rotation.set(0, pet.face + Math.sin(time * 14 + i) * 0.28, 0)
      o.scale.setScalar(g.weapons.find((w) => w.id === 'bong')?.evolved ? 1.2 : 1)
      items.fish.add()
    }
    for (const trap of g.traps) {
      const hot = trap.lit ? Math.abs(Math.sin(time * 26)) : 0, drop = Math.min(1, trap.age * 6)
      o.position.set(trap.x, groundY(trap.x, trap.z) + (1 - drop) * 0.8, trap.z)
      o.rotation.set(0, trap.x + trap.z, 0)
      o.scale.setScalar((trap.evolved ? 1.3 : 1) * (1 + hot * 0.25))
      items.cake.add()
      if (trap.lit) spark(trap.x + rand(2.5, -2.5), groundY(trap.x, trap.z) + 0.6, trap.z + rand(2.5, -2.5), TONE.jade, 2, 0.24, 0.3)
    }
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
      } else if (SPARKLE[s.kind] && Math.random() < dt * 14) spark(s.x, y, s.z, SPARKLE[s.kind], 2, 0.25, 0.4)
      if (s.kind === 'melon') { y = groundY(s.x, s.z) + 0.55 + Math.abs(Math.sin(s.life * 9)) * 0.5; pitch = -s.life * 14 }
      if (s.kind === 'dragon') {
        const wake = wakes.get(s) ?? []
        wakes.set(s, wake)
        if (dt) { wake.unshift({ x: s.x, z: s.z }); wake.length = Math.min(wake.length, 14) }
        for (let i = 1; i <= 4; i++) {
          const w = wake[Math.min(wake.length - 1, i * 2)], b = wake[Math.min(wake.length - 1, i * 2 - 1)]
          if (!w) break
          o.position.set(w.x, groundY(w.x, w.z) + 1 + Math.sin(time * 16 - i) * 0.12, w.z)
          o.rotation.set(0, Math.atan2(b.x - w.x, b.z - w.z), 0)
          o.scale.setScalar(s.r * (1.15 - i * 0.14))
          items.coil.add()
        }
      }
      o.position.set(s.x, y, s.z)
      o.rotation.set(pitch, face, 0, 'YXZ')
      o.scale.setScalar(s.small ? 0.65 : s.kind === 'dragon' ? s.r * 1.25 : 1)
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

    for (const k in stands) stands[k].visible = false
    const find = g.finds[0]
    if (g.ward) {
      const w = stand(g.ward.kind), hurt = Math.max(0, g.ward.hit), gone = g.lost === 'ward'
      w.visible = true
      w.position.set(0, groundY(0, 0) + (gone ? -0.7 : 0), 0)
      w.rotation.set(gone ? 0.3 : 0, 0.5, Math.sin(time * 40) * hurt * 0.05)
      w.scale.setScalar(1.05)
    }
    if (find) {
      const w = stand(find.kind), y = groundY(find.x, find.z)
      w.visible = true
      w.position.set(find.x, y + 0.2 + Math.abs(Math.sin(time * 2.4)) * 0.3, find.z)
      w.rotation.set(0, find.kind === 'folk' ? Math.atan2(g.player.x - find.x, g.player.z - find.z) : time, 0)
      w.scale.setScalar(find.kind === 'melon' ? 1.7 : 1.15)
      beacon.position.set(find.x, y, find.z)
      beacon.scale.set(1.3, 1, 1.3)
      beacon.material.uniforms.k.value = 0.75
      beacon.material.uniforms.tint.value.copy(TONE.gold)
    }
    beacon.visible = Boolean(find)

    spikes.begin()
    for (const s of spikeList) {
      s.age += dt
      const u = s.age / s.life
      if (u >= 1) { s.dead = true; continue }
      o.position.set(s.x, groundY(s.x, s.z) - 0.1, s.z)
      o.rotation.set(s.lean, 0, s.tilt)
      o.scale.set(s.size, s.size * (u < 0.18 ? ease(u / 0.18) : 1 - Math.max(0, u - 0.6) / 0.4), s.size)
      spikes.add()
    }
    spikes.end()
    let stars = 0
    for (const s of starList) {
      s.age += dt
      const u = s.age / 0.13
      if (u >= 1) { s.dead = true; continue }
      o.position.set(s.x, s.y, s.z)
      o.quaternion.copy(camera.quaternion)
      o.rotateZ(s.spin)
      o.scale.setScalar(s.size * (0.6 + ease(u) * 0.6) * (1 - u * u))
      o.updateMatrix()
      starMesh.setMatrixAt(stars, o.matrix)
      starMesh.setColorAt(stars++, s.tone)
    }
    starMesh.count = stars
    starMesh.instanceMatrix.needsUpdate = starMesh.instanceColor.needsUpdate = true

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

    for (const f of g.fires) {
      let d = fireDecals.get(f)
      if (!d) fireDecals.set(f, d = decal('ember', f.x, f.z, f.r * 1.15, TONE.fire, 0))
      d.m.material.uniforms.t.value = 1 - f.t / 3
      if (Math.random() < dt * 5) spark(f.x + rand(0.8, -0.8), groundY(f.x, f.z) + 0.3, f.z + rand(0.8, -0.8), TONE.fire, 2.5, 0.3, 0.6)
    }
    for (const [f, d] of fireDecals) if (!g.fires.includes(f)) { release(d); fireDecals.delete(f) }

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

    for (const list of [puffList, sparkList, numbers, corpses, decals, spikeList, starList, peakList, fallList]) {
      let m = 0
      for (const v of list) if (!v.dead) list[m++] = v
      list.length = m
    }
    view.shake = Math.max(0, view.shake - dt * 1.9)
    view.punch = Math.max(0, view.punch - dt * 2.6)
    // 0 morning, 1 noon, 2 late sun, 3 the red dusk of Chằn Tinh, 4 night, once it has been beaten.
    const want = g.level ? g.level.mood[g.stage === 'boss' && (g.boss || g.state === 'win') ? 1 : 0] : g.boss?.kind === 'chan' ? 3 : g.endless ? 4 : g.state === 'win' ? 1.6 : Math.min(2, 0.4 + (g.t / 300) * 1.6)
    view.mood += THREE.MathUtils.clamp(want - view.mood, -dt * 0.4, dt * 0.4)
  }
  return view
}
