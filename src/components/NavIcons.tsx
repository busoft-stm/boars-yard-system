import type { ReactElement, ReactNode } from 'react'

export type NavIconName =
  | 'dashboard'
  | 'users'
  | 'sites'
  | 'yard-map'
  | 'trailers'
  | 'devices'
  | 'gates'
  | 'movements'
  | 'cold-chain'
  | 'exceptions'
  | 'integrations'
  | 'support'
  | 'logout'

type Props = {
  name: NavIconName
  size?: number
}

function Frame({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      className="nav-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      {children}
    </svg>
  )
}

const stroke = {
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

function DashboardGlyph() {
  return (
    <>
      <rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" fillOpacity="0.18" {...stroke} />
      <rect x="13" y="3" width="8" height="5.5" rx="2" {...stroke} />
      <rect x="13" y="11" width="8" height="10" rx="2" fill="currentColor" fillOpacity="0.18" {...stroke} />
      <rect x="3" y="13.5" width="8" height="7.5" rx="2" {...stroke} />
    </>
  )
}

function UsersGlyph() {
  return (
    <>
      <circle cx="9" cy="8" r="2.6" fill="currentColor" fillOpacity="0.18" {...stroke} />
      <path d="M4.2 19c.4-3.1 2.4-4.8 4.8-4.8s4.4 1.7 4.8 4.8" {...stroke} />
      <circle cx="16.4" cy="8.4" r="2.1" {...stroke} />
      <path d="M15.2 14.3c1.9.2 3.6 1.5 4.4 4.7" {...stroke} />
    </>
  )
}

function SitesGlyph() {
  return (
    <>
      <path
        d="M4 20V8.5L12 4l8 4.5V20"
        fill="currentColor"
        fillOpacity="0.14"
        {...stroke}
      />
      <path d="M9 20v-6h6v6" {...stroke} />
      <path d="M9.5 10h.1M12 10h.1M14.5 10h.1" {...stroke} />
    </>
  )
}

function YardMapGlyph() {
  return (
    <>
      <path
        d="M4.5 6.5 9 5l6 2 4.5-1.5v12L15 19l-6-2-4.5 1.5v-12Z"
        fill="currentColor"
        fillOpacity="0.14"
        {...stroke}
      />
      <path d="M9 5.2v11.6M15 7.2v11.6" {...stroke} />
      <path d="M12 10.2c1.4 0 2.4 1.1 2.4 2.3 0 1.7-2.4 3.7-2.4 3.7s-2.4-2-2.4-3.7c0-1.2 1-2.3 2.4-2.3Z" {...stroke} />
      <circle cx="12" cy="12.4" r="0.7" fill="currentColor" />
    </>
  )
}

function TrailersGlyph() {
  return (
    <>
      <rect x="2.35" y="4.55" width="12.45" height="10.7" rx="1.4" {...stroke} />
      <path d="M8.55 6.75v6.35M5.8 8.35 11.3 11.7M5.8 11.7 11.3 8.35" {...stroke} />
      <path d="M14.8 7.55h2.35c2.05 0 3.95 1.55 4.1 3.85v3.85H14.8V7.55Z" {...stroke} />
      <path d="M16.35 9.35h1.45c1.15 0 2.15.7 2.3 1.85H16.35V9.35Z" {...stroke} />
      <path d="M4.15 16.35h15.7" {...stroke} />
      <circle cx="7.35" cy="17.75" r="1.85" {...stroke} />
      <circle cx="17.55" cy="17.75" r="1.85" {...stroke} />
    </>
  )
}

function DevicesGlyph() {
  return (
    <>
      <rect
        x="4"
        y="5"
        width="11.5"
        height="14"
        rx="2.2"
        fill="currentColor"
        fillOpacity="0.14"
        {...stroke}
      />
      <path d="M7 9h5.5M7 12h3.5" {...stroke} />
      <path d="M17.2 8.2c1.4 1.3 1.4 3.3 0 4.6M19.4 6.4c2.3 2.2 2.3 5.8 0 8" {...stroke} />
    </>
  )
}

function GatesGlyph() {
  return (
    <>
      <path d="M5 20V6.5" {...stroke} />
      <path d="M19 20V6.5" {...stroke} />
      <path d="M4 6.5h16" {...stroke} />
      <path
        d="M5.5 11.2h10.2l2.3-2.2"
        fill="currentColor"
        fillOpacity="0.16"
        {...stroke}
      />
      <circle cx="5" cy="11.2" r="1.1" fill="currentColor" />
    </>
  )
}

function MovementsGlyph() {
  return (
    <>
      <path d="M4 8.5h11.5l3 3" {...stroke} />
      <path d="M13.2 5.8 16.2 8.5 13.2 11.2" {...stroke} />
      <path d="M20 15.5H8.5l-3-3" {...stroke} />
      <path d="M10.8 18.2 7.8 15.5 10.8 12.8" {...stroke} />
    </>
  )
}

function ColdChainGlyph() {
  return (
    <>
      <path d="M12 3.5v17" {...stroke} />
      <path d="M12 8.2 8.2 6.2M12 8.2l3.8-2M12 15.8 8.2 17.8M12 15.8l3.8 2" {...stroke} />
      <path d="M6.8 12h10.4" {...stroke} />
      <path d="M8.4 9.2 6.8 12l1.6 2.8M15.6 9.2 17.2 12l-1.6 2.8" {...stroke} />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" />
    </>
  )
}

function ExceptionsGlyph() {
  return (
    <>
      <path
        d="M12 4.2 21 19.5H3L12 4.2Z"
        fill="currentColor"
        fillOpacity="0.16"
        {...stroke}
      />
      <path d="M12 10v4.2" {...stroke} />
      <circle cx="12" cy="16.6" r="0.85" fill="currentColor" />
    </>
  )
}

function IntegrationsGlyph() {
  return (
    <>
      <circle cx="12" cy="12" r="2.4" fill="currentColor" fillOpacity="0.2" {...stroke} />
      <circle cx="5.2" cy="6.4" r="2" {...stroke} />
      <circle cx="18.8" cy="7.2" r="2" {...stroke} />
      <circle cx="7.2" cy="18.4" r="2" {...stroke} />
      <circle cx="17.6" cy="17.6" r="2" {...stroke} />
      <path d="M7 7.8 10.2 10.4M16.9 8.8 14.1 10.6M8.8 16.8 10.4 14.1M15.8 16.2 13.8 14" {...stroke} />
    </>
  )
}

function SupportGlyph() {
  return (
    <>
      <path
        d="M6.4 11.5V10a5.6 5.6 0 0 1 11.2 0v1.5"
        {...stroke}
      />
      <path
        d="M6.4 11.5h-1A1.4 1.4 0 0 0 4 12.9v2.4A1.4 1.4 0 0 0 5.4 16.7h1V11.5Z"
        fill="currentColor"
        fillOpacity="0.16"
        {...stroke}
      />
      <path
        d="M17.6 11.5h1a1.4 1.4 0 0 1 1.4 1.4v2.4a1.4 1.4 0 0 1-1.4 1.4h-1V11.5Z"
        fill="currentColor"
        fillOpacity="0.16"
        {...stroke}
      />
      <path d="M17.6 16.7v.8A3.4 3.4 0 0 1 14.2 21h-1.4" {...stroke} />
    </>
  )
}

function LogoutGlyph() {
  return (
    <>
      <path
        d="M13.5 5H7.8A1.8 1.8 0 0 0 6 6.8v10.4A1.8 1.8 0 0 0 7.8 19h5.7"
        {...stroke}
      />
      <path d="M10.5 12H21" {...stroke} />
      <path d="M17.4 8.6 21 12l-3.6 3.4" {...stroke} />
    </>
  )
}

const GLYPHS: Record<NavIconName, () => ReactElement> = {
  dashboard: DashboardGlyph,
  users: UsersGlyph,
  sites: SitesGlyph,
  'yard-map': YardMapGlyph,
  trailers: TrailersGlyph,
  devices: DevicesGlyph,
  gates: GatesGlyph,
  movements: MovementsGlyph,
  'cold-chain': ColdChainGlyph,
  exceptions: ExceptionsGlyph,
  integrations: IntegrationsGlyph,
  support: SupportGlyph,
  logout: LogoutGlyph,
}

export function NavIcon({ name, size = 22 }: Props) {
  const Glyph = GLYPHS[name]
  return (
    <Frame size={size}>
      <Glyph />
    </Frame>
  )
}
