'use client'

import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs'
import { Progress } from '../../components/ui/Progress'
import { AppShell } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../store'
import {
  BookOpen,
  PlayCircle,
  Clock,
  CheckCircle,
  Trophy,
  Tag,
  ArrowLeft,
  ChevronRight,
  Lock,
  AlertCircle,
  Download,
  Code,
  Sparkles,
} from 'lucide-react'
import { formatDurationShort, cn } from '../../lib/utils'
import toast from 'react-hot-toast'

export function CourseDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { isAuthenticated, hasActiveSubscription } = useAuthStore()
  const [enrolled, setEnrolled] = useState(false)
  const [enrolling, setEnrolling] = useState(false)

  const canAccessPaid = hasActiveSubscription

  const { data: courseData, isLoading, error } = useQuery({
    queryKey: queryKeys.courses.detail(slug!),
    queryFn: () => api.getCourse(slug!),
    enabled: !!slug,
  })

  const { data: curriculumData } = useQuery({
    queryKey: queryKeys.courses.curriculum(slug!),
    queryFn: () => api.getCourseCurriculum(slug!),
    enabled: !!slug,
  })

  const { data: enrollmentData } = useQuery({
    queryKey: queryKeys.enrollments.list,
    queryFn: () => api.getMyEnrollments(),
    enabled: isAuthenticated,
  })

  const course = courseData?.data || (courseData?.id ? courseData : null)
  const modules = curriculumData?.data || course?.modules || []
  const enrollmentsList =
    enrollmentData?.results ||
    enrollmentData?.data ||
    (Array.isArray(enrollmentData) ? enrollmentData : [])
  const enrollment = enrollmentsList.find((e: any) => e.course?.slug === slug)

  useEffect(() => {
    setEnrolled(Boolean(enrollment || course?.is_enrolled))
  }, [slug, enrollment, course?.is_enrolled])

  const handleEnroll = async () => {
    if (!isAuthenticated) {
      navigate(`/login?callbackUrl=${encodeURIComponent(`/courses/${slug}`)}`)
      return
    }

    setEnrolling(true)
    try {
      const response = await api.enrollInCourse(slug!)
      if (response.success) {
        setEnrolled(true)
        queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.list })
        queryClient.invalidateQueries({ queryKey: queryKeys.courses.detail(slug!) })
        toast.success('Successfully enrolled in course!')
      }
    } catch {
      toast.error('Failed to enroll in course')
    } finally {
      setEnrolling(false)
    }
  }

  const handleDownloadResource = async (resource: any) => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    try {
      if (resource.id) {
        const res = await api.downloadResource(resource.id)
        if (res?.blob) {
          const url = URL.createObjectURL(res.blob)
          const a = document.createElement('a')
          a.href = url
          a.download = res.filename || `${resource.title}.txt`
          a.click()
          URL.revokeObjectURL(url)
          toast.success('Resource downloaded')
          return
        }
        if (res?.data?.download_url) {
          window.open(res.data.download_url, '_blank', 'noopener,noreferrer')
          return
        }
        if (res?.data?.content) {
          const blob = new Blob([res.data.content], { type: 'text/plain;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = res.data.filename || `${resource.title}.txt`
          a.click()
          URL.revokeObjectURL(url)
          toast.success('Resource downloaded')
          return
        }
      }
      toast.success(`Prepared ${resource.title}`)
    } catch {
      toast.error('Subscription required to download this resource')
    }
  }

  if (isLoading) {
    return (
      <AppShell>
        <div className={cn(!isAuthenticated && 'container mx-auto px-4 py-8')}>
          <div className="animate-pulse space-y-8">
            <div className="grid lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-6">
                <div className="aspect-video bg-bg-tertiary rounded-xl" />
                <div className="h-6 bg-bg-tertiary rounded w-3/4" />
                <div className="h-4 bg-bg-tertiary rounded w-full" />
              </div>
              <div className="space-y-4">
                <div className="h-40 bg-bg-tertiary rounded-xl" />
              </div>
            </div>
          </div>
        </div>
      </AppShell>
    )
  }

  if (error || !course) {
    return (
      <AppShell>
        <div className={cn('py-16 text-center', !isAuthenticated && 'container mx-auto px-4')}>
          <AlertCircle className="h-16 w-16 mx-auto text-text-muted mb-4" />
          <h1 className="text-2xl font-bold text-navy-900 mb-2">Course Not Found</h1>
          <p className="text-text-muted mb-6">The course you're looking for doesn't exist or has been removed.</p>
          <Button asChild><Link to="/courses">Browse Courses</Link></Button>
        </div>
      </AppShell>
    )
  }

  const totalLessons = modules.reduce((acc: number, m: any) => acc + (m.lessons?.length || 0), 0) || course.lesson_count || 0
  const previewLessons = modules.reduce(
    (acc: number, m: any) => acc + (m.lessons?.filter((l: any) => l.is_preview)?.length || 0),
    0
  )
  const firstPreviewLesson = modules.flatMap((m: any) => m.lessons || []).find((l: any) => l.is_preview)
  const allResources = modules.flatMap((m: any) =>
    (m.lessons || []).flatMap((l: any) =>
      (l.resources || []).map((r: any) => ({ ...r, lessonTitle: l.title }))
    )
  )

  return (
    <AppShell>
      <div className={cn(isAuthenticated ? 'space-y-6' : '')}>
        <div
          className={cn(
            isAuthenticated
              ? 'space-y-4'
              : 'bg-bg-secondary border-b border-border-primary py-10'
          )}
        >
          <div className={cn(!isAuthenticated && 'container mx-auto px-4 sm:px-6 lg:px-8')}>
            {isAuthenticated && (
              <Link
                to="/courses"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary hover:text-primary-600 transition-colors mb-4"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Catalog
              </Link>
            )}
            <div className={cn('grid gap-8 items-start', isAuthenticated ? 'xl:grid-cols-3' : 'lg:grid-cols-3')}>
              {/* Left Overview */}
              <div className={cn('space-y-6', isAuthenticated ? 'xl:col-span-2' : 'lg:col-span-2')}>
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-navy-900 border border-border-primary shadow-md">
                {course.thumbnail_url ? (
                  <img src={course.thumbnail_url} alt={course.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-navy-900 to-navy-800 text-white p-8 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-primary-600/20 text-primary-400 flex items-center justify-center mb-4">
                      <Code className="h-9 w-9" />
                    </div>
                    <Badge variant="primary" className="mb-3">{course.language} Track</Badge>
                    <h2 className="text-2xl font-bold max-w-lg">{course.title}</h2>
                  </div>
                )}
                {enrolled && (
                  <div className="absolute top-4 right-4">
                    <Badge variant="success" className="gap-1"><CheckCircle className="h-3.5 w-3.5" /> Enrolled</Badge>
                  </div>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <Badge variant="primary">{course.language}</Badge>
                  <Badge variant="outline" className="capitalize">{course.level}</Badge>
                  {course.tags?.map((tag: string) => (
                    <Badge key={tag} variant="ghost" size="sm"><Tag className="h-3 w-3 mr-1" />{tag}</Badge>
                  ))}
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-navy-900 mb-3">{course.title}</h1>
                <p className="text-base sm:text-lg text-text-secondary mb-4 leading-relaxed">
                  {course.short_description || course.description?.slice(0, 220)}
                </p>

                <div className="flex flex-wrap items-center gap-6 text-sm text-text-muted font-medium">
                  <span className="flex items-center gap-1.5"><BookOpen className="h-4 w-4 text-primary-600" />{totalLessons} lessons</span>
                  <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-primary-600" />{course.duration_display || formatDurationShort(course.total_duration_seconds || 0)}</span>
                  <span className="flex items-center gap-1.5"><Trophy className="h-4 w-4 text-primary-600" />Certificate included</span>
                </div>
              </div>

              {course.instructor_name && (
                <Card className="flex items-center gap-4 p-4">
                  <div className="w-12 h-12 shrink-0 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-lg">
                    {course.instructor_name.split(' ').map((n: string) => n[0]).join('')}
                  </div>
                  <div>
                    <p className="font-bold text-navy-900">{course.instructor_name}</p>
                    <p className="text-xs text-text-muted">Lead Track Instructor</p>
                  </div>
                </Card>
              )}
            </div>

            {/* Right CTA / Access Sidebar */}
            <div className="space-y-4">
              <Card className={cn('p-6', isAuthenticated ? 'sticky top-6' : 'sticky top-24')}>
                <div className="space-y-4">
                  {canAccessPaid ? (
                    enrolled ? (
                      <>
                        <Button className="w-full" size="lg" asChild>
                          <Link to={`/courses/${slug}/learn`}>
                            <PlayCircle className="h-5 w-5" />
                            Continue Learning
                          </Link>
                        </Button>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-text-muted">Your Progress</span>
                          <Badge variant="primary">{enrollment?.completion_percentage ?? course.progress_percentage ?? 0}%</Badge>
                        </div>
                        <Progress value={enrollment?.completion_percentage ?? course.progress_percentage ?? 0} showLabel size="lg" />
                      </>
                    ) : (
                      <>
                        <Badge variant="success" className="w-full justify-center py-1">
                          All-Access Membership Active
                        </Badge>
                        <Button className="w-full" size="lg" onClick={handleEnroll} isLoading={enrolling}>
                          Enroll & Start Course
                        </Button>
                        <p className="text-xs text-text-muted text-center">
                          Included in your active all-access membership at no extra cost.
                        </p>
                      </>
                    )
                  ) : (
                    <>
                      <div className="p-4 rounded-xl bg-teal-50 border border-teal-200">
                        <div className="flex items-center gap-2 text-teal-800 font-bold text-sm mb-1">
                          <Sparkles className="h-4 w-4 text-primary-600" />
                          All-Access Membership Required
                        </div>
                        <p className="text-xs text-text-secondary">
                          Subscribe once to unlock this course plus every other language track on MadhuTechSkills.
                        </p>
                      </div>
                      <Button className="w-full" size="lg" asChild>
                        <Link to="/pricing">Unlock All Courses</Link>
                      </Button>
                      {firstPreviewLesson && (
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={() => {
                            if (!isAuthenticated) {
                              navigate('/login', { state: { callbackUrl: `/courses/${slug}/learn?lesson=${firstPreviewLesson.id}` } })
                            } else {
                              navigate(`/courses/${slug}/learn?lesson=${firstPreviewLesson.id}`)
                            }
                          }}
                        >
                          <PlayCircle className="h-4 w-4" />
                          Watch Free Preview
                        </Button>
                      )}
                    </>
                  )}

                  <div className="pt-4 border-t border-border-primary space-y-3 text-sm">
                    <div className="flex items-center justify-between text-text-secondary">
                      <span>Total Lessons</span>
                      <span className="font-semibold text-navy-900">{totalLessons}</span>
                    </div>
                    <div className="flex items-center justify-between text-text-secondary">
                      <span>Total Duration</span>
                      <span className="font-semibold text-navy-900">{course.duration_display || formatDurationShort(course.total_duration_seconds || 0)}</span>
                    </div>
                    <div className="flex items-center justify-between text-text-secondary">
                      <span>Free Preview Lessons</span>
                      <span className="font-semibold text-navy-900">{previewLessons}</span>
                    </div>
                    <div className="flex items-center justify-between text-text-secondary">
                      <span>Level</span>
                      <span className="font-semibold text-navy-900 capitalize">{course.level}</span>
                    </div>
                    <div className="flex items-center justify-between text-text-secondary">
                      <span>Language</span>
                      <span className="font-semibold text-navy-900">{course.language}</span>
                    </div>
                  </div>
                </div>
              </Card>

              {course.prerequisites?.length > 0 && (
                <Card className="p-6">
                  <h3 className="font-bold text-navy-900 mb-3 flex items-center gap-2">
                    <AlertCircle className="h-5 w-5 text-warning-500" />
                    Prerequisites
                  </h3>
                  <ul className="space-y-2 text-sm text-text-secondary">
                    {course.prerequisites.map((prereq: string, i: number) => (
                      <li key={i} className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-success-500 flex-shrink-0" />
                        {prereq}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {course.learning_outcomes?.length > 0 && (
                <Card className="p-6">
                  <h3 className="font-bold text-navy-900 mb-3 flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-primary-600" />
                    What You'll Learn
                  </h3>
                  <ul className="space-y-2 text-sm text-text-secondary">
                    {course.learning_outcomes.map((outcome: string, i: number) => (
                      <li key={i} className="flex items-center gap-2">
                        <ChevronRight className="h-4 w-4 text-primary-600 flex-shrink-0" />
                        {outcome}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Curriculum Tabs */}
      <div className={cn(!isAuthenticated && 'container mx-auto px-4 sm:px-6 lg:px-8 py-10')}>
        <Card className="p-6">
          <Tabs defaultValue="curriculum" className="w-full">
            <TabsList className="w-full sm:grid sm:grid-cols-3 sm:max-w-md">
              <TabsTrigger value="curriculum">Curriculum</TabsTrigger>
              <TabsTrigger value="description">Overview</TabsTrigger>
              <TabsTrigger value="resources">Resources</TabsTrigger>
            </TabsList>

            <TabsContent value="curriculum" className="mt-6 space-y-4">
              {modules.length === 0 ? (
                <p className="text-text-muted py-6 text-center">Curriculum modules are being prepared.</p>
              ) : (
                modules.map((module: any, moduleIndex: number) => (
                  <div key={module.id} className="border border-border-primary rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 bg-bg-secondary border-b border-border-primary flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary-600">
                        Module {moduleIndex + 1}
                      </span>
                      <h3 className="font-bold text-navy-900">{module.title}</h3>
                      <Badge variant="outline" size="sm" className="ml-auto">
                        {module.lessons?.length || 0} lessons
                      </Badge>
                    </div>
                    <div className="divide-y divide-border-primary bg-white">
                      {module.lessons?.map((lesson: any) => (
                        <LessonRow
                          key={lesson.id}
                          lesson={lesson}
                          courseSlug={slug!}
                          hasAccess={lesson.is_accessible ?? (lesson.is_preview || canAccessPaid)}
                        />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </TabsContent>

            <TabsContent value="description" className="mt-6">
              <div className="whitespace-pre-wrap text-text-secondary leading-relaxed max-w-3xl">
                {course.description}
              </div>
            </TabsContent>

            <TabsContent value="resources" className="mt-6">
              {allResources.length === 0 ? (
                <p className="text-text-muted py-6">No downloadable resources attached yet.</p>
              ) : (
                <div className="space-y-3">
                  {allResources.map((resource: any, i: number) => (
                    <div
                      key={i}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-bg-secondary border border-border-primary rounded-xl"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Code className="h-5 w-5 shrink-0 text-primary-600" />
                        <div className="min-w-0">
                          <p className="font-semibold text-navy-900 truncate">{resource.title}</p>
                          <p className="text-xs text-text-muted">
                            {resource.lessonTitle} • {formatFileSize(resource.file_size || 0)}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!canAccessPaid && !resource.is_preview}
                        onClick={() => handleDownloadResource(resource)}
                      >
                        <Download className="h-4 w-4 mr-1" /> Download
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </Card>
      </div>
      </div>
    </AppShell>
  )
}

function LessonRow({
  lesson,
  courseSlug,
  hasAccess,
}: {
  lesson: any
  courseSlug: string
  hasAccess: boolean
}) {
  const isCompleted = lesson.progress?.completed
  const isLocked = !lesson.is_preview && !hasAccess

  return (
    <div className="px-4 sm:px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 hover:bg-bg-secondary/60 transition-colors">
      <div className="w-6 shrink-0 text-center text-sm font-semibold text-text-muted">{lesson.order}</div>
      <div className="flex-shrink-0">
        {isCompleted ? (
          <CheckCircle className="h-5 w-5 text-success-500" />
        ) : isLocked ? (
          <Lock className="h-5 w-5 text-text-muted" />
        ) : (
          <PlayCircle className="h-5 w-5 text-primary-600" />
        )}
      </div>
      <div className="flex-1 min-w-0 basis-[160px]">
        <div className="flex flex-wrap items-center gap-2">
          <p className={cn('font-medium break-words', isLocked ? 'text-text-muted' : 'text-navy-900')}>
            {lesson.title}
          </p>
          {lesson.is_preview && (
            <Badge variant="primary" size="sm" className="shrink-0">
              Free Preview
            </Badge>
          )}
        </div>
        <p className="text-xs text-text-muted">{formatDurationShort(lesson.duration_seconds || 0)}</p>
      </div>
      <div className="shrink-0 ml-auto">
      {!isLocked ? (
        <Button variant="ghost" size="sm" className="text-primary-600" asChild>
          <Link to={`/courses/${courseSlug}/learn?lesson=${lesson.id}`}>
            <PlayCircle className="h-4 w-4 mr-1" /> Watch
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" asChild>
          <Link to="/pricing">Unlock</Link>
        </Button>
      )}
      </div>
    </div>
  )
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
