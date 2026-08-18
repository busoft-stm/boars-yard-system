export const US_TIMEZONES = [
  { id: 'America/New_York', label: 'Eastern Time (ET)' },
  { id: 'America/Chicago', label: 'Central Time (CT)' },
  { id: 'America/Denver', label: 'Mountain Time (MT)' },
  { id: 'America/Phoenix', label: 'Arizona (MST, no DST)' },
  { id: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { id: 'America/Anchorage', label: 'Alaska Time (AKT)' },
  { id: 'Pacific/Honolulu', label: 'Hawaii Time (HT)' },
] as const

export type UsTimezoneId = (typeof US_TIMEZONES)[number]['id']

const DEFAULT_US_TIMEZONE: UsTimezoneId = 'America/New_York'

export function isUsTimezoneId(value: string): value is UsTimezoneId {
  return US_TIMEZONES.some((z) => z.id === value)
}

export function normalizeUsTimezone(value: string): UsTimezoneId {
  const raw = value.trim()
  if (isUsTimezoneId(raw)) return raw
  const lower = raw.toLowerCase()
  if (lower.includes('hawaii') || lower.includes('honolulu') || lower === 'ht') {
    return 'Pacific/Honolulu'
  }
  if (lower.includes('alaska') || lower.includes('anchorage')) {
    return 'America/Anchorage'
  }
  if (lower.includes('pacific') || lower.includes('los_angeles') || lower === 'pt') {
    return 'America/Los_Angeles'
  }
  if (lower.includes('phoenix') || lower.includes('arizona')) {
    return 'America/Phoenix'
  }
  if (lower.includes('mountain') || lower.includes('denver') || lower === 'mt') {
    return 'America/Denver'
  }
  if (lower.includes('central') || lower.includes('chicago') || lower === 'ct') {
    return 'America/Chicago'
  }
  return DEFAULT_US_TIMEZONE
}

export function usTimezoneLabel(value: string) {
  const id = normalizeUsTimezone(value)
  return US_TIMEZONES.find((z) => z.id === id)?.label ?? 'Eastern Time (ET)'
}

export type YardId = 'bhd' | 'ptb'
export type SiteStatus = 'active' | 'disabled'

export type YardSite = {
  id: YardId
  name: string
  code: string
  region: string
  city: string
  timezone: string
  asOf: string
  status: SiteStatus
}

const DEMO_AS_OF = 'Tue, Jul 14, 2026 · 2:14 PM ET'

export const YARD_SITES: YardSite[] = [
  {
    id: 'ptb',
    name: 'Petersburg, Virginia',
    code: 'PTB',
    region: 'VA',
    city: 'Petersburg',
    timezone: 'America/New_York',
    asOf: DEMO_AS_OF,
    status: 'active',
  },
  {
    id: 'bhd',
    name: 'Groveport, Ohio',
    code: 'GVP',
    region: 'OH',
    city: 'Groveport',
    timezone: 'America/New_York',
    asOf: DEMO_AS_OF,
    status: 'active',
  },
]

export const DEFAULT_YARD_ID: YardId = 'ptb'
export const DEFAULT_YARD =
  YARD_SITES.find((y) => y.id === DEFAULT_YARD_ID) ?? YARD_SITES[0]!

export function withSiteDefaults(s: YardSite): YardSite {
  const seed = YARD_SITES.find((y) => y.id === s.id)
  return {
    id: (seed?.id ?? s.id) as YardId,
    name: s.name.trim() || seed?.name || 'Untitled site',
    code: (s.code.trim() || seed?.code || s.id).toUpperCase(),
    region: s.region.trim() || seed?.region || '',
    city: s.city.trim() || seed?.city || '',
    timezone: normalizeUsTimezone(s.timezone || seed?.timezone || DEFAULT_US_TIMEZONE),
    asOf: s.asOf || seed?.asOf || DEMO_AS_OF,
    status: s.status === 'disabled' ? 'disabled' : 'active',
  }
}

export function isSiteSelectable(s: YardSite) {
  return (s.status ?? 'active') === 'active'
}

export function catalogOf(sites?: YardSite[]) {
  return sites?.length ? sites : YARD_SITES
}

export function isYardId(id: string, catalog?: YardSite[]): id is YardId {
  return catalogOf(catalog).some((y) => y.id === id)
}

export function yardById(id: string, catalog?: YardSite[]): YardSite {
  const pool = catalogOf(catalog)
  return pool.find((y) => y.id === id) ?? pool[0] ?? DEFAULT_YARD
}

/** Preferred yard when booting or correcting selection — honors DEFAULT_YARD_ID when allowed. */
export function defaultSelectableYardId(selectable: YardSite[]): YardId {
  if (selectable.some((y) => y.id === DEFAULT_YARD_ID)) return DEFAULT_YARD_ID
  return (selectable[0]?.id ?? DEFAULT_YARD_ID) as YardId
}

export function yardIdForUserSite(site: string, catalog?: YardSite[]): YardId {
  const pool = catalogOf(catalog)
  const s = site.trim().toLowerCase()
  const match = pool.find(
    (y) =>
      y.id === s ||
      y.code.toLowerCase() === s ||
      y.name.toLowerCase() === s,
  )
  if (match) return match.id
  if (
    s.includes('petersburg') ||
    s === 'ptb' ||
    s.includes('sarasota') ||
    s === 'srq'
  ) {
    return 'ptb'
  }
  if (s.includes('groveport') || s === 'bhd' || s === 'gvp') return 'bhd'
  return DEFAULT_YARD_ID
}

/** Resolve a trailer to Groveport (`bhd`) or Petersburg (`ptb`). Prefix wins over a stale yardId. */
export function normalizeTrailerYardId(t: {
  yardId?: string
  id?: string
  number?: string
  homeSite?: string
}): YardId {
  const hay = `${t.id ?? ''} ${t.number ?? ''}`.toUpperCase()
  if (/(?:GVP|BH)-\d/.test(hay)) return 'bhd'
  if (/(?:^|[^A-Z])PT-\d/.test(` ${hay}`)) return 'ptb'
  const raw = (t.yardId ?? '').toLowerCase()
  if (raw === 'bhd') return 'bhd'
  if (raw === 'ptb' || raw === 'srq') return 'ptb'
  return yardIdForUserSite(t.homeSite ?? '')
}

/**
 * Yards this user may select in the header dropdown.
 * Disabled sites are omitted. Admin sees every enabled site.
 */
export function yardsForUser(
  user: {
    role: string
    site: string
    sites?: string[]
  },
  catalog?: YardSite[],
): YardSite[] {
  const pool = catalogOf(catalog)
  const assigned =
    user.role === 'admin'
      ? [...pool]
      : pool.filter((y) => {
          const names = user.sites?.length ? user.sites : [user.site]
          const ids = new Set(names.map((n) => yardIdForUserSite(n, pool)))
          return ids.has(y.id)
        })
  const enabled = assigned.filter(isSiteSelectable)
  if (enabled.length) return enabled
  const fallback = pool.filter(isSiteSelectable)
  return fallback.length ? fallback : [DEFAULT_YARD]
}
