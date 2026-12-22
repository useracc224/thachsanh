import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { CHARACTERS, ENEMIES } from './data.js'
import { drawHud, hush, isOpen, nextChapter, showCards, showEnd, showHeroes, showTale, speak, toast } from './hud.js'
import { groundY } from './map.js'
import { choose, continueRun, createGame, reroll, step } from './sim.js'
import { play, setMusic, setRain, startAudio, tickMusic, toggleMute } from './sound.js'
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
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }))
// Only the buffer the scene is drawn into needs smoothing. Smoothing both doubles the cost of a frame on integrated graphics.
let samples = 0
function smooth(n) {
  samples = composer.renderTarget2.samples = n
  composer.renderTarget2.dispose()
}
smooth(coarse ? 2 : 4)
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.5, 1)
composer.addPass(new RenderPass(scene, camera))
composer.addPass(bloom)
composer.addPass(new OutputPass())
// Finish like a woodblock print: richer colour, a little paper grain, darker corners.
if (!coarse) composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb; float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.18);
      c*=1.+(hash(floor(gl_FragCoord.xy/1.5))-.5)*.045;
      vec2 q=vUv-.5; c*=1.-smoothstep(.32,.85,length(q)*1.15)*.38;
      gl_FragColor=vec4(c,1.);
    }`,
}))
const world = createWorld(scene, { lowPower: coarse })
const view = createView(scene, camera)

const fieldOfView = () => (innerWidth < innerHeight ? 72 : 58) - (calm ? 0 : view.punch ** 2 * 9)
let quality = Math.min(devicePixelRatio, coarse ? 1.25 : 1.5)
function resize() {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(quality)
  renderer.setSize(w, h, false)
  composer.setPixelRatio(quality)
  composer.setSize(w, h)
  camera.aspect = w / h
  camera.fov = fieldOfView()
  camera.updateProjectionMatrix()
}
addEventListener('resize', resize)
resize()

let char = 'sanh', mode = 'story', chapter = 0
let game = createGame()
view.reset(game)
world.setLand('lang')
// Three runs in five get a minute of rain.
let stormAt = 0
let screen = 'title', endTimer = 0, slow = 1
let yaw = 0.5, pitch = 0.44, distance = 10.5
const eye = new THREE.Vector3(), look = new THREE.Vector3(0, 1.5, 0)
const input = { x: 0, z: 0, dash: false, skill: false }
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
  // A locked pointer cannot be captured, so ask for the capture first.
  if (!locked()) canvas.setPointerCapture?.(e.pointerId)
  if (e.pointerType === 'mouse') grabMouse()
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

let dashQueued = false, skillQueued = false
$('dash-button').addEventListener('pointerdown', () => { dashQueued = true })
$('skill-button').addEventListener('pointerdown', () => { skillQueued = true })
// mousedown, because a second mouse button held with the first sends no pointerdown.
canvas.addEventListener('mousedown', (e) => { if (e.button === 2 && screen === 'play') skillQueued = true })
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.code === 'KeyM' && !e.repeat) return mute()
  if (screen === 'pick') {
    const n = ['1', '2', '3'].indexOf(e.key)
    if (n >= 0) pickCard(n)
    else if (e.code === 'KeyR') redraw()
    return
  }
  if (screen === 'choose') {
    const id = Object.keys(CHARACTERS)[Number(e.key) - 1]
    if (id) pickHero(id)
    else if (e.key === 'Enter' && !e.repeat && document.activeElement?.tagName !== 'BUTTON') enter()
    else if (e.code === 'Escape') goHome()
    return
  }
  if (screen === 'tale') {
    const i = ['1', '2', '3', '4'].indexOf(e.key)
    if (i >= 0 && isOpen(char, i)) pickChapter(i)
    else if (e.key === 'Enter' && !e.repeat && document.activeElement?.tagName !== 'BUTTON') begin()
    else if (e.code === 'Escape') chooseHero()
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
  if (e.code === 'KeyF' && !e.repeat) skillQueued = true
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
  input.skill = skillQueued
  dashQueued = skillQueued = false
}

// --- flow --------------------------------------------------------------------
// Which chapter a new game plays; none for a survival run, or while a hero is being picked.
function stage(part = null) {
  game = createGame(Math.random, char, part)
  view.reset(game)
  world.setLand(game.level?.land ?? 'lang', game.level?.flood)
  hush()
}
function pickHero(id) {
  char = id
  stage()
  showHeroes(char, mode, pickHero)
  $('enter').focus()
}
function chooseHero() {
  startAudio()
  setScreen('choose')
  pickHero(char)
}
function goHome() { stage(); setScreen('title') }
function openTale(i = nextChapter(char)) {
  setScreen('tale')
  pickChapter(i)
}
function pickChapter(i) {
  chapter = i
  stage(i)
  showTale(char, i, pickChapter)
  $('go').focus()
}
function enter() {
  if (mode === 'story') openTale()
  else begin()
}
function goOn() {
  if (!continueRun(game)) return
  endTimer = 0
  setScreen('play')
  grabMouse()
}
function begin() {
  startAudio()
  dashQueued = skillQueued = false
  stormAt = Math.random() < 0.6 ? 40 + Math.random() * 160 : Infinity
  stage(mode === 'story' ? chapter : null)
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
  if (game.pick) return offerCards()
  setScreen('play')
  grabMouse()
  // The chapter opens once its first card is chosen.
  if (game.level && game.t < 0.5) speak(`Hồi ${chapter + 1}: ${game.level.title}`, game.level.goal.text)
}
let offeredAt = 0
function offerCards() {
  offeredAt = performance.now()
  showCards(game, pickCard)
  setScreen('pick')
}
function redraw() { if (reroll(game)) offerCards() }
function mute() { $('mute').setAttribute('aria-pressed', toggleMute()) }
const startMode = (m) => () => { mode = m; chooseHero() }
$('start').onclick = startMode('story')
$('survive').onclick = startMode('survival')
$('change').onclick = () => (mode === 'story' ? openTale(chapter) : chooseHero())
$('enter').onclick = enter
$('choose-back').onclick = goHome
$('tale-back').onclick = chooseHero
$('go').onclick = $('again').onclick = begin
$('next').onclick = () => openTale(chapter + 1)
$('go-on').onclick = goOn
$('resume').onclick = resume
$('quit').onclick = () => (mode === 'story' ? openTale(chapter) : goHome())
$('reroll').onclick = redraw
$('mute').onclick = mute
$('pause').onclick = pause

const WARN = { aim: 'Tránh khỏi vạch đỏ!', slam: 'Ra khỏi vòng đỏ!', blink: 'Nó sắp hiện ra trong vòng đỏ!', fan: 'Nép vào khe giữa các vạch đỏ!', rain: 'Coi chừng trên đầu, chạy khỏi vòng đỏ!', call: 'Nó đang gọi thêm quân!' }
const TIPS = {
  lon: 'Lợn Rừng: thấy vạch đỏ thì né sang bên', bo: 'Bọ Lửa: chết là nổ, đừng đứng gần',
  rom: 'Hình Nhân Rơm: vòng ra sau khiên', mo: 'Thầy Mo: hồi máu cho cả đàn, hạ trước',
  chuot: 'Chuột Đồng: ăn trộm ngọc, hạ nó để lấy lại', nhen: 'Nhện Tơ: dính tơ là chạy chậm', goc: 'Gốc Cây Ma: chết thì tách thành ba mầm',
  xathu: 'Xạ Thủ: bắn từ xa, áp sát mà đánh', ngua: 'Kỵ Binh: thấy vạch đỏ thì né sang bên', tom: 'Tôm Binh: búng thẳng theo vạch đỏ',
  oc: 'Ốc Giáp: rụt vào vỏ thì đánh không thấm, chờ nó thò ra', sua: 'Sứa Điện: phóng điện trong vòng đỏ quanh mình',
}
const warned = new Set()
function announce(e) {
  if (e.type === 'cast') {
    $('shout').textContent = CHARACTERS[game.char].skill.name
    $('shout').classList.remove('on'); void $('shout').offsetWidth; $('shout').classList.add('on')
  }
  if (e.type === 'ready' && !warned.has('rage')) { warned.add('rage'); toast(coarse ? 'Đầy nộ! Chạm nút Chiêu' : 'Đầy nộ! Bấm F để ra chiêu') }
  if (e.type === 'done') toast('Xong nhiệm vụ! Trùm đang tới')
  if (e.type === 'found' && game.stage === 'goal') toast(`${game.level.goal.text}: ${e.have}/${game.level.goal.need}`)
  if (e.type === 'arrive' && e.final) return e.first ? speak(e.name, game.level.cry) : toast(`${e.name} xuất hiện!`)
  if (e.type === 'arrive') toast(e.kind === 'chan' ? 'Chằn Tinh xuất hiện!' : e.elite ? `${ENEMIES[e.kind].name} đầu đàn! Hạ nó để lấy rương` : `${ENEMIES[e.kind].name} ${e.kind === 'ho' ? 'hiện hình!' : 'sà xuống!'}`)
  if (e.type === 'meet' && TIPS[e.kind] && !warned.has(e.kind)) { warned.add(e.kind); toast(TIPS[e.kind]) }
  if (e.type === 'warn' && WARN[e.move] && !warned.has(e.move)) { warned.add(e.move); toast(WARN[e.move]) }
  if (e.type === 'magnet') toast('Ngọc Hút: gom hết ngọc!')
  if (e.type === 'rice') toast('Niêu Cơm: hồi máu')
  if (e.type === 'hurt') { $('hurt').classList.remove('flash'); void $('hurt').offsetWidth; $('hurt').classList.add('flash') }
}

function moveCamera(dt, time) {
  const p = game.player
  if (PREVIEW.has(screen)) {
    const a = 0.45 + Math.sin(time * 0.12) * 0.3
    // The title sits on the left, so frame the hero on the right.
    const wide = innerWidth > innerHeight
    eye.set(Math.sin(a) * 5.4, 2.0, Math.cos(a) * 5.4)
    // Upright, the cards fill the lower two thirds, so aim low and the hero stands above them.
    look.set(wide ? -Math.cos(a) * 1.7 : 0, wide ? 1.35 : screen === 'title' ? 0.5 : -0.7, wide ? Math.sin(a) * 1.7 : 0)
    for (const v of [eye, look]) { v.x += p.x; v.z += p.z }
    camera.position.copy(eye)
    camera.lookAt(look)
    return
  }
  const fov = fieldOfView()
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
  const want = game.boss?.kind === 'chan' || game.boss?.final ? 13.5 : 10.5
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

// When frames run long, drop smoothing first, then resolution. If that did not help, the limit is elsewhere
// (a throttled tab, a slow CPU), so take the last step back and stop trying.
let sum = 0, frames = 0, tried = null, settled = false
function watchSpeed(ms) {
  if (settled || ms > 200) return
  sum += ms
  if (++frames < 90) return
  const mean = sum / frames
  sum = frames = 0
  if (tried && mean > tried.mean * 0.9) { settled = true; return tried.undo() }
  tried = null
  if (mean < 21 || (!samples && quality <= 0.7)) return
  const old = samples || quality
  if (samples) {
    tried = { mean, undo: () => smooth(old) }
    smooth(0)
  } else {
    tried = { mean, undo: () => { quality = old; resize() } }
    quality = Math.max(0.7, quality * 0.8)
    resize()
  }
}

// Screens that show the hero standing still behind the menu.
const PREVIEW = new Set(['title', 'choose', 'tale'])
// 0 dry to 1 pouring, easing in and out over eight seconds.
function storm() {
  if (game.level) return game.level.rain ? 0.85 : 0
  if (PREVIEW.has(screen)) return 0
  const t = game.endless ? (game.t - game.wonAt + 200) % 300 : game.t - stormAt
  return Math.max(0, Math.min(1, t / 8, (62 - t) / 8))
}

let before = performance.now(), time = 0
function frame(now) {
  const raw = now - before
  before = now
  const dt = Math.min(raw / 1000, 1 / 30)
  if (screen !== 'paused' && screen !== 'pick') time += dt
  if (screen === 'play') {
    readInput(dt)
    // Big blows hold the picture for a few frames.
    view.freeze -= dt
    step(game, view.freeze > 0 && !calm ? dt * 0.15 : dt, input)
    $('dash-button').classList.toggle('cooling', game.player.dashCd > 0)
    $('skill-button').classList.toggle('cooling', game.player.rage < 1)
    $('skill-button').style.setProperty('--rage', game.player.rage)
    watchSpeed(raw)
  }
  for (const e of game.events) { view.handle(e, game); play(e); announce(e) }
  game.events.length = 0
  if (screen === 'play' && game.state === 'pick') offerCards()
  if (screen === 'play' && (game.state === 'over' || game.state === 'win')) {
    endTimer += dt
    if (endTimer > (game.state === 'win' ? 3.2 : 1.7)) { hush(); showEnd(game); setScreen('end'); [...document.querySelectorAll('#end button.big')].find((b) => b.offsetParent)?.focus() }
  }
  slow = game.state === 'win' && endTimer < 1.2 ? 0.35 : 1
  const still = screen === 'paused' || screen === 'pick'
  view.draw(game, still ? 0 : dt * slow, time)
  moveCamera(dt, time)
  const wet = storm()
  world.setMood(view.mood, wet, time)
  setRain(screen === 'play' || screen === 'pick' ? wet : 0)
  world.follow(game.player, camera)
  if (!PREVIEW.has(screen)) drawHud(game, yaw)
  setMusic(screen === 'play' || screen === 'pick', game.boss?.kind === 'chan' || game.boss?.final)
  tickMusic()
  // An odd number of passes leaves the buffers swapped; the scene must land in the smoothed one.
  composer.writeBuffer = composer.renderTarget1
  composer.readBuffer = composer.renderTarget2
  composer.render()
}
renderer.setAnimationLoop(frame)

if (import.meta.env.DEV) window.dev = { get game() { return game }, world, composer, storm(at = game.t) { stormAt = at }, view, renderer, scene, camera, get quality() { return quality }, frame, set yaw(v) { yaw = v }, set pitch(v) { pitch = v } }
