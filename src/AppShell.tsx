import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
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
  IconSearch,
  ModalCloseBtn,
} from './components/ActionIcons'
import { BrandLogo } from './components/BrandLogo'
import { MaterialIcon } from './components/MaterialIcon'
import { roleCanAccess, roleHomePath } from './data/users'
import { useYard } from './yard/YardContext'
import { useExceptions } from './exceptions/ExceptionsContext'
import { useNotifications } from './notifications/NotificationsContext'
import { useSmartYard } from './smart/SmartYardContext'
import { SMART_ALERT_LABELS } from './data/smartEnterprise'
import type { Trailer } from './data/trailers'

const SEARCH_RESULT_LIMIT = 8

function trailerMatchRank(t: Trailer, q: string) {
  const number = t.number.toLowerCase()
  if (number === q) return 0
  if (number.startsWith(q)) return 1
  if (number.includes(q)) return 2
  const hay =
    `${t.seal} ${t.slot ?? ''} ${t.fleetAssetId ?? ''} ${t.carrier}`.toLowerCase()
  if (hay.includes(q)) return 3
  return -1
}

function filterTrailerSuggestions(trailers: Trailer[], raw: string) {
  const q = raw.trim().toLowerCase()
  if (!q) return []
  return trailers
    .map((t) => ({ t, rank: trailerMatchRank(t, q) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.t.number.localeCompare(b.t.number))
    .slice(0, SEARCH_RESULT_LIMIT)
    .map((x) => x.t)
}

function highlightMatch(text: string, raw: string) {
  const q = raw.trim()
  if (!q) return text
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  )
}

function trailerSearchMeta(t: Trailer) {
  if (t.status === 'Departed') return 'Off site'
  if (t.slot) return `${t.status} · ${t.slot}`
  return t.status
}

const links: {
  to: string
  label: string
  icon: string
  end?: boolean
  adminOnly?: boolean
}[] = [
  { to: '/', label: 'Dashboard', icon: 'space_dashboard', end: true },
  { to: '/users', label: 'Users', icon: 'group', adminOnly: true },
  { to: '/yards', label: 'Yards', icon: 'map' },
  { to: '/trailers', label: 'Trailers', icon: 'local_shipping' },
  { to: '/devices', label: 'Trailer Devices', icon: 'devices' },
  { to: '/gate', label: 'Gates', icon: 'sensor_door' },
  { to: '/movements', label: 'Movements', icon: 'swap_horiz' },
  { to: '/temperature', label: 'Cold Chain', icon: 'ac_unit' },
  { to: '/exceptions', label: 'Exceptions', icon: 'warning' },
  { to: '/integrations', label: 'Integrations', icon: 'hub', adminOnly: true },
]

type NotifTone = 'critical' | 'warn' | 'info'

type HeaderNotification = {
  id: string
  title: string
  detail: string
  tone: NotifTone
  href: string
}

export function AppShell() {
  const { user, logout, canManageUsers } = useAuth()
  const { metrics, trailers, gateEvents } = useYard()
  const { rows: exceptionRows } = useExceptions()
  const {
    notifications: liveNotifications,
    unreadCount,
    markAllRead,
  } = useNotifications()
  const { smartAlerts } = useSmartYard()
  const navigate = useNavigate()
  const location = useLocation()
  const openExceptions = exceptionRows.filter((r) => r.status !== 'resolved')
  const [headerProfileOpen, setHeaderProfileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [accountPanel, setAccountPanel] = useState<'profile' | 'password' | null>(
    null,
  )
  const [searchQ, setSearchQ] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchIndex, setSearchIndex] = useState(0)
  const headerRef = useRef<HTMLElement>(null)
  const searchWrapRef = useRef<HTMLDivElement>(null)

  const baselineNotifications = useMemo(() => {
    const items: HeaderNotification[] = []

    for (const alert of smartAlerts.slice(0, 5)) {
      if (alert.href === '/dock' || /dock/i.test(alert.detail + alert.title)) {
        continue
      }
      items.push({
        id: `smart-${alert.id}`,
        title: alert.title || SMART_ALERT_LABELS[alert.type],
        detail: `${alert.detail}${alert.trailerNumber ? ` · ${alert.trailerNumber}` : ''} · ${alert.time}`,
        tone: alert.severity,
        href: alert.href,
      })
    }

    for (const row of openExceptions.slice(0, 4)) {
      const t = trailers.find((x) => x.id === row.trailerId)
      items.push({
        id: `ex-${row.id}`,
        title: t?.number ?? 'Trailer',
        detail: `${row.reason} · ${row.status}${row.assignee ? ` · ${row.assignee}` : ''}`,
        tone:
          row.severity === 'critical'
            ? 'critical'
            : row.severity === 'warn'
              ? 'warn'
              : 'info',
        href: '/exceptions',
      })
    }

    for (const g of gateEvents
      .filter((e) => e.status === 'held' || e.status === 'processing')
      .slice(0, 2)) {
      items.push({
        id: `gate-${g.id}`,
        title: `Gate · ${g.trailerNumber}`,
        detail: `${g.status} · ${g.lane} · ${g.time}`,
        tone: g.status === 'held' ? 'critical' : 'warn',
        href: '/gate',
      })
    }

    if (metrics.critical > 0) {
      items.push({
        id: 'temp-crit',
        title: 'Cold-chain excursions',
        detail: `${metrics.critical} trailer${metrics.critical === 1 ? '' : 's'} above critical threshold`,
        tone: 'critical',
        href: '/temperature',
      })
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
    }))
    const seen = new Set(live.map((n) => n.id))
    const rest = baselineNotifications.filter((n) => !seen.has(n.id))
    return [...live, ...rest].slice(0, 12)
  }, [liveNotifications, baselineNotifications])

  const notifBadge = unreadCount > 0 ? unreadCount : 0

  const visibleLinks = links.filter((l) => {
    if (l.adminOnly) return canManageUsers
    if (!user) return false
    return roleCanAccess(user.role, l.to)
  })

  const canSearchTrailers = !!user && roleCanAccess(user.role, '/trailers')
  const searchSuggestions = useMemo(
    () => (canSearchTrailers ? filterTrailerSuggestions(trailers, searchQ) : []),
    [canSearchTrailers, trailers, searchQ],
  )
  const searchListId = 'header-trailer-search-list'
  const showSearchResults = searchOpen && searchQ.trim().length > 0 && canSearchTrailers

  useEffect(() => {
    setSearchIndex(0)
  }, [searchQ])

  useEffect(() => {
    setSearchOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!searchOpen) return
    function onDoc(e: MouseEvent) {
      if (!searchWrapRef.current?.contains(e.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [searchOpen])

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
        setNotifOpen(false)
        setHeaderProfileOpen(false)
        setHelpOpen(false)
        setSearchOpen(false)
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

  function closeSearch() {
    setSearchOpen(false)
    setSearchIndex(0)
  }

  function goToTrailer(id: string) {
    setSearchQ('')
    closeSearch()
    navigate(`/trailer/${id}`)
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault()
    if (!canSearchTrailers) return
    const highlighted = searchSuggestions[searchIndex]
    if (highlighted) {
      goToTrailer(highlighted.id)
      return
    }
    const q = searchQ.trim().toLowerCase()
    if (!q) return
    const trailer = filterTrailerSuggestions(trailers, q)[0]
    if (trailer) {
      goToTrailer(trailer.id)
      return
    }
    closeSearch()
    navigate('/trailers')
  }

  function onSearchKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      e.preventDefault()
      closeSearch()
      e.currentTarget.blur()
      return
    }
    if (!searchSuggestions.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSearchOpen(true)
      setSearchIndex((i) => Math.min(i + 1, searchSuggestions.length - 1))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSearchOpen(true)
      setSearchIndex((i) => Math.max(i - 1, 0))
    }
  }

  const pathBlocked =
    !!user &&
    (location.pathname === '/users'
      ? !canManageUsers
      : !roleCanAccess(user.role, location.pathname))

  const exceptionsActive = location.pathname.startsWith('/exceptions')
  const movementsActive = location.pathname.startsWith('/movements')

  return (
    <div className="app app-shell">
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
            {visibleLinks.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className="sidebar-nav-link">
                <MaterialIcon name={l.icon} size={20} />
                <span>{l.label}</span>
              </NavLink>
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
              <MaterialIcon name="support_agent" size={20} />
              <span>Support</span>
            </button>
            <button
              type="button"
              className="sidebar-nav-link sidebar-nav-action"
              onClick={handleLogout}
            >
              <MaterialIcon name="logout" size={20} />
              <span>Logout</span>
            </button>
          </div>
        </nav>
      </aside>

      <div className="shell-main">
        <header className="app-top-header" ref={headerRef}>
          <div
            className={`app-top-search-wrap${showSearchResults ? ' is-open' : ''}`}
            ref={searchWrapRef}
          >
            <form className="app-top-search" onSubmit={handleSearch} role="search">
              <IconSearch size={20} />
              <input
                type="search"
                value={searchQ}
                onChange={(e) => {
                  setSearchQ(e.target.value)
                  setSearchOpen(true)
                  setNotifOpen(false)
                  setHeaderProfileOpen(false)
                }}
                onFocus={() => {
                  if (searchQ.trim()) setSearchOpen(true)
                }}
                onKeyDown={onSearchKeyDown}
                placeholder="Search trailer number…"
                aria-label="Search trailer number"
                aria-autocomplete="list"
                aria-expanded={showSearchResults}
                aria-controls={searchListId}
                aria-activedescendant={
                  showSearchResults && searchSuggestions[searchIndex]
                    ? `${searchListId}-${searchSuggestions[searchIndex].id}`
                    : undefined
                }
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
              />
            </form>
            {showSearchResults ? (
              <ul
                id={searchListId}
                className="app-top-search-results"
                role="listbox"
                aria-label="Matching trailers"
              >
                {searchSuggestions.map((t, i) => (
                  <li key={t.id} role="presentation">
                    <button
                      type="button"
                      id={`${searchListId}-${t.id}`}
                      role="option"
                      aria-selected={i === searchIndex}
                      className={`app-top-search-option${
                        i === searchIndex ? ' is-active' : ''
                      }`}
                      onMouseEnter={() => setSearchIndex(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => goToTrailer(t.id)}
                    >
                      <span className="app-top-search-option-id">
                        {highlightMatch(t.number, searchQ)}
                      </span>
                      <span className="app-top-search-option-meta">
                        {trailerSearchMeta(t)}
                        {t.carrier ? ` · ${t.carrier}` : ''}
                      </span>
                    </button>
                  </li>
                ))}
                {!searchSuggestions.length ? (
                  <li className="app-top-search-empty" role="option" aria-selected={false}>
                    No matching trailers
                  </li>
                ) : null}
              </ul>
            ) : null}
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
                  setNotifOpen((v) => {
                    const next = !v
                    if (next) markAllRead()
                    return next
                  })
                  setHeaderProfileOpen(false)
                  setSearchOpen(false)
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
                    <strong>Notifications</strong>
                    <span>{notifications.length} recent</span>
                  </div>
                  <div className="header-notif-list">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="header-notif-item"
                        onClick={() => {
                          setNotifOpen(false)
                          navigate(n.href)
                        }}
                      >
                        <span
                          className={`header-notif-dot ${n.tone}`}
                          aria-hidden
                        />
                        <span className="header-notif-copy">
                          <strong>{n.title}</strong>
                          <span>{n.detail}</span>
                        </span>
                      </button>
                    ))}
                    {!notifications.length ? (
                      <div className="header-notif-empty">
                        No new notifications
                      </div>
                    ) : null}
                  </div>
                  <div className="header-notif-foot">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        setNotifOpen(false)
                        navigate('/exceptions')
                      }}
                    >
                      View exceptions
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
                  setSearchOpen(false)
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
            <Outlet />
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
  )
}
