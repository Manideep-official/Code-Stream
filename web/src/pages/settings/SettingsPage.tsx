'use client'

import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs'
import { MainLayout } from '../../components/layout'
import { api } from '../../services/api'
import { useAuthStore } from '../../store'
import { User, Mail, Lock, Globe, Bell, Palette, Moon, Sun, Monitor, Save, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { cn } from '../../lib/utils'

export function SettingsPage() {
  const { user, updateUser, updatePreferences, logout } = useAuthStore()
  const [activeTab, setActiveTab] = useState<'profile' | 'preferences' | 'notifications' | 'security'>('profile')
  const [saving, setSaving] = useState(false)
  const [showSessions, setShowSessions] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const [profileData, setProfileData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    bio: user?.bio || '',
    avatar: user?.avatar || '',
    country: user?.country || '',
    phone: user?.phone || '',
  })

  const [preferences, setPreferences] = useState({
    theme: user?.preferences?.theme || 'system',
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

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const response = await api.updateProfile(profileData)
      if (response.success) {
        updateUser(response.data)
        toast.success('Profile updated successfully')
      } else {
        toast.error(response.error?.message || 'Failed to update profile')
      }
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const handlePreferencesSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const response = await api.updateProfile({ preferences })
      if (response.success) {
        updatePreferences(preferences)
        // Apply theme change immediately
        document.documentElement.classList.remove('light', 'dark')
        document.documentElement.classList.add(preferences.theme === 'system'
          ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
          : preferences.theme)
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
    if (passwordData.new_password !== passwordData.confirm_password) {
      toast.error('Passwords do not match')
      return
    }
    if (passwordData.new_password.length < 8) {
      toast.error('Password must be at least 8 characters')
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
        toast.success('Password changed successfully')
        setPasswordData({ current_password: '', new_password: '', confirm_password: '' })
      } else {
        toast.error(response.error?.message || 'Failed to change password')
      }
    } catch {
      toast.error('Failed to change password')
    } finally {
      setSaving(false)
    }
  }

  return (
    <MainLayout>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-text-primary">Settings</h1>
          <p className="text-text-secondary">Manage your account settings and preferences</p>
        </div>

        <Tabs defaultValue="profile" onValueChange={(val) => setActiveTab(val as any)} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="profile"><User className="h-4 w-4 mr-2" /> Profile</TabsTrigger>
            <TabsTrigger value="preferences"><Palette className="h-4 w-4 mr-2" /> Preferences</TabsTrigger>
            <TabsTrigger value="notifications"><Bell className="h-4 w-4 mr-2" /> Notifications</TabsTrigger>
            <TabsTrigger value="security"><Lock className="h-4 w-4 mr-2" /> Security</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="mt-6">
            <Card>
              <form onSubmit={handleProfileSubmit} className="space-y-6">
                <div className="flex items-center gap-6">
                  <div className="relative">
                    <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center text-white font-bold text-2xl">
                      {profileData.first_name?.[0] || profileData.email?.[0] || 'U'}
                    </div>
                    <label className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-bg-tertiary border border-border-primary flex items-center justify-center cursor-pointer">
                      <input type="file" accept="image/*" className="sr-only" onChange={(e) => { /* handle avatar upload */ }} />
                      <span className="text-text-secondary">Change</span>
                    </label>
                  </div>
                  <div className="flex-1 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <Input label="First Name" value={profileData.first_name} onChange={(e) => setProfileData({...profileData, first_name: e.target.value})} placeholder="John" />
                      <Input label="Last Name" value={profileData.last_name} onChange={(e) => setProfileData({...profileData, last_name: e.target.value})} placeholder="Doe" />
                    </div>
                    <Input label="Email" type="email" value={profileData.email} onChange={(e) => setProfileData({...profileData, email: e.target.value})} placeholder="you@example.com" leftIcon={<Mail className="h-5 w-5" />} />
                    <Input label="Bio" value={profileData.bio} onChange={(e) => setProfileData({...profileData, bio: e.target.value})} placeholder="Tell us about yourself..." />
                    <div className="grid grid-cols-2 gap-4">
                      <Input label="Country" value={profileData.country} onChange={(e) => setProfileData({...profileData, country: e.target.value})} placeholder="US" leftIcon={<Globe className="h-5 w-5" />} />
                      <Input label="Phone" type="tel" value={profileData.phone} onChange={(e) => setProfileData({...profileData, phone: e.target.value})} placeholder="+1 (555) 000-0000" />
                    </div>
                  </div>
                </div>
                <Button type="submit" className="w-full sm:w-auto" isLoading={saving}>
                  <Save className="h-4 w-4 mr-2" /> Save Changes
                </Button>
              </form>
            </Card>
          </TabsContent>

          <TabsContent value="preferences" className="mt-6">
            <form id="preferences-form" onSubmit={handlePreferencesSubmit} className="space-y-8">
              <Card>
                <h3 className="font-semibold text-text-primary mb-4">Appearance</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-text-secondary mb-2">Theme</label>
                    <div className="grid grid-cols-3 gap-3">
                      {['light', 'dark', 'system'].map((theme) => (
                        <label key={theme} className={cn('p-4 rounded-lg border-2 cursor-pointer transition-colors', preferences.theme === theme ? 'border-primary-500 bg-primary-500/10' : 'border-border-primary hover:border-primary-500/50')}>
                          <input type="radio" name="theme" value={theme} checked={preferences.theme === theme} onChange={(e) => setPreferences({...preferences, theme: e.target.value as 'dark' | 'light' | 'system'})} className="sr-only" />
                          <div className="flex flex-col items-center gap-2">
                            {theme === 'light' && <Sun className="h-6 w-6" />}
                            {theme === 'dark' && <Moon className="h-6 w-6" />}
                            {theme === 'system' && <Monitor className="h-6 w-6" />}
                            <span className="font-medium capitalize">{theme}</span>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-text-secondary mb-2">Language</label>
                    <select value={preferences.language} onChange={(e) => setPreferences({...preferences, language: e.target.value})} className="w-full px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20">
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
                </div>
              </Card>

              <Card>
                <h3 className="font-semibold text-text-primary mb-4">Playback</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-text-secondary mb-2">Default Speed</label>
                    <select value={preferences.playback_speed} onChange={(e) => setPreferences({...preferences, playback_speed: parseFloat(e.target.value)})} className="w-full px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20">
                      <option value="0.5">0.5x</option>
                      <option value="0.75">0.75x</option>
                      <option value="1">1x (Normal)</option>
                      <option value="1.25">1.25x</option>
                      <option value="1.5">1.5x</option>
                      <option value="2">2x</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-text-secondary mb-2">Default Quality</label>
                    <select value={preferences.playback_quality} onChange={(e) => setPreferences({...preferences, playback_quality: e.target.value})} className="w-full px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-text-primary focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20">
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
            </form>

            <Button type="submit" form="preferences-form" className="w-full sm:w-auto" isLoading={saving}>
              <Save className="h-4 w-4 mr-2" /> Save Preferences
            </Button>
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
              <h3 className="font-semibold text-text-primary mb-4">Change Password</h3>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <Input label="Current Password" type="password" name="current_password" value={passwordData.current_password} onChange={(e) => setPasswordData({...passwordData, current_password: e.target.value})} placeholder="••••••••" autoComplete="current-password" leftIcon={<Lock className="h-5 w-5" />} />
                <Input label="New Password" type="password" name="new_password" value={passwordData.new_password} onChange={(e) => setPasswordData({...passwordData, new_password: e.target.value})} placeholder="••••••••" autoComplete="new-password" leftIcon={<Lock className="h-5 w-5" />} />
                <Input label="Confirm New Password" type="password" name="confirm_password" value={passwordData.confirm_password} onChange={(e) => setPasswordData({...passwordData, confirm_password: e.target.value})} placeholder="••••••••" autoComplete="new-password" leftIcon={<Lock className="h-5 w-5" />} />
                <Button type="submit" className="w-full sm:w-auto" isLoading={saving}>
                  <Save className="h-4 w-4 mr-2" /> Change Password
                </Button>
              </form>
            </Card>

            <Card className="mt-6">
              <h3 className="font-semibold text-text-primary mb-2">Active Sessions</h3>
              <p className="text-text-secondary text-sm mb-4">Manage your active login sessions across devices</p>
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
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter password to confirm"
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      onClick={async () => {
                        try {
                          await api.deleteAccount(deletePassword)
                          toast.success('Account deactivated')
                          await logout()
                          window.location.href = '/login'
                        } catch {
                          toast.error('Invalid password')
                        }
                      }}
                    >
                      Confirm Deactivation
                    </Button>
                    <Button variant="ghost" onClick={() => { setShowDeleteConfirm(false); setDeletePassword('') }}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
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