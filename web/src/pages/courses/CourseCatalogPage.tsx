'use client'

import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { AppShell } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useAuthStore } from '../../store'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, ChevronDown, Search, PlayCircle, Clock, CheckCircle, X } from 'lucide-react'
import { formatDurationShort, cn } from '../../lib/utils'

const languages = ['Python', 'JavaScript', 'TypeScript', 'Java', 'C', 'C++', 'Go', 'Rust', 'Full Stack', 'DevOps', 'DSA', 'Systems']
const levels = ['Beginner', 'Intermediate', 'Advanced']

export function CourseCatalogPage() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') || ''
  const [searchInput, setSearchInput] = useState(search)
  const selectedLanguage = searchParams.get('language') || ''
  const selectedLevel = searchParams.get('level') || ''
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [page, setPage] = useState(1)

  useEffect(() => {
    setSearchInput(search)
  }, [search])

  useEffect(() => {
    const trimmed = searchInput.trim()
    if (trimmed === search.trim()) return
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams)
      if (trimmed) next.set('search', trimmed)
      else next.delete('search')
      setPage(1)
      setSearchParams(next, { replace: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput, search, searchParams, setSearchParams])

  const params = {
    search: search.trim() || undefined,
    language: selectedLanguage || undefined,
    level: selectedLevel?.toLowerCase() || undefined,
    page,
    page_size: 20,
  }

  const { data, isLoading, isFetching } = useQuery({
    queryKey: queryKeys.courses.list(params),
    queryFn: () => api.getCourses(params),
    placeholderData: (previousData) => previousData,
  })

  const updateFilter = (key: 'search' | 'language' | 'level', value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setPage(1)
    setSearchParams(next, { replace: true })
  }

  const clearAllFilters = () => {
    setSearchInput('')
    setPage(1)
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const setSearch = (value: string) => {
    setSearchInput(value)
    if (!value.trim()) updateFilter('search', '')
  }
  const setSelectedLanguage = (value: string) => updateFilter('language', value)
  const setSelectedLevel = (value: string) => updateFilter('level', value)

  const courses: any[] = data?.results || data?.data || (Array.isArray(data) ? data : [])
  const totalCount = data?.count || 0

  return (
    <AppShell>
      <div className={cn(isAuthenticated ? 'space-y-6' : 'container mx-auto px-4 sm:px-6 lg:px-8 py-8')}>
        {/* Header */}
        <div className={cn(!isAuthenticated && 'mb-8')}>
          {isAuthenticated && (
            <p className="font-mono text-xs uppercase tracking-widest text-primary-600 font-semibold mb-1">
              Explore
            </p>
          )}
          <h1 className="text-3xl sm:text-4xl font-bold text-text-primary mb-1.5">Course Catalog</h1>
          <p className="text-text-secondary">
            Explore {totalCount} structured {totalCount === 1 ? 'track' : 'tracks'} with hands-on lessons, labs, and assessments
          </p>
        </div>

        {/* Filters */}
        <Card className={cn(!isAuthenticated && 'mb-6')} padding="md">
          <div className="flex flex-col xl:flex-row xl:items-center gap-3 sm:gap-4">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-text-muted pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    updateFilter('search', searchInput.trim())
                  }
                }}
                placeholder="Search courses..."
                aria-label="Search courses"
                className="w-full pl-10 pr-10 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-tertiary cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            {isFetching && !isLoading && (
              <span className="text-xs font-medium text-primary-600 whitespace-nowrap">Searching...</span>
            )}

            {/* Language Filter */}
            <div className="relative">
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="appearance-none pl-4 pr-10 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none min-w-[180px]"
              >
                <option value="">All Languages</option>
                {languages.map((lang) => (
                  <option key={lang} value={lang}>{lang}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-text-muted pointer-events-none" />
            </div>

            {/* Level Filter */}
            <div className="relative">
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="appearance-none pl-4 pr-10 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none min-w-[160px]"
              >
                <option value="">All Levels</option>
                {levels.map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-text-muted pointer-events-none" />
            </div>

            {/* View Mode */}
            <div className="flex items-center gap-1 bg-bg-secondary rounded-lg p-1">
              <button
                onClick={() => setViewMode('grid')}
                className={cn('p-2 rounded transition-colors', viewMode === 'grid' ? 'bg-bg-card text-text-primary shadow' : 'text-text-muted hover:text-text-primary')}
                aria-label="Grid view"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={cn('p-2 rounded transition-colors', viewMode === 'list' ? 'bg-bg-card text-text-primary shadow' : 'text-text-muted hover:text-text-primary')}
                aria-label="List view"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          {/* Active Filters */}
          {(selectedLanguage || selectedLevel || search) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {search && (
                <button type="button" onClick={() => setSearch('')} className="focus:outline-none focus:ring-2 focus:ring-primary-500 rounded-full">
                  <Badge variant="outline" className="cursor-pointer">
                    Search: {search} <span className="ml-1" aria-hidden="true">×</span>
                  </Badge>
                </button>
              )}
              {selectedLanguage && (
                <button type="button" onClick={() => setSelectedLanguage('')} className="focus:outline-none focus:ring-2 focus:ring-primary-500 rounded-full">
                  <Badge variant="primary" className="cursor-pointer">
                    {selectedLanguage} <span className="ml-1" aria-hidden="true">×</span>
                  </Badge>
                </button>
              )}
              {selectedLevel && (
                <button type="button" onClick={() => setSelectedLevel('')} className="focus:outline-none focus:ring-2 focus:ring-primary-500 rounded-full">
                  <Badge variant="outline" className="cursor-pointer">
                    {selectedLevel} <span className="ml-1" aria-hidden="true">×</span>
                  </Badge>
                </button>
              )}
              <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                Clear all
              </Button>
            </div>
          )}
        </Card>

        {/* Courses Grid */}
        {isLoading && !courses.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <div className="aspect-video bg-bg-tertiary rounded-lg mb-4" />
                <div className="h-4 bg-bg-tertiary rounded w-3/4 mb-2" />
                <div className="h-4 bg-bg-tertiary rounded w-1/2" />
              </Card>
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="text-center py-16">
            <BookOpen className="h-16 w-16 mx-auto text-text-muted mb-4" />
            <h3 className="text-xl font-semibold text-text-primary mb-2">No courses found</h3>
            <p className="text-text-secondary mb-4">Try adjusting your filters or search terms</p>
            <Button variant="outline" onClick={clearAllFilters}>
              Clear Filters
            </Button>
          </div>
        ) : (
          <>
            {viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
                {courses.map((course) => (
                  <CourseCard key={course.id} course={course} />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {courses.map((course) => (
                  <CourseListItem key={course.id} course={course} />
                ))}
              </div>
            )}

            {/* Pagination */}
            {(data?.previous || data?.next) && (
              <div className="mt-8 flex justify-center gap-3">
                <Button variant="outline" disabled={!data?.previous} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Previous
                </Button>
                <Button variant="outline" disabled={!data?.next} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}

function CourseCard({ course }: { course: any }) {
  return (
    <Card className="group h-full flex flex-col hover:border-primary-500/50 transition-all">
      <Link to={`/courses/${course.slug}`} className="block">
        <div className="relative aspect-video overflow-hidden rounded-lg bg-bg-tertiary mb-4">
          {course.thumbnail_url ? (
            <img
              src={course.thumbnail_url}
              alt=""
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <BookOpen className="h-12 w-12 text-text-muted" />
            </div>
          )}
          {course.is_enrolled && (
            <div className="absolute top-2 right-2">
              <Badge variant="success" className="gap-1">
                <CheckCircle className="h-3 w-3" />
                Enrolled
              </Badge>
            </div>
          )}
          <div className="absolute bottom-2 left-2">
            <Badge variant="ghost" className="bg-black/70 text-white">
              <PlayCircle className="h-3 w-3" />
              {course.duration_display || formatDurationShort(course.total_duration_seconds || 0)}
            </Badge>
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline" size="sm">{course.language}</Badge>
            <Badge variant="ghost" size="sm">{course.level}</Badge>
          </div>

          <h3 className="font-semibold text-text-primary mb-1 line-clamp-2 group-hover:text-primary-500 transition-colors">
            {course.title}
          </h3>

          <p className="text-sm text-text-muted mb-3 line-clamp-2 flex-1">
            {course.short_description || course.description?.slice(0, 120) + '...'}
          </p>

          <div className="flex items-center justify-between pt-3 border-t border-border-primary">
            <div className="flex items-center gap-1 text-sm text-text-muted">
              <BookOpen className="h-4 w-4 text-primary-600" />
              {course.lesson_count ?? course.total_lessons ?? 0} lessons
            </div>
            {course.instructor_name && (
              <span className="text-sm text-text-muted">{course.instructor_name}</span>
            )}
          </div>
        </div>
      </Link>
    </Card>
  )
}

function CourseListItem({ course }: { course: any }) {
  return (
    <Card className="group flex flex-col sm:flex-row gap-4 sm:gap-6 p-4 hover:border-primary-500/50 transition-all">
      <Link to={`/courses/${course.slug}`} className="block relative w-full sm:w-48 aspect-video sm:aspect-auto sm:h-27 flex-shrink-0 rounded-lg overflow-hidden bg-bg-tertiary">
        {course.thumbnail_url ? (
          <img src={course.thumbnail_url} alt="" className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center"><BookOpen className="h-8 w-8 text-text-muted" /></div>
        )}
      </Link>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-2">
          <Badge variant="outline" size="sm">{course.language}</Badge>
          <Badge variant="ghost" size="sm">{course.level}</Badge>
          {course.is_enrolled && <Badge variant="success" size="sm"><CheckCircle className="h-3 w-3" /> Enrolled</Badge>}
        </div>
        <Link to={`/courses/${course.slug}`}>
          <h3 className="font-semibold text-text-primary mb-1 line-clamp-1 group-hover:text-primary-500 transition-colors">
            {course.title}
          </h3>
        </Link>
        <p className="text-sm text-text-muted mb-3 line-clamp-2">{course.short_description || course.description?.slice(0, 150) + '...'}</p>
        <div className="flex flex-wrap items-center gap-4 text-sm text-text-muted">
          <span className="flex items-center gap-1"><BookOpen className="h-4 w-4 text-primary-600" />{course.lesson_count ?? course.total_lessons ?? 0} lessons</span>
          <span className="flex items-center gap-1"><Clock className="h-4 w-4 text-primary-600" />{course.duration_display || formatDurationShort(course.total_duration_seconds || 0)}</span>
          {course.instructor_name && <span>{course.instructor_name}</span>}
        </div>
      </div>
      <div className="flex items-center self-end sm:self-center">
        <Button variant="ghost" size="icon" asChild>
          <Link to={`/courses/${course.slug}`}>
            <PlayCircle className="h-6 w-6" />
          </Link>
        </Button>
      </div>
    </Card>
  )
}