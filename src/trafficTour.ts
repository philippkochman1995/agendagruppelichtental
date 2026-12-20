import type { TrafficMode } from './traffic'

/**
 * Guided tour through the traffic concept: current situation, traffic loops, park extension, pedestrian zones.
 * Texts follow the project documents (Forderungen Website, Supergrätzl-Infobroschüre der Stadt Wien).
 */
export interface TourStep {
  concept: TrafficMode
  title: string
  text: string
  /** whole Grätzl, the existing park extension, or the lanes around the park */
  focus: 'all' | 'parkExtension' | 'park'
  /** show the pedestrian zones of the new concept in this step */
  pedestrians: boolean
  /** highlight the existing interruption of Lichtentaler Gasse */
  parkExtension?: boolean
}

/** The park and the lanes around it, from Reznicekgasse to Fechtergasse and Salzergasse to Althanstraße (metres east / north of the Grätzl centre) */
export const PARK_FOCUS = { x: 8, y: -5, width: 260, height: 270 }
export const PARK_EXTENSION_FOCUS = { x: -7, y: 13, width: 115, height: 105 }

export const tourSteps: TourStep[] = [
  {
    concept: 'bestand',
    title: 'Aktuell',
    text: 'Heute nehmen Fahrbahnen und parkende Autos viel Platz ein. Mit unserem Verkehrskonzept schaffen wir mehr Raum für mehr Lebensqualität.',
    focus: 'all',
    pedestrians: false,
  },
  {
    concept: 'neu',
    title: 'Neu: Verkehr in Schlaufen',
    text: 'Einbahn-Schlaufen (blau) führen von den Hauptstraßen hinein und wieder hinaus: keine Abkürzungen, weniger Autos, Ziele im Grätzl bleiben erreichbar.',
    focus: 'all',
    pedestrians: false,
  },
  {
    concept: 'bestand',
    title: 'Bereits umgesetzt: Parkerweiterung',
    text: 'Die Durchfahrt durch das Grätzl ist nicht vorgesehen. Durch unsere Initiative wurde ein Teil der Lichtentaler Gasse zur Parkerweiterung. Dadurch wurde eine Durchzugsstraße im Grätzl unterbrochen.',
    focus: 'parkExtension',
    pedestrians: false,
    parkExtension: true,
  },
  {
    concept: 'neu',
    title: 'Neu: Fußgängerzonen',
    text: 'Rund um den Park werden die Gassen zu Fußgängerzonen (grün). Radfahren und die Zufahrt zu Garagen bleiben erlaubt. Mehr zum Verkehrskonzept findest du unter Info.',
    focus: 'park',
    pedestrians: true,
  },
]

export const firstStepOf = (concept: TrafficMode) => tourSteps.findIndex((step) => step.concept === concept)

/** Tree tour: first the trees as they stand (Aktuell), then the new ones (Neu), then what they do to a street in summer */
export type TreesView = 'aktuell' | 'neu'
export interface TreeStep { view: TreesView; title: string; text: string; /** bluish cool zone on the Reznicekgasse, camera on that street */ cool: boolean }

export const treeSteps: TreeStep[] = [
  {
    view: 'aktuell',
    title: 'Aktuell',
    text: 'Wien bricht jeden Sommer einen Hitzerekord. Begrünungsmaßnahmen sind deswegen eine Frage der sozialen Gerechtigkeit und eine notwendige Anpassung an den Klimawandel.',
    cool: false,
  },
  {
    view: 'neu',
    title: 'Neu: 100 neue Bäume',
    text: 'Studio LAUT haben erhoben, dass im Lichtental 134 neue Bäume Platz haben. Auch Garageneinfahrten und Einbauten wurden berücksichtigt.',
    cool: false,
  },
  {
    view: 'neu',
    title: 'Neu: Kühler im Sommer',
    text: 'Neue Bäume spenden Schatten, kühlen die Luft und brechen Hitzeinseln auf. Wir fordern 100 neue Bäume fürs Lichtental!',
    cool: true,
  },
]

export const firstTreeStepOf = (view: TreesView) => treeSteps.findIndex((step) => step.view === view)

/**
 * Garagen-Initiative: five slides from the current situation to the proposed parking measures.
 * The map shows parked cars on the streets that move into the garages step by step.
 */
export type GarageMeasure = 'station' | 'garage' | 'sharing' | 'loading'
export interface GarageStep { stage: GarageMeasure | 'start'; label: string; title: string; text: string }

export const garageSteps: GarageStep[] = [
  {
    stage: 'start',
    label: 'Aktuell',
    title: 'Aktuell: Alles vollgeparkt',
    text: 'Die Gassen sind zugeparkt. Wer einen Parkplatz sucht, dreht oft mehrere Runden. Für Bäume und Bankerl bleibt kaum Platz.',
  },
  {
    stage: 'station',
    label: 'Bahnhof',
    title: 'Neu: Garagenstellplätze unter dem Franz-Josefs-Bahnhof',
    text: 'Unter dem Franz-Josefs-Bahnhof stehen noch viele Flächen frei, die ohne große Umbauten ideal für Parkplätze genutzt werden können. Gerade für Anrainer:innen, die ihr Auto einmal pro Woche nutzen, ist das eine sehr passende Alternative zum Parken im öffentlichen Raum.',
  },
  {
    stage: 'garage',
    label: 'Garage',
    title: 'Neu: Leerstehende Garagen im Grätzl besser nutzen',
    text: 'Die Garagen im Grätzl sind zu einem Großteil nicht ausgelastet. Durch gezielte Förderungen wird das Parken dort attraktiver. Das bietet sich vor allem für Nachbar:innen an, die in ihrer Mobilität eingeschränkt sind, da für sie ein weiter entfernter Garagenplatz keine Lösung ist.',
  },
  {
    stage: 'sharing',
    label: 'Sharing',
    title: 'Neu: Die gemeinsame Nutzung von Verkehrsmitteln',
    text: 'Damit nicht jede:r auf ein eigenes Auto angewiesen ist, braucht es ein niederschwelliges und leistbares Shared Mobility Angebot.',
  },
  {
    stage: 'loading',
    label: 'Ladezonen',
    title: 'Neu: Spezialisierte Parkplätze',
    text: 'Für Geschäfte und Dienstleister:innen im Lichtental gibt es ausgewiesene Ladezonen. Behindertenparkplätze werden gezielt ausgebaut, damit die, die sie dringend brauchen, auch tatsächlich einen freien Platz finden.',
  },
]

/** Four notes about participation, the workshops, an implemented idea, and the map controls. */
export const ideasSteps = [
  {
    title: 'Gemeinsam Planen',
    text: 'Nachbar:innen sollen ihr Grätzl aktiv mitgestalten können. Denn sie kennen es am besten und wissen aus ihrem Alltag, was es braucht. Dieses Wissen soll in die Stadtplanung einfließen.',
    focus: 'planning',
  },
  {
    title: 'Workshops',
    text: 'Wir haben gemeinsam mit unseren Nachbar:innen in sieben Workshops das Supergrätzl Lichtental geplant. Alle Bewohner:innen waren eingeladen, ihre Ideen und Forderungen auf großen Plänen festzuhalten. Über 250 Menschen haben mitgemacht und über 40 Meter Planmaterial gestaltet. Manche der Ideen widersprechen sich auf den ersten Blick, aber das macht ein vielfältiges Grätzl aus.',
    focus: 'workshop',
  },
  {
    title: 'Kino an der Kirchenwand',
    text: 'Eine Idee haben wir schon umgesetzt: Die Wand der Schubertkirche wurde im Sommer zur Leinwand für ein Freiluftkino.',
    focus: 'cinema',
  },
  {
    title: 'Die Karte',
    text: 'Auf der Karte kannst du zwischen digitaler Karte und Scans der Originalpläne wechseln. Die vielen Ideen und Forderungen kannst du über die Legende filtern. Mehr zu den Workshops und die Pläne als Download findest du unter Info.',
    focus: 'plans',
  },
] as const
