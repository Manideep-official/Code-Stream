import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Image } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api, queryKeys } from '../../services/api'
import { Card, Badge, Button, ProgressBar as Progress } from '../../components/ui'
import { BookOpen, PlayCircle, Trophy, TrendingUp, Clock, CheckCircle, Calendar, Target, Flame, ArrowRight, ChevronRight, Image as ImageIcon } from 'lucide-react-native'
import { formatDurationShort, formatRelativeTime } from '../../lib/utils'
import React from 'react'

export default function DashboardScreen() {
  const router = useRouter()
  const [refreshing, setRefreshing] = React.useState(false)

  const { data: enrollmentsData, refetch: refetchEnrollments } = useQuery({
    queryKey: queryKeys.enrollments.list,
    queryFn: () => api.getMyEnrollments(),
  })

  const { data: progressData, refetch: refetchProgress } = useQuery({
    queryKey: queryKeys.progress.continueWatching,
    queryFn: () => api.getContinueWatching(),
  })

  const { data: certificatesData, refetch: refetchCertificates } = useQuery({
    queryKey: queryKeys.certificates.list,
    queryFn: () => api.getCertificates(),
  })

  const enrollments = enrollmentsData?.data || []
  const continueWatching = progressData?.data || []
  const certificates = certificatesData?.data || []

  const inProgressCourses = enrollments.filter((e: any) => e.completion_percentage > 0 && e.completion_percentage < 100)
  const completedCourses = enrollments.filter((e: any) => e.completion_percentage === 100)

  const stats = [
    { label: 'In Progress', value: inProgressCourses.length, icon: BookOpen, color: '#3b82f6' },
    { label: 'Completed', value: completedCourses.length, icon: CheckCircle, color: '#22c55e' },
    { label: 'Certificates', value: certificates.length, icon: Trophy, color: '#f59e0b' },
    { label: 'Hours Learned', value: Math.round(enrollments.reduce((acc: number, e: any) => acc + (e.course?.total_duration_seconds || 0), 0) / 3600), icon: Clock, color: '#d946ef' },
  ]

  const onRefresh = async () => {
    setRefreshing(true)
    await Promise.all([refetchEnrollments(), refetchProgress(), refetchCertificates()])
    setRefreshing(false)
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
        {/* Welcome Header */}
        <View style={styles.welcomeHeader}>
          <View style={styles.welcomeText}>
            <Text style={styles.welcomeTitle}>Welcome back</Text>
            <Text style={styles.welcomeSubtitle}>Continue your learning journey</Text>
          </View>
          <View style={styles.welcomeAvatar}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>U</Text>
            </View>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsContainer}>
          {stats.map((stat, index) => (
            <View key={index} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: `${stat.color}20` }]}>
                <stat.icon color={stat.color} size={24} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Continue Watching */}
        {continueWatching.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <PlayCircle color="#3b82f6" size={22} style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>Continue Watching</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/dashboard/continue')} style={styles.seeAllButton}>
                <Text style={styles.seeAllText}>View All</Text>
                <ChevronRight color="#3b82f6" size={16} />
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardsContainer}>
              {continueWatching.slice(0, 4).map((progress: any) => (
                <ContinueWatchingCard key={progress.id} progress={progress} onPress={() => router.push(`/courses/${progress.lesson?.module?.course?.slug}/learn?lesson=${progress.lesson?.id}`)} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* In Progress Courses */}
        {inProgressCourses.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <BookOpen color="#3b82f6" size={22} style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>In Progress</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/dashboard/courses')} style={styles.seeAllButton}>
                <Text style={styles.seeAllText}>View All</Text>
                <ChevronRight color="#3b82f6" size={16} />
              </TouchableOpacity>
            </View>
            <View style={styles.cardsList}>
              {inProgressCourses.slice(0, 3).map((enrollment: any) => (
                <InProgressCourseCard key={enrollment.id} enrollment={enrollment} onPress={() => router.push(`/courses/${enrollment.course?.slug}`)} />
              ))}
            </View>
          </View>
        )}

        {/* Recent Certificates */}
        {certificates.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <Trophy color="#f59e0b" size={22} style={styles.sectionIcon} />
                <Text style={styles.sectionTitle}>Recent Certificates</Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/dashboard/certificates')} style={styles.seeAllButton}>
                <Text style={styles.seeAllText}>View All</Text>
                <ChevronRight color="#3b82f6" size={16} />
              </TouchableOpacity>
            </View>
            <View style={styles.certificatesGrid}>
              {certificates.slice(0, 3).map((cert: any) => (
                <CertificateCard key={cert.id} certificate={cert} onPress={() => router.push(`/dashboard/certificates`)} />
              ))}
            </View>
          </View>
        )}

        {/* Empty State */}
        {enrollments.length === 0 && (
          <View style={styles.emptyState}>
            <BookOpen color="#64748b" size={48} />
            <Text style={styles.emptyTitle}>No courses yet</Text>
            <Text style={styles.emptySubtitle}>Start your learning journey by exploring our course catalog</Text>
            <Button onPress={() => router.push('/catalog')} style={styles.emptyButton}>
              Browse Courses
            </Button>
          </View>
        )}
      </ScrollView>
    </View>
  )
}

function ContinueWatchingCard({ progress, onPress }: { progress: any; onPress: () => void }) {
  const lesson = progress.lesson
  const course = lesson?.module?.course
  const pct = progress.completion_percentage || 0

  return (
    <TouchableOpacity onPress={onPress} style={styles.continueCard}>
      <View style={styles.continueCardImage}>
        {lesson?.poster_image_url ? (
          <Image source={{ uri: lesson.poster_image_url }} style={styles.continueCardImageImg} />
        ) : (
          <View style={[styles.continueCardImageImg, styles.continueCardPlaceholder]}>
            <PlayCircle color="#64748b" size={32} />
          </View>
        )}
        <View style={styles.continueCardOverlay}>
          <PlayCircle color="white" size={40} />
        </View>
        <View style={styles.continueCardDuration}>
          <Text style={styles.continueCardDurationText}>{formatDurationShort(lesson?.duration_seconds || 0)}</Text>
        </View>
        <View style={styles.continueCardProgress}>
          <Text style={styles.continueCardProgressText}>{Math.round(pct)}%</Text>
        </View>
      </View>
      <View style={styles.continueCardInfo}>
        <Text style={styles.continueCardLessonTitle} numberOfLines={1}>{lesson?.title}</Text>
        <Text style={styles.continueCardCourseTitle} numberOfLines={1}>{course?.title}</Text>
        <Progress value={pct} size="sm" style={styles.continueCardProgressBar} />
      </View>
    </TouchableOpacity>
  )
}

function InProgressCourseCard({ enrollment, onPress }: { enrollment: any; onPress: () => void }) {
  const course = enrollment.course
  const pct = enrollment.completion_percentage

  return (
    <TouchableOpacity onPress={onPress} style={styles.inProgressCard}>
      <View style={styles.inProgressCardImage}>
        {course?.thumbnail_url ? (
          <Image source={{ uri: course.thumbnail_url }} style={styles.inProgressCardImageImg} />
        ) : (
          <View style={[styles.inProgressCardImageImg, styles.inProgressCardPlaceholder]}>
            <BookOpen color="#64748b" size={24} />
          </View>
        )}
      </View>
      <View style={styles.inProgressCardInfo}>
        <Text style={styles.inProgressCardTitle} numberOfLines={1}>{course?.title}</Text>
        <View style={styles.inProgressCardMeta}>
          <Badge variant={pct === 100 ? 'success' : 'primary'} style={styles.inProgressCardBadge}>{pct}%</Badge>
          <Text style={styles.inProgressCardLessons}>{enrollment.lessons_completed}/{enrollment.total_lessons} lessons</Text>
        </View>
        <Progress value={pct} size="sm" style={styles.inProgressCardProgress} />
      </View>
      <View style={styles.inProgressCardRight}>
        <Badge variant={pct === 100 ? 'success' : 'primary'}>{pct}%</Badge>
        <Text style={styles.inProgressCardDuration}>{formatDurationShort(course?.total_duration_seconds || 0)} total</Text>
      </View>
    </TouchableOpacity>
  )
}

function CertificateCard({ certificate, onPress }: { certificate: any; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.certificateCard}>
      <View style={styles.certificateCardIcon}>
        <Trophy color="white" size={28} />
      </View>
      <Text style={styles.certificateCardTitle}>{certificate.course_title}</Text>
      <Text style={styles.certificateCardDate}>Issued: {formatRelativeTime(certificate.issued_at)}</Text>
      <Badge variant="outline" style={styles.certificateCardBadge}>{certificate.final_score}% Score</Badge>
    </TouchableOpacity>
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
  welcomeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    paddingBottom: 8,
  },
  welcomeText: {
    flex: 1,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f8fafc',
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
  },
  welcomeAvatar: {
    width: 48,
    height: 48,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: 'white',
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    padding: 16,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
  },
  statLabel: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionIcon: {
    // icon styles
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
  },
  seeAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  seeAllText: {
    color: '#3b82f6',
    fontWeight: '600',
    fontSize: 14,
  },
  cardsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 12,
  },
  cardsList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  certificatesGrid: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
  },
  continueCard: {
    width: 280,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  continueCardImage: {
    position: 'relative',
    height: 160,
    backgroundColor: '#334155',
  },
  continueCardImageImg: {
    width: '100%',
    height: '100%',
  },
  continueCardPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#334155',
  },
  continueCardOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  continueCardDuration: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  continueCardDurationText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  continueCardProgress: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#22c55e',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  continueCardProgressText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '700',
  },
  continueCardInfo: {
    padding: 12,
  },
  continueCardLessonTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 4,
  },
  continueCardCourseTitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 8,
  },
  continueCardProgressBar: {
    marginTop: 4,
  },
  inProgressCard: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  inProgressCardImage: {
    width: 112,
    height: 84,
    backgroundColor: '#334155',
  },
  inProgressCardImageImg: {
    width: '100%',
    height: '100%',
  },
  inProgressCardPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#334155',
  },
  inProgressCardInfo: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  inProgressCardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 8,
  },
  inProgressCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  inProgressCardBadge: {
    fontSize: 11,
  },
  inProgressCardLessons: {
    fontSize: 13,
    color: '#94a3b8',
  },
  inProgressCardProgress: {
    marginTop: 4,
  },
  inProgressCardRight: {
    padding: 16,
    alignItems: 'flex-end',
    justifyContent: 'center',
    minWidth: 100,
  },
  inProgressCardDuration: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 8,
  },
  certificateCard: {
    width: 160,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 16,
    alignItems: 'center',
  },
  certificateCardIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#f59e0b',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  certificateCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
    textAlign: 'center',
    marginBottom: 4,
  },
  certificateCardDate: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 8,
  },
  certificateCardBadge: {
    fontSize: 11,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#f8fafc',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: 16,
  },
})