// Every shape in the game, built from primitives with baked vertex colours.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const U = {
  uTime: { value: 0 },
  uPlayer: { value: new THREE.Vector3() },
}

export const box = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.22)
export const ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b)
export const tube = (top, bottom, h, n = 10) => new THREE.CylinderGeometry(top, bottom, h, n)
export const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n)
export const lump = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail)
const lathe = (points, n = 14) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), n)

export const glow = (hex, k) => new THREE.Color(hex).multiplyScalar(k)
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
        outgoingLight=mix(outgoingLight,vec3(1.12,1.04,.92),clamp(vFx.y,0.,1.)*.8);` : ''}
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
export const SKIN = '#d98e56', HAIR = '#1d1518', RED = '#d6312b', GOLD = '#f5b52e', IRON = '#b9c7d1'
export const WOOD = '#8a5433', STRAW = '#e3b75a', BONE = '#f6e8c8', TILE = '#a9432f'
export const PI = Math.PI

// --- hero ----------------------------------------------------------------
const AXE = [
  [tube(0.045, 0.055, 1.7, 8), [WOOD, '#a86b3f'], [0, 0.35, 0]],
  [tube(0.075, 0.075, 0.22, 8), RED, [0, -0.3, 0]],
  [box(0.16, 0.34, 0.2), '#6c7780', [0, 1.02, 0]],
  [tube(0.44, 0.44, 0.09, 18), [IRON, '#eef6fa'], [0, 1.02, 0.3], [0, 0, PI / 2], [1, 1, 0.75]],
  [cone(0.1, 0.32, 6), GOLD, [0, 1.02, -0.2], [-PI / 2, 0, 0]],
]
export const axeGeometry = () => build(AXE)

const STAFF = [
  [tube(0.055, 0.065, 2.3, 8), ['#6f9a35', '#d3d86a'], [0, 0.35, 0]],
  ...[-0.55, -0.1, 0.35, 0.8, 1.25].map((y) => [tube(0.075, 0.075, 0.05, 8), '#e6e39a', [0, y, 0]]),
  [cone(0.1, 0.4, 6), [IRON, '#eef6fa'], [0, 1.68, 0]],
]
export const staffGeometry = () => build(STAFF)
export const spikeGeometry = () => build([[cone(0.2, 1.7, 7), ['#5f8a2f', '#e4e58a'], [0, 0.85, 0]], [tube(0.17, 0.2, 0.07, 8), '#f0eeb0', [0, 0.45, 0]]])

const eye = (y, z) => [-1, 1].map((s) => [ball(0.06, 8, 8), '#140d10', [s * 0.14, y, z], [0, 0, 0], [0.8, 1.35, 0.6]])
const ears = [-1, 1].map((s) => [ball(0.09, 8, 8), SKIN, [s * 0.4, 0.28, 0]])
const STEEL = ['#5d6a76', '#aebcc6'], PLATE = ['#74828e', '#d3dde3'], MOSS = ['#3a5a2f', '#6f9a4a'], TEAL = ['#17607a', '#3fb0b8'], LINEN = ['#d8c8a0', '#fff6e0'], LEAF = '#7c4a2c', FAIR = ['#e2a06c', '#f6c698']

// What each character is made of. Limbs hang from their joint, so they can swing.
const BODIES = {
  sanh: {
    torso: () => [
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
    ],
    head: () => [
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
    ],
    arm: () => [
      [tube(0.1, 0.095, 0.42, 9), [SKIN, '#eaa66c'], [0, -0.2, 0]],
      [ball(0.13, 10, 8), [SKIN, '#eaa66c'], [0, -0.46, 0]],
      [tube(0.115, 0.115, 0.12, 9), GOLD, [0, -0.32, 0]],
    ],
    leg: () => [
      [tube(0.13, 0.11, 0.42, 9), [SKIN, '#eaa66c'], [0, -0.2, 0]],
      [box(0.22, 0.12, 0.34), '#5a3423', [0, -0.45, 0.05]],
    ],
    held: AXE, grip: [1.75, 0.92], size: 1.12,
  },
  giong: {
    torso: () => [
      [ball(0.4), STEEL, [0, 1.0, 0], [0, 0, 0], [1.08, 1.05, 0.85]],
      ...[0, 1, 2].map((i) => [box(0.6 - i * 0.05, 0.15, 0.12), PLATE, [0, 1.2 - i * 0.16, 0.31 - i * 0.01], [-0.1 + i * 0.08, 0, 0]]),
      [ball(0.09, 8, 8), glow(GOLD, 1.2), [0, 1.2, 0.39]],
      ...[-1, 1].flatMap((s) => [
        [ball(0.22, 12, 8), PLATE, [s * 0.44, 1.24, 0], [0, 0, s * -0.3], [1.1, 0.75, 1.1]],
        [cone(0.07, 0.2, 6), GOLD, [s * 0.5, 1.42, 0], [0, 0, s * -0.4]],
        [box(0.26, 0.36, 0.08), STEEL, [s * 0.2, 0.44, 0.3], [-0.12, 0, s * 0.08]],
      ]),
      [tube(0.39, 0.43, 0.15, 14), GOLD, [0, 0.72, 0], [0, 0, 0], [1, 1, 0.88]],
      [tube(0.4, 0.47, 0.28, 12), STEEL, [0, 0.55, 0], [0, 0, 0], [1, 1, 0.9]],
      // Short red cape.
      [box(0.66, 0.8, 0.07), ['#a5201b', '#ef4c3c'], [0, 0.88, -0.4], [0.16, 0, 0]],
    ],
    head: () => [
      [ball(0.4, 18, 14), FAIR, [0, 0.32, 0], [0, 0, 0], [1, 0.95, 0.95]],
      [ball(0.44, 18, 12), PLATE, [0, 0.45, -0.05], [-0.18, 0, 0], [1.02, 0.86, 1]],
      [tube(0.45, 0.46, 0.09, 20), GOLD, [0, 0.45, 0], [0.06, 0, 0], [1.01, 1, 1.02]],
      [box(0.09, 0.3, 0.1), GOLD, [0, 0.62, 0.36], [-0.5, 0, 0]],
      ...[0, 1, 2, 3].map((i) => [cone(0.13 - i * 0.015, 0.5, 6), [RED, '#ff7a4a'], [0, 0.95 - i * 0.1, -0.06 - i * 0.14], [-0.4 - i * 0.42, 0, 0]]),
      ...eye(0.25, 0.37),
      [box(0.15, 0.04, 0.05), HAIR, [-0.15, 0.37, 0.37], [0, 0, -0.25]],
      [box(0.15, 0.04, 0.05), HAIR, [0.15, 0.37, 0.37], [0, 0, 0.25]],
      ...ears,
    ],
    arm: () => [
      [tube(0.12, 0.11, 0.42, 9), STEEL, [0, -0.2, 0]],
      [ball(0.14, 10, 8), FAIR, [0, -0.46, 0]],
      [tube(0.14, 0.13, 0.16, 9), GOLD, [0, -0.33, 0]],
    ],
    leg: () => [
      [tube(0.15, 0.13, 0.42, 9), STEEL, [0, -0.2, 0]],
      [box(0.25, 0.14, 0.38), ['#4a545e', '#8b99a4'], [0, -0.45, 0.05]],
    ],
    held: STAFF, grip: [1.35, 0.85], size: 1.24,
  },
  tam: {
    torso: () => [
      [ball(0.31), FAIR, [0, 1.05, 0], [0, 0, 0], [1, 1, 0.8]],
      [box(0.36, 0.42, 0.14), [RED, '#ff6a5a'], [0, 0.98, 0.2], [-0.05, 0, 0]],
      ...[-1, 1].flatMap((s) => [
        [box(0.2, 0.62, 0.42), [LEAF, '#a5683c'], [s * 0.25, 0.94, 0], [0, 0, s * 0.1]],
        [box(0.17, 0.62, 0.05), [LEAF, '#a5683c'], [s * 0.19, 0.42, 0.31], [-0.14, 0, s * 0.12]],
      ]),
      [box(0.56, 0.6, 0.14), [LEAF, '#a5683c'], [0, 0.98, -0.18]],
      [box(0.5, 0.68, 0.05), [LEAF, '#a5683c'], [0, 0.44, -0.36], [0.14, 0, 0]],
      [tube(0.3, 0.33, 0.13, 14), ['#2f8f6b', '#58c793'], [0, 0.74, 0], [0, 0, 0], [1, 1, 0.85]],
      [box(0.09, 0.4, 0.04), '#58c793', [0.1, 0.52, 0.36], [-0.12, 0, 0.1]],
      [tube(0.3, 0.44, 0.52, 14), ['#241a2c', '#4a3857'], [0, 0.42, 0], [0, 0, 0], [1, 1, 0.9]],
    ],
    head: () => [
      [ball(0.38, 18, 14), FAIR, [0, 0.32, 0], [0, 0, 0], [0.98, 0.98, 0.94]],
      [ball(0.41, 18, 12), ['#2a1c24', '#54384a'], [0, 0.4, -0.06], [-0.2, 0, 0], [1.03, 0.94, 1]],
      // The crow's-beak scarf comes to a point over the forehead.
      [cone(0.22, 0.34, 4), ['#2a1c24', '#54384a'], [0, 0.68, 0.24], [0.9, PI / 4, 0], [1.4, 1, 0.6]],
      [new THREE.TorusGeometry(0.39, 0.045, 6, 22), ['#2f8f6b', '#58c793'], [0, 0.46, -0.02], [PI / 2 - 0.35, 0, 0]],
      // Long hair: a lock beside each cheek and a tail down the back.
      ...[-1, 1].map((s) => [ball(0.1, 9, 8), HAIR, [s * 0.34, 0.1, 0.1], [0, 0, s * 0.12], [0.75, 2.6, 0.9]]),
      [ball(0.24, 12, 10), HAIR, [0, -0.08, -0.3], [0.12, 0, 0], [1.05, 2.1, 0.6]],
      [tube(0.15, 0.15, 0.07, 10), RED, [0, -0.32, -0.33], [0.12, 0, 0], [1.15, 1, 0.7]],
      // Lotus behind one ear.
      ...[0, 1, 2, 3, 4].map((i) => [ball(0.075, 7, 6), ['#ff6fa0', '#ffd3e2'], [0.38 + Math.cos(i * 1.257) * 0.02, 0.5 + Math.sin(i * 1.257) * 0.085, 0.14 + Math.cos(i * 1.257) * 0.085]]),
      [ball(0.05, 7, 6), GOLD, [0.43, 0.5, 0.14]],
      ...[-1, 1].map((s) => [box(0.11, 0.025, 0.03), HAIR, [s * 0.18, 0.36, 0.34], [0, 0, s * 0.35]]),
      ...eye(0.27, 0.34),
      ...[-1, 1].map((s) => [ball(0.06, 8, 6), '#ff8f84', [s * 0.23, 0.18, 0.3], [0, 0, 0], [1.1, 0.6, 0.4]]),
    ],
    arm: () => [
      [tube(0.11, 0.13, 0.36, 9), [LEAF, '#a5683c'], [0, -0.17, 0]],
      [ball(0.1, 10, 8), FAIR, [0, -0.42, 0]],
      [tube(0.085, 0.085, 0.06, 9), glow('#58e0a0', 1.1), [0, -0.35, 0]],
    ],
    leg: () => [
      [tube(0.09, 0.08, 0.34, 8), FAIR, [0, -0.24, 0]],
      [box(0.18, 0.09, 0.3), '#c79a4c', [0, -0.45, 0.05]],
    ],
    size: 1.06,
  },
  // Lord of Mount Tản: fur, bark-green cloth, and the staff that moves mountains.
  son: {
    torso: () => [
      [ball(0.38), [SKIN, '#eaa66c'], [0, 0.99, 0], [0, 0, 0], [1.06, 1.05, 0.82]],
      [box(0.7, 0.5, 0.18), MOSS, [0, 1.0, -0.22]],
      ...[-1, 1].flatMap((s) => [
        [box(0.25, 0.5, 0.5), MOSS, [s * 0.28, 1.0, 0], [0, 0, s * -0.07]],
        // Boulders for shoulder guards, with moss on top.
        [lump(0.24, 1), ['#6b6a64', '#b8b2a2'], [s * 0.47, 1.28, 0], [s, 0.4, 0]],
        [ball(0.16, 8, 6), '#74b34a', [s * 0.48, 1.44, 0], [0, 0, 0], [1.1, 0.45, 1]],
      ]),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => [ball(0.13, 8, 6), ['#8a6a4a', '#d8bf98'], [Math.sin((i - 3) * 0.5) * 0.4, 1.28, Math.cos((i - 3) * 0.5) * -0.3 + 0.02]]),
      [tube(0.37, 0.4, 0.14, 14), '#8a5a22', [0, 0.72, 0], [0, 0, 0], [1, 1, 0.86]],
      [ball(0.1, 8, 6), glow('#8fe05a', 1.3), [0, 0.73, 0.35]],
      [tube(0.37, 0.45, 0.28, 12), MOSS, [0, 0.56, 0], [0, 0, 0], [1, 1, 0.9]],
      [box(0.26, 0.42, 0.06), ['#8a5a22', '#c98f4e'], [0, 0.42, 0.36], [-0.1, 0, 0]],
    ],
    head: () => [
      [ball(0.4, 18, 14), [SKIN, '#eaa66c'], [0, 0.32, 0], [0, 0, 0], [1, 0.95, 0.95]],
      [ball(0.43, 18, 12), HAIR, [0, 0.43, -0.07], [-0.25, 0, 0], [1.03, 0.88, 1]],
      [ball(0.26, 12, 10), HAIR, [0, 0.05, -0.32], [0.1, 0, 0], [1.1, 1.7, 0.6]],
      [tube(0.43, 0.43, 0.09, 20), ['#8a5a22', '#d9a550'], [0, 0.45, 0], [0.08, 0, 0], [1.02, 1, 1.02]],
      // Three peaks of Ba Vì, worn as a crown.
      ...[-1, 0, 1].map((k) => [cone(0.12, k ? 0.3 : 0.46, 4), ['#5f8a4a', '#e8f0e0'], [k * 0.19, k ? 0.64 : 0.7, 0.33 - Math.abs(k) * 0.05], [0.1, 0, k * -0.15]]),
      [box(0.42, 0.13, 0.12), HAIR, [0, 0.06, 0.32]],
      [cone(0.16, 0.26, 6), HAIR, [0, -0.06, 0.32], [PI, 0, 0]],
      ...eye(0.27, 0.36),
      ...[-1, 1].map((s) => [box(0.16, 0.05, 0.05), HAIR, [s * 0.15, 0.39, 0.36], [0, 0, s * 0.18]]),
      ...ears,
    ],
    arm: () => [
      [tube(0.11, 0.1, 0.42, 9), [SKIN, '#eaa66c'], [0, -0.2, 0]],
      [ball(0.14, 10, 8), [SKIN, '#eaa66c'], [0, -0.46, 0]],
      [tube(0.13, 0.12, 0.16, 9), ['#8a6a4a', '#d8bf98'], [0, -0.34, 0]],
    ],
    leg: () => [
      [tube(0.14, 0.12, 0.42, 9), ['#3a4a2a', '#5f7a3a'], [0, -0.2, 0]],
      [box(0.24, 0.14, 0.36), ['#8a6a4a', '#d8bf98'], [0, -0.45, 0.05]],
    ],
    held: [
      [tube(0.05, 0.07, 2.0, 7), ['#5a3a26', '#a0744a'], [0, 0.3, 0]],
      [lump(0.23, 1), ['#6b6a64', '#c8c2b2'], [0, 1.42, 0]],
      [new THREE.OctahedronGeometry(0.14), glow('#9cff5a', 1.7), [0, 1.74, 0], [0, 0, 0], [0.8, 1.4, 0.8]],
      ...[0, 1, 2].map((i) => [cone(0.06, 0.36, 5), '#7a5238', [Math.sin(i * 2.094) * 0.2, 1.56, Math.cos(i * 2.094) * 0.2], [Math.cos(i * 2.094) * 0.3, 0, -Math.sin(i * 2.094) * 0.3]]),
    ],
    grip: [1.5, 0.88], size: 1.16, wide: 0.45,
  },
  // The Dragon Lord of Lạc: scales, horns, sea colours.
  long: {
    torso: () => [
      [ball(0.37), TEAL, [0, 1.0, 0], [0, 0, 0], [1.06, 1.05, 0.82]],
      ...[0, 1, 2].flatMap((r) => [-1, 0, 1].map((k) => [cone(0.12, 0.2, 4), r % 2 ? '#5fd8d0' : '#2f9aa8', [k * 0.18 + (r % 2 ? 0.06 : 0), 1.2 - r * 0.17, 0.3 - Math.abs(k) * 0.05], [PI - 0.2, PI / 4, 0], [1, 1, 0.4]])),
      ...[-1, 1].flatMap((s) => [
        [ball(0.2, 12, 8), ['#c9a052', '#ffe9a0'], [s * 0.42, 1.26, 0], [0, 0, s * -0.3], [1.15, 0.75, 1.1]],
        [cone(0.1, 0.36, 4), '#5fd8d0', [s * 0.58, 1.36, -0.05], [0, 0, s * -0.9], [1, 1, 0.5]],
        [box(0.2, 0.5, 0.06), ['#c9a052', TEAL[1]], [s * 0.2, 0.4, 0.31], [-0.14, 0, s * 0.1]],
      ]),
      [tube(0.36, 0.39, 0.14, 14), GOLD, [0, 0.72, 0], [0, 0, 0], [1, 1, 0.86]],
      [ball(0.1, 10, 8), glow('#7af0ff', 1.4), [0, 0.73, 0.35]],
      [tube(0.37, 0.46, 0.3, 12), TEAL, [0, 0.55, 0], [0, 0, 0], [1, 1, 0.9]],
      [box(0.7, 0.95, 0.06), ['#17607a', '#e8fbff'], [0, 0.82, -0.42], [0.2, 0, 0]],
    ],
    head: () => [
      [ball(0.4, 18, 14), FAIR, [0, 0.32, 0], [0, 0, 0], [1, 0.95, 0.95]],
      [ball(0.425, 18, 12), ['#1d2a3a', '#2f5a6a'], [0, 0.42, -0.06], [-0.25, 0, 0], [1.02, 0.88, 1]],
      [ball(0.23, 12, 10), ['#1d2a3a', '#2f5a6a'], [0, 0, -0.32], [0.15, 0, 0], [1, 2.0, 0.6]],
      [tube(0.43, 0.43, 0.08, 20), GOLD, [0, 0.45, 0], [0.08, 0, 0], [1.02, 1, 1.02]],
      [new THREE.OctahedronGeometry(0.1), glow('#7af0ff', 1.6), [0, 0.54, 0.42]],
      // Dragon horns, branching once.
      ...[-1, 1].flatMap((s) => [
        [cone(0.07, 0.62, 6), ['#c9a052', '#fff4c0'], [s * 0.24, 0.94, -0.06], [-0.4, 0, s * -0.35]],
        [cone(0.045, 0.3, 5), '#fff4c0', [s * 0.38, 0.92, 0.0], [0.2, 0, s * -0.95]],
        [box(0.15, 0.04, 0.05), '#1d2a3a', [s * 0.15, 0.38, 0.36], [0, 0, s * 0.25]],
        [cone(0.1, 0.3, 4), '#5fd8d0', [s * 0.44, 0.3, -0.05], [0, 0, s * -1.3], [1, 1, 0.4]],
      ]),
      ...eye(0.27, 0.36),
      ...ears,
    ],
    arm: () => [
      [tube(0.12, 0.1, 0.42, 9), TEAL, [0, -0.2, 0]],
      [ball(0.13, 10, 8), FAIR, [0, -0.46, 0]],
      [tube(0.13, 0.12, 0.13, 9), GOLD, [0, -0.34, 0]],
    ],
    leg: () => [
      [tube(0.13, 0.12, 0.42, 9), TEAL, [0, -0.2, 0]],
      [box(0.23, 0.13, 0.35), ['#c9a052', '#ffe9a0'], [0, -0.45, 0.05]],
    ],
    held: [
      [tube(0.045, 0.05, 0.4, 7), '#1d2a3a', [0, -0.05, 0]],
      [box(0.42, 0.09, 0.14), GOLD, [0, 0.18, 0]],
      [box(0.17, 1.35, 0.05), [glow('#4fd0e8', 1.05), '#f4ffff'], [0, 0.88, 0]],
      [cone(0.12, 0.3, 4), '#f4ffff', [0, 1.68, 0], [0, PI / 4, 0], [1, 1, 0.3]],
      [ball(0.08, 8, 6), glow('#7af0ff', 1.6), [0, -0.29, 0]],
    ],
    grip: [1.7, 0.92], size: 1.15, wide: 0.43,
  },
  // Rolled sleeves, a hat on his back, and a hoe.
  tiem: {
    torso: () => [
      [ball(0.35), [SKIN, '#eaa66c'], [0, 0.99, 0], [0, 0, 0], [1.04, 1.05, 0.8]],
      ...[-1, 1].map((s) => [box(0.27, 0.58, 0.48), LINEN, [s * 0.25, 0.98, 0], [0, 0, s * -0.06]]),
      [box(0.62, 0.58, 0.16), LINEN, [0, 0.98, -0.2]],
      [tube(0.35, 0.38, 0.14, 14), ['#2f7a34', '#6fbf4a'], [0, 0.7, 0], [0, 0, 0], [1, 1, 0.86]],
      [box(0.13, 0.36, 0.05), '#6fbf4a', [0.16, 0.5, 0.36], [-0.1, 0, 0.12]],
      [tube(0.35, 0.4, 0.28, 12), ['#5a3a26', '#8a6040'], [0, 0.55, 0], [0, 0, 0], [1, 1, 0.9]],
      [cone(0.52, 0.32, 16), ['#c9a052', '#f6e6b4'], [0, 1.12, -0.42], [-1.35, 0, 0]],
      [tube(0.02, 0.02, 0.7, 4), RED, [0, 1.32, 0.14], [1.2, 0, 0]],
    ],
    head: () => [
      [ball(0.4, 18, 14), [SKIN, '#eaa66c'], [0, 0.32, 0], [0, 0, 0], [1, 0.95, 0.95]],
      [ball(0.425, 18, 12), HAIR, [0, 0.42, -0.06], [-0.22, 0, 0], [1.02, 0.86, 1]],
      [ball(0.15), HAIR, [0.05, 0.85, -0.1]],
      [tube(0.425, 0.425, 0.12, 20), ['#2f7a34', '#6fbf4a'], [0, 0.43, 0], [0.08, 0, 0], [1.02, 1, 1.02]],
      // A melon vine tucked in the headband.
      ...[-1, 0, 1].map((k) => [ball(0.13, 8, 6), ['#3f8a34', '#a4d24c'], [-0.34 + Math.abs(k) * 0.05, 0.55 + k * 0.13, 0.16 - k * 0.08], [0, 0, k * 0.6], [0.4, 1.1, 0.8]]),
      [ball(0.08, 8, 6), '#ffd24a', [-0.4, 0.58, 0.2]],
      ...eye(0.27, 0.36),
      ...[-1, 1].flatMap((s) => [[box(0.14, 0.035, 0.05), HAIR, [s * 0.15, 0.39, 0.36], [0, 0, s * -0.1]], [box(0.13, 0.03, 0.04), HAIR, [s * 0.07, 0.17, 0.385], [0, 0, s * -0.25]]]),
      ...ears,
    ],
    arm: () => [
      [tube(0.13, 0.13, 0.2, 9), LINEN, [0, -0.09, 0]],
      [tube(0.1, 0.095, 0.34, 9), [SKIN, '#eaa66c'], [0, -0.26, 0]],
      [ball(0.13, 10, 8), [SKIN, '#eaa66c'], [0, -0.46, 0]],
    ],
    leg: () => [
      [tube(0.14, 0.13, 0.24, 9), ['#5a3a26', '#8a6040'], [0, -0.1, 0]],
      [tube(0.1, 0.09, 0.24, 9), [SKIN, '#eaa66c'], [0, -0.3, 0]],
      [box(0.2, 0.1, 0.32), '#c79a4c', [0, -0.46, 0.05]],
    ],
    held: [
      [tube(0.045, 0.05, 1.9, 7), [WOOD, '#c98f4e'], [0, 0.35, 0]],
      [box(0.34, 0.09, 0.42), ['#6c7780', IRON], [0, 1.24, 0.2], [0.35, 0, 0]],
      [box(0.13, 0.17, 0.16), '#5a3a26', [0, 1.26, 0]],
    ],
    grip: [1.6, 0.88], size: 1.12, wide: 0.42,
  },
}

function horse() {
  const root = new THREE.Group()
  const FIRE = [glow('#ff5a1f', 1.7), glow('#ffd04a', 2)]
  root.add(mesh([
    [ball(0.5, 14, 10), STEEL, [0, 0.95, 0], [0, 0, 0], [0.85, 0.85, 1.5]],
    [box(0.62, 0.14, 0.7), RED, [0, 1.35, -0.05]],
    [tube(0.2, 0.32, 0.8, 9), STEEL, [0, 1.4, 0.72], [0.65, 0, 0]],
    [box(0.32, 0.34, 0.66), PLATE, [0, 1.75, 1.12], [0.3, 0, 0]],
    [tube(0.3, 0.3, 0.07, 10), GOLD, [0, 1.62, 1.28], [1.85, 0, 0], [0.72, 1, 0.72]],
    ...[-1, 1].flatMap((s) => [
      [ball(0.07, 8, 6), glow('#ff8a2a', 2.6), [s * 0.17, 1.84, 1.18]],
      [cone(0.07, 0.24, 5), PLATE, [s * 0.11, 2.04, 0.92]],
    ]),
    ...[0, 1, 2, 3, 4].map((i) => [cone(0.15, 0.62, 5), FIRE, [0, 1.98 - i * 0.16, 0.76 - i * 0.16], [-0.9, 0, 0]]),
    ...[0, 1, 2].map((i) => [cone(0.17, 0.9 - i * 0.15, 5), FIRE, [(i - 1) * 0.1, 1.05 - i * 0.05, -1.05], [-2.0 + i * 0.15, 0, (i - 1) * 0.25]]),
  ]))
  const legs = [[-0.24, 0.5], [0.24, 0.5], [-0.24, -0.48], [0.24, -0.48]].map(([x, z]) => {
    const l = mesh([[tube(0.12, 0.09, 0.62, 8), STEEL, [0, -0.3, 0]], [tube(0.12, 0.14, 0.16, 8), FIRE, [0, -0.66, 0]]])
    l.position.set(x, 0.78, z)
    root.add(l)
    return l
  })
  return { root, legs }
}

function oriole() {
  const root = new THREE.Group(), YELLOW = [glow('#ffb400', 1.15), glow('#fff06a', 1.35)]
  root.add(mesh([
    [ball(0.34, 14, 10), YELLOW, [0, 0, 0], [0, 0, 0], [0.85, 0.85, 1.4]],
    [ball(0.25, 12, 10), YELLOW, [0, 0.22, 0.42]],
    [cone(0.08, 0.28, 6), '#f0693a', [0, 0.2, 0.74], [PI / 2, 0, 0]],
    ...[-1, 1].map((s) => [ball(0.05, 7, 6), '#140d10', [s * 0.15, 0.28, 0.58]]),
    [box(0.4, 0.05, 0.12), '#1d1518', [0, 0.32, 0.5]],
    ...[-1, 0, 1].map((s) => [box(0.12, 0.04, 0.75), s ? '#1d1518' : '#ffc51f', [s * 0.1, 0.02, -0.7], [0.1, s * -0.18, 0]]),
  ]))
  const wings = [-1, 1].map((s) => {
    const w = mesh([
      [box(0.75, 0.05, 0.46), YELLOW, [s * 0.4, 0, 0]],
      ...[0, 1, 2].map((i) => [box(0.5, 0.04, 0.15), i ? '#1d1518' : '#ffc51f', [s * 0.92, 0, 0.14 - i * 0.16], [0, s * (0.1 + i * 0.16), 0]]),
    ])
    w.position.set(s * 0.18, 0.1, 0)
    root.add(w)
    return w
  })
  return { root, wings }
}

export function hero(kind) {
  const b = BODIES[kind], root = new THREE.Group(), body = new THREE.Group()
  root.add(body)
  const torso = mesh(b.torso()), head = mesh(b.head())
  head.position.y = 1.24
  const limbs = { armL: mesh(b.arm()), armR: mesh(b.arm()), legL: mesh(b.leg()), legR: mesh(b.leg()) }
  const wide = b.wide ?? (kind === 'giong' ? 0.49 : kind === 'tam' ? 0.36 : 0.43)
  limbs.armL.position.set(-wide, 1.18, 0)
  limbs.armR.position.set(wide, 1.18, 0)
  limbs.legL.position.set(-0.17, 0.52, 0)
  limbs.legR.position.set(0.17, 0.52, 0)
  let held = null
  if (b.held) {
    held = mesh(b.held)
    held.position.set(0, -0.46, 0.05)
    held.rotation.x = b.grip[0]
    held.scale.setScalar(b.grip[1])
    limbs.armR.add(held)
  }
  body.add(torso, head, ...Object.values(limbs))
  const mount = kind === 'giong' ? horse() : null, bird = kind === 'tam' ? oriole() : null
  for (const extra of [mount, bird]) if (extra) { extra.root.visible = false; root.add(extra.root) }
  root.scale.setScalar(b.size)
  return { root, body, head, held, heldSize: b.grip?.[1], grip: b.grip?.[0], mount, bird, ...limbs }
}

// --- enemies -------------------------------------------------------------
export const eyes = (x, y, z, r, color = '#fff4d0', pupil = '#1a0d10') => [-1, 1].flatMap((s) => [
  [ball(r, 10, 8), color, [s * x, y, z]],
  [ball(r * 0.52, 8, 6), pupil, [s * x * 0.94, y - r * 0.1, z + r * 0.68]],
])
export const legs = (x, top, h, color, r = 0.11) => [-1, 1].flatMap((s) => [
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
  lon: () => [
    [ball(0.6, 14, 10), ['#4a2c26', '#8a5844'], [0, 0.72, -0.1], [0, 0, 0], [0.88, 0.85, 1.3]],
    [ball(0.42, 12, 9), ['#5a362c', '#96624a'], [0, 0.72, 0.68], [0, 0, 0], [0.95, 0.9, 1.05]],
    [tube(0.2, 0.25, 0.32, 10), '#d98a7a', [0, 0.62, 1.12], [PI / 2, 0, 0]],
    [ball(0.045, 6, 5), '#3a1512', [-0.08, 0.64, 1.28]],
    [ball(0.045, 6, 5), '#3a1512', [0.08, 0.64, 1.28]],
    ...eyes(0.2, 0.92, 0.94, 0.09, glow('#ffd23a', 1.4)),
    ...[-1, 1].flatMap((s) => [
      [cone(0.075, 0.46, 6), [BONE, '#fff'], [s * 0.27, 0.7, 1.14], [0.5, 0, s * -0.55]],
      [cone(0.13, 0.32, 5), '#5a362c', [s * 0.33, 1.12, 0.58], [-0.2, 0, s * -0.5]],
    ]),
    ...[0, 1, 2, 3, 4].map((i) => [cone(0.12, 0.46, 5), ['#1d1518', '#e8602c'], [0, 1.28 - Math.abs(i - 1.5) * 0.06, 0.45 - i * 0.28], [-0.5, 0, 0]]),
    ...[[-1, 0.5, 1], [1, 0.5, -1], [-1, -0.42, -1], [1, -0.42, 1]].map(([x, z, k]) => [tube(0.12, 0.09, 0.42, 7), '#3a221e', [x * 0.3, 0.22, z], [0, 0, 0], 1, [k * 1.1, 0.5, 0]]),
    [tube(0.03, 0.02, 0.35, 5), '#5a362c', [0, 0.95, -0.92], [-0.9, 0, 0]],
  ],
  bo: () => [
    [ball(0.5, 14, 10), ['#3a1014', '#b3261c'], [0, 0.55, -0.08], [0, 0, 0], [1.02, 0.82, 1.15]],
    [box(0.05, 0.12, 1.0), glow('#ffb02e', 2), [0, 0.92, -0.08]],
    ...[[-0.26, 0.86, 0.1], [0.28, 0.84, -0.12], [-0.2, 0.86, -0.36], [0.2, 0.9, 0.24]].map((p) => [ball(0.1, 8, 6), glow('#ff8a1f', 2.1), p, [0, 0, 0], [1, 0.5, 1]]),
    [ball(0.27, 10, 8), '#1d1015', [0, 0.5, 0.5]],
    ...eyes(0.15, 0.6, 0.68, 0.08, glow('#ffe27a', 1.6)),
    ...[-1, 1].flatMap((s) => [
      [tube(0.02, 0.03, 0.4, 5), '#1d1015', [s * 0.14, 0.84, 0.66], [0.6, 0, s * -0.4]],
      [ball(0.07, 7, 6), glow('#ffb02e', 2.6), [s * 0.22, 1.02, 0.78]],
      ...[-0.3, 0.02, 0.32].map((z, i) => [cone(0.06, 0.46, 5), '#1d1015', [s * 0.52, 0.22, z], [PI, 0, s * -0.55], 1, [(i % 2 ? 1 : -1) * s * 0.7, 0.45, 0]]),
    ]),
  ],
  rom: () => [
    [tube(0.07, 0.08, 1.5, 7), WOOD, [0, 0.75, -0.02]],
    [cone(0.46, 0.95, 10), ['#b8822f', '#f0cf6e'], [0, 0.72, 0]],
    [cone(0.36, 0.5, 9), ['#a8712b', '#e3b75a'], [0, 0.4, 0], [PI, 0, 0]],
    [tube(0.3, 0.32, 0.1, 12), RED, [0, 0.66, 0]],
    [ball(0.32, 12, 10), ['#d6a748', '#f8e09a'], [0, 1.3, 0]],
    ...[-1, 1].flatMap((s) => [
      [box(0.13, 0.04, 0.04), '#2a1210', [s * 0.12, 1.34, 0.31], [0, 0, 0.75]],
      [box(0.13, 0.04, 0.04), '#2a1210', [s * 0.12, 1.34, 0.31], [0, 0, -0.75]],
      [tube(0.1, 0.07, 0.62, 7), ['#b8822f', '#f0cf6e'], [s * 0.5, 1.0, 0.08], [0.3, 0, s * 1.2], 1, [s * 0.4, 1.1, 0]],
      ...[-1, 0, 1].map((k) => [cone(0.03, 0.24, 4), '#f0cf6e', [s * 0.84, 0.88 + k * 0.05, 0.18], [0.3, 0, s * (-1.9 + k * 0.4)], 1, [s * 0.4, 1.1, 0]]),
    ]),
    [box(0.24, 0.035, 0.04), '#2a1210', [0, 1.19, 0.31]],
    [cone(0.56, 0.36, 14), ['#c9a052', '#f6e6b4'], [0, 1.66, 0]],
    ...legs(0.15, 0.32, 0.26, '#8a5a22', 0.08),
  ],
  mo: () => [
    [cone(0.55, 1.25, 11), ['#3b1f58', '#7c4aa8'], [0, 0.66, 0]],
    [tube(0.42, 0.47, 0.1, 12), GOLD, [0, 0.3, 0]],
    // Oversized painted mask.
    [ball(0.42, 14, 12), ['#d8c39a', '#fffaf0'], [0, 1.32, 0.1], [0, 0, 0], [0.95, 1.15, 0.7]],
    ...[-1, 1].flatMap((s) => [
      [ball(0.1, 8, 7), glow('#58ffb4', 2), [s * 0.16, 1.4, 0.36], [0, 0, 0], [1.2, 0.7, 0.6]],
      [box(0.24, 0.06, 0.06), RED, [s * 0.17, 1.55, 0.36], [0, 0, s * 0.45]],
      [box(0.07, 0.2, 0.05), RED, [s * 0.25, 1.2, 0.34], [0, 0, s * -0.3]],
      [tube(0.1, 0.17, 0.5, 8), ['#3b1f58', '#7c4aa8'], [s * 0.45, 0.98, 0.18], [0.6, 0, s * 0.9], 1, [s * 0.3, 1.1, 0]],
    ]),
    [box(0.22, 0.09, 0.06), '#4b1015', [0, 1.08, 0.37]],
    ...[-2, -1, 0, 1, 2].map((i) => [cone(0.09, 0.62 - Math.abs(i) * 0.07, 5), i % 2 ? '#2f8f6b' : RED, [i * 0.15, 1.92 - Math.abs(i) * 0.07, 0], [0, 0, i * -0.3]]),
    [tube(0.035, 0.045, 1.8, 6), WOOD, [0.68, 0.95, 0.35], [0, 0, 0], 1, [0.3, 1.1, 0]],
    [ball(0.17, 10, 8), glow('#58ffb4', 2.2), [0.68, 1.95, 0.35], [0, 0, 0], 1, [0.3, 1.1, 0]],
  ],
  ho: () => [
    [ball(0.62, 16, 12), ['#e9d3bd', '#ffffff'], [0, 1.0, 0], [0, 0, 0], [0.85, 0.85, 1.45]],
    [ball(0.46, 14, 12), ['#ffe9d6', '#ffffff'], [0, 1.1, 0.72]],
    [ball(0.5, 16, 12), ['#fff3ea', '#ffffff'], [0, 1.72, 0.95], [0, 0, 0], [1.05, 0.85, 0.95]],
    [cone(0.2, 0.55, 8), '#ffffff', [0, 1.6, 1.52], [PI / 2, 0, 0]],
    [ball(0.07, 7, 6), '#2a1018', [0, 1.62, 1.79]],
    ...[-1, 1].flatMap((s) => [
      [cone(0.19, 0.62, 5), ['#ffffff', '#ff7a5a'], [s * 0.3, 2.28, 0.85], [-0.1, 0, s * -0.25]],
      [ball(0.09, 8, 6), glow('#ff3f6e', 2.2), [s * 0.22, 1.8, 1.36], [0, 0, s * 0.4], [1.5, 0.6, 0.6]],
      [box(0.26, 0.05, 0.06), RED, [s * 0.24, 1.96, 1.32], [0.3, 0, s * 0.5]],
    ]),
    [ball(0.09, 8, 6), RED, [0, 2.0, 1.36], [0, 0, 0], [0.6, 1.2, 0.5]],
    ...[[-1, 0.5, 1], [1, 0.5, -1], [-1, -0.42, -1], [1, -0.42, 1]].map(([x, z, k]) => [tube(0.14, 0.1, 0.8, 8), ['#2a1018', '#ffe9d6'], [x * 0.33, 0.42, z * 1.1], [0, 0, 0], 1, [k * 0.8, 0.9, 0]]),
    // Nine tails, fanned.
    ...Array.from({ length: 9 }, (_, i) => {
      const a = (i - 4) * 0.33
      return [
        [cone(0.24, 1.7, 7), ['#ffffff', '#ffd9c2'], [Math.sin(a) * 0.95, 1.55 + Math.cos(a) * 0.75, -1.35], [-0.75, 0, -a * 0.95], 1, [0, 0, 0.16]],
        [ball(0.17, 8, 7), glow('#ff6a4a', 1.5), [Math.sin(a) * 1.55, 1.75 + Math.cos(a) * 1.25, -1.9], [0, 0, 0], 1, [0, 0, 0.16]],
      ]
    }).flat(),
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
  quarrel: () => [
    [tube(0.03, 0.03, 0.75, 5), [WOOD, '#c98f4e'], [0, 0, 0], [PI / 2, 0, 0]],
    [cone(0.1, 0.3, 4), glow('#9fe8ff', 1.8), [0, 0, 0.5], [PI / 2, 0, 0]],
    [box(0.2, 0.02, 0.18), '#f7ebcf', [0, 0, -0.32]],
  ],
  fish: () => [
    [ball(0.3, 12, 9), [glow('#ffd08a', 1.1), '#c9682c'], [0, 0, 0.05], [0, 0, 0], [0.72, 0.85, 1.5]],
    [cone(0.24, 0.42, 4), '#ff8a3a', [0, 0, -0.55], [PI / 2, 0, 0], [0.35, 1, 1.2]],
    [cone(0.13, 0.32, 4), '#ff8a3a', [0, 0.27, -0.02], [-0.5, 0, 0], [0.4, 1, 1]],
    ...[-1, 1].flatMap((s) => [
      [ball(0.085, 8, 7), '#fffaf0', [s * 0.17, 0.09, 0.32]],
      [ball(0.045, 6, 5), '#140d10', [s * 0.215, 0.1, 0.36]],
      [box(0.26, 0.03, 0.16), '#ff8a3a', [s * 0.28, -0.05, 0.08], [0, s * 0.5, s * -0.5]],
    ]),
  ],
  cake: () => [
    [box(0.78, 0.4, 0.78), ['#2c6a2c', '#5da53c'], [0, 0.22, 0]],
    ...[-0.17, 0.17].flatMap((k) => [
      [box(0.055, 0.44, 0.82), '#f2e2a4', [k, 0.22, 0]],
      [box(0.82, 0.44, 0.055), '#f2e2a4', [0, 0.22, k]],
    ]),
    [box(0.3, 0.05, 0.3), RED, [0, 0.45, 0]],
  ],
  shield: () => [
    [tube(0.56, 0.56, 0.09, 16), ['#8a5a22', '#d9a550'], [0, 0, 0], [PI / 2, 0, 0]],
    [new THREE.TorusGeometry(0.55, 0.055, 6, 18), WOOD, [0, 0, 0.02]],
    [new THREE.TorusGeometry(0.3, 0.03, 5, 16), RED, [0, 0, 0.06]],
    ...[-1, 1].map((s) => [box(0.17, 0.06, 0.04), RED, [s * 0.13, 0.08, 0.07], [0, 0, s * 0.5]]),
    [ball(0.1, 8, 6), GOLD, [0, -0.04, 0.06]],
  ],
  fox: () => [
    [ball(0.3, 10, 8), glow('#ff4f8b', 1.9)],
    [ball(0.17, 8, 6), glow('#ffe0ee', 2.4), [0, 0.02, 0.1]],
    [cone(0.24, 0.8, 7), glow('#c55cf0', 1.8), [0, 0.05, -0.42], [-PI / 2, 0, 0]],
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
  // Deep forest
  stump: () => [
    [tube(0.62, 0.85, 0.8, 10), ['#4a2f22', '#8a6040'], [0, 0.4, 0]], [tube(0.58, 0.6, 0.05, 10), '#d9b07a', [0, 0.82, 0]],
    ...[0, 1, 2, 3].map((i) => [cone(0.24, 0.9, 5), '#4a2f22', [Math.sin(i * 1.6) * 0.85, 0.12, Math.cos(i * 1.6) * 0.85], [Math.cos(i * 1.6) * 1.3, 0, -Math.sin(i * 1.6) * 1.3]]),
    ...[[0.7, 0.5, 0.4], [-0.6, 0.62, 0.5]].map((p) => [ball(0.2, 8, 6), ['#ff8a5a', '#ffd0a0'], p, [0, 0, 0], [1.2, 0.5, 1.2]]),
  ],
  fern: () => Array.from({ length: 7 }, (_, i) => {
    const a = i * 0.9
    return [cone(0.17, 1.2, 4), ['#2f6a2f', '#7dbb3f'], [Math.sin(a) * 0.4, 0.42, Math.cos(a) * 0.4], [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9], [1, 1, 0.35]]
  }),
  // Cave
  spire: () => [
    [cone(1.15, 5.2, 8), ['#2f2a44', '#7a6fa0'], [0, 2.5, 0], [0.03, 0, 0.05]],
    [cone(0.7, 2.8, 7), ['#2f2a44', '#6a6090'], [0.95, 1.3, 0.4], [0, 0.5, -0.12]],
    [cone(0.55, 1.9, 6), ['#2f2a44', '#6a6090'], [-0.8, 0.85, 0.5], [0, 1, 0.14]],
  ],
  crystal: () => [
    ...[[0, 1.2, 0, 0.42, 0], [0.5, 0.75, 0.2, 0.28, -0.5], [-0.45, 0.8, -0.1, 0.3, 0.45], [0.05, 0.6, 0.55, 0.24, 0.1]].map(([x, y, z, r, tilt]) => [new THREE.OctahedronGeometry(1), [glow('#3a7aff', 1.1), glow('#9af0ff', 1.6)], [x, y, z], [0.1, x, tilt], [r, y * 1.25, r]]),
    [lump(0.7, 1), ['#2f2a44', '#5a5080'], [0, 0.1, 0], [0, 0, 0], [1.2, 0.5, 1.1]],
  ],
  shroom: () => [[0, 0, 0.8], [0.45, 0.2, 0.5], [-0.3, 0.4, 0.42]].flatMap(([x, z, k]) => [
    [tube(0.07 * k, 0.12 * k, 0.8 * k, 6), '#c8b8e0', [x, 0.4 * k, z]],
    [ball(0.36 * k, 10, 7), [glow('#ff5ab0', 1.1), glow('#7affd8', 1.5)], [x, 0.85 * k, z], [0, 0, 0], [1, 0.55, 1]],
  ]),
  // Island
  palm: () => [
    ...Array.from({ length: 6 }, (_, i) => [tube(0.17 - i * 0.012, 0.21 - i * 0.012, 0.95, 7), i % 2 ? '#8a6a48' : '#a8845a', [i * i * 0.045, 0.45 + i * 0.86, 0], [0, 0, -0.05 - i * 0.045]]),
    ...Array.from({ length: 8 }, (_, i) => {
      const a = i * 0.785, x = Math.cos(a), z = Math.sin(a)
      return [
        [cone(0.36, 1.7, 4), ['#3f8a34', '#8fd14a'], [1.25 + x * 0.8, 5.45, z * 0.8], [z * 1.35, 0, -x * 1.35], [1, 1, 0.35]],
        [cone(0.3, 1.3, 4), ['#5aa83a', '#c4e86a'], [1.25 + x * 1.95, 5.05, z * 1.95], [z * 2.0, 0, -x * 2.0], [1, 1, 0.3]],
      ]
    }).flat(),
    ...[0, 1, 2].map((i) => [ball(0.2, 9, 7), ['#5a3a26', '#8a6040'], [1.2 + Math.sin(i * 2.1) * 0.26, 5.1, Math.cos(i * 2.1) * 0.26]]),
  ],
  boat: () => [
    [ball(1, 14, 10), ['#4a2f22', '#8a5433'], [0, 0.7, 0], [0, 0, 0.22], [1.1, 0.75, 3.2]],
    [ball(0.9, 14, 10), '#2a1810', [0.1, 1.05, 0], [0, 0, 0.22], [1.02, 0.5, 3.1]],
    ...[-1.2, 0, 1.2].map((z) => [box(1.9, 0.12, 0.3), '#a8713f', [0.05, 1.12, z], [0, 0, 0.22]]),
    [tube(0.09, 0.12, 4.4, 7), WOOD, [-0.4, 3.0, 0.3], [0, 0, 0.26]],
    [box(0.06, 2.2, 1.9), ['#c9a052', '#f6e6b4'], [-0.75, 3.7, -0.4], [0, 0, 0.26]],
  ],
  coral: () => [[0, 0, 1], [0.5, 0.3, 0.7], [-0.45, 0.2, 0.75], [0.1, -0.5, 0.6]].flatMap(([x, z, k], i) => [
    [tube(0.09, 0.16, 1.2 * k, 6), ['#e0543a', '#ff9a8a'], [x, 0.55 * k, z], [z * 0.4, 0, -x * 0.5]],
    ...[-1, 1].map((s) => [tube(0.06, 0.09, 0.6 * k, 5), i % 2 ? '#ffb0d0' : '#ff9a8a', [x + s * 0.2, 0.95 * k, z], [0, 0, s * -0.8]]),
  ]),
  shell: () => [
    [ball(0.32, 10, 7), ['#ffb8a0', '#fff0e0'], [0, 0.12, 0], [0.3, 0, 0], [1.1, 0.5, 1]],
    ...[-2, -1, 0, 1, 2].map((k) => [box(0.04, 0.05, 0.5), '#ff8f7a', [k * 0.1, 0.24, 0.02], [0.3, k * 0.25, 0]]),
    [cone(0.15, 0.4, 7), ['#fff0e0', '#d8a0c0'], [0.55, 0.14, 0.2], [1.3, 0, 0.5]],
  ],
  // Mountain
  pine: () => [
    [tube(0.16, 0.32, 2.2, 7), ['#4a2f22', '#7a5238'], [0, 1.0, 0]],
    ...[0, 1, 2, 3].map((i) => [cone(1.7 - i * 0.36, 1.75, 8), ['#1f4f3a', '#5f9a5a'], [0, 2.1 + i * 1.05, 0], [0.04 * (i % 2 ? 1 : -1), i, 0]]),
  ],
  crag: () => [
    [lump(1.6, 1), ['#5f5a56', '#c0b8a4'], [0, 1.6, 0], [0.4, 0.2, 0.1], [0.95, 1.6, 0.9]],
    [lump(1.0, 1), ['#5f5a56', '#a8a090'], [1.15, 0.8, 0.5], [1, 0.4, 0.2], [1, 1.2, 1]],
    [lump(0.8, 1), ['#5f5a56', '#a8a090'], [-1.0, 0.6, 0.7], [0.2, 1.4, 0.6]],
    [ball(0.95, 10, 6), '#7a9a4a', [0, 3.5, 0], [0, 0, 0], [1, 0.35, 0.9]],
  ],
  // War camp
  tent: () => [
    [cone(2.4, 2.9, 7), ['#a8482f', '#e8b070'], [0, 1.45, 0]],
    [tube(2.42, 2.48, 0.35, 7), '#5a2f22', [0, 0.16, 0]],
    [cone(0.75, 1.75, 3), '#1d1015', [0, 0.85, 1.6], [-0.42, 0, 0], [1, 1, 0.5]],
    [tube(0.06, 0.06, 1.2, 5), WOOD, [0, 3.2, 0]], [box(0.75, 0.42, 0.05), RED, [0.4, 3.55, 0]],
  ],
  flag: () => [
    [tube(0.07, 0.09, 4.6, 6), ['#5a3a26', '#a8713f'], [0, 2.2, 0]],
    [box(1.15, 1.9, 0.06), ['#7c1f1a', '#ef4c3c'], [0.62, 3.4, 0]],
    [tube(0.3, 0.3, 0.08, 14), GOLD, [0.62, 3.5, 0], [PI / 2, 0, 0]], [cone(0.12, 0.4, 6), GOLD, [0, 4.7, 0]],
  ],
  spikes: () => [
    [tube(0.14, 0.14, 2.8, 7), WOOD, [0, 0.62, 0], [0, 0, PI / 2]],
    ...[-1.1, -0.55, 0, 0.55, 1.1].flatMap((x) => [-1, 1].map((s) => [cone(0.13, 1.9, 6), ['#6a4630', '#e3c79a'], [x, 0.65, s * 0.32], [s * 0.72, 0, 0]])),
  ],
  fire: () => [
    ...[0, 1, 2, 3, 4].map((i) => [tube(0.1, 0.12, 1.1, 6), ['#2a1810', '#7a4a2e'], [Math.sin(i * 1.257) * 0.3, 0.22, Math.cos(i * 1.257) * 0.3], [Math.cos(i * 1.257) * 1.1, 0, -Math.sin(i * 1.257) * 1.1]]),
    ...[[0, 0.75, 0, 0.36, 1.3], [0.22, 0.5, 0.1, 0.24, 0.8], [-0.2, 0.55, -0.1, 0.25, 0.9]].map(([x, y, z, r, h]) => [cone(r, h, 6), [glow('#ff5a1f', 1.8), glow('#ffe07a', 2.2)], [x, y, z]]),
    ...Array.from({ length: 8 }, (_, i) => [lump(0.2, 0), '#8b8378', [Math.sin(i * 0.785) * 0.78, 0.1, Math.cos(i * 0.785) * 0.78]]),
  ],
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
