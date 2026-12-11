import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { FocusMode } from '~/lib/prefs'

type Props = {
  noteId: string
  value: string
  onChange: (value: string) => void
  focusMode: FocusMode
  typewriter: boolean
  scrollerRef: RefObject<HTMLDivElement | null>
  onTyping: () => void
}

/**
 * A transparent <textarea> layered over a "mirror" that renders the same text.
 * The textarea keeps native editing, undo and spellcheck; the mirror does the
 * styling (dimming for focus mode, bold headings) and tells us where the caret is.
 */
export function Editor({ noteId, value, onChange, focusMode, typewriter, scrollerRef, onTyping }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const mirrorRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const caretRef = useRef<HTMLSpanElement>(null)
  const [caret, setCaret] = useState(0)

  const readCaret = () => {
    const el = areaRef.current
    if (el) setCaret(el.selectionStart === el.selectionEnd ? el.selectionStart : el.selectionEnd)
  }

  // Focus the page and put the caret at the end when switching notes.
  useLayoutEffect(() => {
    const el = areaRef.current
    if (!el) return
    el.focus({ preventScroll: true })
    el.setSelectionRange(el.value.length, el.value.length)
    setCaret(el.value.length)
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId])

  const mirror = useMemo(() => {
    const lines = value.split('\n')
    let start = 0
    let activeLine = 0
    for (let i = 0; i < lines.length; i++) {
      const end = start + lines[i].length
      if (caret >= start && caret <= end) {
        activeLine = i
        break
      }
      start = end + 1
    }
    let offset = 0
    const out: ReactNode[] = []
    lines.forEach((line, i) => {
      const cls = [/^#{1,6}(\s|$)/.test(line) ? 'h' : '', (focusMode === 'paragraph' || focusMode === 'sentence') && i !== activeLine ? 'dim' : '']
        .filter(Boolean)
        .join(' ')
      const nl = i < lines.length - 1 ? '\n' : ''
      if (i === activeLine) {
        const at = caret - offset
        const [s0, s1] = focusMode === 'sentence' ? sentenceAround(line, at) : [0, line.length]
        out.push(
          <span key={i} className={cls || undefined}>
            {s0 > 0 && <span className="dim">{line.slice(0, s0)}</span>}
            {line.slice(s0, at)}
            <span ref={caretRef} className="caret-mark" />
            {line.slice(at, s1)}
            {s1 < line.length && <span className="dim">{line.slice(s1)}</span>}
            {nl}
          </span>,
        )
      } else {
        out.push(
          <span key={i} className={cls || undefined}>
            {line}
            {nl}
          </span>,
        )
      }
      offset += line.length + 1
    })
    // Zero-width space keeps a trailing empty line at full height.
    out.push('​')
    return out
  }, [value, caret, focusMode])

  // Line focus: a mask on the mirror keeps only the caret's visual line at full strength.
  useLayoutEffect(() => {
    const mirror = mirrorRef.current
    const mark = caretRef.current
    if (!mirror) return
    if (focusMode !== 'line' || !mark) {
      mirror.style.maskImage = ''
      return
    }
    const lh = parseFloat(getComputedStyle(mirror).lineHeight)
    const top = Math.round(mark.offsetTop / lh) * lh
    const dim = 'rgba(0,0,0,0.26)'
    mirror.style.maskImage = `linear-gradient(to bottom, ${dim} ${top}px, #000 ${top}px, #000 ${top + lh}px, ${dim} ${top + lh}px)`
  }, [caret, value, focusMode])

  // Typewriter: the page moves, the caret stays in the middle of the screen,
  // vertically and horizontally, like a carriage.
  useLayoutEffect(() => {
    const root = rootRef.current
    const scroller = scrollerRef.current
    const mark = caretRef.current
    if (!root) return
    if (!typewriter || !scroller || !mark) {
      root.style.transform = ''
      return
    }
    // offsetLeft/offsetTop ignore transforms, so the maths is stable mid-animation.
    const lh = parseFloat(getComputedStyle(mirrorRef.current ?? root).lineHeight) || 0
    const x = root.offsetLeft + mark.offsetLeft
    const y = root.offsetTop + Math.round(mark.offsetTop / (lh || 1)) * lh
    root.style.transform = `translateX(${Math.round(scroller.clientWidth / 2 - x)}px)`
    scroller.scrollTop = y + lh / 2 - scroller.clientHeight / 2
  }, [caret, value, typewriter, scrollerRef])

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault()
      // execCommand keeps the native undo stack intact.
      if (!document.execCommand('insertText', false, '\t')) {
        const el = e.currentTarget
        el.setRangeText('\t', el.selectionStart, el.selectionEnd, 'end')
        onChange(el.value)
      }
    }
    if (!e.metaKey && !e.ctrlKey && e.key.length === 1) onTyping()
  }

  return (
    <div ref={rootRef} className={`editor${typewriter ? ' carriage' : ''}`}>
      <div ref={mirrorRef} className="mirror" aria-hidden="true">
        {mirror}
      </div>
      <textarea
        ref={areaRef}
        className="input"
        value={value}
        placeholder="Start writing."
        spellCheck
        autoCapitalize="sentences"
        onChange={(e) => {
          onChange(e.target.value)
          readCaret()
        }}
        onSelect={readCaret}
        onKeyDown={onKeyDown}
        onKeyUp={readCaret}
        onClick={readCaret}
      />
    </div>
  )
}

/** Bounds of the sentence containing `at`: sentences end at . ! ? (plus closing quotes/brackets) followed by whitespace. */
function sentenceAround(line: string, at: number): [number, number] {
  const re = /[.!?\u2026]+["'\u2019\u201d)\]]*\s+/g
  let start = 0
  let end = line.length
  for (let m = re.exec(line); m; m = re.exec(line)) {
    const next = m.index + m[0].length
    if (next <= at) start = next
    else {
      end = m.index + m[0].trimEnd().length
      break
    }
  }
  return [start, end]
}
