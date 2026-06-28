import type { SwimLap } from '@/lib/supabase/types'
import { secondsToHms } from '@/lib/utils/units'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const STROKE_LABELS: Record<number, string> = { 1: 'Mixed', 2: 'Freestyle', 3: 'Backstroke', 4: 'Breaststroke' }

export function SwimLapsTable({ laps }: { laps: SwimLap[] }) {
  if (!laps.length) return null
  return (
    <div>
      <h3 className="text-sm font-semibold mb-3">Swim Laps</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Lap</TableHead>
            <TableHead>Time</TableHead>
            <TableHead>SWOLF</TableHead>
            <TableHead>Stroke</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {laps.map(l => (
            <TableRow key={l.id}>
              <TableCell>{l.lap_number}</TableCell>
              <TableCell>{l.duration_seconds ? secondsToHms(l.duration_seconds) : '—'}</TableCell>
              <TableCell>{l.swolf_score != null ? l.swolf_score.toFixed(1) : '—'}</TableCell>
              <TableCell>{l.stroke_style != null ? (STROKE_LABELS[l.stroke_style] ?? String(l.stroke_style)) : '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
