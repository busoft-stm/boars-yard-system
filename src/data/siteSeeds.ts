import { gateEvents, movements, trailers } from './trailers'
import { buildPetersburgSeed } from './petersburgSeed'
import {
  assertSiteSeedsMapped,
  stampSiteSeed,
  type MappedSiteSeed,
} from './seedConsistency'
import { YARD_SITES, type YardId } from './yards'

export type SiteSeedBundle = MappedSiteSeed

function siteFor(yardId: YardId) {
  const site = YARD_SITES.find((y) => y.id === yardId)
  if (!site) throw new Error(`Unknown yard ${yardId}`)
  return site
}

export function buildGroveportSeed(): SiteSeedBundle {
  const site = siteFor('bhd')
  return stampSiteSeed('bhd', site.name, trailers, movements, gateEvents)
}

export function buildPetersburgSiteSeed(): SiteSeedBundle {
  const site = siteFor('ptb')
  const seed = buildPetersburgSeed()
  return stampSiteSeed(
    'ptb',
    site.name,
    seed.trailers,
    seed.movements,
    seed.gateEvents,
  )
}

export function buildAllSiteSeeds(): SiteSeedBundle[] {
  const bundles = [buildGroveportSeed(), buildPetersburgSiteSeed()]
  assertSiteSeedsMapped(bundles)
  return bundles
}
