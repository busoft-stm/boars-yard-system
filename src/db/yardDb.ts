import Dexie, { type EntityTable } from 'dexie'
import type { AuthUser } from '../auth/types'
import {
  PETERSBURG_YARD_LAYOUT,
  defaultLayoutForYard,
  normalizeYardLayout,
  withMasterDefaults,
  type GateEvent,
  type Movement,
  type Trailer,
  type YardLayout,
} from '../data/trailers'
import { seedUsers, type ManagedUser, DEFAULT_USER_PASSWORD, DEFAULT_USER_SITE, GROVEPORT_SITE, PETERSBURG_SITE, normalizeUserSite, normalizeUserSites } from '../data/users'
import { seedDevices, type YardDevice } from '../data/platform'
import { DEFAULT_YARD_ID, YARD_SITES, withSiteDefaults, normalizeTrailerYardId, type YardId, type YardSite } from '../data/yards'
import {
  bindSeedRowsToTrailers,
  CARRIER_PREFIX_REMAP,
  LEGACY_GATE_TRAILER_FIX,
} from '../data/seedConsistency'
import { buildLiveSeed } from './liveSeed'

type MetaRow = { key: string; value: string }

class BoarsHeadYardDB extends Dexie {
  users!: EntityTable<ManagedUser, 'id'>
  trailers!: EntityTable<Trailer, 'id'>
  movements!: EntityTable<Movement, 'id'>
  gateEvents!: EntityTable<GateEvent, 'id'>
  devices!: EntityTable<YardDevice, 'id'>
  sites!: EntityTable<YardSite, 'id'>
  meta!: EntityTable<MetaRow, 'key'>

  constructor() {
    super('BoarsHeadSmartYard')
    this.version(1).stores({
      users: 'id, email, role, status',
      trailers: 'id, number, status, slot, zone',
      movements: 'id, trailerId, time',
      gateEvents: 'id, trailerId, time',
      meta: 'key',
    })
    this.version(2).stores({
      users: 'id, email, role, status',
      trailers: 'id, number, status, slot, zone',
      movements: 'id, trailerId, time',
      gateEvents: 'id, trailerId, time',
      devices: 'id, kind, health, status',
      meta: 'key',
    })
    this.version(3)
      .stores({
        users: 'id, email, role, status',
        trailers: 'id, number, status, recordStatus, slot, zone',
        movements: 'id, trailerId, time',
        gateEvents: 'id, trailerId, time',
        devices: 'id, kind, health, status',
        meta: 'key',
      })
      .upgrade(async (tx) => {
        await tx
          .table('trailers')
          .toCollection()
          .modify((t: { recordStatus?: string }) => {
            if (!t.recordStatus) t.recordStatus = 'active'
          })
      })
    this.version(4)
      .stores({
        users: 'id, email, role, status',
        trailers: 'id, number, status, recordStatus, slot, zone, yardId',
        movements: 'id, trailerId, time, yardId',
        gateEvents: 'id, trailerId, time, yardId',
        devices: 'id, kind, health, status',
        meta: 'key',
      })
      .upgrade(async (tx) => {
        const stamp = (row: {
          yardId?: string
          id?: string
          trailerId?: string
          trailerNumber?: string
          number?: string
          homeSite?: string
        }) => {
          if (!row.yardId) {
            row.yardId = normalizeTrailerYardId({
              yardId: row.yardId,
              id: row.trailerId ?? row.id,
              number: row.trailerNumber ?? row.number,
              homeSite: row.homeSite,
            })
          }
        }
        await tx.table('trailers').toCollection().modify(stamp)
        await tx.table('movements').toCollection().modify(stamp)
        await tx.table('gateEvents').toCollection().modify(stamp)
      })
    this.version(5).stores({
      users: 'id, email, role, status',
      trailers: 'id, number, status, recordStatus, slot, zone, yardId',
      movements: 'id, trailerId, time, yardId',
      gateEvents: 'id, trailerId, time, yardId',
      devices: 'id, kind, health, status',
      sites: 'id, status, code',
      meta: 'key',
    })
  }
}

export const db = new BoarsHeadYardDB()

const SEEDED_KEY = 'seeded_v1'
const LIVE_SEED_V3 = 'live_seed_v3'
const DEVICES_SEEDED_KEY = 'devices_seeded_v2'
const REGISTER_EXTRA_KEY = 'register_extra_v1'
const YARD_LAYOUT_KEY = 'yard_layout_v1'
const LIVE_SEED_V5 = 'live_seed_v5'
const LIVE_SEED_V6 = 'live_seed_v6'
const LIVE_SEED_V7 = 'live_seed_v7'
const PETERSBURG_DEVICES_KEY = 'petersburg_devices_v1'
const SITE_CATALOG_V2_KEY = 'site_catalog_groveport_petersburg_v1'
const BH_PREFIX_KEY = 'bh_register_prefix_v1'
const AUTH_KEY = 'auth_session'

function yardLayoutMetaKey(yardId: string) {
  return `yard_layout:${yardId}`
}

function selectedYardMetaKey(userId: string) {
  return `selected_yard:${userId}`
}

export async function ensureDbSeeded() {
  const seeded = await db.meta.get(SEEDED_KEY)
  if (seeded?.value !== '1') {
    const { trailers, movements, gateEvents } = buildLiveSeed()
    await db.transaction(
      'rw',
      db.users,
      db.trailers,
      db.movements,
      db.gateEvents,
      db.meta,
      async () => {
        const userCount = await db.users.count()
        if (userCount === 0) await db.users.bulkAdd(seedUsers)
        const trailerCount = await db.trailers.count()
        if (trailerCount === 0) await db.trailers.bulkAdd(trailers)
        const moveCount = await db.movements.count()
        if (moveCount === 0) await db.movements.bulkAdd(movements)
        const gateCount = await db.gateEvents.count()
        if (gateCount === 0) await db.gateEvents.bulkAdd(gateEvents)
        await db.meta.put({ key: SEEDED_KEY, value: '1' })
      },
    )
  }

  // Refresh yard ops sample with live timestamps + cleaned gate history.
  const liveSeed = await db.meta.get(LIVE_SEED_V3)
  if (liveSeed?.value !== '1') {
    const { trailers, movements, gateEvents } = buildLiveSeed()
    await db.transaction(
      'rw',
      db.trailers,
      db.movements,
      db.gateEvents,
      db.meta,
      async () => {
        await db.trailers.clear()
        await db.movements.clear()
        await db.gateEvents.clear()
        await db.trailers.bulkAdd(trailers)
        await db.movements.bulkAdd(movements)
        await db.gateEvents.bulkAdd(gateEvents)
        await db.meta.put({ key: LIVE_SEED_V3, value: '1' })
      },
    )
  }

  // Backfill master register fields on older IndexedDB rows
  const allTrailers = await db.trailers.toArray()
  const needsMaster = allTrailers.filter(
    (t) => !t.recordStatus || !t.trailerType || !t.homeSite,
  )
  if (needsMaster.length) {
    await db.transaction('rw', db.trailers, async () => {
      for (const t of needsMaster) {
        await db.trailers.put(withMasterDefaults(t))
      }
    })
  }

  // One-shot: expand collapsed defaultSetpoint → min/max range on local rows
  const setpointRange = await db.meta.get('setpoint_range_v1')
  if (setpointRange?.value !== '1') {
    const rows = await db.trailers.toArray()
    await db.transaction('rw', db.trailers, db.meta, async () => {
      for (const t of rows) {
        const next = withMasterDefaults(t)
        const collapsed =
          next.defaultSetpointMin != null &&
          next.defaultSetpointMax != null &&
          next.defaultSetpointMin === next.defaultSetpointMax &&
          next.reeferBrand !== 'none' &&
          next.telemetry
        await db.trailers.put(
          collapsed
            ? {
                ...next,
                defaultSetpointMin: next.defaultSetpointMin! - 2,
                defaultSetpointMax: next.defaultSetpointMax! + 2,
              }
            : next,
        )
      }
      await db.meta.put({ key: 'setpoint_range_v1', value: '1' })
    })
  }

  // Ensure register demo units exist for gate check-in
  const extra = await db.meta.get(REGISTER_EXTRA_KEY)
  if (extra?.value !== '1') {
    const extras = (await db.trailers.toArray()).filter(
      (t) => t.id === 'gvp-5501' || t.id === 'gvp-9901' || t.id === 'cx-9901',
    )
    await db.transaction('rw', db.trailers, db.meta, async () => {
      for (const t of extras) {
        const found = await db.trailers.get(t.id)
        if (!found) await db.trailers.put(t)
      }
      await db.meta.put({ key: REGISTER_EXTRA_KEY, value: '1' })
    })
  }

  const devicesSeeded = await db.meta.get(DEVICES_SEEDED_KEY)
  if (devicesSeeded?.value !== '1') {
    await db.transaction('rw', db.devices, db.meta, async () => {
      await db.devices.clear()
      await db.devices.bulkAdd(seedDevices)
      await db.meta.put({ key: DEVICES_SEEDED_KEY, value: '1' })
    })
  }

  // Backfill per-user passwords for older IndexedDB rows
  const usersNeedingPassword = (await db.users.toArray()).filter(
    (u) => !u.password || !String(u.password).trim(),
  )
  if (usersNeedingPassword.length) {
    await db.transaction('rw', db.users, async () => {
      for (const u of usersNeedingPassword) {
        await db.users.put({
          ...u,
          password: DEFAULT_USER_PASSWORD,
        } as ManagedUser)
      }
    })
  }

  // Rename legacy Groveport site labels in local mock data
  const siteRename = await db.meta.get('site_rename_v1')
  if (siteRename?.value !== '1') {
    const oldName = 'Groveport Distribution Center'
    const newName = "Boar's Head Distribution Center"
    await db.transaction('rw', db.trailers, db.users, db.meta, async () => {
      const trailers = await db.trailers.toArray()
      for (const t of trailers) {
        if (
          t.homeSite === oldName ||
          t.homeSite === 'Groveport' ||
          !t.homeSite?.trim()
        ) {
          await db.trailers.put({ ...t, homeSite: newName })
        }
      }
      const users = await db.users.toArray()
      for (const u of users) {
        if (u.site === 'Groveport, OH' || u.site === 'Groveport') {
          await db.users.put({ ...u, site: 'Primary DC' })
        }
      }
      await db.meta.put({ key: 'site_rename_v1', value: '1' })
    })
  }

  const userSiteAlign = await db.meta.get('user_site_align_v1')
  if (userSiteAlign?.value !== '1') {
    await db.transaction('rw', db.users, db.meta, async () => {
      const users = await db.users.toArray()
      for (const u of users) {
        if (u.site === 'Primary DC' || u.site === 'Groveport, OH' || u.site === 'Groveport') {
          await db.users.put({ ...u, site: DEFAULT_USER_SITE })
        }
      }
      await db.meta.put({ key: 'user_site_align_v1', value: '1' })
    })
  }

  const userYardAlign = await db.meta.get('user_yard_align_v1')
  if (userYardAlign?.value !== '1') {
    await db.transaction('rw', db.users, db.meta, async () => {
      const users = await db.users.toArray()
      for (const u of users) {
        const site = normalizeUserSite(u.site)
        if (site !== u.site) await db.users.put({ ...u, site })
      }
      await db.meta.put({ key: 'user_yard_align_v1', value: '1' })
    })
  }

  const userYardsMulti = await db.meta.get('user_yards_multi_v1')
  if (userYardsMulti?.value !== '1') {
    await db.transaction('rw', db.users, db.meta, async () => {
      const users = await db.users.toArray()
      for (const u of users) {
        const sites = normalizeUserSites(u.sites, u.site)
        if (
          u.site !== sites[0] ||
          !u.sites?.length ||
          u.sites.length !== sites.length ||
          sites.some((s, i) => s !== u.sites?.[i])
        ) {
          await db.users.put({ ...u, site: sites[0] ?? DEFAULT_USER_SITE, sites })
        }
      }
      await db.meta.put({ key: 'user_yards_multi_v1', value: '1' })
    })
  }

  const defaultYardPtb = await db.meta.get('default_yard_ptb_v1')
  if (defaultYardPtb?.value !== '1') {
    await db.transaction('rw', db.users, db.meta, async () => {
      const users = await db.users.toArray()
      for (const u of users) {
        if (u.id === 'u-viewer') {
          if (u.site !== GROVEPORT_SITE || u.sites?.[0] !== GROVEPORT_SITE) {
            await db.users.put({ ...u, site: GROVEPORT_SITE, sites: [GROVEPORT_SITE] })
          }
          continue
        }
        const sites = normalizeUserSites(
          u.sites?.map((s) =>
            s === GROVEPORT_SITE || s === 'Groveport, Ohio' ? PETERSBURG_SITE : s,
          ),
          u.site === GROVEPORT_SITE || u.site === 'Groveport, Ohio'
            ? PETERSBURG_SITE
            : u.site,
        )
        if (u.site !== sites[0] || u.sites?.join('|') !== sites.join('|')) {
          await db.users.put({ ...u, site: sites[0] ?? DEFAULT_USER_SITE, sites })
        }
      }
      const metaRows = await db.meta.toArray()
      for (const row of metaRows) {
        if (row.key.startsWith('selected_yard:') && row.value === 'bhd') {
          await db.meta.put({ key: row.key, value: 'ptb' })
        }
      }
      await db.meta.put({ key: 'default_yard_ptb_v1', value: '1' })
    })
  }

  // Patch low-fuel demo level so Exceptions list includes Low fuel rows
  const lowFuelPatch = await db.meta.get('low_fuel_exception_v1')
  if (lowFuelPatch?.value !== '1') {
    await db.transaction('rw', db.trailers, db.meta, async () => {
      const bh9012 = await db.trailers.get('gvp-9012')
      if (bh9012 && (bh9012.fuelPct == null || bh9012.fuelPct >= 25)) {
        await db.trailers.put({ ...bh9012, fuelPct: 22 })
      }
      await db.meta.put({ key: 'low_fuel_exception_v1', value: '1' })
    })
  }

  // If BH-2440 (was FTL-440) is parked but still has an open gate event, mark the gate cleared
  const ftlIds = ['gvp-2440', 'ftl-440']
  for (const trailerId of ftlIds) {
    const ftlGates = await db.gateEvents.where('trailerId').equals(trailerId).toArray()
    const ftl = await db.trailers.get(trailerId)
    if (ftl?.slot) {
      for (const g of ftlGates) {
        if (g.status === 'processing' || g.status === 'held') {
          await db.gateEvents.put({ ...g, status: 'cleared' })
        }
      }
    }
  }

  // Stamp missing yardId on older rows (also covered by Dexie v4 upgrade)
  const missingYard = (await db.trailers.toArray()).filter((t) => !t.yardId)
  if (missingYard.length) {
    await db.transaction('rw', db.trailers, db.movements, db.gateEvents, async () => {
      for (const t of await db.trailers.toArray()) {
        if (!t.yardId) await db.trailers.put({ ...t, yardId: normalizeTrailerYardId(t) })
      }
      for (const m of await db.movements.toArray()) {
        if (!m.yardId) {
          await db.movements.put({
            ...m,
            yardId: normalizeTrailerYardId({
              id: m.trailerId,
              number: m.trailerNumber,
            }),
          })
        }
      }
      for (const g of await db.gateEvents.toArray()) {
        if (!g.yardId) {
          await db.gateEvents.put({
            ...g,
            yardId: normalizeTrailerYardId({
              id: g.trailerId,
              number: g.trailerNumber,
            }),
          })
        }
      }
    })
  }

  const liveSeedV5 = await db.meta.get(LIVE_SEED_V5)
  if (liveSeedV5?.value !== '1') {
    const { trailers, movements, gateEvents } = buildLiveSeed()
    await db.transaction(
      'rw',
      db.trailers,
      db.movements,
      db.gateEvents,
      db.meta,
      async () => {
        await db.trailers.clear()
        await db.movements.clear()
        await db.gateEvents.clear()
        await db.trailers.bulkAdd(trailers)
        await db.movements.bulkAdd(movements)
        await db.gateEvents.bulkAdd(gateEvents)
        const ptbLayout = await db.meta.get(yardLayoutMetaKey('ptb'))
        if (!ptbLayout?.value) {
          await db.meta.put({
            key: yardLayoutMetaKey('ptb'),
            value: JSON.stringify(PETERSBURG_YARD_LAYOUT),
          })
        }
        await db.meta.put({ key: LIVE_SEED_V5, value: '1' })
      },
    )
  }

  const liveSeedV6 = await db.meta.get(LIVE_SEED_V6)
  if (liveSeedV6?.value !== '1') {
    const { trailers, movements, gateEvents } = buildLiveSeed()
    await db.transaction(
      'rw',
      db.trailers,
      db.movements,
      db.gateEvents,
      db.meta,
      async () => {
        await db.trailers.clear()
        await db.movements.clear()
        await db.gateEvents.clear()
        await db.trailers.bulkAdd(trailers)
        await db.movements.bulkAdd(movements)
        await db.gateEvents.bulkAdd(gateEvents)
        const ptbLayout = await db.meta.get(yardLayoutMetaKey('ptb'))
        if (!ptbLayout?.value) {
          await db.meta.put({
            key: yardLayoutMetaKey('ptb'),
            value: JSON.stringify(PETERSBURG_YARD_LAYOUT),
          })
        }
        await db.meta.put({ key: LIVE_SEED_V6, value: '1' })
      },
    )
  }

  const liveSeedV7 = await db.meta.get(LIVE_SEED_V7)
  if (liveSeedV7?.value !== '1') {
    const { trailers, movements, gateEvents } = buildLiveSeed()
    await db.transaction(
      'rw',
      db.trailers,
      db.movements,
      db.gateEvents,
      db.meta,
      async () => {
        await db.trailers.clear()
        await db.movements.clear()
        await db.gateEvents.clear()
        await db.trailers.bulkAdd(trailers)
        await db.movements.bulkAdd(movements)
        await db.gateEvents.bulkAdd(gateEvents)
        await db.meta.put({ key: LIVE_SEED_V7, value: '1' })
      },
    )
  }

  await splitCollapsedYardIds()

  const petersburgDevices = await db.meta.get(PETERSBURG_DEVICES_KEY)
  if (petersburgDevices?.value !== '1') {
    const ptDevices = seedDevices.filter(
      (d) => d.id === 'tk-pt4101' || d.id === 'tk-pt4106',
    )
    await db.transaction('rw', db.devices, db.meta, async () => {
      for (const d of ptDevices) {
        const existing = await db.devices.get(d.id)
        if (!existing) await db.devices.put(d)
      }
      await db.meta.put({ key: PETERSBURG_DEVICES_KEY, value: '1' })
    })
  }

  await ensureSitesSeeded()
  await migrateSiteCatalogV2()
  await remapCarrierPrefixTrailers()
  await sanitizeMovementAndGateRefs()
}

async function splitCollapsedYardIds() {
  const trailers = await db.trailers.toArray()
  const trailerYard = new Map<string, YardId>()
  const trailerFixes: Trailer[] = []

  for (const t of trailers) {
    const yardId = normalizeTrailerYardId(t)
    trailerYard.set(t.id, yardId)
    if (t.yardId !== yardId) trailerFixes.push({ ...t, yardId })
  }

  const movementFixes: Movement[] = []
  for (const m of await db.movements.toArray()) {
    const yardId =
      trailerYard.get(m.trailerId) ??
      normalizeTrailerYardId({ id: m.trailerId, number: m.trailerNumber, yardId: m.yardId })
    if (m.yardId !== yardId) movementFixes.push({ ...m, yardId })
  }

  const gateFixes: GateEvent[] = []
  for (const g of await db.gateEvents.toArray()) {
    const yardId =
      trailerYard.get(g.trailerId) ??
      normalizeTrailerYardId({ id: g.trailerId, number: g.trailerNumber, yardId: g.yardId })
    if (g.yardId !== yardId) gateFixes.push({ ...g, yardId })
  }

  if (!trailerFixes.length && !movementFixes.length && !gateFixes.length) return

  await db.transaction('rw', db.trailers, db.movements, db.gateEvents, async () => {
    for (const t of trailerFixes) await db.trailers.put(t)
    for (const m of movementFixes) await db.movements.put(m)
    for (const g of gateFixes) await db.gateEvents.put(g)
  })
}

async function ensureSitesSeeded() {
  const rows = await db.sites.toArray()
  const byId = new Map(rows.map((s) => [s.id, s]))
  await db.transaction('rw', db.sites, async () => {
    for (const seed of YARD_SITES) {
      const existing = byId.get(seed.id)
      if (!existing) {
        await db.sites.put(withSiteDefaults(seed))
      } else {
        await db.sites.put(
          withSiteDefaults({
            ...existing,
            name: seed.name,
            code: seed.code,
            city: seed.city,
            region: seed.region,
            timezone: seed.timezone,
            status: existing.status ?? seed.status,
          }),
        )
      }
    }
    if (byId.has('srq' as YardId)) {
      await db.sites.delete('srq' as YardId)
    }
  })
}

async function migrateSiteCatalogV2() {
  const done = await db.meta.get(SITE_CATALOG_V2_KEY)
  if (done?.value === '1') return

  const groveportName = YARD_SITES.find((s) => s.id === 'bhd')!.name
  const petersburgName = YARD_SITES.find((s) => s.id === 'ptb')!.name
  const legacyGroveportNames = new Set([
    "Boar's Head Distribution Center",
    'Groveport Distribution Center',
    'Groveport',
    'Groveport, OH',
    'Primary DC',
  ])
  const legacyPetersburgNames = new Set([
    'Sarasota Distribution Center',
    'Sarasota',
    'Sarasota, FL',
  ])

  await db.transaction(
    'rw',
    [db.sites, db.users, db.trailers, db.movements, db.gateEvents, db.meta],
    async () => {
      for (const seed of YARD_SITES) {
        await db.sites.put(withSiteDefaults(seed))
      }
      if (await db.sites.get('srq' as YardId)) {
        await db.sites.delete('srq' as YardId)
      }

      for (const t of await db.trailers.toArray()) {
        let homeSite = t.homeSite
        if (!homeSite?.trim() || legacyGroveportNames.has(homeSite)) {
          homeSite = groveportName
        } else if (legacyPetersburgNames.has(homeSite)) {
          homeSite = petersburgName
        }
        const yardId =
          t.yardId === ('srq' as YardId) || t.yardId === 'ptb' ? 'ptb' : t.yardId
        if (homeSite !== t.homeSite || yardId !== t.yardId) {
          await db.trailers.put({ ...t, homeSite, yardId })
        }
      }

      for (const m of await db.movements.toArray()) {
        if (m.yardId === ('srq' as YardId)) {
          await db.movements.put({ ...m, yardId: 'ptb' })
        }
      }

      for (const g of await db.gateEvents.toArray()) {
        if (g.yardId === ('srq' as YardId)) {
          await db.gateEvents.put({ ...g, yardId: 'ptb' })
        }
      }

      for (const u of await db.users.toArray()) {
        const site =
          legacyGroveportNames.has(u.site) || !u.site?.trim()
            ? groveportName
            : legacyPetersburgNames.has(u.site)
              ? petersburgName
              : normalizeUserSite(u.site)
        const sites = normalizeUserSites(u.sites, site)
        if (site !== u.site || sites.join('|') !== (u.sites ?? []).join('|')) {
          await db.users.put({ ...u, site, sites })
        }
      }

      await db.meta.put({ key: SITE_CATALOG_V2_KEY, value: '1' })
    },
  )
}

async function remapCarrierPrefixTrailers() {
  const done = await db.meta.get(BH_PREFIX_KEY)
  if (done?.value === '1') return

  await db.transaction(
    'rw',
    db.trailers,
    db.movements,
    db.gateEvents,
    db.devices,
    db.meta,
    async () => {
      for (const map of CARRIER_PREFIX_REMAP) {
        const old =
          (await db.trailers.get(map.oldId)) ??
          (await db.trailers.where('number').equals(map.oldNumber).first())
        if (!old) continue

        const fleetAssetId =
          !old.fleetAssetId ||
          old.fleetAssetId.includes(map.oldNumber) ||
          old.fleetAssetId === `ASSET-${map.oldNumber}`
            ? `ASSET-${map.number}`
            : old.fleetAssetId

        const taken = await db.trailers.get(map.id)
        if (taken && taken.id !== old.id) {
          await db.trailers.put({
            ...old,
            number: map.number,
            fleetAssetId,
          })
        } else {
          if (old.id !== map.id) await db.trailers.delete(old.id)
          await db.trailers.put({
            ...old,
            id: map.id,
            number: map.number,
            fleetAssetId,
          })
        }

        const nextId = taken && taken.id !== old.id ? old.id : map.id
        for (const m of await db.movements.toArray()) {
          if (m.trailerId === old.id || m.trailerNumber === map.oldNumber) {
            await db.movements.put({
              ...m,
              trailerId: nextId,
              trailerNumber: map.number,
            })
          }
        }
        for (const g of await db.gateEvents.toArray()) {
          if (g.trailerId === old.id || g.trailerNumber === map.oldNumber) {
            await db.gateEvents.put({
              ...g,
              trailerId: nextId,
              trailerNumber: map.number,
            })
          }
        }
        for (const d of await db.devices.toArray()) {
          if (d.assignedTrailer === map.oldNumber) {
            await db.devices.put({
              ...d,
              assignedTrailer: map.number,
              name: d.name.replace(map.oldNumber, map.number),
            })
          }
        }
      }
      await db.meta.put({ key: BH_PREFIX_KEY, value: '1' })
    },
  )
}

async function sanitizeMovementAndGateRefs() {
  const trailers = await db.trailers.toArray()
  const refs = trailers.map((t) => ({
    id: t.id,
    number: t.number,
    carrier: t.carrier,
    seal: t.seal,
  }))
  const movements = await db.movements.toArray()
  const gates = (await db.gateEvents.toArray()).map((g) => {
    const fix = LEGACY_GATE_TRAILER_FIX[g.id]
    if (!fix) return g
    const missing =
      !trailers.some((t) => t.id === g.trailerId) &&
      !trailers.some(
        (t) => t.number.trim().toUpperCase() === g.trailerNumber.trim().toUpperCase(),
      )
    if (!missing) return g
    return { ...g, ...fix }
  })

  const boundMoves = bindSeedRowsToTrailers(movements, refs)
  const boundGates = bindSeedRowsToTrailers(gates, refs)
  const keepMoveIds = new Set(boundMoves.map((m) => m.id))
  const keepGateIds = new Set(boundGates.map((g) => g.id))

  await db.transaction('rw', db.movements, db.gateEvents, async () => {
    for (const m of boundMoves) {
      const orig = movements.find((row) => row.id === m.id)
      if (
        orig &&
        (orig.trailerId !== m.trailerId || orig.trailerNumber !== m.trailerNumber)
      ) {
        await db.movements.put(m)
      }
    }
    for (const m of movements) {
      if (!keepMoveIds.has(m.id) && (m.trailerId || m.trailerNumber)) {
        await db.movements.delete(m.id)
      }
    }
    for (const g of boundGates) {
      const orig = gates.find((row) => row.id === g.id)
      if (
        orig &&
        (orig.trailerId !== g.trailerId ||
          orig.trailerNumber !== g.trailerNumber ||
          orig.carrier !== g.carrier ||
          orig.seal !== g.seal)
      ) {
        await db.gateEvents.put(g)
      }
    }
    for (const g of gates) {
      if (!keepGateIds.has(g.id) && (g.trailerId || g.trailerNumber)) {
        await db.gateEvents.delete(g.id)
      }
    }
  })
}

export async function loadYardLayout(
  yardId: string = DEFAULT_YARD_ID,
): Promise<YardLayout> {
  const key = yardLayoutMetaKey(yardId)
  let row = await db.meta.get(key)
  if (!row?.value && yardId === DEFAULT_YARD_ID) {
    row = await db.meta.get(YARD_LAYOUT_KEY)
    if (row?.value) {
      await db.meta.put({ key, value: row.value })
    }
  }
  if (!row?.value) return defaultLayoutForYard(yardId)
  try {
    const parsed = JSON.parse(row.value) as Partial<YardLayout>
    return normalizeYardLayout(parsed)
  } catch {
    return defaultLayoutForYard(yardId)
  }
}

export async function saveYardLayout(
  yardId: string,
  layout: YardLayout,
) {
  await db.meta.put({
    key: yardLayoutMetaKey(yardId),
    value: JSON.stringify(normalizeYardLayout(layout)),
  })
}

export async function loadSelectedYardId(
  userId: string,
): Promise<string | null> {
  const row = await db.meta.get(selectedYardMetaKey(userId))
  return row?.value ?? null
}

export async function saveSelectedYardId(userId: string, yardId: string) {
  await db.meta.put({ key: selectedYardMetaKey(userId), value: yardId })
}

export async function loadAuthSession(): Promise<AuthUser | null> {
  const row = await db.meta.get(AUTH_KEY)
  if (!row?.value) return null
  try {
    return JSON.parse(row.value) as AuthUser
  } catch {
    return null
  }
}

export async function saveAuthSession(user: AuthUser | null) {
  if (!user) {
    await db.meta.delete(AUTH_KEY)
    return
  }
  await db.meta.put({ key: AUTH_KEY, value: JSON.stringify(user) })
}
