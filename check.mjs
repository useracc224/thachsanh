// node check.mjs: rule checks, then a bot plays the survival run and every story chapter to show balance.
// node check.mjs giong 1 3: only play those survival seeds. node check.mjs giong 1 3 2: the same in chapter 2.
// node check.mjs story, or node check.mjs survival: one half of the balance runs.
// Runs are independent, so the full check forks these.
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { BOSS_TIME, CHARACTERS, ENDLESS, ENEMIES, MAX_ENEMIES, PASSIVES, RAGE, WEAPONS, weaponStats, MAX_WEAPON } from './data.js'
import { ARENA, LANDS, rng } from './map.js'
import { STORY } from './story.js'
import { choose, continueRun, createGame, flying, reroll, rollCards, spawn, step, usable } from './sim.js'

const still = { x: 0, z: 0, dash: false, skill: false }
const [only, from, to, part] = process.argv.slice(2)
if (only === 'rules') rules()
else if (only === 'bosses') bosses()
else if (only === 'story' || only === 'survival') await balance(only)
else if (only) play(only, Number(from ?? 1), Number(to ?? from ?? 1), part ? Number(part) - 1 : null)
else await balance()

function rules() {
  for (const id in WEAPONS) {
    assert.ok(PASSIVES[WEAPONS[id].pair], id + ' needs a real pair')
    assert.equal(WEAPONS[id].up.length, MAX_WEAPON - 1)
    for (const v of Object.values(weaponStats(id, MAX_WEAPON, true))) assert.ok(v > 0, id)
  }
  for (const char in CHARACTERS) {
    const g = createGame(rng(1), char)
    assert.ok(usable(g, CHARACTERS[char].weapon))
    for (const id in PASSIVES) assert.ok(Object.keys(WEAPONS).some((w) => WEAPONS[w].pair === id && usable(g, w)), `${char}: ${id} evolves nothing`)
    for (let i = 0; i < 300; i++) for (const c of rollCards(g)) assert.ok(c.kind !== 'weapon' || usable(g, c.id), `${char} was offered ${c.id}`)
  }

  for (const char in CHARACTERS) {
    assert.equal(STORY[char].length, 4)
    for (const c of STORY[char]) {
      assert.ok(LANDS[c.land] && c.intro && c.outro && c.cry && c.title && c.goal.text, char + ' ' + c.title)
      for (const k of Object.keys(c.foes)) assert.ok(ENEMIES[k] && !ENEMIES[k].boss, c.title + ': ' + k)
      for (const [, k] of c.elites) assert.ok(ENEMIES[k] && !ENEMIES[k].boss)
      for (const b of c.boss) assert.ok(ENEMIES[b.k].boss && b.hp > 0)
      assert.ok(Object.values(c.foes).some((v) => !v[1]), c.title + ' starts empty')
    }
  }
  for (const k in ENEMIES) {
    const e = ENEMIES[k]
    if (!e.boss) continue
    const moves = [...e.moves, ...(e.more ?? [])]
    assert.ok(!moves.includes('call') || ENEMIES[e.minion], k + ' calls nobody')
    assert.ok(!moves.some((m) => m === 'spit' || m === 'fox') || e.shot, k + ' throws nothing')
  }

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

  { // Rage: starts empty, comes from kills and from being hurt, and says once when it is full.
    const g = createGame(rng(12))
    step(g, 1 / 60, { ...still, skill: true })
    assert.ok(g.player.rage === 0 && !g.damageBy.skill, 'a skill needs a full bar')
    const e = spawn(g, 'quy', 0, 2)
    for (let i = 0; i < 120 && !e.dead; i++) { g.player.hp = g.player.maxHp; step(g, 1 / 60, still) }
    assert.ok(e.dead && g.player.rage >= RAGE.kill(g.t) * 0.99 && g.player.rage < 1)
    g.player.rage = 0.99
    g.events.length = 0
    g.weapons = []
    spawn(g, 'cua', 0.3, 0).born = 1
    for (let i = 0; i < 200; i++) { g.player.hp = g.player.maxHp; step(g, 1 / 60, still) }
    assert.ok(g.player.rage === 1 && g.hurtBy.cua > 0)
    assert.equal(g.events.filter((v) => v.type === 'ready').length, 1)
  }
  { // Each skill hurts what is around, empties the bar, and does not refill it by itself.
    for (const char in CHARACTERS) {
      const g = createGame(rng(4), char)
      g.weapons = []
      const e = spawn(g, 'cua', 0, 1.6)
      e.hp = e.maxHp = 1e6
      g.player.rage = 1
      step(g, 1 / 60, { ...still, z: 1, skill: true })
      assert.equal(g.player.rage, 0)
      let casts = 0
      for (let i = 0; i < 300; i++) {
        g.player.hp = g.player.maxHp
        g.events.length = 0
        step(g, 1 / 60, { ...still, skill: true })
        casts += g.events.filter((v) => v.type === 'cast').length
      }
      assert.equal(casts, 0, char + ' reused the skill too early')
      assert.ok(g.damageBy.skill > 0, char + ' skill did no damage')
      assert.ok(g.player.skill <= 0, char + ' skill never ended')
    }
  }
  { // The bird takes no damage, crosses obstacles, and never lands inside one.
    const g = createGame(rng(6), 'tam'), tree = g.colliders.find((c) => c.r > 2)
    Object.assign(g.player, { x: tree.x, z: tree.z, rage: 1 })
    step(g, 1 / 60, { ...still, skill: true })
    spawn(g, 'cua', tree.x, tree.z).born = 1
    while (flying(g)) step(g, 1 / 60, still)
    assert.equal(g.player.hp, g.player.maxHp)
    step(g, 1 / 60, still)
    assert.ok(Math.hypot(g.player.x - tree.x, g.player.z - tree.z) >= tree.r)
  }
  { // A straw man's shield stops shots from the front, not lightning. A dying beetle blows up.
    const g = createGame(rng(7))
    g.t = 1
    g.weapons = [{ id: 'cung', level: 1, evolved: false, cd: 0 }]
    const e = spawn(g, 'rom', 0, 5), hp = e.hp
    for (let i = 0; i < 25; i++) step(g, 1 / 60, still)
    assert.ok(e.guard < ENEMIES.rom.guard && e.hp === hp)
    g.weapons = [{ id: 'set', level: 1, evolved: false, cd: 0 }]
    for (let i = 0; i < 25; i++) step(g, 1 / 60, still)
    assert.ok(e.hp < hp)
    const bug = spawn(g, 'bo', g.player.x + 1, g.player.z)
    bug.hp = 0.01
    g.weapons = [{ id: 'riu', level: 1, evolved: false, cd: 0 }]
    g.enemies = [bug]
    step(g, 1 / 60, still)
    step(g, 1 / 60, still)
    assert.ok(g.zones.some((z) => z.from === 'bo'))
  }
  { // Beating Chằn Tinh wins once. After that the run goes on and it keeps coming back.
    const g = createGame(rng(8)), kill = () => { g.boss.hp = 0.01; g.boss.x = g.player.x + 2; g.boss.z = g.player.z }
    const run = (until) => {
      for (let i = 0; i < 30 * 400 && !until(); i++) {
        g.player.hp = g.player.maxHp
        if (g.state === 'pick') choose(g, 0)
        else step(g, 1 / 30, still)
      }
      assert.ok(until())
    }
    g.t = BOSS_TIME - 0.1
    g.eliteIndex = 5
    run(() => g.boss?.kind === 'chan')
    const first = g.boss.maxHp
    kill()
    run(() => g.state === 'win')
    assert.ok(continueRun(g) && !continueRun(g))
    const won = g.t
    run(() => g.boss?.kind === 'chan')
    assert.ok(g.t - won >= ENDLESS.boss - 1 && g.boss.maxHp === first * 2)
    kill()
    run(() => g.bossKills === 2)
    assert.notEqual(g.state, 'win')
  }
  { // Each task, done, brings the bosses one by one; the last one wins the chapter and nothing goes on after it.
    const run = (g, until, input = () => still) => {
      for (let i = 0; i < 60 * 200 && !until() && g.state !== 'over'; i++) {
        g.player.hp = g.player.maxHp
        if (g.ward) g.ward.hp = g.ward.maxHp
        if (g.state === 'pick') choose(g, 0)
        else step(g, 1 / 30, input())
      }
      assert.ok(until(), g.level.title)
    }
    for (const [char, chapter] of [['sanh', 0], ['sanh', 1], ['giong', 1], ['giong', 2], ['long', 3]]) {
      const g = createGame(rng(9), char, chapter), { goal, boss } = g.level
      run(g, () => g.stage === 'boss', () => {
        if (goal.kind === 'kill') for (const e of g.enemies) if (e.born > 0.5) e.hp = Math.min(e.hp, 0.01)
        const f = g.finds[0]
        if (f) Object.assign(g.player, { x: f.x, z: f.z })
        return still
      })
      assert.equal(g.boss, null, 'the boss waits for the task')
      for (const b of boss) {
        run(g, () => g.boss?.kind === b.k)
        assert.ok(g.boss.final && g.boss.maxHp === b.hp)
        assert.equal(g.state, 'play')
        const e = g.boss
        run(g, () => e.dead, () => { e.hp = Math.min(e.hp, 0.01); e.x = g.player.x + 2; e.z = g.player.z; return still })
      }
      assert.equal(g.state, 'win')
      assert.ok(!continueRun(g))
    }
  }
  { // A ward left alone is eaten, and losing it loses the chapter.
    const g = createGame(rng(3), 'sanh', 3)
    for (let i = 0; i < 60 * 120 && g.state !== 'over'; i++) {
      Object.assign(g.player, { hp: g.player.maxHp, x: 40, z: 0 })
      if (g.state === 'pick') choose(g, 0)
      else { g.weapons = []; step(g, 1 / 60, still) }
    }
    assert.ok(g.lost === 'ward' && !g.slainBy)
  }
  { // Rats carry off gems and drop them; a haunted stump leaves three sprouts; a shell soaks most of a hit; webs slow.
    const g = createGame(rng(5))
    g.weapons = []
    g.gems.push({ x: 20, z: 0, value: 7, pull: 0, phase: 0 })
    const rat = spawn(g, 'chuot', 22, 0)
    for (let i = 0; i < 240 && !rat.loot; i++) step(g, 1 / 60, still)
    assert.equal(rat.loot, 7)
    const slay = (e) => { e.hp = 0.01; Object.assign(e, { x: g.player.x + 1.5, z: g.player.z }); g.weapons = [{ id: 'set', level: 1, evolved: false, cd: 0 }]; for (let i = 0; i < 30 && !e.dead; i++) step(g, 1 / 60, still) }
    g.enemies = [rat]
    slay(rat)
    assert.ok(rat.dead && g.gems.some((v) => v.value === 8))
    const stump = spawn(g, 'goc', 2, 0)
    g.enemies = [stump]
    slay(stump)
    assert.ok(g.enemies.filter((e) => e.kind === 'mam').length === 3)
  }
  {
    const g = createGame(rng(5))
    const snail = spawn(g, 'oc', 1.5, 0), hit = (shell) => {
      Object.assign(snail, { hp: 1e6, maxHp: 1e6, shell, aiT: 9, x: g.player.x + 1.5, z: g.player.z })
      g.enemies = [snail]
      g.damageBy = {}
      g.weapons = [{ id: 'set', level: 1, evolved: false, cd: 0 }]
      for (let i = 0; i < 20; i++) step(g, 1 / 60, still)
      return g.damageBy.set
    }
    assert.ok(hit(1) < hit(0) * 0.55)
    g.enemies = []
    g.weapons = []
    g.player.inv = 0
    g.shots.push({ kind: 'web', by: 'nhen', hostile: true, x: g.player.x, z: g.player.z, vx: 0, vz: 0, life: 1, dmg: 1, r: 0.35 })
    step(g, 1 / 60, still)
    assert.ok(g.player.slow > 1)
  }
  console.log('rules ok')
}

// Every boss gets through all of its moves without trouble, and hurts someone who just stands there.
function bosses() {
  for (const k in ENEMIES) {
    if (!ENEMIES[k].boss) continue
    const g = createGame(rng(11), 'sanh', 0), seen = new Set()
    g.level = { ...g.level, foes: {}, elites: [] }
    Object.assign(g, { stage: 'boss', bossesDue: [{ k, hp: 1e6 }], nextBoss: 0, picksDue: 0, weapons: [] })
    for (let i = 0; i < 30 * 45; i++) {
      g.player.hp = g.player.maxHp
      step(g, 1 / 30, still)
      for (const v of g.events) if (v.type === 'warn') seen.add(v.move)
      g.events.length = 0
    }
    assert.deepEqual([...seen].sort(), [...g.boss.moves].sort(), k)
    assert.ok(g.hurtBy[k] > 0, k + ' never landed a blow')
  }
  console.log('bosses ok')
}

// Bot: scores 16 headings by crowding a moment ahead, and drifts to the nearest gem.
function bot(g) {
  const p = g.player, speed = CHARACTERS[g.char].speed
  const close = g.enemies.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) < 9)
  let goal = null, near = 18
  for (const o of [...g.gems, ...g.drops]) {
    const d = Math.hypot(o.x - p.x, o.z - p.z) - (o.kind ? 10 : 0)
    if (d < near) { near = d; goal = o }
  }
  if (g.ward && g.stage === 'goal' && (!goal || Math.hypot(goal.x, goal.z) > 11)) goal = g.ward
  if (g.finds.length) goal = g.finds[0]
  goal ??= { x: 0, z: 0 }
  let best = { score: Infinity, x: 0, z: 0 }
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2, go = i < 16 ? 1 : 0
    const dx = Math.sin(a) * go, dz = Math.cos(a) * go
    let score = 0
    for (const t of [0.2, 0.5]) {
      const x = p.x + dx * speed * t, z = p.z + dz * speed * t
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
      for (const c of g.colliders) score += 2 * Math.max(0, c.r + 0.6 - Math.hypot(c.x - x, c.z - z))
      score += Math.max(0, Math.hypot(x, z) - ARENA + 5) * 0.3 + 0.1 * Math.hypot(goal.x - x, goal.z - z)
    }
    if (score < best.score) best = { score, x: dx, z: dz }
  }
  // Skill when hemmed in. Thạch Sanh has to face the crowd for it.
  const pressed = close.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) < 4)
  const skill = p.rage >= 1 && (pressed.length > 6 || best.score > 5)
  if (skill && g.char === 'sanh' && pressed.length) {
    const x = pressed.reduce((s, e) => s + e.x - p.x, 0), z = pressed.reduce((s, e) => s + e.z - p.z, 0), d = Math.hypot(x, z) || 1
    return { x: x / d, z: z / d, dash: false, skill }
  }
  return { ...best, dash: best.score > 7, skill }
}

async function balance(half) {
  const SEEDS = 6, TRIES = half ? 6 : 4, parts = half === 'story' ? [1, 2, 3, 4] : half ? [''] : ['', 1, 2, 3, 4]
  const jobs = (half ? [] : [['rules'], ['bosses']]).concat(parts.flatMap((part) => Object.keys(CHARACTERS).flatMap((char) => (part
    ? [[char, 1, TRIES, part]] : Array.from({ length: SEEDS }, (_, i) => [char, i + 1, i + 1])))))
  const wins = Object.fromEntries(Object.keys(CHARACTERS).map((c) => [c, [0, 0, 0, 0, 0]]))
  let failed = false
  const worker = async () => {
    for (let job; (job = jobs.shift());) await new Promise((done) => {
      fork(fileURLToPath(import.meta.url), job.map(String))
        .on('message', (n) => { wins[job[0]][job[3] ?? 0] += n })
        .on('exit', (code) => { failed ||= code !== 0; done() })
    })
  }
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, worker))
  for (const c in wins) console.log(`${CHARACTERS[c].name}: won ${parts.map((p) => (p ? `chapter ${p} ${wins[c][p]}/${TRIES}` : `survival ${wins[c][0]}/${SEEDS}`)).join(', ')}`)
  if (failed) process.exitCode = 1
}

function play(char, first, last, part) {
  let wins = 0
  for (let seed = first; seed <= last; seed++) {
    const g = createGame(rng(seed * 97), char, part)
    const marks = []
    let peak = 0, ticks = 0, casts = 0, input = still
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
      casts += g.events.filter((e) => e.type === 'cast').length
      g.events.length = 0
      peak = Math.max(peak, g.enemies.length)
      if (g.t > marks.length * 60 + 60) marks.push(g.player.level)
      assert.ok(Number.isFinite(g.player.x + g.player.hp) && g.enemies.length <= MAX_ENEMIES)
      assert.ok(Math.hypot(g.player.x, g.player.z) <= ARENA + 0.01)
    }
    if (g.state === 'win') wins++
    console.log(
      (char + (part === null ? '' : part + 1)).padEnd(6), `${seed}`.padStart(2), g.state.padEnd(5), `${g.t.toFixed(0)}s`, `lv${g.player.level}`, `kills ${g.kills}`, `peak ${peak}`, `casts ${casts}`, `${((performance.now() - began) / 1000).toFixed(1)}s cpu`,
      g.level ? `${g.stage} ${g.have.toFixed(0)}/${g.level.goal.time ?? g.level.goal.need}${g.ward ? ` ward ${Math.round(g.ward.hp)}` : ''}` : `lv/min ${marks.join(' ')}`, g.boss ? `boss ${(100 * g.boss.hp / g.boss.maxHp).toFixed(0)}%` : '',
      g.weapons.map((w) => w.id + w.level + (w.evolved ? '*' : '')).join(' '),
      '| hurt by', Object.entries(g.hurtBy).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + Math.round(v)).join(' '),
    )
  }
  process.send?.(wins)
}
