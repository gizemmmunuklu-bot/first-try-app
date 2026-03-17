import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppTabKey, colors, radius, spacing, tabItems, typography } from '../../theme/reklamTheme';

type BottomTabsProps = {
  activeTab: AppTabKey;
  onTabPress?: (tab: AppTabKey) => void;
};

export function BottomTabs({ activeTab, onTabPress }: BottomTabsProps) {
  return (
    <View style={styles.wrap}>
      {tabItems.map((item) => {
        const isActive = item.key === activeTab;
        return (
          <Pressable
            key={item.key}
            style={[styles.tab, isActive && styles.tabActive]}
            onPress={() => onTabPress?.(item.key)}
          >
            <MaterialCommunityIcons
              name={item.icon as never}
              size={18}
              color={isActive ? colors.surface : colors.textSecondary}
            />
            <Text style={[styles.tabText, isActive && styles.tabTextActive]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: '#E8F1ED',
    borderRadius: radius.lg,
    padding: 6,
    marginTop: spacing.md,
    marginBottom: spacing.sm
  },
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  },
  tabActive: {
    backgroundColor: colors.textPrimary
  },
  tabText: {
    color: colors.textSecondary,
    fontSize: typography.body,
    fontWeight: '600'
  },
  tabTextActive: {
    color: colors.surface,
    fontWeight: '700'
  }
});
