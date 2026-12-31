import React, { useState } from 'react'
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle,
  Clock,
  Lock,
  PlayCircle,
  Sparkles,
  Trophy,
} from 'lucide-react-native'
import { AppBadge, AppButton, AppCard, EmptyState, ProgressBar } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api, normalizeList } from '../../services/api'
import { useAuthStore, useUIStore } from '../../store'
import { resolveMediaUrl } from '../../constants/config'
import { formatDurationShort } from '../../constants/theme'
import type { Course, CourseEnrollment, Module } from '../../types'

export default function CourseDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { colors } = useTheme()
  const { isAuthenticated, hasActiveSubscription } = useAuthStore()
  const showToast = useUIStore((s) => s.showToast)
  const [enrolling, setEnrolling] = useState(false)

  const courseQuery = useQuery({
    queryKey: ['mobile', 'course', slug],
    queryFn: () => api.getCourse(slug!),
    enabled: !!slug,
  })
  const curriculumQuery = useQuery({
    queryKey: ['mobile', 'curriculum', slug],
    queryFn: () => api.getCourseCurriculum(slug!),
    enabled: !!slug,
  })
  const enrollmentsQuery = useQuery({
    queryKey: ['mobile', 'enrollments'],
    queryFn: () => api.getMyEnrollments(),
    enabled: isAuthenticated,
  })

  const course: Course | null = courseQuery.data?.data ?? (courseQuery.data?.id ? courseQuery.data : null)
  const modules = normalizeList<Module>(curriculumQuery.data?.data ?? course?.modules ?? [])
  const enrollments = normalizeList<CourseEnrollment>(enrollmentsQuery.data)
  const enrollment = enrollments.find((e) => e.course?.slug === slug)
  const enrolled = Boolean(enrollment || course?.is_enrolled)
  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0) || course?.lesson_count || 0
  const firstPreview = modules.flatMap((m) => m.lessons || []).find((l) => l.is_preview)

  const handleEnroll = async () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login')
      return
    }
    setEnrolling(true)
    try {
      await api.enrollInCourse(slug!)
      queryClient.invalidateQueries({ queryKey: ['mobile', 'enrollments'] })
      queryClient.invalidateQueries({ queryKey: ['mobile', 'course', slug] })
      showToast('Enrolled in course!', 'success')
    } catch (err) {
      showToast(api.extractError(err, 'Could not enroll in course'), 'error')
    } finally {
      setEnrolling(false)
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.topBar, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn} accessibilityLabel="Go back">
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15, flex: 1 }} numberOfLines={1}>
          {course?.title || 'Course Details'}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={courseQuery.isRefetching || curriculumQuery.isRefetching}
            onRefresh={() => {
              courseQuery.refetch()
              curriculumQuery.refetch()
            }}
            tintColor={colors.primary}
          />
        }
      >
        {courseQuery.isLoading ? (
          <AppCard>
            <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
              Loading course...
            </Text>
          </AppCard>
        ) : !course ? (
          <EmptyState
            icon={<BookOpen size={28} color={colors.textMuted} />}
            title="Course not found"
            action={<AppButton title="Browse Courses" onPress={() => router.replace('/(tabs)/catalog')} />}
          />
        ) : (
          <>
            <View style={[styles.thumb, { backgroundColor: colors.bgTertiary }]}>
              {resolveMediaUrl(course.thumbnail_url) ? (
                <Image source={{ uri: resolveMediaUrl(course.thumbnail_url)! }} style={styles.thumbImg} resizeMode="cover" />
              ) : (
                <PlayCircle size={44} color={colors.textMuted} />
              )}
            </View>

            <View style={styles.badgeRow}>
              <AppBadge label={course.language} tone="primary" />
              <AppBadge label={course.level} tone="neutral" />
              {enrolled ? <AppBadge label="Enrolled" tone="success" /> : null}
            </View>

            <Text style={[styles.title, { color: colors.text }]}>{course.title}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 14.5, lineHeight: 21 }}>
              {course.short_description || course.description}
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <BookOpen size={15} color={colors.primary} />
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>{totalLessons} lessons</Text>
              </View>
              <View style={styles.metaItem}>
                <Clock size={15} color={colors.primary} />
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                  {course.duration_display || formatDurationShort(course.total_duration_seconds || 0)}
                </Text>
              </View>
              <View style={styles.metaItem}>
                <Trophy size={15} color={colors.primary} />
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>Certificate</Text>
              </View>
            </View>

            {/* Primary CTA */}
            <AppCard style={{ gap: 12 }}>
              {hasActiveSubscription ? (
                enrolled ? (
                  <>
                    <AppButton
                      title="Continue Learning"
                      size="lg"
                      icon={<PlayCircle size={19} color={colors.white} />}
                      onPress={() => router.push({ pathname: '/courses/learn', params: { slug: course.slug } })}
                      fullWidth
                    />
                    <View style={{ gap: 6 }}>
                      <View style={styles.rowBetween}>
                        <Text style={{ color: colors.textMuted, fontSize: 13 }}>Progress</Text>
                        <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
                          {enrollment?.completion_percentage ?? course.progress_percentage ?? 0}%
                        </Text>
                      </View>
                      <ProgressBar value={enrollment?.completion_percentage ?? course.progress_percentage ?? 0} />
                    </View>
                  </>
                ) : (
                  <AppButton
                    title="Enroll & Start Course"
                    size="lg"
                    loading={enrolling}
                    onPress={handleEnroll}
                    fullWidth
                  />
                )
              ) : (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Sparkles size={17} color={colors.primary} />
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14.5 }}>
                      All-Access Membership Required
                    </Text>
                  </View>
                  <AppButton
                    title="View Plans & Unlock"
                    size="lg"
                    onPress={() => router.push('/pricing')}
                    fullWidth
                  />
                  {firstPreview ? (
                    <AppButton
                      title="Watch Free Preview"
                      variant="outline"
                      icon={<PlayCircle size={17} color={colors.primary} />}
                      onPress={() => {
                        if (!isAuthenticated) {
                          router.push('/(auth)/login')
                        } else {
                          router.push({
                            pathname: '/courses/learn',
                            params: { slug: course.slug, lessonId: String(firstPreview.id) },
                          })
                        }
                      }}
                      fullWidth
                    />
                  ) : null}
                </>
              )}
            </AppCard>

            {/* Curriculum */}
            <View style={{ gap: 12 }}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Curriculum</Text>
              {modules.length === 0 ? (
                <AppCard>
                  <Text style={{ color: colors.textMuted, textAlign: 'center' }}>
                    Curriculum modules are being prepared.
                  </Text>
                </AppCard>
              ) : (
                modules.map((mod, idx) => (
                  <AppCard key={mod.id} style={{ padding: 0, overflow: 'hidden' }}>
                    <View style={[styles.moduleHeader, { backgroundColor: colors.bgSecondary, borderBottomColor: colors.border }]}>
                      <Text style={{ color: colors.primary, fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase' }}>
                        Module {idx + 1}
                      </Text>
                      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 2 }}>
                        {mod.title}
                      </Text>
                    </View>
                    {mod.lessons?.map((lesson) => {
                      const canWatch = lesson.is_accessible ?? (lesson.is_preview || hasActiveSubscription)
                      const done = lesson.progress?.completed
                      return (
                        <Pressable
                          key={lesson.id}
                          onPress={() => {
                            if (!canWatch) {
                              router.push('/pricing')
                              return
                            }
                            if (!isAuthenticated) {
                              router.push('/(auth)/login')
                              return
                            }
                            router.push({
                              pathname: '/courses/learn',
                              params: { slug: course.slug, lessonId: String(lesson.id) },
                            })
                          }}
                          style={[styles.lessonRow, { borderTopColor: colors.border }]}
                        >
                          {done ? (
                            <CheckCircle size={19} color={colors.success} />
                          ) : canWatch ? (
                            <PlayCircle size={19} color={colors.primary} />
                          ) : (
                            <Lock size={19} color={colors.textMuted} />
                          )}
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: canWatch ? colors.text : colors.textMuted, fontSize: 14, fontWeight: '600' }}>
                              {lesson.title}
                            </Text>
                            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                              {formatDurationShort(lesson.duration_seconds || 0)}
                              {lesson.is_preview ? ' · Free Preview' : ''}
                            </Text>
                          </View>
                        </Pressable>
                      )
                    })}
                  </AppCard>
                ))
              )}
            </View>
          </>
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
    height: 54,
    borderBottomWidth: 1,
  },
  backBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  thumb: { aspectRatio: 16 / 9, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumbImg: { width: '100%', height: '100%' },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.3 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 19, fontWeight: '800' },
  moduleHeader: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
})
