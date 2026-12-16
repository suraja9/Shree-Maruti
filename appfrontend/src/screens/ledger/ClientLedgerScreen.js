import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as XLSX from 'xlsx';
import { AppButton } from '../../components/common/AppButton';
import { AppInput } from '../../components/common/AppInput';
import { StateMessage } from '../../components/common/StateMessage';
import { DatePickerField } from '../../components/forms/DatePickerField';
import { SelectModalField } from '../../components/forms/SelectModalField';
import { LedgerTallyImportModal } from '../../components/ledger/LedgerTallyImportModal';
import { useApp } from '../../hooks/useApp';
import { listCustomers } from '../../services/customer/customerService';
import { createInvoice } from '../../services/invoice/invoiceService';
import {
  addLedgerPayment,
  deleteLedgerPayment,
  getClientLedgers,
  PAYMENT_MODES,
} from '../../services/ledger/ledgerService';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatDateDDMMYYYY } from '../../utils/date';
import { parseTallyLedgerWorkbook } from '../../utils/excelImport';
import { formatINR } from '../../utils/money';

const MODE_OPTIONS = PAYMENT_MODES.map((m) => ({ label: m, value: m }));

export function ClientLedgerScreen({ route, navigation }) {
  const initialCustomerId = route?.params?.customerId || null;
  const { settings, dataVersion, bumpDataVersion } = useApp();

  const [ledgerData, setLedgerData] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('ALL');
  const [expandedId, setExpandedId] = useState(initialCustomerId);
  const [entryFilterByParty, setEntryFilterByParty] = useState({});

  // Record payment modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payCustomerId, setPayCustomerId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => formatDateDDMMYYYY(new Date()));
  const [payMode, setPayMode] = useState('UPI');
  const [payReference, setPayReference] = useState('');
  const [payNote, setPayNote] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  // Confirm delete modal
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Tally Excel import state
  const [tallyImportState, setTallyImportState] = useState(null);
  const [tallyBusy, setTallyBusy] = useState(false);

  const loadLedgers = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError('');
    try {
      const [res, custList] = await Promise.all([
        getClientLedgers(),
        listCustomers({ includeInactive: true }).catch(() => []),
      ]);
      setLedgerData(res);
      setCustomers(custList);
    } catch (err) {
      setError(err.message || 'Could not load client ledger.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadLedgers();
  }, [loadLedgers, dataVersion]);

  const accounts = useMemo(() => ledgerData?.accounts || [], [ledgerData]);
  const summary = ledgerData?.summary || {
    totalBilled: 0,
    totalPaid: 0,
    totalOutstanding: 0,
    partiesWithDue: 0,
    totalParties: 0,
  };

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (filterMode === 'DUE' && acc.balancePaise <= 0) return false;
      if (filterMode === 'SETTLED' && acc.balancePaise > 0) return false;
      if (!q) return true;
      return (
        acc.customerName.toLowerCase().includes(q) ||
        (acc.gstin || '').toLowerCase().includes(q) ||
        (acc.placeOfSupply || '').toLowerCase().includes(q)
      );
    });
  }, [accounts, search, filterMode]);

  const partyOptions = useMemo(
    () =>
      accounts.map((acc) => ({
        label: acc.customerName,
        value: acc.customerId,
        subtitle: `Billed: ${formatINR(acc.totalBilled)} • Due: ${formatINR(acc.balance)}`,
      })),
    [accounts]
  );

  const toggleExpand = (customerId) => {
    setExpandedId((prev) => (prev === customerId ? null : customerId));
  };

  const openRecordPayment = (acc) => {
    const target =
      acc ||
      accounts.find((a) => a.customerId === expandedId) ||
      accounts[0];
    setPayCustomerId(target?.customerId || '');
    setPayAmount(
      target && target.balancePaise > 0 ? target.balance.toFixed(2) : ''
    );
    setPayDate(formatDateDDMMYYYY(new Date()));
    setPayMode('UPI');
    setPayReference('');
    setPayNote('');
    setPayModalOpen(true);
  };

  const handleSavePayment = async () => {
    const target = accounts.find((a) => a.customerId === payCustomerId);
    if (!target) {
      Alert.alert('Select Client', 'Please choose a client party.');
      return;
    }
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid payment amount > 0.');
      return;
    }
    setSavingPay(true);
    try {
      await addLedgerPayment({
        customerId: target.customerId,
        customerName: target.customerName,
        date: payDate,
        amount: amt,
        mode: payMode,
        reference: payReference,
        note: payNote,
      });
      setPayModalOpen(false);
      setExpandedId(target.customerId);
      bumpDataVersion();
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Could not record payment.');
    } finally {
      setSavingPay(false);
    }
  };

  const handleDeletePayment = async () => {
    if (!confirmDeleteEntry) return;
    setDeleting(true);
    try {
      await deleteLedgerPayment(confirmDeleteEntry.paymentId);
      setConfirmDeleteEntry(null);
      bumpDataVersion();
    } catch (err) {
      Alert.alert('Remove Failed', err.message || 'Could not remove entry.');
    } finally {
      setDeleting(false);
    }
  };

  const handlePickTallyExcel = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
        ],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      let workbook;
      if (Platform.OS === 'web') {
        const buffer = asset.file
          ? await asset.file.arrayBuffer()
          : await (await fetch(asset.uri)).arrayBuffer();
        workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
      } else {
        const pickedFile = new File(asset.uri);
        const base64 = await pickedFile.base64();
        workbook = XLSX.read(base64, { type: 'base64', cellDates: true });
      }
      const parsed = parseTallyLedgerWorkbook(workbook);
      setTallyImportState({ parsed, fileName: asset.name || 'Tally Sheet' });
    } catch (err) {
      Alert.alert(
        'Tally Import Error',
        err.message || 'Could not read the selected Tally file.'
      );
    }
  };

  const handleApplyTallyToLedger = async ({
    customerId: targetCustId,
    customerName: targetCustName,
    invoices: invList,
    receipts,
  }) => {
    setTallyBusy(true);
    try {
      for (const invPayload of invList) {
        await createInvoice(invPayload);
      }
      for (const recPayload of receipts) {
        await addLedgerPayment(recPayload);
      }
      setExpandedId(targetCustId);
      setTallyImportState(null);
      bumpDataVersion();
      Alert.alert(
        'Ledger Updated',
        `Imported ${invList.length} bill(s) and ${receipts.length} payment receipt(s) into ${targetCustName}.`
      );
    } catch (err) {
      Alert.alert('Tally Import Failed', err.message || 'Unable to post Tally entries.');
    } finally {
      setTallyBusy(false);
    }
  };

  if (loading && !ledgerData) {
    return (
      <View style={styles.padded}>
        <StateMessage type="loading" title="Loading client ledger..." />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.padded}>
        <StateMessage
          type="error"
          title="Unable to load ledger"
          message={error}
          actionLabel="Retry"
          onAction={() => loadLedgers()}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredAccounts}
        keyExtractor={(item) => String(item.customerId)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadLedgers(true);
            }}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <View style={styles.kpiRow}>
              <View style={[styles.kpiBox, shadows.card]}>
                <Text style={styles.kpiLabel}>Total Billed</Text>
                <Text style={[styles.kpiVal, { color: colors.primary }]}>
                  {formatINR(summary.totalBilled)}
                </Text>
              </View>
              <View style={[styles.kpiBox, shadows.card]}>
                <Text style={styles.kpiLabel}>Total Paid</Text>
                <Text style={[styles.kpiVal, { color: colors.success }]}>
                  {formatINR(summary.totalPaid)}
                </Text>
              </View>
            </View>

            <View style={[styles.dueBanner, shadows.card]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.dueBannerLabel}>Net Outstanding Balance</Text>
                <Text style={styles.dueBannerVal}>
                  {formatINR(summary.totalOutstanding)}
                </Text>
                <Text style={styles.dueBannerSub}>
                  {summary.partiesWithDue} of {summary.totalParties} parties have pending dues
                </Text>
              </View>
              <View style={styles.dueActionCol}>
                <AppButton
                  title="Add Payment"
                  icon="cash-plus"
                  variant="success"
                  size="sm"
                  onPress={() => openRecordPayment(null)}
                />
                <AppButton
                  title="Import Tally"
                  icon="file-excel-outline"
                  variant="outline"
                  size="sm"
                  onPress={handlePickTallyExcel}
                />
              </View>
            </View>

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
                placeholder="Search party name, GSTIN or city..."
                placeholderTextColor={colors.mutedText}
              />
            </View>

            <View style={styles.filterPills}>
              {[
                { key: 'ALL', label: 'All Parties' },
                { key: 'DUE', label: 'Has Due' },
                { key: 'SETTLED', label: 'Settled' },
              ].map((tab) => {
                const active = filterMode === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setFilterMode(tab.key)}
                    style={[
                      styles.filterPill,
                      active && styles.filterPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        active && styles.filterPillTextActive,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={
          <StateMessage
            type="empty"
            title="No matching parties"
            message="Try clearing your search or create an invoice first."
          />
        }
        renderItem={({ item }) => {
          const isOpen = expandedId === item.customerId;
          const activeEntryType = entryFilterByParty[item.customerId] || 'ALL';
          const visibleEntries = item.entries.filter((entry) =>
            activeEntryType === 'ALL' ? true : entry.entryType === activeEntryType
          );

          return (
            <View
              style={[
                styles.clientCard,
                shadows.card,
                isOpen && styles.clientCardExpanded,
              ]}
            >
              <Pressable onPress={() => toggleExpand(item.customerId)}>
                <View style={styles.clientTopRow}>
                  <View style={styles.chevronBadge}>
                    <MaterialCommunityIcons
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={isOpen ? colors.surface : colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.clientName} numberOfLines={2}>
                      {item.customerName}
                    </Text>
                    <Text style={styles.clientMeta}>
                      {item.invoiceCount} bill{item.invoiceCount === 1 ? '' : 's'} •{' '}
                      {item.paymentCount} payment{item.paymentCount === 1 ? '' : 's'}
                      {item.placeOfSupply ? ` • ${item.placeOfSupply}` : ''}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusTag,
                      {
                        backgroundColor:
                          item.balancePaise > 0
                            ? colors.brandRedSoft
                            : item.balancePaise < 0
                              ? colors.primarySoft
                              : colors.successSoft,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusTagText,
                        {
                          color:
                            item.balancePaise > 0
                              ? colors.brandRed
                              : item.balancePaise < 0
                                ? colors.primary
                                : colors.success,
                        },
                      ]}
                    >
                      {item.balancePaise > 0
                        ? 'DUE'
                        : item.balancePaise < 0
                          ? 'ADVANCE'
                          : 'SETTLED'}
                    </Text>
                  </View>
                </View>

                <View style={styles.clientAmounts}>
                  <View>
                    <Text style={styles.amtLabel}>Billed</Text>
                    <Text style={styles.amtVal}>{formatINR(item.totalBilled)}</Text>
                  </View>
                  <View>
                    <Text style={styles.amtLabel}>Paid</Text>
                    <Text style={[styles.amtVal, { color: colors.success }]}>
                      {formatINR(item.totalPaid)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.amtLabel}>Balance</Text>
                    <Text
                      style={[
                        styles.amtValBold,
                        {
                          color:
                            item.balancePaise > 0
                              ? colors.brandRed
                              : colors.success,
                        },
                      ]}
                    >
                      {formatINR(Math.abs(item.balance))}
                    </Text>
                  </View>
                </View>
              </Pressable>

              {/* INLINE DROPDOWN STATEMENT */}
              {isOpen ? (
                <View style={styles.dropdownBox}>
                  <View style={styles.dropdownHeader}>
                    <View style={styles.entryFilterRow}>
                      {[
                        { key: 'ALL', label: `All (${item.entries.length})` },
                        { key: 'BILL', label: `Bills (${item.invoiceCount})` },
                        { key: 'PAYMENT', label: `Paid (${item.paymentCount})` },
                      ].map((t) => {
                        const active = activeEntryType === t.key;
                        return (
                          <Pressable
                            key={t.key}
                            onPress={() =>
                              setEntryFilterByParty((prev) => ({
                                ...prev,
                                [item.customerId]: t.key,
                              }))
                            }
                            style={[
                              styles.entryFilterChip,
                              active && styles.entryFilterChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.entryFilterText,
                                active && styles.entryFilterTextActive,
                              ]}
                            >
                              {t.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Pressable
                      style={styles.recordInlineBtn}
                      onPress={() => openRecordPayment(item)}
                    >
                      <MaterialCommunityIcons
                        name="cash-plus"
                        size={14}
                        color={colors.surface}
                      />
                      <Text style={styles.recordInlineText}>+ Payment</Text>
                    </Pressable>
                  </View>

                  {visibleEntries.length === 0 ? (
                    <Text style={styles.emptyDropdownText}>
                      No entries in this view yet. Bills created for this client appear automatically.
                    </Text>
                  ) : (
                    visibleEntries.map((entry) => (
                      <Pressable
                        key={entry.id}
                        style={styles.entryRowCard}
                        onPress={() => {
                          if (entry.entryType === 'BILL') {
                            navigation.navigate('InvoiceDetails', {
                              invoiceId: entry.invoiceId,
                            });
                          }
                        }}
                      >
                        <View style={styles.entryTopRow}>
                          <View style={styles.entryRefRow}>
                            <View
                              style={[
                                styles.entryBadge,
                                {
                                  backgroundColor:
                                    entry.entryType === 'BILL'
                                      ? colors.primarySoft
                                      : colors.successSoft,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.entryBadgeText,
                                  {
                                    color:
                                      entry.entryType === 'BILL'
                                        ? colors.primary
                                        : colors.success,
                                  },
                                ]}
                              >
                                {entry.entryType}
                              </Text>
                            </View>
                            <Text style={styles.entryRef}>{entry.reference}</Text>
                          </View>
                          <Text style={styles.entryDate}>{entry.date}</Text>
                        </View>

                        <Text style={styles.entryParticulars}>{entry.particulars}</Text>

                        <View style={styles.entryBottomRow}>
                          <Text
                            style={[
                              styles.entryAmtVal,
                              {
                                color:
                                  entry.entryType === 'BILL'
                                    ? colors.text
                                    : colors.success,
                              },
                            ]}
                          >
                            {entry.entryType === 'BILL'
                              ? `Dr +${formatINR(entry.debit)}`
                              : `Cr -${formatINR(entry.credit)}`}
                          </Text>

                          <Text
                            style={[
                              styles.entryBalVal,
                              {
                                color:
                                  entry.runningBalancePaise > 0
                                    ? colors.brandRed
                                    : colors.success,
                              },
                            ]}
                          >
                            Bal: {formatINR(Math.abs(entry.runningBalance))}{' '}
                            {entry.runningBalancePaise < 0 ? 'Cr' : 'Dr'}
                          </Text>
                        </View>

                        {entry.entryType === 'PAYMENT' ? (
                          <Pressable
                            style={styles.removePayBtn}
                            onPress={() => setConfirmDeleteEntry(entry)}
                          >
                            <MaterialCommunityIcons
                              name="trash-can-outline"
                              size={13}
                              color={colors.brandRed}
                            />
                            <Text style={styles.removePayText}>Remove</Text>
                          </Pressable>
                        ) : null}
                      </Pressable>
                    ))
                  )}
                </View>
              ) : null}
            </View>
          );
        }}
      />

      {/* RECORD PAYMENT MODAL */}
      <Modal
        visible={payModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!savingPay) setPayModalOpen(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalCard, shadows.card]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record Party Payment</Text>
              <Pressable onPress={() => !savingPay && setPayModalOpen(false)}>
                <MaterialCommunityIcons
                  name="close"
                  size={22}
                  color={colors.secondaryText}
                />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <SelectModalField
                label="Client / Party"
                required
                searchable
                value={payCustomerId}
                options={partyOptions}
                onSelect={(nextId) => {
                  setPayCustomerId(nextId);
                  const acc = accounts.find((a) => a.customerId === nextId);
                  if (acc && acc.balancePaise > 0) {
                    setPayAmount(acc.balance.toFixed(2));
                  }
                }}
              />

              <AppInput
                label="Amount Received (₹)"
                required
                keyboardType="decimal-pad"
                value={payAmount}
                onChangeText={setPayAmount}
                placeholder="e.g. 4897.00"
              />

              <DatePickerField
                label="Payment Date"
                required
                value={payDate}
                onChange={setPayDate}
              />

              <SelectModalField
                label="Payment Mode"
                value={payMode}
                options={MODE_OPTIONS}
                onSelect={setPayMode}
              />

              <AppInput
                label="Reference / UTR / Cheque No"
                value={payReference}
                onChangeText={setPayReference}
                placeholder="e.g. UPI/884120"
              />

              <AppInput
                label="Notes / Remarks"
                value={payNote}
                onChangeText={setPayNote}
                placeholder="e.g. Part payment / Against CR/BEL/0047"
              />

              <View style={styles.modalActions}>
                <AppButton
                  title="Cancel"
                  variant="outline"
                  onPress={() => setPayModalOpen(false)}
                  disabled={savingPay}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Save Entry"
                  variant="success"
                  onPress={handleSavePayment}
                  loading={savingPay}
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* CONFIRM DELETE PAYMENT MODAL */}
      <Modal
        visible={Boolean(confirmDeleteEntry)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setConfirmDeleteEntry(null);
        }}
      >
        <View style={styles.confirmBackdrop}>
          <View style={[styles.confirmCard, shadows.card]}>
            <Text style={styles.confirmTitle}>Remove Payment Entry?</Text>
            <Text style={styles.confirmSub}>
              Remove payment of{' '}
              {confirmDeleteEntry ? formatINR(confirmDeleteEntry.credit) : ''} dated{' '}
              {confirmDeleteEntry?.date}?
            </Text>
            <View style={styles.modalActions}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setConfirmDeleteEntry(null)}
                disabled={deleting}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Yes, Remove"
                variant="danger"
                onPress={handleDeletePayment}
                loading={deleting}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {tallyImportState ? (
        <LedgerTallyImportModal
          parsed={tallyImportState.parsed}
          fileName={tallyImportState.fileName}
          accounts={accounts}
          customers={customers}
          initialCustomerId={expandedId || ''}
          defaultTaxConfig={{
            taxMode: settings?.invoice?.defaultTaxMode || 'CGST_SGST',
            cgstRate: Number(settings?.invoice?.defaultCgstRate ?? 9),
            sgstRate: Number(settings?.invoice?.defaultSgstRate ?? 9),
            igstRate: Number(settings?.invoice?.defaultIgstRate ?? 18),
            defaultHsnSac: settings?.invoice?.defaultHsnSac || '996812',
          }}
          busy={tallyBusy}
          onClose={() => setTallyImportState(null)}
          onImportToLedger={handleApplyTallyToLedger}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  padded: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  listHeader: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  kpiVal: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  dueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dueBannerLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  dueBannerVal: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.brandRed,
    marginTop: 2,
  },
  dueBannerSub: {
    fontSize: 11,
    color: colors.mutedText,
    marginTop: 2,
  },
  dueActionCol: {
    gap: 6,
  },
  searchBar: {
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
    fontSize: 14,
    color: colors.text,
  },
  filterPills: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  filterPillTextActive: {
    color: colors.surface,
  },
  clientCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  clientCardExpanded: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  clientTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  chevronBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  clientName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  clientMeta: {
    fontSize: 11,
    color: colors.secondaryText,
    marginTop: 3,
    marginBottom: spacing.sm,
  },
  clientAmounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  amtLabel: {
    fontSize: 10,
    color: colors.mutedText,
  },
  amtVal: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginTop: 2,
  },
  amtValBold: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  dropdownBox: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  entryFilterRow: {
    flexDirection: 'row',
    gap: 6,
    flex: 1,
    flexWrap: 'wrap',
  },
  entryFilterChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  entryFilterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  entryFilterText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  entryFilterTextActive: {
    color: colors.surface,
  },
  recordInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.success,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  recordInlineText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.surface,
  },
  emptyDropdownText: {
    fontSize: 12,
    color: colors.secondaryText,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  entryRowCard: {
    backgroundColor: colors.background,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  entryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  entryRefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  entryBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  entryBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  entryRef: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  entryDate: {
    fontSize: 11,
    color: colors.secondaryText,
  },
  entryParticulars: {
    fontSize: 12,
    color: colors.text,
    marginBottom: 6,
  },
  entryBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  entryAmtVal: {
    fontSize: 12,
    fontWeight: '700',
  },
  entryBalVal: {
    fontSize: 12,
    fontWeight: '800',
  },
  removePayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-end',
    marginTop: 6,
    backgroundColor: colors.brandRedSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  removePayText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.brandRed,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.primary,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.xl,
  },
  confirmTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  confirmSub: {
    fontSize: 13,
    color: colors.secondaryText,
    marginTop: 6,
    lineHeight: 18,
  },
});
