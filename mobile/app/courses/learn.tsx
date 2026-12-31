import React, { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useVideoPlayer, VideoView } from 'expo-video'
import * as ScreenCapture from 'expo-screen-capture'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CheckCircle,
  Lock,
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
  initialPosition,
  watermarkLabel,
  onComplete,
  onCaptureDetected,
}: {
  url: string
  lessonId: number
  speed: number
  initialPosition: number
  watermarkLabel: string
  onComplete: () => void
  onCaptureDetected: () => void
}) {
  const lastHeartbeatRef = useRef<number>(0)
  const finishedRef = useRef(false)
  const didSeekRef = useRef(false)

  const player = useVideoPlayer(url, (instance) => {
    instance.loop = false
    instance.timeUpdateEventInterval = 5
    instance.playbackRate = speed
  })

  useEffect(() => {
    try {
      player.playbackRate = speed
    } catch {}
  }, [player, speed])

  useEffect(() => {
    finishedRef.current = false
    didSeekRef.current = false
    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay' && !didSeekRef.current && initialPosition > 5) {
        didSeekRef.current = true
        try {
          player.currentTime = initialPosition
        } catch {}
      }
    })
    const timeSub = player.addListener('timeUpdate', ({ currentTime }) => {
      const now = Date.now()
      if (player.playing && now - lastHeartbeatRef.current > 15000) {
        lastHeartbeatRef.current = now
        api
          .sendPlaybackHeartbeat({
            lesson_id: lessonId,
            position_seconds: Math.floor(currentTime || 0),
            duration_seconds: player.duration ? Math.floor(player.duration) : undefined,
            watch_time_delta: 15,
          })
          .catch(() => {})
      }
    })
    const endSub = player.addListener('playToEnd', () => {
      if (!finishedRef.current) {
        finishedRef.current = true
        onComplete()
      }
    })
    const captureSub = ScreenCapture.addScreenshotListener(() => {
      try {
        player.pause()
      } catch {}
      onCaptureDetected()
    })
    return () => {
      statusSub.remove()
      timeSub.remove()
      endSub.remove()
      captureSub.remove()
    }
  }, [initialPosition, lessonId, onCaptureDetected, onComplete, player])

  return (
    <View style={styles.video}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="contain"
        nativeControls
        allowsPictureInPicture={false}
      />
      <DynamicWatermark label={watermarkLabel} />
    </View>
  )
}

export default function CoursePlayerScreen() {
  const { slug, lessonId } = useLocalSearchParams<{ slug: string; lessonId?: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { colors } = useTheme()
  const { user, hasActiveSubscription } = useAuthStore()
  const showToast = useUIStore((s) => s.showToast)
  const watermarkLabel = user ? `${user.email} · #${user.id}` : 'MadhuTechSkills'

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
  const [completing, setCompleting] = useState(false)
  const [completedIds, setCompletedIds] = useState<Set<number>>(new Set())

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

  const handleComplete = async () => {
    if (!currentLesson) return
    setCompleting(true)
    try {
      await api.markLessonComplete(currentLesson.id)
      setCompletedIds((prev) => new Set([...prev, currentLesson.id]))
      queryClient.invalidateQueries({ queryKey: ['mobile', 'enrollments'] })
      queryClient.invalidateQueries({ queryKey: ['mobile', 'progress'] })
      queryClient.invalidateQueries({ queryKey: ['mobile', 'continue'] })
      showToast('Lesson marked complete!', 'success')
    } catch (err) {
      showToast(api.extractError(err, 'Could not update progress'), 'error')
    } finally {
      setCompleting(false)
    }
  }

  const isDone = currentLesson ? completedIds.has(currentLesson.id) : false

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
            initialPosition={currentLesson.progress?.last_position_seconds || 0}
            watermarkLabel={watermarkLabel}
            onComplete={handleComplete}
            onCaptureDetected={() =>
              showToast('Screenshots and screen recording are disabled during lesson playback.', 'error')
            }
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
        {currentLesson ? (
          <AppButton
            title={isDone ? 'Completed' : 'Mark Done'}
            variant={isDone ? 'outline' : 'primary'}
            size="sm"
            loading={completing}
            icon={<CheckCircle size={15} color={isDone ? colors.success : colors.white} />}
            onPress={handleComplete}
          />
        ) : null}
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
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(10, 28, 46, 0.22)',
  },
  watermarkText: {
    color: 'rgba(255, 255, 255, 0.36)',
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.3,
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
