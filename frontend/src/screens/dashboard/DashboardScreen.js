import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SummaryCard } from '../../components/cards/SummaryCard';
import {
  CustomerRevenueChart,
  InvoiceCountBarChart,
  RevenueTrendChart,
} from '../../components/charts/NativeCharts';
import { StateMessage } from '../../components/common/StateMessage';
import { InvoiceListItem } from '../../components/invoice/InvoiceListItem';
import { useApp } from '../../hooks/useApp';
import { getDashboardSummary } from '../../services/reports/reportsService';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatINR } from '../../utils/money';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const CHART_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'TREND', label: 'Revenue' },
  { key: 'COUNT', label: 'Counts' },
  { key: 'CUSTOMERS', label: 'Customers' },
];

export function DashboardScreen({ navigation }) {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { dataVersion, settings, user } = useApp();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [chartTab, setChartTab] = useState('ALL');

  const contentOpacity = useRef(new Animated.Value(0.35)).current;
  const contentY = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(contentY, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [contentOpacity, contentY]);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError('');
    try {
      const result = await getDashboardSummary();
      setData(result);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, dataVersion]);

  const summary = data?.summary || {};
  const monthlyTrend = data?.monthlyTrend || [];
  const customerRevenue = data?.customerRevenue || [];
  const recentInvoices = data?.recentInvoices || [];
  const businessName = settings?.company?.businessName || 'SHREE MARUTI';
  // Indian bank account numbers are 9 to 18 digits.
  const needsBankSetup = !/^\d{9,18}$/.test(String(settings?.bank?.accountNumber || '').replace(/\s/g, ''));

  return (
    <View style={styles.screen}>
      <StatusBar style={isFocused ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadDashboard(true);
            }}
            colors={[colors.primary]}
          />
        }
      >
        {/* EXECUTIVE NAVY HEADER */}
        <View style={[styles.hero, { paddingTop: Math.max(insets.top, 14) + 12 }]}>
          <View style={styles.decorCircleTop} pointerEvents="none" />
          <View style={styles.decorCircleBottom} pointerEvents="none" />

          <View style={styles.topBar}>
            <View style={styles.brandGroup}>
              <Text style={styles.brandTitle} numberOfLines={1}>
                {businessName}
              </Text>
              <Text style={styles.greetingText} numberOfLines={1}>
                Welcome, {user?.name || 'Accounts'} • {user?.branch || 'Guwahati'}
              </Text>
            </View>

            <Pressable
              style={styles.settingsBtn}
              onPress={() => navigation.navigate('Settings')}
              accessibilityLabel="Open Settings"
            >
              <MaterialCommunityIcons
                name="cog-outline"
                size={21}
                color={colors.surface}
              />
            </Pressable>
          </View>

          {/* FEATURED CREATE INVOICE LAUNCH CARD */}
          <Pressable
            style={({ pressed }) => [
              styles.heroActionCard,
              pressed && styles.heroActionPressed,
            ]}
            onPress={() => navigation.navigate('CreateInvoice')}
          >
            <View style={styles.heroActionLeft}>
              <View style={styles.heroIconCircle}>
                <MaterialCommunityIcons
                  name="file-plus-outline"
                  size={22}
                  color={colors.primary}
                />
              </View>
              <View style={styles.heroActionTextWrap}>
                <Text style={styles.heroActionTitle}>Create New Invoice</Text>
                <Text style={styles.heroActionSub}>
                  Add shipments, auto-calculate GST & export PDF
                </Text>
              </View>
            </View>
            <View style={styles.heroGoPill}>
              <MaterialCommunityIcons
                name="arrow-right"
                size={18}
                color={colors.surface}
              />
            </View>
          </Pressable>
        </View>

        <View style={styles.redAccentStrip} />

        {/* MAIN BODY */}
        <Animated.View
          style={[
            styles.body,
            {
              opacity: contentOpacity,
              transform: [{ translateY: contentY }],
            },
          ]}
        >
          {loading && !data ? (
            <StateMessage type="loading" title="Loading business summary..." />
          ) : error ? (
            <StateMessage
              type="error"
              title="Failed to load dashboard"
              message={error}
              actionLabel="Retry"
              onAction={() => loadDashboard()}
            />
          ) : (
            <>
              {/* 2x2 KPI GRID OVERLAPPING HERO */}
              <View style={styles.grid}>
                <SummaryCard
                  title="Total Invoiced Amount"
                  value={formatINR(summary.totalInvoicedAmount || 0)}
                  subtitle="Cumulative billed value"
                  icon="currency-inr"
                  accentColor={colors.primary}
                  tintColor={colors.primarySoft}
                  style={styles.gridItem}
                />
                <SummaryCard
                  title="Current Month Revenue"
                  value={formatINR(summary.currentMonthInvoicedRevenue || 0)}
                  subtitle={summary.currentMonthLabel || 'Invoiced this month'}
                  icon="calendar-month-outline"
                  accentColor={colors.success}
                  tintColor={colors.successSoft}
                  style={styles.gridItem}
                />
                <SummaryCard
                  title="Total Invoices"
                  value={String(summary.totalInvoices || 0)}
                  subtitle="Active bills issued"
                  icon="file-document-outline"
                  accentColor={colors.brandRed}
                  tintColor={colors.brandRedSoft}
                  style={styles.gridItem}
                />
                <SummaryCard
                  title="Total Customers"
                  value={String(summary.totalCustomers || 0)}
                  subtitle="Active billing accounts"
                  icon="account-group-outline"
                  accentColor={colors.primary}
                  tintColor={colors.primarySoft}
                  style={styles.gridItem}
                />
                {summary.outstandingAmount != null ? (
                  <SummaryCard
                    title="Outstanding (Not Yet Paid)"
                    value={formatINR(summary.outstandingAmount)}
                    subtitle={`${summary.unpaidCount || 0} unpaid invoices`}
                    icon="cash-clock"
                    accentColor={colors.warning}
                    tintColor={colors.warningSoft}
                    style={styles.gridItemWide}
                  />
                ) : null}
              </View>

              {/* The default account number is a masked placeholder; it is printed on every invoice. */}
              {needsBankSetup ? (
                <Pressable
                  style={styles.setupBanner}
                  onPress={() => navigation.navigate('Settings')}
                >
                  <MaterialCommunityIcons name="bank-outline" size={18} color={colors.warning} />
                  <Text style={styles.setupBannerText}>
                    Finish setup: enter your real bank account number in Settings. It is printed on
                    every invoice.
                  </Text>
                  <MaterialCommunityIcons name="chevron-right" size={18} color={colors.warning} />
                </Pressable>
              ) : null}

              {/* INVOICED REVENUE NOTICE */}
              <View style={styles.disclaimerRow}>
                <MaterialCommunityIcons
                  name="information-outline"
                  size={15}
                  color={colors.primary}
                />
                <Text style={styles.disclaimerText}>
                  Figures represent invoiced revenue (excluding cancelled), not confirmed cash received or profit.
                </Text>
              </View>

              {/* QUICK SHORTCUTS */}
              <View style={styles.quickRow}>
                <Pressable
                  style={[styles.quickChip, shadows.card]}
                  onPress={() => navigation.navigate('CreateInvoice')}
                >
                  <MaterialCommunityIcons
                    name="plus-circle-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={styles.quickChipText}>New Invoice</Text>
                </Pressable>
                <Pressable
                  style={[styles.quickChip, shadows.card]}
                  onPress={() =>
                    navigation.navigate('CustomerForm', { mode: 'create' })
                  }
                >
                  <MaterialCommunityIcons
                    name="account-plus-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={styles.quickChipText}>Add Customer</Text>
                </Pressable>
                <Pressable
                  style={[styles.quickChip, shadows.card]}
                  onPress={() => navigation.navigate('Reports')}
                >
                  <MaterialCommunityIcons
                    name="chart-box-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={styles.quickChipText}>GST Reports</Text>
                </Pressable>
              </View>

              {/* ANALYTICS SECTION */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Business Analytics</Text>
                <Text style={styles.sectionCaption}>Invoiced Totals</Text>
              </View>

              <View style={styles.chartTabBar}>
                {CHART_TABS.map((tab) => {
                  const active = chartTab === tab.key;
                  return (
                    <Pressable
                      key={tab.key}
                      onPress={() => setChartTab(tab.key)}
                      style={[
                        styles.chartTabPill,
                        active && styles.chartTabPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chartTabText,
                          active && styles.chartTabTextActive,
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {chartTab === 'ALL' || chartTab === 'TREND' ? (
                <RevenueTrendChart
                  data={monthlyTrend}
                  title="Monthly Invoiced Revenue Trend"
                />
              ) : null}

              {chartTab === 'ALL' || chartTab === 'COUNT' ? (
                <InvoiceCountBarChart
                  data={monthlyTrend}
                  title="Monthly Invoice Count"
                />
              ) : null}

              {chartTab === 'ALL' || chartTab === 'CUSTOMERS' ? (
                <CustomerRevenueChart
                  data={customerRevenue}
                  title="Customer-wise Invoiced Revenue"
                />
              ) : null}

              {/* RECENT INVOICES */}
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleRow}>
                  <Text style={styles.sectionTitle}>Recent Invoices</Text>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>
                      {recentInvoices.length}
                    </Text>
                  </View>
                </View>
                <Pressable
                  style={styles.viewAllBtn}
                  onPress={() => navigation.navigate('Invoices')}
                >
                  <Text style={styles.viewAllText}>View All</Text>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={16}
                    color={colors.primary}
                  />
                </Pressable>
              </View>

              {recentInvoices.length === 0 ? (
                <StateMessage
                  type="empty"
                  title="No invoices yet"
                  message="Tap Create New Invoice above to issue your first bill."
                />
              ) : (
                recentInvoices.map((inv) => (
                  <InvoiceListItem
                    key={inv.id}
                    invoice={inv}
                    onPress={() =>
                      navigation.navigate('InvoiceDetails', { invoiceId: inv.id })
                    }
                  />
                ))
              )}
            </>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  hero: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingBottom: 44,
    overflow: 'hidden',
  },
  decorCircleTop: {
    position: 'absolute',
    top: -45,
    right: -35,
    width: 165,
    height: 165,
    borderRadius: 83,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  decorCircleBottom: {
    position: 'absolute',
    bottom: -35,
    left: -35,
    width: 115,
    height: 115,
    borderRadius: 58,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  brandGroup: {
    flex: 1,
    marginRight: spacing.sm,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.surface,
    letterSpacing: 0.5,
  },
  greetingText: {
    marginTop: 3,
    fontSize: 12,
    color: '#CBD5E1',
    fontWeight: '500',
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroActionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroActionPressed: {
    opacity: 0.92,
  },
  heroActionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
  },
  heroIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroActionTextWrap: {
    flex: 1,
  },
  heroActionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  heroActionSub: {
    marginTop: 2,
    fontSize: 11,
    color: colors.secondaryText,
  },
  heroGoPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brandRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  redAccentStrip: {
    height: 4,
    backgroundColor: colors.brandRed,
  },
  body: {
    paddingHorizontal: spacing.lg,
    marginTop: -24,
    zIndex: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  gridItem: {
    width: '48.5%',
    marginBottom: spacing.sm,
  },
  gridItemWide: {
    width: '100%',
    marginBottom: spacing.sm,
  },
  setupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.warningSoft,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  setupBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.warning,
    lineHeight: 17,
  },
  disclaimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    color: colors.primary,
    lineHeight: 15,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  quickChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  sectionCaption: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  countBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  chartTabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    marginBottom: spacing.md,
    gap: 4,
  },
  chartTabPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  chartTabPillActive: {
    backgroundColor: colors.primary,
  },
  chartTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  chartTabTextActive: {
    color: colors.surface,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
});
