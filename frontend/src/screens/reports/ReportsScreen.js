import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SummaryCard } from '../../components/cards/SummaryCard';
import {
  CustomerRevenueChart,
  InvoiceCountBarChart,
  RevenueTrendChart,
} from '../../components/charts/NativeCharts';
import { AppButton } from '../../components/common/AppButton';
import { useToast } from '../../components/common/Toast';
import { BrandHeader } from '../../components/common/BrandHeader';
import { StateMessage } from '../../components/common/StateMessage';
import { DatePickerField } from '../../components/forms/DatePickerField';
import { useApp } from '../../hooks/useApp';
import {
  exportReportCsv,
  exportReportPdf,
  getReportsData,
} from '../../services/reports/reportsService';
import { colors, radii, shadows, spacing, fonts } from '../../theme/tokens';
import { getPresetRange, parseDDMMYYYY } from '../../utils/date';
import { formatINR } from '../../utils/money';
import { Touchable } from '../../components/common/Touchable';

const DATE_PRESETS = [
  { key: 'THIS_MONTH', label: 'This Month' },
  { key: 'LAST_MONTH', label: 'Last Month' },
  { key: 'THIS_FY', label: 'This FY' },
];

export function ReportsScreen({ navigation }) {
  const { dataVersion, settings } = useApp();
  const toast = useToast();
  const [fromDateStr, setFromDateStr] = useState('');
  const [toDateStr, setToDateStr] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);

  const loadReports = useCallback(
    async (isRefresh = false) => {
      if (!isRefresh) setLoading(true);
      setError('');
      try {
        const fromDate = fromDateStr ? parseDDMMYYYY(fromDateStr) : null;
        const toDate = toDateStr ? parseDDMMYYYY(toDateStr) : null;
        const data = await getReportsData({ fromDate, toDate });
        setReport(data);
      } catch (err) {
        setError(err.message || 'Unable to load reports.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fromDateStr, toDateStr]
  );

  useEffect(() => {
    loadReports();
  }, [loadReports, dataVersion]);

  const handleExportPdf = async () => {
    if (!report) return;
    setExporting(true);
    try {
      await exportReportPdf(report, settings?.company?.businessName);
    } catch (err) {
      Alert.alert('Export Error', err.message || 'Failed to export report PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportCsv = async () => {
    if (!report) return;
    setExporting(true);
    try {
      const res = await exportReportCsv(report);
      if (res.exportedOnWeb) {
        toast('CSV file downloaded');
      }
    } catch (err) {
      Alert.alert('Export Error', err.message || 'Failed to export Excel CSV.');
    } finally {
      setExporting(false);
    }
  };

  const taxSummary = report?.taxSummary || {};
  const yearlyRevenue = report?.yearlyRevenue || [];

  return (
    <View style={styles.safeArea}>
      <BrandHeader
        title="Reports & Analytics"
        subtitle="Invoiced revenue & GST breakdown"
        onPressSettings={() => navigation.navigate('Settings')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadReports(true);
            }}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.noticeRow}>
          <MaterialCommunityIcons
            name="information-outline"
            size={16}
            color={colors.primary}
          />
          <Text style={styles.noticeText}>
            Reports track invoiced billing totals and GST liability, not cash collected.
          </Text>
        </View>

        <View style={[styles.filterCard, shadows.card]}>
          <View style={styles.filterHeader}>
            <Text style={styles.filterTitle}>Date-Range Filter</Text>
            {fromDateStr || toDateStr ? (
              <Touchable
                onPress={() => {
                  setFromDateStr('');
                  setToDateStr('');
                }}
              >
                <Text style={styles.clearText}>Reset</Text>
              </Touchable>
            ) : null}
          </View>
          {/* GST returns are filed by month, so these save typing two dates each time. */}
          <View style={styles.presetRow}>
            {DATE_PRESETS.map((p) => {
              const range = getPresetRange(p.key);
              const active = range.from === fromDateStr && range.to === toDateStr;
              return (
                <Touchable
                  key={p.key}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => {
                    setFromDateStr(range.from);
                    setToDateStr(range.to);
                  }}
                >
                  <Text style={[styles.presetText, active && styles.presetTextActive]}>
                    {p.label}
                  </Text>
                </Touchable>
              );
            })}
          </View>
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <DatePickerField
                label="From Date"
                value={fromDateStr}
                onChange={setFromDateStr}
              />
            </View>
            <View style={styles.col}>
              <DatePickerField
                label="To Date"
                value={toDateStr}
                onChange={setToDateStr}
              />
            </View>
          </View>
        </View>

        {loading && !report ? (
          <StateMessage type="loading" title="Generating reports..." />
        ) : error ? (
          <StateMessage
            type="error"
            title="Could not load reports"
            message={error}
            actionLabel="Retry"
            onAction={() => loadReports()}
          />
        ) : (
          <>
            <View style={styles.twoCol}>
              <SummaryCard
                title="Total Invoiced (Range)"
                value={formatINR(taxSummary.totalInvoicedAmount || 0)}
                subtitle={`${taxSummary.invoiceCount || 0} invoices`}
                icon="chart-line"
                style={styles.col}
              />
              <SummaryCard
                title="Total GST Billed"
                value={formatINR(taxSummary.totalGstAmount || 0)}
                subtitle={`Taxable: ${formatINR(taxSummary.taxableAmount || 0)}`}
                icon="percent-outline"
                accentColor={colors.brandRed}
                tintColor={colors.brandRedSoft}
                style={styles.col}
              />
            </View>

            <View style={[styles.gstCard, shadows.card]}>
              <Text style={styles.cardTitle}>GST Summary</Text>
              <View style={styles.gstRow}>
                <Text style={styles.gstLabel}>Taxable Value</Text>
                <Text style={styles.gstVal}>
                  {formatINR(taxSummary.taxableAmount || 0)}
                </Text>
              </View>
              <View style={styles.gstRow}>
                <Text style={styles.gstLabel}>CGST Total</Text>
                <Text style={styles.gstVal}>
                  {formatINR(taxSummary.cgstAmount || 0)}
                </Text>
              </View>
              <View style={styles.gstRow}>
                <Text style={styles.gstLabel}>SGST Total</Text>
                <Text style={styles.gstVal}>
                  {formatINR(taxSummary.sgstAmount || 0)}
                </Text>
              </View>
              <View style={styles.gstRow}>
                <Text style={styles.gstLabel}>IGST Total</Text>
                <Text style={styles.gstVal}>
                  {formatINR(taxSummary.igstAmount || 0)}
                </Text>
              </View>
            </View>

            <View style={[styles.gstCard, shadows.card]}>
              <Text style={styles.cardTitle}>Yearly Invoiced Revenue</Text>
              {yearlyRevenue.length === 0 ? (
                <Text style={styles.emptyText}>No invoices in selected range.</Text>
              ) : (
                yearlyRevenue.map((yr) => (
                  <View key={yr.year} style={styles.gstRow}>
                    <Text style={styles.gstLabel}>
                      FY {yr.year} ({yr.invoiceCount} invoices)
                    </Text>
                    <Text style={styles.gstVal}>{formatINR(yr.revenue)}</Text>
                  </View>
                ))
              )}
            </View>

            <RevenueTrendChart
              data={report?.monthlyTrend || []}
              title="Monthly Invoiced Revenue"
            />
            <InvoiceCountBarChart
              data={report?.monthlyTrend || []}
              title="Monthly Invoice Count"
            />
            <CustomerRevenueChart
              data={report?.customerRevenue || []}
              title="Customer-wise Invoiced Revenue"
            />

            <View style={styles.exportRow}>
              <AppButton
                title="Export PDF"
                icon="file-pdf-box"
                onPress={handleExportPdf}
                loading={exporting}
                style={styles.col}
              />
              <AppButton
                title="Export Excel (CSV)"
                icon="file-excel-outline"
                variant="outline"
                onPress={handleExportCsv}
                disabled={exporting}
                style={styles.col}
              />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  noticeText: {
    flex: 1,
    fontSize: fonts.small,
    color: colors.primary,
  },
  filterCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  filterTitle: {
    fontSize: fonts.body,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  presetRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  presetChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  presetChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  presetText: {
    fontSize: fonts.small,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  presetTextActive: {
    color: colors.surface,
  },
  clearText: {
    fontSize: fonts.small,
    fontWeight: fonts.bold,
    color: colors.brandRed,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  col: {
    flex: 1,
  },
  gstCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardTitle: {
    fontSize: fonts.body,
    fontWeight: fonts.bold,
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  gstRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  gstLabel: {
    fontSize: fonts.body,
    color: colors.secondaryText,
  },
  gstVal: {
    fontSize: fonts.body,
    fontWeight: fonts.bold,
    color: colors.text,
  },
  emptyText: {
    fontSize: fonts.body,
    color: colors.secondaryText,
  },
  exportRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
