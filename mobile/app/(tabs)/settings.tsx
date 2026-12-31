import React, { useEffect, useState } from 'react'
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import {
  CreditCard,
  ExternalLink,
  LogOut,
  Moon,
  Shield,
  Sun,
  Trash2,
  User,
} from 'lucide-react-native'
import { AppBadge, AppButton, AppCard, AppInput } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api, normalizeList } from '../../services/api'
import { useAuthStore, useUIStore } from '../../store'
import { APP_CONFIG } from '../../constants/config'
import { formatPrice } from '../../constants/theme'
import type { SubscriptionPlan } from '../../types'

const SPEEDS = [0.75, 1, 1.25, 1.5, 2]
const QUALITIES = ['auto', '1080p', '720p', '480p']

export default function SettingsScreen() {
  const router = useRouter()
  const { colors, themeMode, setThemeMode } = useTheme()
  const { user, isAuthenticated, hasActiveSubscription, logout, setUser } = useAuthStore()
  const showToast = useUIStore((s) => s.showToast)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwBusy, setPwBusy] = useState(false)

  const [showDelete, setShowDelete] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)

  const [speed, setSpeed] = useState<number>(user?.preferences?.playback?.default_speed || 1)
  const [quality, setQuality] = useState<string>(user?.preferences?.playback?.default_quality || 'auto')
  const [autoplay, setAutoplay] = useState<boolean>(user?.preferences?.playback?.autoplay_next ?? true)
  const [pushEnabled, setPushEnabled] = useState<boolean>(user?.preferences?.notifications?.push ?? true)
  const [emailUpdates, setEmailUpdates] = useState<boolean>(user?.preferences?.notifications?.email ?? true)

  useEffect(() => {
    if (!user?.preferences) return
    setSpeed(user.preferences.playback?.default_speed || 1)
    setQuality(user.preferences.playback?.default_quality || 'auto')
    setAutoplay(user.preferences.playback?.autoplay_next ?? true)
    setPushEnabled(user.preferences.notifications?.push ?? true)
    setEmailUpdates(user.preferences.notifications?.email ?? true)
  }, [user?.preferences])

  const plansQuery = useQuery({
    queryKey: ['mobile', 'plans'],
    queryFn: () => api.getPlans(),
  })
  const subQuery = useQuery({
    queryKey: ['mobile', 'subscription'],
    queryFn: () => api.getCurrentSubscription(),
    enabled: isAuthenticated,
  })

  const plans = normalizeList<SubscriptionPlan>(plansQuery.data)
  const sub = subQuery.data?.data ?? null

  const savePrefs = async (next: {
    speed?: number
    quality?: string
    autoplay?: boolean
    push?: boolean
    email?: boolean
    theme?: 'light' | 'dark' | 'system'
  }) => {
    if (!isAuthenticated) return
    try {
      const res = await api.updateProfile({
        preferences: {
          theme: next.theme ?? themeMode,
          notifications: {
            push: next.push ?? pushEnabled,
            email: next.email ?? emailUpdates,
          },
          playback: {
            default_speed: next.speed ?? speed,
            default_quality: next.quality ?? quality,
            autoplay_next: next.autoplay ?? autoplay,
          },
        },
      })
      if (res.data) await setUser(res.data)
      showToast('Preferences saved', 'success')
    } catch {
      showToast('Could not save preferences', 'error')
    }
  }

  const handleChangePassword = async () => {
    if (!currentPassword || newPassword.length < 8) {
      showToast('Enter current password and a new password (min 8 chars)', 'error')
      return
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match', 'error')
      return
    }
    setPwBusy(true)
    try {
      await api.changePassword(currentPassword, newPassword, confirmPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      showToast('Password updated', 'success')
    } catch (err) {
      showToast(api.extractError(err, 'Invalid current password'), 'error')
    } finally {
      setPwBusy(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (!deletePassword.trim()) {
      showToast('Enter your password to confirm', 'error')
      return
    }
    setDeleteBusy(true)
    try {
      await api.deleteAccount(deletePassword)
      showToast('Account deactivated', 'info')
      await logout()
      router.replace('/(auth)/login')
    } catch (err) {
      showToast(api.extractError(err, 'Invalid password'), 'error')
    } finally {
      setDeleteBusy(false)
    }
  }

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout()
          router.replace('/(auth)/login')
        },
      },
    ])
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={plansQuery.isRefetching || subQuery.isRefetching}
              onRefresh={() => {
                plansQuery.refetch()
                if (isAuthenticated) subQuery.refetch()
              }}
              tintColor={colors.primary}
            />
          }
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.title, { color: colors.text }]}>Settings</Text>

          {/* Profile */}
          <AppCard style={{ gap: 12 }}>
            <View style={styles.row}>
              <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                <User size={22} color={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>
                  {isAuthenticated ? user?.full_name || user?.first_name || 'Learner' : 'Guest'}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 13 }} numberOfLines={1}>
                  {isAuthenticated ? user?.email : 'Sign in to sync progress across devices'}
                </Text>
              </View>
              {isAuthenticated ? (
                <AppBadge
                  label={hasActiveSubscription ? 'Pro' : 'Free'}
                  tone={hasActiveSubscription ? 'success' : 'neutral'}
                />
              ) : null}
            </View>
            {isAuthenticated && user?.phone ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Mobile: {user.phone}</Text>
            ) : null}
            {!isAuthenticated ? (
              <AppButton title="Sign In / Create Account" onPress={() => router.push('/(auth)/login')} fullWidth />
            ) : null}
          </AppCard>

          {/* Appearance */}
          <AppCard style={{ gap: 12 }}>
            <View style={styles.sectionTitleRow}>
              {themeMode === 'dark' ? <Moon size={18} color={colors.primary} /> : <Sun size={18} color={colors.primary} />}
              <Text style={[styles.cardTitle, { color: colors.text }]}>Appearance</Text>
            </View>
            <View style={styles.chipRow}>
              {(['light', 'dark', 'system'] as const).map((mode) => {
                const active = themeMode === mode
                return (
                  <Pressable
                    key={mode}
                    onPress={async () => {
                      await setThemeMode(mode)
                      savePrefs({ theme: mode })
                    }}
                    style={[
                      styles.choicePill,
                      {
                        backgroundColor: active ? colors.primary : colors.bgSecondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? colors.white : colors.text, fontWeight: '700', fontSize: 13, textTransform: 'capitalize' }}>
                      {mode}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </AppCard>

          {/* Playback & Notifications */}
          <AppCard style={{ gap: 14 }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Playback</Text>
            <View style={{ gap: 6 }}>
              <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>Default Speed</Text>
              <View style={styles.chipRow}>
                {SPEEDS.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => {
                      setSpeed(s)
                      savePrefs({ speed: s })
                    }}
                    style={[
                      styles.choicePillSm,
                      {
                        backgroundColor: speed === s ? colors.primarySoft : colors.bgSecondary,
                        borderColor: speed === s ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: speed === s ? colors.primaryDark : colors.textSecondary, fontWeight: '700', fontSize: 12.5 }}>
                      {s}x
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>Streaming Quality</Text>
              <View style={styles.chipRow}>
                {QUALITIES.map((q) => (
                  <Pressable
                    key={q}
                    onPress={() => {
                      setQuality(q)
                      savePrefs({ quality: q })
                    }}
                    style={[
                      styles.choicePillSm,
                      {
                        backgroundColor: quality === q ? colors.primarySoft : colors.bgSecondary,
                        borderColor: quality === q ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: quality === q ? colors.primaryDark : colors.textSecondary, fontWeight: '700', fontSize: 12.5, textTransform: 'uppercase' }}>
                      {q}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.switchRow}>
              <Text style={{ color: colors.text, fontWeight: '600', flex: 1 }}>Autoplay next lesson</Text>
              <Switch
                value={autoplay}
                onValueChange={(v) => {
                  setAutoplay(v)
                  savePrefs({ autoplay: v })
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={{ color: colors.text, fontWeight: '600', flex: 1 }}>Push notifications</Text>
              <Switch
                value={pushEnabled}
                onValueChange={(v) => {
                  setPushEnabled(v)
                  savePrefs({ push: v })
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={{ color: colors.text, fontWeight: '600', flex: 1 }}>Email course updates</Text>
              <Switch
                value={emailUpdates}
                onValueChange={(v) => {
                  setEmailUpdates(v)
                  savePrefs({ email: v })
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>
          </AppCard>

          {/* Subscription */}
          <AppCard style={{ gap: 12 }}>
            <View style={styles.sectionTitleRow}>
              <CreditCard size={18} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>Membership</Text>
            </View>
            {sub ? (
              <View style={{ gap: 6 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                  {sub.plan?.name} — {formatPrice(Number(sub.plan?.price || 0), sub.plan?.currency || 'INR')}/
                  {sub.plan?.interval === 'year' ? 'yr' : 'mo'}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                  Status: {sub.status_display || sub.status}
                  {sub.days_remaining != null ? ` · ${sub.days_remaining} days left` : ''}
                </Text>
                <AppButton
                  title="Manage Billing on Web"
                  variant="outline"
                  size="sm"
                  icon={<ExternalLink size={15} color={colors.text} />}
                  onPress={() => Linking.openURL(`${APP_CONFIG.webUrl}/settings/billing`)}
                />
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {plans.map((p) => (
                  <View key={p.id} style={styles.switchRow}>
                    <Text style={{ color: colors.text, fontWeight: '600', flex: 1 }}>
                      {p.name}
                    </Text>
                    <Text style={{ color: colors.primary, fontWeight: '800' }}>
                      {formatPrice(Number(p.price), p.currency)}/{p.interval === 'year' ? 'yr' : 'mo'}
                    </Text>
                  </View>
                ))}
                <AppButton
                  title="View Plans & Upgrade"
                  size="sm"
                  onPress={() => router.push('/pricing')}
                />
              </View>
            )}
          </AppCard>

          {/* Security */}
          {isAuthenticated ? (
            <AppCard style={{ gap: 12 }}>
              <View style={styles.sectionTitleRow}>
                <Shield size={18} color={colors.primary} />
                <Text style={[styles.cardTitle, { color: colors.text }]}>Security</Text>
              </View>
              <AppInput
                label="Current Password"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="Enter current password"
                isPassword
              />
              <AppInput
                label="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Min 8 characters"
                isPassword
              />
              <AppInput
                label="Confirm New Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter new password"
                isPassword
              />
              <AppButton title="Update Password" onPress={handleChangePassword} loading={pwBusy} />

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              {!showDelete ? (
                <AppButton
                  title="Delete Account"
                  variant="destructive"
                  icon={<Trash2 size={16} color={colors.white} />}
                  onPress={() => setShowDelete(true)}
                />
              ) : (
                <View style={{ gap: 10 }}>
                  <AppInput
                    label="Confirm Password to Deactivate"
                    value={deletePassword}
                    onChangeText={setDeletePassword}
                    placeholder="Current password"
                    isPassword
                  />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <AppButton
                      title="Confirm"
                      variant="destructive"
                      loading={deleteBusy}
                      onPress={handleDeleteAccount}
                      style={{ flex: 1 }}
                    />
                    <AppButton
                      title="Cancel"
                      variant="outline"
                      onPress={() => {
                        setShowDelete(false)
                        setDeletePassword('')
                      }}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              )}
            </AppCard>
          ) : null}

          {/* Support & Legal */}
          <AppCard style={{ gap: 10 }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Support & Legal</Text>
            {[
              { label: 'Help Center', path: '/help' },
              { label: 'Privacy Policy', path: '/privacy' },
              { label: 'Terms of Service', path: '/terms' },
            ].map((item) => (
              <Pressable
                key={item.path}
                onPress={() => Linking.openURL(`${APP_CONFIG.webUrl}${item.path}`)}
                style={[styles.linkRow, { borderBottomColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '500' }}>{item.label}</Text>
                <ExternalLink size={16} color={colors.textMuted} />
              </Pressable>
            ))}
          </AppCard>

          {isAuthenticated ? (
            <AppButton
              title="Sign Out"
              variant="outline"
              icon={<LogOut size={17} color={colors.error} />}
              onPress={handleLogout}
              fullWidth
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choicePill: { flex: 1, minWidth: 80, alignItems: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  choicePillSm: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  divider: { height: 1, marginVertical: 4 },
  linkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
})
