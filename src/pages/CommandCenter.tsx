import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  SITE,
  isThermoKingConnected,
  trailerHasOpsHold,
  displayYardStatus,
  trailerLocationLabel,
} from '../data/trailers'
import { OwnBadge, StatusBadge, formatTemp } from '../components/Badges'
import { useYard } from '../yard/YardContext'
import {
  MiniBarChart,
  MiniLineChart,
  MiniPieChart,
} from '../components/DashCharts'
import { OpsKpiCard } from '../components/OpsKpiCard'
import {
  useExceptions,
  type ExceptionRow,
} from '../exceptions/ExceptionsContext'
import { PLAYBOOK_DEFS, type PlaybookKind } from '../exceptions/playbooks'

function defaultOwner(playbook: PlaybookKind) {
  const def = PLAYBOOK_DEFS[playbook]
  if (def.preferQaRole) return 'QA'
  if (playbook === 'fuel') return 'Yard Ops'
  if (playbook === 'device_offline') return 'QA / Admin'
  return 'Yard Ops'
}

function slaTone(
  row: ExceptionRow,
): 'critical' | 'warn' | 'info' {
  if (!row.assigneeId && row.severity === 'critical') return 'critical'
  if (!row.assigneeId) return 'warn'
  if (row.status === 'inspecting') return 'warn'
  return 'info'
}

function slaLabel(row: ExceptionRow) {
  if (!row.assigneeId && row.severity === 'critical') {
    return `Overdue risk · ${row.slaMin}m`
  }
  if (!row.assigneeId) return `Unassigned · ${row.slaMin}m`
  if (row.status === 'inspecting') return `Inspecting · ${row.slaMin}m`
  return `${row.assignee} · ${row.slaMin}m SLA`
}

export function CommandCenter() {
  const navigate = useNavigate()
  const { trailers, gateEvents, metrics: m, getTrailer } = useYard()
  const { rows: exceptionRows } = useExceptions()

  const onSiteTrailers = useMemo(
    () =>
      trailers.filter(
        (t) => t.recordStatus === 'active' && t.status !== 'Departed',
      ),
    [trailers],
  )

  const mvpStats = useMemo(() => {
    const inRange = onSiteTrailers.filter((t) => t.tempStatus === 'ok').length
    const warming = onSiteTrailers.filter((t) => t.tempStatus === 'warn').length
    const excursion = onSiteTrailers.filter(
      (t) => t.tempStatus === 'critical',
    ).length
    const noSignal = onSiteTrailers.filter(
      (t) => t.tempStatus === 'offline',
    ).length
    const reeferAlarms = onSiteTrailers.filter((t) => t.reeferAlarm).length
    const qaHolds = onSiteTrailers.filter(
      (t) => t.opsHold === 'qa' || t.status === 'QA hold',
    ).length
    const trackingConnected = onSiteTrailers.filter(isThermoKingConnected).length
    const lowFuel = onSiteTrailers.filter(
      (t) => t.fuelPct != null && t.fuelPct < 25,
    ).length
    return {
      inRange,
      warming,
      excursion,
      noSignal,
      reeferAlarms,
      qaHolds,
      trackingConnected,
      lowFuel,
    }
  }, [onSiteTrailers])

  const openExceptionRows = useMemo(
    () =>
      exceptionRows
        .filter((r) => r.status !== 'resolved')
        .sort((a, b) => {
          const sev = { critical: 0, warn: 1, offline: 2 }
          const unassigned = Number(Boolean(a.assigneeId)) - Number(Boolean(b.assigneeId))
          if (unassigned !== 0) return unassigned
          return sev[a.severity] - sev[b.severity]
        }),
    [exceptionRows],
  )

  const slaSummary = useMemo(() => {
    const unassigned = openExceptionRows.filter((r) => !r.assigneeId)
    const overdue = unassigned.filter((r) => r.severity === 'critical')
    const assigned = openExceptionRows.filter((r) => r.assigneeId)
    const byOwner = new Map<string, number>()
    for (const row of assigned) {
      const name = row.assignee ?? 'Assigned'
      byOwner.set(name, (byOwner.get(name) ?? 0) + 1)
    }
    return { unassigned, overdue, assigned, byOwner }
  }, [openExceptionRows])

  const hot = useMemo(
    () =>
      onSiteTrailers
        .filter(
          (t) =>
            t.tempStatus === 'critical' ||
            t.tempStatus === 'warn' ||
            t.tempStatus === 'offline' ||
            t.reeferAlarm ||
            trailerHasOpsHold(t) ||
            (t.fuelPct != null && t.fuelPct < 25),
        )
        .slice(0, 6),
    [onSiteTrailers],
  )

  const liveGate = gateEvents.filter((g) => g.status !== 'cleared')

  const zoneBarData = useMemo(
    () =>
      m.byZone
        .filter((z) => z.zone !== 'Dock' && z.zone !== 'Gate')
        .map((z, i) => ({
          label: z.zone,
          value: z.used,
          color: ['#730010', '#a6192e', '#8a7449', '#42683d'][i % 4],
        })),
    [m.byZone],
  )

  const tempPieSlices = useMemo(
    () => [
      { label: 'In range', value: mvpStats.inRange, color: '#42683d' },
      { label: 'Warming', value: mvpStats.warming, color: '#ab965d' },
      { label: 'Excursion', value: mvpStats.excursion, color: '#a6192e' },
      { label: 'No signal', value: mvpStats.noSignal, color: '#6b645a' },
    ],
    [mvpStats],
  )

  const gateFlowLine = useMemo(() => {
    const hours = ['6a', '8a', '10a', '12p', '2p', '4p']
    const base = Math.max(2, Math.round(gateEvents.length / 2))
    const shape = [0.55, 0.8, 1.15, 1.35, 1.1, 0.75]
    return hours.map((label, i) => ({
      label,
      value: Math.max(1, Math.round(base * shape[i]!)),
    }))
  }, [gateEvents.length])

  const dwellBarData = useMemo(() => {
    const buckets = [
      { label: '<4h', min: 0, max: 4, color: '#42683d' },
      { label: '4–8h', min: 4, max: 8, color: '#8a7449' },
      { label: '8–12h', min: 8, max: 12, color: '#ab965d' },
      { label: '>12h', min: 12, max: 999, color: '#a6192e' },
    ]
    return buckets.map((b) => ({
      label: b.label,
      value: onSiteTrailers.filter(
        (t) => t.dwellHours >= b.min && t.dwellHours < b.max,
      ).length,
      color: b.color,
    }))
  }, [onSiteTrailers])

  const fuelLineData = useMemo(() => {
    const hours = ['6a', '8a', '10a', '12p', '2p', '4p']
    const fueled = onSiteTrailers.filter((t) => t.fuelPct != null)
    const avg =
      fueled.length === 0
        ? 55
        : Math.round(
            fueled.reduce((s, t) => s + (t.fuelPct ?? 0), 0) / fueled.length,
          )
    const drift = [-6, -3, 1, 0, -2, -4]
    return hours.map((label, i) => ({
      label,
      value: Math.max(15, Math.min(95, avg + drift[i]!)),
    }))
  }, [onSiteTrailers])

  const ownershipPie = useMemo(() => {
    let bh = 0
    let carrier = 0
    for (const t of onSiteTrailers) {
      if (t.ownership === 'bh') bh += 1
      else carrier += 1
    }
    return [
      { label: 'BH-owned', value: bh, color: '#a6192e' },
      { label: 'Carrier', value: carrier, color: '#8a7449' },
    ]
  }, [onSiteTrailers])

  const facilityZones = useMemo(() => {
    const zones = m.byZone.filter(
      (z) => z.zone !== 'Dock' && z.zone !== 'Gate',
    )
    const primaryOrder = ['A', 'B', 'C', 'D']
    const primary = primaryOrder
      .map((id) => zones.find((z) => z.zone === id))
      .filter((z): z is NonNullable<typeof z> => z != null)
    const extra = zones.filter((z) => !primaryOrder.includes(z.zone))
    return { primary, extra }
  }, [m.byZone])

  function zoneBarTone(zone: string, index: number) {
    if (zone === 'A' || zone === 'B') return 'maroon'
    if (zone === 'C' || zone === 'D') return 'olive'
    return index % 2 === 0 ? 'maroon' : 'olive'
  }

  function zoneTip(z: { zone: string; used: number; total: number }) {
    const pct = Math.round((z.used / Math.max(1, z.total)) * 100)
    return `Zone ${z.zone} · ${z.used} of ${z.total} slots (${pct}%)`
  }

  function attentionDetail(t: (typeof onSiteTrailers)[number]) {
    const bits: string[] = [displayYardStatus(t), trailerLocationLabel(t)]
    if (t.tempStatus !== 'na') bits.push(formatTemp(t.actual))
    if (t.reeferAlarm) bits.push('Reefer alarm')
    if (t.fuelPct != null && t.fuelPct < 25) bits.push(`Fuel ${t.fuelPct}%`)
    if (t.tempStatus === 'offline') bits.push('No signal')
    return bits.join(' · ')
  }

  return (
    <div className="page-enter ops-dash">
      <div className="page-head">
        <div>
          <div className="eyebrow">{SITE.name}</div>
          <h1>Dashboard</h1>
          <p>
            Review site occupancy, Cold Chain status, and open exceptions.
            See who owns each task and the SLA, then jump to the page that
            does the work.
          </p>
        </div>
        <div className="meta-chip">
          <span className="meta-dot" />
          Live · {SITE.asOf}
        </div>
      </div>

      <div className="ops-kpi-grid ops-kpi-grid-5">
        <OpsKpiCard
          label="On site"
          value={m.onSite}
          note={`${m.parked} parked · ${m.capacity} slots`}
          onClick={() => navigate('/trailers')}
        />
        <OpsKpiCard
          label="Yard occupancy"
          value={`${m.occupancy}%`}
          note="Open Yards for zone / slot map"
          onClick={() => navigate('/yards')}
        />
        <OpsKpiCard
          label="Temp excursions"
          value={mvpStats.excursion}
          note={`${mvpStats.warming} warming · QA owns temp`}
          alert={mvpStats.excursion > 0}
          onClick={() => navigate('/temperature')}
        />
        <OpsKpiCard
          label="Open exceptions"
          value={openExceptionRows.length}
          note={
            slaSummary.overdue.length
              ? `${slaSummary.overdue.length} overdue risk · assign owner`
              : slaSummary.unassigned.length
                ? `${slaSummary.unassigned.length} unassigned`
                : 'Playbook in progress'
          }
          alert={openExceptionRows.length > 0}
          onClick={() => navigate('/exceptions')}
        />
        <OpsKpiCard
          label="Low fuel"
          value={mvpStats.lowFuel}
          note="Below 25% · Yard Ops owns fuel"
          alert={mvpStats.lowFuel > 0}
          onClick={() => navigate('/exceptions')}
        />
      </div>

      <div className="ops-section-head">
        <h3>Cold Chain status · TracKing</h3>
        <Link to="/temperature">Open Cold Chain</Link>
      </div>
      <div className="ops-kpi-grid ops-kpi-grid-coverage">
        <OpsKpiCard
          className="compact"
          label="In range"
          value={mvpStats.inRange}
          note="Actual vs setpoint"
          onClick={() => navigate('/temperature')}
        />
        <OpsKpiCard
          className="compact"
          label="Warming"
          value={mvpStats.warming}
          note="SLA 45 min · QA"
          warn={mvpStats.warming > 0}
          onClick={() => navigate('/exceptions')}
        />
        <OpsKpiCard
          className="compact"
          label="No signal"
          value={mvpStats.noSignal}
          note="Stale feed · QA / Admin"
          warn={mvpStats.noSignal > 0}
          onClick={() => navigate('/exceptions')}
        />
        <OpsKpiCard
          className="compact"
          label="Reefer alarms"
          value={mvpStats.reeferAlarms}
          note="SLA 15 min · QA"
          alert={mvpStats.reeferAlarms > 0}
          onClick={() => navigate('/exceptions')}
        />
        <OpsKpiCard
          className="compact"
          label="QA hold"
          value={mvpStats.qaHolds}
          note="Product at risk"
          warn={mvpStats.qaHolds > 0}
          onClick={() => navigate('/exceptions')}
        />
        <OpsKpiCard
          className="compact"
          label="TracKing"
          value={mvpStats.trackingConnected}
          note="Connected BH reefers"
          onClick={() => navigate('/temperature')}
        />
      </div>

      <section className="ops-zone-panel">
        <div className="ops-section-head">
          <h3>Facility zone occupancy</h3>
          <Link to="/yards">View layout</Link>
        </div>
        <div className="ops-zone-grid">
          {facilityZones.primary.map((z, i) => (
            <button
              key={z.zone}
              type="button"
              className="ops-zone-item"
              data-tooltip={zoneTip(z)}
              onClick={() => navigate('/yards')}
            >
              <div className="ops-zone-item-top">
                <span className="ops-zone-name">Zone {z.zone}</span>
                <strong className="ops-zone-count">
                  {z.used}/{z.total}
                </strong>
              </div>
              <div className={`ops-zone-track tone-${zoneBarTone(z.zone, i)}`}>
                <i
                  style={{
                    width: `${Math.min(
                      100,
                      (z.used / Math.max(1, z.total)) * 100,
                    )}%`,
                  }}
                />
              </div>
            </button>
          ))}
        </div>
        {facilityZones.extra.length ? (
          <>
            <div className="ops-zone-divider" role="presentation" />
            <div className="ops-zone-grid ops-zone-grid-extra">
              {facilityZones.extra.map((z, i) => (
                <button
                  key={z.zone}
                  type="button"
                  className="ops-zone-item"
                  data-tooltip={zoneTip(z)}
                  onClick={() => navigate('/yards')}
                >
                  <div className="ops-zone-item-top">
                    <span className="ops-zone-name">Zone {z.zone}</span>
                    <strong className="ops-zone-count">
                      {z.used}/{z.total}
                    </strong>
                  </div>
                  <div
                    className={`ops-zone-track tone-${zoneBarTone(z.zone, i)}`}
                  >
                    <i
                      style={{
                        width: `${Math.min(
                          100,
                          (z.used / Math.max(1, z.total)) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </>
        ) : null}
      </section>

      <section className="ops-charts-band" style={{ marginTop: '0.75rem' }}>
        <div className="ops-section-head">
          <h3>Operational charts</h3>
          <Link to="/temperature">Cold Chain</Link>
        </div>
        <div className="ops-charts-grid">
          <article className="ops-chart-card">
            <div className="ops-chart-card-head">
              <h4>Zone occupancy</h4>
              <span>Bar · trailers parked</span>
            </div>
            <MiniBarChart
              data={zoneBarData}
              unit=" parked"
              ariaLabel="Trailers parked by zone"
            />
          </article>

          <article className="ops-chart-card">
            <div className="ops-chart-card-head">
              <h4>Cold-chain status</h4>
              <span>Pie · In range / Warming / Excursion / No signal</span>
            </div>
            <MiniPieChart
              slices={tempPieSlices}
              centerLabel="on site"
              ariaLabel="Cold-chain status mix"
            />
          </article>

          <article className="ops-chart-card">
            <div className="ops-chart-card-head">
              <h4>Gate volume (today)</h4>
              <span>Line · events by hour</span>
            </div>
            <MiniLineChart
              data={gateFlowLine}
              unit=" events"
              ariaLabel="Gate events by hour"
              accent="#730010"
            />
          </article>

          <article className="ops-chart-card">
            <div className="ops-chart-card-head">
              <h4>Dwell distribution</h4>
              <span>Bar · hours on site</span>
            </div>
            <MiniBarChart
              data={dwellBarData}
              unit=" trailers"
              ariaLabel="Trailer dwell time distribution"
            />
          </article>

          <article className="ops-chart-card">
            <div className="ops-chart-card-head">
              <h4>Avg reefer fuel</h4>
              <span>Line · tank % trend</span>
            </div>
            <MiniLineChart
              data={fuelLineData}
              unit="%"
              ariaLabel="Average reefer fuel trend"
              accent="#8a7449"
            />
          </article>

          <article className="ops-chart-card">
            <div className="ops-chart-card-head">
              <h4>Ownership mix</h4>
              <span>Pie · BH vs carrier</span>
            </div>
            <MiniPieChart
              slices={ownershipPie}
              centerLabel="trailers"
              ariaLabel="Ownership mix"
            />
          </article>
        </div>
      </section>

      <section className="ops-panel">
        <div className="ops-section-head inset">
          <h3>Open exceptions</h3>
          <Link to="/exceptions">Playbook queue</Link>
        </div>
        <div className="ops-alert-list">
          {openExceptionRows.slice(0, 6).map((row) => {
            const trailer = getTrailer(row.trailerId)
            const owner = row.assignee ?? `Needs ${defaultOwner(row.playbook)}`
            return (
              <Link
                key={row.id}
                to="/exceptions"
                className="ops-alert-row"
              >
                <span
                  className={`ops-alert-dot ${
                    row.severity === 'critical'
                      ? 'critical'
                      : row.severity === 'warn'
                        ? 'warn'
                        : 'info'
                  }`}
                />
                <div className="ops-alert-copy">
                  <strong>
                    {trailer?.number ?? row.trailerId} · {row.reason}
                  </strong>
                  <span>
                    {owner} · SLA {row.slaMin} min · {row.status}
                  </span>
                </div>
                <span className={`ops-alert-badge ${slaTone(row)}`}>
                  {slaLabel(row)}
                </span>
              </Link>
            )
          })}
          {!openExceptionRows.length ? (
            <div className="empty" style={{ padding: '1rem 1.15rem' }}>
              No open exceptions
            </div>
          ) : null}
        </div>
      </section>

      <div className="ops-tri-grid">
        <section className="ops-panel">
          <div className="ops-section-head inset">
            <h3>Needs attention</h3>
            <Link to="/temperature">Cold Chain</Link>
          </div>
          <div className="ops-feed-list">
            {hot.map((t) => (
              <button
                key={t.id}
                type="button"
                className="ops-feed-row"
                onClick={() => navigate(`/trailer/${t.id}`)}
              >
                <span
                  className={`ops-alert-dot ${
                    t.tempStatus === 'critical' ||
                    t.reeferAlarm ||
                    t.status.includes('hold')
                      ? 'critical'
                      : t.tempStatus === 'warn' ||
                          t.tempStatus === 'offline' ||
                          (t.fuelPct != null && t.fuelPct < 25)
                        ? 'warn'
                        : 'info'
                  }`}
                />
                <div className="ops-alert-copy">
                  <strong>
                    {t.number} <OwnBadge ownership={t.ownership} />
                  </strong>
                  <span>{attentionDetail(t)}</span>
                </div>
                <StatusBadge status={t.tempStatus} />
              </button>
            ))}
            {!hot.length ? (
              <div className="empty" style={{ padding: '1rem 1.15rem' }}>
                No excursion, warming, alarm, hold, or low-fuel units
              </div>
            ) : null}
          </div>
        </section>

        <section className="ops-panel">
          <div className="ops-section-head inset">
            <h3>Gate activity</h3>
            <Link to="/gate">Gates</Link>
          </div>
          <div className="ops-feed-list">
            {(liveGate.length ? liveGate : gateEvents.slice(0, 4)).map((g) => (
              <button
                key={g.id}
                type="button"
                className="ops-feed-row"
                onClick={() => navigate(`/trailer/${g.trailerId}`)}
              >
                <span
                  className={`ops-alert-dot ${
                    g.status === 'held'
                      ? 'critical'
                      : g.direction === 'in'
                        ? 'info'
                        : 'warn'
                  }`}
                />
                <div className="ops-alert-copy">
                  <strong>
                    {g.direction === 'in' ? 'IN' : 'OUT'} · {g.trailerNumber}
                  </strong>
                  <span>
                    {g.time} · {g.lane} · {g.carrier}
                  </span>
                </div>
                <span
                  className={`ops-alert-badge ${
                    g.status === 'held'
                      ? 'critical'
                      : g.status === 'processing'
                        ? 'warn'
                        : 'info'
                  }`}
                >
                  {g.status}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="ops-panel">
          <div className="ops-section-head inset">
            <h3>Exception ownership & SLA</h3>
            <Link to="/exceptions">Escalate</Link>
          </div>
          <div className="ops-feed-list">
            <button
              type="button"
              className="ops-feed-row"
              onClick={() => navigate('/exceptions')}
            >
              <span
                className={`ops-alert-dot ${
                  slaSummary.overdue.length ? 'critical' : 'info'
                }`}
              />
              <div className="ops-alert-copy">
                <strong>Overdue / missed response</strong>
                <span>Critical and still unassigned — Site Lead escalates</span>
              </div>
              <span
                className={`ops-alert-badge ${
                  slaSummary.overdue.length ? 'critical' : 'info'
                }`}
              >
                {slaSummary.overdue.length}
              </span>
            </button>
            <button
              type="button"
              className="ops-feed-row"
              onClick={() => navigate('/exceptions')}
            >
              <span
                className={`ops-alert-dot ${
                  slaSummary.unassigned.length ? 'warn' : 'info'
                }`}
              />
              <div className="ops-alert-copy">
                <strong>Unassigned</strong>
                <span>QA owns temp / reefer; Yard Ops owns fuel</span>
              </div>
              <span
                className={`ops-alert-badge ${
                  slaSummary.unassigned.length ? 'warn' : 'info'
                }`}
              >
                {slaSummary.unassigned.length}
              </span>
            </button>
            {Array.from(slaSummary.byOwner.entries()).map(([name, count]) => (
              <button
                key={name}
                type="button"
                className="ops-feed-row"
                onClick={() => navigate('/exceptions')}
              >
                <span className="ops-alert-dot info" />
                <div className="ops-alert-copy">
                  <strong>{name}</strong>
                  <span>Assigned · watch SLA until resolve</span>
                </div>
                <span className="ops-alert-badge info">{count}</span>
              </button>
            ))}
            {!openExceptionRows.length ? (
              <div className="empty" style={{ padding: '1rem 1.15rem' }}>
                Queue is clear
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <footer className="ops-pilot">
        <div className="ops-pilot-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/yards')}
          >
            Open Yards
          </button>
          <button
            type="button"
            className="btn btn-ghost ops-pilot-secondary"
            onClick={() => navigate('/temperature')}
          >
            Cold Chain
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => navigate('/exceptions')}
          >
            Exceptions
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => navigate('/gate')}
          >
            Gates
          </button>
        </div>
      </footer>
    </div>
  )
}
