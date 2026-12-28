import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, TextInput } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { Card, Button, Input, Badge, Avatar } from '../../components/ui'
import { User, Mail, Lock, Globe, Bell, Palette, Moon, Sun, Monitor, Save, CreditCard, Settings, LogOut, Edit, ChevronRight, AlertCircle, CheckCircle, Calendar, Eye, EyeOff } from 'lucide-react-native'
import React from 'react'
import { formatDate } from '../../lib/utils'
import type { User as UserType } from '../../types'

export default function SettingsScreen() {
  const router = useRouter()
  const { user, updateUser, updatePreferences, logout } = useAuthStore()
  const [activeTab, setActiveTab] = React.useState<'profile' | 'preferences' | 'notifications' | 'security' | 'billing'>('profile')
  const [saving, setSaving] = React.useState(false)

  const [profileData, setProfileData] = React.useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    bio: user?.bio || '',
    avatar: user?.avatar || '',
    country: user?.country || '',
    phone: user?.phone || '',
  })

  const [preferences, setPreferences] = React.useState({
    theme: user?.preferences?.theme || 'system',
    language: user?.preferences?.language || 'en',
    email_notifications: user?.preferences?.notifications?.email ?? true,
    push_notifications: user?.preferences?.notifications?.push ?? true,
    marketing_emails: user?.preferences?.notifications?.marketing ?? false,
    playback_speed: user?.preferences?.playback?.speed || 1,
    playback_quality: user?.preferences?.playback?.quality || 'auto',
    autoplay: user?.preferences?.playback?.autoplay ?? true,
  })

  const [passwordData, setPasswordData] = React.useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  })
  const [showCurrentPassword, setShowCurrentPassword] = React.useState(false)
  const [showNewPassword, setShowNewPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)

  const handleProfileSubmit = async () => {
    setSaving(true)
    try {
      const response = await api.updateProfile(profileData)
      if (response.success && response.data) {
        updateUser(response.data as Partial<UserType>)
        setSaving(false)
        require('react-native-toast-message').show({ type: 'success', text1: 'Profile updated' })
      } else {
        setSaving(false)
        require('react-native-toast-message').show({ type: 'error', text1: response.error?.message || 'Failed to update' })
      }
    } catch {
      setSaving(false)
      require('react-native-toast-message').show({ type: 'error', text1: 'Failed to update profile' })
    }
  }

  const handlePreferencesSubmit = async () => {
    setSaving(true)
    try {
      const response = await api.updateProfile({ preferences })
      if (response.success) {
        updatePreferences(preferences)
        setSaving(false)
        require('react-native-toast-message').show({ type: 'success', text1: 'Preferences saved' })
      } else {
        setSaving(false)
        require('react-native-toast-message').show({ type: 'error', text1: response.error?.message || 'Failed to save' })
      }
    } catch {
      setSaving(false)
      require('react-native-toast-message').show({ type: 'error', text1: 'Failed to save preferences' })
    }
  }

  const handlePasswordSubmit = async () => {
    if (passwordData.new_password !== passwordData.confirm_password) {
      require('react-native-toast-message').show({ type: 'error', text1: 'Passwords do not match' })
      return
    }
    if (passwordData.new_password.length < 8) {
      require('react-native-toast-message').show({ type: 'error', text1: 'Password must be at least 8 characters' })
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
        setSaving(false)
        setPasswordData({ current_password: '', new_password: '', confirm_password: '' })
        require('react-native-toast-message').show({ type: 'success', text1: 'Password changed' })
      } else {
        setSaving(false)
        require('react-native-toast-message').show({ type: 'error', text1: response.error?.message || 'Failed to change password' })
      }
    } catch {
      setSaving(false)
      require('react-native-toast-message').show({ type: 'error', text1: 'Failed to change password' })
    }
  }

  const handleLogout = async () => {
    await logout()
    router.replace('/auth/login')
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <Avatar
            src={user?.avatar}
            name={user?.full_name || user?.email}
            size="xl"
            status={user?.has_active_subscription ? 'online' : 'offline'}
          />
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user?.full_name || user?.email}</Text>
            <View style={styles.profileBadges}>
              {user?.has_active_subscription && (
                <Badge variant="success" style={styles.profileBadge}>
                  <CheckCircle color="white" size={12} style={styles.badgeIcon} />
                  <Text style={styles.badgeText}>Active Subscriber</Text>
                </Badge>
              )}
              {user?.role === 'instructor' && (
                <Badge variant="primary" style={styles.profileBadge}>
                  <Text style={styles.badgeText}>Instructor</Text>
                </Badge>
              )}
            </View>
            <Text style={styles.profileEmail}>{user?.email}</Text>
            <View style={styles.profileMeta}>
              <Text style={styles.profileMetaItem}>
                <Calendar color="#64748b" size={12} style={styles.metaIcon} />
                <Text>Joined {formatDate(user?.created_at || new Date().toISOString())}</Text>
              </Text>
              <Text style={styles.profileMetaItem}>
                <Globe color="#64748b" size={12} style={styles.metaIcon} />
                <Text>{user?.country || 'Not specified'}</Text>
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={() => setActiveTab('profile')} style={styles.editButton}>
            <Edit color="#3b82f6" size={20} />
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          {['profile', 'preferences', 'notifications', 'security', 'billing'].map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab as any)}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        {activeTab === 'profile' && (
          <View style={styles.tabContent}>
            <Card padding="md">
              <Text style={styles.sectionTitle}>Personal Information</Text>
              <View style={styles.formGrid}>
                <Input
                  label="First Name"
                  value={profileData.first_name}
                  onChangeText={(text) => setProfileData({ ...profileData, first_name: text })}
                  placeholder="John"
                />
                <Input
                  label="Last Name"
                  value={profileData.last_name}
                  onChangeText={(text) => setProfileData({ ...profileData, last_name: text })}
                  placeholder="Doe"
                />
              </View>
              <Input
                label="Email"
                type="email"
                value={profileData.email}
                onChangeText={(text) => setProfileData({ ...profileData, email: text })}
                placeholder="you@example.com"
                disabled
              />
              <Input
                label="Bio"
                value={profileData.bio}
                onChangeText={(text) => setProfileData({ ...profileData, bio: text })}
                placeholder="Tell us about yourself..."
                multiline
                numberOfLines={4}
              />
              <View style={styles.formGrid}>
                <Input
                  label="Country"
                  value={profileData.country}
                  onChangeText={(text) => setProfileData({ ...profileData, country: text })}
                  placeholder="US"
                />
                <Input
                  label="Phone"
                  type="tel"
                  value={profileData.phone}
                  onChangeText={(text) => setProfileData({ ...profileData, phone: text })}
                  placeholder="+1 (555) 000-0000"
                />
              </View>
              <Button style={styles.saveButton} onPress={handleProfileSubmit} disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </Card>
          </View>
        )}

        {activeTab === 'preferences' && (
          <View style={styles.tabContent}>
            <Card padding="md">
              <Text style={styles.sectionTitle}>Appearance</Text>
              <View style={styles.settingItem}>
                <Text style={styles.settingLabel}>Theme</Text>
                <View style={styles.themeSelector}>
                  {['light', 'dark', 'system'].map((theme) => (
                    <TouchableOpacity
                      key={theme}
                      onPress={() => setPreferences({ ...preferences, theme: theme as 'light' | 'dark' | 'system' })}
                      style={[styles.themeOption, preferences.theme === theme && styles.themeOptionActive]}
                    >
                      {theme === 'light' && <Sun color={preferences.theme === theme ? 'white' : '#94a3b8'} size={24} />}
                      {theme === 'dark' && <Moon color={preferences.theme === theme ? 'white' : '#94a3b8'} size={24} />}
                      {theme === 'system' && <Monitor color={preferences.theme === theme ? 'white' : '#94a3b8'} size={24} />}
                      <Text style={[styles.themeOptionText, preferences.theme === theme && styles.themeOptionTextActive]}>{theme.charAt(0).toUpperCase() + theme.slice(1)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <View style={styles.settingItem}>
                <Text style={styles.settingLabel}>Language</Text>
                <View style={styles.selectContainer}>
                  <TextInput
                    style={styles.selectInput}
                    value={preferences.language}
                    onChangeText={(text) => setPreferences({ ...preferences, language: text })}
                    editable={false}
                    caretHidden
                  />
                  <ChevronRight color="#64748b" size={20} />
                </View>
              </View>
            </Card>

            <Card padding="md" style={styles.cardMarginTop}>
              <Text style={styles.sectionTitle}>Playback</Text>
              <View style={styles.settingItem}>
                <Text style={styles.settingLabel}>Default Speed</Text>
                <View style={styles.selectContainer}>
                  <TextInput
                    style={styles.selectInput}
                    value={String(preferences.playback_speed)}
                    onChangeText={(text) => setPreferences({ ...preferences, playback_speed: parseFloat(text) })}
                    editable={false}
                    caretHidden
                  />
                  <ChevronRight color="#64748b" size={20} />
                </View>
              </View>
              <View style={styles.settingItem}>
                <Text style={styles.settingLabel}>Default Quality</Text>
                <View style={styles.selectContainer}>
                  <TextInput
                    style={styles.selectInput}
                    value={preferences.playback_quality}
                    onChangeText={(text) => setPreferences({ ...preferences, playback_quality: text })}
                    editable={false}
                    caretHidden
                  />
                  <ChevronRight color="#64748b" size={20} />
                </View>
              </View>
              <View style={styles.settingItem}>
                <Text style={styles.settingLabel}>Autoplay Next Lesson</Text>
                <Switch
                  value={preferences.autoplay}
                  onValueChange={(value) => setPreferences({ ...preferences, autoplay: value })}
                  trackColor={{ false: '#334155', true: '#3b82f6' }}
                  thumbColor={preferences.autoplay ? '#3b82f6' : '#f8fafc'}
                />
              </View>
            </Card>

            <Button style={styles.saveButton} onPress={handlePreferencesSubmit} disabled={saving}>
              {saving ? 'Saving...' : 'Save Preferences'}
            </Button>
          </View>
        )}

        {activeTab === 'notifications' && (
          <View style={styles.tabContent}>
            <Card padding="md">
              <Text style={styles.sectionTitle}>Email Notifications</Text>
              <NotificationToggle
                label="Course updates"
                description="New lessons and course announcements"
                value={preferences.email_notifications}
                onChange={(v) => setPreferences({ ...preferences, email_notifications: v })}
              />
              <NotificationToggle
                label="Marketing emails"
                description="Tips, offers, and product updates"
                value={preferences.marketing_emails}
                onChange={(v) => setPreferences({ ...preferences, marketing_emails: v })}
              />
            </Card>
            <Card padding="md" style={styles.cardMarginTop}>
              <Text style={styles.sectionTitle}>Push Notifications</Text>
              <NotificationToggle
                label="Push notifications"
                description="Receive notifications on your devices"
                value={preferences.push_notifications}
                onChange={(v) => setPreferences({ ...preferences, push_notifications: v })}
              />
            </Card>
            <Button style={styles.saveButton} onPress={handlePreferencesSubmit} disabled={saving}>
              {saving ? 'Saving...' : 'Save Preferences'}
            </Button>
          </View>
        )}

        {activeTab === 'security' && (
          <View style={styles.tabContent}>
            <Card padding="md">
              <Text style={styles.sectionTitle}>Change Password</Text>
              <Input
                label="Current Password"
                secureTextEntry={!showCurrentPassword}
                value={passwordData.current_password}
                onChangeText={(text) => setPasswordData({ ...passwordData, current_password: text })}
                placeholder="••••••••"
                rightIcon={
                  <TouchableOpacity
                    onPress={() => setShowCurrentPassword(!showCurrentPassword)}
                    accessibilityLabel={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                  >
                    {showCurrentPassword ? <EyeOff color="#64748b" size={20} /> : <Eye color="#64748b" size={20} />}
                  </TouchableOpacity>
                }
              />
              <Input
                label="New Password"
                secureTextEntry={!showNewPassword}
                value={passwordData.new_password}
                onChangeText={(text) => setPasswordData({ ...passwordData, new_password: text })}
                placeholder="••••••••"
                rightIcon={
                  <TouchableOpacity
                    onPress={() => setShowNewPassword(!showNewPassword)}
                    accessibilityLabel={showNewPassword ? 'Hide new password' : 'Show new password'}
                  >
                    {showNewPassword ? <EyeOff color="#64748b" size={20} /> : <Eye color="#64748b" size={20} />}
                  </TouchableOpacity>
                }
              />
              <Input
                label="Confirm New Password"
                secureTextEntry={!showConfirmPassword}
                value={passwordData.confirm_password}
                onChangeText={(text) => setPasswordData({ ...passwordData, confirm_password: text })}
                placeholder="••••••••"
                rightIcon={
                  <TouchableOpacity
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    accessibilityLabel={showConfirmPassword ? 'Hide confirm new password' : 'Show confirm new password'}
                  >
                    {showConfirmPassword ? <EyeOff color="#64748b" size={20} /> : <Eye color="#64748b" size={20} />}
                  </TouchableOpacity>
                }
              />
              <Button style={styles.saveButton} onPress={handlePasswordSubmit} disabled={saving}>
                {saving ? 'Changing...' : 'Change Password'}
              </Button>
            </Card>

            <Card padding="md" style={styles.cardMarginTop}>
              <Text style={styles.sectionTitle}>Active Sessions</Text>
              <Text style={styles.settingDescription}>Manage your active login sessions across devices</Text>
              <Button variant="outline" style={styles.settingButton}>
                <Settings color="#3b82f6" size={20} style={styles.settingButtonIcon} />
                <Text style={styles.settingButtonText}>View Sessions</Text>
                <ChevronRight color="#64748b" size={20} />
              </Button>
            </Card>

            <Card padding="md" className="mt-3 border border-red-500/30 bg-red-500/5">
              <Text style={styles.dangerTitle}>Danger Zone</Text>
              <Text style={styles.dangerDescription}>Once you delete your account, there is no going back. Please be certain.</Text>
              <Button variant="destructive" style={styles.dangerButton}>
                <AlertCircle color="white" size={20} style={styles.dangerButtonIcon} />
                <Text style={styles.dangerButtonText}>Delete Account</Text>
              </Button>
            </Card>
          </View>
        )}

        {activeTab === 'billing' && (
          <View style={styles.tabContent}>
            <Card padding="md">
              <Text style={styles.sectionTitle}>Current Subscription</Text>
              <View style={styles.billingCard}>
                <View style={styles.billingCardLeft}>
                  <View style={styles.billingIcon}>
                    <CreditCard color="#3b82f6" size={28} />
                  </View>
                  <View>
                    <Text style={styles.billingPlanName}>Monthly All-Access</Text>
                    <Text style={styles.billingPlanStatus}>Active • Renews in 12 days</Text>
                  </View>
                </View>
                <View style={styles.billingCardRight}>
                  <Text style={styles.billingPrice}>₹99<Text style={styles.billingPeriod}>/mo</Text></Text>
                </View>
              </View>
              <View style={styles.billingActions}>
                <Button variant="outline" style={styles.billingActionButton} onPress={() => router.push('/settings/billing')}>
                  <Settings color="#3b82f6" size={20} style={styles.billingActionIcon} />
                  <Text style={styles.billingActionText}>Manage Subscription</Text>
                </Button>
                <Button style={styles.billingActionButtonPrimary} onPress={() => router.push('/settings/billing')}>
                  <CreditCard color="white" size={20} style={styles.billingActionIcon} />
                  <Text style={styles.billingActionTextPrimary}>Billing Portal</Text>
                </Button>
              </View>
            </Card>

            <Card padding="md" style={styles.cardMarginTop}>
              <Text style={styles.sectionTitle}>Available Plans</Text>
              <View style={styles.plansGrid}>
                <PlanCard
                  name="Monthly"
                  price={29}
                  period="/mo"
                  features={['All courses', 'HD streaming', 'Certificates', 'Mobile access', 'Cancel anytime']}
                  current={true}
                  onSelect={() => router.push('/settings/billing')}
                />
                <PlanCard
                  name="Annual"
                  price={249}
                  period="/yr"
                  savings="Save 29%"
                  features={['Everything in Monthly', '2 months free', 'Priority support', 'Early access', 'Team features']}
                  popular={true}
                  onSelect={() => router.push('/settings/billing')}
                />
              </View>
            </Card>
          </View>
        )}
      </ScrollView>
    </View>
  )
}

function NotificationToggle({ label, description, value, onChange }: { label: string; description: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <TouchableOpacity style={styles.notificationToggle} onPress={() => onChange(!value)}>
      <View style={styles.notificationToggleLeft}>
        <Text style={styles.notificationToggleLabel}>{label}</Text>
        <Text style={styles.notificationToggleDescription}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#334155', true: '#3b82f6' }}
        thumbColor="#fff"
      />
    </TouchableOpacity>
  )
}

function PlanCard({ name, price, period, savings, features, current, popular, onSelect }: any) {
  return (
    <View style={[styles.planCard, current && styles.planCardCurrent, popular && styles.planCardPopular]}>
      {popular && (
        <View style={styles.planPopularBadge}>
          <Text style={styles.planPopularBadgeText}>Most Popular</Text>
        </View>
      )}
      {savings && (
        <View style={styles.planSavingsBadge}>
          <Text style={styles.planSavingsBadgeText}>{savings}</Text>
        </View>
      )}
      {current && (
        <View style={styles.planCurrentBadge}>
          <Text style={styles.planCurrentBadgeText}>Current</Text>
        </View>
      )}
      <Text style={styles.planName}>{name}</Text>
      <View style={styles.planPriceRow}>
        <Text style={styles.planPrice}>${price}</Text>
        <Text style={styles.planPeriod}>{period}</Text>
      </View>
      {period === '/yr' && (
        <Text style={styles.planEquivalent}>Billed annually (${(price / 12).toFixed(2)}/mo equivalent)</Text>
      )}
      <View style={styles.planFeatures}>
        {features.map((feature: string, i: number) => (
          <View key={i} style={styles.planFeature}>
            <View style={styles.planFeatureCheck} />
            <Text style={styles.planFeatureText}>{feature}</Text>
          </View>
        ))}
      </View>
      <Button
        variant={current ? 'ghost' : popular ? 'primary' : 'outline'}
        style={styles.planButton}
        onPress={onSelect}
      >
        {current ? 'Current Plan' : 'Select Plan'}
      </Button>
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
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    marginBottom: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#f8fafc',
  },
  profileBadges: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  profileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badgeIcon: {
    // icon
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  profileEmail: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 8,
  },
  profileMeta: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  profileMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaIcon: {
    // icon
  },
  editButton: {
    padding: 8,
    backgroundColor: '#1e293b',
    borderRadius: 8,
  },
  tabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#1e293b',
  },
  tabActive: {
    backgroundColor: '#3b82f6',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8',
  },
  tabTextActive: {
    color: 'white',
  },
  tabContent: {
    gap: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 16,
  },
  formGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  saveButton: {
    marginTop: 8,
  },
  cardMarginTop: {
    marginTop: 12,
  },
  settingItem: {
    marginBottom: 20,
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#cbd5e1',
    marginBottom: 8,
  },
  settingDescription: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 12,
  },
  themeSelector: {
    flexDirection: 'row',
    gap: 8,
  },
  themeOption: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#334155',
    borderWidth: 2,
    borderColor: '#334155',
  },
  themeOptionActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: '#3b82f6',
  },
  themeOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  themeOptionTextActive: {
    color: '#3b82f6',
  },
  selectContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#475569',
  },
  selectInput: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 16,
  },
  notificationToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  notificationToggleLeft: {
    flex: 1,
  },
  notificationToggleLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#f8fafc',
    marginBottom: 2,
  },
  notificationToggleDescription: {
    fontSize: 13,
    color: '#94a3b8',
  },
  settingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  settingButtonIcon: {
    marginRight: 8,
  },
  settingButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#f8fafc',
  },
  dangerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ef4444',
    marginBottom: 4,
  },
  dangerDescription: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 16,
  },
  dangerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dangerButtonIcon: {
    // icon
  },
  dangerButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: 'white',
  },
  billingCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#334155',
    borderRadius: 12,
    marginBottom: 16,
  },
  billingCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  billingCardRight: {
    alignItems: 'flex-end',
  },
  billingIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  billingPlanName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f8fafc',
  },
  billingPlanStatus: {
    fontSize: 13,
    color: '#22c55e',
  },
  billingPrice: {
    fontSize: 28,
    fontWeight: '700',
    color: '#f8fafc',
  },
  billingPeriod: {
    fontSize: 14,
    color: '#94a3b8',
  },
  billingActions: {
    flexDirection: 'row',
    gap: 12,
  },
  billingActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  billingActionIcon: {
    // icon
  },
  billingActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3b82f6',
  },
  billingActionButtonPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  billingActionTextPrimary: {
    fontSize: 14,
    fontWeight: '600',
    color: 'white',
  },
  plansGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  planCard: {
    flex: 1,
    padding: 20,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    position: 'relative',
  },
  planCardCurrent: {
    borderColor: '#3b82f6',
    borderWidth: 2,
  },
  planCardPopular: {
    borderColor: '#f59e0b',
    borderWidth: 2,
  },
  planPopularBadge: {
    position: 'absolute',
    top: -12,
    left: '50%',
    marginLeft: -50,
    backgroundColor: '#f59e0b',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  planPopularBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'white',
  },
  planSavingsBadge: {
    position: 'absolute',
    top: -12,
    right: 16,
    backgroundColor: '#22c55e',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  planSavingsBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'white',
  },
  planCurrentBadge: {
    position: 'absolute',
    top: -12,
    left: 16,
    backgroundColor: '#3b82f6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  planCurrentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'white',
  },
  planName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
  },
  planPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
    marginBottom: 4,
  },
  planPrice: {
    fontSize: 32,
    fontWeight: '800',
    color: '#f8fafc',
  },
  planPeriod: {
    fontSize: 16,
    color: '#94a3b8',
  },
  planEquivalent: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 16,
  },
  planFeatures: {
    marginBottom: 20,
  },
  planFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  planFeatureCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#22c55e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  planFeatureText: {
    fontSize: 13,
    color: '#cbd5e1',
  },
  planButton: {
    marginTop: 8,
  },
})