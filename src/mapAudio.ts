/** overview / park: Grätzl-Ideen; traffic-*: the traffic tour (Bestand loud, Neu calmer, pedestrian zones with birds) */
export type AudioMode = 'overview' | 'park' | 'traffic-busy' | 'traffic-calm' | 'traffic-quiet'

interface AmbientHandle {
  stop: () => void
}

export interface AudioRuntime {
  context: AudioContext
  master: GainNode
  ambient: AmbientHandle | null
  mode: AudioMode | null
}

function createNoiseSource(context: AudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  return source
}

/** Brown noise (white noise summed up): the deep, soft roar of a road, without the hiss of white noise */
function createBrownNoiseSource(context: AudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let index = 0; index < data.length; index += 1) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    data[index] = last * 3.5
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  return source
}

function stopNodes(nodes: Array<AudioNode | AudioScheduledSourceNode>, gain?: GainNode) {
  const context = gain?.context
  if (gain && context) {
    gain.gain.cancelScheduledValues(context.currentTime)
    gain.gain.setTargetAtTime(0, context.currentTime, 0.08)
  }
  window.setTimeout(() => {
    nodes.forEach((node) => {
      if ('stop' in node) {
        try { node.stop() } catch { /* source may already be stopped */ }
      }
      try { node.disconnect() } catch { /* node may already be disconnected */ }
    })
  }, 260)
}

export function createOverviewAmbient(runtime: AudioRuntime): AmbientHandle {
  const { context, master } = runtime
  const group = context.createGain()
  group.gain.value = 0.001
  group.connect(master)
  group.gain.setTargetAtTime(0.72, context.currentTime, 0.18)

  const city = createNoiseSource(context)
  const cityFilter = context.createBiquadFilter()
  cityFilter.type = 'lowpass'
  cityFilter.frequency.value = 760
  cityFilter.Q.value = 0.55
  const cityGain = context.createGain()
  cityGain.gain.value = 0.19
  city.connect(cityFilter).connect(cityGain).connect(group)

  const distance = createNoiseSource(context)
  const distanceFilter = context.createBiquadFilter()
  distanceFilter.type = 'bandpass'
  distanceFilter.frequency.value = 260
  distanceFilter.Q.value = 0.7
  const distanceGain = context.createGain()
  distanceGain.gain.value = 0.09
  distance.connect(distanceFilter).connect(distanceGain).connect(group)

  const hum = context.createOscillator()
  hum.type = 'sine'
  hum.frequency.value = 86
  const humGain = context.createGain()
  humGain.gain.value = 0.025
  hum.connect(humGain).connect(group)

  city.start()
  distance.start()
  hum.start()

  return { stop: () => stopNodes([city, distance, hum, cityFilter, distanceFilter, cityGain, distanceGain, humGain, group], group) }
}

export function createParkAmbient(runtime: AudioRuntime): AmbientHandle {
  const { context, master } = runtime
  const group = context.createGain()
  group.gain.value = 0.001
  group.connect(master)
  group.gain.setTargetAtTime(0.78, context.currentTime, 0.18)

  const leaves = createNoiseSource(context)
  const leafFilter = context.createBiquadFilter()
  leafFilter.type = 'lowpass'
  leafFilter.frequency.value = 850
  leafFilter.Q.value = 0.45
  const leafGain = context.createGain()
  leafGain.gain.value = 0.025
  leaves.connect(leafFilter).connect(leafGain).connect(group)

  const softCity = createNoiseSource(context)
  const softCityFilter = context.createBiquadFilter()
  softCityFilter.type = 'lowpass'
  softCityFilter.frequency.value = 420
  const softCityGain = context.createGain()
  softCityGain.gain.value = 0.02
  softCity.connect(softCityFilter).connect(softCityGain).connect(group)

  const playBird = () => {
    const start = context.currentTime
    const birdGain = context.createGain()
    birdGain.gain.setValueAtTime(0.0001, start)
    birdGain.gain.exponentialRampToValueAtTime(0.09, start + 0.025)
    birdGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18)
    birdGain.connect(group)

    const bird = context.createOscillator()
    bird.type = 'sine'
    bird.frequency.setValueAtTime(1450 + Math.random() * 700, start)
    bird.frequency.exponentialRampToValueAtTime(2300 + Math.random() * 900, start + 0.08)
    bird.frequency.exponentialRampToValueAtTime(1700 + Math.random() * 600, start + 0.17)
    bird.connect(birdGain)
    bird.start(start)
    bird.stop(start + 0.2)
    window.setTimeout(() => {
      try { bird.disconnect(); birdGain.disconnect() } catch { /* already disconnected */ }
    }, 320)
  }

  leaves.start()
  softCity.start()
  const birdInterval = window.setInterval(playBird, 1150)
  window.setTimeout(playBird, 260)

  return {
    stop: () => {
      window.clearInterval(birdInterval)
      stopNodes([leaves, softCity, leafFilter, softCityFilter, leafGain, softCityGain, group], group)
    },
  }
}

/** A soft sweep: up when you zoom in, down when you zoom out (delay in seconds, e.g. after a click) */
export function playZoomSound(runtime: AudioRuntime, direction: 'in' | 'out' = 'in', delay = 0) {
  const { context, master } = runtime
  const start = context.currentTime + delay
  const [low, high] = direction === 'in' ? [180, 820] : [760, 170]
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.19, start + 0.06)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.62)
  gain.connect(master)

  const sweep = context.createOscillator()
  sweep.type = 'triangle'
  sweep.frequency.setValueAtTime(low, start)
  sweep.frequency.exponentialRampToValueAtTime(high, start + 0.48)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(direction === 'in' ? 500 : 1900, start)
  filter.frequency.exponentialRampToValueAtTime(direction === 'in' ? 1900 : 450, start + 0.5)
  sweep.connect(filter).connect(gain)
  sweep.start(start)
  sweep.stop(start + 0.64)

  window.setTimeout(() => {
    try { sweep.disconnect(); filter.disconnect(); gain.disconnect() } catch { /* already disconnected */ }
  }, 850 + delay * 1000)
}

export function playModalClickSound(runtime: AudioRuntime) {
  const { context, master } = runtime
  const start = context.currentTime
  const snapGain = context.createGain()
  snapGain.gain.setValueAtTime(0.0001, start)
  snapGain.gain.exponentialRampToValueAtTime(0.22, start + 0.004)
  snapGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.038)
  snapGain.connect(master)

  const snap = createNoiseSource(context)
  const snapFilter = context.createBiquadFilter()
  snapFilter.type = 'bandpass'
  snapFilter.frequency.value = 2400
  snapFilter.Q.value = 1.8
  snap.connect(snapFilter).connect(snapGain)
  snap.start(start)
  snap.stop(start + 0.045)

  const knockGain = context.createGain()
  knockGain.gain.setValueAtTime(0.0001, start + 0.012)
  knockGain.gain.exponentialRampToValueAtTime(0.17, start + 0.018)
  knockGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.095)
  knockGain.connect(master)

  const knock = context.createOscillator()
  knock.type = 'square'
  knock.frequency.setValueAtTime(185, start + 0.012)
  knock.frequency.exponentialRampToValueAtTime(105, start + 0.08)
  const knockFilter = context.createBiquadFilter()
  knockFilter.type = 'lowpass'
  knockFilter.frequency.value = 520
  knock.connect(knockFilter).connect(knockGain)
  knock.start(start + 0.012)
  knock.stop(start + 0.1)

  window.setTimeout(() => {
    try {
      snap.disconnect(); snapFilter.disconnect(); snapGain.disconnect()
      knock.disconnect(); knockFilter.disconnect(); knockGain.disconnect()
    } catch { /* already disconnected */ }
  }, 180)
}

function playUiTone(runtime: AudioRuntime, from: number, to: number, volume: number, duration: number, type: OscillatorType) {
  const { context, master } = runtime
  const start = context.currentTime + 0.002
  const tone = context.createOscillator()
  tone.type = type
  tone.frequency.setValueAtTime(from, start)
  tone.frequency.exponentialRampToValueAtTime(to, start + duration)
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  tone.connect(gain).connect(master)
  tone.onended = () => { tone.disconnect(); gain.disconnect() }
  tone.start(start)
  tone.stop(start + duration + 0.002)
}

/** A short, quiet mechanical click for buttons and menu controls. */
export function playMenuClickSound(runtime: AudioRuntime) {
  playUiTone(runtime, 760, 320, 0.09, 0.055, 'triangle')
  playUiTone(runtime, 210, 125, 0.05, 0.08, 'sine')
}

/** A car passing by: filtered noise swelling up and away, with a falling engine tone */
/**
 * One vehicle driving past: tyre roar (brown noise through a band that opens as it comes close), a low engine hum that
 * drops a little in pitch as it passes (Doppler) and a pan from one side to the other. Unhurried, like 30–50 km/h in town.
 */
function playCarPass(context: AudioContext, out: AudioNode, loudness: number, heavy = false) {
  const start = context.currentTime
  const length = (heavy ? 4.2 : 2.8) + Math.random() * 1.8
  const peak = start + length * (0.45 + Math.random() * 0.1)
  const end = start + length
  const fromLeft = Math.random() < 0.5
  const pan = context.createStereoPanner()
  pan.pan.setValueAtTime(fromLeft ? -0.85 : 0.85, start)
  pan.pan.linearRampToValueAtTime(fromLeft ? 0.85 : -0.85, end)
  pan.connect(out)
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(loudness * 0.35, peak - length * 0.18)
  gain.gain.exponentialRampToValueAtTime(loudness, peak)
  gain.gain.exponentialRampToValueAtTime(loudness * 0.3, peak + length * 0.14)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  gain.connect(pan)

  // tyres on asphalt: a harsh hiss that gets brighter as the car comes close
  const tyres = createNoiseSource(context)
  const tyreFilter = context.createBiquadFilter()
  tyreFilter.type = 'bandpass'
  tyreFilter.Q.value = 0.7
  tyreFilter.frequency.setValueAtTime(heavy ? 500 : 800, start)
  tyreFilter.frequency.exponentialRampToValueAtTime(heavy ? 1600 : 2600, peak)
  tyreFilter.frequency.exponentialRampToValueAtTime(heavy ? 450 : 650, end)
  const tyreGain = context.createGain()
  tyreGain.gain.value = 0.55
  tyres.connect(tyreFilter).connect(tyreGain).connect(gain)

  const engine = context.createOscillator()
  engine.type = 'sawtooth'
  const pitch = heavy ? 48 + Math.random() * 12 : 70 + Math.random() * 30
  engine.frequency.setValueAtTime(pitch * 1.04, start)
  engine.frequency.setValueAtTime(pitch * 1.04, peak - 0.25)
  engine.frequency.exponentialRampToValueAtTime(pitch * 0.95, peak + 0.35)
  const engineFilter = context.createBiquadFilter()
  engineFilter.type = 'lowpass'
  engineFilter.frequency.value = heavy ? 520 : 420
  const engineGain = context.createGain()
  engineGain.gain.value = heavy ? 0.45 : 0.3
  engine.connect(engineFilter).connect(engineGain).connect(gain)

  const offset = Math.random() * 3
  tyres.start(start, offset)
  engine.start(start)
  tyres.stop(end + 0.05)
  engine.stop(end + 0.05)
  window.setTimeout(() => {
    try { [tyres, tyreFilter, tyreGain, engine, engineFilter, engineGain, gain, pan].forEach((node) => node.disconnect()) } catch { /* already disconnected */ }
  }, (length + 0.3) * 1000)
}

/** A short car horn (two detuned tones) */
function playHorn(context: AudioContext, out: AudioNode) {
  const start = context.currentTime
  const length = 0.18 + Math.random() * 0.35
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.09, start + 0.02)
  gain.gain.setValueAtTime(0.09, start + length)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length + 0.06)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 1600
  filter.connect(gain).connect(out)
  const base = 380 + Math.random() * 90
  const tones = [base, base * 1.26].map((frequency) => {
    const tone = context.createOscillator()
    tone.type = 'square'
    tone.frequency.value = frequency
    tone.connect(filter)
    tone.start(start)
    tone.stop(start + length + 0.08)
    return tone
  })
  window.setTimeout(() => {
    try { tones.forEach((tone) => tone.disconnect()); filter.disconnect(); gain.disconnect() } catch { /* already disconnected */ }
  }, (length + 0.4) * 1000)
}

/** A bird call: two or three quick chirps */
function playChirps(context: AudioContext, out: AudioNode) {
  const count = 2 + Math.floor(Math.random() * 2)
  for (let i = 0; i < count; i++) {
    const start = context.currentTime + i * 0.13
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.06, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11)
    gain.connect(out)
    const bird = context.createOscillator()
    bird.type = 'sine'
    bird.frequency.setValueAtTime(2200 + Math.random() * 900, start)
    bird.frequency.exponentialRampToValueAtTime(3200 + Math.random() * 800, start + 0.05)
    bird.frequency.exponentialRampToValueAtTime(2400 + Math.random() * 500, start + 0.1)
    bird.connect(gain)
    bird.start(start)
    bird.stop(start + 0.12)
    window.setTimeout(() => { try { bird.disconnect(); gain.disconnect() } catch { /* already disconnected */ } }, 600)
  }
}

/** Traffic tour: Bestand busy (dense traffic, horns), Neu calm (now and then a car), pedestrian zones quiet (birds, far-off city) */
export function createTrafficAmbient(runtime: AudioRuntime, level: 'busy' | 'calm' | 'quiet'): AmbientHandle {
  const { context, master } = runtime
  const group = context.createGain()
  group.gain.value = 0.001
  group.connect(master)
  group.gain.setTargetAtTime(level === 'busy' ? 0.95 : 0.78, context.currentTime, 0.25)

  // the constant roar of the street in the distance: deep brown noise that swells and ebbs slowly, like traffic waves
  const road = createBrownNoiseSource(context)
  const roadFilter = context.createBiquadFilter()
  roadFilter.type = 'lowpass'
  roadFilter.frequency.value = level === 'busy' ? 700 : level === 'calm' ? 450 : 320
  const roadGain = context.createGain()
  const roadLevel = level === 'busy' ? 0.55 : level === 'calm' ? 0.2 : 0.08
  roadGain.gain.value = roadLevel
  road.connect(roadFilter).connect(roadGain).connect(group)
  road.start()
  // the harsh hiss of many tyres on the street
  const hiss = createNoiseSource(context)
  const hissFilter = context.createBiquadFilter()
  hissFilter.type = 'bandpass'
  hissFilter.frequency.value = level === 'busy' ? 1800 : 1200
  hissFilter.Q.value = 0.6
  const hissGain = context.createGain()
  hissGain.gain.value = level === 'busy' ? 0.09 : level === 'calm' ? 0.03 : 0.01
  hiss.connect(hissFilter).connect(hissGain).connect(group)
  hiss.start()
  const wave = context.createOscillator()
  wave.frequency.value = 0.07
  const waveDepth = context.createGain()
  waveDepth.gain.value = roadLevel * 0.35
  wave.connect(waveDepth).connect(roadGain.gain)
  wave.start()

  const timers: number[] = []
  const every = (min: number, max: number, play: () => void) => {
    const next = () => {
      timers.push(window.setTimeout(() => { play(); next() }, min + Math.random() * (max - min)))
    }
    next()
  }
  if (level === 'busy') {
    // a car every second or two, now and then a bus or a lorry; horns right away and every few seconds
    every(800, 2400, () => playCarPass(context, group, 0.26 + Math.random() * 0.14, Math.random() < 0.15))
    timers.push(window.setTimeout(() => playCarPass(context, group, 0.3), 200))
    every(2200, 5200, () => playHorn(context, group))
    timers.push(window.setTimeout(() => playHorn(context, group), 700))
  } else if (level === 'calm') {
    every(3500, 7000, () => playCarPass(context, group, 0.12))
    every(4000, 8000, () => playChirps(context, group))
  } else {
    every(900, 2600, () => playChirps(context, group))
    timers.push(window.setTimeout(() => playChirps(context, group), 300))
  }

  return {
    stop: () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      stopNodes([road, roadFilter, roadGain, hiss, hissFilter, hissGain, wave, waveDepth, group], group)
    },
  }
}
