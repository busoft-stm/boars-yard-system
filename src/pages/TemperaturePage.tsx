import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  MVP_TELEMETRY_SOURCES,
  TELEMETRY_SOURCE_META,
  latestTelemetrySource,
  formatDefaultSetpointRange,
  isThermoKingConnected,
  trailerLocationLabel,
  type TempStatus,
} from '../data/trailers'
import { formatDwellShort } from '../utils/usFormat'
import { OwnBadge, StatusBadge, formatTemp } from '../components/Badges'
import { MaterialIcon } from '../components/MaterialIcon'
import { TelemetrySourceBadge } from '../components/OemBadges'
import { ActionIconBtn, IconTelemetry } from '../components/ActionIcons'
import { ManualTelemetryModal } from '../components/ManualTelemetryModal'
import {
  ColumnFilterHeader,
  PlainHeader,
  uniqueOptions,
  filtersAreActive,
  TableResetFilters,
} from '../components/ColumnFilterHeader'
import { Pagination, usePagination } from '../components/Pagination'
import { useSnackbar } from '../components/Snackbar'
import { useSmartYard } from '../smart/SmartYardContext'
import { useYard } from '../yard/YardContext'
import { useAuth } from '../auth/AuthContext'
import { canRecordManualTelemetry } from '../data/users'

const TEMP_LABELS: Record<string, string> = {
  critical: 'Excursion',
  warn: 'Warming',
  offline: 'No signal',
  ok: 'In range',
  na: 'N/A',
}

function oemAlarmHint(t: { reeferAlarm: boolean; tempStatus: TempStatus }) {
  if (!t.reeferAlarm) return null
  if (t.tempStatus === 'critical') return 'A-14 · TEMP_HI'
  return 'E-22 · REEFER'
}

export function TemperaturePage() {
  const navigate = useNavigate()
  const { trailers, metrics: c, syncOemTelemetry, selectedYard } = useYard()
  const { user } = useAuth()
  const canLogReading = user ? canRecordManualTelemetry(user.role) : false
  const { syncOemIntegration, oemIntegrations } = useSmartYard()
  const { success, info, error: showError } = useSnackbar()
  const [trailerFilter, setTrailerFilter] = useState('all')
  const [locationFilter, setLocationFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [fuelFilter, setFuelFilter] = useState('all')
  const [updatedFilter, setUpdatedFilter] = useState('all')
  const [tkSyncing, setTkSyncing] = useState(false)
  const [readingOpen, setReadingOpen] = useState(false)
  const [readingTrailerId, setReadingTrailerId] = useState<string | null>(null)

  const tkIntegration = oemIntegrations.find((i) => i.id === 'oem-tk')

  const coldChainStats = useMemo(() => {
    const tempMonitoring = trailers.filter(
      (t) => t.telemetry || t.tempStatus !== 'na',
    ).length
    const fuelMonitoring = trailers.filter((t) => t.fuelPct != null).length
    const reeferHealth = trailers.filter(
      (t) => t.telemetry && !t.reeferAlarm && t.tempStatus === 'ok',
    ).length
    const lowFuelAlerts = trailers.filter(
      (t) => t.fuelPct != null && t.fuelPct < 25,
    ).length
    const inRange = trailers.filter((t) => t.tempStatus === 'ok').length
    const thermoKingConnected = trailers.filter(isThermoKingConnected).length
    return {
      tempMonitoring,
      fuelMonitoring,
      reeferHealth,
      lowFuelAlerts,
      inRange,
      thermoKingConnected,
    }
  }, [trailers])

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

  const locationOptions = useMemo(
    () =>
      uniqueOptions(
        trailers.map((t) => trailerLocationLabel(t)),
      ),
    [trailers],
  )

  const statusOptions = useMemo(
    () =>
      uniqueOptions(trailers.map((t) => t.tempStatus), (v) => TEMP_LABELS[v] ?? v),
    [trailers],
  )

  const sourceOptions = useMemo(
    () =>
      MVP_TELEMETRY_SOURCES.map((src) => ({
        value: src,
        label: TELEMETRY_SOURCE_META[src],
      })),
    [],
  )

  const fuelOptions = useMemo(() => {
    const opts = [{ value: 'none', label: 'No fuel data' }]
    const buckets = [
      { value: 'low', label: 'Low (<25%)' },
      { value: 'mid', label: '25–50%' },
      { value: 'ok', label: '50–75%' },
      { value: 'high', label: '75%+' },
    ]
    return [...opts, ...buckets]
  }, [])

  const updatedOptions = useMemo(
    () => uniqueOptions(trailers.map((t) => t.lastUpdate)),
    [trailers],
  )

  const rows = useMemo(() => {
    return trailers
      .filter((t) => {
        if (trailerFilter !== 'all') {
          if (trailerFilter.startsWith('own:')) {
            if (t.ownership !== trailerFilter.slice(4)) return false
          } else if (trailerFilter.startsWith('num:')) {
            if (t.number !== trailerFilter.slice(4)) return false
          }
        }
        const loc = trailerLocationLabel(t)
        if (locationFilter !== 'all' && loc !== locationFilter) return false
        if (statusFilter !== 'all' && t.tempStatus !== statusFilter) return false
        if (
          sourceFilter !== 'all' &&
          latestTelemetrySource(t) !== sourceFilter
        ) {
          return false
        }
        if (fuelFilter !== 'all') {
          if (fuelFilter === 'none') {
            if (t.fuelPct != null) return false
          } else if (t.fuelPct == null) {
            return false
          } else if (fuelFilter === 'low' && !(t.fuelPct < 25)) {
            return false
          } else if (fuelFilter === 'mid' && !(t.fuelPct >= 25 && t.fuelPct < 50)) {
            return false
          } else if (fuelFilter === 'ok' && !(t.fuelPct >= 50 && t.fuelPct < 75)) {
            return false
          } else if (fuelFilter === 'high' && !(t.fuelPct >= 75)) {
            return false
          }
        }
        if (updatedFilter !== 'all' && t.lastUpdate !== updatedFilter) return false
        return true
      })
      .sort((a, b) => {
        const rank: Record<TempStatus, number> = {
          critical: 0,
          warn: 1,
          offline: 2,
          na: 3,
          ok: 4,
        }
        return rank[a.tempStatus] - rank[b.tempStatus]
      })
  }, [
    trailers,
    trailerFilter,
    locationFilter,
    statusFilter,
    sourceFilter,
    fuelFilter,
    updatedFilter,
  ])

  const filterKey = `${trailerFilter}|${locationFilter}|${statusFilter}|${sourceFilter}|${fuelFilter}|${updatedFilter}`
  const pagination = usePagination(rows, 10, filterKey)

  const tempTrendNote =
    c.critical > 0
      ? `${c.critical} excursion${c.critical === 1 ? '' : 's'} active — prioritize QA holds`
      : c.warn > 0
        ? `${c.warn} unit${c.warn === 1 ? '' : 's'} warming — watch next hour`
        : `${coldChainStats.inRange} of ${c.onSite} in range`

  const fuelTrendNote =
    coldChainStats.lowFuelAlerts > 0
      ? `${coldChainStats.lowFuelAlerts} below 25% — schedule top-off`
      : coldChainStats.fuelMonitoring > 0
        ? `${Math.round((coldChainStats.fuelMonitoring / c.onSite) * 100)}% fuel telemetry cover`
        : 'Limited fuel data on carrier units'

  async function handleThermoKingSync() {
    setTkSyncing(true)
    info('Syncing Thermo King TracKing fleet…')
    try {
      syncOemIntegration('oem-tk')
      await syncOemTelemetry('thermo_king')
      success(
        `TracKing sync complete · ${coldChainStats.thermoKingConnected} BH reefers refreshed.`,
      )
    } catch {
      showError('TracKing sync failed. Try again or check Integrations.')
    } finally {
      setTkSyncing(false)
    }
  }

  return (
    <div className="page-enter">
      <div className="page-head">
        <div>
          <h1>Cold Chain Monitoring</h1>
          <p>
            Compare actual temperature to the setpoint range. Watch fuel,
            reefer alarms, and feed status. Sync TracKing when you need a
            fresh read.
          </p>
        </div>
        <div className="page-head-actions">
          <button
            type="button"
            className={`btn btn-otm-sync${tkSyncing ? ' is-syncing' : ''}`}
            onClick={() => void handleThermoKingSync()}
            disabled={tkSyncing}
            aria-busy={tkSyncing}
            data-tooltip="Pull latest setpoint, fuel, and alarm data from Thermo King TracKing"
            aria-label="Sync Thermo King TracKing"
          >
            <MaterialIcon
              name="sync"
              size={18}
              className={tkSyncing ? 'btn-otm-sync-spin' : ''}
            />
            {tkSyncing ? 'Syncing…' : 'Sync TracKing'}
          </button>
          <Link to="/integrations" className="btn btn-ghost">
            Integrations
          </Link>
          <div className="meta-chip">
            <span className="meta-dot" />
            TracKing · {tkIntegration?.lastSync ?? '—'} · {selectedYard.asOf}
          </div>
        </div>
      </div>

      <div className="stats stats-6">
        <div className="stat frost">
          <div className="stat-label">Thermo King connected</div>
          <div className="stat-value">{coldChainStats.thermoKingConnected}</div>
          <div className="stat-note">TracKing live on BH reefers</div>
        </div>
        <div className="stat">
          <div className="stat-label">Temperature monitoring</div>
          <div className="stat-value">{coldChainStats.tempMonitoring}</div>
          <div className="stat-note">{c.instrumented} with live telemetry</div>
        </div>
        <div className="stat">
          <div className="stat-label">Fuel monitoring</div>
          <div className="stat-value">{coldChainStats.fuelMonitoring}</div>
          <div className="stat-note">Reefers reporting fuel level</div>
        </div>
        <div className="stat frost">
          <div className="stat-label">Reefer health</div>
          <div className="stat-value">{coldChainStats.reeferHealth}</div>
          <div className="stat-note">In range · no alarm</div>
        </div>
        <div className="stat warn">
          <div className="stat-label">Low fuel alerts</div>
          <div className="stat-value">{coldChainStats.lowFuelAlerts}</div>
          <div className="stat-note">Below 25% threshold</div>
        </div>
        <div className="stat crit">
          <div className="stat-label">Temperature excursions</div>
          <div className="stat-value">{c.critical}</div>
          <div className="stat-note">{c.warn} warming</div>
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Temperature trends</div>
          <div className="stat-value" style={{ fontSize: '1.15rem' }}>
            {c.critical + c.warn > 0 ? 'Elevated' : 'Stable'}
          </div>
          <div className="stat-note">{tempTrendNote}</div>
        </div>
        <div className="stat warn">
          <div className="stat-label">Fuel trends</div>
          <div className="stat-value" style={{ fontSize: '1.15rem' }}>
            {coldChainStats.lowFuelAlerts > 0 ? 'Attention' : 'Normal'}
          </div>
          <div className="stat-note">{fuelTrendNote}</div>
        </div>
        <div className="stat frost">
          <div className="stat-label">No signal / carrier</div>
          <div className="stat-value">{c.offline}</div>
          <div className="stat-note">Manual check candidates</div>
        </div>
        <div className="stat">
          <div className="stat-label">In range</div>
          <div className="stat-value">{coldChainStats.inRange}</div>
          <div className="stat-note">Setpoint within tolerance</div>
        </div>
      </div>

      <div className="panel table-wrap table-wrap-filters">
        <TableResetFilters
          active={filtersAreActive([
            trailerFilter,
            locationFilter,
            statusFilter,
            sourceFilter,
            fuelFilter,
            updatedFilter,
          ])}
          onReset={() => {
            setTrailerFilter('all')
            setLocationFilter('all')
            setStatusFilter('all')
            setSourceFilter('all')
            setFuelFilter('all')
            setUpdatedFilter('all')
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
                  label="Source"
                  value={sourceFilter}
                  options={sourceOptions}
                  onChange={setSourceFilter}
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
                <PlainHeader>Temperature</PlainHeader>
              </th>
              <th>
                <ColumnFilterHeader
                  label="Status"
                  value={statusFilter}
                  options={statusOptions}
                  onChange={setStatusFilter}
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Fuel"
                  value={fuelFilter}
                  options={fuelOptions}
                  onChange={setFuelFilter}
                />
              </th>
              <th>
                <PlainHeader>Dwell</PlainHeader>
              </th>
              <th>
                <ColumnFilterHeader
                  label="Updated"
                  value={updatedFilter}
                  options={updatedOptions}
                  onChange={setUpdatedFilter}
                  searchable
                  searchPlaceholder="Search update…"
                />
              </th>
              {canLogReading ? (
                <th>
                  <PlainHeader>Actions</PlainHeader>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {pagination.paginatedItems.map((t) => {
              const source = latestTelemetrySource(t)
              const alarmHint = oemAlarmHint(t)
              return (
                <tr key={t.id} onClick={() => navigate(`/trailer/${t.id}`)}>
                  <td>
                    <div className="trailer-cell">
                      <span className="trailer-id">{t.number}</span>
                      <span className="trailer-meta">
                        <OwnBadge ownership={t.ownership} /> · {t.carrier}
                        {t.oemUnitId ? ` · ${t.oemUnitId}` : ''}
                      </span>
                    </div>
                  </td>
                  <td>
                    <TelemetrySourceBadge source={source} compact />
                    {t.oemLastSync && source === 'thermo_king' ? (
                      <div className="trailer-meta" style={{ marginTop: 4 }}>
                        OEM {t.oemLastSync}
                      </div>
                    ) : null}
                    {source === 'manual' && t.lastTelemetrySource === 'manual' ? (
                      <div className="trailer-meta" style={{ marginTop: 4 }}>
                        Walk-up reading
                      </div>
                    ) : null}
                  </td>
                  <td className="mono">{trailerLocationLabel(t)}</td>
                  <td>
                    <div className="temp-cell">
                      <span className="temp-main">{formatTemp(t.actual)}</span>
                      <span className="temp-sub">
                        Set {formatDefaultSetpointRange(t)}
                      </span>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={t.tempStatus} />
                    {t.reeferAlarm ? (
                      <div className="temp-sub" style={{ marginTop: 6 }}>
                        Reefer alarm
                        {alarmHint ? ` · ${alarmHint}` : ''}
                      </div>
                    ) : null}
                  </td>
                  <td className="mono">
                    {t.fuelPct == null ? '—' : `${t.fuelPct}%`}
                  </td>
                  <td className="mono">{formatDwellShort(t.dwellHours)}</td>
                  <td className="trailer-meta">{t.lastUpdate}</td>
                  {canLogReading ? (
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="action-icon-row">
                        <ActionIconBtn
                          label="Mark Reading"
                          onClick={() => {
                            setReadingTrailerId(t.id)
                            setReadingOpen(true)
                          }}
                        >
                          <IconTelemetry />
                        </ActionIconBtn>
                      </div>
                    </td>
                  ) : null}
                </tr>
              )
            })}
            {!rows.length ? (
              <tr>
                <td colSpan={canLogReading ? 9 : 8} className="empty">
                  No trailers match the column filters.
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
            trailerFilter,
            locationFilter,
            statusFilter,
            sourceFilter,
            fuelFilter,
            updatedFilter,
          ])}
        />
      </div>
      <ManualTelemetryModal
        key={readingTrailerId ?? 'reading'}
        open={readingOpen}
        trailerId={readingTrailerId}
        onClose={() => {
          setReadingOpen(false)
          setReadingTrailerId(null)
        }}
      />
    </div>
  )
}
