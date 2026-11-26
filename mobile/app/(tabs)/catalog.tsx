import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api, queryKeys } from '../../services/api'
import { Card, Badge, Button, Image } from '../../components/ui'
import { BookOpen, Filter, ChevronDown, Search, ChevronRight, Video, Play } from 'lucide-react-native'
import { formatDurationShort } from '../../lib/utils'
import React from 'react'

const languages = ['Python', 'JavaScript', 'TypeScript', 'Java', 'C', 'C++', 'Go', 'Rust', 'Full Stack', 'DevOps', 'DSA', 'Systems']
const levels = ['Beginner', 'Intermediate', 'Advanced']

export default function CatalogScreen() {
  const router = useRouter()
  const [search, setSearch] = React.useState('')
  const [selectedLanguage, setSelectedLanguage] = React.useState('')
  const [selectedLevel, setSelectedLevel] = React.useState('')
  const [showFilters, setShowFilters] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid')

  const params = {
    search: search || undefined,
    language: selectedLanguage || undefined,
    level: selectedLevel?.toLowerCase() || undefined,
    page: 1,
    page_size: 20,
  }

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.courses.list(params),
    queryFn: () => api.getCourses(params),
    placeholderData: (previousData) => previousData,
  })

  const courses = data?.results || []
  const totalCount = data?.count || 0

  const updateFilters = () => {
    // Navigation handled by URL params
  }

  const clearFilters = () => {
    setSearch('')
    setSelectedLanguage('')
    setSelectedLevel('')
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Course Catalog</Text>
        <Text style={styles.headerSubtitle}>Explore {totalCount} courses across 15+ languages</Text>
      </View>

      {/* Search & Filters */}
      <View style={styles.filtersBar}>
        <View style={styles.searchContainer}>
          <Search color="#64748b" size={20} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search courses..."
            value={search}
            onChangeText={setSearch}
            placeholderTextColor="#64748b"
          />
        </View>
        <TouchableOpacity onPress={() => setShowFilters(!showFilters)} style={styles.filterButton}>
          <Filter color="#3b82f6" size={20} />
          <Text style={styles.filterButtonText}>Filters</Text>
          {(selectedLanguage || selectedLevel) && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{(selectedLanguage ? 1 : 0) + (selectedLevel ? 1 : 0)}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Active Filters */}
      {(selectedLanguage || selectedLevel || search) && (
        <View style={styles.activeFilters}>
          {search && (
            <TouchableOpacity onPress={() => setSearch('')} style={[styles.activeFilter, styles.activeFilterOutline]}>
              <Text>Search: {search}</Text>
              <ChevronRight size={12} color="#64748b" />
            </TouchableOpacity>
          )}
          {selectedLanguage && (
            <TouchableOpacity onPress={() => setSelectedLanguage('')} style={[styles.activeFilter, styles.activeFilterPrimary]}>
              <Text>{selectedLanguage}</Text>
              <ChevronRight size={12} color="white" />
            </TouchableOpacity>
          )}
          {selectedLevel && (
            <TouchableOpacity onPress={() => setSelectedLevel('')} style={[styles.activeFilter, styles.activeFilterOutline]}>
              <Text>{selectedLevel}</Text>
              <ChevronRight size={12} color="#64748b" />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={clearFilters} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Clear all</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Filter Panel */}
      {showFilters && (
        <View style={styles.filterPanel}>
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Language</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChips}>
              <FilterChip label="All" selected={!selectedLanguage} onPress={() => setSelectedLanguage('')} />
              {languages.map((lang) => (
                <FilterChip key={lang} label={lang} selected={selectedLanguage === lang} onPress={() => setSelectedLanguage(lang)} />
              ))}
            </ScrollView>
          </View>
          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>Level</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChips}>
              <FilterChip label="All" selected={!selectedLevel} onPress={() => setSelectedLevel('')} />
              {levels.map((level) => (
                <FilterChip key={level} label={level} selected={selectedLevel === level} onPress={() => setSelectedLevel(level)} />
              ))}
            </ScrollView>
          </View>
        </View>
      )}

      {/* View Mode Toggle */}
      <View style={styles.viewModeToggle}>
        <TouchableOpacity onPress={() => setViewMode('grid')} style={[styles.viewModeButton, viewMode === 'grid' && styles.viewModeActive]}>
          <View style={[styles.gridIcon, viewMode === 'grid' && styles.gridIconActive]} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setViewMode('list')} style={[styles.viewModeButton, viewMode === 'list' && styles.viewModeActive]}>
          <View style={[styles.listIcon, viewMode === 'list' && styles.listIconActive]} />
        </TouchableOpacity>
      </View>

      {/* Courses */}
      {isLoading && !courses.length ? (
        <View style={styles.loadingContainer}>
          {[...Array(6)].map((_, i) => (
            <View key={i} style={viewMode === 'grid' ? styles.skeletonGridCard : styles.skeletonListCard} />
          ))}
        </View>
      ) : courses.length === 0 ? (
        <View style={styles.emptyState}>
          <BookOpen color="#64748b" size={48} />
          <Text style={styles.emptyTitle}>No courses found</Text>
          <Text style={styles.emptySubtitle}>Try adjusting your filters or search terms</Text>
          <Button onPress={clearFilters}>Clear Filters</Button>
        </View>
      ) : (
        <>
          {viewMode === 'grid' ? (
            <View style={styles.gridContainer}>
              {courses.map((course: any) => (
                <CourseGridCard key={course.id} course={course} onPress={() => router.push(`/courses/${course.slug}`)} />
              ))}
            </View>
          ) : (
            <View style={styles.listContainer}>
              {courses.map((course: any) => (
                <CourseListCard key={course.id} course={course} onPress={() => router.push(`/courses/${course.slug}`)} />
              ))}
            </View>
          )}
        </>
      )}
    </View>
  )
}

function CourseGridCard({ course, onPress }: { course: any; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.gridCard}>
      <View style={styles.gridCardImage}>
        {course.thumbnail_url ? (
          <Image source={{ uri: course.thumbnail_url }} style={styles.gridCardImageImg} />
        ) : (
          <View style={[styles.gridCardImageImg, styles.gridCardPlaceholder]}>
            <BookOpen color="#64748b" size={32} />
          </View>
        )}
        <View style={styles.gridCardBadges}>
          <Badge style={styles.gridCardBadge}>{course.language}</Badge>
          <Badge variant="ghost" style={styles.gridCardBadge}>{course.level}</Badge>
        </View>
      </View>
      <View style={styles.gridCardInfo}>
        <View style={styles.gridCardMeta}>
          <Badge variant="outline" style={styles.gridCardBadge}>{course.language}</Badge>
          <Badge variant="ghost" style={styles.gridCardBadge}>{course.level}</Badge>
        </View>
        <Text style={styles.gridCardTitle} numberOfLines={2}>{course.title}</Text>
        <Text style={styles.gridCardMetaText}>{course.total_lessons} lessons • {formatDurationShort(course.total_duration_seconds || 0)}</Text>
      </View>
    </TouchableOpacity>
  )
}

function CourseListCard({ course, onPress }: { course: any; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.listCard}>
      <View style={styles.listCardImage}>
        {course.thumbnail_url ? (
          <Image source={{ uri: course.thumbnail_url }} style={styles.listCardImageImg} />
        ) : (
          <View style={[styles.listCardImageImg, styles.listCardPlaceholder]}>
            <BookOpen color="#64748b" size={24} />
          </View>
        )}
      </View>
      <View style={styles.listCardInfo}>
        <View style={styles.listCardMeta}>
          <Badge variant="outline" style={styles.listCardBadge}>{course.language}</Badge>
          <Badge variant="ghost" style={styles.listCardBadge}>{course.level}</Badge>
        </View>
        <Text style={styles.listCardTitle} numberOfLines={2}>{course.title}</Text>
        <Text style={styles.listCardMetaText}>{course.total_lessons} lessons • {formatDurationShort(course.total_duration_seconds || 0)}</Text>
        <Text style={styles.listCardInstructor}>{course.instructor_name}</Text>
      </View>
      <TouchableOpacity style={styles.listCardPlay}>
        <Play color="#3b82f6" size={24} />
      </TouchableOpacity>
    </TouchableOpacity>
  )
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.filterChip, selected && styles.filterChipSelected]}>
      <Text style={[styles.filterChipText, selected && styles.filterChipTextSelected]}>{label}</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    padding: 20,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f8fafc',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
  },
  filtersBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 44,
    color: '#f8fafc',
    fontSize: 16,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  filterButtonText: {
    color: '#3b82f6',
    fontWeight: '600',
    fontSize: 14,
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    backgroundColor: '#ef4444',
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '700',
  },
  activeFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  activeFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  activeFilterOutline: {
    borderColor: '#3b82f6',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
  },
  activeFilterPrimary: {
    borderColor: '#3b82f6',
    backgroundColor: '#3b82f6',
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  clearButtonText: {
    color: '#3b82f6',
    fontWeight: '600',
    fontSize: 13,
  },
  filterPanel: {
    padding: 20,
    backgroundColor: '#1e293b',
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  filterSection: {
    marginBottom: 16,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
    marginBottom: 8,
  },
  filterChips: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#334155',
    borderRadius: 20,
  },
  filterChipSelected: {
    backgroundColor: '#3b82f6',
  },
  filterChipText: {
    fontSize: 13,
    color: '#cbd5e1',
    fontWeight: '500',
  },
  filterChipTextSelected: {
    color: 'white',
  },
  viewModeToggle: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  viewModeButton: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewModeActive: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  gridIcon: {
    width: 20,
    height: 20,
    backgroundColor: '#64748b',
    borderRadius: 2,
  },
  gridIconActive: {
    backgroundColor: 'white',
  },
  listIcon: {
    width: 20,
    height: 16,
    backgroundColor: '#64748b',
    borderRadius: 2,
  },
  listIconActive: {
    backgroundColor: 'white',
  },
  loadingContainer: {
    padding: 20,
    gap: 16,
  },
  skeletonGridCard: {
    width: '48%',
    height: 200,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    marginRight: '2%',
  },
  skeletonListCard: {
    height: 100,
    backgroundColor: '#1e293b',
    borderRadius: 12,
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
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 12,
    justifyContent: 'space-between',
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 12,
  },
  gridCard: {
    width: '48%',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  gridCardImage: {
    position: 'relative',
    height: 140,
    backgroundColor: '#334155',
  },
  gridCardImageImg: {
    width: '100%',
    height: '100%',
  },
  gridCardPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#334155',
  },
  gridCardBadges: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    gap: 4,
  },
  gridCardBadge: {
    fontSize: 9,
  },
  gridCardInfo: {
    padding: 12,
  },
  gridCardMeta: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: 6,
  },
  gridCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 4,
    lineHeight: 20,
  },
  gridCardMetaText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  listCard: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  listCardImage: {
    width: 112,
    height: 84,
    backgroundColor: '#334155',
  },
  listCardImageImg: {
    width: '100%',
    height: '100%',
  },
  listCardPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#334155',
  },
  listCardInfo: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  listCardMeta: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  listCardBadge: {
    fontSize: 9,
  },
  listCardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 4,
  },
  listCardMetaText: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 4,
  },
  listCardInstructor: {
    fontSize: 12,
    color: '#64748b',
  },
  listCardPlay: {
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
})