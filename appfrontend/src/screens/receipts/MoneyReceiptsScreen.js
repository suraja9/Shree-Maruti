import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppButton } from '../../components/common/AppButton';
import { AppInput } from '../../components/common/AppInput';
import { StateMessage } from '../../components/common/StateMessage';
import { DatePickerField } from '../../components/forms/DatePickerField';
import { SelectModalField } from '../../components/forms/SelectModalField';
import { MoneyReceiptPreviewDocument } from '../../components/receipt/MoneyReceiptPreviewDocument';
import {
  openReceiptWhatsAppChat,
  SendMoneyReceiptEmailModal,
} from '../../components/receipt/SendMoneyReceiptEmailModal';
import { RECEIPT_PAYMENT_MODES } from '../../constants/branding';
import { useApp } from '../../hooks/useApp';
import { listCustomers } from '../../services/customer/customerService';
import {
  createReceipt,
  deleteReceipt,
  getNextReceiptNumber,
  listReceipts,
  previewReceiptPdf,
  sendReceiptEmail,
  shareReceiptPdf,
  updateReceipt,
} from '../../services/receipt/receiptService';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatDateDDMMYYYY } from '../../utils/date';
import { formatINR, numberToIndianWords } from '../../utils/money';

const MODE_LABELS = {
  UPI: 'UPI',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
};

export function MoneyReceiptsScreen() {
  const { settings, dataVersion, bumpDataVersion } = useApp();

  const [viewMode, setViewMode] = useState('LIST'); // 'LIST' | 'FORM' | 'DETAIL'
  const [receipts, setReceipts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [emailModalVisible, setEmailModalVisible] = useState(false);
  const [emailTargetReceipt, setEmailTargetReceipt] = useState(null);

  // Form state
  const todayStr = formatDateDDMMYYYY(new Date());
  const [receiptNumber, setReceiptNumber] = useState('');
  const [receiptDate, setReceiptDate] = useState(todayStr);
  const [customerId, setCustomerId] = useState('');
  const [receivedFrom, setReceivedFrom] = useState('');
  const [amount, setAmount] = useState('');
  const [amountInWords, setAmountInWords] = useState('');
  const [wordsManual, setWordsManual] = useState(false);
  const [towards, setTowards] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [copyLabel, setCopyLabel] = useState(
    settings?.receipt?.copyLabel || 'CUSTOMER COPY'
  );
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [showLivePreview, setShowLivePreview] = useState(false);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError('');
    try {
      const [rcptList, custList] = await Promise.all([
        listReceipts(),
        listCustomers({ includeInactive: true }).catch(() => []),
      ]);
      setReceipts(rcptList);
      setCustomers(custList);
    } catch (err) {
      setError(err.message || 'Unable to load money receipts.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll, dataVersion]);

  const customerOptions = useMemo(
    () =>
      customers.map((c) => ({
        label: c.companyName,
        value: c.id,
        subtitle: c.phone || c.email || c.placeOfSupply || '',
        raw: c,
      })),
    [customers]
  );

  const filteredReceipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return receipts;
    return receipts.filter(
      (r) =>
        String(r.receiptNumber || '').toLowerCase().includes(q) ||
        String(r.receivedFrom || '').toLowerCase().includes(q) ||
        String(r.towards || '').toLowerCase().includes(q) ||
        String(r.referenceNo || '').toLowerCase().includes(q)
    );
  }, [receipts, search]);

  const openCreateForm = async () => {
    setEditingId(null);
    const nextNo = await getNextReceiptNumber();
    setReceiptNumber(nextNo);
    setReceiptDate(formatDateDDMMYYYY(new Date()));
    setCustomerId('');
    setReceivedFrom('');
    setAmount('');
    setAmountInWords('');
    setWordsManual(false);
    setTowards('');
    setPaymentMode('UPI');
    setReferenceNo('');
    setCopyLabel(settings?.receipt?.copyLabel || 'CUSTOMER COPY');
    setCustomerEmail('');
    setCustomerPhone('');
    setShowLivePreview(false);
    setViewMode('FORM');
  };

  const openEditForm = (rcpt) => {
    setEditingId(rcpt.id);
    setReceiptNumber(rcpt.receiptNumber || '');
    setReceiptDate(rcpt.receiptDate || todayStr);
    setCustomerId(rcpt.customerId || '');
    setReceivedFrom(rcpt.receivedFrom || '');
    setAmount(String(rcpt.amount ?? ''));
    setAmountInWords(
      rcpt.amountInWords || numberToIndianWords(rcpt.amount || 0)
    );
    setWordsManual(false);
    setTowards(rcpt.towards || '');
    setPaymentMode(rcpt.paymentMode || 'UPI');
    setReferenceNo(rcpt.referenceNo || '');
    setCopyLabel(rcpt.copyLabel || settings?.receipt?.copyLabel || 'CUSTOMER COPY');
    setCustomerEmail(rcpt.customerEmail || '');
    setCustomerPhone(rcpt.customerPhone || '');
    setShowLivePreview(false);
    setViewMode('FORM');
  };

  const handleSelectCustomer = (cid) => {
    setCustomerId(cid);
    const cust = customers.find((c) => c.id === cid);
    if (!cust) return;
    setReceivedFrom(cust.companyName || '');
    if (cust.email) setCustomerEmail(cust.email);
    if (cust.phone) setCustomerPhone(cust.phone);
  };

  const handleAmountChange = (val) => {
    setAmount(val);
    if (!wordsManual) {
      const num = Number(val);
      setAmountInWords(
        Number.isFinite(num) && num > 0 ? numberToIndianWords(num) : ''
      );
    }
  };

  const buildPayload = () => ({
    receiptNumber: receiptNumber.trim(),
    receiptDate: receiptDate.trim() || todayStr,
    customerId: customerId || null,
    receivedFrom: receivedFrom.trim(),
    amount: Number(amount) || 0,
    amountInWords:
      amountInWords.trim() ||
      (Number(amount) > 0 ? numberToIndianWords(Number(amount)) : ''),
    towards: towards.trim(),
    paymentMode,
    referenceNo: referenceNo.trim(),
    copyLabel: copyLabel.trim() || 'CUSTOMER COPY',
    customerEmail: customerEmail.trim(),
    customerPhone: customerPhone.trim(),
  });

  const handleSave = async (afterAction = null) => {
    const payload = buildPayload();
    if (!payload.receivedFrom) {
      Alert.alert('Validation', 'Please enter Party / Customer name.');
      return;
    }
    if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
      Alert.alert('Validation', 'Please enter a valid amount greater than 0.');
      return;
    }
    setSaving(true);
    try {
      const saved = editingId
        ? await updateReceipt(editingId, payload)
        : await createReceipt(payload);
      bumpDataVersion();
      setSelectedReceipt(saved);

      if (afterAction === 'EMAIL') {
        setEmailTargetReceipt(saved);
        setEmailModalVisible(true);
        setViewMode('DETAIL');
      } else if (afterAction === 'WHATSAPP') {
        setViewMode('DETAIL');
        await shareReceiptPdf(saved, settings).catch(async () => {
          await openReceiptWhatsAppChat(saved, saved.customerPhone);
        });
      } else {
        setViewMode('DETAIL');
        Alert.alert('Saved', `Money Receipt #${saved.receiptNumber} saved.`);
      }
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Could not save money receipt.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (rcpt) => {
    Alert.alert(
      'Delete Money Receipt',
      `Delete Money Receipt #${rcpt.receiptNumber}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteReceipt(rcpt.id);
              bumpDataVersion();
              if (selectedReceipt?.id === rcpt.id) {
                setSelectedReceipt(null);
                setViewMode('LIST');
              }
            } catch (err) {
              Alert.alert('Delete Failed', err.message || 'Could not delete.');
            }
          },
        },
      ]
    );
  };

  if (viewMode === 'FORM') {
    const previewData = buildPayload();
    return (
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topRow}>
            <AppButton
              title="Back"
              icon="arrow-left"
              variant="outline"
              size="sm"
              onPress={() => setViewMode(selectedReceipt ? 'DETAIL' : 'LIST')}
            />
            <Pressable
              style={styles.previewToggle}
              onPress={() => setShowLivePreview((p) => !p)}
            >
              <MaterialCommunityIcons
                name={showLivePreview ? 'pencil-outline' : 'eye-outline'}
                size={16}
                color={colors.primary}
              />
              <Text style={styles.previewToggleText}>
                {showLivePreview ? 'Hide Preview' : 'Template Preview'}
              </Text>
            </Pressable>
          </View>

          {showLivePreview ? (
            <View style={styles.previewWrap}>
              <MoneyReceiptPreviewDocument
                receipt={previewData}
                settings={settings}
              />
            </View>
          ) : null}

          <View style={[styles.card, shadows.card]}>
            <Text style={styles.cardTitle}>
              {editingId
                ? `Edit Money Receipt #${receiptNumber}`
                : 'Money Receipt Details'}
            </Text>

            <View style={styles.twoCol}>
              <View style={styles.col}>
                <AppInput
                  label="Receipt No. (Seq)"
                  value={receiptNumber}
                  onChangeText={setReceiptNumber}
                />
              </View>
              <View style={styles.col}>
                <DatePickerField
                  label="Receipt Date"
                  value={receiptDate}
                  onChange={setReceiptDate}
                />
              </View>
            </View>

            <SelectModalField
              label="Select Saved Customer (Optional)"
              placeholder="Choose party or type manually below"
              value={customerId}
              options={customerOptions}
              onSelect={handleSelectCustomer}
            />

            <AppInput
              label="Received With Thanks From"
              required
              value={receivedFrom}
              onChangeText={setReceivedFrom}
              placeholder="e.g. SMEC (INDIA) PVT. LTD."
            />

            <AppInput
              label="Amount (₹)"
              required
              value={amount}
              onChangeText={handleAmountChange}
              keyboardType="decimal-pad"
              placeholder="3065.00"
            />

            <AppInput
              label="The Sum of Rupees (in Words)"
              value={amountInWords}
              onChangeText={(v) => {
                setWordsManual(true);
                setAmountInWords(v);
              }}
              placeholder="Auto-filled from amount"
            />

            <AppInput
              label="Towards / Particulars"
              value={towards}
              onChangeText={setTowards}
              placeholder="e.g. Courier Bill for the month of Nov'26"
            />

            <Text style={styles.modeLabel}>Payment Mode</Text>
            <View style={styles.modeChips}>
              {RECEIPT_PAYMENT_MODES.map((m) => {
                const active = paymentMode === m.value;
                return (
                  <Pressable
                    key={m.value}
                    onPress={() => setPaymentMode(m.value)}
                    style={[
                      styles.modeChip,
                      active && styles.modeChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeChipText,
                        active && styles.modeChipTextActive,
                      ]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.twoCol}>
              <View style={styles.col}>
                <AppInput
                  label="Transaction / Ref No."
                  value={referenceNo}
                  onChangeText={setReferenceNo}
                  placeholder="UTR / Cheque #"
                />
              </View>
              <View style={styles.col}>
                <AppInput
                  label="Copy Label"
                  value={copyLabel}
                  onChangeText={setCopyLabel}
                  placeholder="CUSTOMER COPY"
                />
              </View>
            </View>

            <View style={styles.twoCol}>
              <View style={styles.col}>
                <AppInput
                  label="Party Email"
                  value={customerEmail}
                  onChangeText={setCustomerEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="party@company.com"
                />
              </View>
              <View style={styles.col}>
                <AppInput
                  label="Party Phone (WhatsApp)"
                  value={customerPhone}
                  onChangeText={setCustomerPhone}
                  keyboardType="phone-pad"
                  placeholder="98640XXXXX"
                />
              </View>
            </View>
          </View>

          <View style={styles.actionsStack}>
            <AppButton
              title={editingId ? 'Update Receipt' : 'Save Receipt'}
              icon="content-save-outline"
              onPress={() => handleSave(null)}
              loading={saving}
            />
            <View style={styles.twoCol}>
              <AppButton
                title="Save & Email PDF"
                icon="email-fast-outline"
                variant="outline"
                onPress={() => handleSave('EMAIL')}
                disabled={saving}
                style={styles.col}
              />
              <AppButton
                title="Save & Share PDF"
                icon="whatsapp"
                variant="success"
                onPress={() => handleSave('WHATSAPP')}
                disabled={saving}
                style={styles.col}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  if (viewMode === 'DETAIL' && selectedReceipt) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <View style={styles.topRow}>
          <AppButton
            title="All Receipts"
            icon="arrow-left"
            variant="outline"
            size="sm"
            onPress={() => setViewMode('LIST')}
          />
          <View style={styles.topRightActions}>
            <AppButton
              title="Edit"
              icon="pencil-outline"
              variant="subtle"
              size="sm"
              onPress={() => openEditForm(selectedReceipt)}
            />
            <AppButton
              title="Delete"
              icon="trash-can-outline"
              variant="danger"
              size="sm"
              onPress={() => handleDelete(selectedReceipt)}
            />
          </View>
        </View>

        {selectedReceipt.lastEmailedTo ? (
          <View style={styles.sentBanner}>
            <MaterialCommunityIcons
              name="email-check-outline"
              size={16}
              color={colors.success}
            />
            <Text style={styles.sentBannerText}>
              Emailed PDF to {selectedReceipt.lastEmailedTo}
            </Text>
          </View>
        ) : null}

        <View style={styles.previewWrap}>
          <MoneyReceiptPreviewDocument
            receipt={selectedReceipt}
            settings={settings}
          />
        </View>

        <View style={styles.actionsStack}>
          <View style={styles.twoCol}>
            <AppButton
              title="View PDF"
              icon="file-eye-outline"
              variant="outline"
              loading={actionBusy}
              onPress={async () => {
                setActionBusy(true);
                try {
                  await previewReceiptPdf(selectedReceipt, settings);
                } catch (err) {
                  Alert.alert('PDF Error', err.message || 'Unable to view PDF.');
                } finally {
                  setActionBusy(false);
                }
              }}
              style={styles.col}
            />
            <AppButton
              title="Email PDF"
              icon="email-fast-outline"
              onPress={() => {
                setEmailTargetReceipt(selectedReceipt);
                setEmailModalVisible(true);
              }}
              disabled={actionBusy}
              style={styles.col}
            />
          </View>

          <View style={styles.twoCol}>
            <AppButton
              title="Share PDF"
              icon="share-variant-outline"
              variant="success"
              disabled={actionBusy}
              onPress={async () => {
                setActionBusy(true);
                try {
                  await shareReceiptPdf(selectedReceipt, settings);
                } catch (err) {
                  Alert.alert('Share Failed', err.message || 'Unable to share PDF.');
                } finally {
                  setActionBusy(false);
                }
              }}
              style={styles.col}
            />
            <AppButton
              title="WhatsApp Chat"
              icon="whatsapp"
              variant="success"
              disabled={actionBusy}
              onPress={async () => {
                try {
                  await openReceiptWhatsAppChat(selectedReceipt);
                } catch (err) {
                  Alert.alert('WhatsApp', err.message || 'Unable to open WhatsApp.');
                }
              }}
              style={styles.col}
            />
          </View>
        </View>

        <SendMoneyReceiptEmailModal
          visible={emailModalVisible}
          receipt={emailTargetReceipt || selectedReceipt}
          defaultRecipient={
            (emailTargetReceipt || selectedReceipt)?.customerEmail || ''
          }
          onClose={() => setEmailModalVisible(false)}
          onSend={async (emailPayload) => {
            const target = emailTargetReceipt || selectedReceipt;
            const res = await sendReceiptEmail(target, emailPayload);
            if (res?.receipt) {
              setSelectedReceipt(res.receipt);
            }
            setEmailModalVisible(false);
            bumpDataVersion();
            Alert.alert('Email Sent', `Money Receipt PDF sent to ${emailPayload.to}.`);
          }}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAll(true);
          }}
          colors={[colors.primary]}
        />
      }
    >
      <AppButton
        title="Create New Money Receipt"
        icon="receipt-text-plus-outline"
        onPress={openCreateForm}
      />

      <AppInput
        placeholder="Search receipt #, party, towards or ref..."
        value={search}
        onChangeText={setSearch}
        leftIcon="magnify"
        containerStyle={styles.searchBox}
      />

      {loading && receipts.length === 0 ? (
        <StateMessage type="loading" title="Loading money receipts..." />
      ) : error ? (
        <StateMessage
          type="error"
          title="Could not load receipts"
          message={error}
          actionLabel="Retry"
          onAction={() => loadAll()}
        />
      ) : filteredReceipts.length === 0 ? (
        <StateMessage
          type="empty"
          title="No Money Receipts Yet"
          message="Tap Create New Money Receipt to generate a sequenced receipt and send via Email or WhatsApp."
        />
      ) : (
        filteredReceipts.map((r) => (
          <Pressable
            key={r.id}
            style={[styles.listCard, shadows.card]}
            onPress={() => {
              setSelectedReceipt(r);
              setViewMode('DETAIL');
            }}
          >
            <View style={styles.listTop}>
              <Text style={styles.listNum}>Receipt #{r.receiptNumber}</Text>
              <Text style={styles.listAmt}>{formatINR(r.amount)}</Text>
            </View>
            <Text style={styles.listParty} numberOfLines={1}>
              {r.receivedFrom}
            </Text>
            <View style={styles.listMetaRow}>
              <Text style={styles.listMeta}>
                {r.receiptDate} • {MODE_LABELS[r.paymentMode] || r.paymentMode}
                {r.referenceNo ? ` (${r.referenceNo})` : ''}
              </Text>
              {r.lastEmailedTo ? (
                <Text style={styles.emailedPill}>Emailed</Text>
              ) : null}
            </View>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.md },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  topRightActions: { flexDirection: 'row', gap: spacing.xs },
  previewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.sm,
  },
  previewToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  previewWrap: { marginVertical: 2 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.md,
  },
  twoCol: { flexDirection: 'row', gap: spacing.sm },
  col: { flex: 1 },
  modeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 6,
    marginTop: 4,
  },
  modeChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.md,
  },
  modeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  modeChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  modeChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  modeChipTextActive: {
    color: colors.surface,
  },
  actionsStack: { gap: spacing.sm },
  sentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.successSoft,
    borderColor: '#BBF7D0',
    borderWidth: 1,
    borderRadius: radii.sm,
    padding: spacing.sm,
  },
  sentBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.success,
  },
  searchBox: { marginTop: 2, marginBottom: 0 },
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  listTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listNum: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  listAmt: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.success,
  },
  listParty: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  listMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  listMeta: {
    fontSize: 11.5,
    color: colors.secondaryText,
  },
  emailedPill: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.success,
    backgroundColor: colors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
});
