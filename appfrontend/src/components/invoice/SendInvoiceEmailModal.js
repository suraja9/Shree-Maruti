import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useApp } from '../../hooks/useApp';
import { listCustomers } from '../../services/customer/customerService';
import { sendInvoiceEmail } from '../../services/invoice/invoiceService';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatINR } from '../../utils/money';
import { AppButton } from '../common/AppButton';
import { AppInput } from '../common/AppInput';

function buildDefaultSubject(invoice) {
  const num = invoice?.invoiceNumber || 'Tax Invoice';
  const period =
    invoice?.billingPeriodFrom || invoice?.billingPeriodTo
      ? ` (${invoice.billingPeriodFrom || ''}${invoice.billingPeriodTo ? ` - ${invoice.billingPeriodTo}` : ''})`
      : '';
  return `Tax Invoice ${num}${period} - Urbee Associates (Shree Maruti)`;
}

function buildDefaultMessage(invoice) {
  const lines = [
    `Dear ${invoice?.customerName || 'Customer'},`,
    '',
    `Please find attached Tax Invoice ${invoice?.invoiceNumber || ''} dated ${invoice?.invoiceDate || ''} for ${formatINR(invoice?.totalAmount || 0)}.`,
  ];
  if (invoice?.billingPeriodFrom || invoice?.billingPeriodTo) {
    lines.push(
      `Billing Period: ${invoice.billingPeriodFrom || '-'} to ${invoice.billingPeriodTo || '-'}`
    );
  }
  lines.push(
    '',
    'Thank you for your business.',
    'Urbee Associates (Channel Partner: Shree Maruti Integrated Logistics Limited)'
  );
  return lines.join('\n');
}

function getSafePdfFilename(invoice) {
  return `Tax-Invoice-${String(invoice?.invoiceNumber || 'Invoice').replace(/[/\\:*?"<>|]/g, '-')}.pdf`;
}

export function SendInvoiceEmailModal({
  visible,
  invoice,
  defaultRecipient = '',
  confirmLabel = 'Send Invoice PDF',
  onClose,
  onSend,
}) {
  const [to, setTo] = useState(defaultRecipient);
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState(buildDefaultSubject(invoice));
  const [message, setMessage] = useState(buildDefaultMessage(invoice));
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!visible || !invoice) return;
    setTo(defaultRecipient || '');
    setCc('');
    setSubject(buildDefaultSubject(invoice));
    setMessage(buildDefaultMessage(invoice));
    setErrorMsg('');
  }, [visible, invoice, defaultRecipient]);

  if (!invoice) return null;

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
      setErrorMsg(err?.message || 'Unable to send invoice email right now.');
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
                <Text style={styles.title}>Email Tax Invoice PDF</Text>
                <Text style={styles.subtitle} numberOfLines={2}>
                  {invoice.invoiceNumber} • {invoice.customerName} •{' '}
                  {formatINR(invoice.totalAmount || 0)}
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
              placeholder="client@company.com (comma-separated)"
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

            <View style={styles.attachmentBox}>
              <MaterialCommunityIcons
                name="paperclip"
                size={15}
                color={colors.primary}
              />
              <Text style={styles.attachmentText}>
                Attachment: {getSafePdfFilename(invoice)} (sent via urbee.associate@gmail.com)
              </Text>
            </View>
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

export function EmailInvoiceButton({ invoice }) {
  const { bumpDataVersion } = useApp();
  const [visible, setVisible] = useState(false);
  const [defaultEmail, setDefaultEmail] = useState('');
  const [emailedNotice, setEmailedNotice] = useState(null);

  if (!invoice) return null;

  const displayEmail = emailedNotice?.to || invoice.lastEmailedTo;
  const displayAt = emailedNotice?.at || invoice.lastEmailedAt;

  const handleOpen = async () => {
    setVisible(true);
    try {
      const list = await listCustomers({ includeInactive: true });
      const matched = list.find(
        (c) =>
          (invoice.customerId && c.id === invoice.customerId) ||
          (invoice.customerName &&
            c.companyName?.toLowerCase() === invoice.customerName.toLowerCase())
      );
      if (matched?.email) {
        setDefaultEmail(matched.email);
      }
    } catch {
      // Allow manual email input if customer lookup fails
    }
  };

  return (
    <>
      {displayEmail ? (
        <View style={styles.sentBadge}>
          <MaterialCommunityIcons
            name="email-check-outline"
            size={16}
            color={colors.success}
          />
          <Text style={styles.sentBadgeText}>
            Last emailed PDF to {displayEmail}
            {displayAt ? ` (${new Date(displayAt).toLocaleString()})` : ''}
          </Text>
        </View>
      ) : null}

      <AppButton
        title="Email PDF"
        icon="email-fast-outline"
        variant="primary"
        onPress={handleOpen}
      />

      <SendInvoiceEmailModal
        visible={visible}
        invoice={invoice}
        defaultRecipient={defaultEmail}
        confirmLabel="Send Invoice PDF"
        onClose={() => setVisible(false)}
        onSend={async (emailPayload) => {
          const res = await sendInvoiceEmail(invoice, emailPayload);
          setEmailedNotice({
            to: res?.invoice?.lastEmailedTo || emailPayload.to,
            at: res?.invoice?.lastEmailedAt || new Date().toISOString(),
          });
          setVisible(false);
          bumpDataVersion();
          Alert.alert(
            'Email Sent',
            `Tax Invoice PDF sent to ${emailPayload.to}.`
          );
        }}
      />
    </>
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
    maxHeight: 420,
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
  attachmentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginTop: spacing.xs,
  },
  attachmentText: {
    flex: 1,
    fontSize: 11,
    color: colors.secondaryText,
    lineHeight: 16,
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
  sentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.successSoft,
    borderColor: '#BBF7D0',
    borderWidth: 1,
    borderRadius: radii.sm,
    padding: spacing.sm,
  },
  sentBadgeText: {
    flex: 1,
    fontSize: 12,
    color: colors.success,
    fontWeight: '600',
    lineHeight: 17,
  },
});
