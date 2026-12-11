import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'

type Props = {
  noteId: string
  value: string
  onChange: (value: string) => void
  focusMode: boolean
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
      const cls = [/^#{1,6}(\s|$)/.test(line) ? 'h' : '', focusMode && i !== activeLine ? 'dim' : '']
        .filter(Boolean)
        .join(' ')
      const nl = i < lines.length - 1 ? '\n' : ''
      if (i === activeLine) {
        const at = caret - offset
        out.push(
          <span key={i} className={cls || undefined}>
            {line.slice(0, at)}
            <span ref={caretRef} className="caret-mark" />
            {line.slice(at)}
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

  // Typewriter scrolling: keep the caret line at ~45% of the viewport.
  useLayoutEffect(() => {
    if (!typewriter) return
    const scroller = scrollerRef.current
    const mark = caretRef.current
    if (!scroller || !mark) return
    const top = mark.getBoundingClientRect().top - scroller.getBoundingClientRect().top
    scroller.scrollTop += top - scroller.clientHeight * 0.45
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
    <div className="editor">
      <div className="mirror" aria-hidden="true">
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
