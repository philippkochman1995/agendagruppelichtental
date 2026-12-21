import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { TrafficMode } from './traffic'
import { firstStepOf, firstTreeStepOf, garageSteps, ideasSteps, tourSteps, treeSteps, type TreesView } from './trafficTour'

export type AppMode = 'ideas' | 'traffic' | 'trees' | 'garages'
type TourMode = Exclude<AppMode, 'ideas'>
export type { TreesView }

interface Option<T extends string> { value: T; label: string }

/** Segmented control (2-3 related, mutually exclusive options): the selected segment is a thumb that slides over. */
export function SegmentedControl<T extends string>({ options, value, onChange, label, size = 'md', tone }: {
  options: Option<T>[]
  /** null: nothing selected (the thumb hides) */
  value: T | null
  onChange: (value: T) => void
  label: string
  size?: 'sm' | 'md' | 'lg'
  /** optional colour mood of the selected segment, e.g. 'red' for the Bestand */
  tone?: 'red' | 'green' | 'blue'
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const root = useRef<HTMLDivElement>(null)
  const selected = options.findIndex((option) => option.value === value)
  const index = Math.max(0, selected)
  // the thumb follows the real box of the selected option, so options may be as wide as their text (phones)
  const [thumb, setThumb] = useState<{ x: number; width: number } | null>(null)
  useLayoutEffect(() => {
    const measure = () => {
      const option = refs.current[index]
      if (!option) return
      const next = { x: option.offsetLeft, width: option.offsetWidth }
      setThumb((old) => (old && old.x === next.x && old.width === next.width ? old : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (root.current) observer.observe(root.current)
    refs.current.forEach((option) => option && observer.observe(option))
    return () => observer.disconnect()
  }, [index, options.length])

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const focused = refs.current.findIndex((option) => option === document.activeElement)
    const next = ((focused >= 0 ? focused : index) + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div ref={root} className={`seg seg-${size} ${tone ? `seg-${tone}` : ''} ${selected < 0 ? 'is-empty' : ''}`} role="radiogroup" aria-label={label} onKeyDown={onKeyDown} style={{ '--n': options.length, '--i': index } as React.CSSProperties}>
      <span className={`seg-thumb ${thumb ? 'is-measured' : ''}`} aria-hidden="true" style={thumb ? ({ '--x': `${thumb.x}px`, '--w': `${thumb.width}px` } as React.CSSProperties) : undefined} />
      {options.map((option, i) => (
        <button
          key={option.value}
          ref={(element) => { refs.current[i] = element }}
          type="button"
          role="radio"
          data-value={option.value}
          aria-checked={option.value === value}
          tabIndex={i === index ? 0 : -1}
          className="seg-option"
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

const treesViewOptions: Option<TreesView>[] = [
  { value: 'aktuell', label: 'Aktuell' },
  { value: 'neu', label: 'Supergrätzl' },
]
const modeOptions: Option<AppMode>[] = [
  { value: 'traffic', label: 'Verkehr' },
  { value: 'garages', label: 'Garagen' },
  { value: 'trees', label: 'Bäume' },
  { value: 'ideas', label: 'Grätzl-Ideen' },
]
export type GarageView = 'bestand' | 'neu'
const trafficOptions: Option<TrafficMode>[] = [
  { value: 'bestand', label: 'Aktuell' },
  { value: 'neu', label: 'Supergrätzl' },
]

/** bottom: room the card takes on phones; sideWidth: width of the card standing next to the Grätzl on wide screens */
export interface TourInsets { sideWidth?: number; bottom?: number }

/**
 * Bottom centre, small: what do I look at? Grätzl-Ideen, Verkehr, Bäume or Garagen.
 * Verkehr, Bäume and Garagen each have a quiet switch at the top centre (Aktuell | Supergrätzl) and a short guided
 * tour (Weiter) in a card: at the side next to the Grätzl on wide screens, above the main switch on phones.
 */
export function MapDock({ mode, selectedMode, onMode, onTourFinish, ideaStep, onIdeaStep, onIdeaFinish, onIdeaClose, onIdeaSkip, traffic, onTraffic, tourStep, onTourStep, onTourClose, onTourSkip, onTourInsets, cardLeft, treeStep, onTreeStep, onTreeClose, onTreeSkip, treesView, onTreesView, garageStep, onGarageStep, onGarageClose, onGarageSkip, garageView, onGarageView, cardWaiting = false }: {
  mode: AppMode
  selectedMode: AppMode | null
  onMode: (mode: AppMode) => void
  onTourFinish: (mode: TourMode) => void
  ideaStep: number | null
  onIdeaStep: (step: number) => void
  onIdeaFinish: () => void
  onIdeaClose: () => void
  onIdeaSkip: () => void
  traffic: TrafficMode
  onTraffic: (mode: TrafficMode) => void
  tourStep: number | null
  onTourStep: (step: number) => void
  onTourClose: () => void
  onTourSkip: () => void
  onTourInsets: (insets: TourInsets | null) => void
  /** wide screens: where the card starts, next to the Grätzl (px from the left); null = at the right edge */
  cardLeft: number | null
  treeStep: number | null
  onTreeStep: (step: number) => void
  onTreeClose: () => void
  onTreeSkip: () => void
  treesView: TreesView
  onTreesView: (view: TreesView) => void
  garageStep: number | null
  onGarageStep: (step: number) => void
  onGarageClose: () => void
  onGarageSkip: () => void
  garageView: GarageView
  onGarageView: (view: GarageView) => void
  /** the camera is on its way: the card waits invisibly (it keeps its room) and fades in once the camera is there */
  cardWaiting?: boolean
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  const collapsedHeightRef = useRef(0)
  const touchStartY = useRef(0)
  const [sheetExpanded, setSheetExpanded] = useState(false)
  const [completedTours, setCompletedTours] = useState<Set<AppMode>>(() => new Set())
  const finishTour = (tourMode: AppMode) => {
    setCompletedTours((current) => new Set(current).add(tourMode))
    if (tourMode === 'ideas') onIdeaFinish()
    else onTourFinish(tourMode)
  }

  let card: { key: string; title: string; text: string; tone: string; nextLabel: string; next: () => void; previous: () => void; skip: () => void; canGoBack: boolean } | null = null
  if (mode === 'ideas' && ideaStep !== null) {
    const step = ideasSteps[ideaStep]
    card = {
      key: `i${ideaStep}`, title: step.title, text: step.text, tone: step.focus === 'plans' ? 'is-plans-guide-card' : '',
      nextLabel: ideaStep + 1 >= ideasSteps.length ? 'Selbst entdecken' : 'Weiter',
      next: () => (ideaStep + 1 < ideasSteps.length ? onIdeaStep(ideaStep + 1) : finishTour('ideas')),
      previous: () => onIdeaStep(ideaStep - 1), skip: onIdeaSkip, canGoBack: ideaStep > 0,
    }
  } else if (mode === 'traffic' && tourStep !== null) {
    const step = tourSteps[tourStep]
    card = {
      key: `t${tourStep}`, title: step.title, text: step.text, tone: step.parkExtension ? 'is-park-extension' : step.concept === 'bestand' ? 'is-bestand' : '',
      nextLabel: tourStep + 1 >= tourSteps.length ? 'Fertig' : 'Weiter', next: () => (tourStep + 1 < tourSteps.length ? onTourStep(tourStep + 1) : finishTour('traffic')), previous: () => onTourStep(tourStep - 1), skip: onTourSkip, canGoBack: tourStep > 0,
    }
  } else if (mode === 'trees' && treeStep !== null) {
    const step = treeSteps[treeStep]
    card = {
      key: `b${treeStep}`, title: step.title, text: step.text, tone: step.view === 'aktuell' ? 'is-bestand' : '',
      nextLabel: treeStep + 1 >= treeSteps.length ? 'Fertig' : 'Weiter', next: () => (treeStep + 1 < treeSteps.length ? onTreeStep(treeStep + 1) : finishTour('trees')), previous: () => onTreeStep(treeStep - 1), skip: onTreeSkip, canGoBack: treeStep > 0,
    }
  }
  if (mode === 'garages' && garageStep !== null) {
    const step = garageSteps[garageStep]
    const today = step.stage === 'start'
    card = {
      key: `g${garageStep}`, title: step.title, text: step.text, tone: today ? 'is-bestand' : `is-garage${step.stage === 'sharing' ? ' is-sharing' : step.stage === 'loading' ? ' is-loading' : ''}`,
      nextLabel: garageStep + 1 >= garageSteps.length ? 'Fertig' : 'Weiter', next: () => (garageStep + 1 < garageSteps.length ? onGarageStep(garageStep + 1) : finishTour('garages')), previous: () => onGarageStep(garageStep - 1), skip: onGarageSkip, canGoBack: garageStep > 0,
    }
  }
  const cardOpen = card !== null
  const cardKey = card?.key
  useEffect(() => { setSheetExpanded(false); collapsedHeightRef.current = 0 }, [cardKey])
  const closeCard = mode === 'ideas' ? onIdeaClose : mode === 'traffic' ? onTourClose : mode === 'trees' ? onTreeClose : onGarageClose
  const shownGarageView: GarageView = garageStep === null ? garageView : garageSteps[garageStep].stage === 'start' ? 'bestand' : 'neu'

  // tell the map how much room the card takes, so the Grätzl is fitted into the rest
  useEffect(() => {
    const element = cardRef.current
    if (!element || !cardOpen) { onTourInsets(null); return }
    const report = () => {
      const rect = element.getBoundingClientRect()
      if (!sheetExpanded) collapsedHeightRef.current = rect.height
      onTourInsets(window.innerWidth > 720 ? { sideWidth: Math.round(rect.width) } : { bottom: Math.round((sheetExpanded ? collapsedHeightRef.current : rect.height) + 6) })
    }
    report()
    const observer = new ResizeObserver(report)
    observer.observe(element)
    window.addEventListener('resize', report)
    return () => { observer.disconnect(); window.removeEventListener('resize', report) }
  }, [cardOpen, ideaStep, tourStep, treeStep, garageStep, mode, sheetExpanded])

  return (
    <>
      {mode === 'traffic' && (
        <div className="map-top">
          <SegmentedControl options={trafficOptions} value={traffic} onChange={onTraffic} label="Verkehrskonzept" size="sm" tone={traffic === 'bestand' ? 'red' : 'green'} />
          <button type="button" className={`tour-info ${tourStep !== null ? 'is-on' : ''}`} aria-pressed={tourStep !== null} aria-label="Verkehrskonzept erklären" onClick={() => (tourStep === null ? onTourStep(0) : onTourClose())}>?</button>
        </div>
      )}
      {mode === 'trees' && (
        <div className="map-top">
          <SegmentedControl options={treesViewOptions} value={treesView} onChange={onTreesView} label="Bäume: aktuell oder neu" size="sm" tone={treesView === 'neu' ? 'green' : 'red'} />
          <button type="button" className={`tour-info ${treeStep !== null ? 'is-on' : ''}`} aria-pressed={treeStep !== null} aria-label="Bäume erklären" onClick={() => (treeStep === null ? onTreeStep(0) : onTreeClose())}>?</button>
        </div>
      )}
      {mode === 'garages' && (
        <div className="map-top">
          <SegmentedControl options={trafficOptions} value={shownGarageView} onChange={onGarageView} label="Garagen: aktuell oder Supergrätzl" size="sm" tone={shownGarageView === 'neu' ? 'green' : 'red'} />
          <button type="button" className={`tour-info ${garageStep !== null ? 'is-on' : ''}`} aria-pressed={garageStep !== null} aria-label="Garagen-Initiative erklären" onClick={() => (garageStep === null ? onGarageStep(0) : onGarageClose())}>?</button>
        </div>
      )}
      {card && (
        <div className={`tour-card ${mode === 'ideas' ? 'is-ideas' : ''} ${card.tone} ${cardWaiting ? 'is-waiting' : ''} ${sheetExpanded ? 'is-expanded' : ''}`} ref={cardRef} style={card.tone !== 'is-plans-guide-card' && window.innerWidth > 720 && cardLeft !== null ? { left: cardLeft, right: 'auto' } : undefined} role="dialog" aria-label="Erklärung" key={card.key} onWheel={(event) => { if (event.deltaY > 0) setSheetExpanded(true) }} onTouchStart={(event) => { touchStartY.current = event.touches[0]?.clientY ?? 0 }} onTouchMove={(event) => { if (touchStartY.current - (event.touches[0]?.clientY ?? touchStartY.current) > 12) setSheetExpanded(true) }}>
          <div className="tour-sheet-header"><button type="button" className="tour-close" onClick={closeCard} aria-label="Erklärung schließen">×</button></div>
          <div className="tour-content" onScroll={(event) => { if (event.currentTarget.scrollTop > 0) setSheetExpanded(true) }}>
            <div className="tour-text">
              <strong>{card.title}</strong>
              <p>{card.text}</p>
            </div>
            <div className="tour-actions">
              {card.canGoBack && <button type="button" className="tour-back" onClick={card.previous} aria-label="Vorheriger Schritt"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M26 16.3c-6.8-.4-13.2-.3-20 .1m.4 0c2-2.1 4.1-4.1 6.2-6.3M6.4 16.4c2.2 1.8 4.3 3.9 6.4 5.9" /></svg></button>}
              {completedTours.has(mode) && <button type="button" className="tour-skip" onClick={card.skip}>Überspringen</button>}
              <button type="button" className="tour-next" onClick={card.next}>{card.nextLabel}</button>
            </div>
          </div>
        </div>
      )}
      <div className="map-dock">
        <SegmentedControl options={modeOptions} value={selectedMode} onChange={onMode} label="Kartenthema" size="lg" />
      </div>
    </>
  )
}
