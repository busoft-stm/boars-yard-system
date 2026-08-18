import type { GateEvent, Movement, Trailer } from './trailers'
import { gateEvents, movements, trailers } from './trailers'
import { buildPetersburgSeed } from './petersburgSeed'
import { YARD_SITES, type YardId } from './yards'

export type SiteSeedBundle = {
  yardId: YardId
  siteName: string
  trailers: Trailer[]
  movements: Movement[]
  gateEvents: GateEvent[]
}

function siteFor(yardId: YardId) {
  const site = YARD_SITES.find((s) => s.id === yardId)
  if (!site) throw new Error(`Unknown yard ${yardId}`)
  return site
}

export function buildGroveportSeed(): SiteSeedBundle {
  const site = siteFor('bhd')
  return {
    yardId: 'bhd',
    siteName: site.name,
    trailers: trailers.map((t) => ({
      ...t,
      yardId: 'bhd',
      homeSite: site.name,
    })),
    movements: movements.map((m) => ({ ...m, yardId: 'bhd' })),
    gateEvents: gateEvents.map((g) => ({ ...g, yardId: 'bhd' })),
  }
}

export function buildPetersburgSiteSeed(): SiteSeedBundle {
  const site = siteFor('ptb')
  const seed = buildPetersburgSeed()
  return {
    yardId: 'ptb',
    siteName: site.name,
    trailers: seed.trailers.map((t) => ({
      ...t,
      yardId: 'ptb',
      homeSite: site.name,
    })),
    movements: seed.movements.map((m) => ({ ...m, yardId: 'ptb' })),
    gateEvents: seed.gateEvents.map((g) => ({ ...g, yardId: 'ptb' })),
  }
}

export function buildAllSiteSeeds(): SiteSeedBundle[] {
  return [buildGroveportSeed(), buildPetersburgSiteSeed()]
}
