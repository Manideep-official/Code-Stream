import React from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle, ExternalLink, X } from 'lucide-react-native'
import { BrandLogo } from '../components/BrandLogo'
import { AppBadge, AppButton, AppCard } from '../components/NativeUI'
import { useTheme } from '../hooks/useTheme'
import { api, normalizeList } from '../services/api'
import { APP_CONFIG } from '../constants/config'
import { formatPrice } from '../constants/theme'
import type { SubscriptionPlan } from '../types'

export default function PricingScreen() {
  const router = useRouter()
  const { colors } = useTheme()

  const plansQuery = useQuery({
    queryKey: ['mobile', 'plans'],
    queryFn: () => api.getPlans(),
  })

  const plans = normalizeList<SubscriptionPlan>(plansQuery.data)

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={[styles.topBar, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
        <BrandLogo size="sm" />
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.closeBtn} accessibilityLabel="Close pricing">
          <X size={22} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={{ gap: 6, alignItems: 'center', marginBottom: 6 }}>
          <AppBadge label="All-Access Membership" tone="primary" />
          <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center' }}>
            Simple, Transparent Pricing
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 }}>
            One subscription unlocks every course, quiz, resource, and verified certificate.
          </Text>
        </View>

        {plans.length === 0 ? (
          <AppCard>
            <Text style={{ color: colors.textMuted, textAlign: 'center' }}>
              {plansQuery.isLoading ? 'Loading plans...' : 'Plans will appear shortly.'}
            </Text>
          </AppCard>
        ) : (
          plans.map((plan) => (
            <AppCard
              key={plan.id}
              style={[
                { gap: 12 },
                plan.is_popular && { borderColor: colors.primary, borderWidth: 2 },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={{ color: colors.text, fontSize: 19, fontWeight: '800' }}>{plan.name}</Text>
                {plan.is_popular ? <AppBadge label="Most Popular" tone="primary" /> : null}
              </View>
              <Text style={{ color: colors.text, fontSize: 34, fontWeight: '800' }}>
                {formatPrice(Number(plan.price), plan.currency)}
                <Text style={{ color: colors.textMuted, fontSize: 15, fontWeight: '500' }}>
                  /{plan.interval === 'year' ? 'year' : 'month'}
                </Text>
              </Text>
              {plan.features?.length ? (
                <View style={{ gap: 8 }}>
                  {plan.features.map((f, i) => (
                    <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <CheckCircle size={16} color={colors.primary} />
                      <Text style={{ color: colors.textSecondary, fontSize: 14, textTransform: 'capitalize' }}>
                        {String(f).replace(/_/g, ' ')}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <AppButton
                title={`Activate ${plan.name}`}
                variant={plan.is_popular ? 'primary' : 'outline'}
                size="lg"
                icon={<ExternalLink size={16} color={plan.is_popular ? colors.white : colors.text} />}
                onPress={() => Linking.openURL(`${APP_CONFIG.webUrl}/pricing`)}
                fullWidth
              />
            </AppCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 58,
    borderBottomWidth: 1,
  },
  closeBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 16, paddingBottom: 36, maxWidth: 540, width: '100%', alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
