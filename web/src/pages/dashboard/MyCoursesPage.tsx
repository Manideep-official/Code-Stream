'use client'

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Progress } from '../../components/ui/Progress'
import { DashboardLayout } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, CheckCircle } from 'lucide-react'
import { formatDurationShort } from '../../lib/utils'

export function MyCoursesPage() {
  const [filter, setFilter] = useState<'all' | 'in-progress' | 'completed' | 'not-started'>('all')
  const [sortBy, setSortBy] = useState<'recent' | 'progress' | 'alphabetical'>('recent')

  const { data: enrollmentsData, isLoading } = useQuery({
    queryKey: queryKeys.enrollments.list,
    queryFn: () => api.getMyEnrollments(),
  })

  const { data: progressData } = useQuery({
    queryKey: queryKeys.progress.list,
    queryFn: () => api.getAllProgress(),
  })

  const enrollments = enrollmentsData?.data || enrollmentsData?.results || (Array.isArray(enrollmentsData) ? enrollmentsData : [])
  const progressList = progressData?.data || progressData?.results || (Array.isArray(progressData) ? progressData : [])
  const activeCourseSlugs = new Set<string>(
    progressList
      .filter((p: any) => !p.completed && ((p.watch_time_seconds || 0) > 0 || (p.last_position_seconds || 0) > 0))
      .map((p: any) => p.course_slug)
      .filter(Boolean)
  )

  const filteredEnrollments = enrollments.filter((e: any) => {
    const pct = e.completion_percentage || 0
    const isActive = pct > 0 && pct < 100 || (pct === 0 && activeCourseSlugs.has(e.course?.slug))
    if (filter === 'all') return true
    if (filter === 'completed') return pct === 100
    if (filter === 'in-progress') return isActive
    if (filter === 'not-started') return pct === 0 && !activeCourseSlugs.has(e.course?.slug)
    return true
  }).sort((a: any, b: any) => {
    if (sortBy === 'recent') return new Date(b.last_accessed_at || 0).getTime() - new Date(a.last_accessed_at || 0).getTime()
    if (sortBy === 'progress') return (b.completion_percentage || 0) - (a.completion_percentage || 0)
    if (sortBy === 'alphabetical') return (a.course?.title || '').localeCompare(b.course?.title || '')
    return 0
  })

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-text-primary">My Courses</h1>
            <p className="text-text-secondary">Track your learning progress across all enrolled courses</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as any)}
              className="w-full sm:w-auto min-w-0 px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-base sm:text-sm text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
            >
              <option value="all">All Courses</option>
              <option value="in-progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="not-started">Not Started</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full sm:w-auto min-w-0 px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-base sm:text-sm text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
            >
              <option value="recent">Recently Accessed</option>
              <option value="progress">Progress</option>
              <option value="alphabetical">A-Z</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <div className="aspect-video bg-bg-tertiary rounded-lg mb-4" />
                <div className="h-6 bg-bg-tertiary rounded w-3/4 mb-2" />
                <div className="h-4 bg-bg-tertiary rounded w-1/2" />
              </Card>
            ))}
          </div>
        ) : filteredEnrollments.length === 0 ? (
          <Card className="text-center py-16">
            <BookOpen className="h-16 w-16 mx-auto text-text-muted mb-4" />
            <h3 className="text-xl font-semibold text-text-primary mb-2">No courses found</h3>
            <p className="text-text-secondary mb-6">{filter === 'all' ? "You haven't enrolled in any courses yet" : `No ${filter} courses found`}</p>
            <Button asChild><Link to="/courses">Browse Courses</Link></Button>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEnrollments.map((enrollment: any) => (
              <CourseCard key={enrollment.id} enrollment={enrollment} />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

function CourseCard({ enrollment }: { enrollment: any }) {
  const course = enrollment.course
  const pct = enrollment.completion_percentage
  const isCompleted = pct === 100

  return (
    <Link to={`/courses/${course?.slug}`} className="block">
      <Card className="h-full flex flex-col hover:border-primary-500/50 transition-colors">
        <div className="relative aspect-video overflow-hidden rounded-lg bg-bg-tertiary mb-4">
          {course?.thumbnail_url ? (
            <img src={course.thumbnail_url} alt="" className="w-full h-full object-cover" loading="lazy" />
          ) : (
            <div className="w-full h-full flex items-center justify-center"><BookOpen className="h-12 w-12 text-text-muted" /></div>
          )}
          {isCompleted && (
            <div className="absolute inset-0 bg-success-500/10 flex items-center justify-center">
              <CheckCircle className="h-12 w-12 text-success-500" />
            </div>
          )}
          <div className="absolute bottom-2 left-2">
            <span className="px-2 py-1 bg-black/70 text-white text-xs rounded">{course?.duration_display || formatDurationShort(course?.total_duration_seconds || 0)}</span>
          </div>
        </div>
        <div className="flex-1 flex flex-col">
          <div className="flex items-center gap-2 mb-2">
            <Badge variant={isCompleted ? 'success' : 'primary'} size="sm">{pct}%</Badge>
            <Badge variant="ghost" size="sm">{course?.level}</Badge>
          </div>
          <h3 className="font-semibold text-text-primary mb-1">{course?.title}</h3>
          <p className="text-sm text-text-muted mb-3 line-clamp-2">{course?.short_description}</p>
          <Progress value={pct} size="sm" showLabel className="mt-auto" />
        </div>
      </Card>
    </Link>
  )
}