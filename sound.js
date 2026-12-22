// All audio is synthesised: a pentatonic plucked loop, drums, and short effects.
let ctx, master, music, noise
let shower
let muted = false, beat = 0, nextBeat = 0, tense = false, playing = false, gemStep = 0, gemAt = 0
const last = {}

export function startAudio() {
  if (ctx) return ctx.resume()
  ctx = new AudioContext()
  const squash = ctx.createDynamicsCompressor()
  master = ctx.createGain()
  master.gain.value = muted ? 0 : 0.5
  master.connect(squash).connect(ctx.destination)
  music = ctx.createGain()
  music.gain.value = 0.5
  music.connect(master)
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  nextBeat = ctx.currentTime + 0.1
  const rain = ctx.createBufferSource(), soft = ctx.createBiquadFilter()
  rain.buffer = noise
  rain.loop = true
  soft.type = 'lowpass'
  soft.frequency.value = 1500
  shower = ctx.createGain()
  shower.gain.value = 0
  rain.connect(soft).connect(shower).connect(master)
  rain.start()
}
export function setRain(k) { if (ctx) shower.gain.setTargetAtTime(k * 0.13, ctx.currentTime, 0.4) }
export function toggleMute() {
  muted = !muted
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.03)
  return muted
}
export const setMusic = (on, danger) => { playing = on; tense = danger }

function tone(type, from, to, length, gain, { at = 0, out = master, attack = 0.004 } = {}) {
  const t = ctx.currentTime + at, osc = ctx.createOscillator(), g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t)
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0008, t + length)
  osc.connect(g).connect(out)
  osc.start(t)
  osc.stop(t + length + 0.02)
}
function hiss(freq, to, length, gain, { at = 0, out = master, type = 'lowpass' } = {}) {
  const t = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  src.buffer = noise
  f.type = type
  f.frequency.setValueAtTime(freq, t)
  f.frequency.exponentialRampToValueAtTime(to, t + length)
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0008, t + length)
  src.connect(f).connect(g).connect(out)
  src.start(t, Math.random() * 0.5, length + 0.02)
}

const SOUNDS = {
  hit: [0.045, () => { hiss(2400, 500, 0.06, 0.16); tone('square', 210, 90, 0.05, 0.05) }],
  death: [0.05, () => tone('triangle', 320 + Math.random() * 120, 70, 0.13, 0.13)],
  swing: [0.08, () => hiss(700, 2600, 0.16, 0.2, { type: 'bandpass' })],
  bow: [0.06, () => { tone('triangle', 620, 210, 0.11, 0.14); hiss(3500, 1500, 0.08, 0.06, { type: 'highpass' }) }],
  rock: [0.05, () => { hiss(700, 70, 0.16, 0.26); tone('triangle', 130, 55, 0.12, 0.2) }],
  peaks: [0.08, () => { hiss(600, 40, 0.6, 0.5); tone('sine', 80, 30, 0.55, 0.5) }],
  dragon: [0.12, () => { hiss(500, 1900, 0.3, 0.16, { type: 'bandpass' }); tone('sine', 380, 760, 0.22, 0.07) }],
  summon: [0.2, () => { gong(82, 0.35); tone('sawtooth', 90, 240, 0.8, 0.12, { attack: 0.2 }); hiss(300, 2600, 0.9, 0.24, { type: 'bandpass' }) }],
  throw: [0.08, () => { hiss(500, 1500, 0.12, 0.14, { type: 'bandpass' }); tone('sine', 240, 150, 0.12, 0.14) }],
  splat: [0.06, () => { hiss(1300, 180, 0.2, 0.34); tone('sine', 190, 60, 0.16, 0.28) }],
  gash: [0.1, () => { hiss(1600, 120, 0.35, 0.36); tone('sawtooth', 160, 50, 0.24, 0.12) }],
  called: [0.2, () => [196, 185, 147].forEach((f, i) => tone('sawtooth', f, f * 0.9, 0.3, 0.1, { at: i * 0.09 }))],
  gnaw: [0.25, () => { tone('square', 150, 110, 0.05, 0.07); hiss(900, 400, 0.05, 0.1) }],
  fallen: [0.2, () => { hiss(900, 40, 0.9, 0.55); tone('sine', 100, 28, 0.8, 0.5) }],
  found: [0.1, () => [587, 784, 988, 1175].forEach((f, i) => tone('triangle', f, f, 0.35, 0.16, { at: i * 0.07 }))],
  done: [0.2, () => { gong(147, 0.4); [440, 587, 880].forEach((f, i) => tone('triangle', f, f, 0.6, 0.18, { at: 0.1 + i * 0.1 })) }],
  thrust: [0.08, () => { hiss(900, 3200, 0.12, 0.2, { type: 'bandpass' }); tone('triangle', 260, 130, 0.1, 0.12) }],
  bamboo: [0.1, () => { hiss(1800, 300, 0.2, 0.25); tone('square', 180, 420, 0.1, 0.05) }],
  bite: [0.09, () => tone('sine', 900, 300, 0.05, 0.07)],
  place: [0.1, () => tone('sine', 220, 130, 0.12, 0.16)],
  block: [0.07, () => { tone('triangle', 540, 380, 0.07, 0.11); hiss(1800, 900, 0.05, 0.1) }],
  break: [0.07, () => hiss(2600, 200, 0.22, 0.28)],
  mend: [0.3, () => [330, 415, 494].forEach((f, i) => tone('sine', f, f * 1.02, 0.4, 0.08, { at: i * 0.06 }))],
  blink: [0.2, () => tone('sine', 1300, 180, 0.35, 0.16)],
  ready: [0.3, () => [587, 880, 1175].forEach((f, i) => tone('triangle', f, f * 1.01, 0.35, 0.12, { at: i * 0.07 }))],
  cast: [0.1, () => { hiss(300, 4200, 0.28, 0.26, { type: 'bandpass' }); tone('sawtooth', 110, 440, 0.24, 0.09) }],
  cleave: [0.1, () => { hiss(1200, 40, 0.7, 0.55); tone('sine', 120, 28, 0.6, 0.55); tone('sawtooth', 300, 60, 0.18, 0.12) }],
  mount: [0.1, () => { gong(110, 0.3); [0, 0.11, 0.22, 0.44, 0.55, 0.66].forEach((at) => tone('triangle', 170, 70, 0.08, 0.28, { at })) }],
  bird: [0.1, () => [1568, 1976, 2349, 1976, 2637].forEach((f, i) => tone('sine', f, f * 1.06, 0.1, 0.13, { at: i * 0.06 }))],
  land: [0.1, () => { [1976, 1568, 1175].forEach((f, i) => tone('sine', f, f * 0.96, 0.14, 0.12, { at: i * 0.05 })); hiss(700, 2600, 0.25, 0.2, { type: 'bandpass' }) }],
  power: [0.2, () => tone('sine', 660, 990, 0.2, 0.1)],
  wave: [0.2, () => [293.7, 440, 587.3].forEach((f, i) => tone('triangle', f, f * 0.995, 0.7, 0.13, { at: i * 0.035 }))],
  launch: [0.08, () => hiss(500, 3800, 0.3, 0.12, { type: 'bandpass' })],
  boom: [0.07, () => { hiss(1500, 60, 0.42, 0.42); tone('sine', 130, 34, 0.35, 0.4) }],
  bolt: [0.07, () => { hiss(6000, 300, 0.26, 0.3, { type: 'highpass' }); tone('sawtooth', 900, 60, 0.18, 0.09) }],
  crack: [0.2, () => { hiss(500, 50, 0.4, 0.35); tone('sine', 90, 30, 0.35, 0.3) }],
  dash: [0.1, () => hiss(400, 2200, 0.2, 0.24, { type: 'bandpass' })],
  hurt: [0.1, () => { tone('sawtooth', 240, 70, 0.22, 0.24); hiss(900, 200, 0.14, 0.24) }],
  offer: [0.1, (e) => (e.chest ? [392, 494, 587, 784, 988] : [440, 587, 659, 880]).forEach((f, i) => tone('triangle', f, f, 0.5, 0.2, { at: i * 0.075 }))],
  chosen: [0.05, (e) => { gong(e.card.kind === 'evo' ? 98 : 196, e.card.kind === 'evo' ? 0.5 : 0.22) }],
  rice: [0.1, () => [523, 659, 784].forEach((f, i) => tone('sine', f, f, 0.3, 0.2, { at: i * 0.06 }))],
  magnet: [0.1, () => tone('sine', 300, 1300, 0.5, 0.22)],
  warn: [0.1, () => tone('sawtooth', 110, 165, 0.45, 0.17)],
  charge: [0.1, () => hiss(200, 1200, 0.55, 0.4)],
  slam: [0.1, () => { hiss(900, 40, 0.8, 0.6); tone('sine', 95, 26, 0.7, 0.6) }],
  spit: [0.08, () => tone('sine', 260, 520, 0.12, 0.1)],
  arrive: [0.1, () => { gong(73, 0.55); tone('sawtooth', 82, 55, 1.4, 0.16, { attack: 0.3 }) }],
  over: [0.1, () => [440, 392, 330, 294, 220].forEach((f, i) => tone('triangle', f, f * 0.98, 0.7, 0.22, { at: i * 0.2 }))],
  win: [0.1, () => { gong(98, 0.5); [587, 659, 880, 988, 1175, 1760].forEach((f, i) => tone('triangle', f, f, 0.8, 0.2, { at: 0.25 + i * 0.12 })) }],
}
function gong(f, gain) {
  for (const [k, g] of [[1, 1], [2.01, 0.5], [2.74, 0.35], [4.1, 0.2]]) tone('sine', f * k, f * k * 0.99, 1.6 / k ** 0.4, gain * g)
}

export function play(e) {
  if (!ctx || muted) return
  const now = ctx.currentTime
  if (e.type === 'gem') {
    if (now - gemAt < 0.035) return
    gemStep = now - gemAt < 0.5 ? Math.min(14, gemStep + 1) : 0
    gemAt = now
    return tone('sine', SCALE[gemStep % 5] * 4 * 2 ** Math.floor(gemStep / 5) / 2, SCALE[gemStep % 5] * 4 * 2 ** Math.floor(gemStep / 5) / 2, 0.12, 0.09)
  }
  if (e.type === 'boom' && e.source !== 'phao' && e.source !== 'banh') return
  if (e.type === 'slam' && e.from === 'bo') return play({ type: 'boom', source: 'banh' })
  const sound = SOUNDS[e.type]
  if (!sound || now - (last[e.type] ?? 0) < sound[0]) return
  last[e.type] = now
  sound[1](e)
}

const SCALE = [146.8, 164.8, 196, 220, 246.9]
const TUNE = [0, 2, 3, null, 4, 3, 2, null, 5, 4, 3, 2, 3, null, 2, 0, 0, 2, 3, 4, 5, null, 7, 5, 4, 3, null, 2, 3, 2, 0, null]
export function tickMusic() {
  if (!ctx || !playing) { if (ctx) nextBeat = Math.max(nextBeat, ctx.currentTime + 0.05); return }
  const step = tense ? 0.165 : 0.21
  if (nextBeat < ctx.currentTime - 0.3) nextBeat = ctx.currentTime
  while (nextBeat < ctx.currentTime + 0.12) {
    const at = Math.max(0, nextBeat - ctx.currentTime), i = beat % 32, bar = Math.floor(beat / 32) % 4
    const note = TUNE[(i + bar * 8) % 32]
    if (note !== null && (bar % 2 === 0 || i % 2 === 0)) {
      const f = SCALE[note % 5] * 2 ** (1 + Math.floor(note / 5)) * (tense ? 0.89 : 1)
      tone('triangle', f * 1.012, f, 0.5, 0.16, { at, out: music })
      tone('square', f * 2, f * 2, 0.12, 0.018, { at, out: music })
    }
    if (i % 8 === 0) tone('sine', SCALE[bar === 3 ? 2 : 0] / 2, SCALE[bar === 3 ? 2 : 0] / 2, 0.9, 0.2, { at, out: music })
    if (i % 8 === 0 || i % 8 === 5 || (tense && i % 2 === 0)) tone('sine', 120, 42, 0.18, 0.34, { at, out: music })
    if (i % 4 === 2) hiss(2600, 900, 0.07, 0.09, { at, out: music, type: 'bandpass' })
    beat++
    nextBeat += step
  }
}
