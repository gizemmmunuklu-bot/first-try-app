import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { BottomTabs } from '../../components/ui/BottomTabs';
import { CreatorCard, CreatorItem } from '../../components/ui/CreatorCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { FilterChip } from '../../components/ui/FilterChip';
import { SearchBar } from '../../components/ui/SearchBar';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { AppTabKey, colors, radius, shadow, spacing, typography } from '../../theme/reklamTheme';
import { creators, exploreHighlights } from './mockData';

const platformFilters = ['Tümü', 'Instagram', 'TikTok', 'YouTube', 'Twitch'] as const;
const listFilters = [
  { key: 'all', label: 'Tüm Creator’lar' },
  { key: 'favorites', label: 'Favorilerim' }
] as const;

const sortOptions = [
  { key: 'smart', label: 'Akıllı Sıralama' },
  { key: 'response_fast', label: 'En Hızlı Yanıt' },
  { key: 'followers_high', label: 'Takipçi (Yüksek)' },
  { key: 'budget_low', label: 'Bütçe (Düşük)' },
  { key: 'budget_high', label: 'Bütçe (Yüksek)' }
] as const;

type ExploreRole = 'advertiser' | 'influencer';
type ExploreView = 'feed' | 'highlights_all';

function parseFollowerValue(value: string) {
  const matches = value.match(/(\d+[.,]?\d*)\s*([KkMm]?)/g) ?? [];
  if (matches.length === 0) {
    return 0;
  }

  const toNumber = (part: string) => {
    const normalized = part.replace(',', '.');
    const number = Number.parseFloat(normalized.replace(/[^0-9.]/g, '')) || 0;
    if (/[Mm]/.test(part)) {
      return number * 1_000_000;
    }
    if (/[Kk]/.test(part)) {
      return number * 1_000;
    }
    return number;
  };

  return Math.max(...matches.map(toNumber));
}

function parseBudgetValue(value: string, mode: 'min' | 'max') {
  const numbers = value.match(/\d{1,3}(?:\.\d{3})*(?:,\d+)?|\d+/g) ?? [];
  if (numbers.length === 0) {
    return 0;
  }

  const parsed = numbers.map((item) => Number.parseFloat(item.replace(/\./g, '').replace(',', '.')));
  return mode === 'min' ? Math.min(...parsed) : Math.max(...parsed);
}

function parseResponseTimeToMinutes(value: string) {
  const numeric = Number.parseInt(value.replace(/[^0-9]/g, ''), 10) || 0;
  if (value.includes('gün')) {
    return numeric * 24 * 60;
  }
  if (value.includes('saat')) {
    return numeric * 60;
  }
  if (value.includes('dk')) {
    return numeric;
  }
  return numeric;
}

type ExploreScreenProps = {
  showBottomTabs?: boolean;
  onTabPress?: (tab: AppTabKey) => void;
  role?: ExploreRole;
};

export function ExploreScreen({ showBottomTabs = true, onTabPress, role = 'advertiser' }: ExploreScreenProps) {
  const [view, setView] = useState<ExploreView>('feed');
  const [search, setSearch] = useState('');
  const [creatorItems, setCreatorItems] = useState(creators);
  const [selectedPlatform, setSelectedPlatform] = useState<(typeof platformFilters)[number]>('Tümü');
  const [selectedListFilter, setSelectedListFilter] = useState<(typeof listFilters)[number]['key']>('all');
  const [selectedSort, setSelectedSort] = useState<(typeof sortOptions)[number]['key']>('smart');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [selectedHighlightId, setSelectedHighlightId] = useState<string | null>(null);
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null);

  const favoritesCount = useMemo(
    () => creatorItems.filter((item) => Boolean(item.favorite)).length,
    [creatorItems]
  );

  const selectedSortLabel =
    sortOptions.find((option) => option.key === selectedSort)?.label ?? 'Akıllı Sıralama';

  const selectedHighlight = useMemo(
    () => exploreHighlights.find((item) => item.id === selectedHighlightId) ?? null,
    [selectedHighlightId]
  );

  const selectedCreator = useMemo(
    () => creatorItems.find((item) => item.id === selectedCreatorId) ?? null,
    [creatorItems, selectedCreatorId]
  );

  const filteredCreators = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    const filtered = creatorItems.filter((creator) => {
      const platformMatch =
        selectedPlatform === 'Tümü' || creator.platforms.some((item) => item === selectedPlatform);
      const listFilterMatch = selectedListFilter === 'all' || Boolean(creator.favorite);
      const searchMatch =
        normalizedSearch.length === 0 ||
        creator.name.toLowerCase().includes(normalizedSearch) ||
        creator.category.toLowerCase().includes(normalizedSearch) ||
        creator.platforms.join(' ').toLowerCase().includes(normalizedSearch);

      return platformMatch && listFilterMatch && searchMatch;
    });

    const sorted = [...filtered];

    sorted.sort((a, b) => {
      if (selectedSort === 'response_fast') {
        return parseResponseTimeToMinutes(a.responseTime) - parseResponseTimeToMinutes(b.responseTime);
      }

      if (selectedSort === 'followers_high') {
        return parseFollowerValue(b.followers) - parseFollowerValue(a.followers);
      }

      if (selectedSort === 'budget_low') {
        return parseBudgetValue(a.budget, 'min') - parseBudgetValue(b.budget, 'min');
      }

      if (selectedSort === 'budget_high') {
        return parseBudgetValue(b.budget, 'max') - parseBudgetValue(a.budget, 'max');
      }

      const smartScore = (item: CreatorItem) => {
        const followersScore = parseFollowerValue(item.followers) / 10000;
        const responseScore = Math.max(0, 100 - parseResponseTimeToMinutes(item.responseTime) / 15);
        const verifyScore = item.verified ? 30 : 0;
        const favoriteScore = item.favorite ? 20 : 0;
        return followersScore + responseScore + verifyScore + favoriteScore;
      };

      return smartScore(b) - smartScore(a);
    });

    return sorted;
  }, [creatorItems, search, selectedListFilter, selectedPlatform, selectedSort]);

  const handleToggleFavorite = (id: string) => {
    setCreatorItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, favorite: !item.favorite } : item))
    );
  };

  const closeDetailSheet = () => {
    setSelectedHighlightId(null);
    setSelectedCreatorId(null);
  };

  const openCreatorDetail = (id: string) => {
    setSelectedHighlightId(null);
    setSelectedCreatorId(id);
  };

  const openHighlightDetail = (id: string) => {
    setSelectedCreatorId(null);
    setSelectedHighlightId(id);
  };

  const handleSendOffer = (id: string) => {
    openCreatorDetail(id);
  };

  const handleQuickFilterPress = () => {
    setSelectedListFilter((prev) => (prev === 'all' ? 'favorites' : 'all'));
  };

  const renderHighlightCard = (item: (typeof exploreHighlights)[number]) => (
    <Pressable key={item.id} style={styles.highlightCard} onPress={() => openHighlightDetail(item.id)}>
      <View style={styles.highlightHead}>
        <View style={styles.highlightAvatar} />
        <View style={styles.highlightMeta}>
          <Text style={styles.highlightName}>{item.name}</Text>
          <Text style={styles.highlightDetail}>{item.detail}</Text>
        </View>
        <Text style={styles.highlightTime}>{item.time}</Text>
      </View>
      <Text style={styles.highlightPrice}>{item.price}</Text>
    </Pressable>
  );

  const renderFeed = () => (
    <>
      <Text style={styles.brand}>reklamMatch</Text>
      <Text style={styles.title}>{role === 'advertiser' ? 'Creator Keşfet' : 'İş Birliği Keşfet'}</Text>
      <Text style={styles.subtitle}>
        {role === 'advertiser'
          ? 'Markana uygun creator’ları bulun'
          : 'Fırsatları incele, profiline uygun creator ağını takip et'}
      </Text>

      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="İsim, kategori veya platform ara"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {platformFilters.map((item) => (
          <FilterChip
            key={item}
            label={item}
            selected={selectedPlatform === item}
            onPress={() => setSelectedPlatform(item)}
          />
        ))}
      </ScrollView>

      <View style={styles.segmentWrap}>
        {listFilters.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => setSelectedListFilter(item.key)}
            style={[
              styles.segmentButton,
              selectedListFilter === item.key && styles.segmentButtonActive
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                selectedListFilter === item.key && styles.segmentTextActive
              ]}
            >
              {item.key === 'favorites' ? `${item.label} (${favoritesCount})` : item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.infoRow}>
        <Text style={styles.foundText}>{filteredCreators.length} creator bulundu</Text>
        <View style={styles.sortWrap}>
          <Pressable onPress={() => setIsSortOpen((prev) => !prev)} style={styles.sortPill}>
            <Text style={styles.sortText}>{selectedSortLabel}</Text>
            <MaterialCommunityIcons
              name={isSortOpen ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={colors.textSecondary}
            />
          </Pressable>
          {isSortOpen ? (
            <View style={styles.sortMenu}>
              {sortOptions.map((option) => (
                <Pressable
                  key={option.key}
                  onPress={() => {
                    setSelectedSort(option.key);
                    setIsSortOpen(false);
                  }}
                  style={[
                    styles.sortMenuItem,
                    selectedSort === option.key && styles.sortMenuItemActive
                  ]}
                >
                  <Text
                    style={[
                      styles.sortMenuText,
                      selectedSort === option.key && styles.sortMenuTextActive
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </View>

      <SectionHeader
        title="Son Aktiviteler"
        actionLabel="Tümünü Gör"
        onActionPress={() => setView('highlights_all')}
      />
      {exploreHighlights.slice(0, 3).map((item) => renderHighlightCard(item))}

      <SectionHeader title="Creator Listesi" />
      {filteredCreators.length === 0 ? (
        <EmptyState
          title={
            selectedListFilter === 'favorites'
              ? 'Henüz favori creator yok'
              : 'Filtreye uygun creator bulunamadı'
          }
          description={
            selectedListFilter === 'favorites'
              ? 'Creator kartındaki kalp ikonuna dokunarak favori listenini oluşturabilirsin.'
              : 'Arama veya filtre kriterlerini değiştirerek tekrar deneyebilirsin.'
          }
        />
      ) : (
        filteredCreators.map((creator) => (
          <CreatorCard
            key={creator.id}
            creator={creator}
            onToggleFavorite={handleToggleFavorite}
            onViewProfile={openCreatorDetail}
            onSendOffer={handleSendOffer}
          />
        ))
      )}
    </>
  );

  const renderAllHighlights = () => (
    <>
      <View style={styles.secondaryHeader}>
        <Pressable style={styles.backButton} onPress={() => setView('feed')}>
          <MaterialCommunityIcons name="chevron-left" size={20} color={colors.textPrimary} />
          <Text style={styles.backText}>Keşfet</Text>
        </Pressable>
        <Text style={styles.secondaryTitle}>Tüm Aktiviteler</Text>
        <View style={styles.secondarySpacer} />
      </View>

      <Text style={styles.foundText}>{exploreHighlights.length} aktivite listelendi</Text>
      <View style={styles.allHighlightsWrap}>
        {exploreHighlights.map((item) => renderHighlightCard(item))}
      </View>
      <SecondaryButton label="Creator Listesine Dön" onPress={() => setView('feed')} />
    </>
  );

  const isDetailModalVisible = Boolean(selectedHighlight || selectedCreator);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {view === 'feed' ? renderFeed() : null}
        {view === 'highlights_all' ? renderAllHighlights() : null}
      </ScrollView>

      <Pressable style={styles.floatingButton} onPress={handleQuickFilterPress}>
        <MaterialCommunityIcons name="filter-variant" size={16} color={colors.surface} />
        <Text style={styles.floatingText}>{selectedListFilter === 'all' ? 'Favoriler' : 'Tümü'}</Text>
      </Pressable>

      {showBottomTabs ? <BottomTabs activeTab="explore" onTabPress={onTabPress} /> : null}

      <Modal transparent animationType="slide" visible={isDetailModalVisible} onRequestClose={closeDetailSheet}>
        <View style={styles.sheetWrap}>
          <Pressable style={styles.sheetOverlay} onPress={closeDetailSheet} />
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />

            {selectedHighlight ? (
              <>
                <Text style={styles.sheetEyebrow}>Aktivite Detayı</Text>
                <Text style={styles.sheetTitle}>{selectedHighlight.name}</Text>
                <Text style={styles.sheetSubtitle}>{selectedHighlight.detail}</Text>

                <View style={styles.sheetMetaCard}>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Bütçe</Text>
                    <Text style={styles.sheetMetaValue}>{selectedHighlight.price}</Text>
                  </View>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Zaman</Text>
                    <Text style={styles.sheetMetaValue}>{selectedHighlight.time}</Text>
                  </View>
                </View>

                <View style={styles.sheetActions}>
                  <SecondaryButton label="Kapat" style={styles.flexButton} onPress={closeDetailSheet} />
                  <SecondaryButton
                    label="Tüm Aktiviteler"
                    style={styles.flexButton}
                    onPress={() => {
                      closeDetailSheet();
                      setView('highlights_all');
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
                    <Text style={styles.sheetMetaLabel}>Platform</Text>
                    <Text style={styles.sheetMetaValue}>{selectedCreator.platforms.join(', ')}</Text>
                  </View>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Takipçi</Text>
                    <Text style={styles.sheetMetaValue}>{selectedCreator.followers}</Text>
                  </View>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Yanıt Süresi</Text>
                    <Text style={styles.sheetMetaValue}>{selectedCreator.responseTime}</Text>
                  </View>
                  <View style={styles.sheetMetaRow}>
                    <Text style={styles.sheetMetaLabel}>Bütçe</Text>
                    <Text style={styles.sheetMetaValue}>{selectedCreator.budget}</Text>
                  </View>
                </View>

                <View style={styles.sheetActions}>
                  <SecondaryButton label="Kapat" style={styles.flexButton} onPress={closeDetailSheet} />
                  <SecondaryButton
                    label={role === 'advertiser' ? 'Teklif Hazırla' : 'İletişime Geç'}
                    style={styles.flexButton}
                    onPress={() => {
                      closeDetailSheet();
                      Alert.alert(
                        'İşlem başlatıldı',
                        role === 'advertiser'
                          ? `${selectedCreator.name} için teklif taslağı oluşturabilirsin.`
                          : `${selectedCreator.name} ile iş birliği konuşmasını keşfetten sürdürebilirsin.`
                      );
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
    paddingBottom: 90
  },
  brand: {
    color: colors.textPrimary,
    fontSize: typography.h3,
    fontWeight: '800'
  },
  title: {
    marginTop: spacing.sm,
    color: colors.textPrimary,
    fontSize: typography.h2,
    fontWeight: '800'
  },
  subtitle: {
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    color: colors.textSecondary,
    fontSize: typography.body
  },
  filterRow: {
    gap: spacing.xs,
    paddingVertical: spacing.md,
    paddingRight: spacing.sm
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#E9F1ED',
    borderRadius: radius.md,
    padding: 4,
    marginBottom: spacing.md
  },
  segmentButton: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center'
  },
  segmentButtonActive: {
    backgroundColor: colors.textPrimary
  },
  segmentText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '700'
  },
  segmentTextActive: {
    color: colors.surface
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    zIndex: 5
  },
  foundText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7
  },
  sortText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  sortWrap: {
    position: 'relative'
  },
  sortMenu: {
    position: 'absolute',
    top: 36,
    right: 0,
    width: 170,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 4,
    ...shadow.card
  },
  sortMenuItem: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm
  },
  sortMenuItemActive: {
    backgroundColor: colors.mint
  },
  sortMenuText: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  sortMenuTextActive: {
    color: colors.primaryDark,
    fontWeight: '700'
  },
  highlightCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadow.card
  },
  highlightHead: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  highlightAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mintStrong,
    marginRight: spacing.sm
  },
  highlightMeta: {
    flex: 1
  },
  highlightName: {
    color: colors.textPrimary,
    fontSize: typography.body,
    fontWeight: '700'
  },
  highlightDetail: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    marginTop: 2
  },
  highlightTime: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  highlightPrice: {
    marginTop: spacing.xs,
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: '700'
  },
  allHighlightsWrap: {
    marginTop: spacing.sm,
    marginBottom: spacing.md
  },
  floatingButton: {
    position: 'absolute',
    right: spacing.lg,
    bottom: 82,
    flexDirection: 'row',
    gap: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.textPrimary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...shadow.card
  },
  floatingText: {
    color: colors.surface,
    fontSize: typography.caption,
    fontWeight: '700'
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
    minWidth: 80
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
  secondarySpacer: {
    width: 80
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
  },
  flexButton: {
    flex: 1
  }
});
