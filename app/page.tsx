import { SummaryCards } from '@/components/overview/summary-cards'
import { RecentWorkouts } from '@/components/overview/recent-workouts'
import { PaceSparkline } from '@/components/overview/pace-sparkline'
import { GoalMiniBars } from '@/components/overview/goal-mini-bars'

export default function OverviewPage() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <h1 className="text-xl font-bold">Overview</h1>
      <SummaryCards />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PaceSparkline />
        <GoalMiniBars />
      </div>
      <RecentWorkouts />
    </div>
  )
}
