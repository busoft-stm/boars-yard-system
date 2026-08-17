import { useId } from 'react'

const TRACK_MIN = -10
const TRACK_MAX = 50
const STEP = 1

export const SETPOINT_RANGE_PRESETS = [
  { id: 'chilled', label: 'Chilled', min: 32, max: 36 },
  { id: 'frozen', label: 'Frozen', min: -2, max: 2 },
  { id: 'cool', label: 'Cool', min: 28, max: 34 },
] as const

type Props = {
  minValue: number | null
  maxValue: number | null
  onChange: (min: number, max: number) => void
  disabled?: boolean
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n))
}

function pct(value: number) {
  return ((value - TRACK_MIN) / (TRACK_MAX - TRACK_MIN)) * 100
}

/** Dual-thumb °F range selector for trailer default setpoint. */
export function SetpointRangeSlider({
  minValue,
  maxValue,
  onChange,
  disabled = false,
}: Props) {
  const id = useId()
  const lo = minValue ?? 32
  const hi = maxValue ?? 36
  const left = pct(lo)
  const right = pct(hi)

  function setMin(next: number) {
    const v = clamp(next, TRACK_MIN, hi)
    onChange(v, hi)
  }

  function setMax(next: number) {
    const v = clamp(next, lo, TRACK_MAX)
    onChange(lo, v)
  }

  return (
    <div
      className={`setpoint-range${disabled ? ' is-disabled' : ''}`}
      aria-disabled={disabled || undefined}
    >
      <div className="setpoint-range-head">
        <span className="setpoint-range-label">Default setpoint range °F</span>
        <strong className="setpoint-range-value">
          {disabled || (minValue == null && maxValue == null)
            ? '—'
            : `${lo}–${hi}°F`}
        </strong>
      </div>

      <div className="setpoint-range-presets" role="group" aria-label="Presets">
        {SETPOINT_RANGE_PRESETS.map((p) => {
          const active = lo === p.min && hi === p.max && !disabled
          return (
            <button
              key={p.id}
              type="button"
              className={`chip setpoint-range-chip${active ? ' active' : ''}`}
              disabled={disabled}
              onClick={() => onChange(p.min, p.max)}
            >
              {p.label} · {p.min}–{p.max}
            </button>
          )
        })}
      </div>

      <div className="setpoint-range-track-wrap">
        <div className="setpoint-range-track" aria-hidden>
          <div
            className="setpoint-range-fill"
            style={{ left: `${left}%`, width: `${right - left}%` }}
          />
        </div>
        <input
          id={`${id}-min`}
          className="setpoint-range-thumb setpoint-range-thumb-min"
          type="range"
          min={TRACK_MIN}
          max={TRACK_MAX}
          step={STEP}
          value={lo}
          disabled={disabled}
          aria-label="Default setpoint minimum °F"
          onChange={(e) => setMin(Number(e.target.value))}
        />
        <input
          id={`${id}-max`}
          className="setpoint-range-thumb setpoint-range-thumb-max"
          type="range"
          min={TRACK_MIN}
          max={TRACK_MAX}
          step={STEP}
          value={hi}
          disabled={disabled}
          aria-label="Default setpoint maximum °F"
          onChange={(e) => setMax(Number(e.target.value))}
        />
      </div>

      <div className="setpoint-range-scale" aria-hidden>
        <span>{TRACK_MIN}°</span>
        <span>20°</span>
        <span>34°</span>
        <span>{TRACK_MAX}°</span>
      </div>

      <div className="setpoint-range-inputs">
        <label className="field">
          <span>Min</span>
          <input
            className="search"
            type="number"
            step={STEP}
            min={TRACK_MIN}
            max={TRACK_MAX}
            value={minValue ?? ''}
            disabled={disabled}
            onChange={(e) => {
              if (e.target.value === '') return
              setMin(Number(e.target.value))
            }}
          />
        </label>
        <label className="field">
          <span>Max</span>
          <input
            className="search"
            type="number"
            step={STEP}
            min={TRACK_MIN}
            max={TRACK_MAX}
            value={maxValue ?? ''}
            disabled={disabled}
            onChange={(e) => {
              if (e.target.value === '') return
              setMax(Number(e.target.value))
            }}
          />
        </label>
      </div>
    </div>
  )
}
