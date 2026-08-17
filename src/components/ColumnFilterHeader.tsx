import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { IconFilter } from './ActionIcons'

export type ColumnFilterOption = {
  value: string
  label: string
}

type Props = {
  label: string
  value: string
  options: ColumnFilterOption[]
  onChange: (value: string) => void
  /** Default "all" option label */
  allLabel?: string
  align?: 'left' | 'right'
  searchable?: boolean
  searchPlaceholder?: string
}

export function filtersAreActive(
  values: Array<string | null | undefined>,
) {
  return values.some((v) => v != null && String(v).trim() !== '' && v !== 'all')
}

export function TableResetFilters({
  active,
  onReset,
}: {
  active: boolean
  onReset: () => void
}) {
  return (
    <div className="table-reset-filters-bar">
      <button
        type="button"
        className="btn btn-ghost table-filters-reset"
        onClick={onReset}
        disabled={!active}
      >
        Reset filters
      </button>
    </div>
  )
}

export function ColumnFilterHeader({
  label,
  value,
  options,
  onChange,
  allLabel = 'All',
  align = 'left',
  searchable = false,
  searchPlaceholder = 'Search…',
}: Props) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const [placed, setPlaced] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const active = value !== 'all'

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      const t = e.target as Node
      if (wrapRef.current?.contains(t) || panelRef.current?.contains(t)) return
      setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) {
      setQ('')
      setPlaced(false)
    }
  }, [open])

  const filtered = searchable
    ? options.filter((o) =>
        o.label.toLowerCase().includes(q.trim().toLowerCase()),
      )
    : options

  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const trigger = triggerRef.current
      const panel = panelRef.current
      if (!trigger || !panel) return
      const r = trigger.getBoundingClientRect()
      const pw = panel.offsetWidth
      const ph = panel.offsetHeight
      let left = align === 'right' ? r.right - pw : r.left
      left = Math.max(8, Math.min(left, window.innerWidth - pw - 8))
      let top = r.bottom + 8
      if (top + ph > window.innerHeight - 8 && r.top - ph - 8 > 8) {
        top = r.top - ph - 8
      }
      setPos({ top, left })
      setPlaced(true)
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, align, filtered.length, q, active])

  function pick(next: string) {
    onChange(next)
    setOpen(false)
  }

  return (
    <div
      className={`column-filter ${align === 'right' ? 'column-filter-right' : ''}`}
      ref={wrapRef}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`column-filter-trigger ${active ? 'active' : ''} ${open ? 'open' : ''}`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={
          active ? `Filter ${label} (active)` : `Filter ${label}`
        }
        title={`Filter ${label}`}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((v) => !v)
        }}
      >
        <span>{label}</span>
        <span className="column-filter-icon" aria-hidden>
          <IconFilter size={14} />
        </span>
      </button>

      {open
        ? createPortal(
            <div
              ref={panelRef}
              id={panelId}
              className="column-filter-panel column-filter-panel-fixed"
              role="listbox"
              aria-label={`Filter ${label}`}
              style={{
                top: pos.top,
                left: pos.left,
                visibility: placed ? 'visible' : 'hidden',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {searchable ? (
                <input
                  className="search column-filter-search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={searchPlaceholder}
                  autoFocus
                />
              ) : null}
              <button
                type="button"
                role="option"
                aria-selected={value === 'all'}
                className={`column-filter-option ${value === 'all' ? 'selected' : ''}`}
                onClick={() => pick('all')}
              >
                {allLabel}
              </button>
              <div className="column-filter-options">
                {filtered.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    role="option"
                    aria-selected={value === o.value}
                    className={`column-filter-option ${value === o.value ? 'selected' : ''}`}
                    onClick={() => pick(o.value)}
                  >
                    {o.label}
                  </button>
                ))}
                {searchable && !filtered.length ? (
                  <div className="column-filter-empty">No matches</div>
                ) : null}
              </div>
              {active ? (
                <button
                  type="button"
                  className="column-filter-reset"
                  onClick={() => pick('all')}
                >
                  Reset filter
                </button>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}

export function PlainHeader({ children }: { children: ReactNode }) {
  return <span className="column-filter-plain">{children}</span>
}

/** Unique sorted options for column overlay filters. */
export function uniqueOptions(
  values: Iterable<string | null | undefined>,
  labelFn?: (value: string) => string,
): ColumnFilterOption[] {
  const set = new Set<string>()
  for (const v of values) {
    if (v != null && String(v).trim() !== '') set.add(String(v))
  }
  return Array.from(set)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
    .map((value) => ({
      value,
      label: labelFn ? labelFn(value) : value,
    }))
}
