// Every shape in the game, built from primitives with baked vertex colours.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const U = {
  uTime: { value: 0 },
  uPlayer: { value: new THREE.Vector3() },
}

const box = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.22)
const ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b)
const tube = (top, bottom, h, n = 10) => new THREE.CylinderGeometry(top, bottom, h, n)
const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n)
const lump = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail)
const lathe = (points, n = 14) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), n)

const glow = (hex, k) => new THREE.Color(hex).multiplyScalar(k)
const toColor = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c))

// Outlines grow along normals averaged per position, so hard edges do not split open.
function smoothNormals(geo) {
  const pos = geo.attributes.position, nor = geo.attributes.normal
  const sums = new Map()
  const key = (i) => `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`
  for (let i = 0; i < pos.count; i++) {
    const s = sums.get(key(i)) ?? new THREE.Vector3()
    s.x += nor.getX(i); s.y += nor.getY(i); s.z += nor.getZ(i)
    sums.set(key(i), s)
  }
  const out = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) sums.get(key(i)).clone().normalize().toArray(out, i * 3)
  geo.setAttribute('aSmooth', new THREE.BufferAttribute(out, 3))
}

// Part: [geometry, colour | [bottom, top], position, rotation, scale, [swing, pivotY, flap]]
const helper = new THREE.Object3D()
export function build(parts) {
  return mergeGeometries(parts.map(([source, color, p = [0, 0, 0], r = [0, 0, 0], s = 1, anim = [0, 0, 0]]) => {
    const geo = source.index ? source.toNonIndexed() : source.clone()
    geo.deleteAttribute('uv')
    helper.position.set(...p)
    helper.rotation.set(...r)
    helper.scale.set(...(Array.isArray(s) ? s : [s, s, s]))
    helper.updateMatrix()
    geo.applyMatrix4(helper.matrix)
    smoothNormals(geo)
    const pos = geo.attributes.position, n = pos.count
    const [low, high] = (Array.isArray(color) ? color : [color, color]).map(toColor)
    geo.computeBoundingBox()
    const { min, max } = geo.boundingBox
    const colors = new Float32Array(n * 3), anims = new Float32Array(n * 3)
    const c = new THREE.Color()
    for (let i = 0; i < n; i++) {
      c.lerpColors(low, high, (pos.getY(i) - min.y) / (max.y - min.y || 1)).toArray(colors, i * 3)
      anims.set(anim, i * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aAnim', new THREE.BufferAttribute(anims, 3))
    return geo
  }))
}

const ramp = new THREE.DataTexture(new Uint8Array([125, 125, 200, 255, 255, 255]), 6, 1, THREE.RedFormat)
ramp.minFilter = ramp.magFilter = THREE.LinearFilter
ramp.needsUpdate = true

const ANIM = `
  transformed.z+=aAnim.x*sin(iFx.x)*(aAnim.y-position.y);
  transformed.y+=aAnim.z*(abs(position.x)-.25)*sin(iFx.x*1.4);
`
// Dithers away whatever stands between the camera and the hero.
const FADE = `{
  vec3 ray=uPlayer-cameraPosition;
  float along=clamp(dot(vWp-cameraPosition,ray)/dot(ray,ray),0.,.9);
  float gap=distance(vWp,cameraPosition+ray*along)/mix(2.6,1.7,along);
  float grid=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  if(along<.9&&smoothstep(.55,1.,gap)<grid)discard;
}`

export function toon({ anim = false, fade = false, sway = 0, ...options } = {}) {
  const material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...options })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp; uniform float uTime;
        ${anim ? 'attribute vec3 aAnim; attribute vec3 iFx; varying vec3 vFx;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${anim ? ANIM + 'vFx=iFx;' : ''}
        vec4 wq=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        wq=instanceMatrix*wq;
        #endif
        vWp=(modelMatrix*wq).xyz;
        ${sway ? `transformed.x+=sin(uTime*1.3+vWp.x*.3+vWp.z*.2)*max(0.,position.y-1.)*${sway.toFixed(3)};` : ''}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp; uniform vec3 uPlayer; uniform float uTime; ${anim ? 'varying vec3 vFx;' : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fade ? FADE : ''}`)
      .replace('#include <opaque_fragment>', `
        float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=diffuseColor.rgb*rim*.55;
        ${anim ? `outgoingLight+=vec3(1.4,.25,.9)*vFx.z*rim*(1.3+.5*sin(uTime*7.));
        outgoingLight=mix(outgoingLight,vec3(1.5,1.4,1.25),clamp(vFx.y,0.,1.)*.85);` : ''}
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `toon ${anim} ${fade} ${sway}`
  return material
}

export function ink({ anim = false, fade = false, sway = 0, width = 1 } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U },
    vertexShader: `
      attribute vec3 aSmooth; uniform float uTime; varying vec3 vWp; varying float vDepth;
      ${anim ? 'attribute vec3 aAnim; attribute vec3 iFx;' : ''}
      void main(){
        vec3 transformed=position;
        ${anim ? ANIM : ''}
        mat4 im=mat4(1.);
        #ifdef USE_INSTANCING
        im=instanceMatrix;
        #endif
        vWp=(modelMatrix*im*vec4(transformed,1.)).xyz;
        ${sway ? `transformed.x+=sin(uTime*1.3+vWp.x*.3+vWp.z*.2)*max(0.,position.y-1.)*${sway.toFixed(3)};` : ''}
        vec4 mv=viewMatrix*modelMatrix*im*vec4(transformed,1.);
        mv.xyz+=normalize(mat3(viewMatrix)*mat3(modelMatrix)*mat3(im)*aSmooth)*clamp(-mv.z*.0026,.012,.075)*${width.toFixed(2)};
        vDepth=-mv.z;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform vec3 fogColor; uniform float fogNear,fogFar; uniform vec3 uPlayer; varying vec3 vWp; varying float vDepth;
      void main(){
        ${fade ? FADE : ''}
        gl_FragColor=vec4(mix(vec3(.022,.011,.016),fogColor,smoothstep(fogNear,fogFar,vDepth)),1.);
      }`,
  })
}

const solid = toon(), solidInk = ink()
export function mesh(parts) {
  const geo = Array.isArray(parts) ? build(parts) : parts
  const m = new THREE.Mesh(geo, solid)
  m.castShadow = m.receiveShadow = true
  m.add(new THREE.Mesh(geo, solidInk))
  return m
}

// --- palette -------------------------------------------------------------
const SKIN = '#d98e56', HAIR = '#1d1518', RED = '#d6312b', GOLD = '#f5b52e', IRON = '#b9c7d1'
const WOOD = '#8a5433', STRAW = '#e3b75a', BONE = '#f6e8c8', TILE = '#a9432f'
const PI = Math.PI

// --- hero ----------------------------------------------------------------
const AXE = [
  [tube(0.045, 0.055, 1.7, 8), [WOOD, '#a86b3f'], [0, 0.35, 0]],
  [tube(0.075, 0.075, 0.22, 8), RED, [0, -0.3, 0]],
  [box(0.16, 0.34, 0.2), '#6c7780', [0, 1.02, 0]],
  [tube(0.44, 0.44, 0.09, 18), [IRON, '#eef6fa'], [0, 1.02, 0.3], [0, 0, PI / 2], [1, 1, 0.75]],
  [cone(0.1, 0.32, 6), GOLD, [0, 1.02, -0.2], [-PI / 2, 0, 0]],
]
export const axeGeometry = () => build(AXE)

export function hero() {
  const root = new THREE.Group(), body = new THREE.Group()
  root.add(body)
  const torso = mesh([
    [ball(0.36), [SKIN, '#eaa66c'], [0, 0.98, 0], [0, 0, 0], [1.05, 1.05, 0.8]],
    [box(0.24, 0.52, 0.5), '#6b3d2a', [-0.27, 1.02, 0], [0, 0, 0.06]],
    [box(0.24, 0.52, 0.5), '#6b3d2a', [0.27, 1.02, 0], [0, 0, -0.06]],
    [box(0.62, 0.54, 0.16), '#6b3d2a', [0, 1.02, -0.22]],
    [tube(0.35, 0.38, 0.14, 14), GOLD, [0, 0.72, 0], [0, 0, 0], [1, 1, 0.85]],
    [tube(0.36, 0.42, 0.26, 12), [RED, '#ef4c3c'], [0, 0.58, 0], [0, 0, 0], [1, 1, 0.9]],
    [box(0.24, 0.42, 0.06), RED, [0, 0.42, 0.34], [-0.1, 0, 0]],
    // Bow slung across the back.
    [new THREE.TorusGeometry(0.5, 0.035, 6, 18, PI * 1.05), GOLD, [0.05, 1.05, -0.36], [0, 0, -0.9]],
    [tube(0.012, 0.012, 1.0, 5), BONE, [0.05, 1.05, -0.36], [0, 0, 0.62]],
  ])
  const head = mesh([
    [ball(0.4, 18, 14), [SKIN, '#eaa66c'], [0, 0.32, 0], [0, 0, 0], [1, 0.95, 0.95]],
    [ball(0.425, 18, 12), HAIR, [0, 0.42, -0.06], [-0.25, 0, 0], [1.02, 0.86, 1]],
    [ball(0.17), HAIR, [0, 0.86, -0.1]],
    [tube(0.1, 0.13, 0.08), GOLD, [0, 0.74, -0.09]],
    [tube(0.425, 0.425, 0.11, 20), [RED, '#ef4c3c'], [0, 0.42, 0], [0.08, 0, 0], [1.02, 1, 1.02]],
    [ball(0.11), RED, [0, 0.42, -0.44]],
    [box(0.1, 0.42, 0.04), RED, [-0.1, 0.24, -0.5], [0.3, 0, -0.25]],
    [box(0.1, 0.36, 0.04), '#ef4c3c', [0.1, 0.26, -0.5], [0.35, 0, 0.3]],
    [ball(0.06, 8, 8), '#140d10', [-0.14, 0.27, 0.36], [0, 0, 0], [0.8, 1.35, 0.6]],
    [ball(0.06, 8, 8), '#140d10', [0.14, 0.27, 0.36], [0, 0, 0], [0.8, 1.35, 0.6]],
    [ball(0.09, 8, 8), SKIN, [-0.4, 0.28, 0]],
    [ball(0.09, 8, 8), SKIN, [0.4, 0.28, 0]],
  ])
  head.position.y = 1.24
  const arm = () => mesh([
    [tube(0.1, 0.095, 0.42, 9), [SKIN, '#eaa66c'], [0, -0.2, 0]],
    [ball(0.13, 10, 8), [SKIN, '#eaa66c'], [0, -0.46, 0]],
    [tube(0.115, 0.115, 0.12, 9), GOLD, [0, -0.32, 0]],
  ])
  const leg = () => mesh([
    [tube(0.13, 0.11, 0.42, 9), [SKIN, '#eaa66c'], [0, -0.2, 0]],
    [box(0.22, 0.12, 0.34), '#5a3423', [0, -0.45, 0.05]],
  ])
  const limbs = { armL: arm(), armR: arm(), legL: leg(), legR: leg() }
  limbs.armL.position.set(-0.43, 1.18, 0)
  limbs.armR.position.set(0.43, 1.18, 0)
  limbs.legL.position.set(-0.17, 0.52, 0)
  limbs.legR.position.set(0.17, 0.52, 0)
  const axe = mesh(AXE)
  axe.position.set(0, -0.46, 0.05)
  axe.rotation.x = 1.75
  axe.scale.setScalar(0.92)
  limbs.armR.add(axe)
  body.add(torso, head, ...Object.values(limbs))
  root.scale.setScalar(1.12)
  return { root, body, head, axe, ...limbs }
}

// --- enemies -------------------------------------------------------------
const eyes = (x, y, z, r, color = '#fff4d0', pupil = '#1a0d10') => [-1, 1].flatMap((s) => [
  [ball(r, 10, 8), color, [s * x, y, z]],
  [ball(r * 0.52, 8, 6), pupil, [s * x * 0.94, y - r * 0.1, z + r * 0.68]],
])
const legs = (x, top, h, color, r = 0.11) => [-1, 1].flatMap((s) => [
  [tube(r, r * 0.8, h, 7), color, [s * x, top - h / 2, 0], [0, 0, 0], 1, [s * 0.8, top, 0]],
  [ball(r * 1.35, 8, 6), color, [s * x, top - h, 0.07], [0, 0, 0], [1, 0.7, 1.4], [s * 0.8, top, 0]],
])

export const ENEMY_PARTS = {
  quy: () => [
    [ball(0.5), ['#a82e22', '#ee6a3c'], [0, 0.78, 0], [0, 0, 0], [1, 0.95, 0.9]],
    [ball(0.36), '#ffc07a', [0, 0.66, 0.2], [0, 0, 0], [0.9, 0.8, 0.8]],
    [cone(0.12, 0.42, 7), [BONE, '#fffaf0'], [-0.27, 1.3, 0], [0, 0, 0.42]],
    [cone(0.12, 0.42, 7), [BONE, '#fffaf0'], [0.27, 1.3, 0], [0, 0, -0.42]],
    ...eyes(0.18, 0.94, 0.38, 0.13, '#fff27a'),
    [box(0.4, 0.09, 0.1), '#4b1015', [0, 0.68, 0.46]],
    [cone(0.05, 0.14, 5), '#fffaf0', [-0.12, 0.76, 0.5]],
    [cone(0.05, 0.14, 5), '#fffaf0', [0.12, 0.76, 0.5]],
    [tube(0.4, 0.46, 0.2, 9), '#3f7d3a', [0, 0.44, 0]],
    [tube(0.08, 0.1, 0.44, 7), '#c9432c', [-0.55, 0.72, 0.1], [0.4, 0, -0.6], 1, [-0.7, 0.9, 0]],
    [tube(0.08, 0.1, 0.44, 7), '#c9432c', [0.55, 0.72, 0.1], [0.4, 0, 0.6], 1, [0.7, 0.9, 0]],
    ...legs(0.2, 0.4, 0.34, '#a82e22'),
  ],
  matroi: () => [
    [ball(0.42), [glow('#1fd6c0', 1.5), glow('#6ffce0', 1.35)], [0, 0.75, 0]],
    [cone(0.36, 0.85, 9), [glow('#48f0d4', 1.4), glow('#e6fff0', 1.7)], [0, 1.28, -0.06], [-0.14, 0, 0]],
    [cone(0.16, 0.5, 7), glow('#48f0d4', 1.4), [-0.32, 1.0, -0.05], [0, 0, 0.45]],
    [cone(0.16, 0.5, 7), glow('#48f0d4', 1.4), [0.32, 1.0, -0.05], [0, 0, -0.45]],
    [ball(0.1, 8, 8), '#07222b', [-0.15, 0.82, 0.36], [0, 0, 0], [0.9, 1.5, 0.6]],
    [ball(0.1, 8, 8), '#07222b', [0.15, 0.82, 0.36], [0, 0, 0], [0.9, 1.5, 0.6]],
    [ball(0.08, 8, 8), '#07222b', [0, 0.6, 0.39], [0, 0, 0], [1.3, 0.9, 0.6]],
  ],
  cua: () => [
    [ball(0.74, 14, 9), ['#4c5a6b', '#93a6b5'], [0, 0.62, 0], [0, 0, 0], [1.15, 0.6, 0.88]],
    [lump(0.26, 0), '#b6c4cc', [-0.34, 0.98, -0.1]],
    [lump(0.32, 0), '#7d90a0', [0.2, 1.0, -0.2]],
    [lump(0.18, 0), '#69a84f', [0.42, 0.9, 0.2]],
    [ball(0.6, 12, 8), '#e88748', [0, 0.46, 0.14], [0, 0, 0], [1.1, 0.42, 0.9]],
    ...[-1, 1].flatMap((s) => [
      [tube(0.04, 0.05, 0.3, 6), '#e88748', [s * 0.2, 1.0, 0.5]],
      [ball(0.12, 8, 8), '#fff4d0', [s * 0.2, 1.18, 0.52]],
      [ball(0.06, 6, 6), '#1a0d10', [s * 0.2, 1.18, 0.62]],
      [tube(0.1, 0.12, 0.5, 7), '#c96834', [s * 0.86, 0.56, 0.38], [0.9, 0, s * 0.7], 1, [s * 0.35, 0.9, 0]],
      [ball(0.34, 10, 8), ['#d65f2e', '#f7985a'], [s * 0.98, 0.68, 0.76], [0, 0, s * 0.3], [0.75, 0.85, 1.1], [s * 0.35, 1.3, 0]],
      [cone(0.12, 0.36, 6), BONE, [s * 0.86, 0.78, 1.14], [PI / 2, 0, 0], 1, [s * 0.35, 1.3, 0]],
      ...[-0.42, 0, 0.36].map((z, i) => [cone(0.09, 0.62, 6), '#c96834', [s * 0.86, 0.24, z - 0.1], [PI, 0, s * -0.5], 1, [(i % 2 ? 1 : -1) * s * 0.7, 0.6, 0]]),
    ]),
  ],
  coc: () => [
    [ball(0.58), ['#3d7a33', '#83c147'], [0, 0.56, -0.06], [0, 0, 0], [1.1, 0.88, 1]],
    [ball(0.46), '#f0e59a', [0, 0.44, 0.16], [0, 0, 0], [1.05, 0.8, 0.92]],
    [ball(0.42), ['#4c8f3a', '#97d152'], [0, 0.88, 0.2], [0, 0, 0], [1.25, 0.72, 1]],
    [box(0.72, 0.05, 0.1), '#2c1420', [0, 0.78, 0.58]],
    ...eyes(0.3, 1.14, 0.3, 0.17, '#ffcf3a'),
    ...[[-0.35, 0.95, -0.3], [0.28, 1.0, -0.34], [0, 0.86, -0.55], [0.46, 0.66, -0.3]].map((p) => [ball(0.1, 7, 6), glow('#b15ad8', 1.1), p]),
    ...[-1, 1].flatMap((s) => [
      [ball(0.27, 9, 7), '#4c8f3a', [s * 0.5, 0.28, -0.22], [0, 0, 0], [0.8, 0.9, 1.4], [s * 0.3, 0.6, 0]],
      [box(0.26, 0.1, 0.4), '#83c147', [s * 0.42, 0.06, 0.4], [0, 0, 0], 1, [s * 0.5, 0.5, 0]],
    ]),
  ],
  dabang: () => [
    [ball(0.8), ['#5b3323', '#93603a'], [0, 1.1, 0], [0.2, 0, 0], [0.85, 0.85, 1.35]],
    [ball(0.5), ['#e8dcc0', '#fffaf0'], [0, 1.7, 0.95]],
    [cone(0.26, 0.7, 7), GOLD, [0, 1.6, 1.55], [PI / 2 + 0.25, 0, 0]],
    ...eyes(0.27, 1.82, 1.28, 0.13, glow('#ff5a2a', 1.6)),
    [box(0.62, 0.1, 0.22), '#5b3323', [0, 2.0, 1.22], [0.3, 0, 0]],
    ...[-1, 1].flatMap((s) => [
      [box(1.6, 0.16, 1.1), ['#7a4a2e', '#a5703f'], [s * 1.35, 1.3, 0.1], [0, s * 0.12, 0], 1, [0, 0, 0.55]],
      ...[0, 1, 2, 3].map((i) => [box(0.95, 0.1, 0.3), i % 2 ? '#4a2a1e' : '#e2c98d', [s * (2.35 - i * 0.1), 1.3, 0.45 - i * 0.32], [0, s * (0.1 + i * 0.17), 0], 1, [0, 0, 0.55]]),
      [tube(0.08, 0.1, 0.5, 6), GOLD, [s * 0.3, 0.5, 0.1]],
      [cone(0.16, 0.3, 5), '#2a1a18', [s * 0.3, 0.2, 0.22], [PI, 0, 0]],
    ]),
    [box(1.1, 0.12, 0.9), ['#4a2a1e', '#e2c98d'], [0, 1.05, -1.35], [0.15, 0, 0]],
  ],
}

// Chằn Tinh: ogre torso on a serpent tail. Jointed, so it is a group rather than an instance.
export function boss() {
  const root = new THREE.Group()
  const SCALE = ['#1f5b46', '#3aa068'], BELLY = '#f0cf7a'
  const torso = mesh([
    [ball(1.35, 18, 14), SCALE, [0, 2.5, 0], [0, 0, 0], [1.15, 1.1, 0.88]],
    [ball(1.2, 16, 12), SCALE, [0, 1.15, -0.1], [0, 0, 0], [1, 0.95, 1]],
    ...[0, 1, 2, 3].map((i) => [box(1.5 - i * 0.16, 0.42, 0.4), BELLY, [0, 3.0 - i * 0.5, 1.0 - Math.abs(i - 1) * 0.1], [0.1 - i * 0.08, 0, 0]]),
    ...[-1, 1].flatMap((s) => [
      [ball(0.62), SCALE, [s * 1.45, 3.15, 0]],
      [cone(0.24, 0.8, 7), BONE, [s * 1.6, 3.75, 0], [0, 0, s * -0.4]],
      [cone(0.18, 0.55, 7), BONE, [s * 1.98, 3.4, 0], [0, 0, s * -1.0]],
    ]),
    ...[0, 1, 2, 3].map((i) => [cone(0.3 - i * 0.03, 0.75, 5), RED, [0, 3.5 - i * 0.62, -1.05 - i * 0.12], [-1.1, 0, 0]]),
    [new THREE.TorusGeometry(0.95, 0.09, 6, 16), GOLD, [0, 3.45, 0.2], [1.2, 0, 0]],
    ...[-0.45, 0, 0.45].map((x) => [ball(0.2, 9, 8), BONE, [x, 3.0 - Math.abs(x) * -0.25, 1.22]]),
  ])
  const head = mesh([
    [ball(0.9, 18, 14), SCALE, [0, 0.55, 0.15], [0, 0, 0], [1.2, 0.85, 1.05]],
    [box(1.35, 0.5, 0.95), ['#2d7a58', '#4fb97b'], [0, 0.4, 0.95]],
    [ball(0.09, 7, 6), '#0d241c', [-0.25, 0.58, 1.42]],
    [ball(0.09, 7, 6), '#0d241c', [0.25, 0.58, 1.42]],
    ...[-1, 1].flatMap((s) => [
      [ball(0.23, 10, 8), glow('#ffb01f', 2.2), [s * 0.52, 0.88, 0.78]],
      [box(0.07, 0.3, 0.1), '#1a0508', [s * 0.52, 0.88, 0.99]],
      [box(0.62, 0.16, 0.34), '#143d30', [s * 0.52, 1.12, 0.8], [0.25, 0, s * 0.35]],
      [cone(0.26, 1.1, 8), [BONE, '#fff'], [s * 0.78, 1.6, 0], [-0.25, 0, s * -0.55]],
      [cone(0.16, 0.75, 7), [BONE, '#fff'], [s * 1.38, 2.15, -0.12], [-0.2, 0, s * 0.15]],
      [cone(0.13, 0.55, 6), '#fffaf0', [s * 0.5, 0.02, 1.25], [PI, 0, 0]],
      [cone(0.09, 0.34, 6), '#fffaf0', [s * 0.22, 0.1, 1.36], [PI, 0, 0]],
      [cone(0.3, 0.8, 5), '#e8602c', [s * 1.18, 0.5, -0.1], [0, 0, s * -1.6]],
    ]),
    ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) => [cone(0.2, 0.95, 5), x ? RED : '#ff7a3a', [x, 1.35 - Math.abs(x) * 0.4, -0.3], [-0.6, 0, -x * 1.2]]),
  ])
  head.position.set(0, 3.7, 0.25)
  const jaw = mesh([
    [box(1.15, 0.28, 0.9), ['#2d7a58', '#4fb97b'], [0, -0.1, 0.5]],
    [box(0.9, 0.08, 0.75), '#d0445a', [0, 0.06, 0.5]],
    [cone(0.1, 0.36, 6), '#fffaf0', [-0.42, 0.2, 0.85]],
    [cone(0.1, 0.36, 6), '#fffaf0', [0.42, 0.2, 0.85]],
  ])
  jaw.position.set(0, 0.12, 0.45)
  head.add(jaw)
  const arm = () => mesh([
    [tube(0.36, 0.42, 1.2, 10), SCALE, [0, -0.55, 0]],
    [ball(0.58, 12, 10), ['#1f5b46', '#4fb97b'], [0, -1.4, 0.05], [0, 0, 0], [1, 1.05, 1]],
    [tube(0.47, 0.47, 0.24, 12), GOLD, [0, -0.95, 0]],
    ...[-0.3, 0, 0.3].map((x) => [cone(0.13, 0.5, 6), BONE, [x, -1.85, 0.3], [PI - 0.5, 0, 0]]),
  ])
  const armL = arm(), armR = arm()
  armL.position.set(-1.6, 3.1, 0)
  armR.position.set(1.6, 3.1, 0)
  root.add(torso, head, armL, armR)
  const tail = Array.from({ length: 9 }, (_, i) => {
    const s = 1.12 - i * 0.105
    return mesh([
      [ball(s, 12, 9), SCALE, [0, s * 0.72, 0], [0, 0, 0], [1, 0.8, 1.15]],
      [cone(0.24 * s, 0.7 * s, 5), RED, [0, s * 1.6, 0], [-0.4, 0, 0]],
    ])
  })
  return { root, torso, head, jaw, armL, armR, tail }
}

// --- projectiles and pickups --------------------------------------------
export const ITEM_PARTS = {
  arrow: () => [
    [tube(0.045, 0.045, 1.3, 6), glow(GOLD, 1.5), [0, 0, 0], [PI / 2, 0, 0]],
    [cone(0.16, 0.42, 6), glow('#fff0a0', 1.8), [0, 0, 0.8], [PI / 2, 0, 0]],
    [box(0.36, 0.03, 0.34), RED, [0, 0, -0.55]],
    [box(0.03, 0.36, 0.34), RED, [0, 0, -0.55]],
  ],
  rocket: () => [
    [tube(0.17, 0.17, 0.8, 10), [RED, '#ff5a45'], [0, 0, 0], [PI / 2, 0, 0]],
    [tube(0.18, 0.18, 0.12, 10), GOLD, [0, 0, 0.25], [PI / 2, 0, 0]],
    [tube(0.18, 0.18, 0.12, 10), GOLD, [0, 0, -0.25], [PI / 2, 0, 0]],
    [cone(0.22, 0.4, 10), GOLD, [0, 0, 0.58], [PI / 2, 0, 0]],
    [ball(0.16, 8, 6), glow('#ffb347', 3), [0, 0, -0.5], [0, 0, 0], [1, 1, 1.9]],
  ],
  spit: () => [[ball(0.32, 10, 8), glow('#c55cf0', 1.7)], [ball(0.17, 8, 6), glow('#efb0ff', 2), [0, 0.06, -0.34]]],
  fire: () => [
    [ball(0.42, 10, 8), glow('#ff6a1f', 2)],
    [cone(0.34, 1.0, 8), glow('#ffc23a', 2.2), [0, 0, -0.55], [-PI / 2, 0, 0]],
  ],
  drum: () => [
    [tube(0.66, 0.66, 0.1, 22), ['#8a5a1f', '#d99a34']],
    [new THREE.TorusGeometry(0.62, 0.07, 6, 22), glow(GOLD, 1.25), [0, 0.03, 0], [PI / 2, 0, 0]],
    [new THREE.TorusGeometry(0.4, 0.035, 5, 20), glow('#ffd36a', 1.35), [0, 0.07, 0], [PI / 2, 0, 0]],
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * PI * 2
      return [cone(0.07, 0.3, 3), glow('#fff0a8', 1.7), [Math.sin(a) * 0.17, 0.08, Math.cos(a) * 0.17], [PI / 2, 0, -a]]
    }),
    [ball(0.1, 8, 6), glow('#fff0a8', 1.8), [0, 0.08, 0]],
  ],
  gem: () => [[new THREE.OctahedronGeometry(0.24), '#ffffff', [0, 0, 0], [0, 0, 0], [0.8, 1.25, 0.8]]],
  rice: () => [
    [ball(0.42, 14, 10), ['#4a2c22', '#86523a'], [0, 0.42, 0], [0, 0, 0], [1.1, 0.85, 1.1]],
    [tube(0.42, 0.36, 0.12, 14), '#6b3f2c', [0, 0.74, 0]],
    [ball(0.38, 12, 8), glow('#fff6e2', 1.15), [0, 0.78, 0], [0, 0, 0], [1, 0.75, 1]],
    [new THREE.TorusGeometry(0.1, 0.035, 5, 10), GOLD, [-0.5, 0.5, 0]],
    [new THREE.TorusGeometry(0.1, 0.035, 5, 10), GOLD, [0.5, 0.5, 0]],
  ],
  magnet: () => [
    [ball(0.38, 14, 10), [glow('#37c9ff', 1.3), glow('#c8f6ff', 1.6)], [0, 0.6, 0]],
    [new THREE.TorusGeometry(0.56, 0.05, 6, 20), GOLD, [0, 0.6, 0], [1.2, 0, 0]],
  ],
  chest: () => [
    [box(1.35, 0.7, 0.9), ['#7c1f1a', '#c23427'], [0, 0.38, 0]],
    [tube(0.46, 0.46, 1.35, 14), ['#8f251d', '#dc4433'], [0, 0.74, 0], [0, 0, PI / 2], [0.85, 1, 1]],
    ...[-0.5, 0, 0.5].map((x) => [tube(0.49, 0.49, 0.13, 14), GOLD, [x, 0.74, 0], [0, 0, PI / 2], [0.88, 1, 1]]),
    [box(1.42, 0.12, 0.98), GOLD, [0, 0.68, 0]],
    [box(0.28, 0.34, 0.12), glow('#ffe07a', 1.4), [0, 0.62, 0.5]],
  ],
}

// --- scenery ---------------------------------------------------------------
const leaves = (list, low, high) => list.map(([x, y, z, r]) => [lump(r, 2), [low, high], [x, y, z], [x, y, z], [1, 0.8, 1]])

export const PROP_PARTS = {
  tree: () => [
    [tube(0.24, 0.42, 2.6, 8), ['#5d3524', '#8a5433'], [0, 1.2, 0]],
    [tube(0.1, 0.16, 1.3, 6), '#7a482d', [0.45, 2.3, 0], [0, 0, -0.8]],
    ...leaves([[0, 3.7, 0, 1.55], [1.05, 3.1, 0.3, 1.05], [-1.0, 3.2, -0.3, 1.1], [0.1, 3.2, -1.0, 1.0], [-0.2, 3.0, 1.0, 0.95]], '#2f7d32', '#8fd14a'),
    ...[[0.9, 2.7, 1.1], [-0.7, 2.9, 1.3], [1.6, 3.2, -0.2], [-1.6, 3.0, 0.3], [0.2, 2.5, -1.6]].map((p) => [ball(0.16, 8, 7), '#ff9a2e', p]),
  ],
  bamboo: () => Array.from({ length: 8 }, (_, i) => {
    const a = i * 2.4, r = 0.25 + (i % 3) * 0.28, h = 4.6 + ((i * 7) % 5) * 0.6
    const x = Math.cos(a) * r, z = Math.sin(a) * r, tilt = 0.05 + (i % 3) * 0.04
    const lean = [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt]
    const topX = x + Math.cos(a) * h * tilt, topZ = z + Math.sin(a) * h * tilt
    return [
      [tube(0.075, 0.1, h, 6), ['#5f9a35', '#b7d35a'], [(x + topX) / 2, h / 2, (z + topZ) / 2], lean],
      ...[0.3, 0.6].map((k) => [tube(0.12, 0.12, 0.05, 6), '#d9e58a', [x + (topX - x) * k, h * k, z + (topZ - z) * k], lean]),
      ...[0, 1, 2].map((j) => {
        const b = a + j * 2.1
        return [cone(0.3, 1.5, 4), ['#3f8a34', '#a4d24c'], [topX + Math.cos(b) * 0.55, h - 0.3 - j * 0.5, topZ + Math.sin(b) * 0.55], [Math.sin(b) * 1.9, 0, -Math.cos(b) * 1.9], [1, 1, 0.45]]
      }),
    ]
  }).flat(),
  hay: () => [
    [lathe([[0, 2.9], [0.35, 2.6], [1.05, 1.9], [1.5, 1.0], [1.45, 0.3], [1.2, 0]].reverse(), 14), ['#c48a35', '#f6d070']],
    [tube(0.07, 0.07, 3.6, 6), WOOD, [0, 1.8, 0]],
    [tube(0.62, 0.7, 0.14, 12), '#a8712b', [0, 2.35, 0]],
  ],
  rock: () => [
    [lump(1, 1), ['#6b7280', '#b8c0bd'], [0, 0.5, 0], [0.3, 0.7, 0.2], [1.1, 0.95, 0.9]],
    [lump(0.55, 1), ['#6b7280', '#a4adac'], [0.85, 0.28, 0.4], [1, 0.2, 0.5]],
    [ball(0.62, 10, 6), '#74b34a', [-0.05, 1.18, 0], [0, 0, 0], [1, 0.4, 0.9]],
  ],
  jar: () => [
    [lathe([[0.3, 1.15], [0.36, 1.08], [0.27, 0.98], [0.5, 0.7], [0.52, 0.45], [0.34, 0.02], [0, 0]].reverse(), 14), ['#6e3a26', '#b5673c']],
    [tube(0.31, 0.31, 0.1, 12), RED, [0, 1.17, 0]],
    [lathe([[0.2, 0.75], [0.25, 0.7], [0.36, 0.45], [0.22, 0], [0, 0]].reverse(), 12), ['#5a3021', '#96553a'], [0.68, 0, 0.3]],
  ],
  lantern: () => [
    [tube(0.07, 0.1, 3.4, 7), ['#5f9a35', '#b7d35a'], [0, 1.7, 0]],
    [tube(0.05, 0.05, 0.95, 6), '#9dbb4a', [0, 3.2, 0.4], [PI / 2, 0, 0]],
    [ball(0.36, 14, 10), [glow('#ff4a26', 1.5), glow('#ffa63a', 1.7)], [0, 2.6, 0.75], [0, 0, 0], [1, 1.15, 1]],
    [tube(0.17, 0.17, 0.09, 10), GOLD, [0, 3.03, 0.75]],
    [tube(0.17, 0.17, 0.09, 10), GOLD, [0, 2.18, 0.75]],
    [cone(0.08, 0.42, 6), RED, [0, 1.95, 0.75], [PI, 0, 0]],
  ],
  house: () => [
    [box(5.2, 0.4, 4.2), '#b9a184', [0, 0.1, 0]],
    [box(4.4, 2.3, 3.4), ['#c98f4e', '#ecc27a'], [0, 1.3, 0]],
    ...[-2.2, -0.75, 0.75, 2.2].flatMap((x) => [[tube(0.11, 0.13, 2.4, 7), WOOD, [x, 1.4, 1.85]], [tube(0.11, 0.13, 2.4, 7), WOOD, [x, 1.4, -1.85]]]),
    [box(1.15, 1.75, 0.2), '#4a2a1e', [0, 1.1, 1.72]],
    [box(0.85, 0.7, 0.2), '#4a2a1e', [-1.45, 1.5, 1.72]],
    [box(0.85, 0.7, 0.2), '#4a2a1e', [1.45, 1.5, 1.72]],
    [cone(4.1, 2.5, 4), ['#a8712b', '#eec468'], [0, 3.55, 0], [0, PI / 4, 0], [1, 1, 0.8]],
    [cone(4.35, 0.75, 4), ['#8a5a22', '#cf9a45'], [0, 2.62, 0], [0, PI / 4, 0], [1, 1, 0.8]],
    [tube(0.16, 0.16, 1.7, 8), '#8a5a22', [0, 4.72, 0], [0, 0, PI / 2]],
  ],
  gate: () => [
    ...[-2.7, 2.7].flatMap((x) => [
      [box(1.3, 4.4, 1.3), ['#c9b18a', '#f3e3bd'], [x, 2.2, 0]],
      [box(1.6, 0.5, 1.6), '#a58d6c', [x, 0.25, 0]],
      [box(0.7, 2.2, 0.1), RED, [x, 2.5, 0.68]],
      [box(0.7, 2.2, 0.1), RED, [x, 2.5, -0.68]],
      [box(1.55, 0.3, 1.55), '#a58d6c', [x, 4.4, 0]],
    ]),
    [box(6.9, 1.0, 1.1), ['#c9b18a', '#f3e3bd'], [0, 4.7, 0]],
    [box(2.6, 0.72, 0.14), '#7c1f1a', [0, 4.7, 0.58]],
    [box(2.6, 0.72, 0.14), '#7c1f1a', [0, 4.7, -0.58]],
    [cone(5.7, 1.5, 4), ['#7e2d20', TILE], [0, 5.95, 0], [0, PI / 4, 0], [1, 1, 0.36]],
    [box(3.2, 0.95, 0.9), '#f3e3bd', [0, 6.6, 0]],
    [cone(3.2, 1.4, 4), ['#7e2d20', '#c4553b'], [0, 7.65, 0], [0, PI / 4, 0], [1, 1, 0.42]],
    ...[-1, 1].flatMap((s) => [
      [cone(0.24, 1.1, 5), TILE, [s * 4.1, 5.6, 0], [0, 0, s * -0.7]],
      [cone(0.18, 0.8, 5), TILE, [s * 2.3, 7.35, 0], [0, 0, s * -0.7]],
    ]),
    [ball(0.3, 10, 8), glow(GOLD, 1.2), [0, 8.5, 0]],
  ],
  banyan: () => [
    [tube(1.35, 2.3, 5.2, 11), ['#5a3a2a', '#8d6346'], [0, 2.4, 0]],
    ...Array.from({ length: 9 }, (_, i) => {
      const a = i * 0.7, r = 1.7 + (i % 3) * 0.3
      return [tube(0.16, 0.42, 4.8, 6), ['#5a3a2a', '#9a7050'], [Math.cos(a) * r, 2.2, Math.sin(a) * r], [Math.sin(a) * -0.16, 0, Math.cos(a) * 0.16]]
    }),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = i * 0.9 + 0.3, r = 3.4 + (i % 2) * 1.2
      return [tube(0.05, 0.07, 3.8, 5), '#9a7050', [Math.cos(a) * r, 4.6, Math.sin(a) * r]]
    }),
    ...leaves([[0, 8.6, 0, 3.5], [3.2, 7.3, 0.6, 2.6], [-3.1, 7.4, 1.0, 2.7], [0.5, 7.2, 3.3, 2.5], [-0.6, 7.4, -3.2, 2.7], [2.4, 7.8, -2.4, 2.2], [-2.6, 7.9, -2.0, 2.1]], '#1f6636', '#74bf43'),
    // Shrine where Thạch Sanh stood guard.
    [box(1.9, 0.5, 1.5), '#a58d6c', [0, 0.2, 3.3]],
    [box(1.4, 1.2, 1.0), ['#c9b18a', '#f3e3bd'], [0, 1.0, 3.2]],
    [box(0.7, 0.8, 0.14), '#7c1f1a', [0, 0.95, 3.72]],
    [ball(0.13, 8, 6), glow('#ffb347', 2.5), [0, 0.85, 3.82]],
    [cone(1.5, 0.85, 4), ['#7e2d20', TILE], [0, 2.0, 3.2], [0, PI / 4, 0], [1, 1, 0.8]],
  ],
  buffalo: () => [
    [ball(0.85, 14, 10), ['#3d3f4c', '#6c7080'], [0, 1.15, 0], [0, 0, 0], [0.95, 0.85, 1.45]],
    [ball(0.5, 12, 9), ['#3d3f4c', '#6c7080'], [0, 1.35, 1.45], [0, 0, 0], [0.85, 0.85, 1.1]],
    [ball(0.3, 10, 8), '#8f8a92', [0, 1.18, 1.95], [0, 0, 0], [1.1, 0.8, 0.8]],
    ...[-1, 1].flatMap((s) => [
      [tube(0.07, 0.13, 0.75, 7), BONE, [s * 0.6, 1.72, 1.35], [0, 0, s * -1.25]],
      [cone(0.07, 0.6, 7), BONE, [s * 1.05, 2.0, 1.3], [0, 0, s * -0.25]],
      [ball(0.07, 7, 6), '#140d10', [s * 0.3, 1.48, 1.85]],
      [tube(0.18, 0.15, 0.85, 8), '#4a4d5b', [s * 0.42, 0.42, 0.75]],
      [tube(0.18, 0.15, 0.85, 8), '#4a4d5b', [s * 0.42, 0.42, -0.75]],
    ]),
    [tube(0.04, 0.03, 0.8, 5), '#4a4d5b', [0, 1.0, -1.28], [-0.25, 0, 0]],
  ],
}
