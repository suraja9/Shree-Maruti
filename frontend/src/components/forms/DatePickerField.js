import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii, spacing, fonts } from '../../theme/tokens';
import { formatDateDDMMYYYY, parseDDMMYYYY } from '../../utils/date';
import { Touchable } from '../common/Touchable';

export function DatePickerField({
  label,
  required = false,
  value, // DD/MM/YYYY string
  onChange,
  error,
  disabled = false,
}) {
  const [showPicker, setShowPicker] = useState(false);

  const currentDate = parseDDMMYYYY(value);

  const handleNativeChange = (_event, selectedDate) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }
    if (selectedDate) {
      onChange(formatDateDDMMYYYY(selectedDate));
    }
  };

  if (Platform.OS === 'web') {
    return (
      <View style={styles.wrapper}>
        {label ? (
          <Text style={styles.label}>
            {label}
            {required ? <Text style={styles.required}> *</Text> : null}
          </Text>
        ) : null}
        <View style={[styles.trigger, error && styles.triggerError]}>
          <TextInput
            style={styles.webInput}
            value={value}
            onChangeText={onChange}
            placeholder="DD/MM/YYYY"
            editable={!disabled}
          />
          <MaterialCommunityIcons name="calendar-outline" size={18} color={colors.primary} />
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}

      <Touchable
        onPress={() => !disabled && setShowPicker(true)}
        style={[
          styles.trigger,
          error && styles.triggerError,
          disabled && styles.triggerDisabled,
        ]}
      >
        <Text style={[styles.valueText, !value && styles.placeholder]}>
          {value || 'DD/MM/YYYY'}
        </Text>
        <MaterialCommunityIcons name="calendar-outline" size={18} color={colors.primary} />
      </Touchable>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {showPicker ? (
        <DateTimePicker
          value={currentDate}
          mode="date"
          display="default"
          onChange={handleNativeChange}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: fonts.small,
    fontWeight: fonts.semibold,
    color: colors.text,
    marginBottom: 6,
  },
  required: {
    color: colors.brandRed,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  triggerDisabled: {
    backgroundColor: colors.surfaceMuted,
  },
  triggerError: {
    borderColor: colors.brandRed,
  },
  valueText: {
    fontSize: fonts.body,
    color: colors.text,
  },
  placeholder: {
    color: colors.mutedText,
  },
  webInput: {
    flex: 1,
    fontSize: fonts.body,
    color: colors.text,
  },
  errorText: {
    marginTop: 4,
    fontSize: fonts.caption,
    color: colors.brandRed,
    fontWeight: fonts.regular,
  },
});
