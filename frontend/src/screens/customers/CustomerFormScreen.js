import { useState } from 'react';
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
import { useApp } from '../../hooks/useApp';
import { createCustomer, updateCustomer } from '../../services/customer/customerService';
import { colors, radii, shadows, spacing, fonts } from '../../theme/tokens';
import { isValidEmail, isValidGstin, isValidPhone, stateFromGstin } from '../../utils/validators';

export function CustomerFormScreen({ route, navigation }) {
  const { bumpDataVersion } = useApp();
  const toast = useToast();
  const initialMode = route?.params?.mode || 'create'; // 'create' | 'edit' | 'view'
  const existing = route?.params?.customer || null;
  const onCreatedCallback = route?.params?.onCustomerCreated;

  const [mode, setMode] = useState(initialMode);
  const [companyName, setCompanyName] = useState(existing?.companyName || '');
  const [billingAddress, setBillingAddress] = useState(existing?.billingAddress || '');
  const [gstin, setGstin] = useState(existing?.gstin || '');
  const [placeOfSupply, setPlaceOfSupply] = useState(existing?.placeOfSupply || '');
  const [contactPerson, setContactPerson] = useState(existing?.contactPerson || '');
  const [phone, setPhone] = useState(existing?.phone || '');
  const [email, setEmail] = useState(existing?.email || '');
  const [isActive, setIsActive] = useState(existing?.isActive ?? true);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const isReadOnly = mode === 'view';

  const validate = () => {
    const nextErrors = {};
    if (!companyName.trim()) nextErrors.companyName = 'Company name is required.';
    if (!billingAddress.trim()) nextErrors.billingAddress = 'Billing address is required.';
    if (!placeOfSupply.trim()) nextErrors.placeOfSupply = 'Place of supply is required.';
    if (gstin.trim() && !isValidGstin(gstin)) {
      nextErrors.gstin = 'Enter a valid 15-character GSTIN (e.g. 18AAECS2980A1ZI).';
    }
    if (phone.trim() && !isValidPhone(phone)) {
      nextErrors.phone = 'Enter a valid 10-digit phone number.';
    }
    if (email.trim() && !isValidEmail(email)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const cleanGstin = gstin.trim().toUpperCase();
      const payload = {
        companyName: companyName.trim(),
        billingAddress: billingAddress.trim(),
        gstin: cleanGstin,
        placeOfSupply: placeOfSupply.trim().toUpperCase(),
        stateCode: cleanGstin.length >= 2 ? cleanGstin.slice(0, 2) : '18',
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim(),
        isActive,
      };

      let saved;
      if (existing?.id) {
        saved = await updateCustomer(existing.id, payload);
      } else {
        saved = await createCustomer(payload);
      }

      bumpDataVersion();
      if (typeof onCreatedCallback === 'function') {
        onCreatedCallback(saved);
      }
      toast('Customer saved');
      navigation.goBack();
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Unable to save customer.');
    } finally {
      setSaving(false);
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
        <View style={[styles.card, shadows.card]}>
          <AppInput
            label="Company Name"
            required
            value={companyName}
            onChangeText={setCompanyName}
            placeholder="e.g. SHARP BUSINESS SYSTEMS INDIA PVT LTD"
            editable={!isReadOnly}
            error={errors.companyName}
          />

          <AppInput
            label="Billing Address"
            required
            value={billingAddress}
            onChangeText={setBillingAddress}
            placeholder="Full registered billing address"
            multiline
            editable={!isReadOnly}
            error={errors.billingAddress}
          />

          <AppInput
            label="GSTIN"
            value={gstin}
            onChangeText={(v) => {
              setGstin(v.toUpperCase());
              // A registered customer's place of supply is their GSTIN state.
              const state = stateFromGstin(v);
              if (state) setPlaceOfSupply(state.toUpperCase());
            }}
            placeholder="e.g. 18AAECS2980A1ZI"
            autoCapitalize="characters"
            maxLength={15}
            editable={!isReadOnly}
            error={errors.gstin}
          />

          <AppInput
            label="Place of Supply"
            required
            value={placeOfSupply}
            onChangeText={(v) => setPlaceOfSupply(v.toUpperCase())}
            placeholder="State, e.g. ASSAM (18)"
            autoCapitalize="characters"
            editable={!isReadOnly}
            error={errors.placeOfSupply}
          />

          <AppInput
            label="Contact Person"
            value={contactPerson}
            onChangeText={setContactPerson}
            placeholder="Primary billing contact"
            editable={!isReadOnly}
          />

          <AppInput
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="+91 98640 00000"
            keyboardType="phone-pad"
            editable={!isReadOnly}
            error={errors.phone}
          />

          <AppInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="accounts@company.com"
            keyboardType="email-address"
            autoCapitalize="none"
            editable={!isReadOnly}
            error={errors.email}
          />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Customer Active</Text>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              disabled={isReadOnly}
              trackColor={{ false: colors.borderStrong, true: '#93B4E8' }}
              thumbColor={isActive ? colors.primary : '#F1F5F9'}
            />
          </View>
        </View>

        {isReadOnly ? (
          <AppButton
            title="Edit Customer"
            icon="pencil-outline"
            onPress={() => setMode('edit')}
          />
        ) : (
          <AppButton
            title={existing?.id ? 'Update Customer' : 'Save Customer'}
            icon="content-save-outline"
            onPress={handleSave}
            loading={saving}
          />
        )}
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
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  switchLabel: {
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
    color: colors.text,
  },
});
