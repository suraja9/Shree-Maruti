import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { AppButton } from '../../components/common/AppButton';
import { useToast } from '../../components/common/Toast';
import { AppInput } from '../../components/common/AppInput';
import { StateMessage } from '../../components/common/StateMessage';
import { SelectModalField } from '../../components/forms/SelectModalField';
import { useApp } from '../../hooks/useApp';
import { getApiConnectionState } from '../../services/api/apiClient';
import { changePassword } from '../../services/auth/authService';
import { confirmWithPhoneLock } from '../../services/auth/phoneLock';
import { shareBackup } from '../../services/settings/settingsService';
import { colors, radii, shadows, spacing, fonts } from '../../theme/tokens';
import { isValidGstin, isValidIfsc, placeFromAddress } from '../../utils/validators';

const TAX_MODES = [
  { label: 'CGST + SGST (Intra-State)', value: 'CGST_SGST' },
  { label: 'IGST (Inter-State)', value: 'IGST' },
];

export function SettingsScreen() {
  const { settings, saveSettings, refreshSettings, user, logout } = useApp();
  const toast = useToast();

  // The invoice counter moves on every finalize, so load fresh values before showing the form
  // (showing it earlier would let the reload overwrite what the user is typing).
  const [ready, setReady] = useState(false);
  useEffect(() => {
    refreshSettings().finally(() => setReady(true));
  }, [refreshSettings]);

  const [company, setCompany] = useState(settings.company);
  const [bank, setBank] = useState(settings.bank);
  const [invoiceCfg, setInvoiceCfg] = useState(settings.invoice);
  const [apiBaseUrl, setApiBaseUrl] = useState(settings.apiConfig?.baseUrl || '');
  const [useMockMode, setUseMockMode] = useState(
    settings.apiConfig?.useMockMode ?? true
  );
  const [saving, setSaving] = useState(false);
  const offline = getApiConnectionState().useMockMode; // no server: data lives on this phone

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  useEffect(() => {
    setCompany(settings.company);
    setBank(settings.bank);
    setInvoiceCfg(settings.invoice);
    setApiBaseUrl(settings.apiConfig?.baseUrl || '');
    setUseMockMode(settings.apiConfig?.useMockMode ?? true);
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
    if (!useMockMode && !apiBaseUrl.trim()) {
      Alert.alert(
        'Backend URL Required',
        'Provide your Hostinger backend URL or enable Mock Preview Mode.'
      );
      return;
    }

    // Send the counter only if the user changed it, so saving never moves it back.
    const { nextSequence, ...invoiceRest } = invoiceCfg;
    const sequenceChanged = String(nextSequence) !== String(settings.invoice?.nextSequence);
    const sequence = Number(nextSequence);
    // An empty field would otherwise restart numbering at 0001.
    if (sequenceChanged && !(Number.isInteger(sequence) && sequence >= 1)) {
      Alert.alert('Invalid Next Sequence #', 'Enter a whole number of 1 or more.');
      return;
    }

    // The bank account is printed on every invoice; a swapped number would redirect customer payments.
    if (JSON.stringify(bank) !== JSON.stringify(settings.bank)) {
      const { ok, noLock } = await confirmWithPhoneLock('Confirm the bank details change');
      if (!ok) {
        Alert.alert(
          'Bank Details Not Saved',
          noLock ? 'Set a screen lock on this phone first.' : 'The screen lock was not confirmed.'
        );
        return;
      }
    }

    setSaving(true);
    try {
      await saveSettings({
        company,
        bank,
        invoice: {
          ...invoiceRest,
          ...(sequenceChanged && { nextSequence: sequence }),
          defaultCgstRate: Number(invoiceCfg.defaultCgstRate) || 0,
          defaultSgstRate: Number(invoiceCfg.defaultSgstRate) || 0,
          defaultIgstRate: Number(invoiceCfg.defaultIgstRate) || 0,
        },
        apiConfig: {
          baseUrl: apiBaseUrl.trim().replace(/\/+$/, ''),
          useMockMode,
        },
      });
      toast('Settings saved');
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const [backingUp, setBackingUp] = useState(false);
  const handleBackup = async () => {
    setBackingUp(true);
    try {
      await shareBackup();
    } catch (err) {
      Alert.alert('Backup Failed', err.message || 'Could not create the backup file.');
    } finally {
      setBackingUp(false);
    }
  };

  const handleChangePassword = async () => {
    setChangingPwd(true);
    try {
      const res = await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      toast(res.message || 'Password updated');
    } catch (err) {
      Alert.alert('Update Failed', err.message || 'Could not update password.');
    } finally {
      setChangingPwd(false);
    }
  };

  if (!ready) {
    return (
      <View style={[styles.flex, styles.content]}>
        <StateMessage type="loading" title="Loading settings..." />
      </View>
    );
  }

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
              <Text style={styles.profileMeta}>{user?.email}</Text>
              <Text style={styles.profileMeta}>
                {[user?.role, placeFromAddress(settings?.company?.address)].filter(Boolean).join(' • ')}
              </Text>
            </View>
          </View>

          {/* Offline there is no account password to change; the phone's screen lock protects the app. */}
          {offline ? (
            <Text style={styles.hint}>
              Protected by this phone's screen lock (fingerprint, PIN or pattern).
            </Text>
          ) : (
            <>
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
            </>
          )}
          <View style={styles.twoCol}>
            {offline ? null : (
              <AppButton
                title="Change Password"
                variant="outline"
                size="sm"
                onPress={handleChangePassword}
                loading={changingPwd}
                style={styles.col}
              />
            )}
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

        {/* DATA KEPT ON THIS PHONE (no backend) */}
        {offline && (
          <View style={[styles.card, shadows.card]}>
            <Text style={styles.cardTitle}>Data & Backup</Text>
            <Text style={styles.hint}>
              Invoices, customers and settings are saved on this phone only. If the phone is lost
              or the app is uninstalled, they are gone. Back up often and keep the file somewhere
              safe, such as email or Google Drive.
            </Text>
            <AppButton
              title="Back Up Data"
              icon="database-export-outline"
              variant="outline"
              onPress={handleBackup}
              loading={backingUp}
            />
          </View>
        )}

        {/* HOSTINGER BACKEND CONFIG: developers only; real builds get the server from their build settings */}
        {__DEV__ && (
        <View style={[styles.card, shadows.card]}>
          <Text style={styles.cardTitle}>Backend API Configuration (Hostinger)</Text>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Use Local Mock Mode</Text>
            <Switch
              value={useMockMode}
              onValueChange={setUseMockMode}
              trackColor={{ false: colors.borderStrong, true: '#93B4E8' }}
              thumbColor={useMockMode ? colors.primary : '#F1F5F9'}
            />
          </View>
          <AppInput
            label="Backend Base URL"
            value={apiBaseUrl}
            onChangeText={setApiBaseUrl}
            placeholder="https://api.yourdomain.com"
            autoCapitalize="none"
            keyboardType="url"
          />
        </View>
        )}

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
    fontSize: fonts.title,
    fontWeight: fonts.bold,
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
    fontSize: fonts.title,
    fontWeight: fonts.bold,
    color: colors.text,
  },
  profileMeta: {
    fontSize: fonts.small,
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
  hint: {
    fontSize: fonts.body,
    lineHeight: 19,
    color: colors.secondaryText,
    marginBottom: spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  switchLabel: {
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
    color: colors.text,
  },
});
