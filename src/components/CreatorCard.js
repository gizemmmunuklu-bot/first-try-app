import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

function formatFollowerCount(value) {
  const number = Number(value) || 0;
  if (number >= 1000000) {
    return `${(number / 1000000).toFixed(1)}M`;
  }
  if (number >= 1000) {
    return `${(number / 1000).toFixed(1)}K`;
  }
  return String(number);
}

function formatPrice(value) {
  if (value == null || Number.isNaN(Number(value))) {
    return 'Belirtilmedi';
  }

  return `${Math.round(Number(value)).toLocaleString('tr-TR')} TL`;
}

export default function CreatorCard({
  name,
  profileImage,
  platform,
  followers,
  engagementRate,
  price,
  onViewProfile,
  onSendOffer
}) {
  const normalizedPlatform = platform || 'Platform belirtilmedi';
  const normalizedName = name || 'Creator';
  const normalizedEngagementRate = Number(engagementRate) || 0;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Image source={{ uri: profileImage }} style={styles.avatar} />
        <View style={styles.headerBody}>
          <Text style={styles.name}>{normalizedName}</Text>
          <Text style={styles.platform}>{normalizedPlatform}</Text>
        </View>
      </View>

      <View style={styles.metricRow}>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Takipci</Text>
          <Text style={styles.metricValue}>{formatFollowerCount(followers)}</Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Etkilesim</Text>
          <Text style={styles.metricValue}>%{normalizedEngagementRate.toFixed(1)}</Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Reklam Fiyati</Text>
          <Text style={styles.metricValue}>{formatPrice(price)}</Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable style={styles.secondaryButton} onPress={onViewProfile}>
          <Text style={styles.secondaryButtonText}>Profili Gor</Text>
        </Pressable>
        <Pressable style={styles.primaryButton} onPress={onSendOffer}>
          <Text style={styles.primaryButtonText}>Teklif Gonder</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#f8fdf7',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    marginBottom: 12,
    shadowColor: '#143826',
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 12,
    elevation: 3
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#deede2'
  },
  headerBody: {
    flex: 1
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f3a2f'
  },
  platform: {
    marginTop: 3,
    color: '#5c7567',
    fontSize: 13,
    fontWeight: '600'
  },
  metricRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8
  },
  metricItem: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#edf7ef',
    borderWidth: 1,
    borderColor: '#d7e7db',
    padding: 10
  },
  metricLabel: {
    color: '#6a8072',
    fontSize: 11,
    fontWeight: '600'
  },
  metricValue: {
    marginTop: 4,
    color: '#1f3a2f',
    fontSize: 13,
    fontWeight: '800'
  },
  actionsRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8
  },
  secondaryButton: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1f3a2f',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  secondaryButtonText: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 13
  },
  primaryButton: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#2fa866',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  primaryButtonText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 13
  }
});
