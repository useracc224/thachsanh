import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ENEMIES } from './data.js'
import { drawHud, showCards, showEnd, toast } from './hud.js'
import { groundY } from './map.js'
import { choose, createGame, reroll, step } from './sim.js'
import { play, setMusic, startAudio, tickMusic, toggleMute } from './sound.js'
import { createView } from './view.js'
import { createWorld } from './world.js'

const $ = (id) => document.getElementById(id)
const canvas = $('stage')
const coarse = matchMedia('(pointer: coarse)').matches
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

// Damage numbers are drawn with this font into a texture, so it must be ready first.
await document.fonts.load('900 82px "Nunito Variable"', '0123456789')

const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.toneMapping = THREE.NeutralToneMapping
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(58, 1, 0.3, 600)
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: coarse ? 2 : 4 }))
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.5, 1)
composer.addPass(new RenderPass(scene, camera))
composer.addPass(bloom)
composer.addPass(new OutputPass())
const world = createWorld(scene, { lowPower: coarse })
const view = createView(scene)

let quality = Math.min(devicePixelRatio, coarse ? 1.25 : 1.5)
function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(quality)
  renderer.setSize(w, h, false)
  composer.setPixelRatio(quality)
  composer.setSize(w, h)
  camera.aspect = w / h
  camera.fov = w < h ? 72 : 58
  camera.updateProjectionMatrix()
}
addEventListener('resize', resize)
resize()

let game = createGame()
let screen = 'title', endTimer = 0, slow = 1
let yaw = 0.5, pitch = 0.44, distance = 10.5
const eye = new THREE.Vector3(), look = new THREE.Vector3(0, 1.5, 0)
const input = { x: 0, z: 0, dash: false }
const keys = new Set()

function setScreen(name) {
  screen = name
  document.body.dataset.screen = name
  if (name !== 'play') { keys.clear(); releaseMouse() }
}

// --- mouse look: pointer lock when allowed, dragging otherwise -----------------
// held turns true only when the browser confirms, so a late "unlocked" event cannot pause a resumed game.
let held = false
const locked = () => document.pointerLockElement === canvas
async function grabMouse() {
  if (coarse || locked()) return
  try { await canvas.requestPointerLock?.() } catch { /* refused: dragging still turns the camera */ }
}
function releaseMouse() {
  held = false
  if (locked()) document.exitPointerLock()
}
document.addEventListener('pointerlockchange', () => {
  if (locked()) {
    if (screen === 'play') held = true
    else document.exitPointerLock()
  } else if (held) {
    held = false
    if (screen === 'play') pause()
  }
})
const turn = (dx, dy, k) => {
  yaw -= dx * k
  pitch = THREE.MathUtils.clamp(pitch + dy * k * 0.7, 0.16, 1.1)
}

const touches = new Map()
let stick = null
canvas.addEventListener('pointerdown', (e) => {
  if (screen !== 'play') return
  if (e.pointerType === 'mouse') grabMouse()
  canvas.setPointerCapture?.(e.pointerId)
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth / 2 && !stick) {
    stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
    Object.assign($('stick').style, { left: e.clientX + 'px', top: e.clientY + 'px' })
    $('stick').classList.add('on')
    $('stick').firstElementChild.style.transform = ''
  } else touches.set(e.pointerId, [e.clientX, e.clientY])
})
canvas.addEventListener('pointermove', (e) => {
  if (screen !== 'play') return
  if (locked()) return turn(e.movementX, e.movementY, 0.0026)
  if (stick?.id === e.pointerId) {
    const dx = e.clientX - stick.x, dy = e.clientY - stick.y, k = 1 / Math.max(46, Math.hypot(dx, dy))
    stick.dx = dx * k
    stick.dy = dy * k
    $('stick').firstElementChild.style.transform = `translate(${stick.dx * 40}px, ${stick.dy * 40}px)`
    return
  }
  const from = touches.get(e.pointerId)
  if (!from) return
  turn(e.clientX - from[0], e.clientY - from[1], 0.006)
  touches.set(e.pointerId, [e.clientX, e.clientY])
})
const lift = (e) => {
  touches.delete(e.pointerId)
  if (stick?.id === e.pointerId) { stick = null; $('stick').classList.remove('on') }
}
canvas.addEventListener('pointerup', lift)
canvas.addEventListener('pointercancel', lift)

let dashQueued = false
$('dash-button').addEventListener('pointerdown', () => { dashQueued = true })
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.code === 'KeyM' && !e.repeat) return mute()
  if (screen === 'pick') {
    const n = ['1', '2', '3'].indexOf(e.key)
    if (n >= 0) pickCard(n)
    else if (e.code === 'KeyR') redraw()
    return
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (e.repeat) return
    if (screen === 'play') pause()
    else if (screen === 'paused') resume()
    return
  }
  if (screen !== 'play') return
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault()
  if (e.code === 'Space' && !e.repeat) dashQueued = true
  keys.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => { if (screen === 'play') pause() })
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') pause() })

function readInput(dt) {
  const on = (...codes) => codes.some((c) => keys.has(c))
  let ahead = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown')
  let side = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft')
  if (stick) { ahead = -stick.dy; side = stick.dx }
  yaw += (on('KeyQ') - on('KeyE')) * dt * 2.4
  // Without a mouse in hand, let the camera ease round behind a sideways run.
  if (!locked() && !touches.size) yaw -= side * dt * 0.55
  const s = Math.sin(yaw), c = Math.cos(yaw)
  input.x = s * ahead - c * side
  input.z = c * ahead + s * side
  input.dash = dashQueued
  dashQueued = false
}

// --- flow --------------------------------------------------------------------
function begin() {
  startAudio()
  game = createGame()
  view.reset()
  endTimer = 0
  // Start with the sun behind the camera and the banyan ahead.
  yaw = game.player.face = -1.5
  pitch = 0.44
  setScreen('play')
  grabMouse()
}
function pause() { setScreen('paused'); $('resume').focus() }
function resume() { setScreen('play'); grabMouse() }
function pickCard(i) {
  if (screen !== 'pick' || performance.now() - offeredAt < 250 || !choose(game, i)) return
  if (game.pick) offerCards()
  else { setScreen('play'); grabMouse() }
}
let offeredAt = 0
function offerCards() {
  offeredAt = performance.now()
  showCards(game, pickCard)
  setScreen('pick')
}
function redraw() { if (reroll(game)) offerCards() }
function mute() { $('mute').setAttribute('aria-pressed', toggleMute()) }
$('start').onclick = $('again').onclick = begin
$('resume').onclick = resume
$('quit').onclick = () => { game = createGame(); view.reset(); setScreen('title') }
$('reroll').onclick = redraw
$('mute').onclick = mute
$('pause').onclick = pause

const WARN = { aim: 'Tránh khỏi vạch đỏ!', slam: 'Ra khỏi vòng đỏ!' }
const warned = new Set()
function announce(e) {
  if (e.type === 'arrive') toast(e.kind === 'chan' ? 'Chằn Tinh xuất hiện!' : e.elite ? `${ENEMIES[e.kind].name} đầu đàn! Hạ nó để lấy rương` : `${ENEMIES[e.kind].name} sà xuống!`)
  if (e.type === 'warn' && WARN[e.move] && !warned.has(e.move)) { warned.add(e.move); toast(WARN[e.move]) }
  if (e.type === 'magnet') toast('Ngọc Hút: gom hết ngọc!')
  if (e.type === 'rice') toast('Niêu Cơm: hồi máu')
  if (e.type === 'hurt') { $('hurt').classList.remove('flash'); void $('hurt').offsetWidth; $('hurt').classList.add('flash') }
}

function moveCamera(dt, time) {
  const p = game.player
  if (screen === 'title') {
    const a = 0.45 + Math.sin(time * 0.12) * 0.3
    // The title sits on the left, so frame the hero on the right.
    const wide = innerWidth > innerHeight
    eye.set(Math.sin(a) * 5.4, 2.0, Math.cos(a) * 5.4)
    look.set(wide ? -Math.cos(a) * 1.7 : 0, wide ? 1.35 : 0.5, wide ? Math.sin(a) * 1.7 : 0)
    camera.position.copy(eye)
    camera.lookAt(look)
    return
  }
  const want = game.boss?.kind === 'chan' ? 13.5 : 10.5
  distance += (want - distance) * Math.min(1, dt * 2)
  const k = 1 - Math.exp(-dt * 12)
  look.x += (p.x - look.x) * k
  look.z += (p.z - look.z) * k
  look.y += (groundY(p.x, p.z) + 1.7 - look.y) * k
  const flat = Math.cos(pitch) * distance
  eye.set(look.x - Math.sin(yaw) * flat, look.y + Math.sin(pitch) * distance, look.z - Math.cos(yaw) * flat)
  const s = calm ? 0 : view.shake ** 2 * 0.7
  camera.position.set(eye.x + Math.sin(time * 71) * s, eye.y + Math.sin(time * 83 + 1) * s, eye.z + Math.sin(time * 67 + 2) * s)
  camera.lookAt(look.x, look.y, look.z)
}

// Drop resolution when frames run long. If that did not help, the limit is elsewhere
// (a throttled tab, a slow CPU), so give the sharpness back and stop trying.
let sum = 0, frames = 0, tried = null, settled = false
function watchSpeed(ms) {
  if (settled || ms > 200) return
  sum += ms
  if (++frames < 90) return
  const mean = sum / frames
  sum = frames = 0
  if (tried && mean > tried.mean * 0.9) { quality = tried.quality; settled = true; return resize() }
  tried = null
  if (mean < 21 || quality <= 0.7) return
  tried = { mean, quality }
  quality = Math.max(0.7, quality * 0.8)
  resize()
}

let before = performance.now(), time = 0
function frame(now) {
  const raw = now - before
  before = now
  const dt = Math.min(raw / 1000, 1 / 30)
  if (screen !== 'paused' && screen !== 'pick') time += dt
  if (screen === 'play') {
    readInput(dt)
    step(game, dt, input)
    $('dash-button').classList.toggle('cooling', game.player.dashCd > 0)
    watchSpeed(raw)
  }
  for (const e of game.events) { view.handle(e, game); play(e); announce(e) }
  game.events.length = 0
  if (screen === 'play' && game.state === 'pick') offerCards()
  if (screen === 'play' && (game.state === 'over' || game.state === 'win')) {
    endTimer += dt
    if (endTimer > (game.state === 'win' ? 3.2 : 1.7)) { showEnd(game); setScreen('end'); $('again').focus() }
  }
  slow = game.state === 'win' && endTimer < 1.2 ? 0.35 : 1
  const still = screen === 'paused' || screen === 'pick'
  view.draw(game, still ? 0 : dt * slow, time)
  moveCamera(dt, time)
  world.setDusk(view.dusk)
  world.follow(game.player, camera)
  if (screen !== 'title') drawHud(game, yaw)
  setMusic(screen === 'play' || screen === 'pick', game.boss?.kind === 'chan')
  tickMusic()
  composer.render()
}
renderer.setAnimationLoop(frame)

if (import.meta.env.DEV) window.dev = { get game() { return game }, view, renderer, scene, camera, get quality() { return quality }, frame, set yaw(v) { yaw = v }, set pitch(v) { pitch = v } }
