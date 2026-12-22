// The valley: sky, light, ground, terraces, mountains, scenery and grass.
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { ARENA, GROUND_GLSL, LANDS, PLAZA, POND, groundY, pathDistance, rng } from './map.js'
import { PROP_PARTS, U, build, ink, lump, mesh, toon } from './models.js'

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
`
// Three tones of turf, and how much road, paving and carved plaza there is. Set per land.
const G = {
  turfA: { value: new THREE.Vector3() }, turfB: { value: new THREE.Vector3() }, turfC: { value: new THREE.Vector3() },
  road: { value: 1 }, slabs: { value: 1 }, plaza: { value: 1 },
}
const GRASS = `
uniform vec3 turfA,turfB,turfC;
vec3 grassColor(vec2 q){
  float a=fbm(q*.075),b=fbm(q*.22+20.);
  vec3 c=mix(turfA,turfB,smoothstep(.36,.62,a));
  return mix(c,turfC,smoothstep(.56,.7,b)*.6);
}`

// grass: share of the blades shown. bank: colour laid over the terraces, or none to hide them.
// tint: pulls sky and fog towards one colour, by the second number.
const LOOK = {
  lang: { turf: [[0.105, 0.33, 0.05], [0.27, 0.55, 0.07], [0.52, 0.66, 0.1]], road: 1, slabs: 1, plaza: 1, grass: 1, bank: '#ffffff', flowers: true, lotus: true, hills: true },
  rung: { turf: [[0.04, 0.19, 0.05], [0.11, 0.33, 0.07], [0.3, 0.42, 0.1]], road: 1, slabs: 0, plaza: 0, grass: 1, bank: '#7fa87a', flowers: true, lotus: true, hills: true, tint: ['#6f9a68', 0.3] },
  hang: { turf: [[0.2, 0.19, 0.27], [0.34, 0.32, 0.42], [0.4, 0.48, 0.56]], road: 0, slabs: 0, plaza: 0, grass: 0 },
  bien: { turf: [[0.78, 0.58, 0.3], [0.9, 0.73, 0.43], [0.96, 0.84, 0.58]], road: 0, slabs: 0, plaza: 0, grass: 0, hills: true, sea: true, tint: ['#9fe4ee', 0.22] },
  nui: { turf: [[0.17, 0.24, 0.1], [0.36, 0.4, 0.18], [0.56, 0.5, 0.33]], road: 1, slabs: 0, plaza: 0, grass: 0.55, bank: '#b0a890', flowers: true, hills: true, tint: ['#b9c4cf', 0.25] },
  trai: { turf: [[0.24, 0.14, 0.07], [0.38, 0.25, 0.12], [0.47, 0.38, 0.17]], road: 1, slabs: 0, plaza: 0, grass: 0.3, bank: '#c09a68', hills: true, tint: ['#d08a58', 0.25] },
}

// Lights blended by view.mood: 0 morning, 1 noon, 2 late sun, 3 the red dusk of Chằn Tinh, 4 night, 5 under the mountain.
const MOODS = {
  sun: ['#ffdcb4', '#fff0cf', '#ffbe70', '#ff9a5c', '#9dbcff', '#b9a8ff'], sunPower: [2.6, 2.9, 2.9, 2.5, 1.7, 1.5],
  sky: ['#cfe2ff', '#bfe4ff', '#ecd0d8', '#b48ad0', '#6d86d8', '#7a80d0'], ground: ['#8a9a6a', '#7f9a5a', '#8a7048', '#5a3b50', '#34466a', '#5a3a6a'], fill: [1.7, 1.75, 1.5, 1.45, 1.6, 2.1],
  fog: ['#e6ebd8', '#c4e2ea', '#f2c88c', '#e58a62', '#2f467c', '#1c1836'], top: ['#6fb4e6', '#3d9be0', '#4c7fc6', '#3a2a63', '#0d1638', '#0b0a18'], low: ['#ffe9cf', '#d9f1ec', '#ffd692', '#ff9d5c', '#4a66a8', '#1f1a3c'],
  near: [26, 45, 42, 45, 34, 18], far: [170, 215, 205, 215, 190, 84],
  sunX: [34, 24, -20, -30, 18, 12], sunY: [30, 46, 34, 28, 44, 46], sunZ: [22, 18, 26, 20, -20, 10],
}

// The bronze drum face, carved into the plaza.
function drumTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const x = c.getContext('2d')
  x.translate(512, 512)
  x.fillStyle = '#c9b089'
  x.beginPath(); x.arc(0, 0, 512, 0, 7); x.fill()
  const ring = (r, w, color) => { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke() }
  const dark = '#8b6a48', deep = '#6d4d36'
  ring(500, 22, deep); ring(462, 6, dark); ring(400, 6, dark); ring(306, 6, dark); ring(292, 5, dark); ring(214, 8, deep)
  const around = (n, draw) => { for (let i = 0; i < n; i++) { x.save(); x.rotate((i / n) * Math.PI * 2); draw(i); x.restore() } }
  x.fillStyle = dark
  around(60, () => { x.beginPath(); x.moveTo(-15, -410); x.lineTo(0, -452); x.lineTo(15, -410); x.fill() })
  x.strokeStyle = dark; x.lineWidth = 5
  around(36, () => { x.beginPath(); x.arc(0, -253, 15, 0, 7); x.stroke(); x.beginPath(); x.arc(0, -253, 4, 0, 7); x.stroke() })
  // Lạc birds in flight.
  x.fillStyle = deep
  around(12, () => {
    x.translate(0, -352)
    x.beginPath(); x.moveTo(-62, 6); x.lineTo(-22, -7); x.quadraticCurveTo(-8, -40, 26, -36)
    x.quadraticCurveTo(12, -18, 20, -4); x.lineTo(60, 0); x.lineTo(60, 8); x.lineTo(20, 9)
    x.quadraticCurveTo(-2, 34, -20, 12); x.fill()
  })
  around(14, () => { x.beginPath(); x.moveTo(-28, -84); x.lineTo(0, -200); x.lineTo(28, -84); x.fill() })
  x.beginPath(); x.arc(0, 0, 100, 0, 7); x.fill()
  x.fillStyle = '#c9b089'
  around(14, () => { x.beginPath(); x.moveTo(-10, -112); x.lineTo(0, -164); x.lineTo(10, -112); x.fill() })
  ring(66, 6, '#c9b089')
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function ground(wet) {
  const geo = new THREE.PlaneGeometry(136, 136, 136, 136).rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundY(pos.getX(i), pos.getZ(i)))
  geo.computeVertexNormals()
  const material = new THREE.MeshLambertMaterial()
  const drum = { value: drumTexture() }
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { drum, wet, uTime: U.uTime }, G)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position.xz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vQ; uniform sampler2D drum; uniform float wet,uTime,road,slabs,plaza; ${NOISE} ${GRASS} ${GROUND_GLSL}
      vec3 stones(vec2 q){
        vec2 i=floor(q),f=fract(q); float a=9.,b=9.; vec2 id;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec2 g=vec2(x,y),c=i+g; vec2 o=.5+.36*vec2(hash(c)-.5,hash(c+9.)-.5)*2.;
          float d=length(g+o-f); if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;
        }
        return vec3(b-a,hash(id+3.),hash(id+5.));
      }`)
      .replace('#include <map_fragment>', `
      vec3 col=grassColor(vQ);
      float r=length(vQ),wob=fbm(vQ*.6)*1.1;
      float path=pathDistance(vQ)+wob;
      vec3 st=stones(vQ*.72);
      float dirt=smoothstep(2.75,2.45,path)*road;
      col=mix(col,vec3(.42,.27,.1)*(.85+.3*noise(vQ*2.)),dirt);
      vec3 slab=mix(vec3(.66,.5,.29),vec3(.86,.7,.44),st.y);
      float inside=smoothstep(2.2,2.05,path)*step(st.z,.93)*slabs;
      col=mix(col,slab*mix(.8,1.,smoothstep(.07,.2,st.x)),inside*smoothstep(.05,.08,st.x));
      float shore=length(vQ-vec2(${POND.x}.,${POND.z}.))+wob*.8;
      col=mix(col,vec3(.52,.36,.16),smoothstep(9.6,9.2,shore));
      if(r<${PLAZA}.5)col=mix(col,texture2D(drum,vQ/${2 * PLAZA}.+.5).rgb,smoothstep(${PLAZA}.,${PLAZA - 0.06},r)*plaza);
      col*=mix(1.,.62,smoothstep(.25,0.,abs(r-${PLAZA}.05))*plaza);
      if(wet>.01){
        vec2 cell=floor(vQ*1.7); float age=fract(uTime*1.4+hash(cell)); vec2 at=fract(vQ*1.7)-.3-.4*vec2(hash(cell+3.),hash(cell+8.));
        col*=1.-.3*wet; col+=wet*.35*(1.-age)*smoothstep(.05,0.,abs(length(at)-age*.32));
      }
      diffuseColor.rgb=col;`)
  }
  const m = new THREE.Mesh(geo, material)
  m.receiveShadow = true
  return m
}

function terraces() {
  const pos = [], col = []
  const N = 200, STEPS = 8
  const edge = (k, a) => ARENA + 2.6 + k * 5.4 + (k ? 1.3 : 0.5) * Math.sin(a * 5 + k * 1.7) + (k ? 0.9 : 0.4) * Math.sin(a * 11 - k)
  const heightAt = (k) => (k < 0 ? -0.3 : 0.7 + k * 1.05)
  const tones = ['#8fc43c', '#a9cc45', '#6fb23a', '#b9d04a', '#d8c84c', '#7dbb3f', '#9ac840', '#5fa53a'].map((c) => new THREE.Color(c))
  const soil = new THREE.Color('#9a6a3a'), lip = new THREE.Color('#4d8a2c'), shade = new THREE.Color()
  // Each terrace is split into paddies of uneven length, each at its own stage of ripening.
  const paddy = (k, i) => tones[(k * 5 + Math.floor(i / (13 + (k * 7) % 9) + k * 0.37) * 3) % tones.length]
  const quad = (a, b, c, d, color) => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); col.push(color.r, color.g, color.b) } }
  const at = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r]
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2
    for (let k = 0; k < STEPS; k++) {
      const ra = edge(k, a), rb = edge(k, b), y0 = heightAt(k - 1), y1 = heightAt(k)
      const outA = k < STEPS - 1 ? edge(k + 1, a) : 130, outB = k < STEPS - 1 ? edge(k + 1, b) : 130
      const bank = y0 + (y1 - y0) * 0.3
      quad(at(ra - 0.7, y0, a), at(ra - 0.6, bank, a), at(rb - 0.6, bank, b), at(rb - 0.7, y0, b), soil)
      quad(at(ra - 0.6, bank, a), at(ra, y1, a), at(rb, y1, b), at(rb - 0.6, bank, b), shade.copy(paddy(k, i)).multiplyScalar(0.72))
      quad(at(ra, y1, a), at(ra + 0.55, y1 + 0.12, a), at(rb + 0.55, y1 + 0.12, b), at(rb, y1, b), lip)
      quad(at(ra + 0.55, y1, a), at(outA, y1, a), at(outB, y1, b), at(rb + 0.55, y1, b), paddy(k, i))
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  m.receiveShadow = true
  return m
}

function mountains() {
  const rand = rng(5), all = []
  const rock = new THREE.Color('#8f9c98'), dark = new THREE.Color('#5f7272'), green = new THREE.Color('#5d9a45'), c = new THREE.Color()
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rand() * 0.16, d = 118 + rand() * 62, w = 11 + rand() * 12, h = 26 + rand() * 44
    const round = new THREE.IcosahedronGeometry(1, 9)
    round.deleteAttribute('normal')
    round.deleteAttribute('uv')
    const geo = mergeVertices(round)
    const p = geo.attributes.position, seed = rand() * 50, colors = []
    for (let v = 0; v < p.count; v++) {
      let x = p.getX(v), y = p.getY(v), z = p.getZ(v)
      const turn = Math.atan2(z, x)
      const crag = 1 + 0.13 * Math.sin(turn * 5 + seed) + 0.09 * Math.sin(turn * 11 + y * 4 + seed) + 0.08 * Math.sin(y * 9 + seed + turn * 2)
      const body = Math.pow(Math.max(0, 1 - Math.abs(y) ** 3.2), 0.42)
      const flat = Math.hypot(x, z) || 1
      x = (x / flat) * body * w * crag; z = (z / flat) * body * w * crag
      p.setXYZ(v, x + Math.cos(a) * d, y * h * 0.75 + h * 0.2, z + Math.sin(a) * d)
      const leafy = Math.sin(turn * 7 + seed + y * 3) * 0.25 + y
      c.lerpColors(dark, rock, 0.5 + 0.5 * Math.sin(turn * 11 + y * 4 + seed)).lerp(green, THREE.MathUtils.smoothstep(leafy, 0.35, 0.75))
      colors.push(c.r, c.g, c.b)
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    all.push(geo)
  }
  return new THREE.Mesh(mergeGeometries(all), new THREE.MeshLambertMaterial({ vertexColors: true }))
}

function sky(uniforms) {
  return new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...uniforms, uTime: U.uTime },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${NOISE}
      varying vec3 vD; uniform vec3 top,low; uniform float uTime;
      void main(){
        vec3 d=normalize(vD); vec3 c=mix(low,top,smoothstep(0.,.55,d.y));
        vec2 q=d.xz/(d.y+.22)*1.5+uTime*.006;
        float n=fbm(q)+.22*fbm(q*3.);
        // No clouds under the mountain, where the sky is all but black.
        float cloud=smoothstep(.6,.66,n)*smoothstep(.02,.2,d.y)*smoothstep(.1,.4,dot(low,vec3(1.)));
        c=mix(c,mix(low,vec3(1.),.72)*mix(.86,1.,smoothstep(.66,.82,n)),cloud*.92);
        gl_FragColor=vec4(c,1.);
      }`,
  }))
}

function scenery(props) {
  const kinds = new Map(), group = new THREE.Group()
  for (const p of props) kinds.set(p.kind, [...(kinds.get(p.kind) ?? []), p])
  const o = new THREE.Object3D()
  for (const [kind, list] of kinds) {
    const sway = kind === 'bamboo' ? 0.035 : kind === 'tree' ? 0.012 : 0
    const geo = build(PROP_PARTS[kind]())
    const main = new THREE.InstancedMesh(geo, toon({ fade: true, sway }), list.length)
    const line = new THREE.InstancedMesh(geo, ink({ fade: true, sway }), list.length)
    list.forEach((p, i) => {
      o.position.set(p.x, groundY(p.x, p.z) - 0.08, p.z)
      o.rotation.y = p.rot
      o.scale.setScalar(p.s)
      o.updateMatrix()
      main.setMatrixAt(i, o.matrix)
    })
    line.instanceMatrix = main.instanceMatrix
    main.castShadow = main.receiveShadow = true
    group.add(main, line)
  }
  return group
}

// Open water: the sea round the island, or a flood over everything low.
function water(from, to) {
  const m = new THREE.Mesh(new THREE.RingGeometry(from, to, 96, 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, flood: { value: from ? 0 : 1 } },
    vertexShader: `varying vec2 q; varying float high; varying float vDepth;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); q=w.xz; high=w.y; vec4 mv=viewMatrix*w; vDepth=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${NOISE} ${GROUND_GLSL} varying vec2 q; varying float high; varying float vDepth; uniform float uTime,flood; uniform vec3 fogColor; uniform float fogNear,fogFar;
      void main(){
        float n=noise(q*.5+uTime*.3)+noise(q*.9-uTime*.25), r=length(q), deep=high-groundY(q);
        vec3 c=mix(vec3(.05,.42,.5),vec3(.02,.2,.42),mix(smoothstep(62.,110.,r),.55,flood));
        if(flood>.5)c=mix(c,vec3(.34,.3,.2),.35);
        c+=smoothstep(.05,0.,abs(n-1.02))*.28;
        float edge=mix(r-61.5-1.6*sin(uTime*.9+n),deep*6.,flood);
        c=mix(vec3(.95,1.,.97),c,smoothstep(0.,1.4,edge+n*.4));
        float a=mix(smoothstep(-1.,1.5,edge),smoothstep(0.,.3,deep)*.78,flood);
        c=mix(c,fogColor,smoothstep(fogNear,fogFar,vDepth));
        gl_FragColor=vec4(c,a*.94);
      }`,
  }))
  m.renderOrder = -1
  return m
}

// A ring of rock that closes off the sky line underground.
function caveWall() {
  const rand = rng(61)
  return mesh(Array.from({ length: 46 }, (_, i) => {
    const a = (i / 46) * Math.PI * 2, d = 67 + rand() * 7, r = 6 + rand() * 4
    return [lump(r, 1), ['#241f38', '#5a5082'], [Math.cos(a) * d, 5 + rand() * 8, Math.sin(a) * d], [rand() * 3, rand() * 3, 0], [1, 1.9 + rand(), 1]]
  }))
}

function pond(scene) {
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 0.8, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true,
    vertexShader: 'varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${NOISE} varying vec2 q; uniform float uTime;
      void main(){
        float n=noise(q*1.1+uTime*.35)+noise(q*1.7-uTime*.3);
        vec3 c=mix(vec3(.03,.28,.32),vec3(.1,.5,.5),smoothstep(7.,2.,length(q))*-1.+1.);
        c+=smoothstep(.06,.0,abs(n-1.05))*.35;
        c=mix(c,vec3(.8,.95,.9),smoothstep(6.7,7.1,length(q)+n*.25)*.55);
        gl_FragColor=vec4(c,.9);
      }`,
  }))
  water.position.set(POND.x, -0.42, POND.z)
  const parts = [], rand = rng(8)
  const petal = (r) => new THREE.SphereGeometry(r, 8, 6)
  for (let i = 0; i < 26; i++) {
    const a = rand() * 6.28, d = Math.sqrt(rand()) * 6, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.45 + rand() * 0.45
    parts.push([new THREE.CylinderGeometry(s, s * 0.92, 0.06, 14, 1, false, a, 5.7), ['#2f7d3a', '#6fbf4a'], [x, 0.03 + (i % 4) * 0.012, z]])
    if (i % 3) continue
    parts.push([new THREE.CylinderGeometry(0.035, 0.035, 0.7, 5), '#4a8f3a', [x, 0.35, z]])
    for (let k = 0; k < 7; k++) {
      const b = (k / 7) * 6.28
      parts.push([petal(0.2), ['#ff6fa0', '#ffd3e2'], [x + Math.cos(b) * 0.17, 0.82, z + Math.sin(b) * 0.17], [Math.sin(b) * 0.55, 0, -Math.cos(b) * 0.55], [0.55, 1.25, 0.55]])
    }
    parts.push([petal(0.1), '#ffd24a', [x, 0.84, z]])
  }
  const geo = build(parts)
  const lotus = new THREE.Mesh(geo, toon())
  lotus.position.set(POND.x, -0.42, POND.z)
  lotus.castShadow = lotus.receiveShadow = true
  const line = new THREE.Mesh(geo, ink({ width: 0.7 }))
  line.position.copy(lotus.position)
  scene.add(water, lotus, line)
  return [lotus, line]
}

function grass(count) {
  const pos = [], tip = []
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05, r = 0.13 + (i % 2) * 0.09, x = Math.cos(a) * r, z = Math.sin(a) * r
    const w = 0.055, h = 0.34 + (i % 3) * 0.1, px = Math.sin(a) * w, pz = -Math.cos(a) * w
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, x * 1.9, h, z * 1.9)
    tip.push(0, 0, 1)
  }
  const geo = new THREE.InstancedBufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1))
  const rand = rng(21), spots = []
  while (spots.length < count * 4) {
    const a = rand() * 6.283, d = Math.sqrt(rand()) * (ARENA + 2), x = Math.cos(a) * d, z = Math.sin(a) * d
    if (d < PLAZA + 0.4 || pathDistance(x, z) < 2.3 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.9) continue
    spots.push(x, groundY(x, z), z, 0.7 + rand() * 0.9)
  }
  geo.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4))
  // Lambert keeps it in the same light and shadow as the ground; normals point straight up.
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, G)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 spot; attribute float tip; uniform float uTime; uniform vec3 uPlayer; varying vec2 vQ; varying float vTip;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>', `
        float turn=spot.x*7.+spot.z*3.,cs=cos(turn),sn=sin(turn);
        vec3 transformed=position*spot.w; transformed.xz=mat2(cs,-sn,sn,cs)*transformed.xz;
        transformed+=spot.xyz; vQ=spot.xz; vTip=tip;
        float gust=sin(uTime*1.9+spot.x*.35+spot.z*.25)+.5*sin(uTime*3.7+spot.x);
        transformed.xz+=vec2(.09,.05)*gust*tip;
        vec2 away=spot.xz-uPlayer.xz; float near=smoothstep(1.3,.2,length(away));
        transformed.xz+=normalize(away+.001)*near*tip*.45; transformed.y-=near*tip*.22;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vQ; varying float vTip; ${NOISE} ${GRASS}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb=grassColor(vQ)*mix(.8,1.42,vTip);')
  }
  const m = new THREE.Mesh(geo, material)
  m.frustumCulled = false
  m.receiveShadow = true
  return m
}

function flowers() {
  const rand = rng(33), parts = []
  const tones = ['#fff6e0', '#ff6f7d', '#ffd24a', '#d48cff']
  for (let i = 0; i < 260; i++) {
    const a = rand() * 6.283, d = 9 + Math.sqrt(rand()) * 50, x = Math.cos(a) * d, z = Math.sin(a) * d
    if (pathDistance(x, z) < 2.8 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 1.5) continue
    const y = groundY(x, z), tone = tones[(noiseIndex(x, z) + (i % 5 ? 0 : 1)) % 4]
    parts.push([new THREE.CylinderGeometry(0.02, 0.02, 0.36, 4), '#4a8f3a', [x, y + 0.18, z]])
    parts.push([new THREE.OctahedronGeometry(0.13, 1), tone, [x, y + 0.4, z], [0, a, 0], [1, 0.55, 1]])
  }
  return new THREE.Mesh(build(parts), toon())
}
const noiseIndex = (x, z) => Math.abs(Math.floor(Math.sin(x * 0.09) * 2 + Math.cos(z * 0.08) * 2))

// Rain, petals and fireflies: quads in a box that wraps around the camera, moved on the GPU.
const DRIFT = {
  petal: { count: 130, size: [0.075, 0.05], fall: 0.9, color: '#ffc2d4', glow: 1 },
  rain: { count: 1500, size: [0.014, 0.62], fall: 24, color: '#d6ecff', glow: 1 },
  firefly: { count: 170, size: [0.075, 0.075], fall: 0, color: '#d8ff6a', glow: 2.6 },
}
function drift(kind, few) {
  const { count, size, fall, color, glow } = DRIFT[kind]
  const geo = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2)
  geo.index = plane.index
  geo.setAttribute('position', plane.attributes.position)
  const rand = rng(kind.length), n = few ? count >> 1 : count
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, rand), 4))
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, amount: { value: 0 }, tint: { value: new THREE.Color(color).multiplyScalar(glow) } },
    vertexShader: `attribute vec4 seed; uniform float uTime,amount; varying vec2 q; varying float a;
      void main(){
        q=position.xy; vec3 room=vec3(44.,${kind === 'firefly' ? '5.' : '20.'},44.), v=vec3(${kind === 'rain' ? '-3.,' : '.7,'}${(-fall).toFixed(1)},.4);
        vec3 p=seed.xyz*room+v*uTime*(.8+.4*seed.w);
        ${kind === 'rain' ? '' : 'p+=vec3(sin(uTime*(.6+seed.w)+seed.x*40.),.5*sin(uTime*(.9+seed.y)+seed.z*30.),cos(uTime*(.5+seed.z)+seed.y*40.));'}
        vec3 base=vec3(cameraPosition.x,${kind === 'firefly' ? '2.6' : 'cameraPosition.y'},cameraPosition.z);
        p=mod(p-base+room*.5,room)-room*.5+base;
        a=step(seed.w,amount)${kind === 'firefly' ? '*pow(.5+.5*sin(uTime*(1.5+seed.x*2.)+seed.y*30.),2.)' : ''};
        vec4 mv=viewMatrix*vec4(p,1.);
        vec2 s=position.xy*vec2(${size[0]},${size[1]});
        ${kind === 'petal' ? 'float t=uTime*(1.+seed.x)+seed.y*6.; s=mat2(cos(t),-sin(t),sin(t),cos(t))*vec2(s.x,s.y*(.35+.65*abs(sin(t*1.7))));' : kind === 'rain' ? 's.x+=s.y*.1;' : ''}
        mv.xy+=s; a*=smoothstep(1.,3.,-mv.z); gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `uniform vec3 tint; varying vec2 q; varying float a;
      void main(){ float k=${kind === 'rain' ? '.42*(1.-abs(q.y))' : 'smoothstep(1.,.55,length(q))'}*a; if(k<.02)discard; gl_FragColor=vec4(tint,k); }`,
  }))
  m.frustumCulled = false
  m.visible = false
  m.renderOrder = 8
  return { mesh: m, set(k) { m.material.uniforms.amount.value = k; m.visible = k > 0.01 } }
}

// A skein of white egrets crossing the valley.
function egrets() {
  const pos = [], flap = []
  for (const s of [-1, 1]) {
    pos.push(0, 0, 0.35, 0, 0, -0.3, s * 1.1, 0.1, 0.05, s * 1.1, 0.1, 0.05, 0, 0, -0.3, s * 2.1, 0, -0.45)
    flap.push(0, 0, 1, 1, 0, 1.7)
  }
  pos.push(-0.1, 0, 0.3, 0.1, 0, 0.3, 0, 0.05, 1.1, -0.1, 0, -0.3, 0.1, 0, -0.3, 0, 0, -1.2)
  flap.push(0, 0, 0, 0, 0, 0)
  const geo = new THREE.InstancedBufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('flap', new THREE.Float32BufferAttribute(flap, 1))
  const spots = []
  for (let i = 0; i < 11; i++) { const side = i % 2 ? 1 : -1, k = Math.ceil(i / 2); spots.push(side * k * 2.6, Math.sin(i * 2) * 0.7, -k * 2.4, i * 0.6) }
  geo.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4))
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: U.uTime, tint: { value: new THREE.Color() } },
    vertexShader: `attribute vec4 spot; attribute float flap; uniform float uTime;
      void main(){ vec3 p=position; p.y+=flap*sin(uTime*5.+spot.w)*.55; gl_Position=projectionMatrix*modelViewMatrix*vec4(p+spot.xyz,1.); }`,
    fragmentShader: 'uniform vec3 tint; void main(){ gl_FragColor=vec4(tint,1.); }',
  }))
  m.frustumCulled = false
  return m
}

export function createWorld(scene, { lowPower = false } = {}) {
  const skyColors = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } }
  const sun = new THREE.DirectionalLight()
  const size = lowPower ? 1024 : 2048
  sun.castShadow = true
  sun.shadow.mapSize.set(size, size)
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 110 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.05
  const fill = new THREE.HemisphereLight()
  scene.fog = new THREE.Fog(0xffffff, 45, 215)
  const dome = sky(skyColors), wet = { value: 0 }, flock = egrets()
  const petals = drift('petal', lowPower), rain = drift('rain', lowPower), fireflies = drift('firefly', lowPower)
  scene.add(petals.mesh, rain.mesh, fireflies.mesh, flock)
  const blades = lowPower ? 5000 : 15000
  const banks = terraces(), hills = mountains(), blooms = flowers(), turf = grass(blades), lotus = pond(scene)
  scene.add(sun, sun.target, fill, dome, ground(wet), banks, hills, blooms, turf)
  // What only some lands need is made on the first visit and then kept.
  const kept = {}
  const once = (key, make) => { if (!kept[key]) { kept[key] = make(); scene.add(kept[key]) } return kept[key] }
  let look = null, tone = null
  const dye = new THREE.Color()

  const pair = (key) => MOODS[key].map((v) => (typeof v === 'string' ? new THREE.Color(v) : v))
  const mood = Object.fromEntries(Object.keys(MOODS).map((k) => [k, pair(k)]))
  const from = new THREE.Vector3(), grey = new THREE.Color('#7d93a0')
  return {
    setLand(name, flooded) {
      look = LOOK[name]
      tone = look.tint ? dye.set(look.tint[0]) : null
      ;['turfA', 'turfB', 'turfC'].forEach((k, i) => G[k].value.set(...look.turf[i]))
      for (const k of ['road', 'slabs', 'plaza']) G[k].value = look[k]
      turf.visible = look.grass > 0
      turf.geometry.instanceCount = Math.round(blades * look.grass)
      banks.visible = Boolean(look.bank)
      if (look.bank) banks.material.color.set(look.bank)
      hills.visible = Boolean(look.hills)
      blooms.visible = Boolean(look.flowers)
      for (const m of lotus) m.visible = Boolean(look.lotus)
      for (const k in kept) kept[k].visible = false
      once(name, () => scenery(LANDS[name].props)).visible = true
      if (look.sea) { const m = once('sea', () => water(56, 420)); m.visible = true; m.position.y = 0.06 }
      if (name === 'hang') once('wall', caveWall).visible = true
      if (flooded) { const m = once('flood', () => water(0, 68)); m.visible = true; m.position.y = 0.14 }
    },
    // k: view.mood. storm: 0 dry to 1 pouring.
    setMood(k, storm, time) {
      const i = Math.min(4, Math.floor(k)), u = k - i
      const mix = (target, key, dull = 0) => target.lerpColors(mood[key][i], mood[key][i + 1], u).lerp(grey, storm * dull)
      const stain = (target) => { if (tone) target.lerp(tone, look.tint[1] * (1 - Math.max(0, k - 2.4) / 2)) }
      const num = (key) => THREE.MathUtils.lerp(mood[key][i], mood[key][i + 1], u)
      mix(sun.color, 'sun', 0.3); mix(fill.color, 'sky'); mix(fill.groundColor, 'ground'); mix(scene.fog.color, 'fog', 0.6)
      mix(skyColors.top.value, 'top', 0.65); mix(skyColors.low.value, 'low', 0.6)
      stain(scene.fog.color); stain(skyColors.low.value)
      sun.intensity = num('sunPower') * (1 - storm * 0.42)
      fill.intensity = num('fill')
      scene.fog.near = num('near') * (1 - storm * 0.4)
      scene.fog.far = num('far') * (1 - storm * 0.25)
      from.set(num('sunX'), num('sunY'), num('sunZ'))
      wet.value = storm
      rain.set(storm)
      petals.set(Math.max(0, 1 - Math.abs(k - 0.8) / 1.6) * (1 - storm))
      fireflies.set(Math.min(1, Math.max(0, k - 2.2) / 1.8) * (1 - storm))
      const a = time * 0.05
      flock.position.set(Math.cos(a) * 62, 27 + Math.sin(time * 0.2) * 3, Math.sin(a) * 62)
      flock.rotation.y = -a
      flock.visible = storm < 0.5 && k < 4.5
      flock.material.uniforms.tint.value.set('#ffffff').lerp(scene.fog.color, 0.25)
    },
    follow(p, camera) {
      // Snap to shadow texels so edges do not crawl while running.
      const texel = 60 / size, x = Math.round(p.x / texel) * texel, z = Math.round(p.z / texel) * texel
      sun.target.position.set(x, 0, z)
      sun.position.set(x + from.x, from.y, z + from.z)
      dome.position.copy(camera.position)
    },
  }
}
