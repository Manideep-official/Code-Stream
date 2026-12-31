'use client'

import { cn, formatDurationShort } from '../../lib/utils'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { useCoursePlayerStore } from '../../store'
import { X, ChevronDown, PlayCircle, CheckCircle, Lock, BookOpen, Video } from 'lucide-react'

interface SidebarProps {
  course: {
    slug: string
    title: string
    modules: Module[]
  }
  isOpen: boolean
  onClose: () => void
  hasActiveSubscription?: boolean
  onSelectLesson?: (lesson: Lesson) => void
}

interface Module {
  id: number
  title: string
  order: number
  is_preview: boolean
  lessons: Lesson[]
}

interface Lesson {
  id: number
  title: string
  slug: string
  order: number
  duration_seconds: number
  is_preview: boolean
  is_published: boolean
  is_accessible?: boolean
  progress?: {
    completed: boolean
    completion_percentage: number
  }
}

export function CourseSidebar({
  course,
  isOpen,
  onClose,
  hasActiveSubscription = false,
  onSelectLesson,
}: SidebarProps) {
  const { expandedModules, completedLessons, currentLessonId, toggleModule, setCurrentLesson } =
    useCoursePlayerStore()

  const formatDuration = (seconds: number) => {
    const total = Math.max(0, Math.floor(seconds))
    const mins = Math.floor(total / 60)
    const secs = total % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const isLessonCompleted = (lesson: Lesson) =>
    completedLessons.has(lesson.id) || !!lesson.progress?.completed
  const isLessonCurrent = (lessonId: number) => currentLessonId === lessonId
  const isLessonLocked = (lesson: Lesson) => {
    if (lesson.is_accessible !== undefined) return !lesson.is_accessible
    return !lesson.is_preview && !hasActiveSubscription
  }

  const handleLessonClick = (lesson: Lesson) => {
    if (isLessonLocked(lesson)) return
    setCurrentLesson(lesson.id)
    onSelectLesson?.(lesson)
  }

  const getLessonIcon = (lesson: Lesson) => {
    if (isLessonCompleted(lesson)) return <CheckCircle className="h-5 w-5 text-success-500" />
    if (isLessonCurrent(lesson.id)) return <PlayCircle className="h-5 w-5 text-primary-600" />
    if (isLessonLocked(lesson)) return <Lock className="h-5 w-5 text-text-muted" />
    return <Video className="h-5 w-5 text-text-muted" />
  }

  const getLessonBadge = (lesson: Lesson) => {
    if (lesson.is_preview) return <Badge variant="primary" size="sm">Preview</Badge>
    if (isLessonLocked(lesson)) return <Badge variant="ghost" size="sm">Locked</Badge>
    return null
  }

  return (
    <>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[min(85vw,320px)] h-dvh bg-bg-secondary border-r border-border-primary shadow-xl lg:shadow-none transform transition-all duration-300 ease-in-out flex flex-col shrink-0 overflow-hidden',
          'lg:sticky lg:top-0 lg:h-dvh lg:w-72 xl:w-80 lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:hidden'
        )}
        aria-label="Course curriculum"
      >
        <div className="relative z-10 flex flex-col h-full min-h-0 min-w-0">
          {/* Header — matches h-16 player top bar */}
          <div className="flex items-center justify-between gap-2 px-4 min-h-16 pt-[env(safe-area-inset-top)] border-b border-border-primary bg-bg-card shrink-0 min-w-0">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary-600 leading-tight">
                Course Curriculum
              </p>
              <h2 className="font-bold text-sm text-navy-900 truncate leading-snug" title={course.title}>
                {course.title}
              </h2>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="shrink-0 h-10 w-10"
              aria-label="Close curriculum sidebar"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Curriculum List — standard overflow container avoids Radix table min-width clipping */}
          <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden">
            <div className="p-3 sm:p-4 space-y-3 min-w-0">
              {course.modules.map((module) => (
                <div key={module.id} className="space-y-1.5 min-w-0">
                  {/* Module Header */}
                  <button
                    type="button"
                    onClick={() => toggleModule(module.id)}
                    className={cn(
                      'w-full flex items-start justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors bg-white border border-border-primary min-w-0 overflow-hidden cursor-pointer',
                      'hover:bg-bg-hover focus:outline-none focus:ring-2 focus:ring-primary-500'
                    )}
                    aria-expanded={expandedModules.has(module.id)}
                  >
                    <BookOpen className="h-4 w-4 mt-0.5 flex-shrink-0 text-primary-600" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-sm text-navy-900 leading-snug line-clamp-2 break-words">
                        {module.title}
                      </h3>
                      <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                        {module.lessons.length} {module.lessons.length === 1 ? 'lesson' : 'lessons'} ·{' '}
                        {formatDurationShort(module.lessons.reduce((acc, l) => acc + Math.floor(l.duration_seconds), 0))}
                      </p>
                    </div>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 mt-0.5 text-text-muted flex-shrink-0 transition-transform',
                        expandedModules.has(module.id) && 'rotate-180'
                      )}
                    />
                  </button>

                  {/* Lessons */}
                  {expandedModules.has(module.id) && (
                    <div className="ml-2.5 space-y-1 border-l-2 border-border-primary pl-2.5 min-w-0">
                      {module.lessons.map((lesson) => (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => handleLessonClick(lesson)}
                          disabled={isLessonLocked(lesson)}
                          className={cn(
                            'w-full flex items-start gap-2.5 px-2.5 py-2.5 rounded-xl text-left transition-all duration-150 min-w-0 overflow-hidden cursor-pointer',
                            'hover:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500',
                            'disabled:opacity-60 disabled:cursor-not-allowed',
                            isLessonCurrent(lesson.id) && 'bg-white border border-primary-600 shadow-sm',
                            isLessonCompleted(lesson) && !isLessonCurrent(lesson.id) && 'bg-success-50/60'
                          )}
                          aria-current={isLessonCurrent(lesson.id) ? 'true' : 'false'}
                        >
                          <div className="flex-shrink-0 mt-0.5">{getLessonIcon(lesson)}</div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={cn(
                                'text-sm font-medium leading-snug line-clamp-2 break-words',
                                isLessonLocked(lesson) ? 'text-text-muted' : 'text-navy-900'
                              )}
                            >
                              {lesson.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="text-xs text-text-muted tabular-nums">
                                {formatDuration(lesson.duration_seconds)}
                              </span>
                              {getLessonBadge(lesson)}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {course.modules.length === 0 && (
                <div className="text-center py-12 text-text-muted">
                  <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium">No modules yet</p>
                  <p className="text-sm mt-1">This course doesn't have any modules yet.</p>
                </div>
              )}
            </div>
          </div>

          {/* Footer - Pinned Progress Summary */}
          <div className="px-4 py-3.5 border-t border-border-primary bg-white shrink-0">
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted font-medium">Course Progress</span>
              <Badge variant="primary" className="tabular-nums">
                {calculateOverallProgress(course.modules, completedLessons)}%
              </Badge>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
    </>
  )
}

function calculateOverallProgress(modules: Module[], completedSet: Set<number>): number {
  const allLessons = modules.flatMap((m) => m.lessons)
  if (allLessons.length === 0) return 0
  const completed = allLessons.filter((l) => l.progress?.completed || completedSet.has(l.id)).length
  return Math.round((completed / allLessons.length) * 100)
}
