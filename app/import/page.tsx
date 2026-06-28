import { UploadZone } from '@/components/import/upload-zone'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function ImportPage() {
  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <h1 className="text-xl font-bold">Import</h1>
      <Card>
        <CardHeader><CardTitle className="text-sm">Upload Apple Health Export</CardTitle></CardHeader>
        <CardContent>
          <UploadZone />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-sm">Shortcuts Automation</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>To automate imports via Apple Shortcuts, POST your export ZIP to the batch endpoint with your <code className="bg-muted px-1 rounded text-xs">IMPORT_API_KEY</code> as a Bearer token.</p>
        </CardContent>
      </Card>
    </div>
  )
}
