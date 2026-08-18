import type { Trailer } from './trailers'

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
