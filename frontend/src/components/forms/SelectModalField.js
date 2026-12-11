import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radii, spacing, fonts } from '../../theme/tokens';
import { Touchable } from '../common/Touchable';

export function SelectModalField({
  label,
  required = false,
  placeholder = 'Select option',
  value,
  options = [], // [{ label, value, subtitle? }]
  onSelect,
  searchable = false,
  footerActionLabel,
  onFooterAction,
  error,
  disabled = false,
}) {
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState('');

  const selectedOption = options.find((opt) => opt.value === value);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subtitle || '').toLowerCase().includes(q)
    );
  }, [options, query]);

  const handleClose = () => {
    setVisible(false);
    setQuery('');
  };

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}

      <Touchable
        onPress={() => !disabled && setVisible(true)}
        style={[
          styles.trigger,
          error && styles.triggerError,
          disabled && styles.triggerDisabled,
        ]}
      >
        <Text
          style={[
            styles.triggerText,
            !selectedOption && styles.placeholderText,
          ]}
          numberOfLines={1}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <MaterialCommunityIcons
          name="chevron-down"
          size={20}
          color={colors.secondaryText}
        />
      </Touchable>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
        <View style={styles.backdrop}>
          <SafeAreaView style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{label || 'Select'}</Text>
              <Touchable onPress={handleClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close">
                <MaterialCommunityIcons name="close" size={22} color={colors.text} />
              </Touchable>
            </View>

            {searchable ? (
              <View style={styles.searchRow}>
                <MaterialCommunityIcons
                  name="magnify"
                  size={18}
                  color={colors.secondaryText}
                />
                <TextInput
                  style={styles.searchInput}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search..."
                  placeholderTextColor={colors.mutedText}
                />
              </View>
            ) : null}

            <FlatList
              data={filteredOptions}
              keyExtractor={(item) => String(item.value)}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.emptyText}>No matching options</Text>
              }
              renderItem={({ item }) => {
                const isSelected = item.value === value;
                return (
                  <Touchable
                    style={[styles.optionRow, isSelected && styles.optionSelected]}
                    onPress={() => {
                      onSelect(item.value, item);
                      handleClose();
                    }}
                  >
                    <View style={styles.optionTextBlock}>
                      <Text
                        style={[
                          styles.optionLabel,
                          isSelected && styles.optionLabelSelected,
                        ]}
                      >
                        {item.label}
                      </Text>
                      {item.subtitle ? (
                        <Text style={styles.optionSub}>{item.subtitle}</Text>
                      ) : null}
                    </View>
                    {isSelected ? (
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={20}
                        color={colors.primary}
                      />
                    ) : null}
                  </Touchable>
                );
              }}
            />

            {footerActionLabel && onFooterAction ? (
              <Touchable
                style={styles.footerAction}
                onPress={() => {
                  handleClose();
                  onFooterAction();
                }}
              >
                <MaterialCommunityIcons
                  name="plus-circle-outline"
                  size={20}
                  color={colors.primary}
                />
                <Text style={styles.footerActionText}>{footerActionLabel}</Text>
              </Touchable>
            ) : null}
          </SafeAreaView>
        </View>
      </Modal>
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
  triggerText: {
    flex: 1,
    fontSize: fonts.body,
    color: colors.text,
    marginRight: spacing.sm,
  },
  placeholderText: {
    color: colors.mutedText,
  },
  errorText: {
    marginTop: 4,
    fontSize: fonts.caption,
    color: colors.brandRed,
    fontWeight: fonts.regular,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    maxHeight: '78%',
    paddingBottom: spacing.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: {
    fontSize: fonts.title,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  closeBtn: {
    padding: 4,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: spacing.sm,
    fontSize: fonts.body,
    color: colors.text,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  optionSelected: {
    backgroundColor: colors.primarySoft,
  },
  optionTextBlock: {
    flex: 1,
    marginRight: spacing.sm,
  },
  optionLabel: {
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
    color: colors.text,
  },
  optionLabelSelected: {
    color: colors.primary,
  },
  optionSub: {
    marginTop: 2,
    fontSize: fonts.small,
    color: colors.secondaryText,
  },
  emptyText: {
    padding: spacing.xl,
    textAlign: 'center',
    color: colors.secondaryText,
  },
  footerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
  },
  footerActionText: {
    color: colors.primary,
    fontWeight: fonts.bold,
    fontSize: fonts.body,
  },
});
