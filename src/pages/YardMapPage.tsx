import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { type Zone, type YardZoneDef, canStageOutboundFromYard, displayYardStatus } from '../data/trailers'
import { formatDwellShort } from '../utils/usFormat'
import { StatusBadge, formatTemp } from '../components/Badges'
import {
  ActionIconBtn,
  IconDisable,
  IconEdit,
  IconEnable,
  ModalCloseBtn,
} from '../components/ActionIcons'

import { useConfirmDialog } from '../components/ConfirmDialog'
import { AssignSlotModal } from '../components/AssignSlotModal'
import { useSnackbar } from '../components/Snackbar'
import { useYard } from '../yard/YardContext'
import { UiSelect } from '../components/UiSelect'

export function YardMapPage() {
  const navigate = useNavigate()
  const {
    slots,
    trailers,
    metrics: m,
    movements,
    getTrailer,
    parkingZones,
    addZone,
    updateZone,
    setZoneStatus,
    addParkingSlots,
    stageOutboundFromYard,
  } = useYard()
  const { success, error: showError } = useSnackbar()
  const { confirm, dialog: confirmDialog } = useConfirmDialog()

  const [zone, setZone] = useState<Zone | 'all'>('all')
  const [selected, setSelected] = useState<string | null>('A-14')
  const [zoneModalOpen, setZoneModalOpen] = useState(false)
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null)
  const [slotsModalOpen, setSlotsModalOpen] = useState(false)
  const [assignSlotOpen, setAssignSlotOpen] = useState(false)
  const [zoneError, setZoneError] = useState('')
  const [slotsError, setSlotsError] = useState('')
  const [busy, setBusy] = useState(false)

  const [newZoneId, setNewZoneId] = useState('')
  const [newZoneName, setNewZoneName] = useState('')
  const [newZoneSlots, setNewZoneSlots] = useState('10')

  const activeZones = useMemo(
    () => parkingZones.filter((z) => z.status !== 'disabled'),
    [parkingZones],
  )

  const [slotZoneId, setSlotZoneId] = useState(activeZones[0]?.id ?? 'A')
  const [slotCount, setSlotCount] = useState('5')

  const parking = useMemo(() => {
    return slots.filter((s) => {
      if (s.type !== 'parking') return false
      if (zone === 'all') return true
      return s.zone === zone
    })
  }, [zone, slots])

  const selectedSlot = selected
    ? slots.find(
        (s) =>
          s.type === 'parking' &&
          (s.label === selected || s.id === selected),
      )
    : null
  const selectedTrailer = selectedSlot?.trailerId
    ? getTrailer(selectedSlot.trailerId)
    : null

  const gateTrailers = trailers.filter((t) => t.status === 'Gate arrived')

  const lastMovement = selectedTrailer
    ? movements.find((mv) => mv.trailerId === selectedTrailer.id)
    : null

  const visibleZones = zone === 'all' ? parkingZones.map((z) => z.id) : [zone]

  function openCreateZoneModal() {
    setEditingZoneId(null)
    setNewZoneId('')
    setNewZoneName('')
    setNewZoneSlots('10')
    setZoneError('')
    setZoneModalOpen(true)
  }

  function openEditZoneModal(z: YardZoneDef) {
    setEditingZoneId(z.id)
    setNewZoneId(z.id)
    setNewZoneName(z.name)
    setNewZoneSlots(String(z.slotCount))
    setZoneError('')
    setZoneModalOpen(true)
  }

  function openSlotsModal(preferredZoneId?: string) {
    const fallback =
      preferredZoneId &&
      activeZones.some((z) => z.id === preferredZoneId)
        ? preferredZoneId
        : zone !== 'all' &&
            activeZones.some((z) => z.id === zone)
          ? zone
          : (activeZones[0]?.id ?? 'A')
    setSlotZoneId(fallback)
    setSlotCount('5')
    setSlotsError('')
    setSlotsModalOpen(true)
  }

  async function handleZoneSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setZoneError('')
    try {
      if (editingZoneId) {
        const updated = await updateZone(editingZoneId, {
          name: newZoneName,
          slotCount: Number(newZoneSlots),
        })
        success(`${updated.name} updated.`)
        setZone(updated.id)
      } else {
        const created = await addZone({
          id: newZoneId,
          name: newZoneName,
          slotCount: Number(newZoneSlots),
        })
        success(
          `${created.name} created with ${created.slotCount} parking slots.`,
        )
        setZone(created.id)
      }
      setZoneModalOpen(false)
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : editingZoneId
            ? 'Could not update zone.'
            : 'Could not create zone.'
      setZoneError(message)
      showError(message)
    } finally {
      setBusy(false)
    }
  }

  async function handleAddSlots(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setSlotsError('')
    try {
      const updated = await addParkingSlots({
        zoneId: slotZoneId,
        count: Number(slotCount),
      })
      success(
        `Added ${slotCount} parking slots to ${updated.name} (${updated.slotCount} total).`,
      )
      setZone(updated.id)
      setSlotsModalOpen(false)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not add parking slots.'
      setSlotsError(message)
      showError(message)
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleZoneStatus(z: YardZoneDef) {
    const disabling = z.status !== 'disabled'
    const ok = await confirm({
      title: disabling ? 'Disable zone' : 'Enable zone',
      message: disabling
        ? `Disable ${z.name}? Empty slots will be unavailable for assignment until re-enabled. Clear any parked trailers first.`
        : `Enable ${z.name}? Its parking slots will be available for assignment again.`,
      confirmLabel: disabling ? 'Disable' : 'Enable',
      tone: disabling ? 'danger' : 'default',
    })
    if (!ok) return
    try {
      await setZoneStatus(z.id, disabling ? 'disabled' : 'active')
      success(disabling ? `${z.name} disabled.` : `${z.name} enabled.`)
      if (disabling && zone === z.id) setZone('all')
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : `Could not ${disabling ? 'disable' : 'enable'} ${z.name}.`,
      )
    }
  }

  return (
    <div className="page-enter">
      <div className="page-head">
        <div>
          <h1>Yard Map</h1>
          <p>
            Add parking zones and slots, park or move a trailer on the map,
            and see occupancy.
          </p>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => openSlotsModal()}
            disabled={!activeZones.length}
          >
            Add parking slots
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={openCreateZoneModal}
          >
            New zone
          </button>
        </div>
      </div>

      <div className="meta-chip" style={{ marginBottom: '0.85rem' }}>
        Occupancy {m.occupancy}% · {m.parked}/{m.capacity} slots ·{' '}
        {activeZones.length} active zones
        {parkingZones.length - activeZones.length
          ? ` · ${parkingZones.length - activeZones.length} disabled`
          : ''}
      </div>

      <div className="toolbar">
        <div className="filters">
          <button
            type="button"
            className={`chip ${zone === 'all' ? 'active' : ''}`}
            onClick={() => setZone('all')}
          >
            All zones
          </button>
          {parkingZones.map((z) => (
            <button
              key={z.id}
              type="button"
              className={`chip ${zone === z.id ? 'active' : ''} ${
                z.status === 'disabled' ? 'chip-muted' : ''
              }`}
              onClick={() => setZone(z.id)}
            >
              {z.name}
              {z.status === 'disabled' ? ' · off' : ''}
            </button>
          ))}
        </div>
        <div className="legend">
          <span>
            <i className="lg empty" /> Empty
          </span>
          <span>
            <i className="lg ok" /> OK
          </span>
          <span>
            <i className="lg warn" /> Warming
          </span>
          <span>
            <i className="lg critical" /> Excursion
          </span>
          <span>
            <i className="lg offline" /> No signal
          </span>
        </div>
      </div>

      <div className="map-layout">
        <div className="panel map-panel">
          {visibleZones.map((z) => {
              const zoneSlots = parking.filter((s) => s.zone === z)
              const zoneMeta = parkingZones.find((pz) => pz.id === z)
              const disabled = zoneMeta?.status === 'disabled'
              return (
                <div
                  key={z}
                  className={`map-zone ${disabled ? 'map-zone-disabled' : ''}`}
                >
                  <div className="map-zone-head">
                    <div className="map-zone-title">
                      <h3>{zoneMeta?.name ?? `Zone ${z}`}</h3>
                      {disabled ? (
                        <span className="badge offline">disabled</span>
                      ) : null}
                    </div>
                    <div className="map-zone-actions">
                      <span className="map-zone-meta">
                        {zoneSlots.filter((s) => s.trailerId).length}/
                        {zoneSlots.length} occupied
                      </span>
                      {zoneMeta ? (
                        <div className="action-icon-row">
                          <ActionIconBtn
                            label="Edit zone"
                            onClick={() => openEditZoneModal(zoneMeta)}
                          >
                            <IconEdit />
                          </ActionIconBtn>
                          {disabled ? (
                            <ActionIconBtn
                              label="Enable zone"
                              tone="ok"
                              onClick={() => {
                                void handleToggleZoneStatus(zoneMeta)
                              }}
                            >
                              <IconEnable />
                            </ActionIconBtn>
                          ) : (
                            <ActionIconBtn
                              label="Disable zone"
                              tone="danger"
                              onClick={() => {
                                void handleToggleZoneStatus(zoneMeta)
                              }}
                            >
                              <IconDisable />
                            </ActionIconBtn>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="slot-grid">
                    {zoneSlots.map((s) => {
                      const t = s.trailerId ? getTrailer(s.trailerId) : null
                      const tone = t ? t.tempStatus : 'empty'
                      return (
                        <button
                          key={s.id}
                          type="button"
                          className={`slot ${tone} ${selected === s.label ? 'selected' : ''}`}
                          onClick={() => setSelected(s.label)}
                          title={
                            t
                              ? `${t.number} · ${formatTemp(t.actual)}`
                              : disabled
                                ? 'Empty · zone disabled'
                                : 'Empty'
                          }
                        >
                          <span className="slot-label">{s.label}</span>
                          <span className="slot-unit">
                            {t ? t.number.replace(/^[A-Z]+-?/, '') : '·'}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}

          {zone === 'all' && (
            <div className="map-zone">
              <div className="map-zone-head">
                <h3>Gate staging</h3>
                <span>{gateTrailers.length} waiting assignment</span>
              </div>
              <div className="gate-strip">
                {gateTrailers.length ? (
                  gateTrailers.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="gate-chip"
                      onClick={() => navigate(`/trailer/${t.id}`)}
                    >
                      {t.number} · awaiting slot
                    </button>
                  ))
                ) : (
                  <span className="trailer-meta">No trailers at gate</span>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="panel story-card inspector">
          {selectedTrailer && selectedSlot ? (
            <>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate(`/trailer/${selectedTrailer.id}`)}
                >
                  Open trailer
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => navigate('/movements')}
                >
                  Movement history
                </button>
                {canStageOutboundFromYard(selectedTrailer) ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      void (async () => {
                        try {
                          const t = await stageOutboundFromYard(
                            selectedTrailer.id,
                          )
                          success(`${t.number} staged for departure.`)
                        } catch (e) {
                          showError(
                            e instanceof Error
                              ? e.message
                              : 'Could not stage for departure.',
                          )
                        }
                      })()
                    }}
                  >
                    Stage for departure
                  </button>
                ) : null}
              </div>
              <div className="eyebrow">Selected location</div>
              <h2>
                {selectedSlot.label}
                <span className="inspector-sub"> · {selectedTrailer.number}</span>
              </h2>
              <p>
                {selectedTrailer.carrier} · {selectedTrailer.product}
              </p>
              <div className="kv compact">
                <div className="kv-item">
                  <label>Temperature</label>
                  <strong>{formatTemp(selectedTrailer.actual)}</strong>
                </div>
                <div className="kv-item">
                  <label>Cold chain</label>
                  <strong>
                    <StatusBadge status={selectedTrailer.tempStatus} />
                  </strong>
                </div>
                <div className="kv-item">
                  <label>Yard status</label>
                  <strong>{displayYardStatus(selectedTrailer)}</strong>
                </div>
                <div className="kv-item">
                  <label>Dwell</label>
                  <strong>{formatDwellShort(selectedTrailer.dwellHours)}</strong>
                </div>
                <div className="kv-item">
                  <label>Fuel</label>
                  <strong>
                    {selectedTrailer.fuelPct == null
                      ? '—'
                      : `${selectedTrailer.fuelPct}%`}
                  </strong>
                </div>
                <div className="kv-item">
                  <label>Seal</label>
                  <strong>{selectedTrailer.seal}</strong>
                </div>
                {lastMovement ? (
                  <div className="kv-item">
                    <label>Last movement</label>
                    <strong>
                      {lastMovement.time} · {lastMovement.to}
                    </strong>
                  </div>
                ) : null}
                <div className="kv-item">
                  <label>Arrival</label>
                  <strong>{selectedTrailer.arrivedAt}</strong>
                </div>
              </div>
            </>
          ) : selectedSlot ? (
            <>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setAssignSlotOpen(true)}
                >
                  Assign slot
                </button>
                {selectedSlot.type === 'parking' ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => openSlotsModal(selectedSlot.zone)}
                  >
                    Expand zone
                  </button>
                ) : null}
              </div>
              <div className="eyebrow">Selected location</div>
              <h2>{selectedSlot.label}</h2>
              <p>
                Empty slot
                {parkingZones.find((z) => z.id === selectedSlot.zone)
                  ?.status === 'disabled'
                  ? ' — zone disabled; not available for new assignments.'
                  : ' — available for assignment from gate or relocate.'}
              </p>
            </>
          ) : (
            <p>Select a slot to inspect trailer details.</p>
          )}
        </div>
      </div>

      {zoneModalOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setZoneModalOpen(false)}
        >
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="zone-form-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <div className="eyebrow">Yard layout</div>
                <h2 id="zone-form-title">
                  {editingZoneId ? 'Edit zone' : 'Create new zone'}
                </h2>
              </div>
              <ModalCloseBtn onClick={() => setZoneModalOpen(false)} />
            </div>
            <form className="modal-form" onSubmit={handleZoneSubmit}>
              <div className="modal-body">
              {zoneError ? <div className="form-error">{zoneError}</div> : null}
              <div className="form-grid">
                <label className="field">
                  <span>Zone code</span>
                  <input
                    className="search"
                    value={newZoneId}
                    onChange={(e) => setNewZoneId(e.target.value)}
                    placeholder="e.g. E or OVERFLOW"
                    required
                    disabled={!!editingZoneId}
                    autoFocus={!editingZoneId}
                  />
                </label>
                <label className="field">
                  <span>Display name</span>
                  <input
                    className="search"
                    value={newZoneName}
                    onChange={(e) => setNewZoneName(e.target.value)}
                    placeholder="Optional · Zone E"
                    autoFocus={!!editingZoneId}
                  />
                </label>
                <label className="field">
                  <span>Parking slots</span>
                  <input
                    className="search"
                    type="number"
                    min={1}
                    max={500}
                    value={newZoneSlots}
                    onChange={(e) => setNewZoneSlots(e.target.value)}
                    required
                  />
                </label>
              </div>
              <p className="trailer-meta" style={{ margin: 0 }}>
                {editingZoneId
                  ? 'Zone code cannot change. Slot count cannot go below occupied slots.'
                  : 'Slots are labeled as CODE-01, CODE-02, and so on.'}
              </p>
                </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setZoneModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy}
                >
                  {editingZoneId ? 'Save zone' : 'Create zone'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {slotsModalOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setSlotsModalOpen(false)}
        >
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-slots-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <div className="eyebrow">Yard layout</div>
                <h2 id="add-slots-title">Add parking slots</h2>
              </div>
              <ModalCloseBtn onClick={() => setSlotsModalOpen(false)} />
            </div>
            <form className="modal-form" onSubmit={handleAddSlots}>
              <div className="modal-body">
              {slotsError ? <div className="form-error">{slotsError}</div> : null}
              <div className="form-grid">
                <div className="field">
                  <span>Zone</span>
                  <UiSelect
                    value={slotZoneId}
                    searchable={false}
                    options={activeZones.map((z) => ({
                      value: z.id,
                      label: `${z.name} (${z.slotCount} slots)`,
                    }))}
                    onChange={setSlotZoneId}
                  />
                </div>
                <label className="field">
                  <span>Slots to add</span>
                  <input
                    className="search"
                    type="number"
                    min={1}
                    max={100}
                    value={slotCount}
                    onChange={(e) => setSlotCount(e.target.value)}
                    required
                    autoFocus
                  />
                </label>
              </div>
                </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setSlotsModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !activeZones.length}
                >
                  Add slots
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {confirmDialog}
      <AssignSlotModal
        open={assignSlotOpen}
        preferredSlot={
          selectedSlot && !selectedSlot.trailerId ? selectedSlot.label : null
        }
        onClose={() => setAssignSlotOpen(false)}
      />
    </div>
  )
}
