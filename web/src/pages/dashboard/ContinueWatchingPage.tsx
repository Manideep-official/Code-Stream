'use client'

import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Progress } from '../../components/ui/Progress'
import { DashboardLayout } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useQuery } from '@tanstack/react-query'
import { PlayCircle } from 'lucide-react'
import { formatDurationShort } from '../../lib/utils'

export function ContinueWatchingPage() {
  const { data: progressData, isLoading } = useQuery({
    queryKey: queryKeys.progress.continueWatching,
    queryFn: () => api.getContinueWatching(),
  })

  const lessons = progressData?.data || progressData?.results || (Array.isArray(progressData) ? progressData : [])

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-text-primary">Continue Watching</h1>
          <p className="text-text-secondary">Pick up where you left off</p>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <div className="aspect-video bg-bg-tertiary rounded-lg mb-4" />
                <div className="h-6 bg-bg-tertiary rounded w-3/4 mb-2" />
                <div className="h-4 bg-bg-tertiary rounded w-1/2" />
              </Card>
            ))}
          </div>
        ) : lessons.length === 0 ? (
          <Card className="text-center py-16">
            <PlayCircle className="h-16 w-16 mx-auto text-text-muted mb-4" />
            <h3 className="text-xl font-semibold text-text-primary mb-2">Nothing to continue</h3>
            <p className="text-text-secondary mb-6">Start a course to see your progress here</p>
            <Button asChild><Link to="/courses">Browse Courses</Link></Button>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {lessons.map((progress: any) => (
              <ContinueCard key={progress.id} progress={progress} />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

function ContinueCard({ progress }: { progress: any }) {
  const courseSlug = progress.course_slug || progress.lesson?.module?.course?.slug
  const lessonId = typeof progress.lesson === 'number' ? progress.lesson : progress.lesson?.id
  const lessonTitle = progress.lesson_title || progress.lesson?.title || 'Continue Lesson'
  const courseTitle = progress.course_title || progress.lesson?.module?.course?.title || ''
  const posterUrl = progress.lesson_poster_url || progress.lesson?.poster_image_url
  const durationSeconds = progress.lesson_duration_seconds || progress.lesson?.duration_seconds || 0
  const watchedSeconds = Number(progress.watch_time_seconds) || 0
  const pct = progress.completion_percentage || 0
  const durationBadge = durationSeconds > 0
    ? formatDurationShort(durationSeconds)
    : watchedSeconds >= 60
      ? `${formatDurationShort(watchedSeconds)} watched`
      : watchedSeconds > 0
        ? `${watchedSeconds}s watched`
        : 'Resume'

  return (
    <Link to={`/courses/${courseSlug}/learn?lesson=${lessonId}`} className="block">
      <Card className="h-full group hover:border-primary-500/50 transition-colors">
        <div className="relative aspect-video overflow-hidden rounded-lg bg-bg-tertiary mb-4">
          {posterUrl ? (
            <img src={posterUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
          ) : (
            <div className="w-full h-full flex items-center justify-center"><PlayCircle className="h-12 w-12 text-text-muted" /></div>
          )}
          <div className="absolute inset-0 bg-navy-900/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <PlayCircle className="h-12 w-12 text-white" />
          </div>
          <div className="absolute bottom-2 left-2">
            <span className="px-2 py-1 bg-navy-900/80 text-white text-xs rounded">{durationBadge}</span>
          </div>
          <div className="absolute top-2 right-2">
            <span className="px-2 py-1 bg-navy-900/80 text-white text-xs rounded">{Math.round(pct)}%</span>
          </div>
        </div>
        <p className="font-semibold text-text-primary mb-1 line-clamp-1">{lessonTitle}</p>
        <p className="text-sm text-text-muted mb-2">{courseTitle}</p>
        <Progress value={pct} size="sm" showLabel />
      </Card>
    </Link>
  )
}