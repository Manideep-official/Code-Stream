'use client'

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs'
import { Progress } from '../../components/ui/Progress'
import { Avatar } from '../../components/ui/Avatar'
import { MainLayout } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useAuthStore } from '../../store'
import { Calendar, Trophy, BookOpen, CheckCircle, Clock, Edit, Globe, ExternalLink, PlayCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { formatDate, formatDurationShort, cn } from '../../lib/utils'

export function ProfilePage() {
  const { user, updateUser } = useAuthStore()
  const [editing, setEditing] = useState(false)
  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    bio: user?.bio || '',
    avatar: user?.avatar || '',
    country: user?.country || '',
    phone: user?.phone || '',
  })

  const { data: enrollmentsData } = useQuery({
    queryKey: queryKeys.enrollments.list,
    queryFn: () => api.getMyEnrollments(),
  })

  const { data: certificatesData } = useQuery({
    queryKey: queryKeys.certificates.list,
    queryFn: () => api.getCertificates(),
  })

  const { data: progressData } = useQuery({
    queryKey: queryKeys.progress.list,
    queryFn: () => api.getAllProgress(),
  })

  const enrollments = enrollmentsData?.data || enrollmentsData?.results || (Array.isArray(enrollmentsData) ? enrollmentsData : [])
  const certificates = certificatesData?.data || certificatesData?.results || (Array.isArray(certificatesData) ? certificatesData : [])
  const progressList = progressData?.data || progressData?.results || (Array.isArray(progressData) ? progressData : [])

  const completedCourses = enrollments.filter((e: any) => e.completion_percentage === 100)
  const totalSecondsWatched = progressList.reduce((acc: number, p: any) => acc + (p.watch_time_seconds || 0), 0)
  const hoursLearned = (totalSecondsWatched / 3600).toFixed(1)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await api.updateProfile(formData)
      if (response.success) {
        updateUser(response.data)
        setEditing(false)
        toast.success('Profile updated')
      } else {
        toast.error(response.error?.message || 'Failed to update')
      }
    } catch {
      toast.error('Failed to update profile')
    }
  }

  const handleCancel = () => {
    setFormData({
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      email: user?.email || '',
      bio: user?.bio || '',
      avatar: user?.avatar || '',
      country: user?.country || '',
      phone: user?.phone || '',
    })
    setEditing(false)
  }

  return (
    <MainLayout>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-4xl">
        {/* Profile Header */}
        <Card className="mb-6" padding="none">
          <div className="flex flex-col lg:flex-row lg:items-center gap-6 p-6">
            <Avatar
              src={user?.avatar}
              name={user?.full_name || user?.email}
              size="2xl"
              status={user?.has_active_subscription ? 'online' : 'offline'}
            />
            <div className="flex-1 text-center lg:text-left">
              <div className="flex flex-wrap items-center gap-2 justify-center lg:justify-start mb-2">
                <h1 className="text-3xl font-bold text-navy-900">{user?.full_name || user?.email}</h1>
                {user?.has_active_subscription && (
                  <Badge variant="success" className="gap-1">
                    <CheckCircle className="h-3 w-3" />
                    Active Subscriber
                  </Badge>
                )}
                {user?.role === 'instructor' && <Badge variant="primary">Instructor</Badge>}
                {user?.role === 'admin' && <Badge variant="error">Admin</Badge>}
              </div>
              <p className="text-text-secondary mb-2">{user?.email}</p>
              {user?.bio && <p className="text-sm text-text-muted mb-3">{user.bio}</p>}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 text-sm text-text-muted">
                <span className="flex items-center gap-1"><Calendar className="h-4 w-4" /> Joined {user?.created_at ? formatDate(user.created_at) : 'recently'}</span>
                <span className="flex items-center gap-1"><Globe className="h-4 w-4" /> {user?.country || 'Global'}</span>
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setEditing(!editing)}>
                <Edit className="h-4 w-4 mr-2" /> {editing ? 'Close' : 'Edit Profile'}
              </Button>
              <Button asChild variant="primary">
                <Link to="/settings">Settings</Link>
              </Button>
            </div>
          </div>

          {editing && (
            <form onSubmit={handleSave} className="p-6 border-t border-border-primary space-y-4 bg-bg-secondary/50">
              <div className="grid grid-cols-2 gap-4">
                <Input label="First Name" value={formData.first_name} onChange={(e) => setFormData({ ...formData, first_name: e.target.value })} />
                <Input label="Last Name" value={formData.last_name} onChange={(e) => setFormData({ ...formData, last_name: e.target.value })} />
              </div>
              <Input label="Email" type="email" value={formData.email} disabled />
              <Input label="Bio" value={formData.bio} onChange={(e) => setFormData({ ...formData, bio: e.target.value })} placeholder="Tell us about yourself..." />
              <div className="grid grid-cols-2 gap-4">
                <Input label="Country (2-letter)" value={formData.country} maxLength={2} onChange={(e) => setFormData({ ...formData, country: e.target.value.toUpperCase() })} placeholder="US" />
                <Input label="Phone" type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+1 (555) 000-0000" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="ghost" onClick={handleCancel}>Cancel</Button>
                <Button type="submit">Save Changes</Button>
              </div>
            </form>
          )}
        </Card>

        {/* Real Stats Overview */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard label="Courses Enrolled" value={enrollments.length} icon={BookOpen} color="text-primary-600" />
          <StatCard label="Completed" value={completedCourses.length} icon={CheckCircle} color="text-success-500" />
          <StatCard label="Certificates" value={certificates.length} icon={Trophy} color="text-warning-500" />
          <StatCard label="Hours Watched" value={hoursLearned} icon={Clock} color="text-navy-900" suffix="h" />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Recent Activity</TabsTrigger>
            <TabsTrigger value="courses">My Courses</TabsTrigger>
            <TabsTrigger value="certificates">Certificates</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6">
            <Card>
              <h3 className="font-bold text-navy-900 mb-4">Recent Lesson Progress</h3>
              {progressList.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-text-muted mb-4">No lesson activity recorded yet.</p>
                  <Button asChild size="sm"><Link to="/courses">Start a Course</Link></Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {progressList.slice(0, 6).map((item: any) => (
                    <Link
                      key={item.id}
                      to={`/courses/${item.course_slug}/learn?lesson=${item.lesson}`}
                      className="flex items-start gap-4 p-4 hover:bg-bg-secondary rounded-xl border border-border-primary transition-colors"
                    >
                      <div className="w-10 h-10 rounded-lg bg-teal-100 text-primary-600 flex items-center justify-center flex-shrink-0">
                        {item.completed ? <CheckCircle className="h-5 w-5 text-success-500" /> : <PlayCircle className="h-5 w-5" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-navy-900 truncate">{item.lesson_title}</p>
                        <p className="text-xs text-text-muted">{item.course_title} • {formatDurationShort(item.watch_time_seconds || 0)} watched</p>
                        <Progress value={item.completion_percentage || 0} size="sm" className="mt-2" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="courses" className="mt-6">
            <Card>
              <h3 className="font-bold text-navy-900 mb-4">Enrolled Courses</h3>
              {enrollments.length === 0 ? (
                <p className="text-text-muted py-6 text-center">You haven't enrolled in any courses yet.</p>
              ) : (
                <div className="space-y-4">
                  {enrollments.map((enrollment: any) => (
                    <Link
                      key={enrollment.id}
                      to={`/courses/${enrollment.course?.slug}`}
                      className="flex items-center gap-4 p-4 bg-bg-secondary hover:bg-bg-hover rounded-xl border border-border-primary transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-navy-900 truncate">{enrollment.course?.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant={enrollment.completion_percentage === 100 ? 'success' : 'primary'} size="sm">
                            {enrollment.completion_percentage}%
                          </Badge>
                          <span className="text-xs text-text-muted">
                            {enrollment.lessons_completed}/{enrollment.total_lessons} lessons
                          </span>
                        </div>
                        <Progress value={enrollment.completion_percentage || 0} size="sm" className="mt-2" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="certificates" className="mt-6">
            <Card>
              <h3 className="font-bold text-navy-900 mb-4">Earned Certificates</h3>
              {certificates.length === 0 ? (
                <p className="text-text-muted py-6 text-center">Complete a course 100% to automatically earn your verified certificate.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {certificates.map((cert: any) => (
                    <Card key={cert.id} className="p-4">
                      <div className="flex items-center justify-between mb-3">
                        <Trophy className="h-8 w-8 text-warning-500" />
                        <Badge variant="success">Verified</Badge>
                      </div>
                      <h4 className="font-bold text-navy-900">{cert.course_title}</h4>
                      <p className="text-xs text-text-muted mb-1">Issued: {formatDate(cert.issued_at)}</p>
                      <p className="text-xs text-text-muted font-mono mb-3">{cert.certificate_id}</p>
                      <Button variant="outline" size="sm" className="w-full" asChild>
                        <Link to={`/verify/${cert.certificate_id}`}>
                          Verify <ExternalLink className="h-3.5 w-3.5 ml-1" />
                        </Link>
                      </Button>
                    </Card>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  )
}

function StatCard({ label, value, icon: Icon, color, suffix = '' }: { label: string; value: number | string; icon: any; color: string; suffix?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-text-muted uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1">{value}{suffix}</p>
        </div>
        <Icon className={cn('h-8 w-8', color)} />
      </div>
    </Card>
  )
}
