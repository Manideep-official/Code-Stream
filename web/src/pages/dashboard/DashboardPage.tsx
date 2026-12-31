'use client'

import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Progress } from '../../components/ui/Progress'
import { DashboardLayout } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../../store'
import { BookOpen, PlayCircle, Trophy, Clock, CheckCircle } from 'lucide-react'
import { formatDurationShort } from '../../lib/utils'

export function DashboardPage() {
  const { user } = useAuthStore()

  const { data: enrollmentsData, isError: enrollmentsError, refetch: refetchEnrollments } = useQuery({
    queryKey: queryKeys.enrollments.list,
    queryFn: () => api.getMyEnrollments(),
  })

  const { data: progressData, isError: progressError } = useQuery({
    queryKey: queryKeys.progress.continueWatching,
    queryFn: () => api.getContinueWatching(),
  })

  const { data: allProgressData } = useQuery({
    queryKey: queryKeys.progress.list,
    queryFn: () => api.getAllProgress(),
  })

  const { data: certificatesData } = useQuery({
    queryKey: queryKeys.certificates.list,
    queryFn: () => api.getCertificates(),
  })

  const hasLoadError = enrollmentsError || progressError

  const enrollments = enrollmentsData?.data || enrollmentsData?.results || (Array.isArray(enrollmentsData) ? enrollmentsData : [])
  const continueWatching = progressData?.data || progressData?.results || (Array.isArray(progressData) ? progressData : [])
  const allProgress = allProgressData?.data || allProgressData?.results || (Array.isArray(allProgressData) ? allProgressData : [])
  const certificates = certificatesData?.data || certificatesData?.results || (Array.isArray(certificatesData) ? certificatesData : [])

  // Build lookup of courses that have any real watch activity even if completion % is still 0
  const activeCourseSlugs = new Set<string>(
    allProgress
      .filter((p: any) => !p.completed && ((p.watch_time_seconds || 0) > 0 || (p.last_position_seconds || 0) > 0))
      .map((p: any) => p.course_slug)
      .filter(Boolean)
  )

  const inProgressCourses = enrollments.filter(
    (e: any) =>
      (e.completion_percentage > 0 && e.completion_percentage < 100) ||
      (e.completion_percentage === 0 && activeCourseSlugs.has(e.course?.slug))
  )
  const completedCourses = enrollments.filter((e: any) => e.completion_percentage === 100)

  const totalWatchSeconds = allProgress.reduce(
    (acc: number, p: any) => acc + (Number(p.watch_time_seconds) || 0),
    0
  )
  const formattedWatchTime = (() => {
    if (totalWatchSeconds <= 0) return '0m'
    const hours = Math.floor(totalWatchSeconds / 3600)
    const minutes = Math.floor((totalWatchSeconds % 3600) / 60)
    if (hours > 0) return `${hours}h ${minutes}m`
    if (minutes > 0) return `${minutes}m`
    return `${Math.max(1, Math.floor(totalWatchSeconds))}s`
  })()

  const stats = [
    { label: 'In Progress', value: inProgressCourses.length, icon: BookOpen, color: 'text-primary-500' },
    { label: 'Completed', value: completedCourses.length, icon: CheckCircle, color: 'text-success-500' },
    { label: 'Certificates', value: certificates.length, icon: Trophy, color: 'text-warning-500' },
    { label: 'Time Watched', value: formattedWatchTime, icon: Clock, color: 'text-accent-500' },
  ]

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-text-primary">Welcome back, {user?.first_name || 'Learner'}</h1>
            <p className="text-text-secondary mt-1">Continue your learning journey</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" asChild><Link to="/courses">Browse Courses</Link></Button>
            {continueWatching.length > 0 && (
              <Button asChild><Link to="/dashboard/continue">Continue Learning</Link></Button>
            )}
          </div>
        </div>

        {/* Stats Cards */}
        {hasLoadError && (
          <Card className="p-4 border-error-500/40 bg-error-50/40 flex items-center justify-between gap-4">
            <p className="text-sm text-error-600 font-medium">
              Could not load your latest dashboard data. Please try again.
            </p>
            <Button variant="outline" size="sm" onClick={() => refetchEnrollments()}>
              Retry
            </Button>
          </Card>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {stats.map((stat) => (
            <Card key={stat.label} className="relative overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-text-muted truncate">{stat.label}</p>
                  <p className="text-2xl sm:text-3xl font-bold text-text-primary mt-1">{stat.value}</p>
                </div>
                <stat.icon className={`h-7 w-7 shrink-0 ${stat.color} opacity-80`} aria-hidden="true" />
              </div>
            </Card>
          ))}
        </div>

        {/* Continue Watching */}
        {continueWatching.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-text-primary flex items-center gap-2">
                <PlayCircle className="h-6 w-6" />
                Continue Watching
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/dashboard/continue">View All</Link>
              </Button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {continueWatching.slice(0, 4).map((progress: any) => (
                <ContinueWatchingCard key={progress.id} progress={progress} />
              ))}
            </div>
          </section>
        )}

        {/* In Progress Courses */}
        {inProgressCourses.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-text-primary flex items-center gap-2">
                <BookOpen className="h-6 w-6" />
                In Progress
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/dashboard/courses">View All</Link>
              </Button>
            </div>
            <div className="space-y-4">
              {inProgressCourses.slice(0, 3).map((enrollment: any) => (
                <InProgressCourseCard key={enrollment.id} enrollment={enrollment} />
              ))}
            </div>
          </section>
        )}

        {/* Recent Certificates */}
        {certificates.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-text-primary flex items-center gap-2">
                <Trophy className="h-6 w-6" />
                Recent Certificates
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/dashboard/certificates">View All</Link>
              </Button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {certificates.slice(0, 3).map((cert: any) => (
                <CertificateCard key={cert.id} certificate={cert} />
              ))}
            </div>
          </section>
        )}

        {/* Empty State */}
        {enrollments.length === 0 && (
          <Card className="text-center py-16">
            <BookOpen className="h-16 w-16 mx-auto text-text-muted mb-4" />
            <h3 className="text-xl font-semibold text-text-primary mb-2">No courses yet</h3>
            <p className="text-text-secondary mb-6">Start your learning journey by exploring our course catalog</p>
            <Button asChild><Link to="/courses">Browse Courses</Link></Button>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}

function ContinueWatchingCard({ progress }: { progress: any }) {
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
            <img src={posterUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
          ) : (
            <div className="w-full h-full flex items-center justify-center"><PlayCircle className="h-12 w-12 text-text-muted" /></div>
          )}
          <div className="absolute inset-0 bg-navy-900/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <PlayCircle className="h-12 w-12 text-white" />
          </div>
          <div className="absolute bottom-2 left-2">
            <span className="px-2 py-1 bg-navy-900/80 text-white text-xs rounded">{durationBadge}</span>
          </div>
        </div>
        <p className="font-semibold text-text-primary mb-1 line-clamp-1">{lessonTitle}</p>
        <p className="text-sm text-text-muted mb-2">{courseTitle}</p>
        <Progress value={pct} size="sm" showLabel />
      </Card>
    </Link>
  )
}

function InProgressCourseCard({ enrollment }: { enrollment: any }) {
  const course = enrollment.course
  const pct = enrollment.completion_percentage

  return (
    <Link to={`/courses/${course?.slug}`} className="block">
      <Card className="flex flex-col sm:flex-row gap-4 p-4 hover:border-primary-500/50 transition-colors">
        <div className="relative w-full sm:w-40 aspect-video sm:aspect-auto sm:h-[90px] flex-shrink-0 rounded-lg overflow-hidden bg-bg-tertiary">
          {course?.thumbnail_url ? (
            <img src={course.thumbnail_url} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center"><BookOpen className="h-8 w-8 text-text-muted" /></div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-text-primary mb-1 truncate">{course?.title}</p>
          <p className="text-sm text-text-muted mb-2">{enrollment.lessons_completed}/{enrollment.total_lessons} lessons</p>
          <Progress value={pct} size="sm" showLabel />
        </div>
        <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between shrink-0">
          <Badge variant={pct === 100 ? 'success' : 'primary'}>{pct}%</Badge>
          <span className="text-xs text-text-muted whitespace-nowrap">{course?.duration_display || formatDurationShort(course?.total_duration_seconds || 0)} total</span>
        </div>
      </Card>
    </Link>
  )
}

function CertificateCard({ certificate }: { certificate: any }) {
  return (
    <Link to={`/verify/${certificate.certificate_id}`} className="block">
      <Card className="h-full text-center p-6 hover:border-primary-400">
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-warning-100 flex items-center justify-center">
          <Trophy className="h-8 w-8 text-warning-600" />
        </div>
        <h3 className="font-display font-bold text-text-primary mb-1">{certificate.course_title}</h3>
        <p className="text-xs font-mono text-primary-600 mb-2">{certificate.certificate_id}</p>
        <p className="text-sm text-text-muted mb-2">{formatDate(certificate.issued_at)}</p>
        <Badge variant="outline" className="mx-auto">{certificate.final_score}% Score</Badge>
      </Card>
    </Link>
  )
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}