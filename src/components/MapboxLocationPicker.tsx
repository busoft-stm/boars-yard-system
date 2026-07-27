import { useEffect, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { YARD_BOUNDARY_GEOJSON, YARD_GPS_ORIGIN } from '../data/smartEnterprise'
import { MAPBOX_ACCESS_TOKEN, MAPBOX_STYLE } from '../config/mapbox'

type Props = {
  lat: number
  lng: number
  onPick: (lat: number, lng: number) => void
  /** Optional reference markers [lng, lat] */
  referencePoints?: { id: string; lat: number; lng: number; label?: string }[]
}

/**
 * Click-to-pick Mapbox map for install / edit GPS coordinates.
 */
export function MapboxLocationPicker({
  lat,
  lng,
  onPick,
  referencePoints = [],
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const pickMarkerRef = useRef<mapboxgl.Marker | null>(null)
  const refMarkersRef = useRef<mapboxgl.Marker[]>([])
  const onPickRef = useRef(onPick)

  onPickRef.current = onPick

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: MAPBOX_STYLE,
      center: [lng, lat],
      zoom: 16.4,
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

      const bounds = new mapboxgl.LngLatBounds()
      for (const ring of YARD_BOUNDARY_GEOJSON.features[0].geometry.coordinates) {
        for (const [blng, blat] of ring) {
          bounds.extend([blng, blat])
        }
      }
      map.fitBounds(bounds, { padding: 40, maxZoom: 18, duration: 0 })
    })

    const el = document.createElement('div')
    el.className = 'mapbox-pick-marker'
    el.title = 'Selected install location'
    pickMarkerRef.current = new mapboxgl.Marker({
      element: el,
      draggable: true,
      anchor: 'bottom',
    })
      .setLngLat([lng, lat])
      .addTo(map)

    pickMarkerRef.current.on('dragend', () => {
      const pos = pickMarkerRef.current?.getLngLat()
      if (!pos) return
      onPickRef.current(pos.lat, pos.lng)
    })

    map.on('click', (e) => {
      const { lat: nextLat, lng: nextLng } = e.lngLat
      pickMarkerRef.current?.setLngLat([nextLng, nextLat])
      onPickRef.current(nextLat, nextLng)
    })

    mapRef.current = map

    return () => {
      refMarkersRef.current.forEach((m) => m.remove())
      refMarkersRef.current = []
      pickMarkerRef.current?.remove()
      pickMarkerRef.current = null
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const marker = pickMarkerRef.current
    if (!map || !marker) return
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
    const current = marker.getLngLat()
    if (
      Math.abs(current.lat - lat) < 1e-8 &&
      Math.abs(current.lng - lng) < 1e-8
    ) {
      return
    }
    marker.setLngLat([lng, lat])
    map.easeTo({ center: [lng, lat], duration: 350 })
  }, [lat, lng])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const syncRefs = () => {
      refMarkersRef.current.forEach((m) => m.remove())
      refMarkersRef.current = []
      for (const point of referencePoints) {
        if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) continue
        const el = document.createElement('div')
        el.className = 'mapbox-ref-marker'
        el.title = point.label ?? point.id
        const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
          .setLngLat([point.lng, point.lat])
          .addTo(map)
        refMarkersRef.current.push(marker)
      }
    }

    if (map.isStyleLoaded()) syncRefs()
    else map.once('load', syncRefs)
  }, [referencePoints])

  return (
    <div className="mapbox-location-picker">
      <div
        ref={containerRef}
        className="mapbox-location-picker-map"
        role="application"
        aria-label="Click the map to set device latitude and longitude"
      />
      <p className="mapbox-location-picker-hint">
        Click the map or drag the pin to set coordinates. Existing infrastructure
        shown as grey markers.
        {!Number.isFinite(lat) || !Number.isFinite(lng)
          ? ` Default center: ${YARD_GPS_ORIGIN.lat}, ${YARD_GPS_ORIGIN.lng}`
          : null}
      </p>
    </div>
  )
}
