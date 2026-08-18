import type { GateEvent, Movement, Trailer } from './trailers'
import { defaultLayoutForYard } from './trailers'
import { normalizeTrailerYardId, type YardId } from './yards'

type TrailerRef = Pick<Trailer, 'id' | 'number'> &
  Partial<Pick<Trailer, 'carrier' | 'seal'>>

type SeedRowWithTrailer = {
  trailerId?: string
  trailerNumber?: string
  carrier?: string
  seal?: string
}

/** Keep only rows that point at a real register trailer; sync id + number. */
export function bindSeedRowsToTrailers<T extends SeedRowWithTrailer>(
  rows: T[],
  trailerList: TrailerRef[],
): T[] {
  const byId = new Map(trailerList.map((t) => [t.id, t]))
  const byNumber = new Map(
    trailerList.map((t) => [t.number.trim().toUpperCase(), t]),
  )
  const bound: T[] = []
  for (const row of rows) {
    const fromId = row.trailerId ? byId.get(row.trailerId) : undefined
    const fromNumber = row.trailerNumber
      ? byNumber.get(row.trailerNumber.trim().toUpperCase())
      : undefined
    const trailer = fromId ?? fromNumber
    if (!trailer) {
      if (!row.trailerId && !row.trailerNumber) bound.push(row)
      continue
    }
    bound.push({
      ...row,
      trailerId: trailer.id,
      trailerNumber: trailer.number,
      ...(trailer.carrier != null && row.carrier != null
        ? { carrier: trailer.carrier }
        : {}),
      ...(trailer.seal != null && row.seal != null ? { seal: trailer.seal } : {}),
    })
  }
  return bound
}

const TRAILER_NUMBER_RE = /\b(?:GVP|PT|BH|SR|FTL|PAX|NX|CRL|CX)-\d+\b/gi

export function yardTrailerNumberSet(
  trailers: Array<{ number: string }>,
): Set<string> {
  return new Set(trailers.map((t) => t.number.trim().toUpperCase()))
}

export function textMatchesYardTrailers(
  text: string,
  trailerNumbers: Set<string>,
): boolean {
  const hits = text.match(TRAILER_NUMBER_RE)
  if (!hits) return true
  return hits.every((n) => trailerNumbers.has(n.toUpperCase()))
}

/** Older BHD gate rows used numbers that were never on the register. */
export const LEGACY_GATE_TRAILER_FIX: Record<
  string,
  { trailerId: string; trailerNumber: string; seal?: string; carrier?: string }
> = {
  g2: {
    trailerId: 'gvp-5501',
    trailerNumber: 'GVP-5501',
    seal: 'SL-00000',
  },
  g4: {
    trailerId: 'gvp-9901',
    trailerNumber: 'GVP-9901',
    seal: 'SL-00001',
    carrier: 'Carrier partner',
  },
}

/** Carrier SCAC prefixes → Smart Yard GVP- numbers (ownership stays carrier). */
export const CARRIER_PREFIX_REMAP: Array<{
  oldId: string
  oldNumber: string
  id: string
  number: string
}> = [
  { oldId: 'crl-8821', oldNumber: 'CRL-8821', id: 'gvp-8821', number: 'GVP-8821' },
  { oldId: 'pax-1103', oldNumber: 'PAX-1103', id: 'gvp-1103', number: 'GVP-1103' },
  { oldId: 'ftl-440', oldNumber: 'FTL-440', id: 'gvp-2440', number: 'GVP-2440' },
  { oldId: 'nx-552', oldNumber: 'NX-552', id: 'gvp-1552', number: 'GVP-1552' },
  { oldId: 'cx-9901', oldNumber: 'CX-9901', id: 'gvp-9901', number: 'GVP-9901' },
]

export type MappedSiteSeed = {
  yardId: YardId
  siteName: string
  trailers: Trailer[]
  movements: Movement[]
  gateEvents: GateEvent[]
}

const SLOT_RE = /^([A-Za-z]+)-(\d+)$/

/** Stamp yardId/homeSite and drop movement/gate rows that do not belong to this site's trailers. */
export function stampSiteSeed(
  yardId: YardId,
  siteName: string,
  trailers: Trailer[],
  movements: Movement[],
  gateEvents: GateEvent[],
): MappedSiteSeed {
  const stampedTrailers = trailers.map((t) => ({
    ...t,
    yardId,
    homeSite: siteName,
  }))
  return {
    yardId,
    siteName,
    trailers: stampedTrailers,
    movements: bindSeedRowsToTrailers(movements, stampedTrailers).map((m) => ({
      ...m,
      yardId,
    })),
    gateEvents: bindSeedRowsToTrailers(gateEvents, stampedTrailers).map((g) => ({
      ...g,
      yardId,
    })),
  }
}

export function inferSeedYardId(text: string): YardId {
  const hay = text.toUpperCase()
  if (/(?:^|[^A-Z])PT-\d/.test(` ${hay}`) || hay.includes('PETERSBURG') || hay.includes('SN-SR')) {
    return 'ptb'
  }
  return 'bhd'
}

function slotInLayout(slot: string | null, layout: ReturnType<typeof defaultLayoutForYard>) {
  if (!slot) return true
  const match = SLOT_RE.exec(slot.trim())
  if (!match) return true
  const zoneId = match[1]!.toUpperCase()
  const index = Number(match[2])
  const zone = layout.zones.find((z) => z.id.toUpperCase() === zoneId)
  if (!zone) return false
  return index >= 1 && index <= zone.slotCount
}

/** Throw if any seeded trailer, movement, or gate is on the wrong site. */
export function assertSiteSeedsMapped(bundles: MappedSiteSeed[]) {
  const errors: string[] = []
  const ids = new Set<string>()
  const numbers = new Set<string>()
  const moveIds = new Set<string>()
  const gateIds = new Set<string>()

  for (const bundle of bundles) {
    const layout = defaultLayoutForYard(bundle.yardId)
    const siteIds = new Set(bundle.trailers.map((t) => t.id))
    const siteNums = new Set(bundle.trailers.map((t) => t.number.trim().toUpperCase()))
    const usedSlots = new Set<string>()

    for (const t of bundle.trailers) {
      if (t.yardId !== bundle.yardId) {
        errors.push(`${t.number}: yardId ${t.yardId} ≠ ${bundle.yardId}`)
      }
      if (t.homeSite !== bundle.siteName) {
        errors.push(`${t.number}: homeSite "${t.homeSite}" ≠ "${bundle.siteName}"`)
      }
      if (normalizeTrailerYardId(t) !== bundle.yardId) {
        errors.push(`${t.number}: prefix maps to ${normalizeTrailerYardId(t)}, not ${bundle.yardId}`)
      }
      if (ids.has(t.id)) errors.push(`duplicate trailer id ${t.id}`)
      ids.add(t.id)
      const num = t.number.trim().toUpperCase()
      if (numbers.has(num)) errors.push(`duplicate trailer number ${t.number}`)
      numbers.add(num)
      if (!slotInLayout(t.slot, layout)) {
        errors.push(`${t.number}: slot ${t.slot} is outside ${bundle.siteName} layout`)
      }
      if (t.slot && usedSlots.has(t.slot)) {
        errors.push(`${bundle.siteName}: slot ${t.slot} assigned twice`)
      }
      if (t.slot) usedSlots.add(t.slot)
    }

    for (const m of bundle.movements) {
      if (moveIds.has(m.id)) errors.push(`duplicate movement id ${m.id}`)
      moveIds.add(m.id)
      if (m.yardId !== bundle.yardId) {
        errors.push(`movement ${m.id}: yardId ${m.yardId} ≠ ${bundle.yardId}`)
      }
      if (!siteIds.has(m.trailerId) || !siteNums.has(m.trailerNumber.trim().toUpperCase())) {
        errors.push(`movement ${m.id}: ${m.trailerNumber} is not on ${bundle.siteName}`)
      }
    }

    for (const g of bundle.gateEvents) {
      if (gateIds.has(g.id)) errors.push(`duplicate gate id ${g.id}`)
      gateIds.add(g.id)
      if (g.yardId !== bundle.yardId) {
        errors.push(`gate ${g.id}: yardId ${g.yardId} ≠ ${bundle.yardId}`)
      }
      if (!siteIds.has(g.trailerId) || !siteNums.has(g.trailerNumber.trim().toUpperCase())) {
        errors.push(`gate ${g.id}: ${g.trailerNumber} is not on ${bundle.siteName}`)
      }
    }
  }

  if (errors.length) {
    throw new Error(`Site seed mapping errors (${errors.length}):\n- ${errors.join('\n- ')}`)
  }
}
