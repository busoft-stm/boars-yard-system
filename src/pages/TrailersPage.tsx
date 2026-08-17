import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  OPS_HOLD_META,
  TRAILER_TYPE_META,
  isOnSite,
  displayYardStatus,
  trailerLocationLabel,
  isThermoKingConnected,
  type Trailer,
} from '../data/trailers'
import { formatDwellShort } from '../utils/usFormat'
import { OwnBadge, StatusBadge, YardStatusPill, formatTemp } from '../components/Badges'
import {
  ActionIconBtn,
  IconAssignSlot,
  IconCheckIn,
  IconDisable,
  IconEdit,
  IconEnable,
  IconStatus,
  IconTelemetry,
} from '../components/ActionIcons'

import { AssignSlotModal } from '../components/AssignSlotModal'
import { GateCheckInModal } from '../components/GateCheckInModal'
import { UpdateTrailerStatusModal } from '../components/UpdateTrailerStatusModal'
import { TrailerRegisterModal } from '../components/TrailerRegisterModal'
import { ManualTelemetryModal } from '../components/ManualTelemetryModal'
import {
  ColumnFilterHeader,
  PlainHeader,
  uniqueOptions,
  filtersAreActive,
  TableResetFilters,
} from '../components/ColumnFilterHeader'
import { useConfirmDialog } from '../components/ConfirmDialog'
import { Pagination, usePagination } from '../components/Pagination'
import { useSnackbar } from '../components/Snackbar'
import { MaterialIcon } from '../components/MaterialIcon'
import { TrailerTelemetryBadges } from '../components/OemBadges'
import { useYard } from '../yard/YardContext'
import { useSmartYard } from '../smart/SmartYardContext'
import { LIFECYCLE_META } from '../data/smartEnterprise'
import { useAuth } from '../auth/AuthContext'
import { canRecordManualTelemetry } from '../data/users'

const TEMP_LABELS: Record<string, string> = {
  critical: 'Excursion',
  warn: 'Warming',
  offline: 'No signal',
  ok: 'In range',
  na: 'N/A',
}

export function TrailersPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const canLogReading = user ? canRecordManualTelemetry(user.role) : false
  const {
    trailers,
    setTrailerRecordStatus,
    syncOtmIdentity,
  } = useYard()
  const { getDevicesForTrailer } = useSmartYard()
  const { confirm, dialog: confirmDialog } = useConfirmDialog()
  const { success, error: showError, info } = useSnackbar()

  const [q, setQ] = useState('')
  const [otmSyncing, setOtmSyncing] = useState(false)
  const [trailerFilter, setTrailerFilter] = useState('all')
  const [recordFilter, setRecordFilter] = useState('all')
  const [yardStatusFilter, setYardStatusFilter] = useState('all')
  const [locationFilter, setLocationFilter] = useState('all')
  const [devicesFilter, setDevicesFilter] = useState('all')
  const [tempFilter, setTempFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [formTrailer, setFormTrailer] = useState<Trailer | null>(null)
  const [formExtraDeviceId, setFormExtraDeviceId] = useState<string | undefined>()
  const [assignSlotOpen, setAssignSlotOpen] = useState(false)
  const [assignTrailerId, setAssignTrailerId] = useState<string | null>(null)
  const [checkInOpen, setCheckInOpen] = useState(false)
  const [checkInTrailerId, setCheckInTrailerId] = useState<string | null>(null)
  const [statusModalOpen, setStatusModalOpen] = useState(false)
  const [statusTrailerId, setStatusTrailerId] = useState<string | null>(null)
  const [readingOpen, setReadingOpen] = useState(false)
  const [readingTrailerId, setReadingTrailerId] = useState<string | null>(null)

  function canCheckIn(t: Trailer) {
    return t.recordStatus === 'active' && t.status === 'Departed'
  }

  function canAssignSlot(t: Trailer) {
    return (
      t.recordStatus === 'active' &&
      isOnSite(t) &&
      t.status !== 'At dock' &&
      t.status !== 'Departed'
    )
  }

  function openCheckIn(t: Trailer) {
    setCheckInTrailerId(t.id)
    setCheckInOpen(true)
  }

  function openAssignSlot(t: Trailer) {
    setAssignTrailerId(t.id)
    setAssignSlotOpen(true)
  }

  function openStatusModal(t: Trailer) {
    setStatusTrailerId(t.id)
    setStatusModalOpen(true)
  }

  function trailerLocation(t: Trailer) {
    return trailerLocationLabel(t)
  }

  const trailerOptions = useMemo(() => {
    const ownerships = Array.from(new Set(trailers.map((t) => t.ownership)))
    return [
      ...ownerships.map((o) => ({
        value: `own:${o}`,
        label: o === 'bh' ? 'BH-owned' : 'Carrier',
      })),
      ...uniqueOptions(trailers.map((t) => t.number)).map((o) => ({
        value: `num:${o.value}`,
        label: o.label,
      })),
    ]
  }, [trailers])

  const recordOptions = useMemo(
    () => [
      { value: 'active', label: 'active' },
      { value: 'disabled', label: 'disabled' },
    ],
    [],
  )

  const yardStatusOptions = useMemo(
    () => uniqueOptions(trailers.map((t) => displayYardStatus(t))),
    [trailers],
  )

  const locationOptions = useMemo(
    () => uniqueOptions(trailers.map(trailerLocation)),
    [trailers],
  )

  const devicesOptions = useMemo(
    () => [
      { value: 'none', label: 'None' },
      { value: 'has', label: 'Has smart device' },
      { value: 'cold_chain', label: 'Cold chain' },
      { value: 'available_map', label: 'Unmapped' },
    ],
    [],
  )

  const tempOptions = useMemo(
    () =>
      uniqueOptions(trailers.map((t) => t.tempStatus), (v) => TEMP_LABELS[v] ?? v),
    [trailers],
  )

  const rows = useMemo(() => {
    return trailers
      .filter((t) => {
        const mapped = getDevicesForTrailer(t.number)
        const hay =
          `${t.number} ${t.carrier} ${t.slot ?? ''} ${t.product} ${t.status} ${t.recordStatus} ${t.trailerType} ${t.fleetAssetId ?? ''} ${t.homeSite} ${mapped.map((d) => `${d.id} ${d.deviceType}`).join(' ')}`.toLowerCase()
        if (q && !hay.includes(q.toLowerCase())) return false

        if (trailerFilter !== 'all') {
          if (trailerFilter.startsWith('own:')) {
            if (t.ownership !== trailerFilter.slice(4)) return false
          } else if (trailerFilter.startsWith('num:')) {
            if (t.number !== trailerFilter.slice(4)) return false
          }
        }
        if (recordFilter !== 'all' && t.recordStatus !== recordFilter)
          return false
        if (yardStatusFilter !== 'all' && displayYardStatus(t) !== yardStatusFilter)
          return false
        if (locationFilter !== 'all' && trailerLocation(t) !== locationFilter)
          return false
        if (devicesFilter !== 'all') {
          const coldChain = isThermoKingConnected(t)
          if (devicesFilter === 'none') {
            if (mapped.length || coldChain) return false
          } else if (devicesFilter === 'available_map') {
            if (mapped.length) return false
          } else if (devicesFilter === 'has') {
            if (!mapped.length) return false
          } else if (devicesFilter === 'cold_chain') {
            if (!coldChain) return false
          }
        }
        if (tempFilter !== 'all' && t.tempStatus !== tempFilter) return false
        return true
      })
      .sort((a, b) => a.number.localeCompare(b.number))
  }, [
    q,
    trailerFilter,
    recordFilter,
    yardStatusFilter,
    locationFilter,
    devicesFilter,
    tempFilter,
    trailers,
    getDevicesForTrailer,
  ])

  const filterKey = `${q}|${trailerFilter}|${recordFilter}|${yardStatusFilter}|${locationFilter}|${devicesFilter}|${tempFilter}`
  const pagination = usePagination(rows, 10, filterKey)

  function openCreate() {
    setFormTrailer(null)
    setFormExtraDeviceId(undefined)
    setFormOpen(true)
  }

  function openEdit(t: Trailer, extraDeviceId?: string) {
    setFormTrailer(t)
    setFormExtraDeviceId(extraDeviceId)
    setFormOpen(true)
  }

  useEffect(() => {
    const editId = searchParams.get('edit')
    if (!editId) return
    const t = trailers.find((row) => row.id === editId)
    if (!t) return
    openEdit(t, searchParams.get('device') ?? undefined)
    const next = new URLSearchParams(searchParams)
    next.delete('edit')
    next.delete('device')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams, trailers])

  async function handleOtmSync() {
    setOtmSyncing(true)
    info('Syncing trailer identity from Oracle Transportation Management (OTM)…')
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 900))
      const count = await syncOtmIdentity()
      success(`OTM identity sync complete · ${count} trailers refreshed.`)
    } catch {
      showError('OTM sync failed. Try again or contact IT.')
    } finally {
      setOtmSyncing(false)
    }
  }

  return (
    <div className="page-enter">
      <div className="page-head">
        <div>
          <h1>Trailers</h1>
          <p>
            Register trailers, map Thermo King unit ID and setpoint range,
            sync identity from OTM, and update yard status or parking.
          </p>
        </div>
        <div className="btn-row trailers-head-actions">
          <button
            type="button"
            className={`btn btn-otm-sync${otmSyncing ? ' is-syncing' : ''}`}
            onClick={() => void handleOtmSync()}
            disabled={otmSyncing}
            aria-busy={otmSyncing}
            data-tooltip={
              otmSyncing
                ? 'Syncing trailer identity from Oracle Transportation Management (OTM)…'
                : 'Pull trailer identity from Oracle OTM. Appointment sync is later.'
            }
            aria-label={
              otmSyncing
                ? 'Syncing trailer data from Oracle Transportation Management'
                : 'Sync trailer data from Oracle Transportation Management'
            }
          >
            <MaterialIcon
              name="sync"
              size={18}
              className={otmSyncing ? 'btn-otm-sync-spin' : ''}
            />
            {otmSyncing ? 'Syncing…' : 'Sync from OTM'}
          </button>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            Register trailer
          </button>
        </div>
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search trailer, carrier, slot, device…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="panel table-wrap table-wrap-filters">
        <TableResetFilters
          active={filtersAreActive([
            q,
            trailerFilter,
            recordFilter,
            yardStatusFilter,
            locationFilter,
            devicesFilter,
            tempFilter,
          ])}
          onReset={() => {
            setQ('')
            setTrailerFilter('all')
            setRecordFilter('all')
            setYardStatusFilter('all')
            setLocationFilter('all')
            setDevicesFilter('all')
            setTempFilter('all')
          }}
        />
        <table>
          <thead>
            <tr>
              <th>
                <ColumnFilterHeader
                  label="Trailer"
                  value={trailerFilter}
                  options={trailerOptions}
                  onChange={setTrailerFilter}
                  searchable
                  searchPlaceholder="Search trailer…"
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Record"
                  value={recordFilter}
                  options={recordOptions}
                  onChange={setRecordFilter}
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Yard status"
                  value={yardStatusFilter}
                  options={yardStatusOptions}
                  onChange={setYardStatusFilter}
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Location"
                  value={locationFilter}
                  options={locationOptions}
                  onChange={setLocationFilter}
                  searchable
                  searchPlaceholder="Search location…"
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Devices"
                  value={devicesFilter}
                  options={devicesOptions}
                  onChange={setDevicesFilter}
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Temp"
                  value={tempFilter}
                  options={tempOptions}
                  onChange={setTempFilter}
                />
              </th>
              <th>
                <PlainHeader>Dwell</PlainHeader>
              </th>
              <th>
                <PlainHeader>Actions</PlainHeader>
              </th>
            </tr>
          </thead>
          <tbody>
            {pagination.paginatedItems.map((t) => {
              const mappedDevices = getDevicesForTrailer(t.number)
              const coldChainActive = isThermoKingConnected(t)
              return (
                <tr
                  key={t.id}
                  onClick={() => navigate(`/trailer/${t.id}`)}
                >
                  <td>
                    <div className="trailer-cell">
                      <span className="trailer-id">{t.number}</span>
                      <span className="trailer-meta">
                        <OwnBadge ownership={t.ownership} /> ·{' '}
                        {TRAILER_TYPE_META[t.trailerType]} · {t.lengthFt}′ ·{' '}
                        {t.carrier}
                      </span>
                      <span className="trailer-meta oem-badge-row-wrap">
                        <TrailerTelemetryBadges trailer={t} compact />
                      </span>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        t.recordStatus === 'active' ? 'ok' : 'offline'
                      }`}
                    >
                      {t.recordStatus}
                    </span>
                  </td>
                  <td>
                    <div className="yard-status-cell">
                      <YardStatusPill trailer={t} />
                      {t.recordStatus === 'active' && t.status !== 'Departed' ? (
                        <span className="trailer-meta yard-status-meta">
                          {(t.opsHold ?? 'none') !== 'none'
                            ? `Hold: ${OPS_HOLD_META[t.opsHold ?? 'none']}`
                            : 'No hold'}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="mono">{trailerLocation(t)}</td>
                  <td>
                    {mappedDevices.length || coldChainActive ? (
                      <div className="trailer-cell">
                        {coldChainActive ? (
                          <span>
                            <span className="badge ok">Cold chain</span>
                          </span>
                        ) : null}
                        {mappedDevices.length ? (
                          <>
                            <span className="trailer-id">
                              {mappedDevices.map((d) => d.id).join(', ')}
                            </span>
                            <span className="trailer-meta">
                              {mappedDevices.length === 1
                                ? `${mappedDevices[0].deviceType} · ${LIFECYCLE_META[mappedDevices[0].lifecycle]}`
                                : `${mappedDevices.length} devices mapped`}
                            </span>
                          </>
                        ) : (
                          <span className="trailer-meta">TracKing live</span>
                        )}
                      </div>
                    ) : (
                      <span className="trailer-meta">None</span>
                    )}
                  </td>
                  <td>
                    <div className="temp-cell">
                      <span className="temp-main">{formatTemp(t.actual)}</span>
                      <span className="trailer-meta" style={{ marginTop: 4 }}>
                        <StatusBadge status={t.tempStatus} />
                      </span>
                    </div>
                  </td>
                  <td className="mono">
                    {t.status === 'Departed'
                      ? '—'
                      : formatDwellShort(t.dwellHours)}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="action-icon-row">
                      <ActionIconBtn label="Edit trailer" onClick={() => openEdit(t)}>
                        <IconEdit />
                      </ActionIconBtn>
                      {canLogReading ? (
                        <ActionIconBtn
                          label="Mark Reading"
                          onClick={() => {
                            setReadingTrailerId(t.id)
                            setReadingOpen(true)
                          }}
                        >
                          <IconTelemetry />
                        </ActionIconBtn>
                      ) : null}
                      {t.recordStatus === 'active' ? (
                        <ActionIconBtn
                          label="Update yard status"
                          onClick={() => openStatusModal(t)}
                        >
                          <IconStatus />
                        </ActionIconBtn>
                      ) : null}
                      {canCheckIn(t) ? (
                        <ActionIconBtn
                          label="Check in at gate"
                          onClick={() => openCheckIn(t)}
                        >
                          <IconCheckIn />
                        </ActionIconBtn>
                      ) : null}
                      {canAssignSlot(t) ? (
                        <ActionIconBtn
                          label={
                            t.slot
                              ? 'Change parking slot'
                              : 'Assign parking slot'
                          }
                          onClick={() => openAssignSlot(t)}
                        >
                          <IconAssignSlot />
                        </ActionIconBtn>
                      ) : null}
                      {t.recordStatus !== 'disabled' ? (
                        <ActionIconBtn
                          label="Disable trailer"
                          tone="danger"
                          onClick={() => {
                            void (async () => {
                              const ok = await confirm({
                                title: 'Disable trailer',
                                message: `Disable ${t.number}? It will leave the yard register active list and cannot check in until re-enabled.`,
                                confirmLabel: 'Disable',
                                tone: 'danger',
                              })
                              if (ok) {
                                try {
                                  await setTrailerRecordStatus(t.id, 'disabled')
                                  success(`${t.number} disabled.`)
                                } catch {
                                  showError(`Could not disable ${t.number}.`)
                                }
                              }
                            })()
                          }}
                        >
                          <IconDisable />
                        </ActionIconBtn>
                      ) : (
                        <ActionIconBtn
                          label="Enable trailer"
                          tone="ok"
                          onClick={() => {
                            void (async () => {
                              const ok = await confirm({
                                title: 'Enable trailer',
                                message: `Enable ${t.number}? It will be available for gate check-in again when off site.`,
                                confirmLabel: 'Enable',
                              })
                              if (ok) {
                                try {
                                  await setTrailerRecordStatus(t.id, 'active')
                                  success(`${t.number} enabled.`)
                                } catch {
                                  showError(`Could not enable ${t.number}.`)
                                }
                              }
                            })()
                          }}
                        >
                          <IconEnable />
                        </ActionIconBtn>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
            {!rows.length ? (
              <tr>
                <td colSpan={8} className="empty">
                  No trailers match the filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        <Pagination
          page={pagination.page}
          setPage={pagination.setPage}
          pageSize={pagination.pageSize}
          setPageSize={pagination.setPageSize}
          total={pagination.total}
          totalPages={pagination.totalPages}
          rangeStart={pagination.rangeStart}
          rangeEnd={pagination.rangeEnd}
          filtersActive={filtersAreActive([
            q,
            trailerFilter,
            recordFilter,
            yardStatusFilter,
            locationFilter,
            devicesFilter,
            tempFilter,
          ])}
        />
      </div>

      <TrailerRegisterModal
        open={formOpen}
        trailer={formTrailer}
        extraDeviceId={formExtraDeviceId}
        onClose={() => {
          setFormOpen(false)
          setFormTrailer(null)
          setFormExtraDeviceId(undefined)
        }}
      />
      <GateCheckInModal
        key={checkInTrailerId ?? 'check-in'}
        open={checkInOpen}
        initialTrailerId={checkInTrailerId}
        onClose={() => {
          setCheckInOpen(false)
          setCheckInTrailerId(null)
        }}
        onCheckedIn={(id, assignedSlot) => {
          if (assignedSlot) {
            navigate(`/trailer/${id}`)
            return
          }
          setAssignTrailerId(id)
          setAssignSlotOpen(true)
        }}
      />
      <AssignSlotModal
        key={assignTrailerId ?? 'pick-trailer'}
        open={assignSlotOpen}
        trailerId={assignTrailerId}
        onClose={() => {
          setAssignSlotOpen(false)
          setAssignTrailerId(null)
        }}
      />
      <UpdateTrailerStatusModal
        key={statusTrailerId ?? 'status'}
        open={statusModalOpen}
        trailerId={statusTrailerId}
        onClose={() => {
          setStatusModalOpen(false)
          setStatusTrailerId(null)
        }}
      />
      <ManualTelemetryModal
        key={readingTrailerId ?? 'reading'}
        open={readingOpen}
        trailerId={readingTrailerId}
        onClose={() => {
          setReadingOpen(false)
          setReadingTrailerId(null)
        }}
      />
      {confirmDialog}
    </div>
  )
}
