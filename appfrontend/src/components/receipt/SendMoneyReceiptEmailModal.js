import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatINR, numberToIndianWords } from '../../utils/money';
import { AppButton } from '../common/AppButton';
import { AppInput } from '../common/AppInput';

const MODE_LABELS = {
  UPI: 'UPI',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
};

function buildDefaultSubject(receipt) {
  return `Money Receipt No. ${receipt?.receiptNumber || ''} - Urbee Associates`;
}

function buildDefaultMessage(receipt) {
  const modeLabel = MODE_LABELS[receipt?.paymentMode] || receipt?.paymentMode || 'UPI';
  const lines = [
    `Dear ${receipt?.receivedFrom || 'Customer'},`,
    '',
    `Thank you for your payment. Please find attached Money Receipt No. ${receipt?.receiptNumber || ''} dated ${receipt?.receiptDate || ''} for ${formatINR(receipt?.amount || 0)}.`,
    receipt?.towards ? `Towards: ${receipt.towards}` : null,
    `Payment Mode: ${modeLabel}${receipt?.referenceNo ? ` (Ref: ${receipt.referenceNo})` : ''}`,
    '',
    'Regards,',
    'Urbee Associates (Authorized Channel Partner of Shree Maruti Courier)',
  ].filter((x) => x !== null);
  return lines.join('\n');
}

export function buildReceiptWhatsAppText(receipt) {
  const modeLabel = MODE_LABELS[receipt?.paymentMode] || receipt?.paymentMode || 'UPI';
  const words =
    String(receipt?.amountInWords || '').trim() ||
    numberToIndianWords(receipt?.amount || 0);
  return [
    '*URBEE ASSOCIATES* (Shree Maruti Courier)',
    `*MONEY RECEIPT No.: ${receipt?.receiptNumber || ''}*`,
    `Date: ${receipt?.receiptDate || ''}`,
    `Received From: ${receipt?.receivedFrom || ''}`,
    `Amount: ${formatINR(receipt?.amount || 0)} (${words})`,
    receipt?.towards ? `Towards: ${receipt.towards}` : null,
    `Payment Mode: ${modeLabel}`,
    receipt?.referenceNo ? `Ref No.: ${receipt.referenceNo}` : null,
    '',
    '_Subject to realization of payment. Thank you for your business._',
  ]
    .filter((x) => x !== null)
    .join('\n');
}

export async function openReceiptWhatsAppChat(receipt, phoneOverride = '') {
  const rawPhone = String(phoneOverride || receipt?.customerPhone || '').replace(/\D/g, '');
  const normalizedPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
  const text = encodeURIComponent(buildReceiptWhatsAppText(receipt));
  const url = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${text}`
    : `https://wa.me/?text=${text}`;
  const supported = await Linking.canOpenURL(url);
  if (!supported) {
    throw new Error('WhatsApp is not installed or cannot be opened on this device.');
  }
  await Linking.openURL(url);
}

export function SendMoneyReceiptEmailModal({
  visible,
  receipt,
  defaultRecipient = '',
  confirmLabel = 'Send Receipt PDF',
  onClose,
  onSend,
}) {
  const [to, setTo] = useState(defaultRecipient);
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!visible || !receipt) return;
    setTo(defaultRecipient || receipt.customerEmail || '');
    setCc('');
    setSubject(buildDefaultSubject(receipt));
    setMessage(buildDefaultMessage(receipt));
    setErrorMsg('');
  }, [visible, receipt, defaultRecipient]);

  if (!receipt) return null;

  const handleSubmit = async () => {
    const trimmedTo = to.trim();
    if (!trimmedTo) {
      setErrorMsg('Please enter at least one recipient email address.');
      return;
    }
    setErrorMsg('');
    setSending(true);
    try {
      await onSend({
        to: trimmedTo,
        cc: cc.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to send money receipt email.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!sending && onClose) onClose();
      }}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={styles.iconCircle}>
                <MaterialCommunityIcons
                  name="email-outline"
                  size={20}
                  color={colors.primary}
                />
              </View>
              <View style={styles.headerTextWrap}>
                <Text style={styles.title}>Email Money Receipt PDF</Text>
                <Text style={styles.subtitle} numberOfLines={2}>
                  Receipt #{receipt.receiptNumber} • {receipt.receivedFrom} •{' '}
                  {formatINR(receipt.amount || 0)}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              disabled={sending}
              style={styles.closeBtn}
              hitSlop={8}
            >
              <MaterialCommunityIcons
                name="close"
                size={20}
                color={colors.secondaryText}
              />
            </Pressable>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            {errorMsg ? (
              <View style={styles.errorBanner}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={16}
                  color={colors.brandRed}
                />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <AppInput
              label="Recipient Email (To)"
              required
              value={to}
              onChangeText={setTo}
              placeholder="party@company.com"
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!sending}
            />

            <AppInput
              label="CC (Optional)"
              value={cc}
              onChangeText={setCc}
              placeholder="accounts@company.com"
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!sending}
            />

            <AppInput
              label="Subject"
              value={subject}
              onChangeText={setSubject}
              editable={!sending}
            />

            <AppInput
              label="Message"
              value={message}
              onChangeText={setMessage}
              multiline
              numberOfLines={4}
              editable={!sending}
            />
          </ScrollView>

          <View style={styles.footerRow}>
            <AppButton
              title="Cancel"
              variant="outline"
              onPress={onClose}
              disabled={sending}
              style={styles.footerBtn}
            />
            <AppButton
              title={sending ? 'Sending...' : confirmLabel}
              icon="email-fast-outline"
              variant="success"
              onPress={handleSubmit}
              loading={sending}
              style={styles.footerBtnWide}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    maxHeight: '88%',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 11,
    color: colors.secondaryText,
    marginTop: 2,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  bodyScroll: {
    maxHeight: 390,
  },
  bodyContent: {
    padding: spacing.lg,
    gap: spacing.xs,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.brandRedSoft,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: colors.brandRed,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerBtn: {
    flex: 1,
  },
  footerBtnWide: {
    flex: 1.5,
  },
});
