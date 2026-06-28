'use client'

import { useEffect, useRef } from 'react'
import type { WorkoutRoute } from '@/lib/supabase/types'

export function RouteMap({ points }: { points: WorkoutRoute[] }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!points.length || !containerRef.current) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let map: any = null

    import('mapbox-gl').then(({ default: mapboxgl }) => {
      mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!
      const coords = points.map(p => [p.longitude, p.latitude] as [number, number])
      const bounds = coords.reduce(
        (b, c) => b.extend(c),
        new mapboxgl.LngLatBounds(coords[0], coords[0])
      )
      map = new mapboxgl.Map({
        container: containerRef.current!,
        style: 'mapbox://styles/mapbox/dark-v11',
        bounds,
        fitBoundsOptions: { padding: 40 },
      })
      map.on('load', () => {
        map!.addSource('route', {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } },
        })
        map!.addLayer({
          id: 'route', type: 'line', source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': 'hsl(239,84%,67%)', 'line-width': 3 },
        })
      })
    })
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    return () => { map?.remove() }
  }, [points])

  if (!points.length) return null

  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Route</h3>
      <div ref={containerRef} className="w-full h-64 rounded-lg overflow-hidden border border-border" />
    </div>
  )
}
