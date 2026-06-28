'use client'

import { useRef, useState } from 'react'
import { ImportProgress, type ImportStatus } from './import-progress'
import type { WorkerOutEvent } from '@/workers/import.worker'

const INITIAL_STATUS: ImportStatus = { phase: 'idle', count: 0, total: 0, done: false, error: null }

export function UploadZone() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [status, setStatus] = useState<ImportStatus>(INITIAL_STATUS)
  const [importing, setImporting] = useState(false)

  function handleFile(file: File) {
    if (!file.name.endsWith('.zip')) {
      setStatus({ ...INITIAL_STATUS, error: 'Please select a .zip file exported from the Apple Health app.' })
      return
    }
    startImport(file)
  }

  function startImport(file: File) {
    setImporting(true)
    setStatus({ phase: 'loading', count: 0, total: 0, done: false, error: null })

    const worker = new Worker(new URL('../../workers/import.worker.ts', import.meta.url))
    worker.postMessage({ file })

    worker.onmessage = async (e: MessageEvent<WorkerOutEvent>) => {
      const msg = e.data

      if (msg.type === 'progress') {
        setStatus(s => ({ ...s, phase: msg.phase, count: msg.count, total: msg.count }))
      }

      if (msg.type === 'batch') {
        setStatus(s => ({ ...s, phase: 'uploading', count: s.count + msg.workouts.length }))
        await fetch('/api/import/proxy-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workouts: msg.workouts, hrSamples: msg.hrSamples, swimLaps: msg.swimLaps }),
        })
      }

      if (msg.type === 'routes') {
        await fetch('/api/import/proxy-routes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workoutStartDate: msg.workoutStartDate, points: msg.points }),
        })
      }

      if (msg.type === 'done') {
        setStatus(s => ({ ...s, phase: 'done', total: msg.total, count: msg.total, done: true }))
        setImporting(false)
        worker.terminate()
      }

      if (msg.type === 'error') {
        setStatus(s => ({ ...s, error: msg.message, done: true }))
        setImporting(false)
        worker.terminate()
      }
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
        onClick={() => !importing && inputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${importing ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'} ${dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
      >
        <p className="font-medium">Drop your Apple Health export ZIP here</p>
        <p className="text-sm text-muted-foreground mt-1">or click to browse</p>
        <input
          ref={inputRef}
          type="file"
          accept=".zip"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }}
        />
      </div>
      {(importing || status.done || status.error) && <ImportProgress status={status} />}
    </div>
  )
}
