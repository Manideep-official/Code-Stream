import React from 'react'
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { Award, BookOpen, CheckCircle, Clock, PlayCircle, User } from 'lucide-react-native'
import { AppBadge, AppButton, AppCard, EmptyState, ProgressBar } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api, normalizeList } from '../../services/api'
import { useAuthStore } from '../../store'
import { resolveMediaUrl } from '../../constants/config'
import { formatDurationShort } from '../../constants/theme'
import type { Certificate, CourseEnrollment, LessonProgress } from '../../types'

export default function DashboardScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { width } = useWindowDimensions()
  const isTablet = width >= 768
  const { user, isAuthenticated } = useAuthStore()

  const enrollmentsQuery = useQuery({
    queryKey: ['mobile', 'enrollments'],
    queryFn: () => api.getMyEnrollments(),
    enabled: isAuthenticated,
  })
  const continueQuery = useQuery({
    queryKey: ['mobile', 'continue'],
    queryFn: () => api.getContinueWatching(),
    enabled: isAuthenticated,
  })
  const progressQuery = useQuery({
    queryKey: ['mobile', 'progress'],
    queryFn: () => api.getAllProgress(),
    enabled: isAuthenticated,
  })
  const certsQuery = useQuery({
    queryKey: ['mobile', 'certificates'],
    queryFn: () => api.getCertificates(),
    enabled: isAuthenticated,
  })

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
          <EmptyState
            icon={<User size={28} color={colors.primary} />}
            title="Sign in to track your learning"
            subtitle="Resume videos across devices, track your watch time, and view earned certificates."
            action={
              <AppButton title="Sign In" size="lg" onPress={() => router.push('/(auth)/login')} />
            }
          />
        </View>
      </SafeAreaView>
    )
  }

  const enrollments = normalizeList<CourseEnrollment>(enrollmentsQuery.data)
  const continueItems = normalizeList<LessonProgress>(continueQuery.data)
  const allProgress = normalizeList<LessonProgress>(progressQuery.data)
  const certificates = normalizeList<Certificate>(certsQuery.data)

  const activeSlugs = new Set(
    allProgress
      .filter((p) => !p.completed && ((p.watch_time_seconds || 0) > 0 || (p.last_position_seconds || 0) > 0))
      .map((p) => p.course_slug)
      .filter(Boolean)
  )

  const inProgress = enrollments.filter(
    (e) =>
      (e.completion_percentage > 0 && e.completion_percentage < 100) ||
      (e.completion_percentage === 0 && activeSlugs.has(e.course?.slug))
  )
  const completedCount = enrollments.filter((e) => e.completion_percentage === 100).length
  const totalWatchSeconds = allProgress.reduce((acc, p) => acc + (Number(p.watch_time_seconds) || 0), 0)
  const watchLabel = totalWatchSeconds > 0 ? formatDurationShort(totalWatchSeconds) : '0m'

  const refreshing =
    enrollmentsQuery.isRefetching || continueQuery.isRefetching || progressQuery.isRefetching
  const onRefresh = () => {
    enrollmentsQuery.refetch()
    continueQuery.refetch()
    progressQuery.refetch()
    certsQuery.refetch()
  }

  const initials = (user?.full_name || user?.email || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

  const stats = [
    { label: 'In Progress', value: String(inProgress.length), icon: BookOpen, color: colors.primary },
    { label: 'Completed', value: String(completedCount), icon: CheckCircle, color: colors.success },
    { label: 'Certificates', value: String(certificates.length), icon: Award, color: colors.warning },
    { label: 'Watched', value: watchLabel, icon: Clock, color: colors.text },
  ]

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.scroll, isTablet && { maxWidth: 1024, width: '100%', alignSelf: 'center' }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]}>
              Welcome back, {user?.first_name || 'Learner'}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 13.5, marginTop: 2 }}>
              Continue your learning journey
            </Text>
          </View>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={{ color: colors.white, fontWeight: '800', fontSize: 15 }}>{initials}</Text>
          </View>
        </View>

        {/* Stats 2x2 or 4x1 */}
        <View style={styles.statsGrid}>
          {stats.map((s) => (
            <AppCard key={s.label} style={[styles.statCard, { width: isTablet ? '23.5%' : '48%' }]}>
              <s.icon size={20} color={s.color} />
              <Text style={[styles.statValue, { color: colors.text }]}>{s.value}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>{s.label}</Text>
            </AppCard>
          ))}
        </View>

        {/* Continue Watching */}
        {continueItems.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Continue Watching</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              {continueItems.slice(0, 6).map((p) => {
                const lessonId = typeof p.lesson === 'number' ? p.lesson : p.lesson?.id
                return (
                  <Pressable
                    key={p.id}
                    onPress={() =>
                      router.push({
                        pathname: '/courses/learn',
                        params: { slug: p.course_slug || '', lessonId: String(lessonId || '') },
                      })
                    }
                    style={{ width: 250 }}
                  >
                    <AppCard style={{ padding: 10, gap: 8 }}>
                      <View style={[styles.thumb, { backgroundColor: colors.bgTertiary }]}>
                        {resolveMediaUrl(p.lesson_poster_url) ? (
                          <Image source={{ uri: resolveMediaUrl(p.lesson_poster_url)! }} style={{ width: '100%', height: '100%' }} />
                        ) : (
                          <PlayCircle size={30} color={colors.textMuted} />
                        )}
                      </View>
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>
                        {p.lesson_title || 'Continue Lesson'}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 12 }} numberOfLines={1}>
                        {p.course_title}
                      </Text>
                      <ProgressBar value={p.completion_percentage || 0} height={6} />
                    </AppCard>
                  </Pressable>
                )
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Enrolled Courses */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>My Courses</Text>
          {enrollments.length === 0 ? (
            <EmptyState
              icon={<BookOpen size={26} color={colors.textMuted} />}
              title="No enrolled courses yet"
              subtitle="Browse the catalog to start your first engineering track."
              action={<AppButton title="Browse Courses" onPress={() => router.push('/(tabs)/catalog')} />}
            />
          ) : (
            enrollments.map((enr) => (
              <Pressable
                key={enr.id}
                onPress={() =>
                  router.push({ pathname: '/courses/[slug]', params: { slug: enr.course?.slug || '' } })
                }
              >
                <AppCard style={{ gap: 10 }}>
                  <View style={styles.rowBetween}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15.5, flex: 1 }} numberOfLines={1}>
                      {enr.course?.title}
                    </Text>
                    <AppBadge
                      label={`${enr.completion_percentage}%`}
                      tone={enr.completion_percentage === 100 ? 'success' : 'primary'}
                    />
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>
                    {enr.lessons_completed} / {enr.total_lessons} lessons completed
                  </Text>
                  <ProgressBar value={enr.completion_percentage} />
                </AppCard>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32, gap: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 24, fontWeight: '800' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  statCard: { gap: 4, padding: 14 },
  statValue: { fontSize: 22, fontWeight: '800', marginTop: 4 },
  section: { gap: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '800' },
  thumb: { aspectRatio: 16 / 9, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
})
