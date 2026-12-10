import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SHIPMENT_MODES, SHIPMENT_REMARKS } from '../../constants/branding';
import { colors, radii, shadows, spacing, fonts } from '../../theme/tokens';
import { formatINR } from '../../utils/money';
import { AppInput } from '../common/AppInput';
import { DatePickerField } from '../forms/DatePickerField';
import { SelectModalField } from '../forms/SelectModalField';

const MODE_OPTIONS = SHIPMENT_MODES.map((m) => ({ label: m, value: m }));
const REMARKS_OPTIONS = SHIPMENT_REMARKS.map((r) => ({ label: r, value: r }));

export function ShipmentCard({
  shipment,
  index,
  errors = {},
  onChangeField,
  onRemove,
  canRemove = true,
}) {
  const [expanded, setExpanded] = useState(true);

  return (
    <View style={[styles.card, shadows.card]}>
      <Pressable
        style={styles.cardHeader}
        onPress={() => setExpanded((prev) => !prev)}
      >
        <View style={styles.headerLeft}>
          <View style={styles.serialBadge}>
            <Text style={styles.serialText}>#{index + 1}</Text>
          </View>
          <View style={styles.summaryBlock}>
            <Text style={styles.summaryTitle} numberOfLines={1}>
              {shipment.docketNumber?.trim()
                ? `Docket: ${shipment.docketNumber}`
                : `Shipment Entry #${index + 1}`}
            </Text>
            <Text style={styles.summarySub} numberOfLines={1}>
              {shipment.destination?.trim() || 'Destination pending'} •{' '}
              {shipment.mode || 'SURFACE'} • {formatINR(shipment.amount || 0)}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          {canRemove ? (
            <Pressable
              onPress={onRemove}
              style={styles.removeBtn}
              hitSlop={8}
              accessibilityLabel={`Remove shipment ${index + 1}`}
            >
              <MaterialCommunityIcons
                name="trash-can-outline"
                size={18}
                color={colors.brandRed}
              />
            </Pressable>
          ) : null}
          <MaterialCommunityIcons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={colors.secondaryText}
          />
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <DatePickerField
                label="Date"
                required
                value={shipment.date}
                onChange={(val) => onChangeField('date', val)}
                error={errors.date}
              />
            </View>
            <View style={styles.col}>
              <AppInput
                label="Docket Number"
                required
                value={shipment.docketNumber}
                onChangeText={(val) => onChangeField('docketNumber', val)}
                placeholder="e.g. AWB8821041"
                autoCapitalize="characters"
                error={errors.docketNumber}
              />
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="Weight (kg)"
                required
                value={String(shipment.weight ?? '')}
                onChangeText={(val) => onChangeField('weight', val)}
                placeholder="0.50"
                keyboardType="decimal-pad"
                error={errors.weight}
              />
            </View>
            <View style={styles.col}>
              <AppInput
                label="Destination"
                required
                value={shipment.destination}
                onChangeText={(val) => onChangeField('destination', val)}
                placeholder="e.g. KOLKATA"
                autoCapitalize="characters"
                error={errors.destination}
              />
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <SelectModalField
                label="Mode"
                required
                value={shipment.mode}
                options={MODE_OPTIONS}
                onSelect={(val) => onChangeField('mode', val)}
                error={errors.mode}
              />
            </View>
            <View style={styles.col}>
              <SelectModalField
                label="Remarks"
                required
                value={shipment.remarks}
                options={REMARKS_OPTIONS}
                onSelect={(val) => onChangeField('remarks', val)}
                error={errors.remarks}
              />
            </View>
          </View>

          <AppInput
            label="Amount (₹)"
            required
            value={String(shipment.amount ?? '')}
            onChangeText={(val) => onChangeField('amount', val)}
            placeholder="0.00"
            keyboardType="decimal-pad"
            error={errors.amount}
            containerStyle={styles.lastInput}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  serialBadge: {
    backgroundColor: colors.primary,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: spacing.sm,
  },
  serialText: {
    color: colors.surface,
    fontSize: fonts.small,
    fontWeight: fonts.bold,
  },
  summaryBlock: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: fonts.body,
    fontWeight: fonts.bold,
    color: colors.text,
  },
  summarySub: {
    fontSize: fonts.caption,
    color: colors.secondaryText,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  removeBtn: {
    padding: 4,
  },
  body: {
    padding: spacing.md,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  col: {
    flex: 1,
  },
  lastInput: {
    marginBottom: 0,
  },
});
