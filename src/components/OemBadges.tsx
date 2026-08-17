import {
  REEFER_BRAND_META,
  TELEMETRY_SOURCE_META,
  latestTelemetrySource,
  type ReeferBrand,
  type TelemetrySource,
  type Trailer,
} from '../data/trailers'

const SOURCE_TONE: Record<TelemetrySource, string> = {
  thermo_king: 'oem-tk',
  carrier_lynx: 'oem-carrier',
  device: 'oem-device',
  manual: 'offline',
}

export function ReeferBrandBadge({ brand }: { brand: ReeferBrand }) {
  if (brand === 'none') {
    return <span className="badge offline">No reefer</span>
  }
  return (
    <span className={`badge oem-brand ${brand === 'thermo_king' ? 'oem-tk' : 'oem-carrier'}`}>
      {REEFER_BRAND_META[brand]}
    </span>
  )
}

export function TelemetrySourceBadge({
  source,
  compact,
}: {
  source: TelemetrySource
  compact?: boolean
}) {
  return (
    <span className={`badge ${SOURCE_TONE[source]}`}>
      {compact ? TELEMETRY_SOURCE_META[source] : `Source · ${TELEMETRY_SOURCE_META[source]}`}
    </span>
  )
}

export function TrailerTelemetryBadges({
  trailer,
  compact,
}: {
  trailer: Trailer
  compact?: boolean
}) {
  const source = latestTelemetrySource(trailer)
  return (
    <span className="oem-badge-row">
      {trailer.reeferBrand !== 'none' ? (
        <ReeferBrandBadge brand={trailer.reeferBrand} />
      ) : null}
      <TelemetrySourceBadge source={source} compact={compact} />
    </span>
  )
}
