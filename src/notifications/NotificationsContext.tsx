import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { SnackbarTone } from '../components/Snackbar'
import { useYard } from '../yard/YardContext'

export type NotificationTone = 'critical' | 'warn' | 'info'

export type AppNotification = {
  id: string
  title: string
  detail: string
  tone: NotificationTone
  href: string
  createdAt: number
}

type NotificationsContextValue = {
  notifications: AppNotification[]
  unreadCount: number
  autoRefresh: boolean
  setAutoRefresh: (value: boolean) => void
  pushNotification: (input: {
    title: string
    detail: string
    tone?: NotificationTone
    href?: string
  }) => void
  pushFromToast: (message: string, tone?: SnackbarTone) => void
  markRead: (id: string) => void
  markAllRead: (ids?: string[]) => void
  removeNotification: (id: string) => void
  isRead: (id: string) => boolean
  isDismissed: (id: string) => boolean
  clearNotifications: () => void
}

const NotificationsContext = createContext<NotificationsContextValue | null>(
  null,
)

const MAX_ITEMS = 30
const AUTO_REFRESH_KEY = 'bh.notif.autoRefresh'

function readAutoRefresh(): boolean {
  try {
    const value = localStorage.getItem(AUTO_REFRESH_KEY)
    if (value === '0') return false
    if (value === '1') return true
  } catch {
    /* ignore */
  }
  return true
}

function toneFromSnackbar(tone: SnackbarTone | undefined): NotificationTone {
  if (tone === 'error') return 'critical'
  if (tone === 'success') return 'info'
  return 'info'
}

function hrefFromMessage(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('exception') || lower.includes('qa hold')) {
    return '/exceptions'
  }
  if (lower.includes('gate') || lower.includes('checked in') || lower.includes('outbound')) {
    return '/gate'
  }
  if (
    lower.includes('temperature') ||
    lower.includes('reefer') ||
    lower.includes('cold-chain') ||
    lower.includes('excursion')
  ) {
    return '/temperature'
  }
  if (lower.includes('device') || lower.includes('ble') || lower.includes('gps') || lower.includes('battery')) {
    return '/devices'
  }
  if (lower.includes('otm') || lower.includes('thermo') || lower.includes('carrier') || lower.includes('integration')) {
    return '/integrations'
  }
  if (lower.includes('geofence') || lower.includes('fuel') || lower.includes('dwell')) {
    return '/yards'
  }
  return '/exceptions'
}

function splitMessage(message: string): { title: string; detail: string } {
  const parts = message.split(' · ')
  if (parts.length >= 2) {
    return { title: parts[0]!.trim(), detail: parts.slice(1).join(' · ').trim() }
  }
  const dash = message.indexOf(' — ')
  if (dash > 0) {
    return {
      title: message.slice(0, dash).trim(),
      detail: message.slice(dash + 3).trim(),
    }
  }
  return { title: 'Yard update', detail: message }
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { selectedYardId } = useYard()
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [readIds, setReadIds] = useState<Record<string, true>>({})
  const [dismissedIds, setDismissedIds] = useState<Record<string, true>>({})
  const [autoRefresh, setAutoRefreshState] = useState(readAutoRefresh)

  const setAutoRefresh = useCallback((value: boolean) => {
    setAutoRefreshState(value)
    try {
      localStorage.setItem(AUTO_REFRESH_KEY, value ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    setNotifications([])
    setReadIds({})
    setDismissedIds({})
  }, [selectedYardId])

  const pushNotification = useCallback(
    (input: {
      title: string
      detail: string
      tone?: NotificationTone
      href?: string
    }) => {
      if (!autoRefresh) return
      const item: AppNotification = {
        id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title: input.title,
        detail: input.detail,
        tone: input.tone ?? 'info',
        href: input.href ?? '/exceptions',
        createdAt: Date.now(),
      }
      setNotifications((prev) => [item, ...prev].slice(0, MAX_ITEMS))
    },
    [autoRefresh],
  )

  const pushFromToast = useCallback(
    (message: string, tone?: SnackbarTone) => {
      const { title, detail } = splitMessage(message)
      pushNotification({
        title,
        detail,
        tone: toneFromSnackbar(tone),
        href: hrefFromMessage(message),
      })
    },
    [pushNotification],
  )

  const markRead = useCallback((id: string) => {
    setReadIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
  }, [])

  const markAllRead = useCallback((ids?: string[]) => {
    setReadIds((prev) => {
      const next = { ...prev }
      const toMark = ids ?? notifications.map((n) => n.id)
      for (const id of toMark) next[id] = true
      return next
    })
  }, [notifications])

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
    setDismissedIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
    setReadIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
  }, [])

  const isRead = useCallback((id: string) => Boolean(readIds[id]), [readIds])
  const isDismissed = useCallback(
    (id: string) => Boolean(dismissedIds[id]),
    [dismissedIds],
  )

  const clearNotifications = useCallback(() => {
    setNotifications([])
    setReadIds({})
    setDismissedIds({})
  }, [])

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds[n.id] && !dismissedIds[n.id]).length,
    [notifications, readIds, dismissedIds],
  )

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      autoRefresh,
      setAutoRefresh,
      pushNotification,
      pushFromToast,
      markRead,
      markAllRead,
      removeNotification,
      isRead,
      isDismissed,
      clearNotifications,
    }),
    [
      notifications,
      unreadCount,
      autoRefresh,
      setAutoRefresh,
      pushNotification,
      pushFromToast,
      markRead,
      markAllRead,
      removeNotification,
      isRead,
      isDismissed,
      clearNotifications,
    ],
  )

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext)
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationsProvider')
  }
  return ctx
}
