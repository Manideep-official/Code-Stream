'use client'

import { cn, formatDurationShort } from '../../lib/utils'
import { Button } from '../ui/Button'
import { ScrollArea } from '../ui/ScrollArea'
import { Badge } from '../ui/Badge'
import { useCoursePlayerStore } from '../../store'
import { ChevronRight, ChevronDown, PlayCircle, CheckCircle, Lock, BookOpen, Video } from 'lucide-react'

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
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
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
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 w-80 lg:w-96 bg-bg-secondary border-r border-border-primary transform transition-transform duration-300 ease-in-out lg:relative lg:translate-x-0',
        isOpen ? 'translate-x-0' : '-translate-x-full'
      )}
      aria-label="Course curriculum"
    >
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border-primary bg-white">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-primary-600">Course Curriculum</p>
            <h2 className="font-bold text-navy-900 truncate">{course.title}</h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="lg:hidden" aria-label="Close sidebar">
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        {/* Curriculum List */}
        <ScrollArea className="flex-1 overflow-y-auto">
          <div className="p-4 space-y-3">
            {course.modules.map((module) => (
              <div key={module.id} className="space-y-1.5">
                {/* Module Header */}
                <button
                  onClick={() => toggleModule(module.id)}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left transition-colors bg-white border border-border-primary',
                    'hover:bg-bg-hover focus:outline-none focus:ring-2 focus:ring-primary-500'
                  )}
                  aria-expanded={expandedModules.has(module.id)}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <BookOpen className="h-5 w-5 flex-shrink-0 text-primary-600" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-sm text-navy-900 truncate">{module.title}</h3>
                      <p className="text-xs text-text-muted">
                        {module.lessons.length} lessons · {formatDurationShort(module.lessons.reduce((acc, l) => acc + l.duration_seconds, 0))}
                      </p>
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 text-text-muted flex-shrink-0 transition-transform',
                      expandedModules.has(module.id) && 'rotate-180'
                    )}
                  />
                </button>

                {/* Lessons */}
                {(expandedModules.has(module.id) || expandedModules.size === 0) && (
                  <div className="ml-3 space-y-1 border-l-2 border-border-primary pl-3">
                    {module.lessons.map((lesson) => (
                      <button
                        key={lesson.id}
                        onClick={() => handleLessonClick(lesson)}
                        disabled={isLessonLocked(lesson)}
                        className={cn(
                          'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-150',
                          'hover:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500',
                          'disabled:opacity-60 disabled:cursor-not-allowed',
                          isLessonCurrent(lesson.id) && 'bg-white border border-primary-600 shadow-sm',
                          isLessonCompleted(lesson) && !isLessonCurrent(lesson.id) && 'bg-success-50/60'
                        )}
                        aria-current={isLessonCurrent(lesson.id) ? 'true' : 'false'}
                      >
                        <div className="flex-shrink-0">{getLessonIcon(lesson)}</div>
                        <div className="min-w-0 flex-1">
                          <p className={cn('text-sm font-medium truncate', isLessonLocked(lesson) ? 'text-text-muted' : 'text-navy-900')}>
                            {lesson.title}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-text-muted">{formatDuration(lesson.duration_seconds)}</span>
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
        </ScrollArea>

        {/* Footer - Progress Summary */}
        <div className="p-4 border-t border-border-primary bg-white">
          <div className="flex items-center justify-between text-sm">
            <span className="text-text-muted font-medium">Course Progress</span>
            <Badge variant="primary">{calculateOverallProgress(course.modules, completedLessons)}%</Badge>
          </div>
        </div>
      </div>

      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-900/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
    </aside>
  )
}

function calculateOverallProgress(modules: Module[], completedSet: Set<number>): number {
  const allLessons = modules.flatMap((m) => m.lessons)
  if (allLessons.length === 0) return 0
  const completed = allLessons.filter((l) => l.progress?.completed || completedSet.has(l.id)).length
  return Math.round((completed / allLessons.length) * 100)
}
