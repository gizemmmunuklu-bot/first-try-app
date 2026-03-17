import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/reklamTheme';

type InfoBadgeProps = {
  label: string;
  tone?: 'default' | 'success' | 'warning';
};

export function InfoBadge({ label, tone = 'default' }: InfoBadgeProps) {
  return (
    <View style={[styles.badge, tone === 'success' && styles.success, tone === 'warning' && styles.warning]}>
      <Text style={[styles.text, tone === 'success' && styles.successText, tone === 'warning' && styles.warningText]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: colors.border
  },
  text: {
    color: colors.primaryDark,
    fontSize: typography.caption,
    fontWeight: '700'
  },
  success: {
    backgroundColor: '#E5F8EF',
    borderColor: '#CDEFD9'
  },
  successText: {
    color: colors.primaryDark
  },
  warning: {
    backgroundColor: '#FFF3E2',
    borderColor: '#F8DAB0'
  },
  warningText: {
    color: '#9D640C'
  }
});
