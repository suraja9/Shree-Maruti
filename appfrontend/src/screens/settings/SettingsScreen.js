import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppButton } from '../../components/common/AppButton';
import { AppInput } from '../../components/common/AppInput';
import { SelectModalField } from '../../components/forms/SelectModalField';
import { useApp } from '../../hooks/useApp';
import { changePassword } from '../../services/auth/authService';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { isValidGstin, isValidIfsc } from '../../utils/validators';

const TAX_MODES = [
  { label: 'CGST + SGST (Intra-State)', value: 'CGST_SGST' },
  { label: 'IGST (Inter-State)', value: 'IGST' },
];

export function SettingsScreen() {
  const { settings, saveSettings, user, logout } = useApp();

  const [company, setCompany] = useState(settings.company);
  const [bank, setBank] = useState(settings.bank);
  const [invoiceCfg, setInvoiceCfg] = useState(settings.invoice);
  const [receiptCfg, setReceiptCfg] = useState(settings.receipt || {});
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  useEffect(() => {
    setCompany(settings.company);
    setBank(settings.bank);
    setInvoiceCfg(settings.invoice);
    setReceiptCfg(settings.receipt || {});
  }, [settings]);

  const handleSaveSettings = async () => {
    if (company.gstin && !isValidGstin(company.gstin)) {
      Alert.alert('Invalid GSTIN', 'Please enter a valid 15-character GSTIN.');
      return;
    }
    if (bank.ifsc && !isValidIfsc(bank.ifsc)) {
      Alert.alert('Invalid IFSC', 'Please enter a valid 11-character IFSC code.');
      return;
    }

    setSaving(true);
    try {
      await saveSettings({
        company,
        bank,
        invoice: {
          ...invoiceCfg,
          nextSequence: Number(invoiceCfg.nextSequence) || 1,
          defaultCgstRate: Number(invoiceCfg.defaultCgstRate) || 0,
          defaultSgstRate: Number(invoiceCfg.defaultSgstRate) || 0,
          defaultIgstRate: Number(invoiceCfg.defaultIgstRate) || 0,
        },
        receipt: {
          ...receiptCfg,
          nextSequence: Number(receiptCfg.nextSequence) || 1,
          paddingLength: Number(receiptCfg.paddingLength) || 3,
        },
      });
      Alert.alert('Saved', 'Business & invoice settings updated.');
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setChangingPwd(true);
    try {
      const res = await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      Alert.alert('Password Updated', res.message || 'Password updated.');
    } catch (err) {
      Alert.alert('Update Failed', err.message || 'Could not update password.');
    } finally {
      setChangingPwd(false);
    }
  };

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
        {/* ACCOUNT PROFILE */}
        <View style={[styles.card, shadows.card]}>
          <Text style={styles.cardTitle}>Account</Text>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <MaterialCommunityIcons
                name="account-tie"
                size={24}
                color={colors.primary}
              />
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{user?.name || 'User'}</Text>
              <Text style={styles.profileMeta}>
                {user?.role} • {user?.branch}
              </Text>
            </View>
          </View>

          <AppInput
            label="Current Password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            placeholder="Enter current password"
          />
          <AppInput
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="Minimum 6 characters"
          />
          <View style={styles.twoCol}>
            <AppButton
              title="Change Password"
              variant="outline"
              size="sm"
              onPress={handleChangePassword}
              loading={changingPwd}
              style={styles.col}
            />
            <AppButton
              title="Logout"
              icon="logout"
              variant="danger"
              size="sm"
              onPress={logout}
              style={styles.col}
            />
          </View>
        </View>

        {/* COMPANY INFORMATION */}
        <View style={[styles.card, shadows.card]}>
          <Text style={styles.cardTitle}>Company Information</Text>
          <AppInput
            label="Business Name"
            value={company.businessName}
            onChangeText={(v) => setCompany((p) => ({ ...p, businessName: v }))}
          />
          <AppInput
            label="Channel Partner Name"
            value={company.channelPartner}
            onChangeText={(v) => setCompany((p) => ({ ...p, channelPartner: v }))}
          />
          <AppInput
            label="Address"
            value={company.address}
            onChangeText={(v) => setCompany((p) => ({ ...p, address: v }))}
            multiline
          />
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="GSTIN"
                value={company.gstin}
                onChangeText={(v) =>
                  setCompany((p) => ({ ...p, gstin: v.toUpperCase() }))
                }
                autoCapitalize="characters"
                maxLength={15}
              />
            </View>
            <View style={styles.col}>
              <AppInput
                label="PAN"
                value={company.pan}
                onChangeText={(v) =>
                  setCompany((p) => ({ ...p, pan: v.toUpperCase() }))
                }
                autoCapitalize="characters"
                maxLength={10}
              />
            </View>
          </View>
        </View>

        {/* BANK DETAILS */}
        <View style={[styles.card, shadows.card]}>
          <Text style={styles.cardTitle}>Bank Details</Text>
          <AppInput
            label="Account Name"
            value={bank.accountName}
            onChangeText={(v) => setBank((p) => ({ ...p, accountName: v }))}
          />
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="Bank Name"
                value={bank.bankName}
                onChangeText={(v) => setBank((p) => ({ ...p, bankName: v }))}
              />
            </View>
            <View style={styles.col}>
              <AppInput
                label="Branch"
                value={bank.branch}
                onChangeText={(v) => setBank((p) => ({ ...p, branch: v }))}
              />
            </View>
          </View>
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="Account Number"
                value={bank.accountNumber}
                onChangeText={(v) => setBank((p) => ({ ...p, accountNumber: v }))}
              />
            </View>
            <View style={styles.col}>
              <AppInput
                label="IFSC"
                value={bank.ifsc}
                onChangeText={(v) =>
                  setBank((p) => ({ ...p, ifsc: v.toUpperCase() }))
                }
                autoCapitalize="characters"
                maxLength={11}
              />
            </View>
          </View>
        </View>

        {/* INVOICE & TAX SETTINGS */}
        <View style={[styles.card, shadows.card]}>
          <Text style={styles.cardTitle}>Invoice & Tax Configuration</Text>
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="Invoice Prefix"
                value={invoiceCfg.prefix}
                onChangeText={(v) => setInvoiceCfg((p) => ({ ...p, prefix: v }))}
              />
            </View>
            <View style={styles.col}>
              <AppInput
                label="Next Sequence #"
                value={String(invoiceCfg.nextSequence)}
                onChangeText={(v) =>
                  setInvoiceCfg((p) => ({ ...p, nextSequence: v }))
                }
                keyboardType="number-pad"
              />
            </View>
          </View>

          <AppInput
            label="Default HSN / SAC"
            value={invoiceCfg.defaultHsnSac}
            onChangeText={(v) =>
              setInvoiceCfg((p) => ({ ...p, defaultHsnSac: v }))
            }
            keyboardType="number-pad"
          />

          <SelectModalField
            label="Default Tax Mode"
            value={invoiceCfg.defaultTaxMode}
            options={TAX_MODES}
            onSelect={(v) =>
              setInvoiceCfg((p) => ({ ...p, defaultTaxMode: v }))
            }
          />

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="Default CGST %"
                value={String(invoiceCfg.defaultCgstRate)}
                onChangeText={(v) =>
                  setInvoiceCfg((p) => ({ ...p, defaultCgstRate: v }))
                }
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.col}>
              <AppInput
                label="Default SGST %"
                value={String(invoiceCfg.defaultSgstRate)}
                onChangeText={(v) =>
                  setInvoiceCfg((p) => ({ ...p, defaultSgstRate: v }))
                }
                keyboardType="decimal-pad"
              />
            </View>
          </View>

          <AppInput
            label="Default IGST %"
            value={String(invoiceCfg.defaultIgstRate)}
            onChangeText={(v) =>
              setInvoiceCfg((p) => ({ ...p, defaultIgstRate: v }))
            }
            keyboardType="decimal-pad"
          />
        </View>

        {/* MONEY RECEIPT SEQUENCE SETTINGS */}
        <View style={[styles.card, shadows.card]}>
          <Text style={styles.cardTitle}>Money Receipt Sequence &amp; Template</Text>
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="Receipt Prefix"
                value={receiptCfg.prefix ?? ''}
                onChangeText={(v) => setReceiptCfg((p) => ({ ...p, prefix: v }))}
                placeholder="Optional (e.g. MR/)"
              />
            </View>
            <View style={styles.col}>
              <AppInput
                label="Next Receipt Seq #"
                value={String(receiptCfg.nextSequence ?? 16)}
                onChangeText={(v) =>
                  setReceiptCfg((p) => ({ ...p, nextSequence: v }))
                }
                keyboardType="number-pad"
              />
            </View>
          </View>
          <AppInput
            label="Receipt Issuer Header"
            value={receiptCfg.issuerName ?? 'URBEE ASSOCIATES'}
            onChangeText={(v) =>
              setReceiptCfg((p) => ({ ...p, issuerName: v }))
            }
          />
          <AppInput
            label="Copy Label"
            value={receiptCfg.copyLabel ?? 'CUSTOMER COPY'}
            onChangeText={(v) => setReceiptCfg((p) => ({ ...p, copyLabel: v }))}
          />
        </View>

        <AppButton
          title="Save All Settings"
          icon="content-save-outline"
          onPress={handleSaveSettings}
          loading={saving}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  profileMeta: {
    fontSize: 12,
    color: colors.secondaryText,
    marginTop: 1,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  col: {
    flex: 1,
  },
});
