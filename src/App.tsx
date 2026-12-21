import { IntroUnicorn } from './IntroUnicorn'
import { IntroScenery } from './IntroScenery'
import { IntroClouds } from './IntroClouds'
import { IntroPhotos } from './IntroPhotos'
import { INTRO_DESCRIPTION, PosterBackdrop, PosterIntro } from './PosterIntro'

// Select the active start screen design.
const INTRO_THEME = 'poster' as 'poster' | 'green' | 'cloudy' | 'classic' | 'illustrated'
import { createIntroCloudReveal } from './introCloudReveal'
import { markerUrl, quoteMarkerUrl } from './cleanMarkers'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { TrafficMode } from './traffic'
import { AboutPanel } from './AboutPanel'
import { MapDock, SegmentedControl, type AppMode, type GarageView, type TourInsets, type TreesView } from './MapDock'
import { PARK_EXTENSION_FOCUS, PARK_FOCUS, firstStepOf, firstTreeStepOf, garageSteps, ideasSteps, tourSteps, treeSteps } from './trafficTour'
import { categories, initialVisibleCategoryIds, layerIdForFeature, mapLayers, mapSources } from './layers'
import { featureHasDetail, getDemoDetail } from './demoDetails'
import { MAP_LOOK } from './mapConfig'
import { featureId } from './featureId'
import { toWgs84 } from './workshopGeoJson'
import { gsap } from 'gsap'
import { IsoMap, lonLatToLocal, type IsoFeature } from './iso/IsoMap'
import { WORKSHOP_POINT } from './iso/workshopTable'
import {
  createCinemaAmbient,
  createOverviewAmbient,
  createParkAmbient,
  createTrafficAmbient,
  createWorkshopAmbient,
  playMenuClickSound,
  playModalClickSound,
  playZoomSound,
  type AudioMode,
  type AudioRuntime,
} from './mapAudio'
import type { CategoryId, FeatureSummary, GeoJsonFeatureCollection } from './types'

/** Trees, Aktuell: close on the Lichtentaler Park and a little around it */
const TREES_PARK_FOCUS = { x: 8, y: -5, width: 230, height: 280 }
const TREES_PARK_DESKTOP_FOCUS = { x: 8, y: -5, width: 340, height: 450 }
const IDEAS_EXPLORE_FOCUS = { x: 8, y: -5, width: 140, height: 150 }
/** Close on the park edge and Fechtergasse while the original workshop scans are demonstrated. */
const IDEAS_PLANS_FOCUS = { x: 43, y: -81, width: 65, height: 70 }
const IDEAS_PLANS_MOBILE_FOCUS = { x: 35, y: -60, width: 65, height: 70 }

const trafficArrowPoint = { x: -140.8, north: 43.9 } // Liechtensteinstraße street axis in graetzl.json
const parkArrowPoint = { x: 8, north: -5 } // Lichtentaler Park
const cinemaPoint = lonLatToLocal(16.358, 48.227389) // Schubertkirche, Marktgasse 40

function positionThemeChoices(iso: IsoMap | null, choices: HTMLDivElement | null, stage: HTMLElement | null) {
  if (!iso || !choices || !stage) return
  const width = stage.clientWidth
  const height = stage.clientHeight
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
  const garageMarker = iso.garageMarkerPoint()
  const points = [
    { key: 'traffic', point: iso.projectGroundPoint(trafficArrowPoint.x, trafficArrowPoint.north), dx: 0, dy: 0 },
    { key: 'garages', point: iso.projectGroundPoint(garageMarker.x, garageMarker.north), dx: 0, dy: 0 },
    { key: 'trees', point: iso.projectGroundPoint(parkArrowPoint.x, parkArrowPoint.north), dx: -42, dy: 35 },
    { key: 'ideas', point: iso.projectGroundPoint(parkArrowPoint.x, parkArrowPoint.north), dx: 118, dy: width <= 720 ? 55 : 119 },
  ] as const
  const trafficButton = choices.querySelector<HTMLButtonElement>('.map-theme-choice.is-traffic')
  const layoutStamp = [width, height, trafficButton?.offsetWidth, trafficButton?.offsetHeight, ...points.flatMap(({ point, dx, dy }) => [Math.round(point.x), Math.round(point.y), dx, dy])].join(':')
  if (choices.dataset.layoutStamp === layoutStamp) return
  choices.dataset.layoutStamp = layoutStamp
  for (const { key, point, dx, dy } of points) {
    const button = choices.querySelector<HTMLButtonElement>(`.map-theme-choice.is-${key}`)
    if (!button) continue
    const halfWidth = button.offsetWidth / 2
    const halfHeight = button.offsetHeight / 2
    // The traffic label is placed from its arrow tip so the tip lands on the street axis.
    const x = clamp(key === 'traffic' ? point.x + halfWidth - 8 : key === 'garages' ? point.x + halfWidth - 16 : point.x + dx, halfWidth + 12, width - halfWidth - 12)
    const y = clamp(key === 'traffic' || key === 'garages' ? point.y - halfHeight - 12 : point.y + dy, halfHeight + 78, height - halfHeight - 80)
    button.style.left = `${x}px`
    button.style.top = `${y}px`
  }
}

function positionIdeaSpotlight(iso: IsoMap | null, stage: HTMLElement | null) {
  if (!iso || !stage || !stage.dataset.ideaSpotlight) return
  const place = stage.dataset.ideaSpotlight === 'cinema'
    ? iso.ideaSpotlightPoint('cinema') ?? { x: cinemaPoint.x, north: -cinemaPoint.z }
    : WORKSHOP_POINT
  const screen = iso.projectGroundPoint(place.x, place.north)
  stage.style.setProperty('--idea-spot-x', `${screen.x}px`)
  stage.style.setProperty('--idea-spot-y', `${screen.y}px`)
}

/** coming back from the Impressum or the Datenschutz page (./#info): straight to the map with the info open again */
const RETURNING_TO_INFO = typeof location !== 'undefined' && location.hash === '#info'
if (RETURNING_TO_INFO) history.replaceState(null, '', location.pathname + location.search)

function App() {
  const mapElementRef = useRef<HTMLDivElement>(null)
  const mapStageRef = useRef<HTMLElement>(null)
  const themeChoicesRef = useRef<HTMLDivElement>(null)
  const isoRef = useRef<IsoMap | null>(null)
  const isoHandlersRef = useRef<{ click(feature: IsoFeature): void; zone(name: string): void; background(): void }>({ click: () => {}, zone: () => {}, background: () => {} })
  const zoneFocusedRef = useRef(false)
  const audioRuntimeRef = useRef<AudioRuntime | null>(null)
  const detailCloseTimerRef = useRef<number | null>(null)
  const detailPanelRef = useRef<HTMLElement>(null)
  const skyRef = useRef<HTMLDivElement>(null)
  const introDrawRef = useRef<((progress: number) => void) | null>(null)
  const introCloudRef = useRef<HTMLCanvasElement>(null)
  // Constant from the first frame on, so nothing is restyled at the moment of the click.
  const introVeilStyle = useMemo(() => ({ '--veil': 1, '--blur': '20px', '--tint': INTRO_THEME === 'green' ? 0.93 : INTRO_THEME === 'cloudy' ? 0.45 : INTRO_THEME === 'classic' ? 0.6 : 0.97 }) as React.CSSProperties, [])
  const [mapWarm, setMapWarm] = useState(false)
  const [uiVisible, setUiVisible] = useState(false)
  /** After the start screen, explain how the ideas relate to the other measures. */
  const [visible, setVisible] = useState<Set<CategoryId>>(() => new Set(initialVisibleCategoryIds))
  const [legendOpen, setLegendOpen] = useState(false)
  const [legendRendered, setLegendRendered] = useState(false)
  const [legendHintDone, setLegendHintDone] = useState(false)
  /** the info about the project, from the button at the top right of the start view */
  const [aboutOpen, setAboutOpen] = useState(RETURNING_TO_INFO)
  const [selected, setSelected] = useState<FeatureSummary | null>(null)
  const [selectedZone, setSelectedZone] = useState<string | null>(null)
  const [holding, setHolding] = useState(false)
  /** Grätzl-Ideen inside an area: the switch at the top centre shows the icons or the scanned plans */
  const [ideasView, setIdeasView] = useState<'icons' | 'plans'>('icons')
  const [holdHintDone, setHoldHintDone] = useState(false)
  const [hintLeaving, setHintLeaving] = useState(false)
  const [tourStep, setTourStep] = useState<number | null>(null)
  const [ideaStep, setIdeaStep] = useState<number | null>(null)
  const [ideaTourCompleted, setIdeaTourCompleted] = useState(false)
  const ideaFocus = ideaStep === null ? null : ideasSteps[ideaStep]?.focus ?? null
  const [tourInsets, setTourInsets] = useState<TourInsets | null>(null)
  const [cardLeft, setCardLeft] = useState<number | null>(null)
  const [treeStep, setTreeStep] = useState<number | null>(null)
  const [garageStep, setGarageStep] = useState<number | null>(null)
  const [garageView, setGarageView] = useState<GarageView>('bestand')
  /** garages: the card steps aside while the camera travels to the next station, and comes back once it is there */
  const [cardWaiting, setCardWaiting] = useState(false)
  const [treesView, setTreesView] = useState<TreesView>('neu')
  const holdPlansRef = useRef<(active: boolean) => void>(() => {})
  const [traffic, setTraffic] = useState<TrafficMode>('bestand')
  const [appMode, setAppMode] = useState<AppMode>('ideas')
  const appModeRef = useRef<AppMode>('ideas')
  appModeRef.current = appMode
  const [detailClosing, setDetailClosing] = useState(false)
  const [isZoneFocused, setIsZoneFocused] = useState(false)
  const [isAreaView, setIsAreaView] = useState(false)
  const [errors, setErrors] = useState<Set<string>>(new Set())
  const [countsBySource, setCountsBySource] = useState<Record<string, Partial<Record<CategoryId, number>>>>({})
  const categoryCounts = useMemo(() => {
    const totals: Partial<Record<CategoryId, number>> = {}
    for (const counts of Object.values(countsBySource)) {
      for (const category of categories) totals[category.id] = (totals[category.id] ?? 0) + (counts[category.id] ?? 0)
    }
    return totals
  }, [countsBySource])
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [audioMode, setAudioMode] = useState<AudioMode>('overview')
  const [introOpen, setIntroOpen] = useState(!RETURNING_TO_INFO)
  const [introLeaving, setIntroLeaving] = useState(false)
  const visibleRef = useRef(visible)
  visibleRef.current = visible
  useEffect(() => { if (legendOpen) setLegendRendered(true) }, [legendOpen])

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [],
  )

  const ensureAudioRuntime = useCallback(() => {
    const existing = audioRuntimeRef.current
    if (existing) return existing
    const AudioContextConstructor = window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const context = new AudioContextConstructor()
    const master = context.createGain()
    master.gain.value = RETURNING_TO_INFO ? 0.42 : 0
    master.connect(context.destination)
    const runtime: AudioRuntime = { context, master, ambient: null, mode: null }
    audioRuntimeRef.current = runtime
    return runtime
  }, [])

  const stopAmbient = useCallback(() => {
    const runtime = audioRuntimeRef.current
    if (!runtime) return
    runtime.ambient?.stop()
    runtime.ambient = null
    runtime.mode = null
  }, [])

  const startAmbient = useCallback(async (mode: AudioMode) => {
    const runtime = ensureAudioRuntime()
    await runtime.context.resume()
    if (runtime.mode === mode && runtime.ambient) return runtime
    runtime.ambient?.stop()
    runtime.ambient = mode === 'park' ? createParkAmbient(runtime)
      : mode === 'ideas-map' ? createParkAmbient(runtime, false)
      : mode === 'ideas-finished' ? createOverviewAmbient(runtime, 0.8)
      : mode === 'workshop' ? createWorkshopAmbient(runtime)
      : mode === 'cinema' ? createCinemaAmbient(runtime)
      : mode === 'traffic-busy' ? createTrafficAmbient(runtime, 'busy')
        : mode === 'traffic-calm' ? createTrafficAmbient(runtime, 'calm')
          : mode === 'traffic-quiet' ? createTrafficAmbient(runtime, 'quiet')
            : createOverviewAmbient(runtime)
    runtime.mode = mode
    return runtime
  }, [ensureAudioRuntime])

  const setAudioScene = useCallback((mode: AudioMode, withZoomSound = false) => {
    setAudioMode(mode)
    if (!audioEnabled) return
    void startAmbient(mode).then((runtime) => {
      if (withZoomSound) playZoomSound(runtime)
    })
  }, [audioEnabled, startAmbient])

  /** zoom into an area: a rising sweep; back to the start view: a click and a falling sweep */
  const playAreaZoom = useCallback((direction: 'in' | 'out') => {
    if (!audioEnabled) return
    void startAmbient(direction === 'in' ? ideaTourCompleted ? 'ideas-finished' : 'ideas-map' : 'overview').then((runtime) => {
      if (direction === 'out') playModalClickSound(runtime)
      playZoomSound(runtime, direction, direction === 'out' ? 0.07 : 0)
    })
  }, [audioEnabled, ideaTourCompleted, startAmbient])

  const playModalClick = useCallback(() => {
    if (!audioEnabled) return
    const ideasMap = appMode === 'ideas' && (isAreaView || isZoneFocused || ideaFocus === 'plans')
    void startAmbient(ideasMap ? ideaTourCompleted && ideaStep === null ? 'ideas-finished' : 'ideas-map' : 'overview').then(playModalClickSound)
  }, [audioEnabled, startAmbient, appMode, isAreaView, isZoneFocused, ideaFocus, ideaStep, ideaTourCompleted])

  const playMenuClick = useCallback((event: React.MouseEvent<HTMLElement>) => {
    const target = event.target
    if (!(target instanceof Element)) return
    const control = target.closest('button, input[type="checkbox"], input[type="radio"]')
    if (!control || control.matches('.intro-button, .iso-pin, .iso-area, .iso-cluster')) return
    if (!audioEnabled && !control.matches('.audio-trigger')) return
    const runtime = audioRuntimeRef.current ?? (control.matches('.audio-trigger') ? ensureAudioRuntime() : null)
    if (!runtime) return
    if (runtime.context.state === 'running') playMenuClickSound(runtime)
    else void runtime.context.resume().then(() => playMenuClickSound(runtime)).catch(() => {})
  }, [audioEnabled, ensureAudioRuntime])

  const openDetail = useCallback((summary: FeatureSummary) => {
    if (detailCloseTimerRef.current !== null) {
      window.clearTimeout(detailCloseTimerRef.current)
      detailCloseTimerRef.current = null
    }
    setDetailClosing(false)
    setLegendOpen(false)
    setSelectedZone(null)
    setSelected(summary)
  }, [])

  const closeDetail = useCallback(() => {
    if (detailCloseTimerRef.current !== null) return
    setDetailClosing(true)
    detailCloseTimerRef.current = window.setTimeout(() => {
      setSelected(null)
      setSelectedZone(null)
      setDetailClosing(false)
      detailCloseTimerRef.current = null
    }, 260)
  }, [])

  // Prepare the city ambience silently so it can fade in with the first camera flight.
  useEffect(() => {
    if (!introOpen) return
    try {
      const runtime = ensureAudioRuntime()
      if (!runtime.ambient) {
        runtime.ambient = createOverviewAmbient(runtime)
        runtime.mode = 'overview'
      }
      void runtime.context.resume().then(() => {
        if (runtime.context.state === 'running') setAudioEnabled(true)
      }).catch(() => {})
    } catch { /* audio is unavailable on this device */ }
  }, [introOpen, ensureAudioRuntime])

  const startIntroSoundRef = useRef(() => {})
  startIntroSoundRef.current = () => {
    try {
      const runtime = ensureAudioRuntime()
      if (!runtime.ambient) {
        runtime.ambient = createOverviewAmbient(runtime)
        runtime.mode = 'overview'
      }
      void runtime.context.resume().catch(() => setAudioEnabled(false))
      const { gain } = runtime.master
      const now = runtime.context.currentTime
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(0, now)
      gain.linearRampToValueAtTime(0.42, now + 5.1)
      setAudioMode('overview')
      setAudioEnabled(true)
    } catch { /* audio is unavailable on this device */ }
  }
  // When returning directly to the map from a legal page, start the ambience there.
  const audioAutoStarted = useRef(false)
  useEffect(() => {
    if (!uiVisible || introOpen || audioAutoStarted.current) return
    audioAutoStarted.current = true
    setAudioEnabled(true)
    setAudioMode('overview')
    void startAmbient('overview').catch(() => setAudioEnabled(false))
  }, [uiVisible, introOpen, startAmbient])

  // traffic tour: loud for Bestand, the start-menu ambience for Supergrätzl
  // trees: Supergrätzl sounds like a park (birds, leaves); garages: Supergrätzl calmer than today;
  // Grätzl-Ideen: a park without bird calls on the map, voices at the workshop, outdoor cinema at the church
  useEffect(() => {
    if (!uiVisible || introOpen) return
    if (appMode === 'ideas') {
      setAudioScene(ideaFocus === 'workshop' ? 'workshop' : ideaFocus === 'cinema' ? 'cinema' : ideaTourCompleted && ideaStep === null ? 'ideas-finished' : isAreaView || isZoneFocused || ideaFocus === 'plans' ? 'ideas-map' : 'overview')
    } else if (appMode === 'traffic') {
      setAudioScene(traffic === 'bestand' ? 'traffic-busy' : 'overview')
    } else if (appMode === 'trees') {
      setAudioScene(treesView === 'neu' ? 'park' : 'overview')
    } else {
      const today = garageStep !== null ? garageSteps[garageStep].stage === 'start' : garageView === 'bestand'
      setAudioScene(today ? 'overview' : 'traffic-calm')
    }
  }, [appMode, ideaFocus, ideaStep, ideaTourCompleted, traffic, tourStep, treesView, garageStep, garageView, isAreaView, isZoneFocused, uiVisible, introOpen, setAudioScene])

  const toggleAudio = useCallback(() => {
    if (audioEnabled) {
      stopAmbient()
      setAudioEnabled(false)
      return
    }
    const mode = audioMode
    setAudioEnabled(true)
    void startAmbient(mode)
  }, [audioEnabled, audioMode, startAmbient, stopAmbient])

  /** Press and hold on the map: the scanned plans show while held (icons step aside) */
  const holdPlans = useCallback((active: boolean) => {
    // only the ideas mode peeks at the scans; trees and traffic keep their own picture
    if (appModeRef.current !== 'ideas') return
    setHolding(active)
    if (active) setHoldHintDone(true)
  }, [])
  holdPlansRef.current = holdPlans

  // The hint fades after a few seconds or when the map is touched.
  useEffect(() => {
    if (!isAreaView || appMode !== 'ideas' || holdHintDone) return
    const timer = window.setTimeout(() => setHintLeaving(true), 7000)
    return () => window.clearTimeout(timer)
  }, [isAreaView, appMode, holdHintDone])
  useEffect(() => {
    if (!hintLeaving) return
    const timer = window.setTimeout(() => { setHoldHintDone(true); setHintLeaving(false) }, 300)
    return () => window.clearTimeout(timer)
  }, [hintLeaving])
  useEffect(() => {
    if (!isAreaView || appMode !== 'ideas' || holdHintDone) return
    const dismiss = () => setHintLeaving(true)
    window.addEventListener('pointerdown', dismiss, true)
    return () => window.removeEventListener('pointerdown', dismiss, true)
  }, [isAreaView, appMode, holdHintDone])

  // Grätzl-Ideen: the pedestrian zones of the new concept, once you are inside an area (not at the start view)
  useEffect(() => {
    // The measures step has its own animated green zones; the idea examples return to the quiet base map.
    isoRef.current?.setBasePedestrianZones(appMode === 'ideas' && isAreaView && (ideaFocus === null ? (ideasView === 'plans') === holding : ideaFocus === 'plans' ? ideasView === 'icons' : ideaFocus === 'cinema'))
  }, [appMode, isAreaView, holding, ideasView, ideaFocus])

  // the plans show while held, or as long as the switch says so; leaving the area goes back to the icons
  const inArea = isAreaView || isZoneFocused
  useEffect(() => { isoRef.current?.setWorkshopTableVisible(appMode === 'ideas' && ideaFocus === 'workshop') }, [appMode, ideaFocus])
  useEffect(() => { if ((!inArea && ideaFocus !== 'plans') || appMode !== 'ideas') setIdeasView('icons') }, [inArea, appMode, ideaFocus])
  useEffect(() => {
    if (appMode !== 'ideas' || ideaFocus !== 'plans') return
    setIdeasView('icons')
    const timer = window.setTimeout(() => setIdeasView('plans'), 1600)
    return () => window.clearTimeout(timer)
  }, [appMode, ideaFocus])
  useEffect(() => {
    const iso = isoRef.current
    if (!iso || appMode !== 'ideas') return
    // holding shows the other view for a moment: the plans over the icons, or the icons over the plans
    const plans = (ideaFocus === null && (ideasView === 'plans') !== holding) || (ideaFocus === 'plans' && ideasView === 'plans')
    iso.setPlansVisible(plans)
    iso.setPinsHidden(ideaFocus === 'workshop' || ideaFocus === 'cinema' || plans)
  }, [appMode, holding, ideasView, ideaFocus])

  useEffect(() => {
    const iso = isoRef.current
    if (!iso || appMode !== 'ideas') return
    if (ideaStep === null) {
      iso.setTrafficMode(null)
      iso.setTreesView(false)
      iso.setGarageStage(null)
      iso.setFreeView(false)
      return
    }
    iso.setFreeView(true, ideaFocus === 'plans')
    if (ideaFocus === 'workshop') {
      iso.setGarageStage(null)
      iso.setTreesView(false)
      iso.setPedestrianZones(false)
      iso.setTrafficMode(null)
    } else {
      iso.setTrafficMode(null)
      iso.setTreesView(false)
      iso.setGarageStage(null)
    }
  }, [appMode, ideaStep, ideaFocus])

  /** Guided tour: Bestand first, then Neu; the concept follows the step */
  const goTour = useCallback((step: number) => {
    const { concept, pedestrians, parkExtension } = tourSteps[step]
    const iso = isoRef.current
    iso?.setParkExtensionHighlighted(Boolean(parkExtension), true)
    const currentMode = tourStep !== null && tourSteps[tourStep].parkExtension ? null : traffic
    const nextMode = parkExtension ? null : concept
    if (nextMode !== currentMode) {
      iso?.setPedestrianZones(pedestrians)
      iso?.setTrafficMode(nextMode, !parkExtension)
    } else iso?.setPedestrianZones(pedestrians, true)
    setTraffic(concept)
    setTourStep(step)
  }, [traffic, tourStep])
  const closeTour = useCallback(() => {
    isoRef.current?.setParkExtensionHighlighted(false)
    if (tourStep !== null && tourSteps[tourStep].parkExtension) isoRef.current?.setTrafficMode(traffic)
    isoRef.current?.setPedestrianZones(true, true)
    setTourStep(null)
  }, [tourStep, traffic])
  const skipTour = useCallback(() => {
    isoRef.current?.setParkExtensionHighlighted(false)
    isoRef.current?.setTrafficMode('neu')
    isoRef.current?.setPedestrianZones(true)
    setTraffic('neu')
    setTourStep(null)
  }, [])

  /** Tree tour: Aktuell, then Neu, then the cooler street; the view follows the step */
  const goTreeStep = useCallback((step: number) => {
    setTreesView(treeSteps[step].view)
    setTreeStep(step)
  }, [])
  const closeTreeTour = useCallback(() => setTreeStep(null), [])
  const skipTreeTour = useCallback(() => { setTreesView('neu'); setTreeStep(null) }, [])
  const chooseTreesView = useCallback((view: TreesView) => {
    if (treeStep !== null) { goTreeStep(firstTreeStepOf(view)); return }
    setTreesView(view)
  }, [goTreeStep, treeStep])

  // the summer comparison uses the same moving street effect for heat and cooling
  useEffect(() => {
    const iso = isoRef.current
    if (!iso || appMode !== 'trees') return
    iso.setTreesView(treesView === 'neu')
    iso.setTemperatureZone(treesView === 'aktuell' ? 'heat' : treeStep === null || treeSteps[treeStep].cool ? 'cool' : null)
  }, [appMode, treesView, treeStep])

  /** Garagen-Initiative: Bahnhof, Garage, Sharing, Ladezonen. Opening the tour again replays it from the parked streets. */
  const goGarageStep = useCallback((step: number) => {
    if (garageStep === null) isoRef.current?.setGarageStage('start', false)
    setGarageStep(step)
  }, [garageStep])
  const closeGarageTour = useCallback(() => { setGarageView('neu'); setGarageStep(null) }, [])
  const skipGarageTour = closeGarageTour
  /** Bestand: the cars parked on the streets; Neu: all measures at once (the cars glide over) */
  const chooseGarageView = useCallback((view: GarageView) => {
    setGarageStep(null)
    setGarageView(view)
  }, [])

  // the garage scene follows the step; with the tour closed it shows Bestand or Neu
  useEffect(() => {
    const iso = isoRef.current
    if (!iso || appMode !== 'garages') return
    iso.setGarageStage(garageStep !== null ? garageSteps[garageStep].stage : garageView === 'neu' ? 'all' : 'start', garageStep !== null)
  }, [appMode, garageStep, garageView])

  const chooseTraffic = useCallback((mode: TrafficMode) => {
    if (tourStep !== null) { goTour(firstStepOf(mode)); return }
    if (mode !== traffic) {
      isoRef.current?.setPedestrianZones(true)
      isoRef.current?.setTrafficMode(mode, true)
    }
    setTraffic(mode)
  }, [goTour, tourStep, traffic])

  const closeIdeaTour = useCallback(() => {
    setIdeaStep(null)
    setIdeasView('icons')
    const iso = isoRef.current
    iso?.setPlansVisible(false)
    iso?.setTrafficMode(null)
    iso?.setTreesView(false)
    iso?.setGarageStage(null)
    iso?.setFreeView(false)
    iso?.setPinsHidden(false)
  }, [])

  const finishIdeaTour = useCallback(() => {
    setIdeaTourCompleted(true)
    closeIdeaTour()
    const iso = isoRef.current
    if (!iso) return
    const view = iso.trafficView(IDEAS_EXPLORE_FOCUS, { top: 64, bottom: 64, left: 8, right: 8 })
    void iso.flyToExploreView(view, 1100)
  }, [closeIdeaTour])

  const startIdeaTour = useCallback(() => {
    setIdeaTourCompleted(false)
    setIdeaStep(0)
    setLegendHintDone(false)
    setCardLeft(null)
    setIdeasView('icons')
    isoRef.current?.openIdeas()
  }, [])

  const returnToOverview = useCallback(() => {
    closeIdeaTour()
    zoneFocusedRef.current = false
    setIsZoneFocused(false)
    closeDetail()
    setAudioScene('overview')
    const iso = isoRef.current
    if (iso) void iso.flyToOverview(1050)
  }, [closeDetail, closeIdeaTour, setAudioScene])

  const restartGuidedTour = useCallback((mode: Exclude<AppMode, 'ideas'>) => {
    const iso = isoRef.current
    if (mode === 'traffic') {
      iso?.setParkExtensionHighlighted(false)
      iso?.setTrafficMode('bestand', true)
      iso?.setPedestrianZones(false, true)
      setTraffic('bestand')
      setTourStep(0)
    } else if (mode === 'trees') {
      setTreesView('aktuell')
      setTreeStep(0)
    } else {
      iso?.setGarageStage('start', false)
      setGarageView('bestand')
      setGarageStep(0)
    }
  }, [])

  /** Grätzl ideas (icons / scans), the traffic concept, the new trees or the garages; all but the ideas start from above */
  const chooseAppMode = useCallback((next: AppMode, startIdeas = true) => {
    const iso = isoRef.current
    if (!iso) return
    if (next === appMode) {
      if (next === 'ideas') startIdeaTour()
      else restartGuidedTour(next)
      return
    }
    // leave the current mode
    setIdeaStep(null)
    setTourStep(null)
    setTreeStep(null)
    setGarageStep(null)
    iso.setParkExtensionHighlighted(false)
    iso.setTrafficMode(null)
    iso.setTreesView(false)
    iso.setTemperatureZone(null)
    iso.setGarageStage(null)
    iso.setCalmHouses(next === 'traffic' || next === 'garages')
    setAppMode(next)
    if (next === 'ideas') {
      iso.setFreeView(false)
      iso.setPlansVisible(false)
      iso.setPinsHidden(false)
      if (startIdeas) startIdeaTour()
      else returnToOverview()
      return
    }
    closeDetail()
    setLegendOpen(false)
    iso.setPlansVisible(false)
    iso.setPinsHidden(true)
    iso.setFreeView(true)
    restartGuidedTour(next)
  }, [appMode, closeDetail, restartGuidedTour, returnToOverview, startIdeaTour])

  const completeChapter = useCallback((mode: Exclude<AppMode, 'ideas'>) => {
    if (mode === 'traffic') closeTour()
    else if (mode === 'garages') closeGarageTour()
    else closeTreeTour()
  }, [closeTour, closeGarageTour, closeTreeTour])

  useEffect(() => {
    const iso = isoRef.current
    if (!iso || appMode !== 'ideas' || ideaStep === null) return
    const place = ideaFocus === 'workshop' ? WORKSHOP_POINT
      : ideaFocus === 'cinema' ? iso.ideaSpotlightPoint('cinema') ?? { x: cinemaPoint.x, north: -cinemaPoint.z } : null
    const focus = ideaFocus === 'planning' ? PARK_FOCUS
      : place ? { x: place.x, y: place.north, width: ideaFocus === 'cinema' ? 60 : 38, height: ideaFocus === 'cinema' ? 60 : 38 }
        : window.innerWidth <= 720 ? IDEAS_PLANS_MOBILE_FOCUS : IDEAS_PLANS_FOCUS
    const beside = ideaFocus !== 'plans' && tourInsets?.sideWidth ? { width: tourInsets.sideWidth, gap: 28 } : undefined
    const view = iso.trafficView(focus, { left: 8, right: 8, bottom: tourInsets?.bottom }, beside)
    setCardLeft(view.cardLeft ?? null)
    void iso.flyTo(view, 1000)
  }, [appMode, ideaStep, ideaFocus, tourInsets])

  // the camera follows the tour: whole Grätzl or the park area, kept clear of the card
  useEffect(() => {
    const iso = isoRef.current
    if (appMode === 'ideas' || !iso) return
    // at the Bahnhof and the garage the camera goes straight to the close view, in one move, while the cars arrive
    const garageStage = appMode === 'garages' && garageStep !== null ? garageSteps[garageStep].stage : null
    const closeUp = garageStage === 'station' || garageStage === 'garage'
    const cardOpen = appMode === 'traffic' ? tourStep !== null : appMode === 'trees' ? treeStep !== null : garageStep !== null
    const focus = appMode === 'traffic' && tourStep !== null && tourSteps[tourStep].focus === 'parkExtension' ? PARK_EXTENSION_FOCUS
      : appMode === 'traffic' && tourStep !== null && tourSteps[tourStep].focus === 'park' ? PARK_FOCUS
      : appMode === 'trees' && treeStep !== null && treeSteps[treeStep].cool ? iso.coolFocus()
        // trees: Aktuell close on the park, Neu a bit wider (the new trees, not the whole Grätzl)
        : appMode === 'trees' && treeStep === 0 ? window.innerWidth > 720 ? TREES_PARK_DESKTOP_FOCUS : TREES_PARK_FOCUS
        : appMode === 'trees' && treeStep === 1 ? PARK_FOCUS
        : appMode === 'garages' ? iso.garageFocus(garageStep === null ? 'all' : garageSteps[garageStep].stage, closeUp) : undefined
    // the parked-up Badgasse sits in the middle of the screen (seen straight from above, not leaning), the card stays at the right edge
    // (only where the card at the right edge leaves the middle free; on narrower screens it stands beside the street as usual)
    const streetCentred = appMode === 'garages' && garageStep !== null && garageSteps[garageStep].stage === 'start'
      && !!tourInsets?.sideWidth && window.innerWidth - 24 - tourInsets.sideWidth > window.innerWidth / 2 + 90
    const beside = cardOpen && tourInsets?.sideWidth && !streetCentred ? { width: tourInsets.sideWidth, gap: 28 } : undefined
    const wholeGraetzl = appMode === 'traffic' && (!focus || tourSteps[tourStep ?? 0]?.focus === 'all')
    const insets = wholeGraetzl
      ? { top: window.innerWidth > 720 ? 88 : 92, bottom: (tourInsets?.bottom ?? (window.innerWidth > 720 ? 16 : 64)) + (window.innerWidth > 720 ? 72 : 24), left: 20, right: 20 }
      : cardOpen ? { left: 8, right: 8, bottom: tourInsets?.bottom } : {}
    const view = iso.trafficView(focus, insets, beside)
    setCardLeft(view.cardLeft ?? null)
    const travelling = appMode === 'garages' && garageStep !== null && garageStep > 0
    setCardWaiting(travelling)
    let cancelled = false
    const duration = closeUp ? 2400 : garageStage === 'sharing' || garageStage === 'loading' ? 1430 : 1000
    void iso.flyTo(view, duration).then(() => { if (!cancelled) setCardWaiting(false) })
    return () => { cancelled = true }
  }, [appMode, tourStep, tourInsets, treeStep, garageStep])

  // 3D engine: clicks on pins, routes and areas (kept current every render, the scene calls through the ref)
  isoHandlersRef.current = {
    click: (feature: IsoFeature) => {
      const iso = isoRef.current
      if (!iso) return
      if (!featureHasDetail(feature.properties)) return
      playModalClick()
      openDetail({
        layerId: feature.layer.id,
        layerLabel: feature.layer.label,
        categoryId: feature.category.id,
        featureId: featureId(feature.properties),
        properties: feature.properties,
        zoneName: feature.zoneName,
      })
    },
    zone: (name) => {
      playAreaZoom('in')
      if (detailCloseTimerRef.current !== null) {
        window.clearTimeout(detailCloseTimerRef.current)
        detailCloseTimerRef.current = null
      }
      setDetailClosing(false)
      setLegendOpen(false)
      setSelected(null)
      setSelectedZone(null)
    },
    background: () => {
      if (zoneFocusedRef.current) returnToOverview()
    },
  }

  // 3D engine (three.js): build the city, load every data layer behind the intro, then allow the start
  useEffect(() => {
    if (!mapElementRef.current || isoRef.current) return
    const iso = new IsoMap(mapElementRef.current, {
      onFeatureClick: (feature) => isoHandlersRef.current.click(feature),
      onZoneClick: (name) => isoHandlersRef.current.zone(name),
      onBackgroundClick: () => isoHandlersRef.current.background(),
      onHoldPlans: (active) => holdPlansRef.current(active),
      onAreaViewChange: (inArea) => {
        setIsAreaView(inArea)
      },
      // the drifting clouds fade away as soon as you zoom in
      onZoom: (zoom) => {
        skyRef.current?.style.setProperty('--sky-zoom', String(Math.max(0, Math.min(1, (17.3 - zoom) / 1.1))))
        positionThemeChoices(isoRef.current, themeChoicesRef.current, mapStageRef.current)
        positionIdeaSpotlight(isoRef.current, mapStageRef.current)
      },
    })
    // start screen: Lichtental is not highlighted yet, it looks like the rest of the city
    if (INTRO_THEME === 'poster' && introOpen) iso.setGraetzlHighlighted(false)
    isoRef.current = iso
    let cancelled = false
    if (!introOpen) void iso.ready.then(() => {
      if (cancelled) return
      iso.jumpTo(iso.startView())
      iso.setGraetzlHighlighted(true)
      iso.setRevealed(true)
      iso.setInteractive(true)
      setUiVisible(true)
    })
    void (async () => {
      await iso.ready
      await Promise.allSettled(mapSources.map(async (source) => {
        try {
          const response = await fetch(source.url, { signal: AbortSignal.timeout(12_000) })
          if (!response.ok) throw new Error(`${source.id}: ${response.status}`)
          const geojson = toWgs84(await response.json())
          if (cancelled) return
          const sourceLayers = mapLayers.filter((layer) => layer.sourceId === source.id)
          const featuresByLayer = new Map<string, GeoJsonFeatureCollection['features']>(
            sourceLayers.map((layer) => [layer.id, []]),
          )
          for (const feature of geojson.features) {
            const layerId = layerIdForFeature(source.id, feature.properties ?? {})
            const features = featuresByLayer.get(layerId)
            if (!features) throw new Error(`Kein Kartenlayer für ${source.id}: ${layerId}`)
            features.push(feature)
          }
          for (const layer of sourceLayers) {
            const category = categoryById.get(layer.categoryId)!
            iso.addLayer(layer, category, { type: 'FeatureCollection', features: featuresByLayer.get(layer.id)! }, visibleRef.current.has(layer.categoryId))
          }
          const sourceCounts: Partial<Record<CategoryId, number>> = {}
          for (const layer of sourceLayers) sourceCounts[layer.categoryId] = (sourceCounts[layer.categoryId] ?? 0) + featuresByLayer.get(layer.id)!.length
          setCountsBySource((current) => ({ ...current, [source.id]: sourceCounts }))
        } catch (error) {
          console.error(`Kartendaten konnten nicht geladen werden: ${source.id}`, error)
          if (!cancelled) setErrors((current) => new Set(current).add(source.id))
        }
      }))
      if (cancelled) return
      setMapWarm(true)
    })()
    return () => {
      cancelled = true
      iso.dispose()
      isoRef.current = null
    }
  }, [categoryById])

  useEffect(() => {
    const iso = isoRef.current
    if (iso) categories.forEach((category) => iso.setCategoryVisible(category.id, visible.has(category.id)))
  }, [visible])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (aboutOpen) return
      if (selected || selectedZone) closeDetail()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [closeDetail, selected, selectedZone, aboutOpen])

  useEffect(() => {
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node
      if ((selected || selectedZone) && !detailPanelRef.current?.contains(target) && !(target instanceof Element && target.closest('.plan-lightbox'))) closeDetail()
    }
    window.addEventListener('pointerdown', closeOnOutsidePointer, true)
    return () => window.removeEventListener('pointerdown', closeOnOutsidePointer, true)
  }, [closeDetail, selected, selectedZone])

  useEffect(() => () => {
    const runtime = audioRuntimeRef.current
    if (detailCloseTimerRef.current !== null) window.clearTimeout(detailCloseTimerRef.current)
    if (!runtime) return
    runtime.ambient?.stop()
    void runtime.context.close()
    audioRuntimeRef.current = null
  }, [])

  const enterMap = useCallback((categoryIds: CategoryId[] | null) => {
    if (categoryIds) setVisible(new Set(categoryIds))
    startIntroSoundRef.current()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const iso = isoRef.current
      if (iso) {
        iso.jumpTo(iso.startView())
        revealIso()
      }
      setIntroOpen(false)
    } else setIntroLeaving(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 3D engine: markers, UI and interaction only after the intro flight
  const revealIso = useCallback(() => {
    setUiVisible(true)
    isoRef.current?.setRevealed(true)
    isoRef.current?.setInteractive(true)
  }, [])

  // Build the cloud mask ahead of time so the click can start the animation without a hitch.
  useEffect(() => {
    if (!introOpen || introDrawRef.current) return
    const canvas = introCloudRef.current
    if (canvas && canvas.clientWidth > 0) introDrawRef.current = createIntroCloudReveal(canvas)
  }, [introOpen, mapWarm])

  useEffect(() => {
    if (!introLeaving) return
    const flyIso = isoRef.current
    let restrictTimer: number | undefined
    if (flyIso) restrictTimer = window.setTimeout(revealIso, 7800)
    const canvas = introCloudRef.current
    if (!canvas) {
      setIntroOpen(false)
      return
    }

    const draw = introDrawRef.current ?? createIntroCloudReveal(canvas)
    const reveal = { progress: 0 }
    draw(0)
    const overlay = canvas.parentElement
    if (!overlay) {
      setIntroOpen(false)
      return
    }
    const panel = overlay.querySelector('.intro-panel')
    const sky = overlay.querySelectorAll('.intro-scenery, .sketch-sky, .poster-art')
    const partSelector = INTRO_THEME === 'poster'
      ? '.poster-brand, .poster-statement, .poster-story, .intro-button'
      : 'h1, .sketch-unicorn, .intro-photos, p, .intro-button'
    const parts = panel ? Array.from(panel.querySelectorAll(partSelector)) : []
    gsap.set(parts, { transition: 'none' })
    const timeline = gsap.timeline({ defaults: { ease: 'sine.inOut' }, onComplete: () => setIntroOpen(false) })
    if (INTRO_THEME === 'green') {
      // the green panel simply clears while the camera zooms down into the Grätzl
      timeline
        .to(parts, { opacity: 0, y: -10, duration: .22, ease: 'power1.out' }, 0)
        .call(() => {
          if (flyIso) void flyIso.flyTo(flyIso.startView(), 3000).then(revealIso)
        }, [], 0.02)
        .to(overlay, { '--veil': 0, duration: 1, ease: 'power1.inOut' }, 0.12)
      return () => { timeline.kill(); if (restrictTimer !== undefined) window.clearTimeout(restrictTimer) }
    }
    const clouds = INTRO_THEME === 'cloudy'
    const flyCamera = () => {
      if (INTRO_THEME === 'poster') {
        // Zoom from directly above first; only tilt after the Grätzl fills the view.
        flyIso?.setGraetzlHighlighted(true)
        if (flyIso) void flyIso.flyTo(flyIso.topView(), 3600).then(() => flyIso.flyTo(flyIso.startView(), 1500)).then(revealIso)
        return
      }
      if (flyIso) void flyIso.flyTo(flyIso.startView(), 2650).then(revealIso)
    }
    if (clouds) {
      // The camera dives through the clouds: they grow towards the viewer and dissolve (the nearer, the sooner),
      // a short fog thickens and clears, and the map zooms in to the Grätzl at the same time.
      const layer = (name: string) => overlay.querySelector(`.cl-${name}`)
      const origin = `${Math.round(window.innerWidth / 2)}px ${Math.round(window.innerHeight * 0.48)}px`
      const fog = overlay.querySelector('.intro-sky')
      timeline
        .to(parts, { opacity: 0, duration: .18, ease: 'power1.out' }, 0)
        .call(() => {
          // 3D map: from Vienna straight down onto the Grätzl, still from above; the tilt comes once we are there
          if (flyIso) void flyIso.flyTo(flyIso.topView(), 4000).then(() => flyIso.flyTo(flyIso.startView(), 1600)).then(revealIso)
        }, [], 0.02)
        .set([layer('near'), layer('mid'), layer('far')], { transformOrigin: origin }, 0)
        .to(layer('near'), { scale: 4.2, duration: 1.7, ease: 'power2.in' }, 0)
        .to(layer('near'), { opacity: 0, duration: .8, ease: 'power1.in' }, .8)
        .to(layer('mid'), { scale: 3, duration: 2.1, ease: 'power2.in' }, .05)
        .to(layer('mid'), { opacity: 0, duration: .9, ease: 'power1.in' }, 1.15)
        .to(layer('far'), { scale: 2.2, duration: 2.5, ease: 'power2.in' }, .1)
        .to(layer('far'), { opacity: 0, duration: 1, ease: 'power1.in' }, 1.55)
        .to(fog, { '--fog': .85, duration: .7, ease: 'sine.out' }, .25)
        .to(fog, { '--fog': 0, duration: 1.3, ease: 'sine.in' }, 1)
    } else {
      timeline
        // the type simply fades; the clouds thin out and the camera flies into the map
        .to(parts, { opacity: 0, duration: .25, ease: 'power1.out' }, 0)
        .to(sky, { opacity: 0, duration: .3, ease: 'power1.out' }, 0)
        .to(canvas, { opacity: 1, duration: .25, ease: 'power1.out' }, 0)
        .call(flyCamera, [], 0.04)
        .to(reveal, { progress: 1, duration: 2.35, onUpdate: () => draw(reveal.progress) }, 0.05)
        // once the clouds cover the map, the expensive blur is dropped unnoticed
        .call(() => overlay.classList.add('is-veil-flat'), [], 0.3)
        .to(overlay, { '--veil': 0, duration: 2.05 }, 0.35)
    }
    return () => { timeline.kill(); if (restrictTimer !== undefined) window.clearTimeout(restrictTimer) }
  }, [introLeaving, revealIso])

  const toggleCategory = (id: CategoryId) => {
    setVisible((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const detail = selected ? getDemoDetail(selected) : null
  const selectedCategory = selected ? categoryById.get(selected.categoryId) : null
  const ideaSpotlight = appMode === 'ideas' && (ideaFocus === 'workshop' || ideaFocus === 'cinema') ? ideaFocus : null
  const showOverviewBack = appMode !== 'ideas' || inArea || ideaStep !== null

  return (
    <main className={`app-shell look-${MAP_LOOK} engine-iso ${uiVisible ? '' : 'ui-pending'}`} onClickCapture={playMenuClick}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
        <filter id="sketch-line" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="sketch-soft" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="9" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <section ref={mapStageRef} className={`map-stage ${isAreaView || isZoneFocused ? 'is-area-view' : ''}`} id="map" aria-label="Interaktive 3D-Karte von Liechtenthal" data-idea-spotlight={ideaSpotlight ?? undefined} style={{ '--tour-card-bottom': `${tourInsets?.bottom ?? 0}px` } as CSSProperties}>
        <div ref={mapElementRef} className="map-canvas" inert={introOpen} />

        {!introOpen && (
          <div className="map-title" aria-hidden="true">
            <span className="map-title-script" data-text="Supergrätzl">Supergrätzl</span>
            <span className="map-title-block">Lichtental</span>
          </div>
        )}

        {uiVisible && !introOpen && appMode === 'ideas' && !inArea && (
          <div ref={themeChoicesRef} className="map-theme-choices" aria-label="Themen auf der Karte">
            <button type="button" className="map-theme-choice is-traffic" onClick={() => chooseAppMode('traffic')}>Verkehrskonzept</button>
            <button type="button" className="map-theme-choice is-garages" onClick={() => chooseAppMode('garages')}>Garagen-Initiative</button>
            <button type="button" className="map-theme-choice is-trees" onClick={() => chooseAppMode('trees')}>100 neue Bäume</button>
            <button type="button" className="map-theme-choice is-ideas" onClick={startIdeaTour}>Grätzl-Ideen</button>
          </div>
        )}

        <div ref={skyRef} className={`sky-overlay ${isZoneFocused ? 'is-hidden' : ''}`} aria-hidden="true">
          <span className="cloud cloud-one" />
          <span className="cloud cloud-two" />
          <span className="cloud cloud-three" />
        </div>

        {ideaSpotlight && <>
          {ideaSpotlight === 'workshop' ? <div className="idea-workshop-chat" role="group" aria-label="Ideen aus dem Workshop in der Reznicekgasse"><span>Könnten wir hier Bäume pflanzen?</span><span>Ich wünsche mir Platz zum Spielen.</span><span>Eine Tanzfläche wäre schön!</span><span>Und Bänke zum Zusammensitzen.</span></div>
            : <>
              <figure className="idea-cinema-photo">
                <img src={`${import.meta.env.BASE_URL}about/kino-kirchenwand.webp`} alt="Nachbarinnen und Nachbarn sehen gemeinsam einen Film an der Kirchenwand" />
                <figcaption>Kino an der Kirchenwand</figcaption>
              </figure>
              <div className="idea-spotlight-marker" role="img" aria-label="Ort des Kinoabends"><img src={markerUrl(categories.find((category) => category.id === 'culture')!)} alt="" /></div>
            </>}
        </>}

        <button className={`overview-back ${showOverviewBack ? 'is-visible' : ''}`} type="button" aria-label="Zurück zur Startansicht" onClick={() => { if (appMode === 'ideas') { playAreaZoom('out'); returnToOverview() } else chooseAppMode('ideas', false) }} inert={introOpen || !showOverviewBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 4 3 11l7 7" /><path d="M3 11h10a8 8 0 0 1 8 8" /></svg>
          <span>Zurück</span>
        </button>

        {!introOpen && appMode === 'ideas' && (inArea || ideaFocus === 'plans') && (
          <div className={`map-top ${ideaFocus === 'plans' ? 'is-plans-guide' : ''}`}>
            {(ideaStep === null || ideaFocus === 'plans') && <SegmentedControl options={[{ value: 'icons', label: 'Icons' }, { value: 'plans', label: 'Pläne' }]} value={ideasView} onChange={setIdeasView} label="Icons oder gescannte Pläne" size="sm" />}
            <button type="button" className={`tour-info ${ideaStep !== null ? 'is-on' : ''}`} aria-label="Grätzl-Ideen erklären" onClick={startIdeaTour}>?</button>
          </div>
        )}

        {!introOpen && appMode === 'ideas' && ideaStep === null && isAreaView && !holdHintDone && (
          <div className={`hold-hint ${hintLeaving ? 'is-leaving' : ''}`} role="status">
            <span>Schalte oben zwischen Icons und Originalplänen um oder klicke auf die Karte und halte gedrückt, um die Ansicht zu wechseln</span>
          </div>
        )}

        {!introOpen && (
          <MapDock
            mode={appMode}
            selectedMode={appMode === 'ideas' && !inArea ? null : appMode}
            onMode={chooseAppMode}
            onTourFinish={completeChapter}
            ideaStep={ideaStep}
            onIdeaStep={setIdeaStep}
            onIdeaFinish={finishIdeaTour}
            onIdeaClose={closeIdeaTour}
            onIdeaSkip={finishIdeaTour}
            traffic={traffic}
            onTraffic={chooseTraffic}
            tourStep={tourStep}
            onTourStep={goTour}
            onTourClose={closeTour}
            onTourSkip={skipTour}
            cardLeft={cardLeft}
            treeStep={treeStep}
            onTreeStep={goTreeStep}
            onTreeClose={closeTreeTour}
            onTreeSkip={skipTreeTour}
            treesView={treesView}
            onTreesView={chooseTreesView}
            garageStep={garageStep}
            onGarageStep={goGarageStep}
            onGarageClose={closeGarageTour}
            onGarageSkip={skipGarageTour}
            garageView={garageView}
            cardWaiting={cardWaiting}
            onGarageView={chooseGarageView}
            onTourInsets={(insets) => setTourInsets((current) => (current?.sideWidth === insets?.sideWidth && current?.bottom === insets?.bottom ? current : insets))}
          />
        )}

        <button className={`audio-trigger ${audioEnabled ? 'is-on' : ''}`} type="button" aria-label={audioEnabled ? 'Audio ausschalten' : 'Audio einschalten'} aria-pressed={audioEnabled} onClick={toggleAudio} inert={introOpen || appMode !== 'ideas' || isAreaView || isZoneFocused} style={appMode !== 'ideas' || isAreaView || isZoneFocused ? { opacity: 0, pointerEvents: 'none' } : undefined}>
          <svg className="audio-icon" viewBox="0 0 28 28" aria-hidden="true">
            <path d="M6.6 23.2c-.5-3 .2-6.3-.1-9.4" />
            <path d="M12.3 23c.3-4.4-.4-8.6.1-13.6" />
            <path d="M18.2 23.3c-.4-6.2.5-12.1-.2-18.4" />
            <path d="M24 22.8c-.2-3.4.4-6.4-.1-10.2" />
            {!audioEnabled && <path className="audio-off-slash" d="M3.5 24.5 25 3.5" />}
          </svg>
        </button>

        {!introOpen && (
          <div className="map-utility-controls">
            <button
              className="about-trigger"
              type="button"
              aria-label="Über das Supergrätzl Lichtental"
              aria-expanded={aboutOpen}
              onClick={() => setAboutOpen(true)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" /><path d="M12 11v5.5" /><circle cx="12" cy="7.6" r=".6" /></svg>
              <span>Info</span>
            </button>
            {uiVisible && appMode === 'ideas' && (isAreaView || isZoneFocused || ideaFocus === 'plans') && (
              <button className="legend-trigger" type="button" aria-label="Filter öffnen" aria-expanded={legendOpen} aria-controls="legend-panel" onClick={() => { setLegendHintDone(true); setLegendOpen(true) }}>
                <svg className="filter-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h18M6 12h12M9 17h6" /></svg>
                <span>Filter</span>
              </button>
            )}
          </div>
        )}

        {aboutOpen && <AboutPanel onClose={() => setAboutOpen(false)} />}

        {uiVisible && !introOpen && appMode === 'ideas' && (isAreaView || isZoneFocused || ideaFocus === 'plans') && <>
          {!legendHintDone && !legendOpen && ideaStep === null && <div className="legend-hint" role="status">
            <span>Hier kannst du Ideen nach Themen ein- und ausblenden. Die Zahlen zeigen die Einträge je Thema.</span>
            <button type="button" onClick={() => setLegendHintDone(true)}>OK</button>
          </div>}
        </>}

        {!introOpen && appMode === 'ideas' && !isAreaView && !isZoneFocused && (
          <a className="made-by" href="https://studiovis.at" target="_blank" rel="noopener">Design &amp; Dev: studiovis</a>
        )}

        {(legendOpen || legendRendered) && (
          <aside className={`legend-panel ${legendOpen ? '' : 'is-closing'}`} id="legend-panel" aria-label="Kartenfilter" aria-hidden={!legendOpen} inert={!legendOpen} onAnimationEnd={(event) => { if (event.target === event.currentTarget && !legendOpen) setLegendRendered(false) }}>
            <div className="legend-heading">
              <h2>Filter</h2>
              <button className="legend-close" type="button" onClick={() => setLegendOpen(false)} aria-label="Filter schließen"><svg className="legend-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
            </div>
            <div className="category-list">
              {categories.map((category) => {
                const isVisible = visible.has(category.id)
                return (
                  <label className={`category-row ${isVisible ? 'is-active' : ''}`} key={category.id}>
                    <span className="category-swatch" aria-hidden="true"><img src={category.id === 'quotes' ? quoteMarkerUrl() : markerUrl(category)} alt="" /></span>
                    <span className="category-copy">
                      <span>{category.label}</span>
                      <span className="category-count">{categoryCounts[category.id] ?? '–'}</span>
                    </span>
                    <input className="category-toggle" type="checkbox" checked={isVisible} onChange={() => toggleCategory(category.id)} aria-label={`${category.label} anzeigen`} />
                  </label>
                )
              })}
            </div>
            {errors.size > 0 && <p className="load-note">Einzelne Datenquellen sind gerade nicht erreichbar. Die übrige Karte bleibt nutzbar.</p>}
          </aside>
        )}

        {((selected && detail && selectedCategory) || selectedZone) && (
          <aside ref={detailPanelRef} className={`detail-panel ${selectedZone ? 'is-zone-panel' : ''} ${detailClosing ? 'is-closing' : ''}`} aria-label={selectedZone ? `Straßenpläne für ${selectedZone}` : `Details zu ${selected?.layerLabel}`}>
            <button className="icon-button detail-close" type="button" onClick={closeDetail} aria-label="Details schließen"><svg className="sketch-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
            {selectedZone ? (
              <h2>{selectedZone}</h2>
            ) : selected && detail && selectedCategory ? (
              <>
                <p className="detail-category">{selectedCategory.label} · {selected.layerLabel}</p>
                <h2>{detail.title}</h2>
                {detail.description && <p className="detail-description">{detail.description}</p>}
              </>
            ) : null}
          </aside>
        )}

        {introOpen && (
          <div className={`intro-overlay ${INTRO_THEME === 'illustrated' ? 'intro-illustrated' : INTRO_THEME === 'green' || INTRO_THEME === 'poster' ? '' : 'intro-classic'} intro-${INTRO_THEME} ${introLeaving ? 'is-leaving' : ''}`} style={introVeilStyle} role="dialog" aria-modal="true" aria-labelledby="intro-title" aria-describedby="intro-description">
            {INTRO_THEME === 'poster' ? <PosterBackdrop /> : INTRO_THEME === 'green' ? null : INTRO_THEME === 'cloudy' ? <IntroClouds /> : INTRO_THEME === 'classic' ? <div className="sketch-sky" aria-hidden="true"><i /><i /><i /><i /></div> : <IntroScenery />}
            <canvas ref={introCloudRef} className="intro-cloud-reveal" aria-hidden="true" />
            {INTRO_THEME === 'poster' ? <PosterIntro onEnter={() => enterMap(null)} waiting={!mapWarm} leaving={introLeaving} /> : <div className="intro-panel">
              <h1 id="intro-title"><span className="intro-small"><span className="intro-word">Entdecke</span> <span className="intro-word">das</span></span> <span className="intro-script" data-text="Supergrätzl">Supergrätzl</span> <span className="intro-big">Lichtental</span></h1>
              {INTRO_THEME === 'green' ? (
                <div className="intro-body">
                  <IntroPhotos />
                  <div className="intro-copy">
                  <p id="intro-description">{INTRO_DESCRIPTION}</p>
                  <button className="intro-button" type="button" aria-label="Supergrätzl entdecken" onClick={() => enterMap(null)} disabled={introLeaving || !mapWarm} data-wait={mapWarm ? undefined : ''} autoFocus>
                    <span>Supergrätzl entdecken</span><span aria-hidden="true">→</span>
                  </button>
                  </div>
                </div>
              ) : (
                <>
                  <IntroUnicorn />
                <p id="intro-description">{INTRO_DESCRIPTION}</p>
                <button className="intro-button" type="button" aria-label="Supergrätzl entdecken" onClick={() => enterMap(null)} disabled={introLeaving || !mapWarm} data-wait={mapWarm ? undefined : ''} autoFocus>
                  <span>Supergrätzl entdecken</span><span aria-hidden="true">→</span>
                </button>
                </>
              )}
            </div>}
          </div>
        )}
      </section>
    </main>
  )
}

export default App
