// node check.mjs [first] [last]: rule checks, then a bot plays those seeds to show balance.
// Seeds are independent, so `npm run check` splits them over four processes.
import assert from 'node:assert/strict'
import { BOSS_TIME, MAX_ENEMIES, PASSIVES, WEAPONS, weaponStats, MAX_WEAPON } from './data.js'
import { ARENA, colliders, rng } from './map.js'
import { choose, createGame, reroll, rollCards, spawn, step } from './sim.js'

const still = { x: 0, z: 0, dash: false }

for (const id in WEAPONS) {
  assert.ok(PASSIVES[WEAPONS[id].pair], id + ' needs a real pair')
  assert.equal(WEAPONS[id].up.length, MAX_WEAPON - 1)
  for (const v of Object.values(weaponStats(id, MAX_WEAPON, true))) assert.ok(v > 0, id)
}
assert.equal(new Set(Object.values(WEAPONS).map((w) => w.pair)).size, 6)

{ // Every weapon, plain and evolved, must hurt a nearby enemy.
  for (const id in WEAPONS) for (const evolved of [false, true]) {
    const g = createGame(rng(3))
    g.weapons = [{ id, level: 6, evolved, cd: 0 }]
    const e = spawn(g, 'cua', 2.5, 0)
    e.hp = e.maxHp = 1e6
    for (let i = 0; i < 240; i++) { g.player.hp = 100; step(g, 1 / 60, still) }
    assert.ok(g.damageBy[id] > 0, `${id} evolved=${evolved} did no damage`)
  }
}
{ // A maxed weapon with its pair always offers the evolution; choosing it works once.
  const g = createGame(rng(5))
  g.weapons[0].level = 6
  g.passives.push({ id: 'trau', level: 1 })
  g.picksDue = 1
  step(g, 1 / 60, still)
  const i = g.pick.cards.findIndex((c) => c.kind === 'evo')
  assert.ok(i >= 0)
  choose(g, i)
  assert.equal(g.weapons[0].evolved, true)
  assert.ok(!rollCards(g).some((c) => c.kind === 'evo'))
}
{ // Slots cap at four, and a full build still offers something.
  const g = createGame(rng(1))
  g.weapons = ['riu', 'cung', 'dan', 'trong'].map((id) => ({ id, level: 6, evolved: true, cd: 1 }))
  g.passives = ['trau', 'dep', 'sao', 'non'].map((id) => ({ id, level: 5 }))
  assert.deepEqual(rollCards(g), [{ kind: 'heal' }])
}
{ // Dashing ignores damage; standing in a crowd does not.
  const g = createGame(rng(2))
  spawn(g, 'quy', 0.2, 0).born = 1
  g.player.dash = 0.2
  step(g, 1 / 60, still)
  assert.equal(g.player.hp, 100)
  g.player.dash = 0
  step(g, 1 / 60, still)
  assert.ok(g.player.hp < 100)
}
{
  const g = createGame(rng(2))
  g.picksDue = 1
  step(g, 1 / 60, still)
  assert.ok(reroll(g) && reroll(g) && !reroll(g))
}

// Bot: scores 16 headings by crowding a moment ahead, and drifts to the nearest gem.
function bot(g) {
  const p = g.player
  const close = g.enemies.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) < 9)
  let goal = null, near = 18
  for (const o of [...g.gems, ...g.drops]) {
    const d = Math.hypot(o.x - p.x, o.z - p.z) - (o.kind ? 10 : 0)
    if (d < near) { near = d; goal = o }
  }
  goal ??= { x: 0, z: 0 }
  let best = { score: Infinity, x: 0, z: 0 }
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2, go = i < 16 ? 1 : 0
    const dx = Math.sin(a) * go, dz = Math.cos(a) * go
    let score = 0
    for (const t of [0.2, 0.5]) {
      const x = p.x + dx * 6.3 * t, z = p.z + dz * 6.3 * t
      for (const e of close) {
        const toward = Math.atan2(p.x - e.x, p.z - e.z), run = e.speed * t * 0.7
        const d = Math.hypot(e.x + Math.sin(toward) * run - x, e.z + Math.cos(toward) * run - z) - e.r - p.r
        score += (e.base.boss ? 3 : 1) * Math.exp(-d / 0.7)
      }
      for (const s of g.shots) if (s.hostile) score += 2 * Math.exp(-Math.hypot(s.x + s.vx * t - x, s.z + s.vz * t - z) / 0.6)
      for (const v of g.zones) {
        const fx = Math.sin(v.a ?? 0), fz = Math.cos(v.a ?? 0), rx = x - v.x, rz = z - v.z
        const d = v.kind === 'circle' ? Math.hypot(rx, rz) : Math.abs(rx * fz - rz * fx)
        score += 5 * Math.max(0, v.r + 1 - d)
      }
      for (const c of colliders) score += 2 * Math.max(0, c.r + 0.6 - Math.hypot(c.x - x, c.z - z))
      score += Math.max(0, Math.hypot(x, z) - ARENA + 5) * 0.3 + 0.1 * Math.hypot(goal.x - x, goal.z - z)
    }
    if (score < best.score) best = { score, x: dx, z: dz }
  }
  return { ...best, dash: best.score > 7 }
}

const first = Number(process.argv[2] ?? 1), last = Number(process.argv[3] ?? 4)
let wins = 0
for (let seed = first; seed <= last; seed++) {
  const g = createGame(rng(seed * 97))
  const marks = []
  let peak = 0, ticks = 0, input = still
  const began = performance.now()
  while ((g.state === 'play' || g.state === 'pick') && g.t < 420) {
    assert.ok(ticks++ < 420 * 30 + 500, `stuck in ${g.state} at ${g.t.toFixed(1)}s: ${JSON.stringify(g.pick)}`)
    if (g.state === 'pick') {
      const evo = g.pick.cards.findIndex((c) => c.kind === 'evo')
      const up = g.pick.cards.findIndex((c) => c.kind === 'weapon')
      choose(g, evo >= 0 ? evo : Math.max(0, up))
    }
    // Deciding ten times a second is closer to a person, and far cheaper.
    if (ticks % 3 === 1) input = bot(g)
    step(g, 1 / 30, input)
    g.events.length = 0
    peak = Math.max(peak, g.enemies.length)
    if (g.t > marks.length * 60 + 60) marks.push(g.player.level)
    assert.ok(Number.isFinite(g.player.x + g.player.hp) && g.enemies.length <= MAX_ENEMIES)
    assert.ok(Math.hypot(g.player.x, g.player.z) <= ARENA + 0.01)
  }
  if (g.state === 'win') wins++
  console.log(
    `${seed}`.padStart(2), g.state.padEnd(5), `${g.t.toFixed(0)}s`, `lv${g.player.level}`, `kills ${g.kills}`, `peak ${peak}`, `${((performance.now() - began) / 1000).toFixed(1)}s cpu`,
    `lv/min ${marks.join(' ')}`, g.boss ? `boss ${(100 * g.boss.hp / g.boss.maxHp).toFixed(0)}%` : '',
    g.weapons.map((w) => w.id + w.level + (w.evolved ? '*' : '')).join(' '),
  )
}
console.log(`won ${wins}/${last - first + 1}`)
