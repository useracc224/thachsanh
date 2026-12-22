// Game rules only. No three.js here, so check.mjs can play whole runs in Node.
import {
  BOSS_TIME, CHARACTERS, ELITES, ENDLESS, ENEMIES, MID_BOSSES, MAX_ENEMIES, MAX_PASSIVE, MAX_WEAPON, PASSIVES, RAGE, SLOTS, WEAPONS,
  crowd, dmgScale, hpScale, spawnRate, weaponStats, xpNeed,
} from './data.js'
import { ARENA, LANDS } from './map.js'
import { STORY } from './story.js'

const CELL = 3, DIM = 48, OFFSET = 72
const TAU = Math.PI * 2
const MAX_GEMS = 350
const MAX_TRAPS = 24
const cellOf = (v) => Math.max(0, Math.min(DIM - 1, ((v + OFFSET) / CELL) | 0))
const angleGap = (a, b) => Math.abs(((a - b + Math.PI * 3) % TAU + TAU) % TAU - Math.PI)

// chapter: 0 to 3 plays that chapter of the character's tale; null is the five-minute survival run.
export function createGame(random = Math.random, char = 'sanh', chapter = null) {
  const who = CHARACTERS[char], level = STORY[char][chapter] ?? null
  const land = LANDS[level?.land ?? 'lang'], guard = level?.goal.kind === 'guard'
  // The ward stands in the middle; the hero starts beside it.
  const ward = guard ? { kind: level.goal.ward, x: 0, z: 0, r: 1.7, hp: level.goal.hp, maxHp: level.goal.hp, hit: 0 } : null
  // Each run favours some enemies over others, so no two runs meet the same crowd.
  const taste = Object.fromEntries(Object.keys(ENEMIES).map((k) => [k, 0.6 + random() * 0.9]))
  return {
    random, char, taste, t: 0, tick: 0, state: 'play', kills: 0, rerolls: 2, pick: null, picksDue: level?.start ?? 0, chestsDue: 0,
    chapter, level, land, ward, colliders: ward ? [...land.colliders, ward] : land.colliders,
    // stage: 'goal' until the task is done, then 'boss'. have counts towards the task.
    stage: 'goal', have: 0, finds: [], bossesDue: level ? [...level.boss] : [], lost: null,
    player: {
      x: 0, z: ward ? 4 : 0, slow: 0, vx: 0, vz: 0, face: 0, hp: who.hp, maxHp: who.hp, r: 0.45,
      inv: 0, dash: 0, dashCd: 0, dashA: 0, level: 1, xp: 0, skill: 0, rage: 0, fireCd: 0,
    },
    weapons: [{ id: who.weapon, level: 1, evolved: false, cd: 0.4 }],
    passives: [],
    enemies: [], shots: [], gems: [], drops: [], waves: [], zones: [], timers: [], pets: [], traps: [], fires: [],
    grid: Array.from({ length: DIM * DIM }, () => []),
    events: [], met: new Set(), damageBy: {}, hurtBy: {}, slainBy: null, orbit: 0, spawnDebt: 0, eliteIndex: 0, boss: null, nextId: 1,
    power: 0, bossKills: 0, endless: false, wonAt: 0, nextElite: 0, nextMid: 0, nextBoss: 0,
  }
}

// Where this moment sits on the difficulty curve.
const heat = (g) => (g.level ? g.level.from + g.t * g.level.pace : g.t)

export const passiveLevel = (g, id) => g.passives.find((p) => p.id === id)?.level ?? 0
const bonus = (g, id) => passiveLevel(g, id) * PASSIVES[id].per
const might = (g) => (1 + bonus(g, 'trau')) * (1 + g.power)

// Rage runs from 0 to 1, stays put until used, and does not build while a skill is running.
function enrage(g, amount) {
  const p = g.player
  if (p.skill > 0 || p.rage >= 1) return
  p.rage = Math.min(1, p.rage + amount / CHARACTERS[g.char].skill.need / (1 - bonus(g, 'sao')))
  if (p.rage >= 1) g.events.push({ type: 'ready' })
}
export const riding = (g) => g.char === 'giong' && g.player.skill > 0
export const flying = (g) => g.char === 'tam' && g.player.skill > 0
export const usable = (g, id) => !WEAPONS[id].owner || WEAPONS[id].owner === g.char
export const lureRadius = (g) => 3.2 * (1 + bonus(g, 'den'))

export function liveStats(g, w) {
  const s = weaponStats(w.id, w.level, w.evolved)
  s.dmg *= might(g)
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

// Everything touching a strip of the given length, starting at x, z and heading along a.
function strip(g, x, z, a, length, half, visit) {
  const sx = Math.sin(a), sz = Math.cos(a)
  for (const e of g.enemies) {
    if (e.dead) continue
    const dx = e.x - x, dz = e.z - z, along = dx * sx + dz * sz, side = dx * sz - dz * sx
    if (along > -e.r && along < length + e.r && Math.abs(side) < half + e.r) visit(e, side)
  }
}

export function spawn(g, kind, x, z, elite = false) {
  const base = ENEMIES[kind]
  if (!g.met.has(kind)) {
    g.met.add(kind)
    g.events.push({ type: 'meet', kind })
  }
  const scale = hpScale(heat(g))
  const grow = kind === 'chan' ? 1 + g.bossKills : !base.boss ? scale : g.endless ? scale / 2 : 1
  const hp = base.hp * grow * (elite ? 14 : 1)
  const e = {
    id: g.nextId++, kind, x, z, face: 0, hp, maxHp: hp, elite, base, name: base.name, final: false, loot: 0, shell: 0,
    guard: (base.guard ?? 0) * scale * (elite ? 5 : 1),
    r: base.r * (elite ? 1.8 : 1), speed: base.speed * (0.88 + g.random() * 0.24),
    dmg: base.dmg * dmgScale(heat(g)) * (elite ? 1.5 : 1),
    kx: 0, kz: 0, flash: 0, orbitCd: 0, burnCd: 0, slow: 0, phase: g.random() * 6, born: 0,
    ai: base.boss ? 'chase' : null, aiT: 2, aiN: 0, shootCd: 2 + g.random() * 2, dead: false,
  }
  e.face = Math.atan2(g.player.x - x, g.player.z - z)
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
  if (e.shell > 0) {
    amount *= 0.2
    g.events.push({ type: 'block', x: e.x, z: e.z })
  }
  // Hits shoving it backwards came from the front. Strikes without a shove go round the shield.
  if (e.guard > 0 && kx * Math.sin(e.face) + kz * Math.cos(e.face) < -0.1) {
    e.guard -= amount
    e.flash = 0.08
    g.events.push({ type: e.guard > 0 ? 'block' : 'break', x: e.x, z: e.z })
    return
  }
  g.damageBy[source] = (g.damageBy[source] ?? 0) + Math.min(amount, e.hp)
  // A skill does not pay for the next one.
  if (source !== 'skill') {
    const share = Math.min(amount, e.hp) / e.maxHp
    enrage(g, (e.base.boss ? RAGE.boss : e.elite ? RAGE.elite : 0) * share + (amount >= e.hp ? RAGE.kill(heat(g)) : 0))
  }
  e.hp -= amount
  e.flash = 0.13
  if (!e.base.boss) {
    const k = e.elite ? 0.25 : e.base.knock ?? 1
    e.kx += kx * k
    e.kz += kz * k
  }
  g.events.push({ type: 'hit', x: e.x, z: e.z, h: e.r * 2 + 0.6, amount: Math.round(amount), crit, source })
  if (e.hp <= 0) kill(g, e, kx, kz)
}

// Whatever a beaten boss had wound up goes with it.
function calm(g) {
  for (const z of g.zones) z.dead = true
  for (const s of g.shots) if (s.hostile) s.dead = true
}

function kill(g, e, kx, kz) {
  e.dead = true
  g.kills++
  g.events.push({ type: 'death', e, kx, kz })
  if (g.boss === e) g.boss = null
  if (g.level) {
    if (g.stage === 'goal' && g.level.goal.kind === 'kill') g.have++
    if (e.final) {
      calm(g)
      if (g.bossesDue.length) g.nextBoss = g.t + 3
      else {
        g.state = 'win'
        g.events.push({ type: 'win' })
        return
      }
    }
  } else if (e.kind === 'chan') {
    g.bossKills++
    calm(g)
    g.nextBoss = g.t + ENDLESS.boss
    if (!g.endless) {
      g.state = 'win'
      g.events.push({ type: 'win' })
      return
    }
  }
  if (e.kind === 'bo') {
    const t = 0.6, r = e.elite ? 4 : 2.3
    g.zones.push({ kind: 'circle', from: 'bo', x: e.x, z: e.z, r, t, max: t, dmg: e.dmg * 1.2, burst: 26 * hpScale(heat(g)) })
  }
  if (e.kind === 'goc') for (let i = 0; i < 3 && g.enemies.length < MAX_ENEMIES; i++) {
    const a = g.random() * TAU
    spawn(g, 'mam', e.x + Math.sin(a) * 0.7, e.z + Math.cos(a) * 0.7)
  }
  dropGem(g, e.x, e.z, e.base.xp * (e.elite ? 12 : 1) * (g.level?.xp ?? 1) + e.loot)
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

// by: the enemy kind behind the blow.
function hurt(g, amount, by) {
  const p = g.player
  if (p.inv > 0 || p.dash > 0 || flying(g) || g.state !== 'play') return false
  if (riding(g)) amount *= 0.5
  amount = Math.max(1, amount - passiveLevel(g, 'non') - CHARACTERS[g.char].armor)
  p.hp -= amount
  g.hurtBy[by] = (g.hurtBy[by] ?? 0) + amount
  enrage(g, RAGE.hurt * amount / p.maxHp)
  p.inv = 0.5
  g.events.push({ type: 'hurt' })
  if (p.hp <= 0) {
    p.hp = 0
    g.slainBy = by
    g.state = 'over'
    g.events.push({ type: 'over' })
  }
  return true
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
        life: 0.95, source: 'cung', dmg: s.dmg, pierce: s.pierce, r: 0.4, hits: new Set(),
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

Object.assign(FIRE, {
  nui(g, s, w) {
    const p = g.player
    const [target] = nearest(g, p.x, p.z, 1.6 + s.n * 1.5, 1)
    if (!target) return false
    const aim = Math.atan2(target.x - p.x, target.z - p.z), x = p.x, z = p.z
    for (const side of w.evolved ? [-0.55, 0, 0.55] : [0])
      for (let i = 0; i < s.n; i++)
        later(g, i * 0.07, () => {
          const a = aim + side, d = 1.6 + i * 1.5, bx = x + Math.sin(a) * d, bz = z + Math.cos(a) * d
          g.events.push({ type: 'rock', x: bx, z: bz, size: s.size * (0.8 + i * 0.08), quiet: side !== 0 })
          blast(g, bx, bz, s.size, s.dmg, 'nui', 7)
        })
  },
  rong(g, s, w) {
    const p = g.player
    const targets = nearest(g, p.x, p.z, 11, s.n)
    if (!targets.length) return false
    for (let i = 0; i < s.n; i++) {
      const e = targets[i % targets.length], first = Math.atan2(targets[0].x - p.x, targets[0].z - p.z)
      const a = w.evolved ? first + (i / s.n) * TAU : Math.atan2(e.x - p.x, e.z - p.z) + Math.floor(i / targets.length) * 0.5
      g.shots.push({
        kind: 'dragon', source: 'rong', x: p.x, z: p.z, vx: Math.sin(a) * 19, vz: Math.cos(a) * 19, a, side: i % 2 ? -1 : 1,
        t: 0, life: 3, dmg: s.dmg, pierce: 1e9, r: s.size, hits: new Set(),
      })
    }
    g.events.push({ type: 'dragon' })
  },
  dua(g, s, w) {
    const p = g.player
    const targets = nearest(g, p.x, p.z, 13, s.n)
    if (!targets.length) return false
    for (let i = 0; i < s.n; i++) {
      const e = targets[i % targets.length], a = Math.atan2(e.x - p.x, e.z - p.z) + Math.floor(i / targets.length) * 0.4
      g.shots.push({
        kind: 'melon', source: 'dua', x: p.x, z: p.z, vx: Math.sin(a) * 17, vz: Math.cos(a) * 17,
        life: 1.1, dmg: s.dmg, pierce: s.hop, r: 0.6, hits: new Set(), burst: w.evolved,
      })
    }
    g.events.push({ type: 'throw' })
  },
  gay(g, s, w) {
    const p = g.player
    const [target] = nearest(g, p.x, p.z, s.size + 1, 1)
    if (!target) return false
    const aim = Math.atan2(target.x - p.x, target.z - p.z)
    for (let i = 0; i < s.n; i++)
      later(g, i * 0.2, () => {
        const a = aim + i * Math.PI, sx = Math.sin(a), sz = Math.cos(a)
        g.events.push({ type: 'thrust', a, size: s.size })
        strip(g, p.x, p.z, a, s.size, 0.9, (e) => damage(g, e, s.dmg, 'gay', sx * 12, sz * 12))
        if (!w.evolved) return
        const x = p.x + sx * s.size, z = p.z + sz * s.size
        later(g, 0.12, () => {
          g.events.push({ type: 'bamboo', x, z, size: 2.5 })
          blast(g, x, z, 2.5, s.dmg * 0.6, 'gay', 5)
        })
      })
  },
  no(g, s, w) {
    const p = g.player
    const [target] = nearest(g, p.x, p.z, 11, 1)
    if (!target) return false
    const aim = Math.atan2(target.x - p.x, target.z - p.z)
    for (let k = 0; k < (w.evolved ? 3 : 1); k++)
      later(g, k * 0.12, () => {
        for (let i = 0; i < s.n; i++) {
          const a = aim + (i - (s.n - 1) / 2) * 0.13
          g.shots.push({
            kind: 'quarrel', source: 'no', x: p.x, z: p.z, vx: Math.sin(a) * 27, vz: Math.cos(a) * 27,
            life: 0.42, dmg: s.dmg, pierce: s.pierce, r: 0.35, hits: new Set(),
          })
        }
        g.events.push({ type: 'bow' })
      })
  },
  banh(g, s, w) {
    const p = g.player
    if (!nearest(g, p.x, p.z, 14, 1).length) return false
    for (let i = 0; i < s.n; i++) {
      const a = p.face + (i / s.n) * TAU, d = s.n > 1 ? 1.2 : 0
      g.traps.push({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, age: 0, pull: w.evolved ? 0.6 : 0, dmg: s.dmg, size: s.size, evolved: w.evolved })
    }
    g.events.push({ type: 'place', x: p.x, z: p.z })
    for (let i = 0; i < g.traps.length - MAX_TRAPS; i++) g.traps[i].spent = true
  },
})

const SKILL = {
  sanh(g, s, a) {
    const p = g.player
    p.face = a
    // He leaps first; the axe lands a moment later.
    later(g, 0.24, () => {
      g.events.push({ type: 'cleave', x: p.x, z: p.z, a, length: s.length, half: s.half })
      strip(g, p.x, p.z, a, s.length, s.half, (e, side) => {
        const k = side < 0 ? -14 : 14
        e.guard = 0
        damage(g, e, skillDamage(g, s.dmg), 'skill', Math.cos(a) * k, -Math.sin(a) * k)
      })
    })
  },
  giong(g, s) { g.player.skill = s.time; g.events.push({ type: 'mount' }) },
  tam(g, s) { g.player.skill = s.time; g.events.push({ type: 'bird' }) },
  son(g, s) {
    const p = g.player, x = p.x, z = p.z
    p.inv = Math.max(p.inv, 0.5)
    // Three rings, each pushing out what the one before threw up.
    for (const [i, r] of [2.6, 5.2, 7.8].entries())
      later(g, 0.12 + i * 0.16, () => {
        g.events.push({ type: 'peaks', x, z, r })
        near(g, x, z, r + 0.9, (e, d) => {
          e.slow = Math.max(e.slow, s.slow)
          if (d < r - 2.2) return
          e.guard = 0
          damage(g, e, skillDamage(g, s.dmg), 'skill', ((e.x - x) / (d || 1)) * 15, ((e.z - z) / (d || 1)) * 15)
        })
      })
  },
  long(g, s) { g.player.skill = s.time; g.events.push({ type: 'summon' }) },
  tiem(g, s) {
    const p = g.player, pool = nearest(g, p.x, p.z, 13, 60)
    heal(g, p.maxHp * s.heal)
    for (let i = 0; i < s.n; i++)
      later(g, 0.1 + i * 0.09, () => {
        const e = pool[(g.random() * pool.length) | 0], a = g.random() * TAU, d = 2 + g.random() * 6
        const x = e ? e.x : p.x + Math.sin(a) * d, z = e ? e.z : p.z + Math.cos(a) * d
        g.events.push({ type: 'melonfall', x, z, t: 0.35 })
        later(g, 0.35, () => {
          g.events.push({ type: 'splat', x, z, size: s.size })
          blast(g, x, z, s.size, skillDamage(g, s.dmg), 'skill', 9)
        })
      })
  },
}

// Head first, then the body, along a spiral that widens and tightens again.
export function dragonPath(g) {
  const s = CHARACTERS.long.skill, p = g.player
  if (g.char !== 'long' || p.skill <= 0) return []
  const done = 1 - p.skill / s.time
  return Array.from({ length: 13 }, (_, i) => {
    const u = Math.max(0, done - i * 0.022), a = u * TAU * 3.4, r = 1.6 + Math.sin(u * Math.PI) * 6.2
    return { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r, a, u }
  })
}
const skillDamage = (g, base) => base * (1 + 0.1 * g.player.level) * might(g)

function stepSkill(g, dt, input) {
  const p = g.player, s = CHARACTERS[g.char].skill
  if (input.skill && p.rage >= 1) {
    p.rage = 0
    g.events.push({ type: 'cast' })
    SKILL[g.char](g, s, Math.hypot(input.x, input.z) > 0.1 ? Math.atan2(input.x, input.z) : p.face)
  } else if (p.skill > 0) {
    p.skill -= dt
    if (g.char === 'giong') {
      p.fireCd -= dt
      if (p.fireCd <= 0) {
        p.fireCd = 0.25
        g.fires.push({ x: p.x, z: p.z, r: 1.3, t: 3, dmg: skillDamage(g, s.fire) })
      }
    } else if (g.char === 'long') {
      for (const [i, b] of dragonPath(g).entries()) if (i % 2 === 0) near(g, b.x, b.z, 1.1, (e, d) => {
        if (e.burnCd > 0) return
        e.burnCd = 0.35
        damage(g, e, skillDamage(g, s.dmg), 'skill', ((e.x - p.x) / (d || 1)) * 4, ((e.z - p.z) / (d || 1)) * 4)
      })
    } else if (p.skill <= 0) {
      p.inv = Math.max(p.inv, 0.4)
      g.events.push({ type: 'land', x: p.x, z: p.z, size: s.size })
      blast(g, p.x, p.z, s.size, skillDamage(g, s.dmg), 'skill', 14)
    }
  }
  for (const f of g.fires) {
    f.t -= dt
    f.dead = f.t <= 0
    near(g, f.x, f.z, f.r, (e) => {
      if (e.burnCd > 0) return
      e.burnCd = 0.5
      damage(g, e, f.dmg, 'skill')
    })
  }
}

function stepPets(g, dt) {
  const w = g.weapons.find((v) => v.id === 'bong')
  if (!w) return
  const p = g.player, s = liveStats(g, w)
  while (g.pets.length < s.n) g.pets.push({ x: p.x, z: p.z, face: p.face, cd: 0, target: null })
  g.pets.forEach((pet, i) => {
    pet.cd -= dt
    let e = pet.target
    if (!e || e.dead || Math.hypot(e.x - p.x, e.z - p.z) > 10) {
      const near9 = nearest(g, p.x, p.z, 9, s.n)
      e = pet.target = near9.find((o) => !g.pets.some((q) => q.target === o)) ?? near9[0] ?? null
    }
    const a = g.orbit * 0.6 + (i / s.n) * TAU
    const tx = e ? e.x : p.x + Math.sin(a) * 1.7, tz = e ? e.z : p.z + Math.cos(a) * 1.7
    const dx = tx - pet.x, dz = tz - pet.z, d = Math.hypot(dx, dz) || 0.001
    const move = Math.min(e ? Math.max(0, d - e.r * 0.7) : d, 13 * dt)
    pet.x += (dx / d) * move
    pet.z += (dz / d) * move
    if (d > 0.1) pet.face = Math.atan2(dx, dz)
    if (!e || pet.cd > 0 || d > s.size + e.r) return
    pet.cd = s.cd
    g.events.push({ type: 'bite', x: e.x, z: e.z, evolved: w.evolved })
    if (!w.evolved) return damage(g, e, s.dmg, 'bong')
    heal(g, 0.15)
    near(g, e.x, e.z, 1.8, (o) => damage(g, o, s.dmg, 'bong'))
  })
}

function stepTraps(g, dt) {
  for (const trap of g.traps) {
    trap.age += dt
    if (!trap.spent && !trap.lit) {
      if (trap.age > 6) trap.lit = true
      else if (trap.age > 0.4) near(g, trap.x, trap.z, 1.2, () => { trap.lit = true })
      if (!trap.lit) continue
    }
    if (trap.pull > 0 && !trap.spent) {
      trap.pull -= dt
      near(g, trap.x, trap.z, 5, (e, d) => {
        if (e.base.boss || e.elite || d < 0.6) return
        e.x -= ((e.x - trap.x) / d) * 7 * dt
        e.z -= ((e.z - trap.z) / d) * 7 * dt
      })
      continue
    }
    trap.dead = true
    blast(g, trap.x, trap.z, trap.size, trap.dmg, 'banh')
  }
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
  const who = CHARACTERS[g.char]
  p.slow -= dt
  const speed = who.speed * (1 + bonus(g, 'dep')) * (p.skill > 0 ? who.skill.boost : 1) * (p.slow > 0 ? 0.6 : 1)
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
  if (flying(g)) confine(p)
  else collide(g, p)
  heal(g, passiveLevel(g, 'non') * 0.4 * dt)
}

function collide(g, o) {
  for (const c of g.colliders) {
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

function hostile(g, kind, { x, z, kind: by }, a, speed, dmg) {
  g.shots.push({
    kind, by, hostile: true, x, z, vx: Math.sin(a) * speed, vz: Math.cos(a) * speed,
    life: 3.4, dmg, r: kind === 'fire' || kind === 'water' ? 0.5 : 0.35,
  })
}

// Boar, rider, shrimp: stops, marks a line, then runs down it. Returns the speed factor.
function stepDash(g, e, dt, d, toPlayer) {
  const run = e.base.dash
  e.aiT -= dt
  if (e.ai === 'aim') {
    if (e.aiT <= 0) { e.ai = 'charge'; e.aiT = run.time }
    return 0
  }
  if (e.ai === 'charge') {
    if (e.aiT <= 0) { e.ai = null; e.aiT = 3.2 + g.random() }
    return run.speed / e.speed
  }
  e.face = toPlayer
  // Only a few at a time, or the red lines leave nowhere to stand.
  if (e.aiT > 0 || d > run.far || d < 3 || g.zones.filter((z) => z.by).length >= 3) return 1
  e.ai = 'aim'
  e.aiT = 0.7
  g.zones.push({ kind: 'line', x: e.x, z: e.z, a: toPlayer, length: run.length, r: e.r, t: 0.7, max: 0.7, by: e })
  return 0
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
    const moves = e.final ? e.moves : e.base.moves
    const move = moves[e.aiN++ % moves.length]
    if (move === 'aim') {
      const t = rage ? 0.65 : 0.85
      g.zones.push({ kind: 'line', x: e.x, z: e.z, a: toPlayer, length: 17, r: e.r, t, max: t })
      next('aim', t)
    } else if (move === 'slam') {
      const t = rage ? 0.9 : 1.15
      g.zones.push({ kind: 'circle', from: e.kind, big: true, x: e.x, z: e.z, r: 7.5, t, max: t, dmg: e.dmg * 1.3 })
      next('slam', t)
    } else if (move === 'blink') {
      g.zones.push({ kind: 'circle', from: e.kind, x: p.x, z: p.z, r: 3, t: 0.95, max: 0.95, dmg: e.dmg * 1.2 })
      e.toX = p.x
      e.toZ = p.z
      next('blink', 0.95)
    } else if (move === 'fan') {
      // Strips with gaps between them: stand still in a gap, or run through before it closes.
      const t = rage ? 0.9 : 1.1, wide = rage ? 3 : 2
      for (let i = -wide; i <= wide; i++)
        g.zones.push({ kind: 'line', from: e.kind, x: e.x, z: e.z, a: toPlayer + i * 0.42, length: 16, r: 0.95, t, max: t, dmg: e.dmg * 1.1 })
      next('fan', t)
    } else if (move === 'rain') {
      for (let i = 0; i < (rage ? 11 : 8); i++)
        later(g, i * 0.17, () => {
          if (e.dead) return
          const a = g.random() * TAU, off = i % 3 ? 2 + g.random() * 6 : 0
          g.zones.push({ kind: 'circle', from: e.kind, x: p.x + Math.sin(a) * off, z: p.z + Math.cos(a) * off, r: 2.3, t: 0.95, max: 0.95, dmg: e.dmg })
        })
      next('rain', 1.6)
    } else if (move === 'call') {
      next('call', 0.7)
    } else next(move, 1.5)
    g.events.push({ type: 'warn', move, x: e.x, z: e.z })
    e.shots = 0
    return 0
  }
  if (e.ai === 'aim') {
    if (e.aiT <= 0) { next('charge', 0.62); g.events.push({ type: 'charge', x: e.x, z: e.z }) }
    return 0
  }
  if (e.ai === 'fan' || e.ai === 'rain') {
    if (e.aiT <= 0) next('chase', rage ? 1.1 : 2)
    return 0
  }
  if (e.ai === 'call') {
    if (e.aiT <= 0) {
      const count = Math.min(rage ? 8 : 5, MAX_ENEMIES - g.enemies.length)
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU
        spawn(g, e.base.minion, e.x + Math.sin(a) * (e.r + 1.4), e.z + Math.cos(a) * (e.r + 1.4))
      }
      g.events.push({ type: 'called', x: e.x, z: e.z })
      next('chase', rage ? 1.2 : 2.2)
    }
    return 0
  }
  if (e.ai === 'blink') {
    if (e.aiT <= 0) {
      g.events.push({ type: 'blink', x: e.x, z: e.z })
      e.x = e.toX
      e.z = e.toZ
      next('chase', rage ? 1 : 1.7)
    }
    return 0
  }
  if (e.ai === 'fox') {
    e.face = toPlayer
    if (e.shots < 2 && e.aiT < 1.1 - e.shots * 0.5) {
      const count = rage ? 12 : 9
      for (let i = 0; i < count; i++) hostile(g, e.base.shot, e, toPlayer + ((i + e.shots / 2) / count) * TAU, 6.5, e.dmg * 0.7)
      e.shots++
      g.events.push({ type: 'spit', x: e.x, z: e.z })
    }
    if (e.aiT <= 0) next('chase', rage ? 1 : 1.7)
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
      if (rage) for (let i = 0; i < 14; i++) hostile(g, e.base.shot ?? 'fire', e, (i / 14) * TAU, 7.5, e.dmg * 0.55)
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
      hostile(g, e.base.shot, e, e.face + (i - (count - 1) / 2) * 0.2 + (e.shots % 2) * 0.1, 9, e.dmg * 0.55)
    g.events.push({ type: 'spit', x: e.x, z: e.z })
  }
  if (e.aiT <= 0) next('chase', rage ? 1.2 : 2.2)
  return 0
}

// The nearest gem worth a detour, looked up a few times a second.
function rob(g, e, dt) {
  e.aiT -= dt
  if (e.aiT <= 0 || e.gem === undefined) {
    e.aiT = 0.35
    e.gem = null
    let best = 7
    for (const gem of g.gems) {
      const d = gem.pull ? best : Math.hypot(gem.x - e.x, gem.z - e.z)
      if (d < best) { best = d; e.gem = gem }
    }
  }
  if (!e.gem || e.gem.dead || e.gem.pull) return null
  if (Math.hypot(e.gem.x - e.x, e.gem.z - e.z) > 0.7) return e.gem
  e.loot += e.gem.value
  e.gem.dead = true
  return null
}

function stepEnemies(g, dt) {
  const p = g.player, ward = g.stage === 'goal' ? g.ward : null
  let bites = 0
  if (ward) ward.hit -= dt
  for (const c of g.grid) c.length = 0
  for (const e of g.enemies) g.grid[cellOf(e.z) * DIM + cellOf(e.x)].push(e)
  for (const e of g.enemies) {
    e.born += dt
    e.flash -= dt
    e.orbitCd -= dt
    e.burnCd -= dt
    e.slow -= dt
    let dx = p.x - e.x, dz = p.z - e.z
    let d = Math.hypot(dx, dz) || 0.001
    if (d > 40 && !e.base.boss) {
      [e.x, e.z] = spawnPoint(g)
      continue
    }
    // Two in five go for the ward, unless the hero is in their face. Rats go for gems.
    const prey = e.base.boss ? null : ward && e.id % 5 < 2 && d > 4 ? ward : e.kind === 'chuot' ? rob(g, e, dt) : null
    if (prey) { dx = prey.x - e.x; dz = prey.z - e.z; d = Math.hypot(dx, dz) || 0.001 }
    const toPlayer = Math.atan2(dx, dz)
    let move = 1
    if (e.base.boss) move = stepBoss(g, e, dt, toPlayer)
    else if (e.base.dash) move = stepDash(g, e, dt, d, toPlayer)
    else {
      // Straw men turn slowly, so running round one gets behind its shield.
      if (e.guard > 0) e.face += Math.max(-1.5 * dt, Math.min(1.5 * dt, Math.atan2(Math.sin(toPlayer - e.face), Math.cos(toPlayer - e.face))))
      else e.face = toPlayer
      if (e.kind === 'mo') {
        if (d < 11) move = d < 8 ? -0.8 : 0
        e.shootCd -= dt
        if (e.shootCd <= 0) {
          e.shootCd = 3.5
          let helped = false
          near(g, e.x, e.z, 7, (o) => {
            if (o.base.boss || o.hp >= o.maxHp) return
            o.hp = Math.min(o.maxHp, o.hp + o.maxHp * (o.elite ? 0.06 : 0.35))
            helped = true
          })
          if (helped) g.events.push({ type: 'mend', x: e.x, z: e.z, size: 7 })
        }
      }
      if (e.kind === 'matroi' || e.kind === 'doi') e.face += Math.sin(g.t * (e.kind === 'doi' ? 3.6 : 2.2) + e.id) * 0.6
      if (e.base.keep) {
        if (d < e.base.keep) move = d < e.base.keep * 0.57 ? -0.6 : 0
        e.shootCd -= dt
        if (e.shootCd <= 0 && d < e.base.keep * 2) {
          e.shootCd = 4.4
          const [shot, speed] = { coc: ['spit', 7.5], xathu: ['dart', 11], nhen: ['web', 9] }[e.kind]
          hostile(g, shot, e, toPlayer, speed, e.dmg)
          g.events.push({ type: 'spit', x: e.x, z: e.z })
        }
      }
      // Snails pull into the shell for a while: hit something else, or wait.
      if (e.kind === 'oc') {
        e.aiT -= dt
        if (e.aiT <= 0) { e.shell = e.shell > 0 ? 0 : 1; e.aiT = e.shell ? 1.6 : 3 + g.random() }
        if (e.shell) move = 0
      }
      if (e.kind === 'sua') {
        e.shootCd -= dt
        if (e.shootCd <= 0 && d < 4.5) {
          e.shootCd = 4 + g.random()
          g.zones.push({ kind: 'circle', from: 'sua', x: e.x, z: e.z, r: e.elite ? 4 : 2.4, t: 0.9, max: 0.9, dmg: e.dmg * 1.1, by: e })
        }
        if (d < 1.5) move = 0.4
      }
    }
    const v = e.speed * move * (e.slow > 0 ? 0.45 : 1) * Math.min(1, e.born * 2)
    e.x += (Math.sin(e.face) * v + e.kx) * dt
    e.z += (Math.cos(e.face) * v + e.kz) * dt
    const drag = Math.exp(-dt * 7)
    e.kx *= drag
    e.kz *= drag
    e.phase += (2 + Math.abs(v) * 2.6) * dt
    // Half the crowd spreads out each tick, twice as hard: same look, half the work.
    if (!e.base.boss && (e.id + g.tick) % 2) near(g, e.x, e.z, e.r * 0.8, (o, gap) => {
      if (o === e) return
      const push = ((e.r + o.r) * 0.9 - gap) * dt * 14
      if (push <= 0 || !gap) return
      e.x += ((e.x - o.x) / gap) * push
      e.z += ((e.z - o.z) / gap) * push
    })
    if (e.base.fly || e.kind === 'chan') confine(e)
    else collide(g, e)
    if (prey === ward && ward && Math.hypot(ward.x - e.x, ward.z - e.z) < ward.r + e.r + 0.35) {
      bites += e.base.dmg
      if (ward.hit <= 0) { ward.hit = 0.6; g.events.push({ type: 'gnaw', x: ward.x, z: ward.z }) }
    }
    dx = p.x - e.x
    dz = p.z - e.z
    d = Math.hypot(dx, dz)
    if (d >= e.r + p.r + (riding(g) ? 0.7 : 0) || e.born < 0.4) continue
    if (!riding(g) || e.base.boss) { if (d < e.r + p.r) hurt(g, e.dmg, e.kind) }
    else if (e.orbitCd <= 0) {
      e.orbitCd = 0.4
      damage(g, e, skillDamage(g, CHARACTERS.giong.skill.dmg), 'skill', (-dx / (d || 1)) * 16, (-dz / (d || 1)) * 16)
    }
  }
  // Only so many fit around it, so a crowd takes time to bring it down.
  if (ward) ward.hp -= Math.min(80, bites) * dt * 0.1
}

// Off to the closest enemy it has not touched yet, or it rolls to a stop.
function bounce(g, s, from) {
  const next = nearest(g, s.x, s.z, 8, 12).find((e) => e !== from && !s.hits.has(e.id))
  if (!next) { s.dead = true; return }
  const a = Math.atan2(next.x - s.x, next.z - s.z)
  s.vx = Math.sin(a) * 17
  s.vz = Math.cos(a) * 17
  s.life = 0.8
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
    if (s.kind === 'dragon') {
      // Out with a weave, then home, wherever home is by now. The way back bites again.
      s.t += dt
      if (s.t >= 0.5 && !s.back) { s.back = true; s.hits.clear() }
      const home = Math.atan2(p.x - s.x, p.z - s.z), a = s.back ? home : s.a + s.side * Math.cos(s.t * 12) * 0.7
      s.vx = Math.sin(a) * 19
      s.vz = Math.cos(a) * 19
      if (s.back && Math.hypot(p.x - s.x, p.z - s.z) < 0.9) s.dead = true
    }
    s.x += s.vx * dt
    s.z += s.vz * dt
    s.life -= dt
    if (s.life <= 0) s.dead = true
    else if (s.hostile) {
      if (Math.hypot(s.x - p.x, s.z - p.z) < s.r + p.r) { s.dead = true; if (hurt(g, s.dmg, s.by) && s.kind === 'web') p.slow = 1.6 }
    } else near(g, s.x, s.z, s.r, (e) => {
      if (s.dead || s.hits.has(e.id)) return
      s.hits.add(e.id)
      damage(g, e, s.dmg, s.source, s.vx * 0.12, s.vz * 0.12)
      if (s.burst) blast(g, s.x, s.z, 1.9, s.dmg * 0.5, 'dua', 5)
      if (s.pierce-- <= 0) s.dead = true
      else if (s.kind === 'melon') bounce(g, s, e)
    })
  }
}

function stepWeapons(g, dt) {
  const p = g.player
  for (const w of g.weapons) {
    if (!FIRE[w.id]) continue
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

function arrive(g, kinds) {
  const kind = kinds[(g.random() * kinds.length) | 0]
  const e = spawn(g, kind, ...spawnPoint(g), !ENEMIES[kind].boss)
  if (e.base.boss) g.boss = e
  g.events.push({ type: 'arrive', kind, elite: e.elite })
}

// Carry on after the win with the same build. A chapter ends where it ends.
export function continueRun(g) {
  if (g.state !== 'win' || g.level) return false
  Object.assign(g, { state: 'play', endless: true, wonAt: g.t, nextElite: g.t + ENDLESS.elite, nextMid: g.t + ENDLESS.mid })
  g.player.inv = 2
  g.zones.length = 0
  g.shots.length = 0
  return true
}

function placeFind(g) {
  const from = g.finds[0] ?? g.player
  for (let i = 0; i < 40; i++) {
    const a = g.random() * TAU, d = 12 + g.random() * (ARENA - 18), x = Math.sin(a) * d, z = Math.cos(a) * d
    const far = Math.hypot(x - from.x, z - from.z)
    if ((far < 18 || far > 42) && i < 30) continue
    if (g.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.6)) continue
    g.finds = [{ kind: g.level.goal.find, x, z }]
    return
  }
  // Nowhere clear after forty tries: the middle always is.
  g.finds = [{ kind: g.level.goal.find, x: 0, z: 0 }]
}

// The chapter's task, then its bosses one by one.
function stepTask(g) {
  const { goal, boss } = g.level
  if (g.stage === 'goal') {
    if (goal.time) g.have = Math.min(goal.time, g.t)
    if (goal.kind === 'gather') {
      if (!g.finds.length) placeFind(g)
      const [find] = g.finds
      if (Math.hypot(g.player.x - find.x, g.player.z - find.z) < 1.7) {
        g.have++
        g.events.push({ type: 'found', kind: find.kind, x: find.x, z: find.z, have: g.have })
        if (g.have < goal.need) placeFind(g)
        else g.finds = []
      }
    }
    if (g.ward && g.ward.hp <= 0) {
      g.ward.hp = 0
      g.lost = 'ward'
      g.state = 'over'
      g.events.push({ type: 'fallen', x: g.ward.x, z: g.ward.z }, { type: 'over' })
      return
    }
    if (g.have < (goal.time ?? goal.need)) return
    g.stage = 'boss'
    g.nextBoss = g.t + 3
    g.events.push({ type: 'done' })
  }
  if (g.boss || !g.bossesDue.length || g.t < g.nextBoss) return
  const next = g.bossesDue.shift(), base = ENEMIES[next.k]
  const e = g.boss = spawn(g, next.k, ...spawnPoint(g))
  Object.assign(e, { final: true, hp: next.hp, maxHp: next.hp, name: next.name ?? base.name, moves: [...base.moves, ...(base.more ?? [])] })
  g.events.push({ type: 'arrive', kind: next.k, name: e.name, final: true, first: g.bossesDue.length === boss.length - 1 })
}

function direct(g, dt) {
  if (g.level) {
    stepTask(g)
    if (g.state !== 'play') return
  }
  const elite = g.level ? g.level.elites[g.eliteIndex] : ELITES[g.eliteIndex]
  const due = g.level ? elite?.[0] : elite?.t
  if (elite && g.t >= due && !(g.level && g.stage === 'boss')) {
    g.eliteIndex++
    arrive(g, g.level ? [elite[1]] : elite.k)
  }
  if (g.endless) {
    if (g.t >= g.nextElite) {
      g.nextElite += ENDLESS.elite
      arrive(g, Object.keys(ENEMIES).filter((k) => ENEMIES[k].weight))
    }
    if (!g.boss && g.t >= g.nextBoss) arrive(g, ['chan'])
    if (g.t >= g.nextMid) {
      g.nextMid += ENDLESS.mid
      if (!g.boss && g.nextBoss - g.t > 20) arrive(g, MID_BOSSES)
    }
  }
  const target = crowd(heat(g)) * (g.boss?.kind === 'chan' || (g.level && g.stage === 'boss') ? 0.35 : 1)
  g.spawnDebt = Math.min(12, g.spawnDebt + spawnRate(heat(g)) * dt)
  // Those that hang back would pile up out of reach, so some kinds have a limit.
  const alive = (k) => g.enemies.reduce((n, e) => n + (e.kind === k), 0)
  const foes = g.level?.foes ?? ENEMIES
  const weightOf = (k) => (g.level ? foes[k][0] ?? foes[k] : ENEMIES[k].weight), since = (k) => (g.level ? foes[k][1] ?? 0 : ENEMIES[k].from)
  const kinds = Object.keys(foes).filter((k) => weightOf(k) && since(k) <= g.t && !(ENEMIES[k].most && alive(k) >= ENEMIES[k].most))
  // By heads, not by arrivals: a squad of five counts as five.
  const weight = (k) => (weightOf(k) * g.taste[k]) / (ENEMIES[k].squad ?? 1)
  const total = kinds.reduce((sum, k) => sum + weight(k), 0)
  while (kinds.length && g.spawnDebt >= 1 && g.enemies.length < Math.min(target, MAX_ENEMIES)) {
    let roll = g.random() * total
    const kind = kinds.find((k) => (roll -= weight(k)) < 0) ?? kinds[0]
    const [x, z] = spawnPoint(g), squad = ENEMIES[kind].squad ?? 1
    // A squad walks in as a line abreast, or as a loose bunch for beasts.
    const a = Math.atan2(g.player.x - x, g.player.z - z)
    for (let i = 0; i < squad && g.enemies.length < MAX_ENEMIES; i++) {
      const side = (i - (squad - 1) / 2) * 1.3, deep = kind === 'linh' ? 0 : g.random() * 2
      spawn(g, kind, x + Math.cos(a) * side - Math.sin(a) * deep, z - Math.sin(a) * side - Math.cos(a) * deep)
    }
    g.spawnDebt -= squad
  }
}

export function rollCards(g) {
  const pool = []
  const free = (list) => list.length < SLOTS
  for (const id in WEAPONS) {
    if (!usable(g, id)) continue
    const w = g.weapons.find((v) => v.id === id)
    if (!w ? free(g.weapons) : w.level < MAX_WEAPON) pool.push({ kind: 'weapon', id, level: (w?.level ?? 0) + 1, weight: w ? 3 : 1.4 })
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
  const cards = rollCards(g)
  if (g.endless && cards[0].kind === 'heal') {
    // Nothing left to choose: grow quietly instead of stopping the fight.
    g.power += ENDLESS.power
    heal(g, g.player.maxHp * ENDLESS.heal)
    g.events.push({ type: 'power' })
    return offer(g)
  }
  g.pick = { chest, cards }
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
  g.tick++
  stepPlayer(g, dt, input)
  stepSkill(g, dt, input)
  direct(g, dt)
  stepEnemies(g, dt)
  const due = g.timers.filter((t) => (t.t -= dt) <= 0)
  g.timers = g.timers.filter((t) => t.t > 0)
  for (const t of due) t.run()
  stepWeapons(g, dt)
  stepPets(g, dt)
  stepTraps(g, dt)
  stepShots(g, dt)
  for (const zone of g.zones) {
    zone.t -= dt
    if (zone.by?.dead) zone.dead = true
    if (zone.t > 0 || zone.dead) continue
    zone.dead = true
    if (zone.kind !== 'circle') {
      if (!zone.dmg) continue
      const p = g.player, dx = p.x - zone.x, dz = p.z - zone.z, sx = Math.sin(zone.a), sz = Math.cos(zone.a), along = dx * sx + dz * sz
      g.events.push({ type: 'gash', from: zone.from, x: zone.x, z: zone.z, a: zone.a, length: zone.length, half: zone.r })
      if (along > 0 && along < zone.length && Math.abs(dx * sz - dz * sx) < zone.r + p.r * 0.5) hurt(g, zone.dmg, zone.from)
      continue
    }
    if (zone.burst) near(g, zone.x, zone.z, zone.r, (e) => damage(g, e, zone.burst, 'bo'))
    g.events.push({ type: 'slam', from: zone.from, big: zone.big, x: zone.x, z: zone.z, size: zone.r })
    if (Math.hypot(g.player.x - zone.x, g.player.z - zone.z) < zone.r) hurt(g, zone.dmg, zone.from ?? 'chan')
  }
  stepPickups(g, dt)
  for (const list of [g.enemies, g.shots, g.gems, g.drops, g.waves, g.zones, g.traps, g.fires]) sweep(list)
  offer(g)
}
