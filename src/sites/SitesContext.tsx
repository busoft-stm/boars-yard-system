import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  YARD_SITES,
  isSiteSelectable,
  isUsTimezoneId,
  withSiteDefaults,
  type SiteStatus,
  type YardId,
  type YardSite,
} from '../data/yards'
import { db } from '../db/yardDb'

export type SiteEditInput = {
  name: string
  code: string
  city: string
  region: string
  timezone: string
}

type SitesContextValue = {
  sites: YardSite[]
  ready: boolean
  updateSite: (id: string, input: SiteEditInput) => Promise<YardSite>
  setSiteStatus: (id: string, status: SiteStatus) => Promise<YardSite>
}

const SitesContext = createContext<SitesContextValue | null>(null)

export function SitesProvider({ children }: { children: ReactNode }) {
  const [sites, setSites] = useState<YardSite[]>(YARD_SITES)
  const [ready, setReady] = useState(false)

  const refresh = useCallback(async () => {
    const rows = await db.sites.toArray()
    const byId = new Map(rows.map((s) => [s.id, withSiteDefaults(s)]))
    const next = YARD_SITES.map(
      (seed) => byId.get(seed.id) ?? withSiteDefaults(seed),
    )
    setSites(next)
  }, [])

  useEffect(() => {
    let cancelled = false
    refresh()
      .then(() => {
        if (!cancelled) setReady(true)
      })
      .catch(() => {
        if (!cancelled) setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [refresh])

  const updateSite = useCallback(
    async (id: string, input: SiteEditInput) => {
      const existing = await db.sites.get(id as YardId)
      const seed = YARD_SITES.find((s) => s.id === id)
      if (!existing && !seed) throw new Error('Site not found.')
      const name = input.name.trim()
      const code = input.code.trim().toUpperCase()
      if (!name) throw new Error('Enter a site name.')
      if (!code) throw new Error('Enter a site code.')
      if (!isUsTimezoneId(input.timezone.trim())) {
        throw new Error('Select a U.S. timezone.')
      }
      const others = (await db.sites.toArray()).filter((s) => s.id !== id)
      if (others.some((s) => s.code.toUpperCase() === code)) {
        throw new Error('That site code is already in use.')
      }
      const prev = withSiteDefaults(existing ?? seed!)
      const next = withSiteDefaults({
        ...prev,
        name,
        code,
        city: input.city.trim(),
        region: input.region.trim(),
        timezone: input.timezone.trim(),
      })
      await db.sites.put(next)
      if (prev.name !== next.name) {
        const users = await db.users.toArray()
        await db.transaction('rw', db.users, async () => {
          for (const u of users) {
            const sitesList = (u.sites?.length ? u.sites : [u.site]).map((n) =>
              n === prev.name ? next.name : n,
            )
            const site = u.site === prev.name ? next.name : u.site
            if (site !== u.site || sitesList.join('|') !== (u.sites ?? []).join('|')) {
              await db.users.put({ ...u, site, sites: sitesList })
            }
          }
        })
      }
      await refresh()
      return next
    },
    [refresh],
  )

  const setSiteStatus = useCallback(
    async (id: string, status: SiteStatus) => {
      const existing = await db.sites.get(id as YardId)
      const seed = YARD_SITES.find((s) => s.id === id)
      if (!existing && !seed) throw new Error('Site not found.')
      if (status === 'disabled') {
        const enabledCount = sites.filter(
          (s) => s.id !== id && isSiteSelectable(s),
        ).length
        if (enabledCount < 1) {
          throw new Error('At least one site must stay enabled.')
        }
      }
      const next = withSiteDefaults({
        ...(existing ?? seed!),
        status,
      })
      await db.sites.put(next)
      await refresh()
      return next
    },
    [refresh, sites],
  )

  const value = useMemo(
    () => ({
      sites,
      ready,
      updateSite,
      setSiteStatus,
    }),
    [sites, ready, updateSite, setSiteStatus],
  )

  return <SitesContext.Provider value={value}>{children}</SitesContext.Provider>
}

export function useSites() {
  const ctx = useContext(SitesContext)
  if (!ctx) throw new Error('useSites must be used within SitesProvider')
  return ctx
}
