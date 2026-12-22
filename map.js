export const ARENA = 60
export const POND = { x: 25, z: 21, r: 8 }
export const PLAZA = 7

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Keep groundY and GROUND_GLSL in step: decals conform to the ground on the GPU.
export function groundY(x, z) {
  const r = Math.hypot(x, z)
  const p = Math.hypot(x - POND.x, z - POND.z)
  const hills = 1.1 * Math.sin(x * 0.055 + 1.3) * Math.cos(z * 0.048) + 0.5 * Math.sin(x * 0.11 - z * 0.09)
  return hills * smooth(7, 17, r) * (1 - smooth(50, 61, r)) * smooth(8, 14, p) - 1.5 * (1 - smooth(5.5, 8.4, p))
}
export const pathDistance = (x, z) =>
  Math.min(Math.abs(z - 7 * Math.sin(x * 0.06)), Math.abs(x - 8 * Math.sin(z * 0.05)))

export const GROUND_GLSL = `
float groundY(vec2 q){
  float r=length(q), p=length(q-vec2(${POND.x}.,${POND.z}.));
  float hills=1.1*sin(q.x*.055+1.3)*cos(q.y*.048)+.5*sin(q.x*.11-q.y*.09);
  return hills*smoothstep(7.,17.,r)*(1.-smoothstep(50.,61.,r))*smoothstep(8.,14.,p)-1.5*(1.-smoothstep(5.5,8.4,p));
}
float pathDistance(vec2 q){return min(abs(q.y-7.*sin(q.x*.06)),abs(q.x-8.*sin(q.y*.05)));}
`

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// { kind, x, z, rot, s: scale, r: collider radius }
export const props = [
  { kind: 'banyan', x: -23, z: -17, rot: 0.5, s: 1, r: 2.6 },
  { kind: 'gate', x: 26, z: 7 * Math.sin(26 * 0.06), rot: Math.PI / 2, s: 1, r: 0 },
  { kind: 'house', x: -30, z: 15, rot: 2.1, s: 1, r: 3.3 },
  { kind: 'house', x: -17, z: 32, rot: 2.7, s: 1.05, r: 3.4 },
  { kind: 'house', x: 14, z: -33, rot: -0.3, s: 1.1, r: 3.6 },
  { kind: 'buffalo', x: 13.5, z: 23, rot: 1.9, s: 1, r: 1.3 },
  { kind: 'buffalo', x: -34, z: -5, rot: 0.4, s: 0.9, r: 1.2 },
]
const rand = rng(11)
const scatter = (kind, count, r, sMin, sMax, gap) => {
  for (let i = 0, tries = 0; i < count && tries < 4000; tries++) {
    const a = rand() * Math.PI * 2, d = 11 + Math.sqrt(rand()) * (ARENA - 12)
    const x = Math.cos(a) * d, z = Math.sin(a) * d, s = sMin + rand() * (sMax - sMin)
    if (pathDistance(x, z) < 2.4 + r || Math.hypot(x - POND.x, z - POND.z) < POND.r + 2 + r) continue
    if (props.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r * s + gap)) continue
    props.push({ kind, x, z, rot: rand() * 6.283, s, r: r * s })
    i++
  }
}
scatter('tree', 20, 0.75, 0.85, 1.35, 4)
scatter('bamboo', 20, 1.15, 0.8, 1.25, 3.5)
scatter('hay', 7, 1.45, 0.8, 1.15, 4)
scatter('rock', 18, 1.05, 0.6, 1.4, 3)
scatter('jar', 7, 0.55, 0.9, 1.2, 3)
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2 + 0.52
  props.push({ kind: 'lantern', x: Math.cos(a) * 9.2, z: Math.sin(a) * 9.2, rot: -a, s: 1, r: 0.25 })
}

export const colliders = props.filter((p) => p.r).map(({ x, z, r }) => ({ x, z, r }))
colliders.push({ x: POND.x, z: POND.z, r: POND.r - 0.9 })
const gate = props[1]
for (const side of [-2.7, 2.7]) colliders.push({ x: gate.x, z: gate.z + side, r: 0.8 })
