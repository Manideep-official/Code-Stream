import React, { useEffect, useState } from 'react'
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, CheckCircle, Clock, PlayCircle, Search, X } from 'lucide-react-native'
import { AppBadge, AppCard, EmptyState } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api, normalizeList } from '../../services/api'
import { resolveMediaUrl } from '../../constants/config'
import { formatDurationShort } from '../../constants/theme'
import type { Course } from '../../types'

const LANGUAGES = ['All', 'Python', 'JavaScript', 'TypeScript', 'Java', 'C', 'C++', 'Go', 'DevOps']
const LEVELS = ['All', 'Beginner', 'Intermediate', 'Advanced']

export default function CatalogScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ language?: string }>()
  const { colors } = useTheme()
  const { width } = useWindowDimensions()
  const numColumns = width >= 900 ? 3 : width >= 640 ? 2 : 1

  const [search, setSearch] = useState('')
  const [selectedLang, setSelectedLang] = useState(params.language || 'All')
  const [selectedLevel, setSelectedLevel] = useState('All')

  useEffect(() => {
    if (params.language) setSelectedLang(params.language)
  }, [params.language])

  const coursesQuery = useQuery({
    queryKey: ['mobile', 'catalog', search, selectedLang, selectedLevel],
    queryFn: () =>
      api.getCourses({
        search: search.trim() || undefined,
        language: selectedLang !== 'All' ? selectedLang : undefined,
        level: selectedLevel !== 'All' ? selectedLevel.toLowerCase() : undefined,
        page_size: 40,
      }),
  })

  const courses = normalizeList<Course>(coursesQuery.data)

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Course Catalog</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13.5 }}>
          {courses.length} structured {courses.length === 1 ? 'track' : 'tracks'}
        </Text>

        {/* Search */}
        <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Search size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search courses..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={10} accessibilityLabel="Clear search">
              <X size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Language Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {LANGUAGES.map((lang) => {
            const active = selectedLang === lang
            return (
              <Pressable
                key={lang}
                onPress={() => setSelectedLang(lang)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ color: active ? colors.white : colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>
                  {lang}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>

        {/* Level Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {LEVELS.map((level) => {
            const active = selectedLevel === level
            return (
              <Pressable
                key={level}
                onPress={() => setSelectedLevel(level)}
                style={[
                  styles.pillSm,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ color: active ? colors.primaryDark : colors.textMuted, fontSize: 12, fontWeight: '600' }}>
                  {level}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>
      </View>

      <FlatList
        key={`cols-${numColumns}`}
        data={courses}
        numColumns={numColumns}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        columnWrapperStyle={numColumns > 1 ? { gap: 12 } : undefined}
        refreshControl={
          <RefreshControl
            refreshing={coursesQuery.isRefetching}
            onRefresh={() => {
              void coursesQuery.refetch()
            }}
            tintColor={colors.primary}
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/courses/[slug]', params: { slug: item.slug } })}
            style={({ pressed }) => [
              { flex: 1 / numColumns, opacity: pressed ? 0.9 : 1 },
            ]}
          >
            <AppCard style={styles.card}>
              <View style={[styles.thumb, { backgroundColor: colors.bgTertiary }]}>
                {resolveMediaUrl(item.thumbnail_url) ? (
                  <Image source={{ uri: resolveMediaUrl(item.thumbnail_url)! }} style={styles.thumbImg} resizeMode="cover" />
                ) : (
                  <PlayCircle size={32} color={colors.textMuted} />
                )}
                {item.is_enrolled ? (
                  <View style={[styles.enrolledTag, { backgroundColor: colors.success }]}>
                    <CheckCircle size={11} color={colors.white} />
                    <Text style={{ color: colors.white, fontSize: 10.5, fontWeight: '700' }}>Enrolled</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.badgeRow}>
                <AppBadge label={item.language} tone="primary" />
                <AppBadge label={item.level} tone="neutral" />
              </View>
              <Text style={[styles.courseTitle, { color: colors.text }]} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={[styles.courseDesc, { color: colors.textMuted }]} numberOfLines={2}>
                {item.short_description || item.description}
              </Text>
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <BookOpen size={13} color={colors.primary} />
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {item.lesson_count ?? item.total_lessons ?? 0} lessons
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <Clock size={13} color={colors.primary} />
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {item.duration_display || formatDurationShort(item.total_duration_seconds || 0)}
                  </Text>
                </View>
              </View>
            </AppCard>
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<BookOpen size={26} color={colors.textMuted} />}
            title={coursesQuery.isLoading ? 'Loading courses...' : 'No courses found'}
            subtitle={coursesQuery.isLoading ? 'Fetching the latest catalog.' : 'Try clearing your search or filters.'}
          />
        }
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
  },
  title: { fontSize: 26, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 8 },
  filterRow: { gap: 8, paddingVertical: 2 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  pillSm: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  listContent: { padding: 16, gap: 12, paddingBottom: 32 },
  card: { gap: 8, padding: 12, height: '100%' },
  thumb: {
    aspectRatio: 16 / 9,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: { width: '100%', height: '100%' },
  enrolledTag: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  courseTitle: { fontSize: 15.5, fontWeight: '700', lineHeight: 21 },
  courseDesc: { fontSize: 13, lineHeight: 18 },
  metaRow: { flexDirection: 'row', gap: 14, marginTop: 'auto', paddingTop: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
})
