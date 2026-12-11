import { FONTS, type FocusMode, type FontId } from '~/lib/prefs'

type Props = {
  faded: boolean
  sidebar: boolean
  focus: FocusMode
  typewriter: boolean
  font: FontId
  onToggleSidebar: () => void
  onToggleFocus: () => void
  onToggleTypewriter: () => void
  onFont: (f: FontId) => void
  onExport: () => void
}

export function Toolbar(p: Props) {
  return (
    <nav className={`toolbar chrome${p.faded ? ' faded' : ''}`}>
      <div className="group fonts" role="radiogroup" aria-label="Font">
        {FONTS.map((f) => (
          <button
            key={f.id}
            role="radio"
            aria-checked={p.font === f.id}
            className={`font-${f.id}${p.font === f.id ? ' on' : ''}`}
            onClick={() => p.onFont(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="group">
        <button className={p.sidebar ? 'on' : ''} onClick={p.onToggleSidebar} title="Notes (⌘\)">
          Notes
        </button>
        <button
          className={p.focus !== 'off' ? 'on' : ''}
          onClick={p.onToggleFocus}
          title="Focus: off → sentence → paragraph → line (⌘D)"
        >
          {p.focus === 'off' ? 'Focus' : `Focus: ${p.focus[0].toUpperCase()}${p.focus.slice(1)}`}
        </button>
        <button className={p.typewriter ? 'on' : ''} onClick={p.onToggleTypewriter} title="Typewriter (⌘J)">
          Typewriter
        </button>
        <button onClick={p.onExport} title="Export as Markdown">
          Export
        </button>
      </div>
    </nav>
  )
}
