import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii, spacing, fonts } from '../../theme/tokens';
import { Touchable } from './Touchable';

export function AppInput({
  label,
  required = false,
  error,
  leftIcon,
  rightIcon,
  onPressRightIcon,
  rightIconLabel,
  editable = true,
  multiline = false,
  style,
  containerStyle,
  onFocus,
  onBlur,
  ...rest
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}
      <View
        style={[
          styles.inputRow,
          focused && editable && styles.inputFocused,
          !editable && styles.readOnly,
          error && styles.inputError,
          multiline && styles.multilineRow,
        ]}
      >
        {leftIcon ? (
          <MaterialCommunityIcons
            name={leftIcon}
            size={19}
            color={focused ? colors.primary : colors.secondaryText}
            style={styles.leftIcon}
          />
        ) : null}
        <TextInput
          style={[styles.input, multiline && styles.multilineInput, style]}
          placeholderTextColor={colors.mutedText}
          editable={editable}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={(e) => {
            setFocused(true);
            if (typeof onFocus === 'function') onFocus(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            if (typeof onBlur === 'function') onBlur(e);
          }}
          {...rest}
        />
        {rightIcon ? (
          <Touchable
            onPress={onPressRightIcon}
            style={styles.rightBtn}
            disabled={!onPressRightIcon}
            accessibilityRole="button"
            accessibilityLabel={rightIconLabel}
          >
            <MaterialCommunityIcons name={rightIcon} size={20} color={colors.secondaryText} />
          </Touchable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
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
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  multilineRow: {
    minHeight: 80,
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
  },
  inputFocused: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  leftIcon: {
    marginRight: spacing.sm,
  },
  readOnly: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  inputError: {
    borderColor: colors.brandRed,
  },
  input: {
    flex: 1,
    fontSize: fonts.body,
    color: colors.text,
    paddingVertical: 8,
  },
  multilineInput: {
    minHeight: 64,
  },
  rightBtn: {
    paddingLeft: spacing.sm,
    paddingVertical: 4,
  },
  errorText: {
    marginTop: 4,
    fontSize: fonts.caption,
    color: colors.brandRed,
    fontWeight: fonts.regular,
  },
});
