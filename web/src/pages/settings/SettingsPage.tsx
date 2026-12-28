'use client'

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs'
import { DashboardLayout } from '../../components/layout'
import { api } from '../../services/api'
import { useAuthStore } from '../../store'
import { User, Mail, Phone, Lock, Bell, Palette, Save, ShieldCheck, KeyRound, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'

export function SettingsPage() {
  const { user, hasActiveSubscription, updatePreferences, setAccessToken, logout } = useAuthStore()
  const [saving, setSaving] = useState(false)
  const [showSessions, setShowSessions] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [showDeletePassword, setShowDeletePassword] = useState(false)

  const [preferences, setPreferences] = useState({
    language: user?.preferences?.language || 'en',
    email_notifications: user?.preferences?.notifications?.email ?? true,
    push_notifications: user?.preferences?.notifications?.push ?? true,
    marketing_emails: user?.preferences?.notifications?.marketing ?? false,
    playback_speed: user?.preferences?.playback?.speed || 1,
    playback_quality: user?.preferences?.playback?.quality || 'auto',
    autoplay: user?.preferences?.playback?.autoplay ?? true,
  })

  const [passwordData, setPasswordData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  })

  const handlePreferencesSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const nestedPreferences = {
      theme: 'light' as const,
      language: preferences.language,
      notifications: {
        email: preferences.email_notifications,
        push: preferences.push_notifications,
        marketing: preferences.marketing_emails,
      },
      playback: {
        speed: preferences.playback_speed,
        quality: preferences.playback_quality,
        autoplay: preferences.autoplay,
      },
    }
    try {
      const response = await api.updateProfile({ preferences: nestedPreferences })
      if (response.success) {
        updatePreferences(nestedPreferences)
        toast.success('Preferences saved')
      } else {
        toast.error(response.error?.message || 'Failed to save preferences')
      }
    } catch {
      toast.error('Failed to save preferences')
    } finally {
      setSaving(false)
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passwordData.current_password) {
      toast.error('Please enter your current password')
      return
    }
    if (passwordData.new_password !== passwordData.confirm_password) {
      toast.error('Passwords do not match')
      return
    }
    if (passwordData.new_password.length < 8) {
      toast.error('Password must be at least 8 characters')
      return
    }
    if (!/[A-Z]/.test(passwordData.new_password) || !/[a-z]/.test(passwordData.new_password) || !/[0-9]/.test(passwordData.new_password) || !/[!@#$%^&*]/.test(passwordData.new_password)) {
      toast.error('Password must include uppercase, lowercase, number, and special character (!@#$%^&*)')
      return
    }
    setSaving(true)
    try {
      const response = await api.changePassword({
        old_password: passwordData.current_password,
        new_password: passwordData.new_password,
        new_password_confirm: passwordData.confirm_password,
      })
      if (response.success) {
        if (response.data?.access) {
          setAccessToken(response.data.access)
        }
        toast.success('Password changed successfully')
        setPasswordData({ current_password: '', new_password: '', confirm_password: '' })
      } else {
        toast.error(response.error?.message || 'Failed to change password')
      }
    } catch {
      toast.error('Current password is incorrect or update failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl space-y-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-text-primary">Settings</h1>
          <p className="text-text-secondary">View your registered account details, playback preferences, and security settings</p>
        </div>

        <Tabs defaultValue="account" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="account"><User className="h-4 w-4 mr-2" /> Account</TabsTrigger>
            <TabsTrigger value="preferences"><Palette className="h-4 w-4 mr-2" /> Preferences</TabsTrigger>
            <TabsTrigger value="notifications"><Bell className="h-4 w-4 mr-2" /> Notifications</TabsTrigger>
            <TabsTrigger value="security"><Lock className="h-4 w-4 mr-2" /> Security</TabsTrigger>
          </TabsList>

          <TabsContent value="account" className="mt-6">
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-border-primary">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary-500 to-navy-900 flex items-center justify-center text-white font-bold text-xl">
                    {user?.first_name?.[0] || user?.email?.[0] || 'U'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-navy-900">{user?.full_name || user?.email}</h2>
                      <Badge variant={hasActiveSubscription ? 'success' : 'outline'}>
                        {hasActiveSubscription ? 'Subscribed Member' : 'Viewer'}
                      </Badge>
                    </div>
                    <p className="text-sm text-text-muted">{user?.email}</p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted bg-bg-secondary px-3 py-1.5 rounded-full border border-border-primary">
                  <ShieldCheck className="h-4 w-4 text-primary-600" />
                  Identity Locked at Registration
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-text-secondary bg-bg-secondary border border-border-primary rounded-xl px-4 py-3">
                  Your initial account details (First Name, Last Name, Email, and Mobile Number) are permanent for platform security and cannot be modified.
                </p>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Input
                    label="First Name"
                    value={user?.first_name || ''}
                    readOnly
                    disabled
                    leftIcon={<User className="h-5 w-5" />}
                  />
                  <Input
                    label="Last Name"
                    value={user?.last_name || ''}
                    readOnly
                    disabled
                    leftIcon={<User className="h-5 w-5" />}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Input
                    label="Email Address"
                    type="email"
                    value={user?.email || ''}
                    readOnly
                    disabled
                    leftIcon={<Mail className="h-5 w-5" />}
                  />
                  <Input
                    label="Mobile Number"
                    type="tel"
                    value={user?.phone || 'Not provided'}
                    readOnly
                    disabled
                    leftIcon={<Phone className="h-5 w-5" />}
                  />
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="preferences" className="mt-6">
            <form id="preferences-form" onSubmit={handlePreferencesSubmit} className="space-y-6">
              <Card>
                <h3 className="font-semibold text-text-primary mb-4">Language</h3>
                <div>
                  <label htmlFor="pref-language" className="block text-sm font-medium text-text-secondary mb-2">Interface Language</label>
                  <select id="pref-language" value={preferences.language} onChange={(e) => setPreferences({...preferences, language: e.target.value})} className="w-full px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20">
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="de">German</option>
                    <option value="zh">Chinese</option>
                    <option value="ja">Japanese</option>
                    <option value="ko">Korean</option>
                    <option value="pt">Portuguese</option>
                  </select>
                </div>
              </Card>

              <Card>
                <h3 className="font-semibold text-text-primary mb-4">Playback</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pref-speed" className="block text-sm font-medium text-text-secondary mb-2">Default Speed</label>
                    <select id="pref-speed" value={preferences.playback_speed} onChange={(e) => setPreferences({...preferences, playback_speed: parseFloat(e.target.value)})} className="w-full px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20">
                      <option value="0.5">0.5x</option>
                      <option value="0.75">0.75x</option>
                      <option value="1">1x (Normal)</option>
                      <option value="1.25">1.25x</option>
                      <option value="1.5">1.5x</option>
                      <option value="2">2x</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="pref-quality" className="block text-sm font-medium text-text-secondary mb-2">Default Quality</label>
                    <select id="pref-quality" value={preferences.playback_quality} onChange={(e) => setPreferences({...preferences, playback_quality: e.target.value})} className="w-full px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20">
                      <option value="auto">Auto</option>
                      <option value="1080p">1080p</option>
                      <option value="720p">720p</option>
                      <option value="480p">480p</option>
                      <option value="360p">360p</option>
                    </select>
                  </div>
                </div>
                <div className="mt-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={preferences.autoplay} onChange={(e) => setPreferences({...preferences, autoplay: e.target.checked})} className="h-4 w-4 rounded border-border-primary text-primary-600 focus:ring-2 focus:ring-primary-500/20" />
                    <span className="text-text-secondary">Autoplay next lesson</span>
                  </label>
                </div>
              </Card>

              <Button type="submit" form="preferences-form" className="w-full sm:w-auto" isLoading={saving}>
                <Save className="h-4 w-4 mr-2" /> Save Preferences
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="notifications" className="mt-6">
            <form onSubmit={handlePreferencesSubmit} className="space-y-6">
              <Card>
                <h3 className="font-semibold text-text-primary mb-4">Email Notifications</h3>
                <div className="space-y-4">
                  <NotificationToggle label="Course updates" description="New lessons and course announcements" value={preferences.email_notifications} onChange={(v) => setPreferences({...preferences, email_notifications: v})} />
                  <NotificationToggle label="Marketing emails" description="Tips, offers, and product updates" value={preferences.marketing_emails} onChange={(v) => setPreferences({...preferences, marketing_emails: v})} />
                </div>
              </Card>
              <Card>
                <h3 className="font-semibold text-text-primary mb-4">Push Notifications</h3>
                <div className="space-y-4">
                  <NotificationToggle label="Push notifications" description="Receive notifications on your devices" value={preferences.push_notifications} onChange={(v) => setPreferences({...preferences, push_notifications: v})} />
                </div>
              </Card>
              <Button type="submit" isLoading={saving}>
                <Save className="h-4 w-4 mr-2" /> Save Notification Settings
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="security" className="mt-6">
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-semibold text-text-primary">Change Password</h3>
                  <p className="text-sm text-text-muted">Enter your current password to set a new one, or reset it via your verified email.</p>
                </div>
                <Button variant="outline" size="sm" asChild className="shrink-0 gap-1.5">
                  <Link to="/forgot-password">
                    <KeyRound className="h-4 w-4" /> Forgot Password?
                  </Link>
                </Button>
              </div>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <Input
                  label="Previous / Current Password"
                  type={showCurrentPassword ? 'text' : 'password'}
                  name="current_password"
                  value={passwordData.current_password}
                  onChange={(e) => setPasswordData({...passwordData, current_password: e.target.value})}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  leftIcon={<Lock className="h-5 w-5" />}
                  rightIcon={
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      className="text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                      aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                    >
                      {showCurrentPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  }
                />
                <Input
                  label="New Password"
                  type={showNewPassword ? 'text' : 'password'}
                  name="new_password"
                  value={passwordData.new_password}
                  onChange={(e) => setPasswordData({...passwordData, new_password: e.target.value})}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  leftIcon={<Lock className="h-5 w-5" />}
                  rightIcon={
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    >
                      {showNewPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  }
                />
                <Input
                  label="Confirm New Password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="confirm_password"
                  value={passwordData.confirm_password}
                  onChange={(e) => setPasswordData({...passwordData, confirm_password: e.target.value})}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  leftIcon={<Lock className="h-5 w-5" />}
                  rightIcon={
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                      aria-label={showConfirmPassword ? 'Hide confirm new password' : 'Show confirm new password'}
                    >
                      {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  }
                />
                <Button type="submit" className="w-full sm:w-auto" isLoading={saving}>
                  <Save className="h-4 w-4 mr-2" /> Change Password
                </Button>
              </form>
            </Card>

            <Card className="mt-6">
              <h3 className="font-semibold text-text-primary mb-2">Active Sessions</h3>
              <p className="text-text-secondary text-sm mb-4">Maximum 2 simultaneous streaming devices are permitted per account.</p>
              <Button variant="outline" onClick={() => setShowSessions(!showSessions)}>
                {showSessions ? 'Hide Sessions' : 'View Sessions'}
              </Button>
              {showSessions && (
                <div className="mt-4 p-4 rounded-xl bg-bg-secondary border border-border-primary flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-navy-900">Current Desktop Session</p>
                    <p className="text-xs text-text-muted">JWT Bearer Session • Signed in as {user?.email}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-success-100 text-success-700 text-xs font-semibold">Active</span>
                </div>
              )}
            </Card>

            <Card className="mt-6 border-error-500/30">
              <h3 className="font-semibold text-error-600 mb-2">Danger Zone</h3>
              <p className="text-text-secondary text-sm mb-4">Once you deactivate your account, you will be signed out immediately.</p>
              {!showDeleteConfirm ? (
                <Button variant="destructive" onClick={() => setShowDeleteConfirm(true)}>Delete Account</Button>
              ) : (
                <div className="space-y-3 max-w-md pt-2">
                  <Input
                    label="Confirm Current Password"
                    type={showDeletePassword ? 'text' : 'password'}
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter password to confirm"
                    autoComplete="current-password"
                    leftIcon={<Lock className="h-5 w-5" />}
                    rightIcon={
                      <button
                        type="button"
                        onClick={() => setShowDeletePassword(!showDeletePassword)}
                        className="text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                        aria-label={showDeletePassword ? 'Hide delete confirmation password' : 'Show delete confirmation password'}
                      >
                        {showDeletePassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    }
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      disabled={!deletePassword.trim()}
                      isLoading={deleting}
                      onClick={async () => {
                        setDeleting(true)
                        try {
                          await api.deleteAccount(deletePassword)
                          toast.success('Account deactivated')
                          await logout()
                          window.location.href = '/login'
                        } catch {
                          toast.error('Invalid password')
                        } finally {
                          setDeleting(false)
                        }
                      }}
                    >
                      Confirm Deactivation
                    </Button>
                    <Button variant="ghost" disabled={deleting} onClick={() => { setShowDeleteConfirm(false); setDeletePassword(''); setShowDeletePassword(false) }}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}

function NotificationToggle({ label, description, value, onChange }: { label: string; description: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between cursor-pointer">
      <div>
        <p className="font-medium text-text-primary">{label}</p>
        <p className="text-sm text-text-muted">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 rounded border-border-primary text-primary-600 focus:ring-2 focus:ring-primary-500/20"
      />
    </label>
  )
}
