import { useEffect, useRef, type ReactNode } from 'react'
import mapboxgl from 'mapbox-gl'
import type { Feature, Polygon } from 'geojson'
import 'mapbox-gl/dist/mapbox-gl.css'
import {
  YARD_BOUNDARY_GEOJSON,
  YARD_GPS_ORIGIN,
  type InfraKind,
  type YardInfraAsset,
} from '../data/smartEnterprise'
import { MAPBOX_ACCESS_TOKEN, MAPBOX_STYLE } from '../config/mapbox'
import { MaterialIcon } from './MaterialIcon'

const KIND_COLORS: Record<InfraKind, string> = {
  rfid_reader: '#a6192e',
  ble_anchor: '#42683d',
  edge_gateway: '#2b6cb0',
  iot_gateway: '#0ea5e9',
  gate_reader: '#8a7449',
  dock_sensor: '#6b4c9a',
  gps_coverage: '#0d9488',
}

type Props = {
  assets: YardInfraAsset[]
  selectedId: string | null
  onSelect: (id: string) => void
  /** Fired when the empty map is clicked (not an existing device marker). */
  onMapClick?: (lat: number, lng: number) => void
  /** When true, parent is in fullscreen layout — map must resize. */
  fullscreen?: boolean
  onToggleFullscreen?: () => void
  children?: ReactNode
}

function createGeoJSONCircle(
  center: [number, number],
  radiusMeters: number,
  points = 64,
): Feature<Polygon> {
  const [lng, lat] = center
  const coords: [number, number][] = []
  const distanceX = radiusMeters / (111320 * Math.cos((lat * Math.PI) / 180))
  const distanceY = radiusMeters / 110540

  for (let i = 0; i < points; i++) {
    const theta = (i / points) * (2 * Math.PI)
    coords.push([
      lng + distanceX * Math.cos(theta),
      lat + distanceY * Math.sin(theta),
    ])
  }
  coords.push(coords[0])

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
  }
}

export function MapboxInfraMap({
  assets,
  selectedId,
  onSelect,
  onMapClick,
  fullscreen = false,
  onToggleFullscreen,
  children,
}: Props) {
  const shellRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map())
  const onSelectRef = useRef(onSelect)
  const onMapClickRef = useRef(onMapClick)
  const fittedRef = useRef(false)

  onSelectRef.current = onSelect
  onMapClickRef.current = onMapClick

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: MAPBOX_STYLE,
      center: [YARD_GPS_ORIGIN.lng, YARD_GPS_ORIGIN.lat],
      zoom: 16.2,
      attributionControl: true,
    })

    map.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      'top-right',
    )

    map.on('load', () => {
      map.addSource('yard-boundary', {
        type: 'geojson',
        data: YARD_BOUNDARY_GEOJSON,
      })
      map.addLayer({
        id: 'yard-boundary-fill',
        type: 'fill',
        source: 'yard-boundary',
        paint: {
          'fill-color': '#a6192e',
          'fill-opacity': 0.08,
        },
      })
      map.addLayer({
        id: 'yard-boundary-line',
        type: 'line',
        source: 'yard-boundary',
        paint: {
          'line-color': '#a6192e',
          'line-width': 2.5,
          'line-opacity': 0.95,
        },
      })
      map.addLayer({
        id: 'yard-boundary-label',
        type: 'symbol',
        source: 'yard-boundary',
        layout: {
          'text-field': "Boar's Yard",
          'text-size': 13,
          'text-anchor': 'center',
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#730010',
          'text-halo-color': '#fffcf6',
          'text-halo-width': 1.5,
        },
      })

      const bounds = new mapboxgl.LngLatBounds()
      for (const ring of YARD_BOUNDARY_GEOJSON.features[0].geometry.coordinates) {
        for (const [lng, lat] of ring) {
          bounds.extend([lng, lat])
        }
      }
      map.fitBounds(bounds, { padding: 48, maxZoom: 18, duration: 0 })
      fittedRef.current = true

      map.addSource('infra-coverage', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addLayer({
        id: 'infra-coverage-fill',
        type: 'fill',
        source: 'infra-coverage',
        paint: {
          'fill-color': '#8a7449',
          'fill-opacity': 0.18,
        },
      })
      map.addLayer({
        id: 'infra-coverage-line',
        type: 'line',
        source: 'infra-coverage',
        paint: {
          'line-color': '#8a7449',
          'line-width': 2,
          'line-dasharray': [1.5, 1.5],
        },
      })
    })

    map.on('click', (e) => {
      if (!onMapClickRef.current) return
      const target = e.originalEvent.target
      if (
        target instanceof Element &&
        target.closest('.mapbox-infra-marker')
      ) {
        return
      }
      onMapClickRef.current(e.lngLat.lat, e.lngLat.lng)
    })

    map.getCanvas().style.cursor = 'crosshair'

    mapRef.current = map

    return () => {
      markersRef.current.forEach((marker) => marker.remove())
      markersRef.current.clear()
      map.remove()
      mapRef.current = null
      fittedRef.current = false
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const syncMarkers = () => {
      const keep = new Set(assets.map((a) => a.id))
      for (const [id, marker] of markersRef.current) {
        if (!keep.has(id)) {
          marker.remove()
          markersRef.current.delete(id)
        }
      }

      const bounds = new mapboxgl.LngLatBounds()
      let hasPoint = false

      for (const asset of assets) {
        if (asset.lng == null || asset.lat == null) continue
        hasPoint = true
        bounds.extend([asset.lng, asset.lat])

        let marker = markersRef.current.get(asset.id)
        if (!marker) {
          const el = document.createElement('button')
          el.type = 'button'
          el.className = 'mapbox-infra-marker'
          el.addEventListener('click', (event) => {
            event.stopPropagation()
            onSelectRef.current(asset.id)
          })
          marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
            .setLngLat([asset.lng, asset.lat])
            .addTo(map)
          markersRef.current.set(asset.id, marker)
        } else {
          marker.setLngLat([asset.lng, asset.lat])
        }

        const el = marker.getElement()
        el.style.backgroundColor = KIND_COLORS[asset.kind]
        el.classList.toggle('is-active', asset.id === selectedId)
        el.classList.toggle(
          'is-offline',
          asset.status === 'offline' || asset.status === 'disabled',
        )
        el.title = `${asset.name} · ${asset.status} · health ${asset.healthScore ?? 0}%`
        el.setAttribute('aria-label', asset.name)
      }

      if (hasPoint && !fittedRef.current) {
        map.fitBounds(bounds, { padding: 56, maxZoom: 17, duration: 0 })
        fittedRef.current = true
      }
    }

    if (map.isStyleLoaded()) syncMarkers()
    else map.once('load', syncMarkers)
  }, [assets, selectedId])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const selected = assets.find((a) => a.id === selectedId)

    const syncCoverage = () => {
      const source = map.getSource('infra-coverage') as
        | mapboxgl.GeoJSONSource
        | undefined
      if (!source) return

      if (
        !selected ||
        selected.lat == null ||
        selected.lng == null
      ) {
        source.setData({ type: 'FeatureCollection', features: [] })
        return
      }

      const radiusMeters = Math.max(20, (selected.coverageRadius ?? 8) * 14)
      const color = KIND_COLORS[selected.kind]
      source.setData({
        type: 'FeatureCollection',
        features: [
          createGeoJSONCircle(
            [selected.lng, selected.lat],
            radiusMeters,
          ),
        ],
      })

      if (map.getLayer('infra-coverage-fill')) {
        map.setPaintProperty('infra-coverage-fill', 'fill-color', color)
      }
      if (map.getLayer('infra-coverage-line')) {
        map.setPaintProperty('infra-coverage-line', 'line-color', color)
      }

      map.easeTo({
        center: [selected.lng, selected.lat],
        duration: 500,
      })
    }

    if (map.isStyleLoaded()) syncCoverage()
    else map.once('load', syncCoverage)
  }, [assets, selectedId])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    // Allow layout to settle before notifying Mapbox of size change
    const id = window.requestAnimationFrame(() => {
      map.resize()
    })
    return () => window.cancelAnimationFrame(id)
  }, [fullscreen])

  useEffect(() => {
    const shell = shellRef.current
    if (!shell) return
    const ro = new ResizeObserver(() => {
      mapRef.current?.resize()
    })
    ro.observe(shell)
    return () => ro.disconnect()
  }, [])

  return (
    <div
      ref={shellRef}
      className={`mapbox-infra-shell${fullscreen ? ' is-fullscreen' : ''}`}
    >
      <div
        ref={containerRef}
        className="mapbox-infra-map"
        role="application"
        aria-label="Groveport yard infrastructure Mapbox map"
      />
      {onToggleFullscreen ? (
        <button
          type="button"
          className="mapbox-infra-fs-ctrl"
          onClick={onToggleFullscreen}
          aria-pressed={fullscreen}
          aria-label={fullscreen ? 'Exit full screen' : 'Enter full screen'}
          title={fullscreen ? 'Exit full screen' : 'Full screen'}
        >
          <MaterialIcon
            name={fullscreen ? 'fullscreen_exit' : 'fullscreen'}
            size={18}
          />
        </button>
      ) : null}
      {children}
    </div>
  )
}
