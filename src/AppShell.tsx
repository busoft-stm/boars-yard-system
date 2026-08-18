import { useEffect, useMemo, useRef, useState, Suspense } from 'react'
import {
  NavLink,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { AccountSettingsModals } from './components/AccountSettingsModals'
import {
  IconAccount,
  IconException,
  IconNotifications,
  ModalCloseBtn,
} from './components/ActionIcons'
import { BrandLogo } from './components/BrandLogo'
import { MaterialIcon } from './components/MaterialIcon'
import { NavIcon, type NavIconName } from './components/NavIcons'
import { useConfirmDialog } from './components/ConfirmDialog'
import { RouteFallback } from './components/RouteFallback'
import { UiSelect } from './components/UiSelect'
import { roleCanAccess, roleHomePath } from './data/users'
import { useYard } from './yard/YardContext'
import { useExceptions } from './exceptions/ExceptionsContext'
import { useNotifications } from './notifications/NotificationsContext'
import { useSmartYard } from './smart/SmartYardContext'
import { SMART_ALERT_LABELS } from './data/smartEnterprise'
import { formatUsTime } from './utils/usFormat'

const links: {
  to: string
  label: string
  icon: NavIconName
  end?: boolean
  adminOnly?: boolean
  group?: 'ops' | 'system'
}[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/users', label: 'Users', icon: 'users', adminOnly: true },
  { to: '/sites', label: 'Sites', icon: 'sites', adminOnly: true },
  { to: '/yards', label: 'Yard Map', icon: 'yard-map' },
  { to: '/trailers', label: 'Trailers', icon: 'trailers' },
  { to: '/devices', label: 'Trailer Devices', icon: 'devices' },
  { to: '/gate', label: 'Gates', icon: 'gates', group: 'ops' },
  { to: '/movements', label: 'Movements', icon: 'movements', group: 'ops' },
  { to: '/temperature', label: 'Cold Chain', icon: 'cold-chain', group: 'ops' },
  { to: '/exceptions', label: 'Exceptions', icon: 'exceptions', group: 'system' },
  { to: '/integrations', label: 'Integrations', icon: 'integrations', adminOnly: true, group: 'system' },
]

const NAV_GROUPS: { id: 'ops' | 'system'; label: string }[] = [
  { id: 'ops', label: 'Yard Operations' },
  { id: 'system', label: 'System' },
]

type NotifTone = 'critical' | 'warn' | 'info'
type NotifCategory = 'all' | 'exceptions' | 'gate' | 'cold-chain' | 'yard'

type HeaderNotification = {
  id: string
  title: string
  detail: string
  tone: NotifTone
  href: string
  createdAt: number
  category: NotifCategory
}

const NOTIF_FILTERS: { id: NotifCategory; label: string; icon: string }[] = [
  { id: 'all', label: 'All', icon: 'notifications' },
  { id: 'exceptions', label: 'Exceptions', icon: 'error' },
  { id: 'gate', label: 'Gate', icon: 'sensor_door' },
  { id: 'cold-chain', label: 'Cold chain', icon: 'ac_unit' },
  { id: 'yard', label: 'Yard', icon: 'fence' },
]

function notifCategory(href: string, title: string, detail: string): NotifCategory {
  const hay = `${href} ${title} ${detail}`.toLowerCase()
  if (href.startsWith('/exceptions') || hay.includes('exception')) return 'exceptions'
  if (href.startsWith('/gate') || hay.includes('gate')) return 'gate'
  if (
    href.startsWith('/temperature') ||
    hay.includes('cold') ||
    hay.includes('temp') ||
    hay.includes('reefer')
  ) {
    return 'cold-chain'
  }
  return 'yard'
}

function notifIcon(category: NotifCategory, tone: NotifTone, unread: boolean) {
  if (unread && (tone === 'critical' || tone === 'warn')) return 'error'
  if (category === 'exceptions') return 'error'
  if (category === 'gate') return 'sensor_door'
  if (category === 'cold-chain') return 'ac_unit'
  if (category === 'yard') return 'fence'
  return 'notifications'
}

function notifDayLabel(ms: number) {
  const date = new Date(ms)
  const today = new Date()
  if (date.toDateString() === today.toDateString()) return 'Today'
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
}

export function AppShell() {
  const { user, logout, canManageUsers } = useAuth()
  const {
    metrics,
    trailers,
    gateEvents,
    getTrailer,
    ready: yardReady,
    selectedYard,
    selectedYardId,
    availableYards,
    yardSwitching,
    selectYard,
  } = useYard()
  const { rows: exceptionRows } = useExceptions()
  const {
    notifications: liveNotifications,
    markAllRead,
    markRead,
    removeNotification,
    isRead,
    isDismissed,
    autoRefresh,
    setAutoRefresh,
  } = useNotifications()
  const { smartAlerts } = useSmartYard()
  const { confirm, dialog: confirmDialog } = useConfirmDialog()
  const navigate = useNavigate()
  const location = useLocation()
  const openExceptions = exceptionRows.filter((r) => r.status !== 'resolved')
  const [headerProfileOpen, setHeaderProfileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifFilter, setNotifFilter] = useState<NotifCategory>('all')
  const [notifUnreadOnly, setNotifUnreadOnly] = useState(false)
  const [notifTuneOpen, setNotifTuneOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [accountPanel, setAccountPanel] = useState<'profile' | 'password' | null>(
    null,
  )
  const headerRef = useRef<HTMLElement>(null)

  const baselineNotifications = useMemo(() => {
    const items: HeaderNotification[] = []
    let offset = 0

    for (const alert of smartAlerts.slice(0, 5)) {
      if (alert.href === '/dock' || /dock/i.test(alert.detail + alert.title)) {
        continue
      }
      const title = alert.title || SMART_ALERT_LABELS[alert.type]
      const detail = `${alert.detail}${alert.trailerNumber ? ` · ${alert.trailerNumber}` : ''}`
      items.push({
        id: `smart-${alert.id}`,
        title,
        detail,
        tone: alert.severity,
        href: alert.href,
        createdAt: Date.now() - offset * 12 * 60 * 1000,
        category: notifCategory(alert.href, title, detail),
      })
      offset += 1
    }

    for (const row of openExceptions.slice(0, 4)) {
      const t = trailers.find((x) => x.id === row.trailerId)
      const title = t?.number ?? 'Trailer'
      const detail = `${row.reason} · ${row.status}${row.assignee ? ` · ${row.assignee}` : ''}`
      items.push({
        id: `ex-${row.id}`,
        title,
        detail,
        tone:
          row.severity === 'critical'
            ? 'critical'
            : row.severity === 'warn'
              ? 'warn'
              : 'info',
        href: '/exceptions',
        createdAt: Date.now() - offset * 12 * 60 * 1000,
        category: 'exceptions',
      })
      offset += 1
    }

    for (const g of gateEvents
      .filter((e) => e.status === 'held' || e.status === 'processing')
      .slice(0, 2)) {
      const title = `Gate · ${g.trailerNumber}`
      const detail = `${g.status} · ${g.lane}`
      items.push({
        id: `gate-${g.id}`,
        title,
        detail,
        tone: g.status === 'held' ? 'critical' : 'warn',
        href: '/gate',
        createdAt: Date.now() - offset * 12 * 60 * 1000,
        category: 'gate',
      })
      offset += 1
    }

    if (metrics.critical > 0) {
      const title = 'Cold-chain excursions'
      const detail = `${metrics.critical} trailer${metrics.critical === 1 ? '' : 's'} above critical threshold`
      items.push({
        id: 'temp-crit',
        title,
        detail,
        tone: 'critical',
        href: '/temperature',
        createdAt: Date.now() - 26 * 60 * 60 * 1000,
        category: 'cold-chain',
      })
    }

    const hasYesterday = items.some(
      (n) => notifDayLabel(n.createdAt) === 'Yesterday',
    )
    if (!hasYesterday && items.length) {
      const last = items[items.length - 1]!
      items[items.length - 1] = {
        ...last,
        createdAt: Date.now() - 26 * 60 * 60 * 1000,
      }
    }

    return items
  }, [smartAlerts, openExceptions, trailers, gateEvents, metrics.critical])

  const notifications = useMemo(() => {
    const live: HeaderNotification[] = liveNotifications.map((n) => ({
      id: n.id,
      title: n.title,
      detail: n.detail,
      tone: n.tone,
      href: n.href,
      createdAt: n.createdAt,
      category: notifCategory(n.href, n.title, n.detail),
    }))
    const seen = new Set(live.map((n) => n.id))
    const rest = baselineNotifications.filter((n) => !seen.has(n.id))
    return [...live, ...rest]
      .filter((n) => !isDismissed(n.id))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 18)
  }, [liveNotifications, baselineNotifications, isDismissed])

  useEffect(() => {
    const olderIds = notifications
      .filter((n) => notifDayLabel(n.createdAt) !== 'Today' && !isRead(n.id))
      .map((n) => n.id)
    if (olderIds.length) markAllRead(olderIds)
  }, [notifications, isRead, markAllRead])

  const filteredNotifications = useMemo(() => {
    const byCategory =
      notifFilter === 'all'
        ? notifications
        : notifications.filter((n) => n.category === notifFilter)
    return notifUnreadOnly ? byCategory.filter((n) => !isRead(n.id)) : byCategory
  }, [notifications, notifFilter, notifUnreadOnly, isRead])

  const notifGroups = useMemo(() => {
    const groups: { label: string; items: HeaderNotification[] }[] = []
    for (const item of filteredNotifications) {
      const label = notifDayLabel(item.createdAt)
      const last = groups[groups.length - 1]
      if (last && last.label === label) last.items.push(item)
      else groups.push({ label, items: [item] })
    }
    return groups
  }, [filteredNotifications])

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !isRead(n.id)),
    [notifications, isRead],
  )
  const notifBadge = unreadNotifications.length

  const visibleLinks = useMemo(
    () =>
      links.filter((l) => {
        if (l.adminOnly) return canManageUsers
        if (!user) return false
        return roleCanAccess(user.role, l.to)
      }),
    [canManageUsers, user],
  )
  const topNavLinks = useMemo(
    () => visibleLinks.filter((l) => !l.group),
    [visibleLinks],
  )
  const navGroupsVisible = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: visibleLinks.filter((l) => l.group === group.id),
      })).filter((group) => group.items.length),
    [visibleLinks],
  )

  useEffect(() => {
    if (!yardReady || yardSwitching) return
    if (!location.pathname.startsWith('/trailer/')) return
    const id = location.pathname.slice('/trailer/'.length).split('/')[0]
    if (id && !getTrailer(id)) {
      navigate('/trailers', { replace: true })
    }
  }, [
    location.pathname,
    yardReady,
    yardSwitching,
    getTrailer,
    navigate,
    trailers,
  ])

  useEffect(() => {
    if (!notifOpen && !headerProfileOpen && !helpOpen) return
    function onDoc(e: MouseEvent) {
      const target = e.target as Node
      if (!headerRef.current?.contains(target)) {
        setNotifOpen(false)
        setHeaderProfileOpen(false)
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setNotifTuneOpen(false)
        setNotifOpen(false)
        setHeaderProfileOpen(false)
        setHelpOpen(false)
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [notifOpen, headerProfileOpen, helpOpen])

  function handleLogout() {
    setHeaderProfileOpen(false)
    void logout().then(() => navigate('/login', { replace: true }))
  }

  async function handleYardChange(nextId: string) {
    if (nextId === selectedYardId) return
    const nextYard = availableYards.find((yard) => yard.id === nextId)
    const ok = await confirm({
      title: 'Switch yard?',
      message: nextYard
        ? `Leave ${selectedYard.name} and load ${nextYard.name} · ${nextYard.code}? Yard data on this screen will refresh.`
        : 'Load a different yard? Yard data on this screen will refresh.',
      confirmLabel: 'Switch yard',
      cancelLabel: 'Stay here',
    })
    if (!ok) return
    setNotifOpen(false)
    setNotifTuneOpen(false)
    setHeaderProfileOpen(false)
    await selectYard(nextId)
  }

  const pathBlocked =
    !!user &&
    (location.pathname === '/users' || location.pathname === '/sites'
      ? !canManageUsers
      : !roleCanAccess(user.role, location.pathname))

  const exceptionsActive = location.pathname.startsWith('/exceptions')
  const movementsActive = location.pathname.startsWith('/movements')

  return (
    <>
    <div
      className="app app-shell"
      aria-busy={yardSwitching}
      style={{ pointerEvents: yardSwitching ? 'none' : undefined }}
    >
      <aside className="sidebar">
        <div className="sidebar-brand">
          <BrandLogo className="brand-logo sidebar-logo" size={44} />
          <div className="brand-text">
            <div className="brand-name">Boar’s Head</div>
            <div className="brand-sub">Smart Yard</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary">
          <div className="sidebar-nav-scroll">
            {topNavLinks.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className="sidebar-nav-link">
                <NavIcon name={l.icon} />
                <span>{l.label}</span>
              </NavLink>
            ))}
            {navGroupsVisible.map((group) => (
              <div key={group.id} className="sidebar-nav-group">
                <h3 className="sidebar-nav-group-label">{group.label}</h3>
                {group.items.map((l) => (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.end}
                    className="sidebar-nav-link"
                  >
                    <NavIcon name={l.icon} />
                    <span>{l.label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </div>
          <div className="sidebar-nav-actions">
            <button
              type="button"
              className="sidebar-nav-link sidebar-nav-action"
              onClick={() => {
                setNotifOpen(false)
                setHeaderProfileOpen(false)
                setHelpOpen(true)
              }}
            >
              <NavIcon name="support" />
              <span>Support</span>
            </button>
            <button
              type="button"
              className="sidebar-nav-link sidebar-nav-action"
              onClick={handleLogout}
            >
              <NavIcon name="logout" />
              <span>Logout</span>
            </button>
          </div>
        </nav>
      </aside>

      <div className="shell-main">
        <header className="app-top-header" ref={headerRef}>
          <div className="app-top-search-wrap">
            <div
              className={`app-top-search app-top-yard${
                availableYards.length <= 1 ? ' is-locked' : ''
              }`}
            >
              <UiSelect
                variant="plain"
                value={selectedYardId}
                disabled={yardSwitching || availableYards.length <= 1}
                aria-label="Select yard"
                searchable={false}
                leading={<MaterialIcon name="map" size={20} />}
                options={availableYards.map((yard) => ({
                  value: yard.id,
                  label: `${yard.name} · ${yard.code}`,
                }))}
                onChange={handleYardChange}
                onOpenChange={(open) => {
                  if (open) {
                    setNotifOpen(false)
                    setHeaderProfileOpen(false)
                  }
                }}
              />
            </div>
          </div>

          <nav className="app-top-links" aria-label="Quick">
            {user && roleCanAccess(user.role, '/exceptions') ? (
              <NavLink
                to="/exceptions"
                className={() =>
                  `app-top-link ${exceptionsActive ? 'active' : ''}`
                }
              >
                <IconException size={18} />
                Exceptions
              </NavLink>
            ) : null}
            {user && roleCanAccess(user.role, '/movements') ? (
              <NavLink
                to="/movements"
                className={() =>
                  `app-top-link ${movementsActive ? 'active' : ''}`
                }
              >
                <MaterialIcon name="swap_horiz" size={18} />
                Movements
              </NavLink>
            ) : null}
          </nav>

          <div className="app-top-divider" aria-hidden />

          <div className="app-top-utils">
            <div className="header-notif">
              <button
                type="button"
                className={`app-top-icon-btn ${notifOpen ? 'open' : ''}`}
                aria-label={`${notifBadge} unread notifications`}
                aria-expanded={notifOpen}
                aria-haspopup="dialog"
                title="Notifications"
                onClick={() => {
                  setNotifOpen((v) => !v)
                  setHeaderProfileOpen(false)
                  setNotifTuneOpen(false)
                }}
              >
                <IconNotifications size={22} />
                {notifBadge > 0 ? (
                  <span className="app-top-notif-dot" aria-hidden />
                ) : null}
              </button>
              {notifOpen ? (
                <div
                  className="header-notif-dropdown"
                  role="dialog"
                  aria-label="Notifications"
                >
                  <div className="header-notif-head">
                    <h2>Notifications</h2>
                    <div className="header-notif-head-actions">
                      <button
                        type="button"
                        className={`header-notif-icon-btn${
                          notifTuneOpen || notifUnreadOnly ? ' is-active' : ''
                        }`}
                        aria-label="Notification options"
                        aria-expanded={notifTuneOpen}
                        title="Options"
                        onClick={() => setNotifTuneOpen((v) => !v)}
                      >
                        <MaterialIcon name="tune" size={18} />
                      </button>
                      <button
                        type="button"
                        className="header-notif-icon-btn"
                        aria-label="Close notifications"
                        onClick={() => {
                          setNotifOpen(false)
                          setNotifTuneOpen(false)
                        }}
                      >
                        <MaterialIcon name="close" size={18} />
                      </button>
                      {notifTuneOpen ? (
                        <div className="header-notif-tune" role="menu">
                          <button
                            type="button"
                            role="menuitemcheckbox"
                            aria-checked={notifUnreadOnly}
                            className={`header-notif-tune-item${
                              notifUnreadOnly ? ' is-on' : ''
                            }`}
                            onClick={() => setNotifUnreadOnly((v) => !v)}
                          >
                            Unread only
                            <MaterialIcon
                              name={
                                notifUnreadOnly
                                  ? 'check_box'
                                  : 'check_box_outline_blank'
                              }
                              size={18}
                            />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div
                    className="header-notif-filters"
                    role="tablist"
                    aria-label="Notification filters"
                  >
                    {NOTIF_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        role="tab"
                        aria-selected={notifFilter === f.id}
                        className={`header-notif-chip${
                          notifFilter === f.id ? ' is-active' : ''
                        }`}
                        onClick={() => setNotifFilter(f.id)}
                      >
                        <MaterialIcon name={f.icon} size={16} />
                        <span>{f.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="header-notif-list">
                    {notifGroups.map((group, gi) => {
                      const groupUnread = group.items.filter((n) => !isRead(n.id))
                      return (
                      <section key={group.label} className="header-notif-group">
                        <div className="header-notif-group-head">
                          <h3>{group.label}</h3>
                          {gi === 0 && groupUnread.length > 0 ? (
                            <button
                              type="button"
                              className="header-notif-mark"
                              onClick={() =>
                                markAllRead(notifications.map((n) => n.id))
                              }
                            >
                              Mark all as read
                            </button>
                          ) : null}
                        </div>
                        {group.items.map((n) => {
                          const unread = !isRead(n.id)
                          const iconTone = unread
                            ? n.tone === 'critical' || n.tone === 'warn'
                              ? 'critical'
                              : 'info'
                            : 'read'
                          return (
                            <div
                              key={n.id}
                              className={`header-notif-item${
                                unread ? ' is-unread' : ' is-read'
                              }`}
                            >
                              <button
                                type="button"
                                className="header-notif-body"
                                aria-label={`${unread ? 'Unread. ' : 'Read. '}${n.title}`}
                                onClick={() => {
                                  markRead(n.id)
                                  setNotifOpen(false)
                                  setNotifTuneOpen(false)
                                  navigate(n.href)
                                }}
                              >
                                <span
                                  className={`header-notif-icon ${iconTone}`}
                                  aria-hidden
                                >
                                  <MaterialIcon
                                    name={notifIcon(n.category, n.tone, unread)}
                                    size={18}
                                    filled={iconTone === 'critical'}
                                  />
                                </span>
                                <span className="header-notif-copy">
                                  <strong>{n.title}</strong>
                                  <span className="header-notif-detail">
                                    {n.detail}
                                  </span>
                                  {unread ? (
                                    <span className="header-notif-link">
                                      View details →
                                    </span>
                                  ) : null}
                                </span>
                              </button>
                              <div className="header-notif-aside">
                                <time
                                  dateTime={new Date(n.createdAt).toISOString()}
                                >
                                  {formatUsTime(new Date(n.createdAt))}
                                </time>
                                <button
                                  type="button"
                                  className="header-notif-delete"
                                  aria-label={`Delete ${n.title}`}
                                  title="Delete"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    removeNotification(n.id)
                                  }}
                                >
                                  <MaterialIcon name="delete" size={16} />
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </section>
                    )})}
                    {!filteredNotifications.length ? (
                      <div className="header-notif-empty">
                        No notifications
                        {notifUnreadOnly
                          ? ' unread'
                          : notifFilter !== 'all'
                            ? ' in this filter'
                            : ''}
                      </div>
                    ) : null}
                  </div>
                  <div className="header-notif-foot">
                    <button
                      type="button"
                      className={`header-notif-refresh${
                        autoRefresh ? ' is-on' : ''
                      }`}
                      role="switch"
                      aria-checked={autoRefresh}
                      onClick={() => setAutoRefresh(!autoRefresh)}
                    >
                      Auto refresh
                      <span className="header-notif-switch" aria-hidden>
                        <span className="header-notif-switch-thumb" />
                      </span>
                      <span className="header-notif-refresh-state">
                        {autoRefresh ? 'On' : 'Off'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="app-top-profile">
              <button
                type="button"
                className={`app-top-icon-btn ${headerProfileOpen ? 'open' : ''}`}
                aria-label="Account menu"
                aria-expanded={headerProfileOpen}
                aria-haspopup="menu"
                title="Account"
                onClick={() => {
                  setHeaderProfileOpen((v) => !v)
                  setNotifOpen(false)
                }}
              >
                <IconAccount size={24} />
              </button>
              {headerProfileOpen ? (
                <div className="app-top-profile-menu" role="menu">
                  <div className="app-top-profile-meta">
                    <strong>{user?.name}</strong>
                    <span>{user?.roleLabel}</span>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar-settings-item"
                    onClick={() => {
                      setHeaderProfileOpen(false)
                      setAccountPanel('profile')
                    }}
                  >
                    Edit profile
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar-settings-item"
                    onClick={() => {
                      setHeaderProfileOpen(false)
                      setAccountPanel('password')
                    }}
                  >
                    Change password
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar-settings-item sidebar-settings-item-danger"
                    onClick={handleLogout}
                  >
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="shell">
          {pathBlocked && user ? (
            <Navigate to={roleHomePath(user.role)} replace />
          ) : (
            <Suspense fallback={<RouteFallback />}>
              <Outlet />
            </Suspense>
          )}
        </main>
      </div>

      <AccountSettingsModals
        panel={accountPanel}
        onClose={() => setAccountPanel(null)}
      />

      {helpOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="modal-panel modal-panel-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <div className="eyebrow">Support</div>
                <h2 id="help-title">Help</h2>
              </div>
              <ModalCloseBtn onClick={() => setHelpOpen(false)} />
            </div>
            <div className="modal-body">
              <p className="trailer-meta" style={{ marginTop: 0 }}>
                Smart Yard guides yard ops, cold-chain checks, gate, and
                exceptions for this site.
              </p>
              <ul className="help-list">
                <li>
                  Demo sign-in password: <strong>yard-demo</strong>
                </li>
                <li>
                  Use Settings to edit your profile or change your password.
                </li>
                <li>
                  Ask a Platform Admin for role changes or new user accounts.
                </li>
              </ul>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setHelpOpen(false)}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
    {confirmDialog}
    {yardSwitching ? (
      <div className="yard-switch-overlay" role="status" aria-live="polite">
        <div className="yard-switch-overlay-card">
          <div className="yard-switch-scene" aria-hidden>
            <MaterialIcon
              name="location_on"
              size={22}
              filled
              className="yard-switch-pin"
            />
            <div className="yard-switch-road">
              <span className="yard-switch-dashes" />
              <span className="yard-switch-truck">
                <MaterialIcon name="local_shipping" size={30} filled />
              </span>
            </div>
            <MaterialIcon
              name="warehouse"
              size={22}
              filled
              className="yard-switch-pin is-dest"
            />
          </div>
          <p>Loading {selectedYard.name}…</p>
        </div>
      </div>
    ) : null}
    </>
  )
}
