import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useYard } from '../yard/YardContext'
import { ModalCloseBtn } from './ActionIcons'
import { useSnackbar } from './Snackbar'

function toLocalInputValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

type Props = {
  open: boolean
  trailerId: string | null
  onClose: () => void
}

export function ManualTelemetryModal({ open, trailerId, onClose }: Props) {
  const { user } = useAuth()
  const { getTrailer, recordManualTelemetry } = useYard()
  const { success, error: showError } = useSnackbar()
  const trailer = trailerId ? getTrailer(trailerId) : undefined

  const [actual, setActual] = useState('')
  const [fuelPct, setFuelPct] = useState('')
  const [when, setWhen] = useState(toLocalInputValue(new Date()))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open || !trailerId) return
    const current = getTrailer(trailerId)
    if (!current) return
    setActual(current.actual != null ? String(current.actual) : '')
    setFuelPct(current.fuelPct != null ? String(current.fuelPct) : '')
    setWhen(toLocalInputValue(new Date()))
    setError('')
    setBusy(false)
    // Snapshot only when the modal opens for a trailer — not on live ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, trailerId])

  if (!open || !trailer || !user) return null

  const currentTrailer = trailer
  const currentUser = user

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const temp = Number(actual)
    if (!Number.isFinite(temp)) {
      setError('Enter the temperature in °F.')
      return
    }
    let fuel: number | null = null
    if (fuelPct.trim()) {
      fuel = Number(fuelPct)
      if (!Number.isFinite(fuel) || fuel < 0 || fuel > 100) {
        setError('Fuel must be between 0 and 100%.')
        return
      }
    }
    const atMs = new Date(when).getTime()
    if (!Number.isFinite(atMs)) {
      setError('Enter a valid date and time.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await recordManualTelemetry({
        trailerId: currentTrailer.id,
        actual: temp,
        fuelPct: fuel,
        atMs,
        userId: currentUser.id,
        userName: currentUser.name,
      })
      success(
        `Marked reading for ${currentTrailer.number} · now the latest value on this trailer.`,
      )
      onClose()
    } catch (err) {
      showError(
        err instanceof Error ? err.message : 'Could not save the reading.',
      )
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-panel modal-panel-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-telemetry-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h2 id="manual-telemetry-title">Mark Reading</h2>
          </div>
          <ModalCloseBtn onClick={onClose} />
        </div>
        <form className="modal-form" onSubmit={(e) => void handleSubmit(e)}>
          <div className="modal-body">
            <p className="trailer-meta" style={{ marginTop: 0 }}>
              Log a walk-up temperature and optional fuel level for{' '}
              <strong>{trailer.number}</strong>. Source is stored as Manual
              and tied to {user.name}. This becomes the latest reading on
              Trailer and Cold Chain views.
            </p>
            {error ? <div className="form-error">{error}</div> : null}
            <div className="form-grid">
              <label className="field">
                <span>
                  Temperature °F <em className="req" aria-hidden>*</em>
                </span>
                <input
                  className="search"
                  type="number"
                  step="0.1"
                  value={actual}
                  onChange={(e) => setActual(e.target.value)}
                  autoFocus
                />
              </label>
              <label className="field">
                <span>Fuel %</span>
                <input
                  className="search"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={fuelPct}
                  onChange={(e) => setFuelPct(e.target.value)}
                  placeholder="Optional"
                />
              </label>
              <label className="field field-span">
                <span>
                  Date and time <em className="req" aria-hidden>*</em>
                </span>
                <input
                  className="search"
                  type="datetime-local"
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                />
              </label>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy}
            >
              {busy ? 'Saving…' : 'Save reading'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
