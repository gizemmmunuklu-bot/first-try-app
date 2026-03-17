import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BottomTabs } from '../../components/ui/BottomTabs';
import { InfoBadge } from '../../components/ui/InfoBadge';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StatCard } from '../../components/ui/StatCard';
import { AppTabKey, colors, radius, shadow, spacing, typography } from '../../theme/reklamTheme';
import {
  HomeActivityItem,
  homeStats,
  recentActivities,
  suggestedCreators,
  SuggestedCreatorItem
} from './mockData';

type HomeRole = 'advertiser' | 'influencer';
type HomeActivityWithTarget = HomeActivityItem & {
  actionTarget?: 'explore' | 'profile';
};
type HomeStatItem = {
  key: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: string | number;
};

const influencerActivities: HomeActivityWithTarget[] = [
  {
    id: 'ia1',
    title: 'Nova Beauty yeni teklif gönderdi',
    subtitle: 'Instagram Reels · 12.000 TL',
    time: '8 dk önce',
    status: 'Teklif bekliyor',
    actionLabel: 'Teklifleri Gör',
    actionTarget: 'explore'
  },
  {
    id: 'ia2',
    title: 'Profil tamamlama %90 oldu',
    subtitle: 'Son adım: medya kit bağlantısı ekle',
    time: '1 saat önce',
    status: 'Profil güncellemesi',
    actionLabel: 'Profili Aç',
    actionTarget: 'profile'
  },
  {
    id: 'ia3',
    title: 'Yeni kampanya eşleşmesi bulundu',
    subtitle: 'Teknoloji kategorisi · YouTube',
    time: 'Dün',
    status: 'Yeni fırsat',
    actionLabel: 'Fırsatları İncele',
    actionTarget: 'explore'
  }
];

const influencerSuggestedCreators: SuggestedCreatorItem[] = [
  {
    id: 'is1',
    name: 'Gizem C.',
    category: 'Lifestyle',
    followers: '74K',
    avatarUrl: 'https://ui-avatars.com/api/?name=Gizem+C&background=E7F7ED&color=1F3A2F&size=180',
    verified: true,
    platforms: 'Instagram, TikTok',
    responseTime: '1 saat',
    budget: '8.000 - 12.000 TL'
  },
  {
    id: 'is2',
    name: 'Mina S.',
    category: 'Güzellik',
    followers: '45K',
    avatarUrl: 'https://ui-avatars.com/api/?name=Mina+S&background=E7F7ED&color=1F3A2F&size=180',
    verified: false,
    platforms: 'Instagram',
    responseTime: '2 saat',
    budget: '6.000 - 9.500 TL'
  },
  {
    id: 'is3',
    name: 'Can Y.',
    category: 'Teknoloji',
    followers: '132K',
    avatarUrl: 'https://ui-avatars.com/api/?name=Can+Y&background=E7F7ED&color=1F3A2F&size=180',
    verified: true,
    platforms: 'YouTube, TikTok',
    responseTime: '3 saat',
    budget: '13.000 - 21.000 TL'
  }
];

type BrandHomeScreenProps = {
  showBottomTabs?: boolean;
  onTabPress?: (tab: AppTabKey) => void;
  userName?: string;
  role?: HomeRole;
  profileCompletion?: number;
  campaignTotal?: number | null;
  isCampaignCreating?: boolean;
  onOpenProfile?: () => void;
  onCreateCampaign?: (payload: {
    title: string;
    platform: string;
    budget: number;
    brief: string;
    minFollowers: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  homeStatsData?: HomeStatItem[];
  activityFeedData?: HomeActivityWithTarget[];
  suggestedCreatorsData?: SuggestedCreatorItem[];
};

type BrandView =
  | 'home'
  | 'campaign_create'
  | 'activity_list'
  | 'creator_list'
  | 'summary_breakdown';

type CampaignDraft = {
  title: string;
  platform: string;
  budget: string;
  minFollowers: string;
  brief: string;
};

function createEmptyCampaignDraft(): CampaignDraft {
  return {
    title: '',
    platform: '',
    budget: '',
    minFollowers: '',
    brief: ''
  };
}

function parseBudgetInput(value: string) {
  const normalized = value.trim().replace(/\./g, '').replace(',', '.');
  if (!normalized) {
    return null;
  }

  const parsed = Number.parseFloat(normalized);
  if (Number.isNaN(parsed)) {
    return null;
  }

  return parsed;
}

function toNumericStatValue(value: string | number) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }

  const normalized = String(value).replace(/[^0-9.,-]/g, '').replace(/\./g, '').replace(',', '.');
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function BrandHomeScreen({
  showBottomTabs = true,
  onTabPress,
  userName,
  role = 'advertiser',
  profileCompletion = 0,
  campaignTotal = null,
  isCampaignCreating = false,
  onOpenProfile,
  onCreateCampaign,
  homeStatsData,
  activityFeedData,
  suggestedCreatorsData
}: BrandHomeScreenProps) {
  const isAdvertiserMode = role === 'advertiser';
  const [view, setView] = useState<BrandView>('home');
  const [campaignDraft, setCampaignDraft] = useState<CampaignDraft>(createEmptyCampaignDraft());
  const defaultActivityItems = useMemo(
    () => (isAdvertiserMode ? recentActivities : influencerActivities),
    [isAdvertiserMode]
  );
  const resolvedActivityFeed = useMemo(
    () =>
      Array.isArray(activityFeedData) ? activityFeedData : defaultActivityItems,
    [activityFeedData, defaultActivityItems]
  );
  const [activityItems, setActivityItems] = useState<HomeActivityWithTarget[]>(resolvedActivityFeed);
  const [createdCampaignCount, setCreatedCampaignCount] = useState(0);
  const [isCreatingInternal, setIsCreatingInternal] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<HomeActivityWithTarget | null>(null);
  const [selectedCreator, setSelectedCreator] = useState<SuggestedCreatorItem | null>(null);
  useEffect(() => {
    setActivityItems(resolvedActivityFeed);
  }, [resolvedActivityFeed]);

  const suggestionItems = useMemo(
    () =>
      isAdvertiserMode
        ? Array.isArray(suggestedCreatorsData)
          ? suggestedCreatorsData
          : suggestedCreators
        : influencerSuggestedCreators,
    [isAdvertiserMode, suggestedCreatorsData]
  );
  const displayedName = userName?.trim() || 'Gizem';
  const campaignCountValue =
    campaignTotal == null
      ? isAdvertiserMode
        ? Number(homeStats[0].value) + createdCampaignCount
        : activityItems.length
      : campaignTotal;
  const isCreating = isCampaignCreating || isCreatingInternal;

  const stats = useMemo(
    () => {
      if (isAdvertiserMode && Array.isArray(homeStatsData)) {
        return homeStatsData;
      }

      if (isAdvertiserMode) {
        return homeStats.map((item) =>
          item.key === 'campaigns' ? { ...item, value: campaignCountValue } : item
        );
      }

      return [
        {
          key: 'incoming-offers',
          icon: 'email-outline' as const,
          label: 'Gelen Teklif',
          value: campaignCountValue
        },
        {
          key: 'profile-completion',
          icon: 'account-check-outline' as const,
          label: 'Profil Tamamlama',
          value: `%${profileCompletion}`
        },
        {
          key: 'activity-count',
          icon: 'history' as const,
          label: 'Aktivite',
          value: activityItems.length
        }
      ];
    },
    [activityItems.length, campaignCountValue, homeStatsData, isAdvertiserMode, profileCompletion]
  );
  const incomingOfferCount = useMemo(() => {
    if (!isAdvertiserMode) {
      return Math.max(0, Math.round(toNumericStatValue(campaignCountValue)));
    }

    const incomingItem = stats.find((item) => item.key === 'applications' || item.key === 'offers');
    return Math.max(0, Math.round(toNumericStatValue(incomingItem?.value ?? 0)));
  }, [campaignCountValue, isAdvertiserMode, stats]);
  const summaryItems = useMemo(
    () => [
      {
        key: 'incoming' as const,
        icon: 'email-outline' as const,
        title: 'Gelen Teklif',
        value: String(incomingOfferCount),
        hint: isAdvertiserMode
          ? 'Creator başvurularını ve teklif taleplerini bu alandan takip edebilirsin.'
          : 'Markalardan gelen teklifleri hızlıca değerlendirip yanıtlayabilirsin.',
        actionLabel: 'Teklifleri Aç'
      },
      {
        key: 'profile' as const,
        icon: 'account-check-outline' as const,
        title: 'Profil Tamamlama',
        value: `%${profileCompletion}`,
        hint: 'Profil oranı yükseldikçe daha iyi eşleşmeler ve daha güçlü teklifler görürsün.',
        actionLabel: 'Profili Güncelle'
      },
      {
        key: 'activity' as const,
        icon: 'history' as const,
        title: 'Aktivite',
        value: String(activityItems.length),
        hint: 'Kampanya, başvuru ve teklif hareketlerini tek listede görebilirsin.',
        actionLabel: 'Aktivitelere Git'
      }
    ],
    [activityItems.length, incomingOfferCount, isAdvertiserMode, profileCompletion]
  );

  const closeDetailSheet = () => {
    setSelectedActivity(null);
    setSelectedCreator(null);
  };

  const openActivityDetail = (activity: HomeActivityWithTarget) => {
    setSelectedCreator(null);
    setSelectedActivity(activity);
  };

  const openCreatorDetail = (creator: SuggestedCreatorItem) => {
    setSelectedActivity(null);
    setSelectedCreator(creator);
  };

  const goExplore = () => {
    onTabPress?.('explore');
  };

  const goProfile = () => {
    if (onOpenProfile) {
      onOpenProfile();
      return;
    }
    onTabPress?.('profile');
  };

  const updateDraft = (key: keyof CampaignDraft, value: string) => {
    setCampaignDraft((prev) => ({ ...prev, [key]: value }));
  };

  const createCampaign = async () => {
    if (!isAdvertiserMode) {
      goProfile();
      return;
    }

    const title = campaignDraft.title.trim();
    const platform = campaignDraft.platform.trim();
    const budget = parseBudgetInput(campaignDraft.budget);
    const minFollowers = Number.parseInt(campaignDraft.minFollowers.trim(), 10);

    if (!title) {
      Alert.alert('Eksik bilgi', 'Kampanya adı zorunlu.');
      return;
    }

    if (!platform) {
      Alert.alert('Eksik bilgi', 'Platform zorunlu.');
      return;
    }

    if (budget == null || budget <= 0) {
      Alert.alert('Eksik bilgi', 'Bütçe zorunlu ve 0’dan büyük olmalı.');
      return;
    }

    if (!Number.isFinite(minFollowers) || minFollowers < 0) {
      Alert.alert('Eksik bilgi', 'Minimum takipçi 0 veya daha büyük bir sayı olmalı.');
      return;
    }

    if (onCreateCampaign) {
      setIsCreatingInternal(true);
      try {
        const result = await onCreateCampaign({
          title,
          platform,
          budget,
          brief: campaignDraft.brief.trim(),
          minFollowers
        });

        if (!result.ok) {
          if (result.error) {
            Alert.alert('Kampanya oluşturulamadı', result.error);
          }
          return;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.';
        Alert.alert('Kampanya oluşturulamadı', message);
        return;
      } finally {
        setIsCreatingInternal(false);
      }
    }

    const budgetLabel = Math.round(budget).toLocaleString('tr-TR');
    const newActivity: HomeActivityWithTarget = {
      id: `custom-${Date.now()}`,
      title: `${title} kampanyası oluşturuldu`,
      subtitle: `${platform} · ${budgetLabel} TL`,
      time: 'Az önce',
      status: 'Taslak oluşturuldu',
      actionLabel: 'Kampanyayı Aç',
      actionTarget: 'explore'
    };

    setActivityItems((prev) => [newActivity, ...prev]);
    if (campaignTotal == null) {
      setCreatedCampaignCount((prev) => prev + 1);
    }
    setCampaignDraft(createEmptyCampaignDraft());
    setView('home');
    setSelectedActivity(newActivity);
  };

  const renderActivityRow = (activity: HomeActivityItem, index: number, listLength: number) => (
    <Pressable
      key={activity.id}
      onPress={() => openActivityDetail(activity)}
      style={[styles.activityRow, index !== listLength - 1 && styles.activityDivider]}
    >
      <View style={styles.activityDot} />
      <View style={styles.activityMeta}>
        <Text style={styles.activityTitle}>{activity.title}</Text>
        <Text style={styles.activitySubtitle}>{activity.subtitle}</Text>
      </View>
      <View style={styles.activityRight}>
        <Text style={styles.activityTime}>{activity.time}</Text>
        <MaterialCommunityIcons name="chevron-right" size={16} color={colors.textSecondary} />
      </View>
    </Pressable>
  );

  const renderCreatorRow = (creator: SuggestedCreatorItem) => (
    <Pressable
      key={creator.id}
      style={styles.creatorCard}
      onPress={() => openCreatorDetail(creator)}
    >
      <Image source={{ uri: creator.avatarUrl }} style={styles.creatorAvatar} />
      <View style={styles.creatorMeta}>
        <Text style={styles.creatorName}>{creator.name}</Text>
        <Text style={styles.creatorSub}>{creator.category}</Text>
        <Text style={styles.creatorFollowers}>{creator.followers} takipçi</Text>
      </View>
      <View style={styles.creatorRight}>
        {creator.verified ? <InfoBadge label="Doğrulandı" tone="success" /> : null}
        <MaterialCommunityIcons name="chevron-right" size={16} color={colors.textSecondary} />
      </View>
    </Pressable>
  );

  const renderSecondaryPageHeader = (title: string) => (
    <View style={styles.secondaryHeader}>
      <Pressable onPress={() => setView('home')} style={styles.backButton}>
        <MaterialCommunityIcons name="chevron-left" size={20} color={colors.textPrimary} />
        <Text style={styles.backText}>Anasayfa</Text>
      </Pressable>
      <Text style={styles.secondaryTitle}>{title}</Text>
      <View style={styles.secondaryHeaderSpacer} />
    </View>
  );

  const renderHome = () => (
    <>
      <View style={styles.topRow}>
        <Text style={styles.brand}>reklamMatch</Text>
        <Pressable style={styles.iconButton} onPress={() => setView('activity_list')}>
          <MaterialCommunityIcons name="bell-outline" size={20} color={colors.textPrimary} />
        </Pressable>
      </View>

      <Text style={styles.title}>Hoş geldin, {displayedName}!</Text>
      <Text style={styles.subtitle}>
        {isAdvertiserMode
          ? 'Bugün harika bir iş birliği seni bekliyor.'
          : 'Tekliflerini, profilini ve fırsatlarını tek yerden yönet.'}
      </Text>

      {!isAdvertiserMode ? (
        <View style={styles.completionCard}>
          <View style={styles.completionHead}>
            <Text style={styles.completionTitle}>Profil Tamamlama</Text>
            <Text style={styles.completionValue}>%{profileCompletion}</Text>
          </View>
          <View style={styles.completionTrack}>
            <View style={[styles.completionFill, { width: `${profileCompletion}%` }]} />
          </View>
          <Text style={styles.completionHint}>
            {profileCompletion >= 100
              ? 'Profilin tamamlandı. Yeni fırsatlar için keşfeti kullan.'
              : 'Profilini tamamladıkça daha fazla teklif görünür.'}
          </Text>
        </View>
      ) : null}

      <SectionHeader
        title="Özet"
        actionLabel="Tümünü Gör"
        onActionPress={() => setView('summary_breakdown')}
      />
      <View style={styles.statsRow}>
        {stats.map((item) => (
          <StatCard key={item.key} icon={item.icon} label={item.label} value={item.value} />
        ))}
      </View>

      <SectionHeader title="Hızlı Aksiyonlar" />
      <View style={styles.actionRow}>
        {isAdvertiserMode ? (
          <>
            <PrimaryButton
              label="+ Yeni Kampanya Oluştur"
              style={styles.flexButton}
              onPress={() => setView('campaign_create')}
            />
            <SecondaryButton label="Creator Keşfet" style={styles.flexButton} onPress={goExplore} />
          </>
        ) : (
          <>
            <PrimaryButton
              label={profileCompletion >= 100 ? 'Profili Düzenle' : 'Profili Tamamla'}
              style={styles.flexButton}
              onPress={goProfile}
            />
            <SecondaryButton label="Fırsat Keşfet" style={styles.flexButton} onPress={goExplore} />
          </>
        )}
      </View>

      <SectionHeader
        title="Son Aktiviteler"
        actionLabel="Tümünü Gör"
        onActionPress={() => setView('activity_list')}
      />
      <View style={styles.card}>
        {activityItems.length === 0 ? (
          <Text style={styles.emptyHint}>Henüz aktivite bulunmuyor.</Text>
        ) : (
          activityItems
            .slice(0, 3)
            .map((item, index, list) => renderActivityRow(item, index, list.length))
        )}
      </View>

      <SectionHeader
        title={isAdvertiserMode ? 'Önerilen Creator’lar' : 'Önerilen Creatorlar'}
        actionLabel="Tümünü Gör"
        onActionPress={() => setView('creator_list')}
      />
      {suggestionItems.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyHint}>Henüz önerilen creator bulunmuyor.</Text>
        </View>
      ) : (
        suggestionItems.slice(0, 3).map((creator) => renderCreatorRow(creator))
      )}
    </>
  );

  const renderAllActivities = () => (
    <>
      {renderSecondaryPageHeader('Tüm Aktiviteler')}
      <View style={styles.sectionCounter}>
        <Text style={styles.sectionCounterText}>{activityItems.length} aktivite kaydı</Text>
      </View>
      <View style={styles.card}>
        {activityItems.length === 0 ? (
          <Text style={styles.emptyHint}>Henüz aktivite bulunmuyor.</Text>
        ) : (
          activityItems.map((item, index, list) => renderActivityRow(item, index, list.length))
        )}
      </View>
      <PrimaryButton
        label={isAdvertiserMode ? 'Yeni Kampanya Oluştur' : 'Keşfete Git'}
        onPress={isAdvertiserMode ? () => setView('campaign_create') : goExplore}
      />
    </>
  );

  const renderAllCreators = () => (
    <>
      {renderSecondaryPageHeader(
        isAdvertiserMode ? 'Tüm Önerilen Creatorlar' : 'Önerilen Creatorlar'
      )}
      <View style={styles.sectionCounter}>
        <Text style={styles.sectionCounterText}>{suggestionItems.length} creator listelendi</Text>
      </View>
      {suggestionItems.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyHint}>Henüz creator önerisi bulunmuyor.</Text>
        </View>
      ) : (
        suggestionItems.map((creator) => renderCreatorRow(creator))
      )}
      <SecondaryButton label="Keşfet Sayfasına Git" onPress={goExplore} />
    </>
  );

  const renderSummaryBreakdown = () => (
    <>
      {renderSecondaryPageHeader('Özet Detayı')}
      <View style={styles.sectionCounter}>
        <Text style={styles.sectionCounterText}>Özet bölümleri: Gelen Teklif, Profil Tamamlama, Aktivite</Text>
      </View>

      <View style={styles.summaryList}>
        {summaryItems.map((item) => (
          <View key={item.key} style={styles.summaryCard}>
            <View style={styles.summaryTopRow}>
              <View style={styles.summaryIconWrap}>
                <MaterialCommunityIcons name={item.icon} size={18} color={colors.primaryDark} />
              </View>
              <View style={styles.summaryMeta}>
                <Text style={styles.summaryTitle}>{item.title}</Text>
                <Text style={styles.summaryValue}>{item.value}</Text>
              </View>
            </View>

            <Text style={styles.summaryHint}>{item.hint}</Text>

            <SecondaryButton
              label={item.actionLabel}
              onPress={() => {
                if (item.key === 'incoming') {
                  goExplore();
                  return;
                }

                if (item.key === 'profile') {
                  goProfile();
                  return;
                }

                setView('activity_list');
              }}
            />
          </View>
        ))}
      </View>
    </>
  );

  const renderCampaignCreate = () => {
    if (!isAdvertiserMode) {
      return (
        <>
          {renderSecondaryPageHeader('Profil Düzenleme')}
          <View style={styles.card}>
            <Text style={styles.formTitle}>Bu alanda profil düzenleme adımlarını tamamlayabilirsin.</Text>
            <Text style={styles.formSubtitle}>
              Profilini güncellemek için profil sekmesine geç ve bilgilerini kaydet.
            </Text>
            <PrimaryButton label="Profili Aç" onPress={goProfile} />
          </View>
        </>
      );
    }

    return (
      <>
        {renderSecondaryPageHeader('Yeni Kampanya')}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Kampanya Oluştur</Text>
          <Text style={styles.formSubtitle}>
            Hızlı aksiyonla kampanya başlat, kaydedince son aktivitelerde otomatik görünür.
          </Text>

          <Text style={styles.inputLabel}>Kampanya Adı</Text>
          <TextInput
            value={campaignDraft.title}
            onChangeText={(text) => updateDraft('title', text)}
            placeholder="Örn. Bahar Lansmanı"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
          />

          <Text style={styles.inputLabel}>Platform</Text>
          <TextInput
            value={campaignDraft.platform}
            onChangeText={(text) => updateDraft('platform', text)}
            placeholder="Instagram, TikTok, YouTube..."
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
          />

          <Text style={styles.inputLabel}>Bütçe (TL)</Text>
          <TextInput
            value={campaignDraft.budget}
            onChangeText={(text) => updateDraft('budget', text)}
            placeholder="Örn. 25000"
            placeholderTextColor={colors.textSecondary}
            keyboardType="numeric"
            style={styles.input}
          />

          <Text style={styles.inputLabel}>Minimum Takipçi</Text>
          <TextInput
            value={campaignDraft.minFollowers}
            onChangeText={(text) => updateDraft('minFollowers', text)}
            placeholder="Örn. 5000"
            placeholderTextColor={colors.textSecondary}
            keyboardType="numeric"
            style={styles.input}
          />

          <Text style={styles.inputLabel}>Kısa Brief</Text>
          <TextInput
            value={campaignDraft.brief}
            onChangeText={(text) => updateDraft('brief', text)}
            placeholder="İş birliği amacı, teslim tarihi, içerik beklentisi..."
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, styles.multilineInput]}
            multiline
            textAlignVertical="top"
          />

          <View style={styles.formActions}>
            <SecondaryButton
              label="Vazgeç"
              style={[styles.flexButton, isCreating && styles.disabledButton]}
              onPress={isCreating ? undefined : () => setView('home')}
            />
            <PrimaryButton
              label="Kaydet"
              style={styles.flexButton}
              onPress={createCampaign}
              loading={isCreating}
              disabled={isCreating}
            />
          </View>
        </View>
      </>
    );
  };

  const isDetailModalVisible = Boolean(selectedActivity || selectedCreator);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {view === 'home' ? renderHome() : null}
        {view === 'summary_breakdown' ? renderSummaryBreakdown() : null}
        {view === 'activity_list' ? renderAllActivities() : null}
        {view === 'creator_list' ? renderAllCreators() : null}
        {view === 'campaign_create' ? renderCampaignCreate() : null}
      </ScrollView>

      {showBottomTabs ? <BottomTabs activeTab="home" onTabPress={onTabPress} /> : null}

      <Modal transparent animationType="slide" visible={isDetailModalVisible} onRequestClose={closeDetailSheet}>
        <View style={styles.sheetWrap}>
          <Pressable style={styles.sheetOverlay} onPress={closeDetailSheet} />
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />

            {selectedActivity ? (
              <>
                <Text style={styles.sheetEyebrow}>Aktivite Detayı</Text>
                <Text style={styles.sheetTitle}>{selectedActivity.title}</Text>
                <Text style={styles.sheetSubtitle}>{selectedActivity.subtitle}</Text>

                <View style={styles.sheetMetaCard}>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Durum</Text>
                    <Text style={styles.sheetMetaValue}>{selectedActivity.status}</Text>
                  </View>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Zaman</Text>
                    <Text style={styles.sheetMetaValue}>{selectedActivity.time}</Text>
                  </View>
                </View>

                <View style={styles.sheetActions}>
                  <SecondaryButton label="Kapat" style={styles.flexButton} onPress={closeDetailSheet} />
                  <PrimaryButton
                    label={selectedActivity.actionLabel}
                    style={styles.flexButton}
                    onPress={() => {
                      const target = selectedActivity.actionTarget ?? 'explore';
                      closeDetailSheet();
                      if (target === 'profile') {
                        goProfile();
                        return;
                      }
                      goExplore();
                    }}
                  />
                </View>
              </>
            ) : null}

            {selectedCreator ? (
              <>
                <Text style={styles.sheetEyebrow}>Creator Detayı</Text>
                <View style={styles.sheetCreatorTop}>
                  <Image source={{ uri: selectedCreator.avatarUrl }} style={styles.sheetCreatorAvatar} />
                  <View style={styles.sheetCreatorMeta}>
                    <Text style={styles.sheetTitle}>{selectedCreator.name}</Text>
                    <Text style={styles.sheetSubtitle}>{selectedCreator.category}</Text>
                  </View>
                </View>

                <View style={styles.sheetMetaCard}>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Takipçi</Text>
                    <Text style={styles.sheetMetaValue}>{selectedCreator.followers}</Text>
                  </View>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Platform</Text>
                    <Text style={styles.sheetMetaValue}>{selectedCreator.platforms}</Text>
                  </View>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Yanıt Süresi</Text>
                    <Text style={styles.sheetMetaValue}>{selectedCreator.responseTime}</Text>
                  </View>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Bütçe Aralığı</Text>
                    <Text style={styles.sheetMetaValue}>{selectedCreator.budget}</Text>
                  </View>
                </View>

                <View style={styles.sheetActions}>
                  <SecondaryButton label="Kapat" style={styles.flexButton} onPress={closeDetailSheet} />
                  <PrimaryButton
                    label={isAdvertiserMode ? 'Creator Keşfet' : 'Keşfete Git'}
                    style={styles.flexButton}
                    onPress={() => {
                      closeDetailSheet();
                      goExplore();
                    }}
                  />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md
  },
  content: {
    paddingBottom: spacing.lg
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm
  },
  brand: {
    color: colors.textPrimary,
    fontSize: typography.h3,
    fontWeight: '800'
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.h2,
    fontWeight: '800'
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: typography.body,
    marginTop: spacing.xs,
    marginBottom: spacing.lg
  },
  completionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
    ...shadow.card
  },
  completionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  completionTitle: {
    color: colors.textPrimary,
    fontSize: typography.body,
    fontWeight: '700'
  },
  completionValue: {
    color: colors.primaryDark,
    fontSize: typography.body,
    fontWeight: '800'
  },
  completionTrack: {
    marginTop: spacing.sm,
    width: '100%',
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.borderSoft,
    overflow: 'hidden'
  },
  completionFill: {
    height: '100%',
    backgroundColor: colors.primary
  },
  completionHint: {
    marginTop: spacing.sm,
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg
  },
  flexButton: {
    flex: 1
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
    ...shadow.card
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm
  },
  activityDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft
  },
  activityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginRight: spacing.sm
  },
  activityMeta: {
    flex: 1,
    marginRight: spacing.sm
  },
  activityTitle: {
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: typography.body
  },
  activitySubtitle: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.caption
  },
  activityRight: {
    alignItems: 'flex-end',
    gap: 2
  },
  activityTime: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  creatorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadow.card
  },
  creatorAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.mintStrong
  },
  creatorMeta: {
    flex: 1
  },
  creatorName: {
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: typography.body
  },
  creatorSub: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.caption
  },
  creatorFollowers: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  creatorRight: {
    alignItems: 'flex-end',
    gap: 8
  },
  secondaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 90
  },
  backText: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: '700'
  },
  secondaryTitle: {
    color: colors.textPrimary,
    fontSize: typography.h3,
    fontWeight: '800'
  },
  secondaryHeaderSpacer: {
    width: 90
  },
  sectionCounter: {
    marginBottom: spacing.sm
  },
  sectionCounterText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  summaryList: {
    gap: spacing.sm,
    marginBottom: spacing.lg
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadow.card
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  summaryIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center'
  },
  summaryMeta: {
    flex: 1
  },
  summaryTitle: {
    color: colors.textPrimary,
    fontSize: typography.body,
    fontWeight: '700'
  },
  summaryValue: {
    marginTop: 2,
    color: colors.primaryDark,
    fontSize: typography.h3,
    fontWeight: '800'
  },
  summaryHint: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    lineHeight: 17
  },
  emptyHint: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    lineHeight: 18
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadow.card
  },
  formTitle: {
    color: colors.textPrimary,
    fontSize: typography.h3,
    fontWeight: '800'
  },
  formSubtitle: {
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    color: colors.textSecondary,
    fontSize: typography.caption
  },
  inputLabel: {
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: '700'
  },
  input: {
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: spacing.sm,
    color: colors.textPrimary,
    fontSize: typography.body
  },
  multilineInput: {
    minHeight: 96,
    paddingTop: spacing.sm
  },
  formActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md
  },
  disabledButton: {
    opacity: 0.65
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  sheetOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 60, 49, 0.3)'
  },
  sheetCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    minHeight: '52%'
  },
  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.md
  },
  sheetEyebrow: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '700',
    marginBottom: spacing.xs
  },
  sheetTitle: {
    color: colors.textPrimary,
    fontSize: typography.h3,
    fontWeight: '800'
  },
  sheetSubtitle: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.body
  },
  sheetMetaCard: {
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs
  },
  sheetMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md
  },
  sheetMetaLabel: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '700'
  },
  sheetMetaValue: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: '700',
    flex: 1,
    textAlign: 'right'
  },
  sheetActions: {
    marginTop: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm
  },
  sheetCreatorTop: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  sheetCreatorAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.mintStrong
  },
  sheetCreatorMeta: {
    flex: 1
  }
});
