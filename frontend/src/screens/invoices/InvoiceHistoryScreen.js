import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BrandHeader } from '../../components/common/BrandHeader';
import { StateMessage } from '../../components/common/StateMessage';
import { DatePickerField } from '../../components/forms/DatePickerField';
import { SelectModalField } from '../../components/forms/SelectModalField';
import { InvoiceListItem } from '../../components/invoice/InvoiceListItem';
import { INVOICE_STATUSES } from '../../constants/branding';
import { useApp } from '../../hooks/useApp';
import {
  listInvoices,
  previewInvoicePdf,
  shareInvoicePdf,
} from '../../services/invoice/invoiceService';
import { colors, radii, spacing, fonts } from '../../theme/tokens';
import { getMonthKey, getMonthLabel, parseDDMMYYYY } from '../../utils/date';
import { Touchable } from '../../components/common/Touchable';

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'ALL' },
  ...INVOICE_STATUSES.map((s) => ({ label: s, value: s })),
];

export function InvoiceHistoryScreen({ navigation }) {
  const { dataVersion, settings } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [allInvoices, setAllInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadInvoices = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError('');
    try {
      const items = await listInvoices();
      setAllInvoices(items);
    } catch (err) {
      setError(err.message || 'Could not load invoices.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices, dataVersion]);

  const monthOptions = useMemo(() => {
    const keys = Array.from(
      new Set(allInvoices.map((inv) => getMonthKey(inv.invoiceDate)))
    )
      .sort()
      .reverse();
    return [
      { label: 'All Months', value: 'ALL' },
      ...keys.map((k) => ({ label: getMonthLabel(k), value: k })),
    ];
  }, [allInvoices]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allInvoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (monthFilter !== 'ALL' && getMonthKey(inv.invoiceDate) !== monthFilter) {
        return false;
      }
      if (dateFilter && inv.invoiceDate !== dateFilter) return false;
      if (q) {
        return (
          (inv.invoiceNumber || '').toLowerCase().includes(q) ||
          (inv.customerName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allInvoices, search, statusFilter, monthFilter, dateFilter]);

  const handleViewPdf = async (invoice) => {
    setBusyId(invoice.id);
    try {
      await previewInvoicePdf(invoice, settings);
    } catch (err) {
      Alert.alert('PDF Failed', err.message || 'Unable to open PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const handleShare = async (invoice) => {
    setBusyId(invoice.id);
    try {
      await shareInvoicePdf(invoice, settings);
    } catch (err) {
      Alert.alert('Share Failed', err.message || 'Unable to share PDF.');
    } finally {
      setBusyId(null);
    }
  };

  const activeFilterCount =
    (statusFilter !== 'ALL' ? 1 : 0) +
    (monthFilter !== 'ALL' ? 1 : 0) +
    (dateFilter ? 1 : 0);

  return (
    <View style={styles.safeArea}>
      <BrandHeader
        title="Invoices"
        subtitle="Search, preview, share PDF & duplicate"
        onPressSettings={() => navigation.navigate('Settings')}
      />

      <View style={styles.controls}>
        <View style={styles.searchRow}>
          <View style={styles.searchBar}>
            <MaterialCommunityIcons
              name="magnify"
              size={18}
              color={colors.secondaryText}
            />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Search invoice no. or customer..."
              placeholderTextColor={colors.mutedText}
            />
            {search ? (
              <Touchable onPress={() => setSearch('')} accessibilityRole="button" accessibilityLabel="Clear search">
                <MaterialCommunityIcons
                  name="close-circle"
                  size={18}
                  color={colors.mutedText}
                />
              </Touchable>
            ) : null}
          </View>

          <Touchable
            style={[
              styles.filterToggleBtn,
              activeFilterCount > 0 && styles.filterToggleActive,
            ]}
            onPress={() => setShowFilters((p) => !p)}
          >
            <MaterialCommunityIcons
              name="filter-variant"
              size={20}
              color={activeFilterCount > 0 ? colors.surface : colors.primary}
            />
            {activeFilterCount > 0 ? (
              <Text style={styles.filterCountText}>{activeFilterCount}</Text>
            ) : null}
          </Touchable>
        </View>

        {showFilters ? (
          <View style={styles.filterBox}>
            <View style={styles.twoCol}>
              <View style={styles.col}>
                <SelectModalField
                  label="Status"
                  value={statusFilter}
                  options={STATUS_OPTIONS}
                  onSelect={setStatusFilter}
                />
              </View>
              <View style={styles.col}>
                <SelectModalField
                  label="Month / Year"
                  value={monthFilter}
                  options={monthOptions}
                  onSelect={setMonthFilter}
                />
              </View>
            </View>

            <DatePickerField
              label="Exact Date (Optional)"
              value={dateFilter}
              onChange={setDateFilter}
            />

            <Touchable
              onPress={() => {
                setStatusFilter('ALL');
                setMonthFilter('ALL');
                setDateFilter('');
              }}
              style={styles.clearFiltersBtn}
            >
              <Text style={styles.clearFiltersText}>Clear All Filters</Text>
            </Touchable>
          </View>
        ) : null}
      </View>

      {loading && allInvoices.length === 0 ? (
        <View style={styles.padded}>
          <StateMessage type="loading" title="Loading invoices..." />
        </View>
      ) : error ? (
        <View style={styles.padded}>
          <StateMessage
            type="error"
            title="Could not load invoices"
            message={error}
            actionLabel="Retry"
            onAction={() => loadInvoices()}
          />
        </View>
      ) : (
        <FlatList
          data={filteredInvoices}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadInvoices(true);
              }}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <StateMessage
              type="empty"
              title={allInvoices.length ? 'No matching invoices' : 'No invoices yet'}
              message={
                allInvoices.length
                  ? 'Try clearing filters or create a new invoice.'
                  : 'Create your first invoice; it will be listed here.'
              }
              actionLabel="Create Invoice"
              onAction={() => navigation.navigate('CreateInvoice')}
            />
          }
          renderItem={({ item }) => (
            <InvoiceListItem
              invoice={item}
              showTaxable
              onPress={() =>
                navigation.navigate('InvoiceDetails', { invoiceId: item.id })
              }
              actions={
                <>
                  <Touchable
                    style={styles.quickBtn}
                    onPress={() => handleViewPdf(item)}
                    disabled={busyId === item.id}
                  >
                    <MaterialCommunityIcons
                      name="file-eye-outline"
                      size={15}
                      color={colors.primary}
                    />
                    <Text style={styles.quickBtnText}>PDF</Text>
                  </Touchable>

                  <Touchable
                    style={styles.quickBtn}
                    onPress={() => handleShare(item)}
                    disabled={busyId === item.id}
                  >
                    <MaterialCommunityIcons
                      name="share-variant-outline"
                      size={15}
                      color={colors.primary}
                    />
                    <Text style={styles.quickBtnText}>Share</Text>
                  </Touchable>

                  <Touchable
                    style={styles.quickBtn}
                    onPress={() =>
                      navigation.navigate('CreateInvoice', { duplicateFrom: item })
                    }
                  >
                    <MaterialCommunityIcons
                      name="content-copy"
                      size={15}
                      color={colors.primary}
                    />
                    <Text style={styles.quickBtnText}>Duplicate</Text>
                  </Touchable>

                  {item.status === 'DRAFT' ? (
                    <Touchable
                      style={[styles.quickBtn, styles.editDraftBtn]}
                      onPress={() =>
                        navigation.navigate('CreateInvoice', { editInvoice: item })
                      }
                    >
                      <MaterialCommunityIcons
                        name="pencil-outline"
                        size={15}
                        color={colors.warning}
                      />
                      <Text style={[styles.quickBtnText, { color: colors.warning }]}>
                        Edit Draft
                      </Text>
                    </Touchable>
                  ) : null}
                </>
              }
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  controls: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: spacing.sm,
    fontSize: fonts.body,
    color: colors.text,
  },
  filterToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 42,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  filterToggleActive: {
    backgroundColor: colors.primary,
  },
  filterCountText: {
    color: colors.surface,
    fontSize: fonts.small,
    fontWeight: fonts.bold,
  },
  filterBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  col: {
    flex: 1,
  },
  clearFiltersBtn: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
  },
  clearFiltersText: {
    fontSize: fonts.small,
    fontWeight: fonts.bold,
    color: colors.brandRed,
  },
  padded: {
    padding: spacing.lg,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  editDraftBtn: {
    backgroundColor: colors.warningSoft,
  },
  quickBtnText: {
    fontSize: fonts.small,
    fontWeight: fonts.semibold,
    color: colors.primary,
  },
});
