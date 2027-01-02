'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Progress } from '../../components/ui/Progress'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { TextLoader } from '../../components/ui/TextLoader'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs'
import { CourseSidebar } from '../../components/layout/CourseSidebar'
import { AppShell, MainLayout } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore, usePlayerStore, useCoursePlayerStore } from '../../store'
import {
  PlayCircle,
  CheckCircle,
  FileText,
  ChevronRight,
  Download,
  ArrowLeft,
  HelpCircle,
  Lock,
  Award,
  Menu,
  PanelLeftOpen,
  MessageSquare,
  Send,
} from 'lucide-react'
import { formatDuration, formatDurationShort, cn } from '../../lib/utils'
import toast from 'react-hot-toast'

import videojs from 'video.js'
import Player from 'video.js/dist/types/player'
import 'video.js/dist/video-js.css'
import '@videojs/http-streaming'

interface Lesson {
  id: number
  title: string
  slug: string
  order: number
  duration_seconds: number
  is_preview: boolean
  is_published: boolean
  is_accessible?: boolean
  hls_playlist_path: string
  poster_image_url: string
  code_snippets: any[]
  resources: any[]
  notes: string
  quiz_id?: number | null
  quiz_title?: string | null
  module?: {
    id: number
    title: string
    order: number
  }
  module_title?: string
  progress?: {
    completed: boolean
    completion_percentage: number
    last_position_seconds: number
  }
}

export function CoursePlayerPage() {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const initialLessonId = searchParams.get('lesson') ? parseInt(searchParams.get('lesson')!, 10) : null

  const { user, hasActiveSubscription } = useAuthStore()
  const canAccessPaid = hasActiveSubscription
  const defaultPlaybackSpeed = user?.preferences?.playback?.speed || 1
  const autoplayEnabled = user?.preferences?.playback?.autoplay ?? true

  const {
    currentTime,
    duration,
    setCurrentLesson,
    setPlaying,
    setCurrentTime,
    setDuration,
    setVolume,
    setPlaybackRate,
    setFullscreen,
    setPiP,
  } = usePlayerStore()

  const {
    completedLessons,
    markLessonComplete,
    setCurrentCourse,
    setCurrentLesson: setSidebarLesson,
    toggleModule,
  } = useCoursePlayerStore()

  const [course, setCourse] = useState<any>(null)
  const [modules, setModules] = useState<any[]>([])
  const [currentLesson, setCurrentLessonState] = useState<Lesson | null>(null)
  const [loading, setLoading] = useState(true)
  const [streamError, setStreamError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true))
  const [markingComplete, setMarkingComplete] = useState(false)

  // Quiz state
  const [quizData, setQuizData] = useState<any>(null)
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({})
  const [quizResult, setQuizResult] = useState<any>(null)
  const [quizLoading, setQuizLoading] = useState(false)

  // Student doubts state
  const [doubts, setDoubts] = useState<any[]>([])
  const [doubtText, setDoubtText] = useState('')
  const [doubtsLoading, setDoubtsLoading] = useState(false)
  const [doubtSubmitting, setDoubtSubmitting] = useState(false)

  useEffect(() => {
    if (!currentLesson?.id) {
      setDoubts([])
      return
    }
    let cancelled = false
    setDoubtsLoading(true)
    api
      .getLessonDoubts(currentLesson.id)
      .then((res) => {
        if (cancelled) return
        const items = res?.results || res?.data || (Array.isArray(res) ? res : [])
        setDoubts(items)
      })
      .catch(() => {
        if (!cancelled) setDoubts([])
      })
      .finally(() => {
        if (!cancelled) setDoubtsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [currentLesson?.id])

  const handleSubmitDoubt = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentLesson?.id) return
    const trimmed = doubtText.trim()
    if (trimmed.length < 5) {
      toast.error('Please describe your doubt in at least 5 characters.')
      return
    }
    setDoubtSubmitting(true)
    try {
      const created = await api.submitLessonDoubt(currentLesson.id, trimmed)
      setDoubts((prev) => [created, ...prev])
      setDoubtText('')
      toast.success('Your doubt has been submitted! Our instructor will reply shortly.')
    } catch {
      toast.error('Could not submit your doubt. Please try again.')
    } finally {
      setDoubtSubmitting(false)
    }
  }

  const playerRef = useRef<Player | null>(null)
  const videoContainerRef = useRef<HTMLDivElement>(null)
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const maxWatchedRef = useRef(0)
  const lastTimeRef = useRef(0)
  const pendingWatchDeltaRef = useRef(0)
  const lastSeekToastRef = useRef(0)
  const lessonCompletedRef = useRef(false)
  const quizStartTimeRef = useRef<number>(0)
  const loadLessonRef = useRef<((lesson: Lesson) => void) | null>(null)

  // Fetch course and curriculum (reset state cleanly when switching courses)
  useEffect(() => {
    const fetchCourseData = async () => {
      if (!slug) return
      setLoading(true)
      setCurrentLessonState(null)
      setStreamError(null)
      setQuizData(null)
      setQuizAnswers({})
      setQuizResult(null)
      try {
        const [courseRes, curriculumRes] = await Promise.all([
          api.getCourse(slug),
          api.getCourseCurriculum(slug),
        ])
        const resolvedCourse = courseRes?.data || (courseRes?.id ? courseRes : null)
        const resolvedModules = curriculumRes?.data || resolvedCourse?.modules || []
        setCurrentCourse(slug)
        setCourse(resolvedCourse)
        setModules(resolvedModules)

        if (resolvedModules.length > 0) {
          resolvedModules.forEach((m: any) => toggleModule(m.id))
        }
      } catch {
        toast.error('Failed to load course')
        navigate('/courses')
      } finally {
        setLoading(false)
      }
    }
    fetchCourseData()
  }, [slug, navigate])

  const flushHeartbeat = useCallback(async (lessonId: number, force = false) => {
    const player = playerRef.current
    if (!player) return null
    const delta = Math.round(pendingWatchDeltaRef.current)
    if (!force && delta <= 0) return null
    pendingWatchDeltaRef.current = 0
    const position = Math.floor(player.currentTime() || 0)
    const realDuration = Math.floor(player.duration() || 0)
    try {
      const res = await api.updatePlaybackProgress(lessonId, position, delta, realDuration)
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.list })
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.continueWatching })
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.list })
      if (res?.data?.completed && !lessonCompletedRef.current) {
        lessonCompletedRef.current = true
        markLessonComplete(lessonId)
        queryClient.invalidateQueries({ queryKey: queryKeys.certificates.list })
        toast.success('Lesson completed!')
      }
      return res
    } catch {
      // Restore delta so it is sent on the next heartbeat retry
      pendingWatchDeltaRef.current += delta
      return null
    }
  }, [markLessonComplete, queryClient])

  const startHeartbeat = useCallback((lessonId: number) => {
    if (heartbeatRef.current) clearInterval(heartbeatRef.current)
    heartbeatRef.current = setInterval(() => {
      if (playerRef.current && !playerRef.current.paused()) {
        void flushHeartbeat(lessonId)
      }
    }, 10000)
  }, [flushHeartbeat])

  const handleLessonEnded = useCallback(async (lessonId: number) => {
    await flushHeartbeat(lessonId, true)
    if (lessonCompletedRef.current) return
    try {
      await api.markLessonComplete(lessonId)
      lessonCompletedRef.current = true
      markLessonComplete(lessonId)
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.list })
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.list })
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.continueWatching })
      queryClient.invalidateQueries({ queryKey: queryKeys.certificates.list })
      toast.success('Lesson completed!')
    } catch (err: any) {
      const code = err?.response?.data?.error?.code
      if (code === 'video_not_completed') {
        toast.error('Please watch the full video lesson to mark it complete.')
      }
    }
  }, [flushHeartbeat, markLessonComplete, queryClient])

  const initializePlayer = useCallback(
    (src: string, streamType: string, lessonId: number, poster?: string) => {
      if (!videoContainerRef.current) return

      if (playerRef.current) {
        playerRef.current.dispose()
        playerRef.current = null
      }

      const videoEl = document.createElement('video-js')
      videoEl.className = 'vjs-big-play-centered vjs-fill select-none'
      videoEl.setAttribute('controls', 'true')
      videoEl.setAttribute('controlsList', 'nodownload noremoteplayback')
      videoEl.setAttribute('disablePictureInPicture', 'true')
      videoEl.setAttribute('preload', 'metadata')
      videoEl.addEventListener('contextmenu', (e) => e.preventDefault())
      videoEl.addEventListener('dragstart', (e) => e.preventDefault())
      if (poster) videoEl.setAttribute('poster', poster)
      videoContainerRef.current.oncontextmenu = (e) => {
        e.preventDefault()
      }
      videoContainerRef.current.ondragstart = (e) => {
        e.preventDefault()
      }
      videoContainerRef.current.innerHTML = ''
      videoContainerRef.current.appendChild(videoEl)

      const resolvedType = streamType || (src.endsWith('.m3u8') ? 'application/x-mpegURL' : 'video/mp4')

      const player = videojs(videoEl, {
        html5: { vhs: { overrideNative: true } },
        sources: [{ src, type: resolvedType }],
        playbackRates: [0.5, 0.75, 1, 1.25, 1.5, 2],
        responsive: true,
        fill: true,
        controlBar: {
          children: [
            'playToggle',
            'volumePanel',
            'currentTimeDisplay',
            'timeDivider',
            'durationDisplay',
            'progressControl',
            'playbackRateMenuButton',
            'fullscreenToggle',
          ],
        },
      })

      playerRef.current = player
      player.ready(() => {
        const playerRoot = player.el()
        const innerVideo = playerRoot?.querySelector('video')
        if (innerVideo) {
          innerVideo.setAttribute('controlsList', 'nodownload noremoteplayback')
          innerVideo.setAttribute('disablePictureInPicture', 'true')
          innerVideo.addEventListener('contextmenu', (e) => e.preventDefault())
          innerVideo.addEventListener('dragstart', (e) => e.preventDefault())
        }

        // Dynamic forensic watermark mounted inside player root so it remains visible in fullscreen
        if (playerRoot) {
          const watermarkEl = document.createElement('div')
          watermarkEl.setAttribute('aria-hidden', 'true')
          watermarkEl.dataset.mtsWatermark = 'true'
          Object.assign(watermarkEl.style, {
            position: 'absolute',
            zIndex: '25',
            pointerEvents: 'none',
            userSelect: 'none',
            color: 'rgba(255, 255, 255, 0.3)',
            textShadow: '0 1px 2px rgba(0, 0, 0, 0.45)',
            fontFamily: 'var(--font-mono, monospace)',
            fontSize: '9.5px',
            fontWeight: '500',
            letterSpacing: '0.02em',
            whiteSpace: 'nowrap',
            transition: 'top 600ms ease, left 600ms ease',
            top: '12%',
            left: '6%',
          })
          const positions = [
            { top: '12%', left: '6%' },
            { top: '16%', left: '62%' },
            { top: '46%', left: '28%' },
            { top: '72%', left: '8%' },
            { top: '70%', left: '58%' },
          ]
          const identity = user?.email || 'MadhuTechSkills'
          const refreshWatermark = (idx: number) => {
            const clock = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            watermarkEl.textContent = `${identity} · ${clock}`
            const pos = positions[idx % positions.length]
            watermarkEl.style.top = pos.top
            watermarkEl.style.left = pos.left
          }
          let step = 0
          refreshWatermark(step)
          playerRoot.appendChild(watermarkEl)
          const wmTimer = window.setInterval(() => {
            step += 1
            refreshWatermark(step)
          }, 8000)
          player.on('dispose', () => {
            window.clearInterval(wmTimer)
            watermarkEl.remove()
          })
        }

        if (defaultPlaybackSpeed && defaultPlaybackSpeed !== 1) {
          player.playbackRate(defaultPlaybackSpeed)
        }
      })
      player.on('loadedmetadata', () => {
        const realDuration = player.duration() || 0
        setDuration(realDuration)
        if (realDuration > 0) {
          const floored = Math.floor(realDuration)
          setModules((prev) =>
            prev.map((m) => ({
              ...m,
              lessons: (m.lessons || []).map((l: any) =>
                l.id === lessonId ? { ...l, duration_seconds: floored } : l
              ),
            }))
          )
        }
      })
      player.on('timeupdate', () => {
        const cur = player.currentTime() || 0
        if (!lessonCompletedRef.current && cur > maxWatchedRef.current + 3) {
          player.currentTime(maxWatchedRef.current)
          const now = Date.now()
          if (now - lastSeekToastRef.current > 3000) {
            lastSeekToastRef.current = now
            toast('Please watch the lesson without skipping ahead.')
          }
          return
        }
        const dt = cur - lastTimeRef.current
        if (!player.paused() && dt > 0 && dt <= 2.5) {
          pendingWatchDeltaRef.current += dt
          if (cur > maxWatchedRef.current) {
            maxWatchedRef.current = cur
          }
        }
        lastTimeRef.current = cur
        setCurrentTime(cur)
      })
      player.on('seeking', () => {
        const target = player.currentTime() || 0
        if (!lessonCompletedRef.current && target > maxWatchedRef.current + 3) {
          player.currentTime(maxWatchedRef.current)
          lastTimeRef.current = maxWatchedRef.current
          const now = Date.now()
          if (now - lastSeekToastRef.current > 3000) {
            lastSeekToastRef.current = now
            toast('Please watch the lesson without skipping ahead.')
          }
          return
        }
        lastTimeRef.current = target
      })
      player.on('play', () => {
        lastTimeRef.current = player.currentTime() || 0
        setPlaying(true)
      })
      player.on('pause', () => {
        setPlaying(false)
        void flushHeartbeat(lessonId, true)
      })
      player.on('ended', () => {
        void handleLessonEnded(lessonId).then(() => {
          if (autoplayEnabled && lessonCompletedRef.current) {
            const next = getNextLesson(modules, lessonId)
            if (next && (next.is_accessible ?? (next.is_preview || canAccessPaid))) {
              loadLessonRef.current?.(next)
            }
          }
        })
      })
      player.on('ratechange', () => setPlaybackRate(player.playbackRate() || 1))
      player.on('volumechange', () => setVolume(player.muted() ? 0 : (player.volume() ?? 1)))
      player.on('fullscreenchange', () => setFullscreen(!!player.isFullscreen()))
      player.on('enterpictureinpicture', () => setPiP(true))
      player.on('leavepictureinpicture', () => setPiP(false))
      player.on('error', () => {
        const err = player.error()
        setStreamError(err?.message || 'Unable to stream video in offline mode. Notes, code, and quizzes remain available below.')
      })

      startHeartbeat(lessonId)
    },
    [setDuration, setCurrentTime, setPlaying, setPlaybackRate, setVolume, setFullscreen, setPiP, handleLessonEnded, flushHeartbeat, startHeartbeat, defaultPlaybackSpeed, autoplayEnabled, modules, canAccessPaid]
  )

  const loadLesson = useCallback(
    async (lesson: Lesson) => {
      if (!lesson.is_published) return
      const canAccess = lesson.is_accessible ?? (lesson.is_preview || canAccessPaid)
      if (!canAccess) {
        toast.error('Active subscription required to unlock this lesson')
        return
      }

      const alreadyDone = Boolean(lesson.progress?.completed || completedLessons.has(lesson.id))
      const savedPct = Math.max(0, Math.min(100, Number(lesson.progress?.completion_percentage) || 0))
      const safeWatchedSeed =
        alreadyDone
          ? Infinity
          : lesson.duration_seconds > 0
            ? Math.floor((savedPct / 100) * lesson.duration_seconds)
            : 0
      lessonCompletedRef.current = alreadyDone
      maxWatchedRef.current = safeWatchedSeed
      lastTimeRef.current = 0
      pendingWatchDeltaRef.current = 0

      setCurrentLessonState(lesson)
      setCurrentLesson(lesson.id)
      setCurrentTime(0)
      setDuration(0)
      setSidebarLesson(lesson.id)
      setStreamError(null)
      setQuizData(null)
      setQuizAnswers({})
      setQuizResult(null)
      setSearchParams({ lesson: String(lesson.id) }, { replace: true })

      try {
        const response = await api.getLessonStreamUrl(lesson.id)
        if (response.success && response.data?.stream_url) {
          initializePlayer(
            response.data.stream_url,
            response.data.stream_type,
            lesson.id,
            lesson.poster_image_url
          )
        } else {
          setStreamError('Video stream not available yet. Notes & quizzes are ready below.')
        }
      } catch (err: any) {
        const msg = err?.response?.data?.error?.message || 'Subscription required or video unavailable.'
        setStreamError(msg)
      }
    },
    [canAccessPaid, completedLessons, setCurrentLesson, setSidebarLesson, setSearchParams, initializePlayer]
  )

  useEffect(() => {
    loadLessonRef.current = loadLesson
  }, [loadLesson])

  // Initial lesson selection once curriculum loads
  useEffect(() => {
    if (!modules.length || loading || currentLesson) return

    let target: Lesson | null = null
    if (initialLessonId) {
      target = findLessonById(modules, initialLessonId)
    }
    if (!target) {
      for (const m of modules) {
        for (const l of m.lessons || []) {
          if (l.is_published && (l.is_accessible ?? (l.is_preview || canAccessPaid))) {
            target = l
            break
          }
        }
        if (target) break
      }
    }

    if (target) {
      loadLesson(target)
    }
  }, [modules, loading, initialLessonId, currentLesson, canAccessPaid, loadLesson])

  useEffect(() => {
    return () => {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current)
      if (playerRef.current) {
        playerRef.current.dispose()
        playerRef.current = null
      }
      api.releaseStreamSlot()
    }
  }, [])

  const handleManualComplete = async () => {
    if (!currentLesson) return
    setMarkingComplete(true)
    try {
      await api.markLessonComplete(currentLesson.id)
      markLessonComplete(currentLesson.id)
      setCurrentLessonState((prev) =>
        prev ? { ...prev, progress: { ...(prev.progress || { last_position_seconds: 0 }), completed: true, completion_percentage: 100 } } : prev
      )
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.list })
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.list })
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.continueWatching })
      queryClient.invalidateQueries({ queryKey: queryKeys.certificates.list })
      toast.success('Lesson marked as completed!')
    } catch {
      toast.error('Failed to update progress')
    } finally {
      setMarkingComplete(false)
    }
  }

  const handleStartQuiz = async () => {
    if (!currentLesson?.quiz_id) return
    setQuizLoading(true)
    setQuizResult(null)
    setQuizAnswers({})
    try {
      const res = await api.startQuizAttempt(currentLesson.quiz_id)
      if (res.success && res.data?.quiz) {
        quizStartTimeRef.current = Date.now()
        setQuizData(res.data.quiz)
      } else {
        toast.error(res.error?.message || 'Unable to start quiz')
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Unable to load quiz')
    } finally {
      setQuizLoading(false)
    }
  }

  const handleSubmitQuiz = async () => {
    if (!currentLesson?.quiz_id) return
    setQuizLoading(true)
    try {
      const elapsedSeconds = quizStartTimeRef.current
        ? Math.max(1, Math.round((Date.now() - quizStartTimeRef.current) / 1000))
        : 0
      const res = await api.submitQuizAttempt(currentLesson.quiz_id, quizAnswers, elapsedSeconds)
      if (res.success) {
        setQuizResult(res.data)
        queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.list })
        queryClient.invalidateQueries({ queryKey: queryKeys.certificates.list })
        if (res.data.passed) {
          toast.success(`Quiz passed with ${res.data.score}%!`)
        } else {
          toast.error(`Score ${res.data.score}%. Try reviewing notes and retry.`)
        }
      }
    } catch {
      toast.error('Failed to submit quiz')
    } finally {
      setQuizLoading(false)
    }
  }

  const handleDownloadResource = async (resource: any) => {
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
      toast.success('Resource ready')
    } catch {
      toast.error('Subscription required to download this resource')
    }
  }

  if (loading) {
    return (
      <MainLayout showHeader={false} showFooter={false}>
        <div className="min-h-screen flex items-center justify-center bg-bg-primary">
          <TextLoader text="Loading course" variant="ocean" />
        </div>
      </MainLayout>
    )
  }

  if (!course) {
    return (
      <AppShell>
        <div className="py-16 text-center">
          <h1 className="text-2xl font-bold text-navy-900 mb-2">Course Not Found</h1>
          <Button asChild><Link to="/courses">Browse Courses</Link></Button>
        </div>
      </AppShell>
    )
  }

  const allLessons = modules.flatMap((m) => m.lessons || [])
  const totalLessons = allLessons.length
  const completedCount = allLessons.filter((l) => l.progress?.completed || completedLessons.has(l.id)).length
  const isCurrentLessonDone = currentLesson ? completedLessons.has(currentLesson.id) || !!currentLesson.progress?.completed : false
  const effectiveDuration = duration > 0 ? duration : (currentLesson?.duration_seconds || 0)

  return (
    <MainLayout showHeader={false} showFooter={false}>
      <div className="min-h-screen bg-bg-primary flex">
        {/* Curriculum Sidebar */}
        <CourseSidebar
          course={{
            slug: course.slug,
            title: course.title,
            modules: modules.map((m) => ({
              id: m.id,
              title: m.title,
              order: m.order,
              is_preview: m.is_preview,
              lessons: (m.lessons || []).map((l: any) => ({
                id: l.id,
                title: l.title,
                slug: l.slug,
                order: l.order,
                duration_seconds: l.duration_seconds,
                is_preview: l.is_preview,
                is_published: l.is_published,
                is_accessible: l.is_accessible,
                progress: l.progress,
              })),
            })),
          }}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          hasActiveSubscription={canAccessPaid}
          onSelectLesson={(lesson) => {
            const fullLesson = findLessonById(modules, lesson.id)
            if (fullLesson) loadLesson(fullLesson)
          }}
        />

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Desktop & Mobile Player Header Bar — matches h-16 sidebar header */}
          <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 h-16 border-b border-border-primary bg-bg-card sticky top-0 z-20 shadow-sm shrink-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              {!sidebarOpen && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="hidden lg:inline-flex shrink-0 h-9 w-9"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open curriculum sidebar"
                >
                  <PanelLeftOpen className="h-5 w-5" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden shrink-0 h-9 w-9"
                onClick={() => setSidebarOpen((open) => !open)}
                aria-label="Toggle curriculum sidebar"
              >
                <Menu className="h-5 w-5" />
              </Button>
              <Button variant="ghost" size="sm" asChild className="shrink-0 px-2 sm:px-3">
                <Link to={`/courses/${slug}`} className="gap-1.5">
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Back to Course</span>
                </Link>
              </Button>
              <span className="hidden sm:inline text-border-secondary">|</span>
              <h1 className="font-bold text-sm sm:text-base text-navy-900 truncate">{course.title}</h1>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {currentLesson && (
                <Button
                  size="sm"
                  variant={isCurrentLessonDone ? 'secondary' : 'primary'}
                  onClick={handleManualComplete}
                  isLoading={markingComplete}
                  disabled={isCurrentLessonDone}
                >
                  <CheckCircle className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {isCurrentLessonDone ? 'Completed' : 'Mark Completed'}
                  </span>
                </Button>
              )}
              {!canAccessPaid && (
                <Button size="sm" variant="outline" asChild className="hidden md:inline-flex">
                  <Link to="/pricing">Unlock Full Library</Link>
                </Button>
              )}
            </div>
          </div>

          {/* Video Player Area — centered 16:9 box, strictly clipped */}
          <div
            className="relative z-0 w-full bg-navy-950 flex items-center justify-center shrink-0 overflow-hidden select-none"
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
          >
            <div className="relative w-full aspect-video max-h-[65vh] overflow-hidden">
              {!currentLesson ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center">
                  <Lock className="h-12 w-12 text-primary-400 mb-3" />
                  <h2 className="text-xl font-bold mb-2">Subscription Required</h2>
                  <p className="text-sm text-[#d3e0ec] max-w-md mb-4">
                    Unlock all lessons across every programming track with a single all-access subscription.
                  </p>
                  <Button asChild><Link to="/pricing">View Plans</Link></Button>
                </div>
              ) : (
                <div ref={videoContainerRef} className="absolute inset-0 w-full h-full" />
              )}

              {streamError && currentLesson && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-navy-900/90 p-4">
                  <Card className="max-w-md w-full text-center p-6">
                    <p className="text-navy-900 font-semibold mb-2">Lesson Stream Notice</p>
                    <p className="text-text-muted text-sm mb-4">{streamError}</p>
                    <Button onClick={() => loadLesson(currentLesson)} size="sm">Retry Stream</Button>
                  </Card>
                </div>
              )}
            </div>
          </div>

          {/* Lesson Details, Code, Resources, Quiz & Progress — unified aligned grid */}
          <div className="flex-1 bg-bg-secondary p-4 sm:p-6 lg:p-8 min-w-0">
            <div className="max-w-6xl mx-auto grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
              <div className="min-w-0 space-y-6">
                <div className="bg-bg-card p-5 sm:p-6 rounded-2xl border border-border-primary">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    {currentLesson?.is_preview && <Badge variant="primary" size="sm">Free Preview</Badge>}
                    {isCurrentLessonDone && <Badge variant="success" size="sm">Completed</Badge>}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900 leading-snug break-words">
                    {currentLesson?.title || 'Select a lesson'}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-sm text-text-muted">
                    <span>{currentLesson?.module_title || `Module ${currentLesson?.module?.order ?? 1}`}</span>
                    <span aria-hidden="true">•</span>
                    <span className="tabular-nums font-medium">{formatDuration(effectiveDuration)}</span>
                  </div>
                </div>

                <Card className="p-4 sm:p-6">
                  <Tabs defaultValue="notes" className="w-full">
                    <TabsList className="w-full sm:grid sm:grid-cols-5 sm:max-w-2xl">
                    <TabsTrigger value="notes">Notes</TabsTrigger>
                    <TabsTrigger value="code">Code</TabsTrigger>
                    <TabsTrigger value="resources">Resources</TabsTrigger>
                    <TabsTrigger value="quiz">Quiz {currentLesson?.quiz_id ? '•' : ''}</TabsTrigger>
                    <TabsTrigger value="doubts">
                      Doubts {doubts.length > 0 ? `(${doubts.length})` : ''}
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="notes" className="mt-6">
                    {currentLesson?.notes ? (
                      <div className="whitespace-pre-wrap text-text-secondary leading-relaxed">
                        {currentLesson.notes}
                      </div>
                    ) : (
                      <p className="text-text-muted">No instructor notes attached to this lesson yet.</p>
                    )}
                  </TabsContent>

                  <TabsContent value="code" className="mt-6">
                    {currentLesson?.code_snippets?.length ? (
                      <div className="space-y-4">
                        {currentLesson.code_snippets.map((snippet: any, i: number) => (
                          <div key={i} className="code-block">
                            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#243b53] bg-[#0a1c2e]">
                              <h4 className="font-semibold text-sm text-white min-w-0 truncate">{snippet.title || `Snippet ${i + 1}`}</h4>
                              <Badge variant="primary" size="sm" className="shrink-0">{snippet.language || 'code'}</Badge>
                            </div>
                            <pre><code>{snippet.code}</code></pre>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-text-muted">No code snippets for this lesson.</p>
                    )}
                  </TabsContent>

                  <TabsContent value="resources" className="mt-6">
                    {currentLesson?.resources?.length ? (
                      <div className="space-y-3">
                        {currentLesson.resources.map((resource: any, i: number) => (
                          <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-bg-secondary rounded-xl border border-border-primary">
                            <div className="flex items-center gap-3 min-w-0">
                              <FileText className="h-5 w-5 shrink-0 text-primary-600" />
                              <div className="min-w-0">
                                <p className="font-semibold text-navy-900 truncate">{resource.title}</p>
                                <p className="text-xs text-text-muted">{formatFileSize(resource.file_size || 0)}</p>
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
                    ) : (
                      <p className="text-text-muted">No downloadable resources for this lesson.</p>
                    )}
                  </TabsContent>

                  <TabsContent value="quiz" className="mt-6">
                    {!currentLesson?.quiz_id ? (
                      <div className="text-center py-8 text-text-muted">
                        <HelpCircle className="h-10 w-10 mx-auto mb-2 opacity-50" />
                        <p>No quiz attached to this lesson.</p>
                      </div>
                    ) : !quizData ? (
                      <div className="text-center py-8">
                        <Award className="h-12 w-12 mx-auto text-primary-600 mb-3" />
                        <h3 className="text-lg font-bold text-navy-900 mb-1">
                          {currentLesson.quiz_title || 'Lesson Knowledge Check'}
                        </h3>
                        <p className="text-sm text-text-muted mb-5">
                          Test your understanding of this lesson to reinforce key concepts.
                        </p>
                        <Button onClick={handleStartQuiz} isLoading={quizLoading}>
                          Start Quiz
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-primary pb-4">
                          <div className="min-w-0">
                            <h3 className="font-bold text-navy-900 text-lg">{quizData.title}</h3>
                            <p className="text-xs text-text-muted">Passing Score: {quizData.passing_score}%</p>
                          </div>
                          {quizResult && (
                            <Badge variant={quizResult.passed ? 'success' : 'error'} size="lg" className="shrink-0">
                              Score: {quizResult.score}% ({quizResult.correct}/{quizResult.total})
                            </Badge>
                          )}
                        </div>

                        {quizData.questions?.map((q: any, idx: number) => (
                          <div key={idx} className="p-4 rounded-xl bg-bg-secondary border border-border-primary space-y-3">
                            <p className="font-semibold text-navy-900 text-sm">
                              {idx + 1}. {q.question || q.text}
                            </p>
                            <div className="space-y-2">
                              {(q.options || []).map((opt: string, optIdx: number) => (
                                <label
                                  key={optIdx}
                                  className={cn(
                                    'flex items-center gap-3 p-3 rounded-lg border cursor-pointer text-sm transition-colors bg-white',
                                    quizAnswers[String(idx)] === optIdx
                                      ? 'border-primary-600 bg-teal-50 text-navy-900 font-medium'
                                      : 'border-border-primary text-text-secondary hover:border-primary-400'
                                  )}
                                >
                                  <input
                                    type="radio"
                                    name={`quiz-q-${idx}`}
                                    checked={quizAnswers[String(idx)] === optIdx}
                                    onChange={() => setQuizAnswers((prev) => ({ ...prev, [String(idx)]: optIdx }))}
                                  />
                                  <span>{opt}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}

                        <div className="flex gap-3">
                          <Button onClick={handleSubmitQuiz} isLoading={quizLoading}>
                            Submit Answers
                          </Button>
                          {quizResult && !quizResult.passed && (
                            <Button variant="outline" onClick={handleStartQuiz}>
                              Retry Quiz
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="doubts" className="mt-6 space-y-6">
                    <form onSubmit={handleSubmitDoubt} className="space-y-3">
                      <div>
                        <h3 className="font-bold text-navy-900 text-base flex items-center gap-2">
                          <MessageSquare className="h-4.5 w-4.5 text-primary-600" />
                          Ask a Doubt
                        </h3>
                        <p className="text-xs text-text-muted mt-0.5">
                          Stuck on a concept in this lesson? Send your question and track instructor replies here.
                        </p>
                      </div>
                      <textarea
                        value={doubtText}
                        onChange={(e) => setDoubtText(e.target.value)}
                        rows={3}
                        maxLength={2000}
                        placeholder="Describe your question clearly (include timestamps or code lines if helpful)..."
                        className="w-full rounded-xl bg-bg-secondary border border-border-primary px-4 py-3 text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none resize-y"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-text-muted tabular-nums">
                          {doubtText.length}/2000
                        </span>
                        <Button
                          type="submit"
                          size="sm"
                          isLoading={doubtSubmitting}
                          disabled={!currentLesson || doubtText.trim().length < 5}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Submit Doubt
                        </Button>
                      </div>
                    </form>

                    <div className="space-y-3 border-t border-border-primary pt-5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                        Your Questions for This Lesson
                      </h4>
                      {doubtsLoading ? (
                        <p className="text-sm text-text-muted">Loading your questions...</p>
                      ) : doubts.length === 0 ? (
                        <p className="text-sm text-text-muted">
                          You haven&apos;t asked any doubts on this lesson yet.
                        </p>
                      ) : (
                        doubts.map((item) => (
                          <div
                            key={item.id}
                            className="p-4 rounded-xl bg-bg-secondary border border-border-primary space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="text-sm font-medium text-text-primary whitespace-pre-wrap break-words flex-1 min-w-0">
                                {item.question}
                              </p>
                              <Badge
                                variant={item.status === 'answered' ? 'success' : 'warning'}
                                size="sm"
                                className="shrink-0"
                              >
                                {item.status === 'answered' ? 'Answered' : 'Pending Reply'}
                              </Badge>
                            </div>
                            {item.answer ? (
                              <div className="p-3 rounded-lg bg-primary-50/70 border border-primary-200/70 text-sm text-navy-900 space-y-1">
                                <p className="text-xs font-bold text-primary-700">
                                  {item.answered_by_name || 'Instructor'} replied:
                                </p>
                                <p className="whitespace-pre-wrap break-words">{item.answer}</p>
                              </div>
                            ) : null}
                            <p className="text-[11px] font-mono text-text-muted">
                              Asked {new Date(item.created_at).toLocaleString()}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </TabsContent>
                </Tabs>
              </Card>
            </div>

              {/* Right Progress Sidebar — aligned cleanly on same grid */}
              <div className="space-y-4 min-w-0">
              <Card className="p-4">
                <h3 className="font-bold text-navy-900 mb-3 text-sm">Course Completion</h3>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-text-muted">Overall Progress</span>
                  <span className="font-bold text-navy-900">
                    {totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0}%
                  </span>
                </div>
                <Progress value={totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0} size="lg" />
                <p className="text-xs text-text-muted mt-2">
                  {completedCount} of {totalLessons} lessons completed
                </p>
              </Card>

              <Card className="p-4">
                <h3 className="font-bold text-navy-900 mb-3 text-sm">Session Playback</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-text-muted">Total Length</span>
                    <span className="font-semibold text-navy-900 tabular-nums">{formatDuration(effectiveDuration)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-muted">Watched</span>
                    <span className="font-semibold text-navy-900 tabular-nums">{formatDuration(currentTime)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-muted">Remaining</span>
                    <span className="font-semibold text-navy-900 tabular-nums">
                      {formatDuration(Math.max(0, effectiveDuration - currentTime))}
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <h3 className="font-bold text-navy-900 mb-3 text-sm">Next Up</h3>
                {(() => {
                  const next = currentLesson ? getNextLesson(modules, currentLesson.id) : null
                  if (next) {
                    const nextLocked = !(next.is_accessible ?? (next.is_preview || canAccessPaid))
                    return (
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left h-auto py-3"
                        disabled={nextLocked}
                        onClick={() => loadLesson(next)}
                      >
                        <PlayCircle className="h-5 w-5 flex-shrink-0 text-primary-600" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-xs leading-snug line-clamp-2 break-words">{next.title}</p>
                          <p className="text-[11px] text-text-muted tabular-nums">{formatDurationShort(next.duration_seconds)}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 ml-auto flex-shrink-0" />
                      </Button>
                    )
                  }
                  return <p className="text-text-muted text-xs">You're on the final lesson of this course!</p>
                })()}
              </Card>
            </div>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  )
}

function findLessonById(modules: any[], lessonId: number): Lesson | null {
  for (const module of modules) {
    const lesson = module.lessons?.find((l: any) => l.id === lessonId)
    if (lesson) return { ...lesson, module_title: module.title, module: { id: module.id, title: module.title, order: module.order } }
  }
  return null
}

function getNextLesson(modules: any[], currentLessonId: number): Lesson | null {
  let found = false
  for (const module of modules) {
    for (const lesson of module.lessons || []) {
      if (found && lesson.is_published) return lesson
      if (lesson.id === currentLessonId) found = true
    }
  }
  return null
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
