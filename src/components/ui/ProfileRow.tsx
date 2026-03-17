import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/reklamTheme';

type ProfileRowProps = {
  label: string;
  value: string;
  onPress?: () => void;
};

export function ProfileRow({ label, value, onPress }: ProfileRowProps) {
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={styles.meta}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm
  },
  meta: {
    flex: 1,
    marginRight: spacing.sm
  },
  label: {
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: typography.body
  },
  value: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.caption
  }
});
