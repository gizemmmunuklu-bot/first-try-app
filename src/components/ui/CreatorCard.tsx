import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing, typography } from '../../theme/reklamTheme';
import { InfoBadge } from './InfoBadge';
import { PrimaryButton } from './PrimaryButton';
import { SecondaryButton } from './SecondaryButton';

export type CreatorItem = {
  id: string;
  name: string;
  avatarUrl: string;
  platforms: string[];
  category: string;
  city: string;
  followers: string;
  budget: string;
  responseTime: string;
  verified?: boolean;
  favorite?: boolean;
};

type CreatorCardProps = {
  creator: CreatorItem;
  onToggleFavorite?: (id: string) => void;
  onViewProfile?: (id: string) => void;
  onSendOffer?: (id: string) => void;
};

export function CreatorCard({ creator, onToggleFavorite, onViewProfile, onSendOffer }: CreatorCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.authorRow}>
          <Image source={{ uri: creator.avatarUrl }} style={styles.avatar} />
          <View style={styles.authorMeta}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{creator.name}</Text>
              {creator.verified ? <InfoBadge label="Doğrulandı" tone="success" /> : null}
            </View>
            <Text style={styles.platforms}>{creator.platforms.join(', ')}</Text>
          </View>
        </View>
        <Pressable onPress={() => onToggleFavorite?.(creator.id)} style={styles.favoriteButton}>
          <MaterialCommunityIcons
            name={creator.favorite ? 'heart' : 'heart-outline'}
            size={18}
            color={creator.favorite ? '#E06464' : colors.textSecondary}
          />
        </Pressable>
      </View>

      <View style={styles.metaWrap}>
        <View style={styles.metaPill}>
          <Text style={styles.metaText}>{creator.category}</Text>
        </View>
        <View style={styles.metaPill}>
          <Text style={styles.metaText}>{creator.city}</Text>
        </View>
        <View style={styles.metaPill}>
          <Text style={styles.metaText}>{creator.followers}</Text>
        </View>
        <View style={styles.metaPill}>
          <Text style={styles.metaText}>{creator.budget}</Text>
        </View>
      </View>

      <Text style={styles.response}>Yanıt: {creator.responseTime}</Text>

      <View style={styles.actionsRow}>
        <SecondaryButton label="Profili Gör" onPress={() => onViewProfile?.(creator.id)} style={styles.actionButton} />
        <PrimaryButton label="Teklif Gönder" onPress={() => onSendOffer?.(creator.id)} style={styles.actionButton} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadow.card
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.mintStrong
  },
  authorMeta: {
    flex: 1
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs
  },
  name: {
    color: colors.textPrimary,
    fontSize: typography.h3,
    fontWeight: '700'
  },
  platforms: {
    marginTop: 3,
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  favoriteButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.borderSoft
  },
  metaWrap: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs
  },
  metaPill: {
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs
  },
  metaText: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  response: {
    marginTop: spacing.sm,
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  actionsRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    gap: spacing.sm
  },
  actionButton: {
    flex: 1
  }
});
