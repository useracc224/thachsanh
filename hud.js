import { STORY } from './story.js'
import { BOSS_TIME, CHARACTERS, ENEMIES, PASSIVES, SLOTS, STATS, WEAPONS, weaponStats, xpNeed } from './data.js'
import { ARENA, LANDS, POND } from './map.js'
import { passiveLevel, usable } from './sim.js'

const $ = (id) => document.getElementById(id)
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

// Woodblock-style icons: flat colour, one ink line.
const ART = {
  nui: '<path d="M4 42 16 16l7 12 7-18 14 32z" fill="#a4a898"/><path d="m16 16-4 9 5-2 4 3zM30 10l-5 13 6-3 5 4z" fill="#eef4e4"/><path d="M4 42h40" fill="none"/>',
  rong: '<path d="M7 38c0-14 14-8 14-18 0-7 6-12 14-12l6 6-6 5c-6 0-6 4-6 8 0 12-22 6-22 11z" fill="#4fc0d8"/><path d="m30 9 2-6 4 6M12 27l-4-5M22 32l5 5" fill="none" stroke="#f5b52e"/><circle cx="35" cy="13" r="1.4"/><path d="M41 14c3 1 4 4 3 7" fill="none" stroke="#d6312b"/>',
  dua: '<circle cx="21" cy="27" r="16" fill="#4fa044"/><path d="M21 11c-8 8-8 24 0 32M21 11c8 8 8 24 0 32M7 20c5 3 23 3 28 0" fill="none" stroke="#1a4a22"/><path d="M29 24h16c0 9-6 15-14 16z" fill="#ff5a4a"/><path d="M36 29v2M33 33v2M39 32v1" fill="none"/><path d="M21 11c0-4 3-6 6-6" fill="none"/>',
  son: '<path d="M3 43 15 22l6 9 9-20 15 32z" fill="#6f9a4a"/><path d="m30 11-5 11 5-2 4 4 2-2z" fill="#eef4e4"/><path d="M15 20V6M27 8 23 4M38 14l4-6" fill="none" stroke="#f5b52e" stroke-width="3.6"/>',
  long: '<path d="M10 40c-4-14 2-26 16-27l3-8 4 8c7 2 11 6 12 11l-9 2 5 4-9 3c-4 6-10 9-22 7z" fill="#3fb0b8"/><path d="m20 14-7-8M29 13l1-9" fill="none" stroke="#f5b52e" stroke-width="3.4"/><circle cx="31" cy="21" r="2.2" fill="#ffe04a"/><path d="M38 28c3 3 3 7 1 10" fill="none" stroke="#d6312b"/>',
  tiem: '<path d="M4 20c4-12 36-12 40 0-8 5-32 5-40 0z" fill="#f0dca0"/><path d="M10 28a14 14 0 0 0 28 0z" fill="#ff5a4a"/><path d="M8 28h32l-3 6c-5 9-21 9-26 0z" fill="#4fa044"/><path d="M12 28h24c-2 9-22 9-24 0z" fill="#ff5a4a"/><path d="M19 31v2M24 32v2M29 31v2" fill="none"/>',
  riu: '<path d="M13 42 31 14l4 3-18 27z" fill="#a86b3f"/><path d="M25 8c8-3 17 2 18 13-6-4-11-3-15 1l-7-5c0-4 1-7 4-9z" fill="#cfdde4"/>',
  cung: '<path d="M11 5C32 5 43 16 43 37l-5 0C38 20 28 10 11 10z" fill="#f5b52e"/><path d="M12 8 40 36" fill="none"/><path d="M7 41 35 13" fill="none" stroke="#d6312b" stroke-width="3.6"/><path d="m27 11 11-1-1 11z" fill="#d6312b"/><path d="M7 41v-7m0 7h7" fill="none" stroke="#d6312b"/>',
  dan: '<path d="M24 24c9 0 13 6 13 11 0 6-6 9-13 9s-13-3-13-9c0-5 4-11 13-11z" fill="#d98a43"/><path d="M21 5h6v21h-6z" fill="#8a5433"/><path d="M17 8h14M17 13h14M19 37h10M24 22v14" fill="none"/>',
  trong: '<circle cx="24" cy="24" r="19" fill="#d99a34"/><circle cx="24" cy="24" r="12" fill="#f3cf6d"/><path d="m24 14 2.5 7 7-2.5-4.500 5.500 4.500 5.500-7-2.500-2.500 7-2.500-7-7 2.500 4.500-5.500-4.500-5.500 7 2.500z" fill="#8a4a1f"/>',
  phao: '<path d="M30 6c5 5 5 12 2 18L20 34l-8-8 10-14c2-3 5-5 8-6z" fill="#e2392f"/><path d="m24 13 10 9-4 4-10-9z" fill="#f5b52e"/><path d="M14 28 5 43l15-9z" fill="#ffc043"/>',
  set: '<path d="M28 3 10 27h11l-4 18 20-26H25z" fill="#ffd84a"/>',
  gay: '<path d="M8 43 36 9l4 3-28 34z" fill="#a9c94f"/><path d="m36 9 7-6-3 9z" fill="#cfdde4"/><path d="m15 34 5 4M22 26l5 4M29 17l5 4" fill="none"/><path d="M14 41c-5-2-8-7-7-12 5 1 9 5 9 9" fill="#5f9a35"/>',
  bong: '<path d="M5 25c6-11 21-13 31-3l8-8v20l-8-7C26 37 11 35 5 25z" fill="#ff9a4a"/><path d="M17 15c4-6 10-6 14-3" fill="#d6312b"/><circle cx="14" cy="22" r="3" fill="#fff"/><circle cx="14" cy="22" r=".8"/><path d="M22 20c3 3 3 7 0 10" fill="none"/>',
  no: '<path d="M6 17C15 5 33 5 42 17l-4 3C31 11 17 11 10 20z" fill="#d98a43"/><path d="M8 18l16 11 16-11" fill="none"/><path d="M21 9h6v33h-6z" fill="#8a5433"/><path d="M24 3v26M24 3l-4 6M24 3l4 6" fill="none" stroke="#d6312b"/><path d="M27 34h6v5" fill="none"/>',
  banh: '<path d="M7 9h34v32H7z" fill="#4f9e3f"/><path d="M18 9v32M30 9v32M7 19h34M7 31h34" fill="none" stroke="#f3e3b3" stroke-width="3.500"/><path d="M7 9h34v32H7z" fill="none"/><path d="M20 21h8v8h-8z" fill="#d6312b"/>',
  sanh: '<path d="M4 41 20 30l5 6 7-9 12-4-9 9-7 8-8-4z" fill="#ffb02e"/><path d="M13 31 27 9l4 3-14 22z" fill="#a86b3f"/><path d="M23 4c7-3 15 1 16 11-5-3-10-2-13 1l-6-4c0-4 1-7 3-8z" fill="#cfdde4"/>',
  giong: '<path d="M9 42c0-13 2-19 11-23L18 8l8 5c10 2 14 10 13 18l-7 2-5-6c-1 6 2 9 4 15z" fill="#aebcc6"/><path d="M20 19c-7 1-13 6-15 13 4-1 5-2 6-4 0 4-1 7-4 10" fill="#ff7a2a"/><circle cx="29" cy="20" r="2" fill="#d6312b"/>',
  tam: '<path d="M7 30c2-13 13-20 25-16l10 3-9 5c1 11-8 18-19 14L4 41z" fill="#ffd23a"/><path d="M15 27c6-7 12-7 16-3-3 7-9 9-16 3z" fill="#f0a21f"/><circle cx="32" cy="18" r="1.800" fill="#26120f"/>',
  bo: '<path d="M24 12c11 0 16 8 16 16s-6 14-16 14S8 36 8 28s5-16 16-16z" fill="#b3261c"/><path d="M24 12v30M17 11l-5-7M31 11l5-7" fill="none"/><circle cx="16" cy="25" r="3" fill="#ffb02e"/><circle cx="32" cy="25" r="3" fill="#ffb02e"/><circle cx="19" cy="34" r="2" fill="#ffb02e"/><circle cx="30" cy="34" r="2" fill="#ffb02e"/>',
  trau: '<path d="M24 5c14 8 17 22 0 38C7 27 10 13 24 5z" fill="#4f9e3f"/><path d="M24 9v30M24 20l7-5M24 20l-7-5M24 29l7-5M24 29l-7-5" fill="none"/><circle cx="35" cy="37" r="6" fill="#e07b39"/>',
  dep: '<path d="M17 5c8-2 13 5 12 14-1 7-1 9 0 14 2 8-3 11-8 11s-8-4-7-11c1-6-1-8-2-14C11 11 12 6 17 5z" fill="#e3b75a"/><path d="M12 20c6-1 8-5 8-9 2 4 5 7 9 7" fill="none" stroke="#c23427" stroke-width="4"/>',
  sao: '<path d="m6 37 32-30 5 5-32 30z" fill="#a9c94f"/><circle cx="18" cy="31" r="1.500"/><circle cx="24" cy="25.500" r="1.500"/><circle cx="30" cy="20" r="1.500"/><path d="m11 36-3 9" fill="none" stroke="#d6312b"/>',
  non: '<path d="M24 7c4 8 12 17 21 23-10 8-32 8-42 0 9-6 17-15 21-23z" fill="#f3e3b3"/><path d="M12 21c7 4 17 4 24 0M15 34l5 10 4-7" fill="none"/>',
  bua: '<path d="M24 3v7" fill="none"/><path d="m24 9 12 12-12 12-12-12z" fill="#d6312b"/><path d="m24 15 6 6-6 6-6-6z" fill="#ffd24a"/><path d="M24 33v12M19 32l-2 11M29 32l2 11" fill="none" stroke="#2f8f6b"/>',
  den: '<path d="M24 3v6M24 39v6" fill="none"/><ellipse cx="24" cy="24" rx="16" ry="14" fill="#ef4c3c"/><path d="M24 10c-9 8-9 20 0 28 9-8 9-20 0-28z" fill="#ff8a4a"/><path d="M17 9h14v4H17zM17 35h14v4H17z" fill="#f5b52e"/>',
  rice: '<path d="M8 24h32c0 12-6 18-16 18S8 36 8 24z" fill="#86523a"/><path d="M10 23c1-9 8-13 14-13s13 4 14 13z" fill="#fff6e2"/><path d="M5 24h38" fill="none"/>',
}
export const icon = (id) => `<svg viewBox="0 0 48 48" aria-hidden="true">${ART[id]}</svg>`

export function cardView(g, card) {
  if (card.kind === 'heal') return { id: 'rice', tag: 'Hồi phục', name: 'Niêu Cơm', text: 'Hồi 40% máu.', rows: [], level: '' }
  if (card.kind === 'passive') {
    const p = PASSIVES[card.id]
    const mates = Object.keys(WEAPONS).filter((k) => WEAPONS[k].pair === card.id && usable(g, k))
    return { id: card.id, tag: 'Bảo vật', name: p.name, text: p.text, rows: [], level: `Cấp ${card.level}`, pair: `Tiến hoá ${mates.map((k) => WEAPONS[k].name).join(', ')}`, owned: g.weapons.some((w) => mates.includes(w.id)) }
  }
  const w = WEAPONS[card.id], evo = card.kind === 'evo'
  const now = card.level === 1 ? null : weaponStats(card.id, evo ? 6 : card.level - 1, false)
  const next = weaponStats(card.id, evo ? 6 : card.level, evo)
  const show = (k, v) => k === 'pierce' && v > 50 ? 'Tất cả' : v.toFixed(STATS[k].digits).replace('.', ',') + (STATS[k].unit ?? '')
  const rows = Object.keys(next).filter((k) => STATS[k] && (!now || now[k] !== next[k])).slice(0, 3)
    .map((k) => [STATS[k].name, now && show(k, now[k]), show(k, next[k])])
  return {
    id: card.id, evo, tag: evo ? 'Tiến hoá' : 'Vũ khí', name: evo ? w.evo.name : w.name, text: evo ? w.evo.desc : w.desc,
    rows, level: evo ? 'Tối thượng' : card.level === 1 ? 'Mới' : `Cấp ${card.level}`,
    pair: evo ? '' : `Cần ${PASSIVES[w.pair].name} để tiến hoá`, owned: passiveLevel(g, w.pair) > 0,
  }
}

export function showCards(g, onPick) {
  $('pick-title').textContent = g.pick.chest ? 'Rương báu' : `Cấp ${g.player.level}`
  $('reroll').hidden = !g.rerolls
  $('reroll').textContent = `Đổi thẻ (còn ${g.rerolls})`
  $('cards').replaceChildren(...g.pick.cards.map((card, i) => {
    const v = cardView(g, card), b = document.createElement('button')
    b.className = `card ${card.kind}`
    b.style.setProperty('--i', i)
    b.innerHTML = `<span class="art">${icon(v.id)}</span><span class="key">${i + 1}</span>
      <span class="tag">${v.tag}${v.level ? ` · ${v.level}` : ''}</span><strong>${v.name}</strong><span class="text">${v.text}</span>
      ${v.rows.map(([n, a, z]) => `<span class="row"><span>${n}</span><b>${a ? `${a} → ` : ''}${z}</b></span>`).join('')}
      ${v.pair ? `<span class="pair${v.owned ? ' owned' : ''}">${v.pair}${v.owned ? ' ✓' : ''}</span>` : ''}`
    b.onclick = () => onPick(i)
    return b
  }))
}

// Longest run per character, in seconds. Storage can be blocked; the game plays on without it.
const records = (() => { try { return JSON.parse(localStorage.getItem('thachsanh-best')) ?? {} } catch { return {} } })()
function keepRecord(g) {
  if (g.t <= (records[g.char] ?? 0)) return false
  records[g.char] = g.t
  try { localStorage.setItem('thachsanh-best', JSON.stringify(records)) } catch { /* not saved */ }
  return true
}

// The chosen character, big enough to pick with a thumb.
// mode: 'story' shows how far each tale has come, 'survival' the longest run.
export function showHeroes(chosen, mode, onPick) {
  const { name, skill } = CHARACTERS[chosen]
  $('heroes').replaceChildren(...Object.keys(CHARACTERS).map((id, i) => {
    const c = CHARACTERS[id], b = document.createElement('button')
    b.className = 'hero'
    b.setAttribute('aria-pressed', id === chosen)
    const note = mode === 'story' ? `Truyện ${stars(id).filter(Boolean).length}/4` : records[id] ? `Kỷ lục ${clock(records[id])}` : ''
    b.innerHTML = `<span class="art">${icon(c.weapon)}</span><span class="key">${i + 1}</span><strong>${c.name}</strong>
      <span>${c.trait} · ${WEAPONS[c.weapon].name}</span><span class="note">${note}</span><span class="bars">Máu <i style="--w:${c.hp / 140}"></i> Tốc <i style="--w:${c.speed / 7.1}"></i></span>`
    b.onclick = () => onPick(id)
    return b
  }))
  $('hero-skill').innerHTML = `<span class="art">${icon(chosen)}</span><span><b>${skill.name}</b> · dùng khi đầy nộ<br>${skill.desc}</span>`
  $('enter').textContent = mode === 'story' ? 'Vào truyện' : 'Vào trận'
  $('enter').setAttribute('aria-label', `${$('enter').textContent} với ${name}`)
}

// Stars per chapter, 0 for one not beaten yet. A chapter opens when the one before it is done.
const saved = (() => { try { return JSON.parse(localStorage.getItem('thachsanh-story')) ?? {} } catch { return {} } })()
const stars = (char) => Array.from({ length: 4 }, (_, i) => saved[char]?.[i] ?? 0)
export const isOpen = (char, i) => i === 0 || stars(char)[i - 1] > 0
export const nextChapter = (char) => { const i = stars(char).indexOf(0); return i < 0 ? 0 : i }
function keepStars(g) {
  const left = g.player.hp / g.player.maxHp, won = left >= 0.7 ? 3 : left >= 0.35 ? 2 : 1, list = stars(g.char)
  list[g.chapter] = Math.max(list[g.chapter], won)
  saved[g.char] = list
  try { localStorage.setItem('thachsanh-story', JSON.stringify(saved)) } catch { /* not saved */ }
  return won
}
const starRow = (n) => `<span class="stars" aria-label="${n} trên 3 sao">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`

export function showTale(char, chosen, onPick) {
  const tale = STORY[char], c = tale[chosen], got = stars(char)
  $('tale-title').textContent = CHARACTERS[char].name
  $('chapters').replaceChildren(...tale.map((v, i) => {
    const b = document.createElement('button'), open = isOpen(char, i)
    b.className = 'chapter'
    b.disabled = !open
    b.setAttribute('aria-pressed', i === chosen)
    b.innerHTML = `<b>${i + 1}</b><span><strong>${v.title}</strong>${open ? starRow(got[i]) : '<small>Xong hồi trước để mở</small>'}</span>`
    b.onclick = () => onPick(i)
    return b
  }))
  const names = c.boss.map((b) => b.name ?? ENEMIES[b.k].name).join(', ')
  $('tale-text').innerHTML = `<p>${c.intro}</p><dl><div><dt>Nhiệm vụ</dt><dd>${c.goal.text}</dd></div><div><dt>Trùm</dt><dd>${names}</dd></div></dl>`
  $('go').textContent = `Vào hồi ${chosen + 1}`
}

let cryTimer
// A line spoken by whoever just walked in.
export function speak(name, line) {
  $('cry').innerHTML = `<b>${name}</b>${line}`
  $('cry').classList.add('on')
  clearTimeout(cryTimer)
  cryTimer = setTimeout(() => $('cry').classList.remove('on'), 4600)
}
export function hush() {
  $('cry').classList.remove('on')
  $('toast').classList.remove('on')
}

let toastTimer
export function toast(text) {
  $('toast').textContent = text
  $('toast').classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2600)
}

let slotKey = ''
function drawSlots(g) {
  const key = JSON.stringify([g.weapons.map((w) => [w.id, w.level, w.evolved]), g.passives])
  if (key === slotKey) return
  slotKey = key
  const row = (list, max) => Array.from({ length: SLOTS }, (_, i) => {
    const v = list[i]
    if (!v) return '<li class="empty"></li>'
    const name = v.evolved ? WEAPONS[v.id].evo.name : (WEAPONS[v.id] ?? PASSIVES[v.id]).name
    return `<li class="${v.evolved ? 'evolved' : ''}" title="${name}">${icon(v.id)}<b>${v.evolved ? '★' : v.level === max ? 'Max' : v.level}</b></li>`
  }).join('')
  $('weapons').innerHTML = row(g.weapons, 6)
  $('passives').innerHTML = row(g.passives, 5)
}

const SOIL = { lang: '#4d7a3c', rung: '#2f5a34', hang: '#3a3358', bien: '#d8b878', nui: '#6a7448', trai: '#7a5838' }
const map = $('map'), pen = map.getContext('2d')
function drawMap(g, yaw) {
  const S = map.width, mid = S / 2, k = S / 76, p = g.player
  pen.clearRect(0, 0, S, S)
  pen.save()
  pen.beginPath(); pen.arc(mid, mid, mid, 0, 7); pen.clip()
  pen.fillStyle = '#20382b'; pen.fillRect(0, 0, S, S)
  pen.translate(mid, mid)
  pen.rotate(yaw)
  pen.scale(-k, -k)
  pen.translate(-p.x, -p.z)
  pen.fillStyle = SOIL[g.level?.land ?? 'lang']; pen.beginPath(); pen.arc(0, 0, ARENA, 0, 7); pen.fill()
  pen.fillStyle = '#3c93a0'; pen.beginPath(); pen.arc(POND.x, POND.z, POND.r, 0, 7); pen.fill()
  if (g.land === LANDS.lang) { pen.fillStyle = '#c9b089'; pen.beginPath(); pen.arc(0, 0, 7, 0, 7); pen.fill() }
  pen.fillStyle = 'rgb(20 34 24 / .5)'
  for (const o of g.land.props) if (o.r > 0.6) { pen.beginPath(); pen.arc(o.x, o.z, o.r, 0, 7); pen.fill() }
  const dot = (o, r, color) => { pen.fillStyle = color; pen.beginPath(); pen.arc(o.x, o.z, r, 0, 7); pen.fill() }
  for (const e of g.enemies) if (!e.elite && !e.base.boss) pen.fillStyle = '#ff5a45', pen.fillRect(e.x - 0.6, e.z - 0.6, 1.2, 1.2)
  for (const e of g.enemies) if (e.elite || e.base.boss) dot(e, 2.4, '#ff4fa0')
  for (const d of g.drops) dot(d, 1.8, d.kind === 'chest' ? '#ffd24a' : '#8dffd0')
  if (g.ward) { dot(g.ward, 3.4, '#26120f'); dot(g.ward, 2.5, '#8dffd0') }
  pen.restore()
  // What the chapter asks for stays on the rim when it is out of range.
  const find = g.finds[0]
  if (find) {
    const dx = find.x - p.x, dz = find.z - p.z, far = Math.hypot(dx, dz) || 1, r = Math.min(far * k, mid - 16), s = Math.sin(yaw), c = Math.cos(yaw)
    const x = mid + (-(dx * c - dz * s) / far) * r, y = mid + (-(dx * s + dz * c) / far) * r
    pen.beginPath(); pen.arc(x, y, 11 + Math.sin(performance.now() / 160) * 2, 0, 7)
    pen.fillStyle = '#ffd24a'; pen.strokeStyle = '#26120f'; pen.lineWidth = 4; pen.fill(); pen.stroke()
  }
  pen.fillStyle = '#fff'; pen.strokeStyle = '#26120f'; pen.lineWidth = 3
  const turn = yaw - p.face
  pen.save(); pen.translate(mid, mid); pen.rotate(turn)
  pen.beginPath(); pen.moveTo(0, -11); pen.lineTo(8, 9); pen.lineTo(0, 4); pen.lineTo(-8, 9); pen.closePath(); pen.stroke(); pen.fill()
  pen.restore()
}

const cache = {}
const put = (id, value, apply) => { if (cache[id] !== value) { cache[id] = value; apply($(id), value) } }
const text = (id, value) => put(id, value, (el, v) => { el.textContent = v })
const bar = (id, value) => put(id, Math.round(value * 500) / 500, (el, v) => { el.style.transform = `scaleX(${v})` })

export function drawHud(g, yaw) {
  const p = g.player
  bar('xp', Math.min(1, p.xp / xpNeed(p.level)))
  bar('hp', p.hp / p.maxHp)
  text('hp-text', `${Math.ceil(p.hp)} / ${p.maxHp}`)
  text('level', p.level)
  text('clock', clock(g.t))
  const wait = (g.endless ? g.nextBoss : BOSS_TIME) - g.t
  text('goal', g.level ? taskLine(g) : g.boss?.kind === 'chan' || wait <= 0 ? 'Hạ Chằn Tinh!' : g.endless ? `Vô tận · Chằn Tinh trở lại sau ${clock(Math.ceil(wait))}` : `Chằn Tinh đến sau ${clock(Math.ceil(wait))}`)
  text('kills', g.kills.toLocaleString('vi-VN'))
  bar('dash', 1 - Math.max(0, p.dashCd) / 2)
  const { skill } = CHARACTERS[g.char]
  bar('skill', p.skill > 0 ? p.skill / skill.time : p.rage)
  text('skill-name', p.skill > 0 ? skill.name : p.rage >= 1 ? `${skill.name} (F)` : 'Nộ')
  put('skill-box', p.skill > 0 ? 'on' : p.rage < 1 ? '' : 'ready', (el, v) => { el.dataset.state = v })
  put('hurt', p.hp / p.maxHp < 0.3 && g.state !== 'over', (el, v) => el.classList.toggle('low', v))
  put('boss', Boolean(g.boss), (el, v) => { el.hidden = !v })
  if (g.boss) {
    text('boss-name', g.boss.name)
    bar('boss-hp', Math.max(0, g.boss.hp / g.boss.maxHp))
  }
  const guarding = Boolean(g.ward) && g.stage === 'goal'
  put('ward', guarding, (el, v) => { el.hidden = !v })
  if (guarding) {
    text('ward-name', g.level.goal.name)
    bar('ward-hp', Math.max(0, g.ward.hp / g.ward.maxHp))
  }
  drawSlots(g)
  drawMap(g, yaw)
}

function taskLine(g) {
  const { goal } = g.level
  if (g.stage === 'goal') return goal.time ? `${goal.text} · còn ${clock(Math.ceil(goal.time - g.have))}` : `${goal.text} · ${Math.min(g.have, goal.need)}/${goal.need}`
  if (!g.boss) return g.state === 'win' ? 'Xong!' : 'Có kẻ đang tới...'
  return g.bossesDue.length ? `Hạ ${g.boss.name}, sau nó còn ${g.bossesDue.length}` : `Hạ ${g.boss.name}!`
}

export function showEnd(g) {
  const won = g.state === 'win', who = CHARACTERS[g.char], tale = g.level, last = g.chapter === STORY[g.char].length - 1
  $('end-title').textContent = tale ? (won ? (last ? `Hết truyện ${who.name}` : `Xong hồi ${g.chapter + 1}`) : g.lost ? `${tale.goal.name} đã mất` : `${who.name} gục ngã`) : won ? 'Chằn Tinh đã bị diệt!' : `${who.name} gục ngã`
  const foe = g.slainBy ? `Gục trước ${(g.boss?.kind === g.slainBy ? g.boss : ENEMIES[g.slainBy]).name}. ` : ''
  $('end-line').textContent = tale ? (won ? tale.outro : `${foe}${g.stage === 'boss' ? `Chỉ còn ${g.boss?.name ?? 'trùm cuối'}.` : g.lost ? 'Đứng gần hơn để vũ khí quét được lũ quái đang cắn phá.' : taskLine(g) + '.'} Thử lại nhé.`) : won ? 'Làng yên. Nồi cơm lại đầy. Dừng ở đây, hay đánh tiếp xem trụ được bao lâu?'
    : g.endless ? `${foe}Trụ thêm ${clock(g.t - g.wonAt)} sau khi hạ Chằn Tinh.`
    : foe + (g.t < BOSS_TIME ? `Còn ${clock(BOSS_TIME - g.t)} nữa là gặp Chằn Tinh.` : 'Chỉ còn Chằn Tinh. Thử lại nhé.')
  $('go-on').hidden = !won || Boolean(tale)
  $('next').hidden = !(tale && won && !last)
  $('again').className = won ? 'quiet' : 'big'
  $('change').textContent = tale ? 'Chọn hồi khác' : 'Đổi nhân vật'
  $('change').className = tale && won && last ? 'big' : 'quiet'
  $('end-stars').hidden = !(tale && won)
  if (tale && won) $('end-stars').innerHTML = starRow(keepStars(g))
  $('end-stats').innerHTML = [[!tale && keepRecord(g) ? 'Kỷ lục mới!' : 'Thời gian', clock(g.t)], ['Cấp', g.player.level], ['Quái đã hạ', g.kills.toLocaleString('vi-VN')]]
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
  const list = Object.entries(g.damageBy).sort((a, b) => b[1] - a[1]), top = list[0]?.[1] ?? 1
  // Not everything that hurts is a weapon: the skill counts, and so do exploding beetles.
  const named = (id) => id === 'skill' ? who.skill.name : id === 'bo' ? 'Bọ Lửa nổ' : g.weapons.find((w) => w.id === id)?.evolved ? WEAPONS[id].evo.name : WEAPONS[id].name
  $('end-damage').innerHTML = list.map(([id, v]) => `<li>${icon(id === 'skill' ? g.char : id)}<span>${named(id)}</span>
    <i style="--w:${v / top}"></i><b>${Math.round(v).toLocaleString('vi-VN')}</b></li>`).join('')
}
