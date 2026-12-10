import { useState } from 'react'

/** Longer background texts from the neighbourhood group's Forderungen. */
const demands = [
  {
    title: 'Verkehrskonzept umsetzen',
    paragraphs: [
      'Grundlage für ein Supergrätzl ist die Verkehrslenkung in Schlaufen: Einbahnen führen von den Hauptstraßen ins Grätzl hinein und wieder hinaus. So werden Abkürzungen und Parkplatzsuchverkehr unterbunden. Anrainer:innen, Lieferdienste sowie Service- und Einsatzfahrzeuge erreichen ihre Ziele weiterhin.',
      'Zu Fuß gehen und Radfahren werden dadurch praktischer und sicherer, besonders für Kinder auf dem Weg zur Schule oder zum Kindergarten. Strategisch gelegene Parkplätze können zu Freiräumen werden. Die Gassen rund um den Lichtentaler Park lassen sich in den bestehenden Park integrieren. Die bereits umgestaltete Lichtentaler Gasse zeigt, wie das funktioniert.',
      'Ohne dieses Konzept finden Bäume, Aufenthaltsorte und weitere Maßnahmen zu wenig Raum. Deshalb fordern wir seine Umsetzung für das Supergrätzl Lichtental.',
    ],
  },
  {
    title: 'Workshop-Pläne verwirklichen',
    paragraphs: [
      'Im Herbst 2023 haben über 250 Menschen bei sieben Workshops ihr Grätzl geplant. Auf 40 Metern maßstabsgetreuer Pläne hielten Nachbar:innen Ideen, Wünsche und Erfahrungen fest. Ihre Alltagsperspektiven sind für die Stadtplanung wertvoll und werden viel zu selten berücksichtigt.',
      'Das Workshopwagerl von studio LAUT brachte die Pläne direkt auf die Gassen. Darauf waren das neue Verkehrskonzept und mögliche Baumstandorte zu sehen. Alle konstruktiven Ideen waren willkommen. Die Ergebnisse findest du auf der Grätzl-Ideen-Karte; die Originalpläne kannst du dort ebenfalls ansehen.',
      'Ein Teil der Pläne ist bereits in die Parkerweiterung in der Lichtentaler Gasse eingeflossen. Wir fordern, auch die übrigen Pläne Schritt für Schritt umzusetzen.',
    ],
  },
  {
    title: '100 neue Bäume fürs Lichtental',
    paragraphs: [
      'Studio LAUT hat mögliche Baumstandorte im Lichtental kartiert und dabei Garageneinfahrten und unterirdische Einbauten berücksichtigt. Das Ergebnis sind 134 potenzielle neue Stadtbäume. Viele davon haben Nachbar:innen in den Workshops eingefordert.',
      'Neue Bäume spenden Schatten, kühlen Straßen und helfen gegen sommerliche Hitze. Begrünung ist daher auch eine Frage der sozialen Gerechtigkeit. Wir fordern 100 neue Bäume fürs Lichtental.',
    ],
  },
  {
    title: 'Mehr Platz durch die Garagen-Initiative',
    paragraphs: [
      'Parkende Autos beanspruchen viel öffentlichen Raum. Aus Gesprächen mit Nachbar:innen sind vier ineinandergreifende Maßnahmen entstanden: Stellplätze unter dem Franz-Josefs-Bahnhof schaffen, bestehende Garagen im Grätzl besser nutzen, leistbare gemeinsame Verkehrsmittel anbieten und gezielte Ladezonen sowie Behindertenparkplätze bereitstellen.',
      'Unter dem Bahnhof gibt es Flächen, die sich für Stellplätze eignen könnten. Bestehende Garagen sind zum Teil nicht ausgelastet. Besonders für Menschen mit eingeschränkter Mobilität müssen nahe Stellplätze erreichbar bleiben. Gleichzeitig helfen Carsharing und Ladezonen, den Platz auf der Straße besser zu verteilen.',
      'Diese Maßnahmen wirken am besten gemeinsam. Deshalb fordern wir ihre Umsetzung als Garagen-Initiative.',
    ],
  },
]

export function Demands() {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  return (
    <section className="about-demands" aria-labelledby="demands-title">
      <h3 id="demands-title">Unsere Forderungen im Detail</h3>
      {demands.map((demand, index) => (
        <section className={`demand-item ${openIndex === index ? 'is-open' : ''}`} key={demand.title}>
          <h4><button type="button" aria-expanded={openIndex === index} aria-controls={`demand-panel-${index}`} id={`demand-heading-${index}`} onClick={() => setOpenIndex(openIndex === index ? null : index)}>
            <span>{demand.title}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
          </button></h4>
          <div className="demand-panel" id={`demand-panel-${index}`} role="region" aria-labelledby={`demand-heading-${index}`} aria-hidden={openIndex !== index} inert={openIndex !== index}>
            <div className="demand-panel-content">
              {demand.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </div>
          </div>
        </section>
      ))}
    </section>
  )
}
