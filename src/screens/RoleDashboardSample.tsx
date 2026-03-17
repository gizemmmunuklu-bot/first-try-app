import React, { useMemo, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';

type Role = 'brand' | 'creator';

type StatItem = {
  key: string;
  label: string;
  value: number;
};

type ActivityItem = {
  id: string;
  title: string;
  subtitle: string;
  time: string;
};

type CreatorItem = {
  id: string;
  name: string;
  platform: string;
  followers: string;
};

type CampaignItem = {
  id: string;
  title: string;
  brand: string;
  budget: string;
  platform: string;
};

const COLORS = {
  background: '#f3f8f1',
  surface: '#f8fdf7',
  border: '#d8e6dc',
  textPrimary: '#1f3a2f',
  textSecondary: '#5f7a6d',
  accent: '#2fa866',
  accentDark: '#1f7f4e',
  white: '#ffffff'
} as const;

const BRAND_STATS: StatItem[] = [
  { key: 'active', label: 'Aktif Kampanyalar', value: 4 },
  { key: 'applications', label: 'Gelen Başvurular', value: 17 },
  { key: 'pending', label: 'Bekleyen Teklifler', value: 6 }
];

const CREATOR_STATS: StatItem[] = [
  { key: 'new', label: 'Yeni Kampanyalar', value: 12 },
  { key: 'offers', label: 'Gelen Teklifler', value: 5 },
  { key: 'accepted', label: 'Kabul Edilen İşler', value: 3 }
];

const BRAND_ACTIVITY: ActivityItem[] = [
  { id: '1', title: 'Yeni başvuru geldi', subtitle: 'Yaz Koleksiyonu Kampanyası', time: '10 dk önce' },
  { id: '2', title: 'Teklif gönderildi', subtitle: 'Ece K. • Instagram', time: '45 dk önce' },
  { id: '3', title: 'Kampanya yayına alındı', subtitle: 'Back to School', time: '2 saat önce' }
];

const SUGGESTED_CREATORS: CreatorItem[] = [
  { id: 'c1', name: 'Ayşe Yılmaz', platform: 'Instagram', followers: '126K' },
  { id: 'c2', name: 'Mert Demir', platform: 'TikTok', followers: '89K' },
  { id: 'c3', name: 'Deniz Kaya', platform: 'YouTube', followers: '210K' }
];

const MATCHED_CAMPAIGNS: CampaignItem[] = [
  { id: 'm1', title: 'Yeni sezon tanıtımı', brand: 'Nova Beauty', budget: '18.000 TL', platform: 'Instagram' },
  { id: 'm2', title: 'Teknoloji aksesuar lansmanı', brand: 'Flow Tech', budget: '25.000 TL', platform: 'TikTok' },
  { id: 'm3', title: 'Sağlıklı yaşam içeriği', brand: 'Pure Life', budget: '12.000 TL', platform: 'YouTube' }
];

function StatCard({ item }: { item: StatItem }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{item.label}</Text>
      <Text style={styles.statValue}>{item.value}</Text>
    </View>
  );
}

function ActionButton({
  label,
  primary = false
}: {
  label: string;
  primary?: boolean;
}) {
  return (
    <Pressable style={[styles.actionButton, primary ? styles.actionButtonPrimary : styles.actionButtonSecondary]}>
      <Text style={[styles.actionButtonText, primary ? styles.actionButtonTextPrimary : styles.actionButtonTextSecondary]}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function RoleDashboardSample() {
  const [role, setRole] = useState<Role>('brand');

  const stats = useMemo(() => (role === 'brand' ? BRAND_STATS : CREATOR_STATS), [role]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.roleSwitch}>
          <Pressable onPress={() => setRole('brand')} style={[styles.roleButton, role === 'brand' && styles.roleButtonActive]}>
            <Text style={[styles.roleButtonText, role === 'brand' && styles.roleButtonTextActive]}>Reklam Veren</Text>
          </Pressable>
          <Pressable onPress={() => setRole('creator')} style={[styles.roleButton, role === 'creator' && styles.roleButtonActive]}>
            <Text style={[styles.roleButtonText, role === 'creator' && styles.roleButtonTextActive]}>Reklam Alan</Text>
          </Pressable>
        </View>

        <View style={styles.heroCard}>
          <Text style={styles.heroKicker}>{role === 'brand' ? 'Reklam Veren Paneli' : 'Reklam Alan Paneli'}</Text>
          <Text style={styles.heroTitle}>Merhaba 👋</Text>
          <Text style={styles.heroSubtitle}>
            {role === 'brand'
              ? 'Kampanya süreçlerini ve creator iş akışını tek ekrandan yönet.'
              : 'Sana uygun kampanyaları keşfet, tekliflerini takip et ve profilini büyüt.'}
          </Text>
        </View>

        <View style={styles.statsRow}>
          {stats.map((item) => (
            <StatCard key={item.key} item={item} />
          ))}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Hızlı Aksiyonlar</Text>
          <View style={styles.actionRow}>
            {role === 'brand' ? (
              <>
                <ActionButton label="Yeni Kampanya Oluştur" primary />
                <ActionButton label="Creator Keşfet" />
              </>
            ) : (
              <>
                <ActionButton label="Profili Düzenle" primary />
                <ActionButton label="Kampanya Keşfet" />
              </>
            )}
          </View>
        </View>

        {role === 'brand' ? (
          <>
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Son Aktiviteler</Text>
              {BRAND_ACTIVITY.map((item) => (
                <View key={item.id} style={styles.listRow}>
                  <View style={styles.dot} />
                  <View style={styles.listBody}>
                    <Text style={styles.listTitle}>{item.title}</Text>
                    <Text style={styles.listSubtitle}>{item.subtitle}</Text>
                  </View>
                  <Text style={styles.listTime}>{item.time}</Text>
                </View>
              ))}
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Önerilen Creator’lar</Text>
              {SUGGESTED_CREATORS.map((item) => (
                <View key={item.id} style={styles.listRow}>
                  <View style={styles.avatar} />
                  <View style={styles.listBody}>
                    <Text style={styles.listTitle}>{item.name}</Text>
                    <Text style={styles.listSubtitle}>{item.platform} • {item.followers}</Text>
                  </View>
                  <ActionButton label="Teklif" primary />
                </View>
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Sana Uygun Kampanyalar</Text>
              {MATCHED_CAMPAIGNS.map((item) => (
                <View key={item.id} style={styles.campaignRow}>
                  <View style={styles.listBody}>
                    <Text style={styles.listTitle}>{item.title}</Text>
                    <Text style={styles.listSubtitle}>{item.brand} • {item.platform} • {item.budget}</Text>
                  </View>
                  <ActionButton label="Başvur" primary />
                </View>
              ))}
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Profil Tamamlama</Text>
              <Text style={styles.listSubtitle}>Profilin %75 tamamlandı. Son dokunuşlarla görünürlüğünü artır.</Text>
              <View style={styles.progressTrack}>
                <View style={styles.progressFill} />
              </View>
              <View style={{ marginTop: 10 }}>
                <ActionButton label="Profili Tamamla" primary />
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background
  },
  container: {
    padding: 16,
    paddingBottom: 28
  },
  roleSwitch: {
    flexDirection: 'row',
    backgroundColor: '#e8f2ea',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12
  },
  roleButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10
  },
  roleButtonActive: {
    backgroundColor: COLORS.textPrimary
  },
  roleButtonText: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontWeight: '700'
  },
  roleButtonTextActive: {
    color: COLORS.white
  },
  heroCard: {
    backgroundColor: COLORS.textPrimary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#355a48'
  },
  heroKicker: {
    color: '#d5eadf',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 10
  },
  heroTitle: {
    color: COLORS.white,
    fontSize: 24,
    fontWeight: '800'
  },
  heroSubtitle: {
    color: '#d5eadf',
    marginTop: 8,
    lineHeight: 20
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '700'
  },
  statValue: {
    marginTop: 6,
    fontSize: 22,
    color: COLORS.textPrimary,
    fontWeight: '800'
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginTop: 12
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700'
  },
  actionRow: {
    marginTop: 10,
    gap: 8
  },
  actionButton: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  actionButtonPrimary: {
    backgroundColor: COLORS.accent
  },
  actionButtonSecondary: {
    backgroundColor: '#ebf5ee',
    borderWidth: 1,
    borderColor: '#cfe1d5'
  },
  actionButtonText: {
    fontWeight: '700'
  },
  actionButtonTextPrimary: {
    color: COLORS.white
  },
  actionButtonTextSecondary: {
    color: COLORS.textPrimary
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#edf3ef',
    gap: 10
  },
  campaignRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#edf3ef',
    gap: 8
  },
  listBody: {
    flex: 1
  },
  listTitle: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 14
  },
  listSubtitle: {
    marginTop: 2,
    color: COLORS.textSecondary,
    fontSize: 12
  },
  listTime: {
    color: '#91a99d',
    fontSize: 11
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.accent
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#dbe9df'
  },
  progressTrack: {
    marginTop: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: '#e1eee4',
    overflow: 'hidden'
  },
  progressFill: {
    width: '75%',
    height: '100%',
    backgroundColor: COLORS.accentDark
  }
});
