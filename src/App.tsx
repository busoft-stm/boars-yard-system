import { lazy, Suspense, type ComponentType } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { RequireAuth } from './auth/RequireAuth'
import { AppShell } from './AppShell'
import { YardProvider } from './yard/YardContext'
import { UsersProvider } from './users/UsersContext'
import { SitesProvider } from './sites/SitesContext'
import { DevicesProvider } from './devices/DevicesContext'
import { SmartYardProvider } from './smart/SmartYardContext'
import { ExceptionsProvider } from './exceptions/ExceptionsContext'
import { GeofenceProvider } from './geofence/GeofenceContext'
import { NotificationsProvider } from './notifications/NotificationsContext'
import { DbBoot } from './db/DbBoot'
import { SnackbarProvider } from './components/Snackbar'
import { LiveOpsToasts } from './components/LiveOpsToasts'
import { GlobalActionTooltips } from './components/GlobalActionTooltips'
import { RouteFallback } from './components/RouteFallback'

function lazyNamed<M extends Record<string, ComponentType>>(
  loader: () => Promise<M>,
  exportName: keyof M & string,
) {
  return lazy(async () => {
    const mod = await loader()
    return { default: mod[exportName] }
  })
}

const LoginPage = lazyNamed(() => import('./pages/LoginPage'), 'LoginPage')
const CommandCenter = lazyNamed(
  () => import('./pages/CommandCenter'),
  'CommandCenter',
)
const YardMapPage = lazyNamed(() => import('./pages/YardMapPage'), 'YardMapPage')
const TrailersPage = lazyNamed(() => import('./pages/TrailersPage'), 'TrailersPage')
const TemperaturePage = lazyNamed(
  () => import('./pages/TemperaturePage'),
  'TemperaturePage',
)
const GatePage = lazyNamed(() => import('./pages/GatePage'), 'GatePage')
const MovementsPage = lazyNamed(
  () => import('./pages/MovementsPage'),
  'MovementsPage',
)
const AlertsPage = lazyNamed(() => import('./pages/AlertsPage'), 'AlertsPage')
const TrailerDetail = lazyNamed(
  () => import('./pages/TrailerDetail'),
  'TrailerDetail',
)
const UsersPage = lazyNamed(() => import('./pages/UsersPage'), 'UsersPage')
const SitesPage = lazyNamed(() => import('./pages/SitesPage'), 'SitesPage')
const DockPage = lazyNamed(() => import('./pages/DockPage'), 'DockPage')
const DevicesPage = lazyNamed(() => import('./pages/DevicesPage'), 'DevicesPage')
const AnalyticsPage = lazyNamed(
  () => import('./pages/AnalyticsPage'),
  'AnalyticsPage',
)
const ReportsPage = lazyNamed(() => import('./pages/ReportsPage'), 'ReportsPage')
const InsightsPage = lazyNamed(() => import('./pages/InsightsPage'), 'InsightsPage')
const IntegrationsPage = lazyNamed(
  () => import('./pages/IntegrationsPage'),
  'IntegrationsPage',
)
const YardInfrastructurePage = lazyNamed(
  () => import('./pages/YardInfrastructurePage'),
  'YardInfrastructurePage',
)
const YardInfrastructureV2Page = lazyNamed(
  () => import('./pages/YardInfrastructureV2Page'),
  'YardInfrastructureV2Page',
)
const ArchitecturePage = lazyNamed(
  () => import('./pages/ArchitecturePage'),
  'ArchitecturePage',
)
const MobileShell = lazyNamed(() => import('./mobile/MobileShell'), 'MobileShell')
const MobileHome = lazyNamed(() => import('./mobile/MobileHome'), 'MobileHome')
const MobileScan = lazyNamed(() => import('./mobile/MobileScan'), 'MobileScan')
const MobileInspect = lazyNamed(
  () => import('./mobile/MobileInspect'),
  'MobileInspect',
)
const MobileAlerts = lazyNamed(
  () => import('./mobile/MobileAlerts'),
  'MobileAlerts',
)
const MobileMap = lazyNamed(() => import('./mobile/MobileMap'), 'MobileMap')

const routerBasename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

export default function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <DbBoot>
        <SnackbarProvider>
          <GlobalActionTooltips />
          <UsersProvider>
            <SitesProvider>
            <DevicesProvider>
              <AuthProvider>
                <YardProvider>
                  <SmartYardProvider>
                  <ExceptionsProvider>
                  <NotificationsProvider>
                  <GeofenceProvider>
                  <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route element={<RequireAuth />}>
                      <Route
                        element={
                          <>
                            <LiveOpsToasts />
                            <Outlet />
                          </>
                        }
                      >
                      <Route path="mobile" element={<MobileShell />}>
                        <Route index element={<MobileHome />} />
                        <Route path="scan" element={<MobileScan />} />
                        <Route path="inspect" element={<MobileInspect />} />
                        <Route path="alerts" element={<MobileAlerts />} />
                        <Route path="map" element={<MobileMap />} />
                      </Route>
                      <Route
                        path="m/*"
                        element={<Navigate to="/mobile" replace />}
                      />
                      <Route element={<AppShell />}>
                        <Route index element={<CommandCenter />} />
                        <Route path="yards" element={<YardMapPage />} />
                        <Route
                          path="map"
                          element={<Navigate to="/yards" replace />}
                        />
                        <Route path="trailers" element={<TrailersPage />} />
                        <Route path="temperature" element={<TemperaturePage />} />
                        <Route path="gate" element={<GatePage />} />
                        <Route path="dock" element={<DockPage />} />
                        <Route path="movements" element={<MovementsPage />} />
                        <Route path="exceptions" element={<AlertsPage />} />
                        <Route
                          path="alerts"
                          element={<Navigate to="/exceptions" replace />}
                        />
                        <Route
                          path="walk"
                          element={<Navigate to="/exceptions" replace />}
                        />
                        <Route path="devices" element={<DevicesPage />} />
                        <Route
                          path="infrastructure"
                          element={<YardInfrastructureV2Page />}
                        />
                        <Route
                          path="infrastructure-old"
                          element={<YardInfrastructurePage />}
                        />
                        <Route
                          path="infrastructure-v2"
                          element={<Navigate to="/infrastructure" replace />}
                        />
                        <Route path="analytics" element={<AnalyticsPage />} />
                        <Route path="reports" element={<ReportsPage />} />
                        <Route path="insights" element={<InsightsPage />} />
                        <Route path="integrations" element={<IntegrationsPage />} />
                        <Route path="architecture" element={<ArchitecturePage />} />
                        <Route path="users" element={<UsersPage />} />
                        <Route path="sites" element={<SitesPage />} />
                        <Route path="trailer/:id" element={<TrailerDetail />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                      </Route>
                      </Route>
                    </Route>
                  </Routes>
                  </Suspense>
                  </GeofenceProvider>
                  </NotificationsProvider>
                  </ExceptionsProvider>
                  </SmartYardProvider>
                </YardProvider>
              </AuthProvider>
            </DevicesProvider>
            </SitesProvider>
          </UsersProvider>
        </SnackbarProvider>
      </DbBoot>
    </BrowserRouter>
  )
}
