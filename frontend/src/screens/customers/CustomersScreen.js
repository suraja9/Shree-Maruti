import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppButton } from '../../components/common/AppButton';
import { BrandHeader } from '../../components/common/BrandHeader';
import { StateMessage } from '../../components/common/StateMessage';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../hooks/useApp';
import { listCustomers, updateCustomer } from '../../services/customer/customerService';
import { listInvoices } from '../../services/invoice/invoiceService';
import { isIssued } from '../../services/mock/mockStore';
import { colors, radii, shadows, spacing, fonts } from '../../theme/tokens';
import { formatINR, toPaise } from '../../utils/money';
import { placeFromAddress } from '../../utils/validators';
import { Touchable } from '../../components/common/Touchable';

export function CustomersScreen({ navigation }) {
  const { dataVersion, bumpDataVersion } = useApp();
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [customers, setCustomers] = useState([]);
  const [owedPaise, setOwedPaise] = useState({}); // customer id -> unpaid total

  const loadCustomers = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError('');
    try {
      const [list, invoices] = await Promise.all([listCustomers(), listInvoices()]);
      setCustomers(list);
      const owed = {};
      for (const inv of invoices) {
        if (isIssued(inv) && !inv.paidAt && inv.customerId) {
          owed[inv.customerId] = (owed[inv.customerId] || 0) + (inv.grandTotalPaise ?? toPaise(inv.grandTotal));
        }
      }
      setOwedPaise(owed);
    } catch (err) {
      setError(err.message || 'Unable to load customers.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers, dataVersion]);

  // Filtered on the phone: a request per keystroke could show results for an older search.
  const visibleCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (!showInactive && !c.isActive) return false;
      if (!q) return true;
      return [c.companyName, c.gstin, c.placeOfSupply, c.billingAddress, c.contactPerson].some((v) =>
        (v || '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, showInactive]);

  const handleToggleActive = async (customer) => {
    try {
      await updateCustomer(customer.id, { isActive: !customer.isActive });
      bumpDataVersion();
    } catch (err) {
      setError(err.message || 'Could not update customer status.');
    }
  };

  return (
    <View style={styles.safeArea}>
      <BrandHeader
        title="Customers"
        subtitle="Manage billing accounts & GSTIN profiles"
        onPressSettings={() => navigation.navigate('Settings')}
      />

      <View style={styles.controls}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={18} color={colors.secondaryText} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search company, GSTIN or city..."
            placeholderTextColor={colors.mutedText}
          />
          {search ? (
            <Touchable onPress={() => setSearch('')} accessibilityRole="button" accessibilityLabel="Clear search">
              <MaterialCommunityIcons name="close-circle" size={18} color={colors.mutedText} />
            </Touchable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          <Touchable
            style={[styles.filterChip, !showInactive && styles.filterChipActive]}
            onPress={() => setShowInactive((prev) => !prev)}
          >
            <Text
              style={[
                styles.filterChipText,
                !showInactive && styles.filterChipTextActive,
              ]}
            >
              {showInactive ? 'Showing: All' : 'Showing: Active Only'}
            </Text>
          </Touchable>

          <AppButton
            title="Add Customer"
            icon="account-plus-outline"
            size="sm"
            onPress={() => navigation.navigate('CustomerForm', { mode: 'create' })}
          />
        </View>
      </View>

      {loading && customers.length === 0 ? (
        <View style={styles.padded}>
          <StateMessage type="loading" title="Loading customers..." />
        </View>
      ) : error ? (
        <View style={styles.padded}>
          <StateMessage
            type="error"
            title="Could not load customers"
            message={error}
            actionLabel="Retry"
            onAction={() => loadCustomers()}
          />
        </View>
      ) : (
        <FlatList
          data={visibleCustomers}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadCustomers(true);
              }}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <StateMessage
              type="empty"
              title="No customers found"
              message="Add a customer to auto-fill billing details on invoices."
              actionLabel="Add Customer"
              onAction={() => navigation.navigate('CustomerForm', { mode: 'create' })}
            />
          }
          renderItem={({ item }) => (
            <Touchable
              style={[styles.card, shadows.card]}
              onPress={() =>
                navigation.navigate('CustomerForm', {
                  mode: 'view',
                  customer: item,
                })
              }
            >
              <View style={styles.cardTop}>
                <Text style={styles.companyName} numberOfLines={2}>
                  {item.companyName}
                </Text>
                <StatusBadge status={item.isActive ? 'ACTIVE' : 'INACTIVE'} />
              </View>

              <Text style={styles.metaText}>
                GSTIN: {item.gstin || 'Unregistered'}
              </Text>
              <Text style={styles.metaText}>
                {placeFromAddress(item.billingAddress) || item.placeOfSupply} •{' '}
                {item.contactPerson || 'No contact'}
              </Text>
              {owedPaise[item.id] ? (
                <Text style={styles.owedText}>Owes {formatINR(owedPaise[item.id], true)}</Text>
              ) : null}

              <View style={styles.cardActions}>
                <Touchable
                  style={styles.actionPill}
                  onPress={() =>
                    navigation.navigate('CustomerForm', {
                      mode: 'edit',
                      customer: item,
                    })
                  }
                >
                  <MaterialCommunityIcons
                    name="pencil-outline"
                    size={15}
                    color={colors.primary}
                  />
                  <Text style={styles.actionText}>Edit</Text>
                </Touchable>

                <Touchable
                  style={styles.actionPill}
                  onPress={() => handleToggleActive(item)}
                >
                  <MaterialCommunityIcons
                    name={item.isActive ? 'account-off-outline' : 'account-check-outline'}
                    size={15}
                    color={item.isActive ? colors.brandRed : colors.success}
                  />
                  <Text
                    style={[
                      styles.actionText,
                      { color: item.isActive ? colors.brandRed : colors.success },
                    ]}
                  >
                    {item.isActive ? 'Deactivate' : 'Activate'}
                  </Text>
                </Touchable>
              </View>
            </Touchable>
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: spacing.sm,
    fontSize: fonts.body,
    color: colors.text,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: fonts.small,
    fontWeight: fonts.semibold,
    color: colors.secondaryText,
  },
  filterChipTextActive: {
    color: colors.primary,
  },
  padded: {
    padding: spacing.lg,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: 6,
  },
  companyName: {
    flex: 1,
    fontSize: fonts.title,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  metaText: {
    fontSize: fonts.small,
    color: colors.secondaryText,
    marginTop: 2,
  },
  owedText: {
    fontSize: fonts.body,
    fontWeight: fonts.bold,
    color: colors.warning,
    marginTop: 4,
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionText: {
    fontSize: fonts.small,
    fontWeight: fonts.semibold,
    color: colors.primary,
  },
});
