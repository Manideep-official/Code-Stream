'use client'

import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Progress } from '../../components/ui/Progress'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs'
import { DashboardLayout } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, Clock, Target, Activity, CheckCircle, Trophy, PlayCircle } from 'lucide-react'
import { formatDurationShort } from '../../lib/utils'

export function ProgressPage() {
  const { data: enrollmentsData } = useQuery({
    queryKey: queryKeys.enrollments.list,
    queryFn: () => api.getMyEnrollments(),
  })

  const { data: progressData } = useQuery({
    queryKey: queryKeys.progress.list,
    queryFn: () => api.getAllProgress(),
  })

  const { data: certificatesData } = useQuery({
    queryKey: queryKeys.certificates.list,
    queryFn: () => api.getCertificates(),
  })

  const enrollments = enrollmentsData?.data || enrollmentsData?.results || (Array.isArray(enrollmentsData) ? enrollmentsData : [])
  const progressList = progressData?.data || progressData?.results || (Array.isArray(progressData) ? progressData : [])
  const certificates = certificatesData?.data || certificatesData?.results || (Array.isArray(certificatesData) ? certificatesData : [])

  const activeCourseSlugs = new Set<string>(
    progressList
      .filter((p: any) => !p.completed && ((p.watch_time_seconds || 0) > 0 || (p.last_position_seconds || 0) > 0))
      .map((p: any) => p.course_slug)
      .filter(Boolean)
  )
  const totalCourses = enrollments.length
  const completedCourses = enrollments.filter((e: any) => e.completion_percentage === 100).length
  const inProgressCourses = enrollments.filter(
    (e: any) =>
      (e.completion_percentage > 0 && e.completion_percentage < 100) ||
      (e.completion_percentage === 0 && activeCourseSlugs.has(e.course?.slug))
  ).length
  const totalLessons = enrollments.reduce((acc: number, e: any) => acc + (e.total_lessons || 0), 0)
  const completedLessons = enrollments.reduce((acc: number, e: any) => acc + (e.lessons_completed || 0), 0)
  const totalWatchSeconds = progressList.reduce((acc: number, p: any) => acc + (Number(p.watch_time_seconds) || 0), 0)
  const formattedWatchTime = (() => {
    if (totalWatchSeconds <= 0) return '0m'
    const hours = Math.floor(totalWatchSeconds / 3600)
    const minutes = Math.floor((totalWatchSeconds % 3600) / 60)
    if (hours > 0) return `${hours}h ${minutes}m`
    if (minutes > 0) return `${minutes}m`
    return `${Math.max(1, Math.floor(totalWatchSeconds))}s`
  })()

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Learning Progress</h1>
          <p className="text-text-muted mt-1">Track your course completion, lesson activity, and watch time</p>
        </div>

        {/* Overview Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard label="Enrolled Courses" value={totalCourses} icon={BookOpen} color="text-primary-600" />
          <StatCard label="Completed Courses" value={completedCourses} icon={CheckCircle} color="text-success-500" />
          <StatCard label="Lessons Done" value={`${completedLessons}/${totalLessons}`} icon={Activity} color="text-warning-500" />
          <StatCard label="Watch Time" value={formattedWatchTime} icon={Clock} color="text-navy-900" />
        </div>

        <Tabs defaultValue="courses" className="w-full">
          <TabsList className="w-full sm:grid sm:grid-cols-3 sm:max-w-md">
            <TabsTrigger value="courses">By Course</TabsTrigger>
            <TabsTrigger value="lessons">Lesson History</TabsTrigger>
            <TabsTrigger value="achievements">Milestones</TabsTrigger>
          </TabsList>

          <TabsContent value="courses" className="mt-6">
            <Card className="p-6">
              <h3 className="font-bold text-navy-900 mb-4 flex items-center gap-2">
                <Target className="h-5 w-5 text-primary-600" />
                Course Breakdown
              </h3>
              {enrollments.length === 0 ? (
                <div className="text-center py-10">
                  <p className="text-text-muted mb-4">You aren't enrolled in any courses yet.</p>
                  <Button asChild><Link to="/courses">Browse Courses</Link></Button>
                </div>
              ) : (
                <div className="space-y-5">
                  {enrollments.map((enrollment: any) => (
                    <CourseProgressBar key={enrollment.id} enrollment={enrollment} />
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="lessons" className="mt-6">
            <Card className="p-6">
              <h3 className="font-bold text-navy-900 mb-4 flex items-center gap-2">
                <PlayCircle className="h-5 w-5 text-primary-600" />
                Recent Lesson Progress
              </h3>
              {progressList.length === 0 ? (
                <p className="text-text-muted py-6 text-center">No lesson progress recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {progressList.map((item: any) => (
                    <Link
                      key={item.id}
                      to={`/courses/${item.course_slug}/learn?lesson=${item.lesson}`}
                      className="flex items-center justify-between p-4 rounded-xl bg-bg-secondary border border-border-primary hover:bg-bg-hover transition-colors"
                    >
                      <div className="min-w-0 flex-1 pr-4">
                        <p className="font-semibold text-navy-900 truncate">{item.lesson_title}</p>
                        <p className="text-xs text-text-muted">{item.course_title} · {item.module_title}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={item.completed ? 'success' : 'primary'}>
                          {item.completed ? 'Completed' : `${item.completion_percentage}%`}
                        </Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="achievements" className="mt-6">
            <div className="grid sm:grid-cols-3 gap-4">
              <Card className="p-6 text-center">
                <Trophy className="h-10 w-10 mx-auto text-warning-500 mb-2" />
                <p className="text-3xl font-extrabold text-navy-900">{certificates.length}</p>
                <p className="text-sm text-text-muted">Certificates Earned</p>
              </Card>
              <Card className="p-6 text-center">
                <CheckCircle className="h-10 w-10 mx-auto text-success-500 mb-2" />
                <p className="text-3xl font-extrabold text-navy-900">{completedLessons}</p>
                <p className="text-sm text-text-muted">Lessons Completed</p>
              </Card>
              <Card className="p-6 text-center">
                <BookOpen className="h-10 w-10 mx-auto text-primary-600 mb-2" />
                <p className="text-3xl font-extrabold text-navy-900">{inProgressCourses}</p>
                <p className="text-sm text-text-muted">Active Courses</p>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number | string; icon: any; color: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-text-muted uppercase tracking-wider">{label}</p>
          <p className="text-3xl font-extrabold text-navy-900 mt-1">{value}</p>
        </div>
        <Icon className={`h-8 w-8 ${color}`} />
      </div>
    </Card>
  )
}

function CourseProgressBar({ enrollment }: { enrollment: any }) {
  const course = enrollment.course
  const pct = enrollment.completion_percentage || 0

  return (
    <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary">
      <div className="flex items-center justify-between mb-2">
        <Link to={`/courses/${course?.slug}`} className="font-bold text-navy-900 hover:text-primary-600 truncate pr-2">
          {course?.title}
        </Link>
        <Badge variant={pct === 100 ? 'success' : 'primary'}>{pct}%</Badge>
      </div>
      <Progress value={pct} size="sm" />
      <div className="flex justify-between text-xs text-text-muted mt-2">
        <span>{enrollment.lessons_completed}/{enrollment.total_lessons} lessons completed</span>
        <Link to={`/courses/${course?.slug}/learn`} className="text-primary-600 font-semibold hover:underline">
          Open Player →
        </Link>
      </div>
    </div>
  )
}
