'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { DashboardLayout } from '../../components/layout'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs'
import { api, queryKeys } from '../../services/api'
import { useAuthStore } from '../../store'
import toast from 'react-hot-toast'
import {
  Users,
  CreditCard,
  BookOpen,
  ShieldCheck,
  ExternalLink,
  Activity,
  CheckCircle,
  Database,
  Server,
  KeyRound,
  GraduationCap,
  Layers,
  ArrowRight,
  AlertTriangle,
  Plus,
  Trash2,
  Eye,
  EyeOff,
} from 'lucide-react'

export function AdminDashboardPage({ instructorMode = false }: { instructorMode?: boolean }) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

  const isAdmin = user?.role === 'admin'
  const isInstructor = user?.role === 'instructor'
  const canAuthorCourses = isAdmin || isInstructor

  // Course creation state
  const [courseForm, setCourseForm] = useState({
    title: '',
    slug: '',
    language: 'Python',
    level: 'beginner',
    short_description: '',
    description: '',
    estimated_duration_hours: 10,
    is_published: true,
  })
  const [creatingCourse, setCreatingCourse] = useState(false)

  // Module creation state
  const [moduleForm, setModuleForm] = useState({
    course: '',
    title: '',
    slug: '',
    order: 2,
    is_preview: false,
  })
  const [creatingModule, setCreatingModule] = useState(false)

  // Fetch admin stats
  const { data: statsData } = useQuery({
    queryKey: queryKeys.admin.stats,
    queryFn: () => api.getUserStats(),
    enabled: isAdmin && !instructorMode,
  })

  // Fetch courses list
  const { data: coursesData } = useQuery({
    queryKey: queryKeys.courses.list({ page_size: 50 }),
    queryFn: () => api.getCourses({ page_size: 50 }),
  })

  // Fetch users list (admin only)
  const { data: usersData } = useQuery({
    queryKey: queryKeys.admin.users,
    queryFn: () => api.getUsers(),
    enabled: isAdmin && !instructorMode,
  })

  // Fetch health check
  const { data: healthData } = useQuery({
    queryKey: ['system', 'health'],
    queryFn: () => api.healthCheck(),
  })

  if (user && !canAuthorCourses) {
    return (
      <DashboardLayout>
        <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-8">
          <div className="w-16 h-16 rounded-full bg-error-100 flex items-center justify-center mb-4 text-error-600">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-navy-900 mb-2">Access Restricted</h1>
          <p className="text-text-muted max-w-md mb-6">
            The Console is reserved for administrators and instructors. Your account ({user.email}) has role{' '}
            <code className="text-primary-600 font-semibold">{user.role}</code>.
          </p>
          <Button asChild>
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </DashboardLayout>
    )
  }

  if (user && !instructorMode && !isAdmin) {
    return (
      <DashboardLayout>
        <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-8">
          <div className="w-16 h-16 rounded-full bg-error-100 flex items-center justify-center mb-4 text-error-600">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-navy-900 mb-2">Admin Access Required</h1>
          <p className="text-text-muted max-w-md mb-6">
            Use the Instructor Studio to author and manage courses.
          </p>
          <Button asChild>
            <Link to="/instructor">Go to Instructor Studio</Link>
          </Button>
        </div>
      </DashboardLayout>
    )
  }

  const stats = statsData?.data || {
    total_users: 0,
    active_users: 0,
    new_users_30d: 0,
    by_role: { student: 0, instructor: 0, admin: 0 },
    verified_emails: 0,
    with_subscription: 0,
  }

  const courses = coursesData?.results || coursesData?.data || (Array.isArray(coursesData) ? coursesData : [])
  const usersList = usersData?.results || usersData?.data || (Array.isArray(usersData) ? usersData : [])

  const slugify = (val: string) =>
    val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!courseForm.title || !courseForm.description) {
      toast.error('Title and description are required')
      return
    }
    setCreatingCourse(true)
    try {
      await api.createCourse({
        ...courseForm,
        slug: courseForm.slug || slugify(courseForm.title),
      })
      toast.success('Course created!')
      setCourseForm({
        title: '',
        slug: '',
        language: 'Python',
        level: 'beginner',
        short_description: '',
        description: '',
        estimated_duration_hours: 10,
        is_published: true,
      })
      queryClient.invalidateQueries({ queryKey: ['courses'] })
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to create course')
    } finally {
      setCreatingCourse(false)
    }
  }

  const handleTogglePublish = async (course: any) => {
    try {
      await api.updateCourse(course.slug, { is_published: !course.is_published })
      toast.success(course.is_published ? 'Course moved to draft' : 'Course published!')
      queryClient.invalidateQueries({ queryKey: ['courses'] })
    } catch {
      toast.error('Failed to update publish status')
    }
  }

  const handleDeleteCourse = async (course: any) => {
    if (!confirm(`Delete course "${course.title}"?`)) return
    try {
      await api.deleteCourse(course.slug)
      toast.success('Course deleted')
      queryClient.invalidateQueries({ queryKey: ['courses'] })
    } catch {
      toast.error('Failed to delete course')
    }
  }

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!moduleForm.course || !moduleForm.title) {
      toast.error('Select a course and enter module title')
      return
    }
    setCreatingModule(true)
    try {
      await api.createModule({
        course: Number(moduleForm.course),
        title: moduleForm.title,
        slug: moduleForm.slug || slugify(moduleForm.title),
        order: Number(moduleForm.order),
        is_preview: moduleForm.is_preview,
      })
      toast.success('Module added!')
      setModuleForm({ course: '', title: '', slug: '', order: 2, is_preview: false })
      queryClient.invalidateQueries({ queryKey: ['courses'] })
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to create module')
    } finally {
      setCreatingModule(false)
    }
  }

  const handleToggleSubscription = async (targetUser: any) => {
    try {
      const res = await api.toggleUserSubscription(targetUser.id)
      toast.success(res.message || 'Subscription updated')
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.users })
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats })
    } catch {
      toast.error('Failed to update subscription')
    }
  }

  const handleRoleChange = async (targetUser: any, newRole: string) => {
    try {
      await api.adminUpdateUser(targetUser.id, { role: newRole })
      toast.success(`Updated ${targetUser.email} to ${newRole}`)
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.users })
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats })
    } catch {
      toast.error('Failed to update role')
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-6 border-b border-border-primary">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-3xl font-extrabold text-navy-900">
                {instructorMode ? 'Instructor Studio' : 'Platform Administration'}
              </h1>
              <Badge variant={instructorMode ? 'primary' : 'error'} className="flex items-center gap-1 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" />
                {instructorMode ? 'Instructor' : 'Admin'}
              </Badge>
            </div>
            <p className="text-text-muted">
              {instructorMode
                ? 'Author courses, structure curriculum modules, and manage published tracks.'
                : 'Real-time platform metrics, course operations, user subscriptions, and database tools.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && (
              <Button variant="outline" asChild className="gap-2">
                <a href="http://localhost:8000/admin/" target="_blank" rel="noopener noreferrer">
                  <span>Django Admin Portal</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            )}
            <Button asChild className="gap-2">
              <Link to="/courses">
                <span>View Public Catalog</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <Tabs defaultValue={instructorMode ? 'courses' : 'overview'} className="w-full">
          <TabsList className="grid w-full max-w-lg grid-cols-3">
            {!instructorMode && <TabsTrigger value="overview">Overview</TabsTrigger>}
            <TabsTrigger value="courses">Courses & Curriculum</TabsTrigger>
            {!instructorMode && <TabsTrigger value="users">Users & Subscriptions</TabsTrigger>}
          </TabsList>

          {!instructorMode && (
            <TabsContent value="overview" className="mt-6 space-y-8">
              {/* Primary Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-text-muted">Total Accounts</span>
                    <div className="w-9 h-9 rounded-lg bg-teal-100 flex items-center justify-center text-primary-600">
                      <Users className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="text-3xl font-extrabold text-navy-900">{stats.total_users}</div>
                  <p className="text-xs text-text-muted mt-1">
                    {stats.active_users} active ({stats.new_users_30d} new past 30d)
                  </p>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-text-muted">Active Subscriptions</span>
                    <div className="w-9 h-9 rounded-lg bg-success-100 flex items-center justify-center text-success-600">
                      <CreditCard className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="text-3xl font-extrabold text-navy-900">{stats.with_subscription}</div>
                  <p className="text-xs text-success-600 mt-1">OTT all-course access active</p>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-text-muted">Courses Available</span>
                    <div className="w-9 h-9 rounded-lg bg-teal-100 flex items-center justify-center text-navy-900">
                      <BookOpen className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="text-3xl font-extrabold text-navy-900">{courses.length}</div>
                  <p className="text-xs text-text-muted mt-1">Published & draft tracks</p>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-text-muted">Verified Accounts</span>
                    <div className="w-9 h-9 rounded-lg bg-warning-100 flex items-center justify-center text-warning-600">
                      <CheckCircle className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="text-3xl font-extrabold text-navy-900">{stats.verified_emails}</div>
                  <p className="text-xs text-text-muted mt-1">Verified email addresses</p>
                </Card>
              </div>

              {/* Roles & Architecture */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="p-6 lg:col-span-1">
                  <h2 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
                    <GraduationCap className="h-5 w-5 text-primary-600" />
                    Accounts by Role
                  </h2>
                  <div className="space-y-3">
                    {[
                      { label: 'Students', sub: 'Learners & subscribers', count: stats.by_role?.student ?? 0, badge: 'S' },
                      { label: 'Instructors', sub: 'Curriculum creators', count: stats.by_role?.instructor ?? 0, badge: 'I' },
                      { label: 'Administrators', sub: 'Full operational control', count: stats.by_role?.admin ?? 0, badge: 'A' },
                    ].map((r) => (
                      <div key={r.label} className="flex items-center justify-between p-3 rounded-xl bg-bg-secondary border border-border-primary">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs">
                            {r.badge}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-navy-900">{r.label}</p>
                            <p className="text-xs text-text-muted">{r.sub}</p>
                          </div>
                        </div>
                        <span className="text-base font-extrabold text-navy-900">{r.count}</span>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-6 lg:col-span-2">
                  <h2 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
                    <Server className="h-5 w-5 text-primary-600" />
                    Service Status & Architecture
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-navy-900 flex items-center gap-2">
                          <Activity className="h-4 w-4 text-success-600" /> API Gateway
                        </span>
                        <Badge variant="success">{healthData?.status === 'healthy' ? 'Online (200)' : 'Active'}</Badge>
                      </div>
                      <p className="text-xs text-text-muted">Django REST Framework v5.2 on port 8000</p>
                    </div>

                    <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-navy-900 flex items-center gap-2">
                          <Database className="h-4 w-4 text-primary-600" /> Database Engine
                        </span>
                        <Badge variant="primary">SQLite Testing Active</Badge>
                      </div>
                      <p className="text-xs text-text-muted">Local testing DB; PostgreSQL production-ready</p>
                    </div>

                    <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-navy-900 flex items-center gap-2">
                          <KeyRound className="h-4 w-4 text-warning-600" /> Auth & Security
                        </span>
                        <Badge variant="outline">SimpleJWT Rotation</Badge>
                      </div>
                      <p className="text-xs text-text-muted">Bearer authentication + refresh rotation</p>
                    </div>

                    <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-navy-900 flex items-center gap-2">
                          <Layers className="h-4 w-4 text-primary-600" /> OTT Subscription Rule
                        </span>
                        <Badge variant="success">Enforced</Badge>
                      </div>
                      <p className="text-xs text-text-muted">Subscribers unlock 100% of courses platform-wide</p>
                    </div>
                  </div>
                </Card>
              </div>
            </TabsContent>
          )}

          {/* Course Authoring & Inventory Tab */}
          <TabsContent value="courses" className="mt-6 space-y-6">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">Course Catalog Inventory</h2>
                  <p className="text-sm text-text-muted">Manage visibility, inspect curriculum, or delete tracks</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-bg-secondary text-text-muted text-xs uppercase tracking-wider border-b border-border-primary">
                    <tr>
                      <th className="px-4 py-3">Course Title</th>
                      <th className="px-4 py-3">Language</th>
                      <th className="px-4 py-3">Level</th>
                      <th className="px-4 py-3">Curriculum</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-primary">
                    {courses.map((course: any) => (
                      <tr key={course.id} className="hover:bg-bg-secondary/60 transition-colors">
                        <td className="px-4 py-3.5 font-semibold text-navy-900">{course.title}</td>
                        <td className="px-4 py-3.5"><Badge variant="primary">{course.language}</Badge></td>
                        <td className="px-4 py-3.5 text-text-secondary capitalize">{course.level}</td>
                        <td className="px-4 py-3.5 text-text-secondary">
                          {course.module_count} modules / {course.lesson_count ?? course.total_lessons ?? 0} lessons
                        </td>
                        <td className="px-4 py-3.5">
                          {course.is_published ? <Badge variant="success">Published</Badge> : <Badge variant="warning">Draft</Badge>}
                        </td>
                        <td className="px-4 py-3.5 text-right space-x-2">
                          <Button size="sm" variant="ghost" onClick={() => handleTogglePublish(course)}>
                            {course.is_published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <Link to={`/courses/${course.slug}`}>View</Link>
                          </Button>
                          <Button size="sm" variant="ghost" className="text-error-600" onClick={() => handleDeleteCourse(course)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Create Course */}
              <Card className="p-6">
                <h3 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
                  <Plus className="h-5 w-5 text-primary-600" /> Create New Course
                </h3>
                <form onSubmit={handleCreateCourse} className="space-y-4">
                  <Input
                    label="Course Title"
                    value={courseForm.title}
                    onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value, slug: slugify(e.target.value) })}
                    placeholder="e.g. Go Systems & Concurrency"
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <Input
                      label="Language"
                      value={courseForm.language}
                      onChange={(e) => setCourseForm({ ...courseForm, language: e.target.value })}
                      placeholder="Python"
                    />
                    <div>
                      <label className="block text-sm font-medium text-text-secondary mb-1.5">Level</label>
                      <select
                        value={courseForm.level}
                        onChange={(e) => setCourseForm({ ...courseForm, level: e.target.value })}
                        className="w-full rounded-lg bg-white border border-border-primary px-4 py-2.5 text-sm text-navy-900"
                      >
                        <option value="beginner">Beginner</option>
                        <option value="intermediate">Intermediate</option>
                        <option value="advanced">Advanced</option>
                      </select>
                    </div>
                  </div>
                  <Input
                    label="Short Description"
                    value={courseForm.short_description}
                    onChange={(e) => setCourseForm({ ...courseForm, short_description: e.target.value })}
                    placeholder="Concise one-line course summary"
                  />
                  <Textarea
                    label="Full Description"
                    value={courseForm.description}
                    onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                    placeholder="Detailed syllabus and learning outcomes..."
                  />
                  <label className="flex items-center gap-2 text-sm text-navy-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={courseForm.is_published}
                      onChange={(e) => setCourseForm({ ...courseForm, is_published: e.target.checked })}
                    />
                    Publish immediately
                  </label>
                  <Button type="submit" isLoading={creatingCourse}>
                    Create Course
                  </Button>
                </form>
              </Card>

              {/* Add Module */}
              <Card className="p-6">
                <h3 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
                  <Layers className="h-5 w-5 text-primary-600" /> Add Module to Course
                </h3>
                <form onSubmit={handleCreateModule} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-text-secondary mb-1.5">Target Course</label>
                    <select
                      value={moduleForm.course}
                      onChange={(e) => setModuleForm({ ...moduleForm, course: e.target.value })}
                      className="w-full rounded-lg bg-white border border-border-primary px-4 py-2.5 text-sm text-navy-900"
                    >
                      <option value="">Select a course...</option>
                      {courses.map((c: any) => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label="Module Title"
                    value={moduleForm.title}
                    onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value, slug: slugify(e.target.value) })}
                    placeholder="Module 2: Memory & Concurrency"
                  />
                  <Input
                    label="Order"
                    type="number"
                    min={1}
                    value={moduleForm.order}
                    onChange={(e) => setModuleForm({ ...moduleForm, order: Number(e.target.value) })}
                  />
                  <label className="flex items-center gap-2 text-sm text-navy-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={moduleForm.is_preview}
                      onChange={(e) => setModuleForm({ ...moduleForm, is_preview: e.target.checked })}
                    />
                    Free preview module
                  </label>
                  <Button type="submit" variant="outline" isLoading={creatingModule}>
                    Add Module
                  </Button>
                </form>
              </Card>
            </div>
          </TabsContent>

          {/* Users & Subscriptions Tab (Admin Only) */}
          {!instructorMode && (
            <TabsContent value="users" className="mt-6">
              <Card className="p-6">
                <div className="mb-5">
                  <h2 className="text-lg font-bold text-navy-900">User Accounts & OTT Subscriptions</h2>
                  <p className="text-sm text-text-muted">Manage user roles and grant/revoke all-access subscriptions for testing</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-bg-secondary text-text-muted text-xs uppercase tracking-wider border-b border-border-primary">
                      <tr>
                        <th className="px-4 py-3">User</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">OTT Access</th>
                        <th className="px-4 py-3 text-right">Subscription Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-primary">
                      {usersList.map((u: any) => (
                        <tr key={u.id} className="hover:bg-bg-secondary/60 transition-colors">
                          <td className="px-4 py-3.5 font-semibold text-navy-900">
                            {u.full_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || 'User'}
                          </td>
                          <td className="px-4 py-3.5 text-text-secondary">{u.email}</td>
                          <td className="px-4 py-3.5">
                            <select
                              value={u.role}
                              onChange={(e) => handleRoleChange(u, e.target.value)}
                              className="rounded-md border border-border-primary bg-white px-2.5 py-1 text-xs font-semibold text-navy-900"
                            >
                              <option value="student">student</option>
                              <option value="instructor">instructor</option>
                              <option value="admin">admin</option>
                            </select>
                          </td>
                          <td className="px-4 py-3.5">
                            {u.has_active_subscription ? (
                              <Badge variant="success">Active Pass</Badge>
                            ) : (
                              <Badge variant="ghost">Free / Unsubscribed</Badge>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <Button
                              size="sm"
                              variant={u.has_active_subscription ? 'outline' : 'primary'}
                              onClick={() => handleToggleSubscription(u)}
                            >
                              {u.has_active_subscription ? 'Revoke Access' : 'Grant All-Access'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
