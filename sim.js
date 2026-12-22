// Game rules only. No three.js here, so check.mjs can play whole runs in Node.
import {
  BOSS_TIME, ELITES, ENEMIES, MAX_ENEMIES, MAX_PASSIVE, MAX_WEAPON, PASSIVES, SLOTS, WEAPONS,
  crowd, hpScale, spawnRate, weaponStats, xpNeed,
} from './data.js'
import { ARENA, colliders } from './map.js'

const CELL = 3, DIM = 48, OFFSET = 72
const TAU = Math.PI * 2
const MAX_GEMS = 350
const cellOf = (v) => Math.max(0, Math.min(DIM - 1, ((v + OFFSET) / CELL) | 0))
const angleGap = (a, b) => Math.abs(((a - b + Math.PI * 3) % TAU + TAU) % TAU - Math.PI)

export function createGame(random = Math.random) {
  return {
    random, t: 0, state: 'play', kills: 0, rerolls: 2, pick: null, picksDue: 0, chestsDue: 0,
    player: {
      x: 0, z: 0, vx: 0, vz: 0, face: 0, hp: 100, maxHp: 100, r: 0.45,
      inv: 0, dash: 0, dashCd: 0, dashA: 0, level: 1, xp: 0,
    },
    weapons: [{ id: 'riu', level: 1, evolved: false, cd: 0.4 }],
    passives: [],
    enemies: [], shots: [], gems: [], drops: [], waves: [], zones: [], timers: [],
    grid: Array.from({ length: DIM * DIM }, () => []),
    events: [], damageBy: {}, orbit: 0, spawnDebt: 0, eliteIndex: 0, boss: null, nextId: 1,
  }
}

export const passiveLevel = (g, id) => g.passives.find((p) => p.id === id)?.level ?? 0
const bonus = (g, id) => passiveLevel(g, id) * PASSIVES[id].per
export const lureRadius = (g) => 3.2 * (1 + bonus(g, 'den'))

export function liveStats(g, w) {
  const s = weaponStats(w.id, w.level, w.evolved)
  s.dmg *= 1 + bonus(g, 'trau')
  if (s.cd) s.cd *= 1 - bonus(g, 'sao')
  if (s.size) s.size *= 1 + bonus(g, 'bua')
  return s
}

function near(g, x, z, r, visit) {
  const reach = r + 2.3
  const x1 = cellOf(x + reach), z1 = cellOf(z + reach)
  for (let cz = cellOf(z - reach); cz <= z1; cz++)
    for (let cx = cellOf(x - reach); cx <= x1; cx++)
      for (const e of g.grid[cz * DIM + cx]) {
        if (e.dead) continue
        const d = Math.hypot(e.x - x, e.z - z)
        if (d < r + e.r) visit(e, d)
      }
}

export function spawn(g, kind, x, z, elite = false) {
  const base = ENEMIES[kind]
  const scale = kind === 'chan' ? 1 : hpScale(g.t)
  const hp = base.hp * (base.boss ? 1 : scale) * (elite ? 14 : 1)
  const e = {
    id: g.nextId++, kind, x, z, face: 0, hp, maxHp: hp, elite, base,
    r: base.r * (elite ? 1.8 : 1), speed: base.speed * (0.88 + g.random() * 0.24),
    dmg: base.dmg * (1 + g.t / 700) * (elite ? 1.5 : 1),
    kx: 0, kz: 0, flash: 0, orbitCd: 0, slow: 0, phase: g.random() * 6, born: 0,
    ai: base.boss ? 'chase' : null, aiT: 2, aiN: 0, shootCd: 2 + g.random() * 2, dead: false,
  }
  g.enemies.push(e)
  return e
}

function spawnPoint(g) {
  const p = g.player
  for (let i = 0; i < 12; i++) {
    const a = g.random() * TAU, d = 19 + g.random() * 7
    const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d
    if (Math.hypot(x, z) < ARENA - 1) return [x, z]
  }
  // Hugging the wall: spawn toward the centre instead.
  const a = Math.atan2(-p.x, -p.z) + (g.random() - 0.5) * 1.6
  return [p.x + Math.sin(a) * 21, p.z + Math.cos(a) * 21]
}

function damage(g, e, amount, source, kx = 0, kz = 0) {
  if (e.dead) return
  const crit = g.random() < 0.1
  if (crit) amount *= 2
  amount *= 0.9 + g.random() * 0.2
  g.damageBy[source] = (g.damageBy[source] ?? 0) + Math.min(amount, e.hp)
  e.hp -= amount
  e.flash = 0.13
  if (!e.base.boss) {
    const k = e.elite ? 0.25 : e.kind === 'cua' ? 0.5 : 1
    e.kx += kx * k
    e.kz += kz * k
  }
  g.events.push({ type: 'hit', x: e.x, z: e.z, h: e.r * 2 + 0.6, amount: Math.round(amount), crit, source })
  if (e.hp <= 0) kill(g, e, kx, kz)
}

function kill(g, e, kx, kz) {
  e.dead = true
  g.kills++
  g.events.push({ type: 'death', e, kx, kz })
  if (e.kind === 'chan') {
    g.state = 'win'
    g.boss = null
    g.events.push({ type: 'win' })
    return
  }
  if (g.boss === e) g.boss = null
  dropGem(g, e.x, e.z, e.base.xp * (e.elite ? 12 : 1))
  if (e.elite || e.base.boss) g.drops.push({ kind: 'chest', x: e.x, z: e.z })
  else {
    const roll = g.random()
    if (roll < 0.009) g.drops.push({ kind: 'rice', x: e.x, z: e.z })
    else if (roll < 0.012) g.drops.push({ kind: 'magnet', x: e.x, z: e.z })
  }
}

function dropGem(g, x, z, value) {
  if (g.gems.length >= MAX_GEMS) g.gems[(g.random() * g.gems.length) | 0].value += value
  else g.gems.push({ x, z, value, pull: 0, phase: g.random() * 6 })
}

function hurt(g, amount) {
  const p = g.player
  if (p.inv > 0 || p.dash > 0 || g.state !== 'play') return
  p.hp -= Math.max(1, amount - passiveLevel(g, 'non'))
  p.inv = 0.5
  g.events.push({ type: 'hurt' })
  if (p.hp <= 0) {
    p.hp = 0
    g.state = 'over'
    g.events.push({ type: 'over' })
  }
}

const heal = (g, amount) => { g.player.hp = Math.min(g.player.maxHp, g.player.hp + amount) }
const later = (g, t, run) => g.timers.push({ t, run })

function nearest(g, x, z, r, count) {
  const found = []
  near(g, x, z, r, (e, d) => found.push([d, e]))
  return found.sort((a, b) => a[0] - b[0]).slice(0, count).map((f) => f[1])
}

function blast(g, x, z, size, dmg, source, push = 6) {
  g.events.push({ type: 'boom', x, z, size, source })
  near(g, x, z, size, (e, d) => {
    const k = push / (d || 1)
    damage(g, e, dmg, source, (e.x - x) * k, (e.z - z) * k)
  })
}

const FIRE = {
  riu(g, s, w) {
    const p = g.player
    const [target] = nearest(g, p.x, p.z, s.size + 1.5, 1)
    if (!target) return false
    const aim = Math.atan2(target.x - p.x, target.z - p.z)
    const arc = w.evolved ? TAU : 3.6
    for (let i = 0; i < s.n; i++)
      later(g, i * 0.2, () => {
        const a = aim + i * Math.PI
        g.events.push({ type: 'swing', a, arc, size: s.size, dir: i % 2 ? -1 : 1 })
        near(g, p.x, p.z, s.size, (e, d) => {
          if (d > e.r && angleGap(Math.atan2(e.x - p.x, e.z - p.z), a) > arc / 2) return
          damage(g, e, s.dmg, 'riu', ((e.x - p.x) / (d || 1)) * 8, ((e.z - p.z) / (d || 1)) * 8)
        })
      })
    if (w.evolved) later(g, 0.3, () => {
      g.events.push({ type: 'crack', x: p.x, z: p.z, size: s.size * 1.4 })
      blast(g, p.x, p.z, s.size * 1.4, s.dmg * 0.6, 'riu', 4)
    })
  },
  cung(g, s) {
    const p = g.player
    const targets = nearest(g, p.x, p.z, 20, s.n)
    if (!targets.length) return false
    for (let i = 0; i < s.n; i++) {
      const e = targets[i % targets.length]
      const lap = Math.floor(i / targets.length)
      const a = Math.atan2(e.x - p.x, e.z - p.z) + lap * 0.16 * (i % 2 ? 1 : -1)
      g.shots.push({
        kind: 'arrow', x: p.x, z: p.z, vx: Math.sin(a) * 27, vz: Math.cos(a) * 27,
        life: 0.95, dmg: s.dmg, pierce: s.pierce, r: 0.4, hits: new Set(),
      })
    }
    g.events.push({ type: 'bow' })
  },
  dan(g, s, w) {
    const p = g.player
    g.waves.push({ x: p.x, z: p.z, r: 0.5, max: s.size, dmg: s.dmg, slow: w.evolved, hits: new Set() })
    g.events.push({ type: 'wave', x: p.x, z: p.z, size: s.size, evolved: w.evolved })
  },
  phao(g, s, w) {
    const p = g.player
    const pool = nearest(g, p.x, p.z, 17, 40)
    if (!pool.length) return false
    for (let i = 0; i < s.n; i++)
      later(g, i * 0.13, () => {
        const e = pool[(g.random() * pool.length) | 0]
        const far = Math.hypot(e.x - p.x, e.z - p.z)
        g.shots.push({
          kind: 'rocket', x: p.x, z: p.z, x0: p.x, z0: p.z, x1: e.x, z1: e.z,
          t: 0, life: 0.55 + far * 0.025, dmg: s.dmg, size: s.size, split: w.evolved,
        })
        g.events.push({ type: 'launch', x: p.x, z: p.z })
      })
  },
  set(g, s, w) {
    const p = g.player
    const pool = nearest(g, p.x, p.z, 15, 60)
    if (!pool.length) return false
    const strike = (e, dmg) => {
      g.events.push({ type: 'bolt', x: e.x, z: e.z })
      near(g, e.x, e.z, s.size, (o) => damage(g, o, dmg, 'set'))
    }
    for (let i = 0; i < s.n; i++)
      later(g, i * 0.09, () => {
        const e = pool[(g.random() * pool.length) | 0]
        strike(e, s.dmg)
        if (w.evolved) nearest(g, e.x, e.z, 7, 4).filter((o) => o !== e).slice(0, 3)
          .forEach((o, j) => later(g, 0.07 * (j + 1), () => strike(o, s.dmg * 0.6)))
      })
  },
}

export function orbitDiscs(g) {
  const w = g.weapons.find((v) => v.id === 'trong')
  if (!w) return []
  const s = liveStats(g, w)
  const discs = []
  const ring = (radius, dir) => {
    for (let i = 0; i < s.n; i++) {
      const a = dir * g.orbit + (i / s.n) * TAU
      discs.push({ x: g.player.x + Math.sin(a) * radius, z: g.player.z + Math.cos(a) * radius, dmg: s.dmg })
    }
  }
  ring(s.size, 1)
  if (w.evolved) ring(s.size * 1.75, -0.7)
  return discs
}

function stepPlayer(g, dt, input) {
  const p = g.player
  const len = Math.hypot(input.x, input.z)
  const speed = 6.3 * (1 + bonus(g, 'dep'))
  const k = 1 - Math.exp(-dt * 14)
  const scale = len > 1 ? speed / len : speed
  p.vx += (input.x * scale - p.vx) * k
  p.vz += (input.z * scale - p.vz) * k
  p.dashCd -= dt
  p.inv -= dt
  if (input.dash && p.dashCd <= 0) {
    p.dash = 0.22
    p.dashCd = 2
    p.dashA = len > 0.1 ? Math.atan2(input.x, input.z) : p.face
    g.events.push({ type: 'dash' })
  }
  if (p.dash > 0) {
    p.dash -= dt
    p.vx = Math.sin(p.dashA) * 23
    p.vz = Math.cos(p.dashA) * 23
  }
  p.x += p.vx * dt
  p.z += p.vz * dt
  if (len > 0.1 || p.dash > 0) p.face = Math.atan2(p.vx, p.vz)
  collide(p)
  heal(g, passiveLevel(g, 'non') * 0.4 * dt)
}

function collide(o) {
  for (const c of colliders) {
    const dx = o.x - c.x, dz = o.z - c.z, min = c.r + o.r
    if (Math.abs(dx) > min || Math.abs(dz) > min) continue
    const d = Math.hypot(dx, dz)
    if (d >= min) continue
    o.x = c.x + (d ? dx / d : 1) * min
    o.z = c.z + (d ? dz / d : 0) * min
  }
  confine(o)
}
function confine(o) {
  const r = Math.hypot(o.x, o.z)
  if (r > ARENA) { o.x *= ARENA / r; o.z *= ARENA / r }
}

function hostile(g, kind, x, z, a, speed, dmg) {
  g.shots.push({
    kind, hostile: true, x, z, vx: Math.sin(a) * speed, vz: Math.cos(a) * speed,
    life: 3.4, dmg, r: kind === 'fire' ? 0.5 : 0.35,
  })
}

// Returns the speed factor and heading for this frame.
function stepBoss(g, e, dt, toPlayer) {
  const p = g.player
  const rage = e.hp < e.maxHp / 2
  e.aiT -= dt
  const next = (ai, t) => { e.ai = ai; e.aiT = t }
  if (e.ai === 'chase') {
    e.face = toPlayer
    if (e.aiT > 0) return 1
    const moves = e.kind === 'dabang' ? ['aim'] : ['aim', 'slam', 'spit']
    const move = moves[e.aiN++ % moves.length]
    if (move === 'aim') {
      const t = rage ? 0.65 : 0.85
      g.zones.push({ kind: 'line', x: e.x, z: e.z, a: toPlayer, length: 17, r: e.r, t, max: t })
      next('aim', t)
    } else if (move === 'slam') {
      const t = rage ? 0.9 : 1.15
      g.zones.push({ kind: 'circle', x: e.x, z: e.z, r: 7.5, t, max: t, dmg: e.dmg * 1.3 })
      next('slam', t)
    } else next('spit', 1.5)
    g.events.push({ type: 'warn', move, x: e.x, z: e.z })
    e.shots = 0
    return 0
  }
  if (e.ai === 'aim') {
    if (e.aiT <= 0) { next('charge', 0.62); g.events.push({ type: 'charge', x: e.x, z: e.z }) }
    return 0
  }
  if (e.ai === 'charge') {
    e.x += Math.sin(e.face) * 27 * dt
    e.z += Math.cos(e.face) * 27 * dt
    if (e.aiT <= 0) next('chase', rage ? 1.1 : 2)
    return 0
  }
  if (e.ai === 'slam') {
    if (e.aiT <= 0) {
      if (rage) for (let i = 0; i < 14; i++) hostile(g, 'fire', e.x, e.z, (i / 14) * TAU, 7.5, e.dmg * 0.55)
      next('chase', rage ? 1.2 : 2.2)
    }
    return 0
  }
  e.face = Math.atan2(p.x - e.x, p.z - e.z)
  const volley = Math.floor((1.5 - e.aiT) / 0.4)
  if (volley > e.shots && e.shots < 3) {
    e.shots++
    const count = rage ? 9 : 7
    for (let i = 0; i < count; i++)
      hostile(g, 'fire', e.x, e.z, e.face + (i - (count - 1) / 2) * 0.2 + (e.shots % 2) * 0.1, 9, e.dmg * 0.55)
    g.events.push({ type: 'spit', x: e.x, z: e.z })
  }
  if (e.aiT <= 0) next('chase', rage ? 1.2 : 2.2)
  return 0
}

function stepEnemies(g, dt) {
  const p = g.player
  for (const c of g.grid) c.length = 0
  for (const e of g.enemies) g.grid[cellOf(e.z) * DIM + cellOf(e.x)].push(e)
  for (const e of g.enemies) {
    e.born += dt
    e.flash -= dt
    e.orbitCd -= dt
    e.slow -= dt
    let dx = p.x - e.x, dz = p.z - e.z
    let d = Math.hypot(dx, dz) || 0.001
    if (d > 40 && !e.base.boss) {
      [e.x, e.z] = spawnPoint(g)
      continue
    }
    const toPlayer = Math.atan2(dx, dz)
    let move = 1
    if (e.base.boss) move = stepBoss(g, e, dt, toPlayer)
    else {
      e.face = toPlayer
      if (e.kind === 'matroi') e.face += Math.sin(g.t * 2.2 + e.id) * 0.6
      if (e.kind === 'coc') {
        if (d < 9) move = d < 6 ? -0.6 : 0
        e.shootCd -= dt
        if (e.shootCd <= 0 && d < 14) {
          e.shootCd = 3.2
          hostile(g, 'spit', e.x, e.z, toPlayer, 8.5, e.dmg)
          g.events.push({ type: 'spit', x: e.x, z: e.z })
        }
      }
    }
    const v = e.speed * move * (e.slow > 0 ? 0.45 : 1) * Math.min(1, e.born * 2)
    e.x += (Math.sin(e.face) * v + e.kx) * dt
    e.z += (Math.cos(e.face) * v + e.kz) * dt
    const drag = Math.exp(-dt * 7)
    e.kx *= drag
    e.kz *= drag
    e.phase += (2 + Math.abs(v) * 2.6) * dt
    if (!e.base.boss) near(g, e.x, e.z, e.r * 0.8, (o, gap) => {
      if (o === e) return
      const push = ((e.r + o.r) * 0.9 - gap) * dt * 7
      if (push <= 0 || !gap) return
      e.x += ((e.x - o.x) / gap) * push
      e.z += ((e.z - o.z) / gap) * push
    })
    if (e.base.fly || e.kind === 'chan') confine(e)
    else collide(e)
    dx = p.x - e.x
    dz = p.z - e.z
    d = Math.hypot(dx, dz)
    if (d < e.r + p.r && e.born > 0.4) hurt(g, e.dmg)
  }
}

function stepShots(g, dt) {
  const p = g.player
  for (const s of g.shots) {
    if (s.kind === 'rocket') {
      s.t += dt
      const u = Math.min(1, s.t / s.life)
      s.x = s.x0 + (s.x1 - s.x0) * u
      s.z = s.z0 + (s.z1 - s.z0) * u
      if (u < 1) continue
      s.dead = true
      blast(g, s.x, s.z, s.size, s.dmg, 'phao')
      if (s.split) for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + g.random()
        g.shots.push({
          kind: 'rocket', x: s.x, z: s.z, x0: s.x, z0: s.z, x1: s.x + Math.sin(a) * 4, z1: s.z + Math.cos(a) * 4,
          t: 0, life: 0.4, dmg: s.dmg * 0.45, size: s.size * 0.65, small: true,
        })
      }
      continue
    }
    s.x += s.vx * dt
    s.z += s.vz * dt
    s.life -= dt
    if (s.life <= 0) s.dead = true
    else if (s.hostile) {
      if (Math.hypot(s.x - p.x, s.z - p.z) < s.r + p.r) { s.dead = true; hurt(g, s.dmg) }
    } else near(g, s.x, s.z, s.r, (e) => {
      if (s.dead || s.hits.has(e.id)) return
      s.hits.add(e.id)
      damage(g, e, s.dmg, 'cung', s.vx * 0.12, s.vz * 0.12)
      if (s.pierce-- <= 0) s.dead = true
    })
  }
}

function stepWeapons(g, dt) {
  const p = g.player
  for (const w of g.weapons) {
    if (w.id === 'trong') continue
    w.cd -= dt
    if (w.cd > 0) continue
    const s = liveStats(g, w)
    w.cd = FIRE[w.id](g, s, w) === false ? 0.1 : s.cd
  }
  g.orbit += dt * 3.1
  for (const disc of orbitDiscs(g))
    near(g, disc.x, disc.z, 0.65, (e) => {
      if (e.orbitCd > 0) return
      e.orbitCd = 0.38
      const d = Math.hypot(e.x - p.x, e.z - p.z) || 1
      damage(g, e, disc.dmg, 'trong', ((e.x - p.x) / d) * 5, ((e.z - p.z) / d) * 5)
    })
  for (const wave of g.waves) {
    wave.r += (wave.max / 0.42) * dt
    near(g, wave.x, wave.z, wave.r, (e, d) => {
      if (wave.hits.has(e.id)) return
      wave.hits.add(e.id)
      if (wave.slow) { e.slow = 1.4; heal(g, 0.12) }
      damage(g, e, wave.dmg, 'dan', ((e.x - wave.x) / (d || 1)) * 15, ((e.z - wave.z) / (d || 1)) * 15)
    })
    wave.dead = wave.r >= wave.max
  }
}

function stepPickups(g, dt) {
  const p = g.player
  const lure = lureRadius(g)
  for (const gem of g.gems) {
    const dx = p.x - gem.x, dz = p.z - gem.z, d = Math.hypot(dx, dz)
    if (d < lure) gem.pull = Math.max(gem.pull, 5)
    if (!gem.pull) continue
    gem.pull += dt * 34
    const move = Math.min(d, gem.pull * dt)
    gem.x += (dx / (d || 1)) * move
    gem.z += (dz / (d || 1)) * move
    if (d - move > 0.6) continue
    gem.dead = true
    p.xp += gem.value * (1 + 0.05 * passiveLevel(g, 'den'))
    g.events.push({ type: 'gem' })
    while (p.xp >= xpNeed(p.level)) {
      p.xp -= xpNeed(p.level)
      p.level++
      g.picksDue++
    }
  }
  for (const drop of g.drops) {
    if (Math.hypot(p.x - drop.x, p.z - drop.z) > 1.5) continue
    drop.dead = true
    g.events.push({ type: drop.kind, x: drop.x, z: drop.z })
    if (drop.kind === 'rice') heal(g, p.maxHp * 0.35)
    else if (drop.kind === 'magnet') for (const gem of g.gems) gem.pull = 12
    else g.chestsDue++
  }
}

function direct(g, dt) {
  const elite = ELITES[g.eliteIndex]
  if (elite && g.t >= elite.t) {
    g.eliteIndex++
    const e = spawn(g, elite.k, ...spawnPoint(g), !ENEMIES[elite.k].boss)
    if (e.base.boss) g.boss = e
    g.events.push({ type: 'arrive', kind: elite.k, elite: e.elite })
  }
  const fighting = g.t >= BOSS_TIME
  const target = crowd(g.t) * (fighting ? 0.35 : 1)
  g.spawnDebt = Math.min(12, g.spawnDebt + spawnRate(g.t) * dt)
  const kinds = Object.keys(ENEMIES).filter((k) => !ENEMIES[k].boss && ENEMIES[k].from <= g.t)
  const total = kinds.reduce((sum, k) => sum + ENEMIES[k].weight, 0)
  while (g.spawnDebt >= 1 && g.enemies.length < Math.min(target, MAX_ENEMIES)) {
    g.spawnDebt--
    let roll = g.random() * total
    const kind = kinds.find((k) => (roll -= ENEMIES[k].weight) < 0) ?? kinds[0]
    spawn(g, kind, ...spawnPoint(g))
  }
}

export function rollCards(g) {
  const pool = []
  const free = (list) => list.length < SLOTS
  for (const id in WEAPONS) {
    const w = g.weapons.find((v) => v.id === id)
    if (!w ? free(g.weapons) : w.level < MAX_WEAPON) pool.push({ kind: 'weapon', id, level: (w?.level ?? 0) + 1, weight: w ? 3 : 2 })
    else if (w && !w.evolved && passiveLevel(g, WEAPONS[id].pair)) pool.push({ kind: 'evo', id, weight: 1000 })
  }
  for (const id in PASSIVES) {
    const level = passiveLevel(g, id)
    if (!level ? free(g.passives) : level < MAX_PASSIVE) pool.push({ kind: 'passive', id, level: level + 1, weight: 2 })
  }
  const cards = []
  while (cards.length < 3 && pool.length) {
    let roll = g.random() * pool.reduce((sum, c) => sum + c.weight, 0)
    const i = Math.max(0, pool.findIndex((c) => (roll -= c.weight) < 0))
    cards.push(...pool.splice(i, 1))
  }
  if (!cards.length) cards.push({ kind: 'heal' })
  return cards
}

function offer(g) {
  if (g.state !== 'play' || !(g.picksDue || g.chestsDue)) return
  const chest = g.chestsDue > 0
  if (chest) g.chestsDue--
  else g.picksDue--
  g.pick = { chest, cards: rollCards(g) }
  g.state = 'pick'
  g.events.push({ type: 'offer', chest })
}

export function choose(g, index) {
  const card = g.pick?.cards[index]
  if (!card) return false
  if (card.kind === 'heal') heal(g, g.player.maxHp * 0.4)
  else if (card.kind === 'evo') g.weapons.find((w) => w.id === card.id).evolved = true
  else {
    const list = card.kind === 'weapon' ? g.weapons : g.passives
    const owned = list.find((v) => v.id === card.id)
    if (owned) owned.level++
    else list.push({ id: card.id, level: 1, evolved: false, cd: 0.2 })
    if (card.id === 'non') { g.player.maxHp += 20; heal(g, 20) }
  }
  g.pick = null
  g.state = 'play'
  g.player.inv = Math.max(g.player.inv, 0.8)
  g.events.push({ type: 'chosen', card })
  offer(g)
  return true
}

export function reroll(g) {
  if (!g.pick || !g.rerolls) return false
  g.rerolls--
  g.pick.cards = rollCards(g)
  return true
}

const sweep = (list) => {
  let n = 0
  for (const item of list) if (!item.dead) list[n++] = item
  list.length = n
}

export function step(g, dt, input) {
  if (g.state !== 'play') return
  g.t += dt
  stepPlayer(g, dt, input)
  direct(g, dt)
  stepEnemies(g, dt)
  const due = g.timers.filter((t) => (t.t -= dt) <= 0)
  g.timers = g.timers.filter((t) => t.t > 0)
  for (const t of due) t.run()
  stepWeapons(g, dt)
  stepShots(g, dt)
  for (const zone of g.zones) {
    zone.t -= dt
    if (zone.t > 0) continue
    zone.dead = true
    if (zone.kind !== 'circle') continue
    g.events.push({ type: 'slam', x: zone.x, z: zone.z, size: zone.r })
    if (Math.hypot(g.player.x - zone.x, g.player.z - zone.z) < zone.r) hurt(g, zone.dmg)
  }
  stepPickups(g, dt)
  for (const list of [g.enemies, g.shots, g.gems, g.drops, g.waves, g.zones]) sweep(list)
  offer(g)
}
