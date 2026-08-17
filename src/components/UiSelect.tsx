import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { MaterialIcon } from './MaterialIcon'

export type UiSelectOption = {
  value: string
  label: string
  group?: string
  disabled?: boolean
}

type Variant = 'field' | 'compact' | 'plain'

type Props = {
  value: string
  onChange: (value: string) => void
  options: UiSelectOption[]
  placeholder?: string
  disabled?: boolean
  variant?: Variant
  className?: string
  id?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  'aria-readonly'?: boolean
  searchable?: boolean
  leading?: ReactNode
  onOpenChange?: (open: boolean) => void
}

export function UiSelect({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  disabled = false,
  variant = 'field',
  className = '',
  id,
  searchable,
  leading,
  onOpenChange,
  ...aria
}: Props) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 })
  const [placed, setPlaced] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const showSearch = searchable ?? options.length > 8
  const selected = options.find((o) => o.value === value)
  const label = selected?.label || placeholder
  const isPlaceholder = !selected

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase()
    if (!query) return options
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(query) ||
        (o.group ?? '').toLowerCase().includes(query),
    )
  }, [options, q])

  const grouped = useMemo(() => {
    const groups: { name: string | null; items: UiSelectOption[] }[] = []
    for (const opt of filtered) {
      const name = opt.group ?? null
      const last = groups[groups.length - 1]
      if (last && last.name === name) last.items.push(opt)
      else groups.push({ name, items: [opt] })
    }
    return groups
  }, [filtered])

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      const t = e.target as Node
      if (wrapRef.current?.contains(t) || panelRef.current?.contains(t)) return
      setOpen(false)
      onOpenChange?.(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        onOpenChange?.(false)
      }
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

  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const trigger = triggerRef.current
      const panel = panelRef.current
      if (!trigger || !panel) return
      const r = trigger.getBoundingClientRect()
      const width =
        variant === 'plain'
          ? r.width
          : Math.max(r.width, variant === 'compact' ? 160 : 200)
      const ph = panel.offsetHeight
      let left = r.left
      left = Math.max(8, Math.min(left, window.innerWidth - width - 8))
      let top = r.bottom + 6
      if (top + ph > window.innerHeight - 8 && r.top - ph - 6 > 8) {
        top = r.top - ph - 6
      }
      setPos({ top, left, width })
      setPlaced(true)
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, filtered.length, q, variant])

  function pick(next: string) {
    onChange(next)
    setOpen(false)
    onOpenChange?.(false)
  }

  return (
    <div
      className={`ui-select ui-select-${variant}${open ? ' is-open' : ''}${
        disabled ? ' is-disabled' : ''
      } ${className}`.trim()}
      ref={wrapRef}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`ui-select-trigger${isPlaceholder ? ' is-placeholder' : ''}`}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={aria['aria-label']}
        aria-invalid={aria['aria-invalid']}
        aria-describedby={aria['aria-describedby']}
        aria-readonly={aria['aria-readonly']}
        onClick={(e) => {
          e.stopPropagation()
          if (disabled) return
          setOpen((v) => {
            const next = !v
            onOpenChange?.(next)
            return next
          })
        }}
      >
        {leading ? <span className="ui-select-leading">{leading}</span> : null}
        <span className="ui-select-value">{label}</span>
        <MaterialIcon name="expand_more" size={18} />
      </button>
      {open
        ? createPortal(
            <div
              ref={panelRef}
              id={panelId}
              className={`ui-select-panel ui-select-panel-${variant}`}
              role="listbox"
              aria-label={aria['aria-label'] ?? 'Options'}
              style={{
                top: pos.top,
                left: pos.left,
                width: pos.width,
                visibility: placed ? 'visible' : 'hidden',
              }}
            >
              {showSearch ? (
                <input
                  className="search ui-select-search"
                  value={q}
                  placeholder="Search…"
                  onChange={(e) => setQ(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              ) : null}
              <div className="ui-select-options">
                {grouped.length ? (
                  grouped.map((g, gi) => (
                    <div key={g.name ?? `g-${gi}`} className="ui-select-group">
                      {g.name ? (
                        <div className="ui-select-group-label">{g.name}</div>
                      ) : null}
                      {g.items.map((opt) => (
                        <button
                          key={opt.value || `empty-${opt.label}`}
                          type="button"
                          role="option"
                          aria-selected={opt.value === value}
                          className={`ui-select-option${
                            opt.value === value ? ' is-selected' : ''
                          }`}
                          disabled={opt.disabled}
                          onClick={(e) => {
                            e.stopPropagation()
                            if (opt.disabled) return
                            pick(opt.value)
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  ))
                ) : (
                  <div className="ui-select-empty">No matches</div>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
