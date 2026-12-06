import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../../components/common/AppButton';
import { StateMessage } from '../../components/common/StateMessage';
import { InvoicePreviewDocument } from '../../components/invoice/InvoicePreviewDocument';
import { useApp } from '../../hooks/useApp';
import {
  generateOrDownloadInvoicePdf,
  getInvoiceById,
  previewInvoicePdf,
  shareInvoicePdf,
  updateInvoice,
} from '../../services/invoice/invoiceService';
import { colors, radii, spacing } from '../../theme/tokens';

export function InvoiceDetailsScreen({ route, navigation }) {
  const { invoiceId } = route.params;
  const { settings, dataVersion, bumpDataVersion } = useApp();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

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

  const handleDownloadPdf = async () => {
    setActionBusy(true);
    try {
      const res = await generateOrDownloadInvoicePdf(invoice, settings);
      if (!res.printedOnWeb) {
        Alert.alert('PDF Downloaded', `Saved ${res.fileName} inside app documents.`);
      }
    } catch (err) {
      Alert.alert('Download Error', err.message || 'Could not download PDF.');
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

      <View style={styles.actionsGrid}>
        <AppButton
          title="View PDF"
          icon="file-eye-outline"
          onPress={handleViewPdf}
          loading={actionBusy}
        />
        <View style={styles.twoCol}>
          <AppButton
            title="Download PDF"
            icon="download-outline"
            variant="outline"
            onPress={handleDownloadPdf}
            disabled={actionBusy}
            style={styles.colBtn}
          />
          <AppButton
            title="Share PDF"
            icon="share-variant-outline"
            variant="success"
            onPress={handleSharePdf}
            disabled={actionBusy}
            style={styles.colBtn}
          />
        </View>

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
    fontSize: 12,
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
