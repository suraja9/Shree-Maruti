import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../../components/common/AppButton';
import { Touchable } from '../../components/common/Touchable';
import { useToast } from '../../components/common/Toast';
import { StateMessage } from '../../components/common/StateMessage';
import { InvoicePreviewDocument } from '../../components/invoice/InvoicePreviewDocument';
import { InvoiceTotalSummary } from '../../components/invoice/InvoiceTotalSummary';
import { useApp } from '../../hooks/useApp';
import {
  deleteInvoice,
  getInvoiceById,
  previewInvoicePdf,
  setInvoicePaid,
  shareInvoicePdf,
  updateInvoice,
} from '../../services/invoice/invoiceService';
import { colors, radii, spacing, fonts } from '../../theme/tokens';
import { formatDateDDMMYYYY } from '../../utils/date';

export function InvoiceDetailsScreen({ route, navigation }) {
  const { invoiceId } = route.params;
  const { settings, dataVersion, bumpDataVersion, isOwner } = useApp();
  const toast = useToast();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const loadInvoice = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getInvoiceById(invoiceId);
      setInvoice(data);
    } catch (err) {
      setError(err.message || 'Unable to load invoice details.');
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice, dataVersion]);

  const handleViewPdf = async () => {
    setActionBusy(true);
    try {
      await previewInvoicePdf(invoice, settings);
    } catch (err) {
      Alert.alert('Preview Error', err.message || 'Could not preview PDF.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSharePdf = async () => {
    setActionBusy(true);
    try {
      await shareInvoicePdf(invoice, settings);
    } catch (err) {
      Alert.alert('Share Error', err.message || 'Could not share PDF.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    setActionBusy(true);
    try {
      const updated = await updateInvoice(invoice.id, {
        status: nextStatus,
        allowStatusTransitionOnly: true,
      });
      setInvoice(updated);
      bumpDataVersion();
      if (nextStatus === 'CANCELLED') toast(`Invoice ${updated.invoiceNumber} cancelled`, 'warning');
      else if (nextStatus === 'SENT') toast('Marked as sent to customer');
      else if (nextStatus === 'FINALIZED') toast(`Invoice ${updated.invoiceNumber} finalized`);
    } catch (err) {
      Alert.alert('Update Failed', err.message || 'Could not update status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSetPaid = async (paid) => {
    setActionBusy(true);
    try {
      setInvoice(await setInvoicePaid(invoice.id, paid));
      bumpDataVersion();
      toast(paid ? 'Marked as paid' : 'Marked as not paid');
    } catch (err) {
      Alert.alert('Update Failed', err.message || 'Could not update payment.');
    } finally {
      setActionBusy(false);
    }
  };

  const confirmCancel = () => {
    Alert.alert(
      'Cancel this invoice?',
      `Invoice ${invoice.invoiceNumber} will be marked CANCELLED and left out of revenue and GST reports. This cannot be undone.`,
      [
        { text: 'Keep Invoice', style: 'cancel' },
        {
          text: 'Cancel Invoice',
          style: 'destructive',
          onPress: () => handleStatusChange('CANCELLED'),
        },
      ]
    );
  };

  const handleDeleteDraft = async () => {
    setActionBusy(true);
    try {
      await deleteInvoice(invoice.id);
      setDeleted(true);
      bumpDataVersion();
      toast('Draft deleted', 'warning');
      navigation.goBack();
    } catch (err) {
      Alert.alert('Delete Failed', err.message || 'Could not delete draft.');
      setActionBusy(false);
    }
  };

  const confirmDeleteDraft = () => {
    Alert.alert('Delete this draft?', 'The draft will be removed. This cannot be undone.', [
      { text: 'Keep Draft', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: handleDeleteDraft },
    ]);
  };

  // The screen is closing; without this the reload would flash "invoice not found".
  if (deleted) return null;

  if (loading && !invoice) {
    return (
      <View style={styles.padded}>
        <StateMessage type="loading" title="Loading invoice details..." />
      </View>
    );
  }

  if (error || !invoice) {
    return (
      <View style={styles.padded}>
        <StateMessage
          type="error"
          title="Could not load invoice"
          message={error || 'Invoice not found.'}
          actionLabel="Retry"
          onAction={loadInvoice}
        />
      </View>
    );
  }

  const issued = invoice.status === 'FINALIZED' || invoice.status === 'SENT';
  // Share also offers "Save to Files/Drive"; a plain download would land in hidden app storage.
  const share = { title: 'Share PDF', icon: 'share-variant-outline', onPress: handleSharePdf };
  // One main button for the next step: draft -> finalize, finalized -> share, sent -> paid.
  let main = null;
  if (invoice.status === 'DRAFT') {
    main = { title: 'Finalize Invoice', icon: 'check-circle-outline', onPress: () => handleStatusChange('FINALIZED') };
  } else if (invoice.status === 'FINALIZED') {
    main = share;
  } else if (invoice.status === 'SENT' && !invoice.paidAt) {
    main = { title: 'Mark as Paid', icon: 'cash-check', variant: 'success', onPress: () => handleSetPaid(true) };
  }
  const second =
    invoice.status === 'FINALIZED'
      ? { title: 'Mark as Sent to Customer', icon: 'send-check-outline', variant: 'outline', onPress: () => handleStatusChange('SENT') }
      : null;
  const quick = [
    invoice.status === 'DRAFT' && {
      label: 'Edit',
      icon: 'pencil-outline',
      onPress: () => navigation.navigate('CreateInvoice', { editInvoice: invoice }),
    },
    { label: 'View PDF', icon: 'file-eye-outline', onPress: handleViewPdf },
    main !== share && { label: 'Share', icon: 'share-variant-outline', onPress: handleSharePdf },
    invoice.status === 'FINALIZED' && !invoice.paidAt && {
      label: 'Mark Paid',
      icon: 'cash-check',
      onPress: () => handleSetPaid(true),
    },
    {
      label: 'Duplicate',
      icon: 'content-copy',
      onPress: () => navigation.navigate('CreateInvoice', { duplicateFrom: invoice }),
    },
  ].filter(Boolean);
  // Destructive actions sit apart at the bottom, and still ask first.
  const danger =
    invoice.status === 'DRAFT'
      ? { title: 'Delete Draft', icon: 'trash-can-outline', onPress: confirmDeleteDraft }
      : issued && isOwner // only the owner cancels (the database refuses staff too)
        ? { title: 'Cancel Invoice', icon: 'close-circle-outline', onPress: confirmCancel }
        : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <InvoiceTotalSummary invoice={invoice} />

      {invoice.paidAt ? (
        <View style={styles.paidNotice}>
          <MaterialCommunityIcons name="cash-check" size={18} color={colors.success} />
          <Text style={styles.paidNoticeText}>Paid on {formatDateDDMMYYYY(invoice.paidAt)}</Text>
          <Touchable
            style={styles.undoBtn}
            onPress={() => handleSetPaid(false)}
            disabled={actionBusy}
            accessibilityLabel="Mark as not paid"
          >
            <Text style={styles.undoText}>Undo</Text>
          </Touchable>
        </View>
      ) : null}

      {main ? <AppButton {...main} loading={actionBusy} /> : null}
      {second ? <AppButton {...second} disabled={actionBusy} style={styles.secondBtn} /> : null}

      <View style={styles.quickRow}>
        {quick.map((q) => (
          <Touchable
            key={q.label}
            style={styles.quickTile}
            onPress={q.onPress}
            disabled={actionBusy}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name={q.icon} size={22} color={colors.primary} />
            <Text style={styles.quickLabel} numberOfLines={1}>
              {q.label}
            </Text>
          </Touchable>
        ))}
      </View>

      <InvoicePreviewDocument invoice={invoice} settings={settings} />

      {invoice.status !== 'DRAFT' ? (
        <View style={styles.lockNotice}>
          <MaterialCommunityIcons name="shield-lock-outline" size={18} color={colors.primary} />
          <Text style={styles.lockNoticeText}>
            This invoice is {invoice.status} and locked from silent edits. Use Duplicate to create a corrected invoice.
          </Text>
        </View>
      ) : null}

      {danger ? (
        <Touchable style={styles.dangerLink} onPress={danger.onPress} disabled={actionBusy}>
          <MaterialCommunityIcons name={danger.icon} size={18} color={colors.brandRed} />
          <Text style={styles.dangerText}>{danger.title}</Text>
        </Touchable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  padded: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  paidNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.successSoft,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  paidNoticeText: {
    fontSize: fonts.body,
    fontWeight: fonts.bold,
    color: colors.success,
  },
  undoBtn: {
    marginLeft: 'auto',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
  },
  undoText: {
    fontSize: fonts.small,
    fontWeight: fonts.bold,
    color: colors.success,
  },
  lockNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  lockNoticeText: {
    flex: 1,
    fontSize: fonts.small,
    color: colors.primary,
    lineHeight: 17,
  },
  secondBtn: {
    marginTop: spacing.sm,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  quickTile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  quickLabel: {
    fontSize: fonts.small,
    fontWeight: fonts.semibold,
    color: colors.primary,
  },
  dangerLink: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.sm,
    overflow: 'hidden',
  },
  dangerText: {
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
    color: colors.brandRed,
  },
});
