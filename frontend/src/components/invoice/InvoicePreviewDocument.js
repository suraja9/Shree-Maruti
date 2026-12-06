import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatINR } from '../../utils/money';
import { BrandLogo } from '../common/BrandLogo';
import { StatusBadge } from '../common/StatusBadge';

export function InvoicePreviewDocument({ invoice, settings }) {
  const company = settings?.company || {};
  const bank = settings?.bank || {};
  const shipments = Array.isArray(invoice?.shipments) ? invoice.shipments : [];

  return (
    <View style={[styles.sheet, shadows.card]}>
      <View style={styles.brandBar}>
        <BrandLogo size="md" style={styles.invoiceLogo} />
        <View style={styles.issuerCol}>
          <Text style={styles.issuerName}>{company.businessName}</Text>
          {company.channelPartner ? (
            <Text style={styles.partnerName}>{company.channelPartner}</Text>
          ) : null}
          <Text style={styles.companyMeta}>{company.address}</Text>
          <Text style={styles.companyMeta}>
            GSTIN: {company.gstin} | PAN: {company.pan}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View>
          <Text style={styles.metaLabel}>INVOICE NO.</Text>
          <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
          <Text style={styles.metaSub}>Date: {invoice.invoiceDate}</Text>
        </View>
        <View style={styles.metaRight}>
          <StatusBadge status={invoice.status || 'DRAFT'} />
          <Text style={styles.metaSub}>HSN/SAC: {invoice.hsnSac}</Text>
        </View>
      </View>

      <View style={styles.sectionBox}>
        <Text style={styles.sectionTitle}>Bill To</Text>
        <Text style={styles.customerName}>{invoice.customerName}</Text>
        <Text style={styles.bodyText}>{invoice.customerAddress}</Text>
        <Text style={styles.bodyText}>
          GSTIN: {invoice.customerGstin || 'N/A'} | Place of Supply:{' '}
          {invoice.placeOfSupply}
        </Text>
      </View>

      <View style={styles.sectionBox}>
        <Text style={styles.sectionTitle}>
          Shipment Entries ({shipments.length || invoice.shipmentCount || 0})
        </Text>
        {shipments.length > 0 ? (
          shipments.map((s, idx) => (
            <View key={s.id || idx} style={styles.shipmentRow}>
              <View style={styles.shipmentLeft}>
                <Text style={styles.shipmentTitle}>
                  #{s.serialNumber ?? idx + 1} • {s.docketNumber}
                </Text>
                <Text style={styles.shipmentSub}>
                  {s.date} • {s.destination} • {s.weight} kg • {s.mode} • {s.remarks}
                </Text>
              </View>
              <Text style={styles.shipmentAmount}>{formatINR(s.amount)}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.referenceNote}>
            {invoice.referenceNote ||
              'No individual shipment entries attached to this summary.'}
          </Text>
        )}
      </View>

      <View style={styles.totalsBox}>
        <View style={styles.totalLine}>
          <Text style={styles.totalLabel}>Taxable Value</Text>
          <Text style={styles.totalValue}>{formatINR(invoice.taxableValue)}</Text>
        </View>
        {invoice.taxMode === 'IGST' ? (
          <View style={styles.totalLine}>
            <Text style={styles.totalLabel}>IGST ({invoice.igstRate}%)</Text>
            <Text style={styles.totalValue}>{formatINR(invoice.igstAmount)}</Text>
          </View>
        ) : (
          <>
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>CGST ({invoice.cgstRate}%)</Text>
              <Text style={styles.totalValue}>{formatINR(invoice.cgstAmount)}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>SGST ({invoice.sgstRate}%)</Text>
              <Text style={styles.totalValue}>{formatINR(invoice.sgstAmount)}</Text>
            </View>
          </>
        )}
        <View style={styles.grandTotalRow}>
          <Text style={styles.grandTotalLabel}>Final Total</Text>
          <Text style={styles.grandTotalValue}>{formatINR(invoice.grandTotal)}</Text>
        </View>
      </View>

      <View style={styles.bankBox}>
        <Text style={styles.sectionTitle}>Bank & Signatory</Text>
        <Text style={styles.bodyText}>
          {bank.bankName} ({bank.branch}) • A/C: {bank.accountName}
        </Text>
        <Text style={styles.bodyText}>
          A/C No: {bank.accountNumber} • IFSC: {bank.ifsc}
        </Text>
        <Text style={styles.signatory}>
          For {company.businessName} (Authorised Signatory)
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  brandBar: {
    borderBottomWidth: 2,
    borderBottomColor: colors.brandRed,
    paddingBottom: spacing.md,
    marginBottom: spacing.md,
  },
  invoiceLogo: {
    marginBottom: spacing.sm,
  },
  issuerCol: {
    gap: 2,
  },
  issuerName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
  },
  partnerName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.brandRed,
  },
  companyMeta: {
    fontSize: 12,
    color: colors.secondaryText,
    lineHeight: 17,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.secondaryText,
  },
  invoiceNumber: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.primary,
  },
  metaSub: {
    marginTop: 3,
    fontSize: 12,
    color: colors.secondaryText,
  },
  metaRight: {
    alignItems: 'flex-end',
  },
  sectionBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  customerName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
  },
  bodyText: {
    fontSize: 12,
    color: colors.secondaryText,
    lineHeight: 17,
  },
  shipmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  shipmentLeft: {
    flex: 1,
    marginRight: spacing.sm,
  },
  shipmentTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  shipmentSub: {
    fontSize: 11,
    color: colors.secondaryText,
    marginTop: 2,
  },
  shipmentAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  referenceNote: {
    fontSize: 12,
    fontStyle: 'italic',
    color: colors.secondaryText,
    lineHeight: 18,
  },
  totalsBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  totalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  totalLabel: {
    fontSize: 13,
    color: colors.secondaryText,
  },
  totalValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    backgroundColor: colors.primary,
  },
  grandTotalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.surface,
  },
  grandTotalValue: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.surface,
  },
  bankBox: {
    paddingTop: spacing.xs,
  },
  signatory: {
    marginTop: spacing.sm,
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
});
