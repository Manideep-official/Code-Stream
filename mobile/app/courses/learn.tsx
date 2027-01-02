import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useVideoPlayer, VideoView } from 'expo-video'
import * as ScreenCapture from 'expo-screen-capture'
import * as ScreenOrientation from 'expo-screen-orientation'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CheckCircle,
  Lock,
  Maximize2,
  Minimize2,
  PlayCircle,
} from 'lucide-react-native'
import { AppBadge, AppButton, AppCard } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api, normalizeList } from '../../services/api'
import { useAuthStore, useUIStore } from '../../store'
import { resolveMediaUrl } from '../../constants/config'
import { formatDurationShort } from '../../constants/theme'
import type { Lesson, Module } from '../../types'

const SPEEDS = [0.75, 1, 1.25, 1.5, 2]

const WATERMARK_POSITIONS = [
  { top: '12%', left: '8%' },
  { top: '18%', right: '8%' },
  { top: '44%', left: '22%' },
  { bottom: '22%', left: '10%' },
  { bottom: '20%', right: '10%' },
] as const

function DynamicWatermark({ label }: { label: string }) {
  const [posIdx, setPosIdx] = useState(0)
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  )

  useEffect(() => {
    const timer = setInterval(() => {
      setPosIdx((i) => (i + 1) % WATERMARK_POSITIONS.length)
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
    }, 8000)
    return () => clearInterval(timer)
  }, [])

  return (
    <View pointerEvents="none" style={[styles.watermarkWrap, WATERMARK_POSITIONS[posIdx]]}>
      <Text style={styles.watermarkText}>
        {label} · {clock}
      </Text>
    </View>
  )
}

function BunnyVideoPlayer({
  url,
  lessonId,
  speed,
  initialMaxWatched,
  isCompleted,
  watermarkLabel,
  isFullscreen,
  onExitFullscreen,
  onProgressUpdate,
  onAutoCompleted,
  onCaptureDetected,
  onSeekBlocked,
}: {
  url: string
  lessonId: number
  speed: number
  initialMaxWatched: number
  isCompleted: boolean
  watermarkLabel: string
  isFullscreen: boolean
  onExitFullscreen: () => void
  onProgressUpdate: (pct: number) => void
  onAutoCompleted: () => void
  onCaptureDetected: () => void
  onSeekBlocked: () => void
}) {
  const lastHeartbeatAtRef = useRef<number>(Date.now())
  const maxWatchedRef = useRef<number>(isCompleted ? Number.POSITIVE_INFINITY : Math.max(0, initialMaxWatched))
  const lastTimeRef = useRef<number>(0)
  const pendingDeltaRef = useRef<number>(0)
  const lastSeekToastRef = useRef<number>(0)
  const completedRef = useRef<boolean>(isCompleted)
  const didSeekRef = useRef(false)

  const player = useVideoPlayer(url, (instance) => {
    instance.loop = false
    instance.timeUpdateEventInterval = 0.5
    instance.playbackRate = speed
  })

  useEffect(() => {
    completedRef.current = isCompleted
    if (isCompleted) maxWatchedRef.current = Number.POSITIVE_INFINITY
  }, [isCompleted])

  useEffect(() => {
    try {
      player.playbackRate = speed
    } catch {}
  }, [player, speed])

  useEffect(() => {
    didSeekRef.current = false
    lastTimeRef.current = 0
    pendingDeltaRef.current = 0
    lastHeartbeatAtRef.current = Date.now()

    const flush = async (force = false) => {
      const delta = Math.round(pendingDeltaRef.current)
      if (!force && delta <= 0) return
      pendingDeltaRef.current = 0
      const position = Math.floor(player.currentTime || 0)
      const duration = player.duration ? Math.floor(player.duration) : undefined
      try {
        const res = await api.sendPlaybackHeartbeat({
          lesson_id: lessonId,
          position_seconds: position,
          duration_seconds: duration,
          watch_time_delta: delta,
        })
        const data = res?.data
        if (typeof data?.completion_percentage === 'number') {
          onProgressUpdate(data.completion_percentage)
        }
        if (data?.completed && !completedRef.current) {
          completedRef.current = true
          maxWatchedRef.current = Number.POSITIVE_INFINITY
          onAutoCompleted()
        }
      } catch {
        pendingDeltaRef.current += delta
      }
    }

    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay' && !didSeekRef.current && initialMaxWatched > 5 && !isCompleted) {
        didSeekRef.current = true
        lastTimeRef.current = initialMaxWatched
        try {
          player.currentTime = initialMaxWatched
        } catch {}
      }
    })
    const playingSub = player.addListener('playingChange', ({ isPlaying }) => {
      if (!isPlaying) {
        void flush(true)
      } else {
        lastTimeRef.current = player.currentTime || 0
        lastHeartbeatAtRef.current = Date.now()
      }
    })
    const timeSub = player.addListener('timeUpdate', ({ currentTime }) => {
      const cur = Number(currentTime) || 0
      if (!completedRef.current && cur > maxWatchedRef.current + 3) {
        try {
          player.currentTime = maxWatchedRef.current
        } catch {}
        lastTimeRef.current = maxWatchedRef.current
        const now = Date.now()
        if (now - lastSeekToastRef.current > 3000) {
          lastSeekToastRef.current = now
          onSeekBlocked()
        }
        return
      }
      const dt = cur - lastTimeRef.current
      if (player.playing && dt > 0 && dt <= 2.5) {
        pendingDeltaRef.current += dt
        if (cur > maxWatchedRef.current) {
          maxWatchedRef.current = cur
        }
      }
      lastTimeRef.current = cur

      const dur = Number(player.duration) || 0
      if (dur > 0 && !completedRef.current) {
        const pct = Math.min(99, Math.round((Math.min(maxWatchedRef.current, dur) / dur) * 100))
        onProgressUpdate(pct)
      }

      const now = Date.now()
      if (player.playing && now - lastHeartbeatAtRef.current >= 10000) {
        lastHeartbeatAtRef.current = now
        void flush(false)
      }
    })
    const endSub = player.addListener('playToEnd', () => {
      void (async () => {
        await flush(true)
        if (completedRef.current) return
        try {
          await api.markLessonComplete(lessonId)
          completedRef.current = true
          maxWatchedRef.current = Number.POSITIVE_INFINITY
          onAutoCompleted()
        } catch {
          onSeekBlocked()
        }
      })()
    })
    const captureSub = ScreenCapture.addScreenshotListener(() => {
      try {
        player.pause()
      } catch {}
      onCaptureDetected()
    })
    return () => {
      void flush(true)
      statusSub.remove()
      playingSub.remove()
      timeSub.remove()
      endSub.remove()
      captureSub.remove()
    }
  }, [initialMaxWatched, isCompleted, lessonId, onAutoCompleted, onCaptureDetected, onProgressUpdate, onSeekBlocked, player])

  const videoSurface = (
    <VideoView
      player={player}
      style={styles.video}
      contentFit="contain"
      nativeControls
      surfaceType={Platform.OS === 'android' ? 'textureView' : undefined}
      fullscreenOptions={{ enable: false, orientation: 'landscape' }}
      allowsPictureInPicture={false}
    />
  )

  return (
    <>
      <View style={styles.video}>
        {!isFullscreen ? (
          <>
            {videoSurface}
            <DynamicWatermark label={watermarkLabel} />
          </>
        ) : (
          <View style={styles.fullscreenPlaceholder}>
            <Text style={styles.fullscreenPlaceholderText}>Playing in fullscreen</Text>
          </View>
        )}
      </View>

      <Modal
        visible={isFullscreen}
        animationType="fade"
        statusBarTranslucent
        supportedOrientations={['landscape', 'landscape-left', 'landscape-right']}
        onRequestClose={onExitFullscreen}
      >
        <StatusBar hidden={isFullscreen} />
        <View style={styles.fullscreenContainer}>
          {videoSurface}
          <DynamicWatermark label={watermarkLabel} />
          <Pressable
            onPress={onExitFullscreen}
            hitSlop={12}
            style={styles.exitFullscreenBtn}
            accessibilityLabel="Exit fullscreen"
          >
            <Minimize2 size={20} color="#ffffff" />
          </Pressable>
        </View>
      </Modal>
    </>
  )
}

export default function CoursePlayerScreen() {
  const { slug, lessonId } = useLocalSearchParams<{ slug: string; lessonId?: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { colors } = useTheme()
  const { user, hasActiveSubscription } = useAuthStore()
  const showToast = useUIStore((s) => s.showToast)
  const watermarkLabel = user?.email || 'MadhuTechSkills'

  // Block screenshots & screen recording on Android (FLAG_SECURE) and blur app switcher on iOS
  useEffect(() => {
    ScreenCapture.preventScreenCaptureAsync('mts-video-player').catch(() => {})
    ScreenCapture.enableAppSwitcherProtectionAsync(18).catch(() => {})
    return () => {
      ScreenCapture.allowScreenCaptureAsync('mts-video-player').catch(() => {})
      ScreenCapture.disableAppSwitcherProtectionAsync().catch(() => {})
    }
  }, [])

  const [modules, setModules] = useState<Module[]>([])
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null)
  const [streamUrl, setStreamUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [streamError, setStreamError] = useState<string | null>(null)
  const [tab, setTab] = useState<'lessons' | 'notes' | 'code'>('lessons')
  const [speed, setSpeed] = useState(1)
  const [completedIds, setCompletedIds] = useState<Set<number>>(new Set())
  const [watchPct, setWatchPct] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const enterFullscreen = useCallback(async () => {
    setIsFullscreen(true)
    try {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE)
    } catch {}
  }, [])

  const exitFullscreen = useCallback(async () => {
    setIsFullscreen(false)
    try {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
    } catch {}
  }, [])

  useEffect(() => {
    return () => {
      ScreenOrientation.unlockAsync().catch(() => {})
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!slug) return
      setLoading(true)
      try {
        const res = await api.getCourseCurriculum(slug)
        if (cancelled) return
        const mods = normalizeList<Module>(res?.data ?? res)
        setModules(mods)
        const all = mods.flatMap((m) => m.lessons || [])
        const done = new Set<number>()
        all.forEach((l) => {
          if (l.progress?.completed) done.add(l.id)
        })
        setCompletedIds(done)
        const initial =
          (lessonId ? all.find((l) => String(l.id) === String(lessonId)) : null) || all[0] || null
        setCurrentLesson(initial)
      } catch (err) {
        showToast(api.extractError(err, 'Failed to load course'), 'error')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
      api.releaseStreamSlot()
    }
  }, [slug, lessonId])

  useEffect(() => {
    let cancelled = false
    const fetchUrl = async () => {
      if (!currentLesson) return
      setStreamUrl(null)
      setStreamError(null)
      try {
        const res = await api.getStreamUrl(currentLesson.id)
        if (cancelled) return
        const rawUrl =
          res?.data?.stream_url ||
          res?.data?.signed_url ||
          res?.data?.hls_url ||
          res?.stream_url ||
          res?.signed_url ||
          null
        const url = resolveMediaUrl(rawUrl)
        if (url) {
          setStreamUrl(url)
        } else {
          setStreamError('Video stream is not available yet for this lesson.')
        }
      } catch (err) {
        if (!cancelled) {
          setStreamError(api.extractError(err, 'Subscription required to stream this lesson.'))
        }
      }
    }
    fetchUrl()
    return () => {
      cancelled = true
    }
  }, [currentLesson?.id])

  const handleAutoCompleted = useCallback(() => {
    if (!currentLesson) return
    setCompletedIds((prev) => new Set([...prev, currentLesson.id]))
    setWatchPct(100)
    queryClient.invalidateQueries({ queryKey: ['mobile', 'enrollments'] })
    queryClient.invalidateQueries({ queryKey: ['mobile', 'progress'] })
    queryClient.invalidateQueries({ queryKey: ['mobile', 'continue'] })
    showToast('Lesson completed!', 'success')
  }, [currentLesson, queryClient, showToast])

  useEffect(() => {
    if (!currentLesson) return
    setWatchPct(
      completedIds.has(currentLesson.id)
        ? 100
        : Math.max(0, Math.min(99, Number(currentLesson.progress?.completion_percentage) || 0))
    )
  }, [currentLesson?.id])

  const handleSeekBlocked = useCallback(() => {
    showToast('Please watch the lesson without skipping ahead.', 'info')
  }, [showToast])

  const handleCaptureDetected = useCallback(() => {
    showToast('Screenshots and screen recording are disabled during lesson playback.', 'error')
  }, [showToast])

  const isDone = currentLesson ? completedIds.has(currentLesson.id) : false
  const initialMaxWatched =
    currentLesson && !isDone && (currentLesson.duration_seconds || 0) > 0
      ? Math.floor(((Number(currentLesson.progress?.completion_percentage) || 0) / 100) * (currentLesson.duration_seconds || 0))
      : 0

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Top Bar */}
      <View style={[styles.topBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn} accessibilityLabel="Close player">
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14.5, flex: 1 }} numberOfLines={1}>
          {currentLesson?.title || 'Lesson Player'}
        </Text>
      </View>

      {/* Video Player */}
      <View style={styles.playerBox}>
        {loading ? (
          <ActivityIndicator color={colors.primary} size="large" />
        ) : streamError ? (
          <View style={styles.streamError}>
            <Lock size={28} color="#9fb3c8" />
            <Text style={{ color: '#f0f4f8', textAlign: 'center', fontSize: 14, marginTop: 8 }}>
              {streamError}
            </Text>
            {!hasActiveSubscription ? (
              <AppButton
                title="View Plans"
                size="sm"
                onPress={() => router.push('/pricing')}
                style={{ marginTop: 12 }}
              />
            ) : null}
          </View>
        ) : streamUrl && currentLesson ? (
          <BunnyVideoPlayer
            key={`${currentLesson.id}-${streamUrl}`}
            url={streamUrl}
            lessonId={currentLesson.id}
            speed={speed}
            initialMaxWatched={initialMaxWatched}
            isCompleted={isDone}
            watermarkLabel={watermarkLabel}
            isFullscreen={isFullscreen}
            onExitFullscreen={exitFullscreen}
            onProgressUpdate={setWatchPct}
            onAutoCompleted={handleAutoCompleted}
            onCaptureDetected={handleCaptureDetected}
            onSeekBlocked={handleSeekBlocked}
          />
        ) : (
          <ActivityIndicator color={colors.primary} size="large" />
        )}
      </View>

      {/* Controls Strip */}
      <View style={[styles.controlsBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
          {SPEEDS.map((s) => (
            <Pressable
              key={s}
              onPress={() => setSpeed(s)}
              style={[
                styles.speedChip,
                {
                  backgroundColor: speed === s ? colors.primarySoft : colors.bgSecondary,
                  borderColor: speed === s ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={{ color: speed === s ? colors.primaryDark : colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
                {s}x
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {streamUrl ? (
            <Pressable
              onPress={enterFullscreen}
              hitSlop={8}
              style={[
                styles.speedChip,
                { backgroundColor: colors.bgSecondary, borderColor: colors.border, paddingHorizontal: 9 },
              ]}
              accessibilityLabel="Enter landscape fullscreen"
            >
              <Maximize2 size={15} color={colors.text} />
            </Pressable>
          ) : null}
          {currentLesson ? (
            isDone ? (
              <AppBadge label="Completed" tone="success" />
            ) : (
              <AppBadge label={`${watchPct}% watched`} tone="primary" />
            )
          ) : null}
        </View>
      </View>

      {/* Tabs */}
      <View style={[styles.tabRow, { backgroundColor: colors.bgSecondary, borderBottomColor: colors.border }]}>
        {(['lessons', 'notes', 'code'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[
              styles.tabBtn,
              tab === t && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
            ]}
          >
            <Text
              style={{
                color: tab === t ? colors.primary : colors.textMuted,
                fontWeight: '700',
                fontSize: 13.5,
                textTransform: 'capitalize',
              }}
            >
              {t}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {tab === 'lessons' ? (
          modules.map((mod, idx) => (
            <AppCard key={mod.id} style={{ padding: 0, overflow: 'hidden' }}>
              <View style={[styles.modHead, { backgroundColor: colors.bgSecondary, borderBottomColor: colors.border }]}>
                <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>MODULE {idx + 1}</Text>
                <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '700' }}>{mod.title}</Text>
              </View>
              {mod.lessons?.map((lesson) => {
                const active = currentLesson?.id === lesson.id
                const done = completedIds.has(lesson.id)
                return (
                  <Pressable
                    key={lesson.id}
                    onPress={() => setCurrentLesson(lesson)}
                    style={[
                      styles.lessonRow,
                      { borderTopColor: colors.border },
                      active && { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    {done ? (
                      <CheckCircle size={18} color={colors.success} />
                    ) : (
                      <PlayCircle size={18} color={active ? colors.primaryDark : colors.primary} />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: active ? '800' : '600', fontSize: 13.5 }}>
                        {lesson.title}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                        {formatDurationShort(lesson.duration_seconds || 0)}
                      </Text>
                    </View>
                    {lesson.is_preview ? <AppBadge label="Free" tone="primary" /> : null}
                  </Pressable>
                )
              })}
            </AppCard>
          ))
        ) : tab === 'notes' ? (
          <AppCard>
            <Text style={{ color: colors.textSecondary, fontSize: 14.5, lineHeight: 22 }}>
              {currentLesson?.notes || 'No instructor notes attached to this lesson yet.'}
            </Text>
          </AppCard>
        ) : currentLesson?.code_snippets?.length ? (
          currentLesson.code_snippets.map((snip, i) => (
            <AppCard key={i} style={{ backgroundColor: '#0a1c2e', borderColor: '#243b53', gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#f0f4f8', fontWeight: '700', fontSize: 13.5 }}>
                  {snip.title || `Snippet ${i + 1}`}
                </Text>
                <AppBadge label={snip.language || 'code'} tone="primary" />
              </View>
              <ScrollView horizontal>
                <Text style={{ color: '#d9f7f2', fontFamily: 'Courier', fontSize: 12.5, lineHeight: 19 }}>
                  {snip.code}
                </Text>
              </ScrollView>
            </AppCard>
          ))
        ) : (
          <AppCard>
            <Text style={{ color: colors.textMuted }}>No code snippets for this lesson.</Text>
          </AppCard>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 50,
    borderBottomWidth: 1,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  playerBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#0a1c2e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: { width: '100%', height: '100%' },
  watermarkWrap: {
    position: 'absolute',
    zIndex: 20,
    elevation: 20,
  },
  watermarkText: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 9,
    fontWeight: '500',
    letterSpacing: 0.2,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  fullscreenPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
  },
  fullscreenPlaceholderText: {
    color: '#9fb3c8',
    fontSize: 12,
  },
  fullscreenContainer: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exitFullscreenBtn: {
    position: 'absolute',
    top: 18,
    right: 22,
    zIndex: 30,
    elevation: 30,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  streamError: { padding: 20, alignItems: 'center' },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  speedChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  tabRow: { flexDirection: 'row', borderBottomWidth: 1 },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  body: { padding: 16, gap: 12, paddingBottom: 36 },
  modHead: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1 },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
})
