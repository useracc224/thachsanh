import { BOSS_TIME, PASSIVES, SLOTS, STATS, WEAPONS, weaponStats, xpNeed } from './data.js'
import { ARENA, POND, props } from './map.js'
import { passiveLevel } from './sim.js'

const $ = (id) => document.getElementById(id)
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

// Woodblock-style icons: flat colour, one ink line.
const ART = {
  riu: '<path d="M13 42 31 14l4 3-18 27z" fill="#a86b3f"/><path d="M25 8c8-3 17 2 18 13-6-4-11-3-15 1l-7-5c0-4 1-7 4-9z" fill="#cfdde4"/>',
  cung: '<path d="M11 5C32 5 43 16 43 37l-5 0C38 20 28 10 11 10z" fill="#f5b52e"/><path d="M12 8 40 36" fill="none"/><path d="M7 41 35 13" fill="none" stroke="#d6312b" stroke-width="3.6"/><path d="m27 11 11-1-1 11z" fill="#d6312b"/><path d="M7 41v-7m0 7h7" fill="none" stroke="#d6312b"/>',
  dan: '<path d="M24 24c9 0 13 6 13 11 0 6-6 9-13 9s-13-3-13-9c0-5 4-11 13-11z" fill="#d98a43"/><path d="M21 5h6v21h-6z" fill="#8a5433"/><path d="M17 8h14M17 13h14M19 37h10M24 22v14" fill="none"/>',
  trong: '<circle cx="24" cy="24" r="19" fill="#d99a34"/><circle cx="24" cy="24" r="12" fill="#f3cf6d"/><path d="m24 14 2.5 7 7-2.5-4.500 5.500 4.500 5.500-7-2.500-2.500 7-2.500-7-7 2.500 4.500-5.500-4.500-5.500 7 2.500z" fill="#8a4a1f"/>',
  phao: '<path d="M30 6c5 5 5 12 2 18L20 34l-8-8 10-14c2-3 5-5 8-6z" fill="#e2392f"/><path d="m24 13 10 9-4 4-10-9z" fill="#f5b52e"/><path d="M14 28 5 43l15-9z" fill="#ffc043"/>',
  set: '<path d="M28 3 10 27h11l-4 18 20-26H25z" fill="#ffd84a"/>',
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
    const mate = Object.keys(WEAPONS).find((k) => WEAPONS[k].pair === card.id)
    return { id: card.id, tag: 'Bảo vật', name: p.name, text: p.text, rows: [], level: `Cấp ${card.level}`, pair: `Tiến hoá ${WEAPONS[mate].name}`, owned: g.weapons.some((w) => w.id === mate) }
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
  pen.fillStyle = '#4d7a3c'; pen.beginPath(); pen.arc(0, 0, ARENA, 0, 7); pen.fill()
  pen.fillStyle = '#3c93a0'; pen.beginPath(); pen.arc(POND.x, POND.z, POND.r, 0, 7); pen.fill()
  pen.fillStyle = '#c9b089'; pen.beginPath(); pen.arc(0, 0, 7, 0, 7); pen.fill()
  pen.fillStyle = '#2f5230'
  for (const o of props) if (o.r > 0.6) { pen.beginPath(); pen.arc(o.x, o.z, o.r, 0, 7); pen.fill() }
  const dot = (o, r, color) => { pen.fillStyle = color; pen.beginPath(); pen.arc(o.x, o.z, r, 0, 7); pen.fill() }
  for (const e of g.enemies) if (!e.elite && !e.base.boss) pen.fillStyle = '#ff5a45', pen.fillRect(e.x - 0.6, e.z - 0.6, 1.2, 1.2)
  for (const e of g.enemies) if (e.elite || e.base.boss) dot(e, 2.4, '#ff4fa0')
  for (const d of g.drops) dot(d, 1.8, d.kind === 'chest' ? '#ffd24a' : '#8dffd0')
  pen.restore()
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
  text('goal', g.t < BOSS_TIME ? `Chằn Tinh đến sau ${clock(Math.ceil(BOSS_TIME - g.t))}` : 'Hạ Chằn Tinh!')
  text('kills', g.kills.toLocaleString('vi-VN'))
  bar('dash', 1 - Math.max(0, p.dashCd) / 2)
  put('hurt', p.hp / p.maxHp < 0.3 && g.state !== 'over', (el, v) => el.classList.toggle('low', v))
  put('boss', Boolean(g.boss), (el, v) => { el.hidden = !v })
  if (g.boss) {
    text('boss-name', g.boss.base.name)
    bar('boss-hp', Math.max(0, g.boss.hp / g.boss.maxHp))
  }
  drawSlots(g)
  drawMap(g, yaw)
}

export function showEnd(g) {
  const won = g.state === 'win'
  $('end-title').textContent = won ? 'Chằn Tinh đã bị diệt!' : 'Thạch Sanh gục ngã'
  $('end-line').textContent = won ? 'Làng yên. Nồi cơm lại đầy.' : g.t < BOSS_TIME ? `Còn ${clock(BOSS_TIME - g.t)} nữa là gặp Chằn Tinh.` : 'Chỉ còn Chằn Tinh. Thử lại nhé.'
  $('end-stats').innerHTML = [['Thời gian', clock(g.t)], ['Cấp', g.player.level], ['Quái đã hạ', g.kills.toLocaleString('vi-VN')]]
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
  const list = Object.entries(g.damageBy).sort((a, b) => b[1] - a[1]), top = list[0]?.[1] ?? 1
  $('end-damage').innerHTML = list.map(([id, v]) => `<li>${icon(id)}<span>${g.weapons.find((w) => w.id === id)?.evolved ? WEAPONS[id].evo.name : WEAPONS[id].name}</span>
    <i style="--w:${v / top}"></i><b>${Math.round(v).toLocaleString('vi-VN')}</b></li>`).join('')
}
