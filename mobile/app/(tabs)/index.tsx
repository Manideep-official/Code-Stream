import { View, Text, StyleSheet, ScrollView, RefreshControl, Image, TouchableOpacity } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api, queryKeys } from '../../services/api'
import { Card, Button, Badge, Avatar, ScrollView as UIScrollView } from '../../components/ui'
import { BookOpen, Trophy, Zap, Shield, Users, ArrowRight, ChevronRight, Play } from 'lucide-react-native'
import { formatDurationShort, formatNumber } from '../../lib/utils'
import React from 'react'

const features = [
  {
    icon: BookOpen,
    title: 'All-Access Course Library',
    description: 'Unlimited access to 50+ programming courses across 15+ languages and technologies.',
  },
  {
    icon: Play,
    title: 'Netflix-Style Streaming',
    description: 'Adaptive bitrate HLS streaming with instant playback, speed controls, and offline support.',
  },
  {
    icon: Trophy,
    title: 'Verified Certificates',
    description: 'Earn cryptographically verified certificates upon course completion.',
  },
  {
    icon: Zap,
    title: 'Cross-Platform Sync',
    description: 'Start learning on your laptop, continue on your phone. Progress syncs instantly.',
  },
  {
    icon: Shield,
    title: 'Enterprise-Grade Security',
    description: 'CloudFront signed URLs, DRM-ready, concurrent stream limits, forensic watermarking.',
  },
  {
    icon: Users,
    title: 'Community & Support',
    description: 'Discussion forums per lesson, instructor Q&A, peer code reviews.',
  },
]

const stats = [
  { value: '50+', label: 'Courses', icon: BookOpen },
  { value: '15+', label: 'Languages', icon: '📜' },
  { value: '500+', label: 'Hours', icon: Trophy },
  { value: '10K+', label: 'Learners', icon: Users },
]

const courseCategories = [
  { name: 'Python', count: 12, icon: '🐍' },
  { name: 'JavaScript/TypeScript', count: 10, icon: '📜' },
  { name: 'Java', count: 8, icon: '☕' },
  { name: 'C/C++', count: 6, icon: '🔧' },
  { name: 'Go', count: 4, icon: '🐹' },
  { name: 'Rust', count: 4, icon: '🦀' },
  { name: 'Full Stack', count: 8, icon: '🌐' },
  { name: 'DevOps/Cloud', count: 6, icon: '☁️' },
  { name: 'DSA', count: 5, icon: '📊' },
]

export default function HomeScreen() {
  const router = useRouter()
  const [refreshing, setRefreshing] = React.useState(false)

  const { data, isLoading, refetch } = useQuery({
    queryKey: queryKeys.courses.list({ page_size: 6 }),
    queryFn: () => api.getCourses({ page_size: 6 }),
  })

  const courses = data?.results || []

  const onRefresh = async () => {
    setRefreshing(true)
    await refetch()
    setRefreshing(false)
  }

  const handleGetStarted = () => {
    router.push('/auth/register')
  }

  const handleBrowseCourses = () => {
    router.push('/catalog')
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#3b82f6']} />
        }
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Section */}
        <View style={styles.hero}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>🚀 New: Rust & Systems Programming Track Added</Text>
          </View>
          <Text style={styles.title}>One Subscription. Unlimited Learning.</Text>
          <Text style={styles.subtitle}>
            Master programming with Netflix-style access to 50+ courses across Python, JavaScript, Java, Go, Rust, C++, and more.
          </Text>
          <View style={styles.heroButtons}>
            <Button style={styles.primaryButton} onPress={handleGetStarted}>
              Start Free Trial
            </Button>
            <Button variant="outline" style={styles.secondaryButton} onPress={handleBrowseCourses}>
              Browse Courses
            </Button>
          </View>
          <Text style={styles.heroNote}>14-day free trial • No credit card required • Cancel anytime</Text>
        </View>

        {/* Stats */}
        <View style={styles.statsContainer}>
          {stats.map((stat, index) => (
            <View key={index} style={styles.statItem}>
              {typeof stat.icon === 'string' ? (
                <Text style={[styles.statIcon, { fontSize: 28 }]}>{stat.icon}</Text>
              ) : (
                <stat.icon color="#3b82f6" size={28} />
              )}
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Categories */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Explore by Language</Text>
            <TouchableOpacity onPress={handleBrowseCourses} style={styles.seeAll}>
              <Text style={styles.seeAllText}>See All</Text>
              <ChevronRight color="#3b82f6" size={16} />
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesContainer}>
            {courseCategories.map((category) => (
              <TouchableOpacity key={category.name} onPress={() => router.push(`/catalog?language=${category.name.toLowerCase()}`)} style={styles.categoryCard}>
                <Text style={styles.categoryIcon}>{category.icon}</Text>
                <Text style={styles.categoryName}>{category.name}</Text>
                <Text style={styles.categoryCount}>{category.count} courses</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Features */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Built for Developers</Text>
          <View style={styles.featuresGrid}>
            {features.map((feature, index) => (
              <View key={index} style={styles.featureCard}>
                <View style={styles.featureIcon}>
                  <feature.icon color="#3b82f6" size={24} />
                </View>
                <Text style={styles.featureTitle}>{feature.title}</Text>
                <Text style={styles.featureDescription}>{feature.description}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Course Carousel */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Popular Courses</Text>
            <TouchableOpacity onPress={handleBrowseCourses} style={styles.seeAll}>
              <Text style={styles.seeAllText}>View All</Text>
              <ChevronRight color="#3b82f6" size={16} />
            </TouchableOpacity>
          </View>
          {isLoading ? (
            <View style={styles.skeletonContainer}>
              {[...Array(3)].map((_, i) => (
                <View key={i} style={styles.skeletonCard} />
              ))}
            </View>
          ) : courses.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.coursesContainer}>
              {courses.map((course: any) => (
                <TouchableOpacity key={course.id} onPress={() => router.push(`/courses/${course.slug}`)} style={styles.courseCard}>
                  <View style={styles.courseImageContainer}>
                    {course.thumbnail_url ? (
                      <Image source={{ uri: course.thumbnail_url }} style={styles.courseImage} />
                    ) : (
                      <View style={[styles.courseImage, styles.coursePlaceholder]}>
                        <BookOpen color="#64748b" size={32} />
                      </View>
                    )}
                    <View style={styles.courseBadges}>
                      <Badge style={styles.courseBadge}>{course.language}</Badge>
                      <Badge variant="ghost" style={styles.courseBadge}>{course.level}</Badge>
                    </View>
                    <View style={styles.courseDuration}>
                      <Play color="white" size={12} />
                      <Text style={styles.courseDurationText}>{formatDurationShort(course.total_duration_seconds || 0)}</Text>
                    </View>
                  </View>
                  <View style={styles.courseInfo}>
                    <Text style={styles.courseTitle} numberOfLines={2}>{course.title}</Text>
                    <Text style={styles.courseMeta}>{course.total_lessons} lessons • {formatDurationShort(course.total_duration_seconds || 0)}</Text>
                    <View style={styles.courseFooter}>
                      <Text style={styles.courseInstructor}>{course.instructor_name}</Text>
                      <ChevronRight color="#64748b" size={14} />
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.emptyState}>
              <BookOpen color="#64748b" size={48} />
              <Text style={styles.emptyTitle}>No courses found</Text>
              <Button onPress={handleBrowseCourses}>Browse Catalog</Button>
            </View>
          )}
        </View>

        {/* CTA */}
        <View style={styles.ctaSection}>
          <Text style={styles.ctaTitle}>Ready to Start Learning?</Text>
          <Text style={styles.ctaSubtitle}>Join 10,000+ developers mastering new skills with CodeStream.</Text>
          <View style={styles.ctaButtons}>
            <Button style={styles.ctaPrimary} onPress={handleGetStarted}>
              Start Free Trial
            </Button>
            <Button variant="ghost" style={styles.ctaSecondary} onPress={handleBrowseCourses}>
              Explore Courses
            </Button>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  hero: {
    padding: 24,
    alignItems: 'center',
    paddingBottom: 32,
  },
  badge: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
  },
  badgeText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '600',
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#f8fafc',
    textAlign: 'center',
    lineHeight: 40,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 17,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  heroButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    width: '100%',
    maxWidth: 400,
  },
  primaryButton: {
    flex: 1,
    paddingVertical: 16,
  },
  secondaryButton: {
    flex: 1,
    paddingVertical: 16,
  },
  heroNote: {
    fontSize: 13,
    color: '#64748b',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 24,
    paddingVertical: 24,
    marginHorizontal: 16,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  statItem: {
    alignItems: 'center',
  },
  statIcon: {
    marginBottom: 4,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f8fafc',
  },
  statLabel: {
    fontSize: 13,
    color: '#94a3b8',
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#f8fafc',
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3b82f6',
  },
  categoriesContainer: {
    paddingRight: 20,
    gap: 12,
  },
  categoryCard: {
    width: 140,
    padding: 16,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  categoryIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  categoryName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
    textAlign: 'center',
    marginBottom: 4,
  },
  categoryCount: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
  },
  featuresGrid: {
    gap: 16,
  },
  featureCard: {
    padding: 20,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    flex: 1,
  },
  featureIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 8,
  },
  featureDescription: {
    fontSize: 14,
    color: '#94a3b8',
    lineHeight: 22,
  },
  skeletonContainer: {
    gap: 16,
  },
  skeletonCard: {
    width: 280,
    height: 200,
    backgroundColor: '#1e293b',
    borderRadius: 16,
  },
  coursesContainer: {
    paddingRight: 20,
    gap: 16,
  },
  courseCard: {
    width: 280,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  courseImageContainer: {
    position: 'relative',
    height: 160,
  },
  courseImage: {
    width: '100%',
    height: '100%',
  },
  coursePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#334155',
  },
  courseBadges: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    gap: 6,
  },
  courseBadge: {
    fontSize: 10,
  },
  courseDuration: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  courseDurationText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '600',
  },
  courseInfo: {
    padding: 16,
  },
  courseTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 8,
  },
  courseMeta: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 12,
  },
  courseFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  courseInstructor: {
    fontSize: 12,
    color: '#64748b',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#f8fafc',
  },
  ctaSection: {
    padding: 32,
    marginHorizontal: 20,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
    alignItems: 'center',
  },
  ctaTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#f8fafc',
    textAlign: 'center',
    marginBottom: 8,
  },
  ctaSubtitle: {
    fontSize: 16,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 24,
  },
  ctaButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    maxWidth: 400,
  },
  ctaPrimary: {
    flex: 1,
  },
  ctaSecondary: {
    flex: 1,
  },
})