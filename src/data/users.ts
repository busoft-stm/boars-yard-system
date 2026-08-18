import { DEFAULT_YARD, YARD_SITES, yardById, yardIdForUserSite } from './yards'

export type UserRole =
  | 'admin'
  | 'site_lead'
  | 'yard_ops'
  | 'qa'
  | 'gate'
  | 'viewer'

export type UserStatus = 'active' | 'invited' | 'disabled'

export type ManagedUser = {
  id: string
  name: string
  email: string
  role: UserRole
  status: UserStatus
  /** Primary / home yard (first assigned). */
  site: string
  /** Yards this user may access after login. */
  sites: string[]
  lastActive: string
  phone?: string
  /** Plain-text demo password — set on create; admin can change from Users. */
  password: string
}

/** Default password for seeded demo accounts. */
export const DEFAULT_USER_PASSWORD = 'yard-demo'

/** Yards a user can be assigned to. Non-admins only see this yard after login. */
export const GROVEPORT_SITE =
  YARD_SITES.find((s) => s.id === 'bhd')?.name ?? 'Groveport, Ohio'
export const PETERSBURG_SITE =
  YARD_SITES.find((s) => s.id === 'ptb')?.name ?? 'Petersburg, Virginia'

export const USER_SITES = YARD_SITES.map((y) => y.name)

export const DEFAULT_USER_SITE = DEFAULT_YARD.name

export function normalizeUserSite(site: string): string {
  return yardById(yardIdForUserSite(site)).name
}

export function normalizeUserSites(sites: string[] | undefined, fallback?: string): string[] {
  const raw = sites?.length ? sites : fallback ? [fallback] : []
  const names = [
    ...new Set(raw.map((s) => s.trim()).filter(Boolean).map(normalizeUserSite)),
  ]
  return names.length ? names : [DEFAULT_USER_SITE]
}

export function userSitesList(
  user: { site?: string; sites?: string[] },
): string[] {
  return normalizeUserSites(user.sites, user.site)
}

export function userSiteOptions(current?: string): string[] {
  const sites: string[] = [...USER_SITES]
  const extra = current?.trim()
  if (extra && !sites.includes(extra)) sites.push(extra)
  return sites
}

export const ROLE_META: Record<
  UserRole,
  { label: string; description: string; permissions: string[] }
> = {
  admin: {
    label: 'Platform Admin',
    description: 'Add users, set roles, and manage TracKing and OTM connections.',
    permissions: [
      'Manage users & roles',
      'Manage Smart Yard sites',
      'All yard operations',
      'OTM / TracKing settings',
    ],
  },
  site_lead: {
    label: 'Site Lead',
    description: 'Watch occupancy, open exceptions, owners, and SLA. Escalate if response time is missed.',
    permissions: [
      'Dashboard oversight',
      'Exceptions escalation',
      'Gate & yard oversight',
      'View all trailers',
    ],
  },
  yard_ops: {
    label: 'Yard Operations',
    description: 'Park and move trailers. Own low-fuel exceptions.',
    permissions: [
      'Yard Management & movements',
      'Trailer inventory',
      'Exceptions',
    ],
  },
  qa: {
    label: 'QA',
    description: 'Watch Cold Chain, own temperature exceptions, inspect, and set QA hold.',
    permissions: [
      'Temperature monitoring',
      'QA holds',
      'Exceptions',
    ],
  },
  gate: {
    label: 'Gate Clerk',
    description: 'Check trailers in and out, verify seal, and assign a device.',
    permissions: [
      'Gate console',
      'Add trailer check-in',
      'Seal verification',
      'View Yard Management',
    ],
  },
  viewer: {
    label: 'Executive Dashboard',
    description: 'Read-only executive visibility across yard operations.',
    permissions: [
      'Dashboard (read-only)',
      'Yard Management (read-only)',
      'Trailer list (read-only)',
      'No edit actions',
    ],
  },
}

/** Roles that can be assigned in Users. Executive (viewer) is not in MVP. */
export const ASSIGNABLE_ROLES: UserRole[] = [
  'admin',
  'site_lead',
  'yard_ops',
  'qa',
  'gate',
]

/** Nav paths each role can access. Admin keeps full access for deep links. */
export const ROLE_NAV: Record<UserRole, string[] | 'all'> = {
  admin: 'all',
  site_lead: [
    '/',
    '/yards',
    '/trailers',
    '/temperature',
    '/exceptions',
    '/gate',
    '/movements',
  ],
  yard_ops: [
    '/',
    '/yards',
    '/trailers',
    '/temperature',
    '/gate',
    '/exceptions',
    '/movements',
  ],
  qa: ['/', '/trailers', '/temperature', '/exceptions'],
  gate: ['/gate', '/trailers', '/yards', '/devices', '/movements'],
  viewer: ['/', '/yards', '/trailers', '/temperature'],
}

/** Roles that can log a walk-up temperature / fuel reading. */
export const MANUAL_TELEMETRY_ROLES: UserRole[] = [
  'admin',
  'site_lead',
  'yard_ops',
  'qa',
  'gate',
]

export function canRecordManualTelemetry(role: UserRole) {
  return MANUAL_TELEMETRY_ROLES.includes(role)
}

export function roleHomePath(role: UserRole) {
  const allow = ROLE_NAV[role]
  if (allow === 'all') return '/'
  if (allow.includes('/')) return '/'
  return allow[0] ?? '/'
}

export function roleCanAccess(role: UserRole, path: string) {
  const allow = ROLE_NAV[role]
  if (allow === 'all') return true
  if (path.startsWith('/trailer/')) return allow.includes('/trailers')
  if (path === '/mobile' || path.startsWith('/mobile/')) {
    return allow.includes('/mobile')
  }
  if (path === '/users' || path === '/sites') return role === 'admin'
  // Legacy redirects: /alerts and /walk → /exceptions
  if (path === '/alerts' || path === '/walk') {
    return allow.includes('/exceptions')
  }
  return allow.includes(path)
}

export const seedUsers: ManagedUser[] = [
  {
    id: 'u-admin',
    name: 'Alex Rivera',
    email: 'alex.rivera@boarshead.com',
    role: 'admin',
    status: 'active',
    site: PETERSBURG_SITE,
    sites: [PETERSBURG_SITE],
    lastActive: 'Just now',
    phone: '(614) 555-0101',
    password: DEFAULT_USER_PASSWORD,
  },
  {
    id: 'u-lead',
    name: 'Morgan Chen',
    email: 'morgan.chen@boarshead.com',
    role: 'site_lead',
    status: 'active',
    site: PETERSBURG_SITE,
    sites: [PETERSBURG_SITE],
    lastActive: '12 min ago',
    phone: '(614) 555-0102',
    password: DEFAULT_USER_PASSWORD,
  },
  {
    id: 'u-ops',
    name: 'Jordan Hale',
    email: 'jordan.hale@boarshead.com',
    role: 'yard_ops',
    status: 'active',
    site: PETERSBURG_SITE,
    sites: [PETERSBURG_SITE],
    lastActive: '3 min ago',
    phone: '(614) 555-0103',
    password: DEFAULT_USER_PASSWORD,
  },
  {
    id: 'u-qa',
    name: 'Sam Okonkwo',
    email: 'sam.okonkwo@boarshead.com',
    role: 'qa',
    status: 'active',
    site: PETERSBURG_SITE,
    sites: [PETERSBURG_SITE],
    lastActive: '28 min ago',
    phone: '(614) 555-0104',
    password: DEFAULT_USER_PASSWORD,
  },
  {
    id: 'u-gate',
    name: 'Casey Brooks',
    email: 'casey.brooks@boarshead.com',
    role: 'gate',
    status: 'active',
    site: PETERSBURG_SITE,
    sites: [PETERSBURG_SITE],
    lastActive: '1 hr ago',
    phone: '(614) 555-0105',
    password: DEFAULT_USER_PASSWORD,
  },
  {
    id: 'u-viewer',
    name: 'Riley Nguyen',
    email: 'riley.nguyen@boarshead.com',
    role: 'viewer',
    status: 'active',
    site: GROVEPORT_SITE,
    sites: [GROVEPORT_SITE],
    lastActive: 'Yesterday',
    password: DEFAULT_USER_PASSWORD,
  },
  {
    id: 'u-invited',
    name: 'Taylor Singh',
    email: 'taylor.singh@boarshead.com',
    role: 'qa',
    status: 'invited',
    site: PETERSBURG_SITE,
    sites: [PETERSBURG_SITE],
    lastActive: 'Invite pending',
    password: DEFAULT_USER_PASSWORD,
  },
  {
    id: 'u-disabled',
    name: 'Former Contractor',
    email: 'contractor@example.com',
    role: 'viewer',
    status: 'disabled',
    site: PETERSBURG_SITE,
    sites: [PETERSBURG_SITE],
    lastActive: 'Mar 2, 2026',
    password: DEFAULT_USER_PASSWORD,
  },
]
