import {
  withMasterDefaults,
  type GateEvent,
  type Movement,
  type TempPoint,
  type TempStatus,
  type Trailer,
} from '../data/trailers'
import { bindSeedRowsToTrailers } from '../data/seedConsistency'
import { buildAllSiteSeeds } from '../data/siteSeeds'
import { normalizeTrailerYardId } from '../data/yards'
import { formatRelativeAgo, formatUsDateTime, formatUsTime } from '../utils/usFormat'

/** Minutes-ago offsets for movement / gate event ordering (newest first). */
const GROVEPORT_MOVEMENT_AGE_MIN = [12, 44, 76, 108, 140, 172, 205, 238, 272, 305]
const GROVEPORT_GATE_AGE_MIN = [12, 54, 98, 142, 186, 230]
const PETERSBURG_MOVEMENT_AGE_MIN = [15, 38, 62, 86, 110, 134]
const PETERSBURG_GATE_AGE_MIN = [14, 52, 96, 140, 184, 228]

function parseLastUpdateMinutes(label: string): number | null {
  if (!label || label === '—') return null
  if (label === 'Just now') return 0
  const min = /^(\d+)\s*min/i.exec(label)
  if (min) return Number(min[1])
  const hr = /^(\d+)\s*hr/i.exec(label)
  if (hr) return Number(hr[1]) * 60
  return 2
}

function buildHistoryWindow(
  points: TempPoint[],
  actual: number | null,
): TempPoint[] {
  const manuals = points.filter((p) => p.source === 'manual')
  if (actual == null) {
    return points
  }
  const labels = ['6h ago', '5h ago', '4h ago', '3h ago', '2h ago', '1h ago', 'Now']
  const autoPoints = points.filter((p) => p.source !== 'manual')
  const base = autoPoints.length ? autoPoints.map((p) => p.actual) : [actual]
  const tail = base.slice(-6)
  while (tail.length < 6) tail.unshift(actual)
  tail.push(actual)
  const windowed: TempPoint[] = labels.map((t, i) => ({
    t,
    actual: Math.round(tail[i]! * 10) / 10,
  }))
  return [...windowed, ...manuals]
}

/** Canonical live sample set — hydrated against the current clock on each reseed. */
export function hydrateTrailerSeed(t: Trailer, now: number): Trailer {
  const onSite = t.status !== 'Departed'
  const arrivedAtMs = onSite
    ? now - Math.max(0.1, t.dwellHours) * 60 * 60 * 1000
    : now - 36 * 60 * 60 * 1000

  const telemetryAgoMin =
    t.telemetry && t.actual != null
      ? (parseLastUpdateMinutes(t.lastUpdate) ?? 2)
      : t.telemetry && t.tempStatus === 'offline'
        ? 47
        : null

  const lastTelemetryAtMs =
    telemetryAgoMin != null ? now - telemetryAgoMin * 60 * 1000 : undefined

  return withMasterDefaults({
    ...t,
    arrivedAtMs,
    arrivedAt: onSite ? formatUsDateTime(new Date(arrivedAtMs)) : t.arrivedAt,
    lastTelemetryAtMs,
    lastUpdate:
      lastTelemetryAtMs != null
        ? formatRelativeAgo(lastTelemetryAtMs, now)
        : t.lastUpdate,
    history: buildHistoryWindow(t.history, t.actual),
  })
}

function hydrateMovement(m: Movement, ageMin: number, now: number): Movement {
  const timeMs = now - ageMin * 60 * 1000
  return {
    ...m,
    yardId: m.yardId ?? normalizeTrailerYardId({ id: m.trailerId, number: m.trailerNumber }),
    timeMs,
    time: formatUsTime(new Date(timeMs)),
  }
}

function hydrateGateEvent(g: GateEvent, ageMin: number, now: number): GateEvent {
  const timeMs = now - ageMin * 60 * 1000
  return {
    ...g,
    yardId: g.yardId ?? normalizeTrailerYardId({ id: g.trailerId, number: g.trailerNumber }),
    timeMs,
    time: formatUsTime(new Date(timeMs)),
  }
}

export function buildLiveSeed(now = Date.now()) {
  const bundles = buildAllSiteSeeds()
  const trailers = bundles
    .flatMap((bundle) => bundle.trailers)
    .map((t) => hydrateTrailerSeed(t, now))

  const movements: Movement[] = []
  const gateEvents: GateEvent[] = []

  for (const bundle of bundles) {
    const siteTrailers = trailers.filter((t) => t.yardId === bundle.yardId)
    const movementAges =
      bundle.yardId === 'ptb'
        ? PETERSBURG_MOVEMENT_AGE_MIN
        : GROVEPORT_MOVEMENT_AGE_MIN
    const gateAges =
      bundle.yardId === 'ptb' ? PETERSBURG_GATE_AGE_MIN : GROVEPORT_GATE_AGE_MIN

    const boundMovements = bindSeedRowsToTrailers(bundle.movements, siteTrailers)
    boundMovements.forEach((m, i) => {
      movements.push(
        hydrateMovement(m, movementAges[i] ?? 360 + i * 20, now),
      )
    })

    const boundGates = bindSeedRowsToTrailers(bundle.gateEvents, siteTrailers)
    boundGates.forEach((g, i) => {
      gateEvents.push(hydrateGateEvent(g, gateAges[i] ?? 240 + i * 30, now))
    })
  }

  return {
    trailers,
    movements: movements.sort((a, b) => (b.timeMs ?? 0) - (a.timeMs ?? 0)),
    gateEvents,
  }
}

export function computeTempStatus(
  actual: number | null,
  setpoint: number | null,
  telemetry: boolean,
): TempStatus {
  if (!telemetry || actual == null) return 'offline'
  if (setpoint === 0) return actual <= 5 ? 'ok' : 'warn'
  const sp = setpoint ?? 34
  const delta = actual - sp
  if (delta >= 5) return 'critical'
  if (delta >= 2) return 'warn'
  return 'ok'
}

export type TelemetryProfile =
  | 'critical'
  | 'warn'
  | 'ok'
  | 'frozen'
  | 'offline'

export function telemetryProfile(t: Trailer): TelemetryProfile {
  if (!t.telemetry) return 'offline'
  if (t.tempStatus === 'offline' && t.actual == null) return 'offline'
  if (t.setpoint === 0) return 'frozen'
  if (t.tempStatus === 'critical') return 'critical'
  if (t.tempStatus === 'warn') return 'warn'
  return 'ok'
}

export function simulateTrailerTelemetry(
  t: Trailer,
  now: number,
): Partial<Trailer> {
  const profile = telemetryProfile(t)

  if (t.lastTelemetrySource === 'manual') {
    const at = t.lastTelemetryAtMs ?? now
    return {
      lastUpdate: formatRelativeAgo(at, now),
    }
  }

  if (!t.telemetry || profile === 'offline') {
    const staleMs = t.lastTelemetryAtMs ?? now - 47 * 60 * 1000
    return {
      lastTelemetryAtMs: staleMs,
      lastUpdate: formatRelativeAgo(staleMs, now),
    }
  }

  const setpoint = t.setpoint ?? 34
  let actual = t.actual ?? setpoint
  const noise = () => (Math.random() - 0.5) * 0.35

  if (profile === 'frozen') {
    actual = Math.max(-2, Math.min(3, actual + noise() * 0.4))
  } else if (profile === 'critical') {
    actual = Math.min(actual + 0.15 + Math.random() * 0.25, setpoint + 8)
  } else if (profile === 'warn') {
    actual = actual + noise() * 0.5 + 0.05
  } else {
    actual = setpoint + noise()
  }

  actual = Math.round(actual * 10) / 10
  const tempStatus = computeTempStatus(actual, setpoint, true)
  const fuelPct =
    t.fuelPct != null
      ? Math.max(
          12,
          Math.round((t.fuelPct - 0.03 - Math.random() * 0.04) * 10) / 10,
        )
      : null

  return {
    actual,
    tempStatus,
    reeferAlarm:
      tempStatus === 'critical' || (t.reeferAlarm && tempStatus !== 'ok'),
    fuelPct,
    lastTelemetryAtMs: now,
    lastUpdate: 'Just now',
    history: buildHistoryWindow(t.history, actual),
    lastTelemetrySource: 'thermo_king',
  }
}
