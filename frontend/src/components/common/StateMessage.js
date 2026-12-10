import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, fonts } from '../../theme/tokens';
import { AppButton } from './AppButton';
import { TruckLoader } from './TruckLoader';

export function StateMessage({
  type = 'empty', // 'loading' | 'empty' | 'error'
  title,
  message,
  actionLabel,
  onAction,
}) {
  if (type === 'loading') {
    return (
      <View style={styles.box}>
        <TruckLoader
          label={title || 'Loading...'}
          duration={1200}
          compact
        />
      </View>
    );
  }

  const isError = type === 'error';
  return (
    <View style={[styles.box, isError && styles.errorBox]}>
      <MaterialCommunityIcons
        name={isError ? 'alert-circle-outline' : 'inbox-outline'}
        size={34}
        color={isError ? colors.brandRed : colors.secondaryText}
      />
      <Text style={[styles.title, isError && { color: colors.brandRed }]}>
        {title || (isError ? 'Something went wrong' : 'No records found')}
      </Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <AppButton
          title={actionLabel}
          onPress={onAction}
          variant={isError ? 'danger' : 'subtle'}
          size="sm"
          style={styles.button}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.sm,
  },
  errorBox: {
    borderColor: '#F5C2C7',
    backgroundColor: '#FFFDFD',
  },
  title: {
    marginTop: spacing.sm,
    fontSize: fonts.title,
    fontWeight: fonts.bold,
    color: colors.text,
    textAlign: 'center',
  },
  message: {
    marginTop: 4,
    fontSize: fonts.body,
    color: colors.secondaryText,
    textAlign: 'center',
    lineHeight: 18,
  },
  button: {
    marginTop: spacing.md,
  },
});
