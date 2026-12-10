import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../../components/common/AppButton';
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
  const { settings, dataVersion, bumpDataVersion } = useApp();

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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <InvoiceTotalSummary invoice={invoice} />
      <InvoicePreviewDocument invoice={invoice} settings={settings} />

      {invoice.status !== 'DRAFT' ? (
        <View style={styles.lockNotice}>
          <MaterialCommunityIcons
            name="shield-lock-outline"
            size={18}
            color={colors.primary}
          />
          <Text style={styles.lockNoticeText}>
            This invoice is {invoice.status} and locked from silent edits. Use Duplicate to create a corrected invoice.
          </Text>
        </View>
      ) : null}

      {invoice.paidAt ? (
        <View style={styles.paidNotice}>
          <MaterialCommunityIcons name="cash-check" size={18} color={colors.success} />
          <Text style={styles.paidNoticeText}>Paid on {formatDateDDMMYYYY(invoice.paidAt)}</Text>
        </View>
      ) : null}

      <View style={styles.actionsGrid}>
        <AppButton
          title="View PDF"
          icon="file-eye-outline"
          onPress={handleViewPdf}
          loading={actionBusy}
        />
        {/* Share also offers "Save to Files/Drive"; a plain download would land in hidden app storage. */}
        <AppButton
          title="Share / Save PDF"
          icon="share-variant-outline"
          variant="success"
          onPress={handleSharePdf}
          disabled={actionBusy}
        />

        <AppButton
          title="Duplicate Invoice"
          icon="content-copy"
          variant="subtle"
          onPress={() =>
            navigation.navigate('CreateInvoice', { duplicateFrom: invoice })
          }
          disabled={actionBusy}
        />

        {invoice.status === 'DRAFT' ? (
          <View style={styles.twoCol}>
            <AppButton
              title="Edit Draft"
              icon="pencil-outline"
              variant="outline"
              onPress={() =>
                navigation.navigate('CreateInvoice', { editInvoice: invoice })
              }
              disabled={actionBusy}
              style={styles.colBtn}
            />
            <AppButton
              title="Finalize"
              icon="check-circle-outline"
              onPress={() => handleStatusChange('FINALIZED')}
              disabled={actionBusy}
              style={styles.colBtn}
            />
          </View>
        ) : invoice.status === 'FINALIZED' ? (
          <AppButton
            title="Mark as Sent to Customer"
            icon="send-check-outline"
            variant="outline"
            onPress={() => handleStatusChange('SENT')}
            disabled={actionBusy}
          />
        ) : null}

        {invoice.status === 'FINALIZED' || invoice.status === 'SENT' ? (
          <AppButton
            title={invoice.paidAt ? 'Mark as Unpaid' : 'Mark as Paid'}
            icon={invoice.paidAt ? 'cash-remove' : 'cash-check'}
            variant={invoice.paidAt ? 'outline' : 'success'}
            onPress={() => handleSetPaid(!invoice.paidAt)}
            disabled={actionBusy}
          />
        ) : null}

        {invoice.status === 'DRAFT' ? (
          <AppButton
            title="Delete Draft"
            icon="trash-can-outline"
            variant="danger"
            onPress={confirmDeleteDraft}
            disabled={actionBusy}
          />
        ) : null}

        {invoice.status === 'FINALIZED' || invoice.status === 'SENT' ? (
          <AppButton
            title="Cancel Invoice"
            icon="close-circle-outline"
            variant="danger"
            onPress={confirmCancel}
            disabled={actionBusy}
          />
        ) : null}
      </View>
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
  lockNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  lockNoticeText: {
    flex: 1,
    fontSize: fonts.small,
    color: colors.primary,
    lineHeight: 17,
  },
  actionsGrid: {
    gap: spacing.sm,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  colBtn: {
    flex: 1,
  },
});
