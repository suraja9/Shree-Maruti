import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatIndianNumber, numberToIndianWords } from '../../utils/money';

const COMPANY_SEAL_SOURCE = require('../../../assets/company-seal.png');

const MODE_OPTIONS = [
  { key: 'UPI', label: 'UPI' },
  { key: 'CASH', label: 'Cash' },
  { key: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { key: 'CHEQUE', label: 'Cheque' },
  { key: 'OTHER', label: 'Other' },
];

export function MoneyReceiptPreviewDocument({ receipt, settings }) {
  if (!receipt) return null;

  const receiptCfg = settings?.receipt || {};
  const issuerName = receiptCfg.issuerName || 'URBEE ASSOCIATES';
  const partnerLine =
    receiptCfg.channelPartnerLine ||
    'Authorized Channel Partner of Shree Maruti Courier';
  const addressLine =
    receiptCfg.address ||
    'MM Market, Beltola Tiniali, Below Bank of India, Guwahati, Pin - 781028';
  const copyLabel = receipt.copyLabel || receiptCfg.copyLabel || 'CUSTOMER COPY';
  const footerNote =
    receiptCfg.footerNote ||
    '* Subject to realization of payment. Thank you for your business.';

  const words =
    String(receipt.amountInWords || '').trim() ||
    numberToIndianWords(receipt.amount || 0);
  const amountFormatted = `${formatIndianNumber(Number(receipt.amount) || 0, 2)}/-`;
  const selectedMode = String(receipt.paymentMode || 'UPI').toUpperCase();

  return (
    <View style={[styles.sheet, shadows.card]}>
      <View style={styles.frame}>
        {/* Header */}
        <View style={styles.headRow}>
          <View style={styles.headLeft}>
            <Text style={styles.issuer}>{issuerName.toUpperCase()}</Text>
            <Text style={styles.partner}>{partnerLine}</Text>
            <Text style={styles.address}>{addressLine}</Text>
          </View>
          <View style={styles.copyBadge}>
            <Text style={styles.copyText}>{copyLabel.toUpperCase()}</Text>
          </View>
        </View>

        {/* Subbar */}
        <View style={styles.subBar}>
          <Text style={styles.metaText}>
            <Text style={styles.metaLbl}>Receipt No.: </Text>
            {receipt.receiptNumber || '-'}
          </Text>
          <Text style={styles.centerTitle}>MONEY RECEIPT</Text>
          <Text style={styles.metaText}>
            <Text style={styles.metaLbl}>Date: </Text>
            {receipt.receiptDate || '-'}
          </Text>
        </View>

        {/* Particulars Table */}
        <View style={styles.table}>
          <View style={styles.thRow}>
            <Text style={[styles.thText, styles.colKey]}>Particulars</Text>
            <Text style={[styles.thText, styles.colVal]}>Details</Text>
          </View>

          <View style={styles.tr}>
            <Text style={[styles.tdKey, styles.colKey]}>
              Received With Thanks From
            </Text>
            <Text style={[styles.tdVal, styles.colVal]}>
              {receipt.receivedFrom || '-'}
            </Text>
          </View>

          <View style={styles.tr}>
            <Text style={[styles.tdKey, styles.colKey]}>
              The Sum of Rupees (in Words)
            </Text>
            <Text style={[styles.tdVal, styles.colVal]}>{words}</Text>
          </View>

          <View style={styles.tr}>
            <Text style={[styles.tdKey, styles.colKey]}>
              Towards / Particulars
            </Text>
            <Text style={[styles.tdVal, styles.colVal]}>
              {receipt.towards || '-'}
            </Text>
          </View>

          <View style={styles.tr}>
            <Text style={[styles.tdKey, styles.colKey]}>Payment Mode</Text>
            <View style={[styles.colVal, styles.modesWrap]}>
              {MODE_OPTIONS.map((opt) => {
                const checked = selectedMode === opt.key;
                return (
                  <View key={opt.key} style={styles.modeItem}>
                    <View
                      style={[
                        styles.modeBox,
                        checked && styles.modeBoxChecked,
                      ]}
                    >
                      {checked ? <Text style={styles.modeTick}>✓</Text> : null}
                    </View>
                    <Text
                      style={[
                        styles.modeLbl,
                        checked && styles.modeLblChecked,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={[styles.tr, styles.trLast]}>
            <Text style={[styles.tdKey, styles.colKey]}>
              Transaction / Reference No.
            </Text>
            <Text style={[styles.tdVal, styles.colVal]}>
              {receipt.referenceNo || '-'}
            </Text>
          </View>
        </View>

        {/* Bottom Amount & Signatory */}
        <View style={styles.bottomRow}>
          <View style={styles.amtSection}>
            <View style={styles.amtBox}>
              <View style={styles.amtLblBox}>
                <Text style={styles.amtLblText}>AMOUNT (₹)</Text>
              </View>
              <View style={styles.amtValBox}>
                <Text style={styles.amtValText}>{amountFormatted}</Text>
              </View>
            </View>
            <Text style={styles.footerNote}>{footerNote}</Text>
          </View>

          <View style={styles.signCol}>
            <Text style={styles.forText}>For {issuerName.toUpperCase()}</Text>
            <Image
              source={COMPANY_SEAL_SOURCE}
              style={styles.sealImg}
              resizeMode="contain"
            />
            <View style={styles.signLine}>
              <Text style={styles.signLabel}>Authorized Signatory</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.pageMeta}>
        <Text style={styles.pageMetaText}>
          {issuerName === 'URBEE ASSOCIATES' ? 'Urbee Associates' : issuerName} -
          Money Receipt No. {receipt.receiptNumber || '-'}
        </Text>
        <Text style={styles.pageMetaText}>Page 1 of 1</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  frame: {
    borderWidth: 1.8,
    borderColor: colors.primary,
    padding: spacing.md,
    backgroundColor: colors.surface,
  },
  headRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.sm,
  },
  headLeft: {
    flex: 1,
  },
  issuer: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
  },
  partner: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
  address: {
    fontSize: 9.5,
    color: colors.secondaryText,
    marginTop: 2,
  },
  copyBadge: {
    borderWidth: 1.2,
    borderColor: colors.primary,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  copyText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: colors.primary,
  },
  subBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    paddingVertical: spacing.sm,
  },
  metaText: {
    fontSize: 10.5,
    color: colors.text,
  },
  metaLbl: {
    fontWeight: '700',
    color: colors.primary,
  },
  centerTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  table: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  thRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  thText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.text,
  },
  tr: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  trLast: {
    borderBottomWidth: 0,
  },
  colKey: {
    width: '39%',
    paddingRight: 6,
  },
  colVal: {
    flex: 1,
  },
  tdKey: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text,
  },
  tdVal: {
    fontSize: 10.5,
    color: colors.text,
  },
  modesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  modeBox: {
    width: 11,
    height: 11,
    borderWidth: 1,
    borderColor: colors.secondaryText,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBoxChecked: {
    borderColor: colors.primary,
  },
  modeTick: {
    fontSize: 8,
    fontWeight: '800',
    color: colors.primary,
    lineHeight: 10,
  },
  modeLbl: {
    fontSize: 10,
    color: colors.text,
  },
  modeLblChecked: {
    color: colors.primary,
    fontWeight: '700',
  },
  bottomRow: {
    marginTop: spacing.md,
    gap: spacing.md,
  },
  amtSection: {
    gap: 6,
  },
  amtBox: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignSelf: 'flex-start',
  },
  amtLblBox: {
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  amtLblText: {
    color: colors.surface,
    fontSize: 10.5,
    fontWeight: '800',
  },
  amtValBox: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  amtValText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.text,
  },
  footerNote: {
    fontSize: 9.5,
    fontStyle: 'italic',
    color: colors.secondaryText,
  },
  signCol: {
    alignSelf: 'flex-end',
    alignItems: 'center',
    minWidth: 130,
  },
  forText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  sealImg: {
    width: 48,
    height: 48,
    marginVertical: 4,
  },
  signLine: {
    borderTopWidth: 1,
    borderTopColor: colors.text,
    paddingTop: 3,
    paddingHorizontal: 8,
  },
  signLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text,
  },
  pageMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  pageMetaText: {
    fontSize: 9,
    color: colors.secondaryText,
  },
});
