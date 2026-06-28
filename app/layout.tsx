import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Sidebar } from '@/components/layout/sidebar'
import { PeriodSelector } from '@/components/layout/period-selector'
import { PeriodProvider } from '@/context/period-context'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Health Dashboard',
  description: 'Apple Watch workout analytics',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={inter.className}>
        <PeriodProvider>
          <div className="flex h-screen overflow-hidden bg-background text-foreground">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
              <PeriodSelector />
              <main className="flex-1 overflow-auto p-6">{children}</main>
            </div>
          </div>
        </PeriodProvider>
      </body>
    </html>
  )
}
