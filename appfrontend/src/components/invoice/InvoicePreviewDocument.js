import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatIndianNumber } from '../../utils/money';
import { BrandLogo } from '../common/BrandLogo';

const COMPANY_SEAL_SOURCE = require('../../../assets/company-seal.png');

function fmtAmt(val) {
  return formatIndianNumber(Number(val) || 0, 2);
}

/**
 * In-app Tax Invoice preview matching the generated PDF layout:
 * - Navy TAX INVOICE banner + centered company header
 * - Two-column BILL TO | INVOICE DETAILS box
 * - Shipment table with integrated Taxable Value, CGST/SGST (or IGST), and Total row
 * - Two-column BANK ACCOUNT DETAILS | Authorised Signatory box
 */
export function InvoicePreviewDocument({ invoice, settings }) {
  const company = settings?.company || {};
  const bank = settings?.bank || {};
  const shipments = Array.isArray(invoice?.shipments) ? invoice.shipments : [];

  const businessTitle = company.businessName || 'SHREE MARUTI';
  const partnerTitle = company.channelPartner || '';
  const headingLine =
    partnerTitle && partnerTitle.toUpperCase() !== businessTitle.toUpperCase()
      ? `${businessTitle} : ${partnerTitle}`
      : businessTitle;

  return (
    <View style={[styles.sheet, shadows.card]}>
      {/* HEADER */}
      <View style={styles.headerBox}>
        <View style={styles.banner}>
          <Text style={styles.bannerText}>TAX INVOICE</Text>
        </View>
        <View style={styles.companyBlock}>
          <BrandLogo size="sm" style={styles.invoiceLogo} />
          <Text style={styles.companyHeading}>{headingLine}</Text>
          <Text style={styles.companyAddress}>{company.address}</Text>
          <Text style={styles.companyTax}>
            GSTIN No: {company.gstin} | Company's PAN: {company.pan}
          </Text>
        </View>
      </View>

      {/* BILL TO & INVOICE DETAILS */}
      <View style={styles.infoGrid}>
        <View style={[styles.infoCol, styles.infoColLeft]}>
          <Text style={styles.colHeading}>BILL TO</Text>
          <Text style={styles.custName}>{invoice.customerName}</Text>
          <Text style={styles.custLine}>{invoice.customerAddress}</Text>
          <Text style={styles.custLine}>
            <Text style={styles.bold}>GSTIN: </Text>
            {invoice.customerGstin || 'N/A'}
          </Text>
          <Text style={styles.custLine}>
            <Text style={styles.bold}>Place of Supply: </Text>
            {invoice.placeOfSupply}
          </Text>
        </View>

        <View style={styles.infoCol}>
          <Text style={styles.colHeading}>INVOICE DETAILS</Text>
          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Invoice No:</Text>
            <Text style={styles.kvVal}>{invoice.invoiceNumber}</Text>
          </View>
          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Dated:</Text>
            <Text style={styles.kvVal}>{invoice.invoiceDate}</Text>
          </View>
          {invoice.billingPeriodFrom || invoice.billingPeriodTo ? (
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>Billing Period:</Text>
              <Text style={styles.kvVal}>
                {invoice.billingPeriodFrom && invoice.billingPeriodTo
                  ? `${invoice.billingPeriodFrom} to ${invoice.billingPeriodTo}`
                  : invoice.billingPeriodFrom || invoice.billingPeriodTo}
              </Text>
            </View>
          ) : null}
          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>HSN/SAC:</Text>
            <Text style={styles.kvVal}>{invoice.hsnSac}</Text>
          </View>
        </View>
      </View>

      {/* SHIPMENT TABLE (Horizontally scrollable on narrow screens so columns never wrap awkwardly) */}
      <View style={styles.tableWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={styles.tableInner}>
            <View style={styles.tableHead}>
              <Text style={[styles.th, styles.cSno]}>SL.</Text>
              <Text style={[styles.th, styles.cDate]}>DATE</Text>
              <Text style={[styles.th, styles.cDocket]}>DOCKET NO.</Text>
              <Text style={[styles.th, styles.cWeight]}>WT</Text>
              <Text style={[styles.th, styles.cDest]}>DEST</Text>
              <Text style={[styles.th, styles.cMode]}>MODE</Text>
              <Text style={[styles.th, styles.cRemarks]}>REMARKS</Text>
              <Text style={[styles.th, styles.cAmt, styles.right]}>AMOUNT (₹)</Text>
            </View>

            {shipments.length > 0 ? (
              shipments.map((s, idx) => (
                <View key={s.id || idx} style={styles.tr}>
                  <Text style={[styles.td, styles.cSno, styles.center]}>
                    {s.serialNumber ?? idx + 1}
                  </Text>
                  <Text style={[styles.td, styles.cDate]}>{s.date}</Text>
                  <Text style={[styles.td, styles.cDocket]}>{s.docketNumber}</Text>
                  <Text style={[styles.td, styles.cWeight, styles.center]}>
                    {s.weight}
                  </Text>
                  <Text style={[styles.td, styles.cDest]}>{s.destination}</Text>
                  <Text style={[styles.td, styles.cMode, styles.center]}>
                    {s.mode}
                  </Text>
                  <Text style={[styles.td, styles.cRemarks, styles.center]}>
                    {s.remarks}
                  </Text>
                  <Text style={[styles.td, styles.cAmt, styles.right]}>
                    {fmtAmt(s.amount)}
                  </Text>
                </View>
              ))
            ) : (
              <View style={styles.emptyRow}>
                <Text style={styles.emptyText}>No shipment entries added.</Text>
              </View>
            )}

            {/* Integrated GST & Total Rows */}
            {Number(invoice.fuelCharges) > 0 ? (
              <>
                <View style={styles.summaryTr}>
                  <Text style={styles.summaryLabel}>Shipment Freight</Text>
                  <Text style={styles.summaryVal}>
                    {fmtAmt(
                      invoice.freightAmount ??
                        Number(invoice.taxableValue || 0) - Number(invoice.fuelCharges || 0)
                    )}
                  </Text>
                </View>
                <View style={styles.summaryTr}>
                  <Text style={styles.summaryLabel}>
                    Add Fuel Charges
                    {invoice.fuelChargeType === 'PERCENT' && Number(invoice.fuelChargeRate) > 0
                      ? ` (${invoice.fuelChargeRate}%)`
                      : ''}
                  </Text>
                  <Text style={styles.summaryVal}>{fmtAmt(invoice.fuelCharges)}</Text>
                </View>
              </>
            ) : null}

            <View style={styles.summaryTr}>
              <Text style={styles.summaryLabel}>Taxable Value</Text>
              <Text style={styles.summaryVal}>{fmtAmt(invoice.taxableValue)}</Text>
            </View>

            {invoice.taxMode === 'IGST' ? (
              <View style={styles.summaryTr}>
                <Text style={styles.summaryLabel}>
                  ADD IGST @ {invoice.igstRate}%
                </Text>
                <Text style={styles.summaryVal}>{fmtAmt(invoice.igstAmount)}</Text>
              </View>
            ) : (
              <>
                <View style={styles.summaryTr}>
                  <Text style={styles.summaryLabel}>
                    ADD CGST @ {invoice.cgstRate}%
                  </Text>
                  <Text style={styles.summaryVal}>{fmtAmt(invoice.cgstAmount)}</Text>
                </View>
                <View style={styles.summaryTr}>
                  <Text style={styles.summaryLabel}>
                    ADD SGST @ {invoice.sgstRate}%
                  </Text>
                  <Text style={styles.summaryVal}>{fmtAmt(invoice.sgstAmount)}</Text>
                </View>
              </>
            )}

            <View style={styles.totalTr}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalVal}>{fmtAmt(invoice.grandTotal)}</Text>
            </View>
          </View>
        </ScrollView>
      </View>

      {/* BANK ACCOUNT DETAILS & SIGNATORY */}
      <View style={styles.bottomGrid}>
        <View style={styles.bankCol}>
          <Text style={styles.bankTitle}>BANK ACCOUNT DETAILS</Text>
          <Text style={styles.bankLine}>
            <Text style={styles.bold}>Account Name: </Text>
            {bank.accountName}
          </Text>
          <Text style={styles.bankLine}>
            <Text style={styles.bold}>Bank Name: </Text>
            {bank.bankName}
          </Text>
          <Text style={styles.bankLine}>
            <Text style={styles.bold}>Branch: </Text>
            {bank.branch}
          </Text>
          <Text style={styles.bankLine}>
            <Text style={styles.bold}>Account No: </Text>
            {bank.accountNumber}
          </Text>
          <Text style={styles.bankLine}>
            <Text style={styles.bold}>IFSC Code: </Text>
            {bank.ifsc}
          </Text>
          <Text style={styles.bankLine}>
            <Text style={styles.bold}>Company's PAN: </Text>
            {company.pan}
          </Text>
          <Text style={styles.bankNote}>
            Note: Please make cheques in favor of "{bank.accountName || businessTitle}".
          </Text>
        </View>

        <View style={styles.signCol}>
          <Text style={styles.forCompany}>For {businessTitle}</Text>
          <Image
            source={COMPANY_SEAL_SOURCE}
            style={styles.sealImg}
            resizeMode="contain"
          />
          <Text style={styles.authSign}>Authorised Signatory</Text>
        </View>
      </View>

      <View style={styles.footerMeta}>
        <Text style={styles.footerText}>
          {businessTitle} — Tax Invoice ({invoice.invoiceNumber})
        </Text>
        <Text style={styles.footerText}>Page 1 of 1</Text>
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
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  headerBox: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    marginBottom: spacing.sm,
  },
  banner: {
    backgroundColor: colors.primary,
    paddingVertical: 7,
    alignItems: 'center',
  },
  bannerText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  companyBlock: {
    alignItems: 'center',
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  invoiceLogo: {
    marginBottom: 4,
  },
  companyHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  companyAddress: {
    fontSize: 10,
    color: colors.secondaryText,
    textAlign: 'center',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  companyTax: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  infoGrid: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: '#F8FAFC',
    marginBottom: spacing.sm,
  },
  infoCol: {
    flex: 1,
    padding: spacing.sm,
  },
  infoColLeft: {
    borderRightWidth: 1,
    borderRightColor: colors.borderStrong,
  },
  colHeading: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.secondaryText,
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  custName: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  custLine: {
    fontSize: 10,
    color: colors.text,
    lineHeight: 14,
  },
  bold: {
    fontWeight: '700',
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 3,
    gap: 4,
  },
  kvLabel: {
    fontSize: 10,
    color: colors.secondaryText,
  },
  kvVal: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'right',
    flexShrink: 1,
  },
  tableWrap: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    marginBottom: spacing.sm,
  },
  tableInner: {
    minWidth: 540,
  },
  tableHead: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  th: {
    color: colors.surface,
    fontSize: 9.5,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  tr: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 5,
    paddingHorizontal: 4,
    backgroundColor: colors.surface,
  },
  td: {
    fontSize: 10,
    color: colors.text,
    paddingHorizontal: 4,
  },
  cSno: { width: 32 },
  cDate: { width: 74 },
  cDocket: { width: 110 },
  cWeight: { width: 44 },
  cDest: { width: 88 },
  cMode: { width: 62 },
  cRemarks: { width: 66 },
  cAmt: { width: 76 },
  center: { textAlign: 'center' },
  right: { textAlign: 'right' },
  emptyRow: {
    padding: spacing.md,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 11,
    color: colors.secondaryText,
    fontStyle: 'italic',
  },
  summaryTr: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: colors.surface,
  },
  summaryLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.text,
  },
  summaryVal: {
    width: 76,
    textAlign: 'right',
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.text,
  },
  totalTr: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
    paddingVertical: 7,
    paddingHorizontal: 8,
    backgroundColor: '#F1F5F9',
  },
  totalLabel: {
    flex: 1,
    textAlign: 'right',
    paddingRight: 12,
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  totalVal: {
    width: 76,
    textAlign: 'right',
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  bottomGrid: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    marginBottom: spacing.sm,
  },
  bankCol: {
    flex: 1.3,
    padding: spacing.sm,
    borderRightWidth: 1,
    borderRightColor: colors.borderStrong,
    backgroundColor: '#F8FAFC',
  },
  signCol: {
    flex: 1,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
  },
  bankTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 4,
  },
  bankLine: {
    fontSize: 10,
    color: colors.text,
    lineHeight: 15,
  },
  bankNote: {
    marginTop: 5,
    fontSize: 9,
    color: colors.secondaryText,
  },
  forCompany: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  sealImg: {
    width: 82,
    height: 82,
    marginVertical: 4,
  },
  authSign: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.text,
    marginTop: 4,
  },
  footerMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
  },
  footerText: {
    fontSize: 9.5,
    color: colors.secondaryText,
  },
});
