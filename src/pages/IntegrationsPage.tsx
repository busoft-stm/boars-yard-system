import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  SITE,
  isThermoKingConnected,
  trailerLocationLabel,
} from '../data/trailers'
import {
  ColumnFilterHeader,
  PlainHeader,
  uniqueOptions,
  filtersAreActive,
  TableResetFilters,
} from '../components/ColumnFilterHeader'
import { Pagination, usePagination } from '../components/Pagination'
import { MaterialIcon } from '../components/MaterialIcon'
import { useSnackbar } from '../components/Snackbar'
import type { ConnStatus, OemIntegration } from '../data/smartEnterprise'
import { useSmartYard } from '../smart/SmartYardContext'
import { useYard } from '../yard/YardContext'

function connectionBadgeClass(status: OemIntegration['connectionStatus']) {
  if (status === 'connected') return 'ok'
  if (status === 'degraded') return 'warn'
  if (status === 'error') return 'critical'
  return 'offline'
}

function apiHealthBadgeClass(health: ConnStatus) {
  if (health === 'online') return 'ok'
  if (health === 'degraded') return 'warn'
  return 'offline'
}

function syncFreshnessSec(lastSync: string): number {
  const m = lastSync.match(/(\d+)\s*(sec|min|hr|hour)/i)
  if (!m) return Number.MAX_SAFE_INTEGER
  const n = parseInt(m[1], 10)
  if (m[2].startsWith('sec')) return n
  if (m[2].startsWith('min')) return n * 60
  return n * 3600
}

function systemOwnClass(system: OemIntegration['system']) {
  if (system.includes('Carrier')) return 'carrier'
  return 'bh'
}

function IntegrationsPageInner() {
  const navigate = useNavigate()
  const { trailers, syncOemTelemetry, syncOtmIdentity } = useYard()
  const { oemIntegrations, syncOemIntegration } = useSmartYard()
  const { success, info, error: showError } = useSnackbar()
  const [systemFilter, setSystemFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [syncFilter, setSyncFilter] = useState('all')
  const [healthFilter, setHealthFilter] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [syncingId, setSyncingId] = useState<string | null>(null)

  const mvpIntegrations = useMemo(
    () => oemIntegrations.filter((i) => i.id !== 'oem-carrier'),
    [oemIntegrations],
  )

  const systemOptions = useMemo(
    () => uniqueOptions(mvpIntegrations.map((i) => i.system)),
    [mvpIntegrations],
  )
  const statusOptions = useMemo(
    () => uniqueOptions(mvpIntegrations.map((i) => i.connectionStatus)),
    [mvpIntegrations],
  )
  const syncOptions = useMemo(
    () => uniqueOptions(mvpIntegrations.map((i) => i.lastSync)),
    [mvpIntegrations],
  )
  const healthOptions = useMemo(
    () => uniqueOptions(mvpIntegrations.map((i) => i.apiHealth)),
    [mvpIntegrations],
  )

  const rows = useMemo(() => {
    return mvpIntegrations.filter((i) => {
      if (systemFilter !== 'all' && i.system !== systemFilter) return false
      if (statusFilter !== 'all' && i.connectionStatus !== statusFilter)
        return false
      if (syncFilter !== 'all' && i.lastSync !== syncFilter) return false
      if (healthFilter !== 'all' && i.apiHealth !== healthFilter) return false
      return true
    })
  }, [mvpIntegrations, systemFilter, statusFilter, syncFilter, healthFilter])

  useEffect(() => {
    if (!rows.length) return
    if (!selectedId || !rows.some((r) => r.id === selectedId)) {
      setSelectedId(rows[0].id)
    }
  }, [rows, selectedId])

  const filterKey = `${systemFilter}|${statusFilter}|${syncFilter}|${healthFilter}`
  const pagination = usePagination(rows, 10, filterKey)

  const connectedCount = mvpIntegrations.filter(
    (i) => i.connectionStatus === 'connected',
  ).length
  const degradedCount = mvpIntegrations.filter(
    (i) => i.connectionStatus === 'degraded',
  ).length
  const trailersSum = mvpIntegrations.reduce(
    (sum, i) => sum + i.connectedTrailers,
    0,
  )

  const freshestSync = useMemo(() => {
    if (!mvpIntegrations.length) return '—'
    return mvpIntegrations.reduce((best, i) =>
      syncFreshnessSec(i.lastSync) < syncFreshnessSec(best.lastSync) ? i : best,
    ).lastSync
  }, [mvpIntegrations])

  const selected = mvpIntegrations.find((i) => i.id === selectedId)

  const linkedTrailers = useMemo(() => {
    if (!selected) return []
    if (selected.id === 'oem-tk') {
      return trailers.filter(isThermoKingConnected)
    }
    return trailers.filter((t) => t.status !== 'Departed')
  }, [selected, trailers])

  async function handleSync(integration: OemIntegration) {
    setSyncingId(integration.id)
    info(`Syncing ${integration.system}…`)
    try {
      syncOemIntegration(integration.id)
      if (integration.id === 'oem-tk') {
        await syncOemTelemetry('thermo_king')
      } else if (integration.id === 'oem-otm') {
        await syncOtmIdentity()
      }
      success(`${integration.system} sync complete.`)
    } catch {
      showError(`${integration.system} sync failed.`)
    } finally {
      setSyncingId(null)
    }
  }

  return (
    <div className="page-enter">
      <div className="page-head">
        <div>
          <div className="eyebrow">TracKing and OTM</div>
          <h1>Integrations</h1>
          <p>
            Connect and sync Thermo King TracKing and Oracle OTM. TracKing
            refreshes reefer temperature, fuel, and alarms. OTM refreshes
            trailer identity.
          </p>
        </div>
        <div className="meta-chip">
          <span className="meta-dot" />
          Last sync · {freshestSync} · {SITE.code}
        </div>
      </div>

      <div className="stats">
        <div className="stat frost">
          <div className="stat-label">Connected integrations</div>
          <div className="stat-value">{connectedCount}</div>
          <div className="stat-note">of {mvpIntegrations.length} configured</div>
        </div>
        <div className="stat warn">
          <div className="stat-label">Degraded</div>
          <div className="stat-value">{degradedCount}</div>
          <div className="stat-note">Needs attention</div>
        </div>
        <div className="stat">
          <div className="stat-label">Connected trailers</div>
          <div className="stat-value">{trailersSum}</div>
          <div className="stat-note">Across all OEM feeds</div>
        </div>
        <div className="stat">
          <div className="stat-label">Last sync freshness</div>
          <div className="stat-value">{freshestSync}</div>
          <div className="stat-note">Most recent poll</div>
        </div>
      </div>

      <div className="panel table-wrap table-wrap-filters">
        <TableResetFilters
          active={filtersAreActive([
            systemFilter,
            statusFilter,
            syncFilter,
            healthFilter,
          ])}
          onReset={() => {
            setSystemFilter('all')
            setStatusFilter('all')
            setSyncFilter('all')
            setHealthFilter('all')
          }}
        />
        <table>
          <thead>
            <tr>
              <th>
                <ColumnFilterHeader
                  label="System"
                  value={systemFilter}
                  options={systemOptions}
                  onChange={setSystemFilter}
                  searchable
                  searchPlaceholder="Search system…"
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Connection status"
                  value={statusFilter}
                  options={statusOptions}
                  onChange={setStatusFilter}
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Last sync"
                  value={syncFilter}
                  options={syncOptions}
                  onChange={setSyncFilter}
                  searchable
                  searchPlaceholder="Search sync…"
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="API health"
                  value={healthFilter}
                  options={healthOptions}
                  onChange={setHealthFilter}
                />
              </th>
              <th>
                <PlainHeader>Connected trailers</PlainHeader>
              </th>
              <th>
                <PlainHeader>Note</PlainHeader>
              </th>
            </tr>
          </thead>
          <tbody>
            {pagination.paginatedItems.map((i) => (
              <tr
                key={i.id}
                className={selectedId === i.id ? 'selected-row' : undefined}
                onClick={() => setSelectedId(i.id)}
                style={{ cursor: 'pointer' }}
              >
                <td>
                  <span className={`own ${systemOwnClass(i.system)}`}>
                    {i.system}
                  </span>
                </td>
                <td>
                  <span
                    className={`badge ${connectionBadgeClass(i.connectionStatus)}`}
                  >
                    {i.connectionStatus}
                  </span>
                </td>
                <td className="trailer-meta">{i.lastSync}</td>
                <td>
                  <span className={`badge ${apiHealthBadgeClass(i.apiHealth)}`}>
                    {i.apiHealth}
                  </span>
                </td>
                <td className="mono">{i.connectedTrailers}</td>
                <td className="trailer-meta">{i.note}</td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={6} className="empty">
                  No integrations match the column filters.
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
            systemFilter,
            statusFilter,
            syncFilter,
            healthFilter,
          ])}
        />
      </div>

      <div className="panel table-wrap" style={{ marginTop: '1rem' }}>
        <div className="panel-head integrations-logs-head">
          <h2>Integration logs</h2>
          <div className="integrations-logs-actions">
            {selected ? (
              <button
                type="button"
                className={`btn btn-otm-sync${syncingId === selected.id ? ' is-syncing' : ''}`}
                onClick={() => void handleSync(selected)}
                disabled={syncingId === selected.id}
                aria-busy={syncingId === selected.id}
              >
                <MaterialIcon
                  name="sync"
                  size={18}
                  className={
                    syncingId === selected.id ? 'btn-otm-sync-spin' : ''
                  }
                />
                {syncingId === selected.id ? 'Syncing…' : 'Sync now'}
              </button>
            ) : null}
            <span className="panel-meta">{selected?.system ?? '—'}</span>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>
                <PlainHeader>Time</PlainHeader>
              </th>
              <th>
                <PlainHeader>Level</PlainHeader>
              </th>
              <th>
                <PlainHeader>Message</PlainHeader>
              </th>
            </tr>
          </thead>
          <tbody>
            {selected?.logs.map((log, idx) => (
              <tr key={`${selected.id}-${idx}`}>
                <td className="trailer-meta">{log.time}</td>
                <td>
                  <span
                    className={`badge ${
                      log.level === 'error'
                        ? 'critical'
                        : log.level === 'warn'
                          ? 'warn'
                          : 'ok'
                    }`}
                  >
                    {log.level}
                  </span>
                </td>
                <td>{log.message}</td>
              </tr>
            ))}
            {!selected?.logs.length ? (
              <tr>
                <td colSpan={3} className="empty">
                  Select an integration to view logs.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {selected && selected.id !== 'oem-otm' ? (
        <div className="panel table-wrap" style={{ marginTop: '1rem' }}>
          <div className="panel-head">
            <h2>Connected trailers</h2>
            <span className="panel-meta">
              {linkedTrailers.length} units on {selected.system}
            </span>
          </div>
          <table>
            <thead>
              <tr>
                <th>
                  <PlainHeader>Trailer</PlainHeader>
                </th>
                <th>
                  <PlainHeader>OEM unit</PlainHeader>
                </th>
                <th>
                  <PlainHeader>Location</PlainHeader>
                </th>
                <th>
                  <PlainHeader>Last OEM sync</PlainHeader>
                </th>
              </tr>
            </thead>
            <tbody>
              {linkedTrailers.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => navigate(`/trailer/${t.id}`)}
                  style={{ cursor: 'pointer' }}
                >
                  <td className="trailer-id">{t.number}</td>
                  <td className="mono">{t.oemUnitId ?? '—'}</td>
                  <td className="mono">{trailerLocationLabel(t)}</td>
                  <td className="trailer-meta">{t.oemLastSync ?? '—'}</td>
                </tr>
              ))}
              {!linkedTrailers.length ? (
                <tr>
                  <td colSpan={4} className="empty">
                    No trailers linked to this feed.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="cta-strip" style={{ marginTop: '1rem' }}>
        <div>
          <div className="eyebrow">Design intent</div>
          <h3>Enhance OTM — do not replace it</h3>
          <p style={{ margin: '0.35rem 0 0', color: 'var(--muted)' }}>
            Trailer identity and carrier remain OTM SoR. Appointment sync is
            later. This platform adds cold-chain visibility via Thermo King
            TracKing.
          </p>
        </div>
      </div>
    </div>
  )
}

export function IntegrationsPage() {
  return <IntegrationsPageInner />
}
