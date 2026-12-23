// Open Anything palette: fuzzy search over tables, tabs and actions.
import { useEffect, useId, useRef, useState } from 'react'
import { Dialog } from './Dialogs'

// found: a match whatever the label says (the server found it for the text). run gets true for alt+Enter: open the hit in a new tab
export type PaletteItem = { group: string; label: string; detail?: string; found?: boolean; run: (newTab?: boolean) => void }

// match scores a query against a label: -1 no match, lower is better. `^` anchors the start, `$` the end, otherwise fuzzy (substring first, then subsequence).
export function match(q: string, s: string): number {
  let t = q.toLowerCase().trim()
  const start = t.startsWith('^'), end = t.endsWith('$')
  if (start) t = t.slice(1)
  if (end) t = t.slice(0, -1)
  const h = s.toLowerCase()
  if (!t) return 0
  if ((start && !h.startsWith(t)) || (end && !h.endsWith(t))) return -1
  if (start || end) return 0
  const at = h.indexOf(t)
  if (at >= 0) return at
  let j = 0, first = -1, last = 0
  for (let i = 0; i < h.length && j < t.length; i++) if (h[i] === t[j]) { if (first < 0) first = i; last = i; j++ }
  return j === t.length && last - first + 1 <= t.length * 2 ? 1000 + last - first : -1
}

// onText hears the search text and note is a line under the list (a search on the server).
// title, placeholder and empty make it the search of another list (the query builder's tables); those open nothing in a tab
export function Palette({ items, onClose, title, placeholder = 'Tables, queries, databases, actions…', empty = 'Nothing matches.', onText, note }: { items: PaletteItem[]; onClose: () => void; title?: string; placeholder?: string; empty?: string; onText?: (q: string) => void; note?: string }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0)
  const shown = items.map((it) => ({ it, s: ((s) => (s < 0 && it.found ? 2000 : s))(match(q, it.label)) })).filter((x) => x.s >= 0).sort((a, b) => a.s - b.s).slice(0, 60).map((x) => x.it)
  useEffect(() => onText?.(q), [q]) // eslint-disable-line
  const list = useRef<HTMLDivElement>(null), uid = useId()
  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [at])
  const pick = (it?: PaletteItem, newTab = false) => { if (it) { onClose(); it.run(newTab) } }
  return (
    <Dialog title={title ?? 'Open anything'} onClose={onClose}>
      <input autoFocus className="w-full text-[14px] py-1.5" aria-label="Search" role="combobox" aria-expanded={shown.length > 0} aria-controls={uid} aria-activedescendant={shown[at] && `${uid}-${at}`} placeholder={placeholder} value={q}
        onChange={(e) => { setQ(e.target.value); setAt(0) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(shown.length - 1, at + 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, at - 1)) }
          else if (e.key === 'Enter') { e.preventDefault(); pick(shown[at], e.altKey) }
          else if (e.key === 'Tab' && shown[at]) { e.preventDefault(); setQ(shown[at].label); setAt(0) } // complete the keyword with the selected name
        }} />
      <div ref={list} className="mt-2 max-h-[50vh] overflow-auto font-mono text-[12.5px]" role="listbox" id={uid} aria-label="Results">
        {shown.map((it, i) => (
          <div key={it.group + it.label + i} role="option" id={`${uid}-${i}`} aria-selected={i === at} className={`flex items-center gap-3 px-2 py-1 rounded-[2px] cursor-pointer ${i === at ? 'bg-raised shadow-[inset_2px_0_0_var(--accent)]' : 'hover:bg-panel'}`} onMouseEnter={() => setAt(i)} onClick={() => pick(it)}>
            <span className={`w-20 flex-none text-[11px] ${it.group === 'action' || it.group === 'feature' ? 'text-accent-ink' : i === at ? 'text-ink-2' : 'text-ink-3'}`}>{it.group}</span><span className="flex-1 min-w-0 truncate">{it.label}</span>{it.detail && <span className={`${i === at ? 'text-ink-2' : 'text-ink-3'} text-[11.5px] truncate max-w-[40%]`}>{it.detail}</span>}
          </div>
        ))}
        {!shown.length && <div role="status" className="p-2 text-ink-2">{note || empty}</div>}
      </div>
      {!!shown.length && note && <div role="status" className="px-2 pt-1.5 text-[12px] text-edit">{note}</div>}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 pt-2.5 border-t border-rule text-[11.5px] text-ink-3 font-mono"><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><kbd>↑</kbd> <kbd>↓</kbd> move</span><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><kbd>Enter</kbd> {title ? 'choose' : 'open'}</span>{!title && <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><kbd>Alt+Enter</kbd> new tab</span>}<span className="inline-flex items-center gap-1.5 whitespace-nowrap"><kbd>Tab</kbd> complete</span><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><kbd>^</kbd> starts</span><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><kbd>$</kbd> ends</span></div>
    </Dialog>
  )
}
