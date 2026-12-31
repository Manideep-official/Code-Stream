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
import { ArrowRight, Award, BookOpen, Clock, PlayCircle, Sparkles } from 'lucide-react-native'
import { BrandLogo } from '../../components/BrandLogo'
import { AppBadge, AppButton, AppCard } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api, normalizeList } from '../../services/api'
import { useAuthStore } from '../../store'
import { resolveMediaUrl } from '../../constants/config'
import { formatDurationShort, formatPrice } from '../../constants/theme'
import type { Course, SubscriptionPlan } from '../../types'

const LANGUAGES = ['Python', 'JavaScript', 'Java', 'C', 'TypeScript', 'DevOps']

export default function HomeScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { width } = useWindowDimensions()
  const { isAuthenticated, hasActiveSubscription } = useAuthStore()
  const isTablet = width >= 768

  const coursesQuery = useQuery({
    queryKey: ['mobile', 'home-courses'],
    queryFn: () => api.getCourses({ page_size: 6 }),
  })

  const plansQuery = useQuery({
    queryKey: ['mobile', 'plans'],
    queryFn: () => api.getPlans(),
  })

  const courses = normalizeList<Course>(coursesQuery.data)
  const plans = normalizeList<SubscriptionPlan>(plansQuery.data)
  const refreshing = coursesQuery.isRefetching || plansQuery.isRefetching

  const onRefresh = () => {
    coursesQuery.refetch()
    plansQuery.refetch()
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Sticky brand header */}
      <View style={[styles.topBar, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <BrandLogo size="sm" />
        {isAuthenticated ? (
          <AppButton
            title="Dashboard"
            size="sm"
            variant="outline"
            onPress={() => router.push('/(tabs)/dashboard')}
          />
        ) : (
          <AppButton
            title="Sign In"
            size="sm"
            onPress={() => router.push('/(auth)/login')}
          />
        )}
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, isTablet && styles.tabletContainer]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <AppCard style={[styles.hero, { backgroundColor: colors.bgSecondary }]}>
          <AppBadge label="All-Access Engineering Pass" tone="primary" />
          <Text style={[styles.heroTitle, { color: colors.text, fontSize: isTablet ? 34 : 26 }]}>
            Master software engineering on the go.
          </Text>
          <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
            Structured courses, adaptive HLS video playback, quizzes, and verifiable certificates—one membership unlocks everything.
          </Text>
          <View style={styles.heroActions}>
            <AppButton
              title={isAuthenticated ? 'Explore Courses' : 'Get Started'}
              size="lg"
              onPress={() => router.push(isAuthenticated ? '/(tabs)/catalog' : '/(auth)/register')}
              icon={<ArrowRight size={18} color={colors.white} />}
              style={{ flexGrow: 1, minWidth: 160 }}
            />
            {!hasActiveSubscription ? (
              <AppButton
                title="View Plans"
                variant="outline"
                size="lg"
                onPress={() => router.push('/pricing')}
                icon={<Sparkles size={17} color={colors.primary} />}
                style={{ flexGrow: 1, minWidth: 130 }}
              />
            ) : null}
          </View>
        </AppCard>

        {/* Track chips */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Browse by Track</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {LANGUAGES.map((lang) => (
              <Pressable
                key={lang}
                onPress={() => router.push({ pathname: '/(tabs)/catalog', params: { language: lang } })}
                style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13.5 }}>{lang}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Featured Courses */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Featured Courses</Text>
            <Pressable onPress={() => router.push('/(tabs)/catalog')} hitSlop={8}>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13.5 }}>See All</Text>
            </Pressable>
          </View>

          {courses.length === 0 ? (
            <AppCard>
              <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 12 }}>
                {coursesQuery.isLoading ? 'Loading courses...' : 'New courses are publishing soon.'}
              </Text>
            </AppCard>
          ) : (
            <View style={[styles.grid, isTablet && styles.gridTablet]}>
              {courses.map((course) => (
                <Pressable
                  key={course.id}
                  onPress={() => router.push({ pathname: '/courses/[slug]', params: { slug: course.slug } })}
                  style={({ pressed }) => [
                    isTablet ? styles.gridItemTablet : styles.gridItemPhone,
                    { opacity: pressed ? 0.9 : 1 },
                  ]}
                >
                  <AppCard style={styles.courseCard}>
                    <View style={[styles.thumb, { backgroundColor: colors.bgTertiary }]}>
                      {resolveMediaUrl(course.thumbnail_url) ? (
                        <Image source={{ uri: resolveMediaUrl(course.thumbnail_url)! }} style={styles.thumbImg} resizeMode="cover" />
                      ) : (
                        <PlayCircle size={32} color={colors.textMuted} />
                      )}
                    </View>
                    <View style={styles.badgeRow}>
                      <AppBadge label={course.language} tone="primary" />
                      <AppBadge label={course.level} tone="neutral" />
                    </View>
                    <Text style={[styles.courseTitle, { color: colors.text }]} numberOfLines={2}>
                      {course.title}
                    </Text>
                    <View style={styles.metaRow}>
                      <View style={styles.metaItem}>
                        <BookOpen size={13} color={colors.primary} />
                        <Text style={[styles.metaText, { color: colors.textMuted }]}>
                          {course.lesson_count ?? course.total_lessons ?? 0} lessons
                        </Text>
                      </View>
                      <View style={styles.metaItem}>
                        <Clock size={13} color={colors.primary} />
                        <Text style={[styles.metaText, { color: colors.textMuted }]}>
                          {course.duration_display || formatDurationShort(course.total_duration_seconds || 0)}
                        </Text>
                      </View>
                    </View>
                  </AppCard>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* Membership snapshot */}
        {plans.length > 0 && !hasActiveSubscription ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Simple Membership</Text>
            <View style={[styles.grid, isTablet && styles.gridTablet]}>
              {plans.map((plan) => (
                <AppCard
                  key={plan.id}
                  style={[
                    isTablet ? styles.gridItemTablet : styles.gridItemPhone,
                    plan.is_popular && { borderColor: colors.primary, borderWidth: 2 },
                  ]}
                >
                  <View style={styles.sectionHeader}>
                    <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>{plan.name}</Text>
                    {plan.is_popular ? <AppBadge label="Best Value" tone="primary" /> : null}
                  </View>
                  <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', marginVertical: 6 }}>
                    {formatPrice(Number(plan.price), plan.currency)}
                    <Text style={{ color: colors.textMuted, fontSize: 14, fontWeight: '500' }}>
                      /{plan.interval === 'year' ? 'year' : 'month'}
                    </Text>
                  </Text>
                  <AppButton
                    title="View Details"
                    variant={plan.is_popular ? 'primary' : 'outline'}
                    size="sm"
                    onPress={() => router.push('/pricing')}
                    fullWidth
                  />
                </AppCard>
              ))}
            </View>
          </View>
        ) : null}

        {/* Highlights */}
        <AppCard style={styles.highlightCard}>
          <Award size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
              Verifiable Certificates
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 2, lineHeight: 18 }}>
              Complete 100% of any track to earn a shareable, publicly verifiable PDF credential.
            </Text>
          </View>
        </AppCard>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 58,
    borderBottomWidth: 1,
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
    gap: 22,
  },
  tabletContainer: {
    maxWidth: 1024,
    width: '100%',
    alignSelf: 'center',
  },
  hero: {
    gap: 12,
    padding: 20,
  },
  heroTitle: {
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 34,
  },
  heroSub: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  section: { gap: 12 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  grid: { gap: 12 },
  gridTablet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItemPhone: { width: '100%' },
  gridItemTablet: { width: '48.5%' },
  courseCard: { gap: 10, padding: 12 },
  thumb: {
    aspectRatio: 16 / 9,
    width: '100%',
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: { width: '100%', height: '100%' },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  courseTitle: { fontSize: 15.5, fontWeight: '700', lineHeight: 21 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12.5, fontWeight: '600' },
  highlightCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
})
