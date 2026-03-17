import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Alert,
  FlatList,
  Image,
  Linking,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from 'react-native';
import { BottomTabs } from '../../components/ui/BottomTabs';
import { AppTabKey, colors, radius, shadow, spacing, typography } from '../../theme/reklamTheme';

type SwipeRole = 'advertiser' | 'influencer';
type SwipeMode = 'feed' | 'favorites';

export type SwipeFeedItem = {
  id: string;
  title: string;
  description: string;
  mediaType: 'photo' | 'video';
  mediaUrl?: string | null;
  authorName: string;
  authorSecondaryInfo?: string;
  authorAvatarUrl?: string;
  createdAt?: string | null;
};

type SwipeScreenProps = {
  showBottomTabs?: boolean;
  onTabPress?: (tab: AppTabKey) => void;
  role?: SwipeRole;
  items?: SwipeFeedItem[];
  useFallbackItems?: boolean;
  favoriteIds?: string[];
  onFavoriteAdd?: (item: SwipeFeedItem) => void | Promise<void>;
  onFavoriteRemove?: (itemId: string) => void | Promise<void>;
  isLoading?: boolean;
  onRefresh?: () => void;
};

const advertiserFallbackTemplates: Omit<SwipeFeedItem, 'id' | 'mediaUrl'>[] = [
  {
    title: 'Teknoloji Creator Demo Reels',
    description:
      'Creator örnek teknoloji anlatımı. Ürün tanıtım dili, kurgu ritmi ve etkileşim stili hızlıca incelenebilir.',
    mediaType: 'video',
    authorName: 'Arda Tech',
    authorSecondaryInfo: 'YouTube • 120K takipçi'
  },
  {
    title: 'Lifestyle Ürün Yerleşim Örneği',
    description:
      'Günlük yaşam içinde doğal ürün yerleşimi. Marka tonu bozulmadan içerik akışına entegre edilmiş fotoğraf seti.',
    mediaType: 'photo',
    authorName: 'Lina Daily',
    authorSecondaryInfo: 'Instagram • 86K takipçi'
  },
  {
    title: 'Oyun Kategorisi Sponsor İçerik',
    description:
      'Canlı yayın kesitinden derlenen sponsorlu içerik örneği. Topluluk etkileşimi ve yorum kalitesi yüksek.',
    mediaType: 'video',
    authorName: 'Bora Plays',
    authorSecondaryInfo: 'Twitch • 94K takipçi'
  },
  {
    title: 'Fitness Ürün Foto Konsepti',
    description:
      'Spor ekipmanlarının doğal kullanım anlarında çekilmiş carousel örnekleri. Ürün konumlandırması güçlü.',
    mediaType: 'photo',
    authorName: 'Sena Fit',
    authorSecondaryInfo: 'Instagram • 63K takipçi'
  },
  {
    title: 'Anne-Bebek İçerik Formatı',
    description:
      'Aile odaklı içerik modelinde marka mesajı nasıl verilir sorusuna örnek video akışı.',
    mediaType: 'video',
    authorName: 'Merve Momlife',
    authorSecondaryInfo: 'TikTok • 71K takipçi'
  },
  {
    title: 'Kafe & Lezzet Foto Serisi',
    description:
      'Yerel marka tanıtımı için kullanılabilecek yemek/fotoğraf dili. Atmosfer ve renk dengesi korunmuş.',
    mediaType: 'photo',
    authorName: 'Gurme Can',
    authorSecondaryInfo: 'Instagram • 48K takipçi'
  },
  {
    title: 'Kozmetik Reels Akışı',
    description:
      'Kısa formatta ürün önce/sonra anlatımı. CTA yerleşimi ve takipçi geri dönüşleri dengeli.',
    mediaType: 'video',
    authorName: 'Duru Beauty',
    authorSecondaryInfo: 'Instagram • 110K takipçi'
  },
  {
    title: 'Seyahat Ürünü Konsept Görseller',
    description:
      'Outdoor kullanım senaryolarıyla çekilmiş ürün görselleri. Markanın premium algısını destekliyor.',
    mediaType: 'photo',
    authorName: 'Route by Alp',
    authorSecondaryInfo: 'YouTube • 52K takipçi'
  },
  {
    title: 'Eğitim İçeriği Sponsor Modeli',
    description:
      'Bilgilendirici içerikte sponsorlu anlatımın örnek yapısı. İzlenme süresi yüksek segmentten.',
    mediaType: 'video',
    authorName: 'Nehir Academy',
    authorSecondaryInfo: 'YouTube • 88K takipçi'
  },
  {
    title: 'Moda Kombin Ürün Yerleşimi',
    description:
      'Günlük kombinlerde ürünün doğal şekilde işlendiği foto seti. Organik görünüm korunmuş.',
    mediaType: 'photo',
    authorName: 'Ceren Style',
    authorSecondaryInfo: 'Instagram • 77K takipçi'
  }
];

const influencerFallbackTemplates: Omit<SwipeFeedItem, 'id' | 'mediaUrl'>[] = [
  {
    title: 'Marka Brief Örneği: Cilt Bakım Serisi',
    description:
      'Markanın hedef kitlesi, ürün faydası ve istenen içerik formatı net şekilde özetlenmiş kısa kampanya videosu.',
    mediaType: 'video',
    authorName: 'Nova Beauty',
    authorSecondaryInfo: 'Kozmetik marka kampanyası'
  },
  {
    title: 'Yeni Ürün Lansman Görsel Seti',
    description:
      'Lansman döneminde kullanılacak ürün görselleri, mesaj tonu ve kreatif örnekleri tek kartta gösteriliyor.',
    mediaType: 'photo',
    authorName: 'Peak Nutrition',
    authorSecondaryInfo: 'Sağlık & Beslenme'
  },
  {
    title: 'Teknoloji Aksesuar Brief Videosu',
    description:
      'Yeni cihaz aksesuarlarının öne çıkması için marka tarafından hazırlanan içerik brief özeti.',
    mediaType: 'video',
    authorName: 'Volt Mobile',
    authorSecondaryInfo: 'Teknoloji markası'
  },
  {
    title: 'Moda Sezonu Lookbook',
    description:
      'Markanın yeni sezon parçalarını gösteren lookbook görselleri. İletişim tonu genç hedef kitle odaklı.',
    mediaType: 'photo',
    authorName: 'Nora Fashion',
    authorSecondaryInfo: 'Moda & Stil'
  },
  {
    title: 'Uygulama Tanıtım UGC Briefi',
    description:
      'Mobil uygulama indirme kampanyası için UGC tarzında istenen video kurgusunun marka açıklaması.',
    mediaType: 'video',
    authorName: 'Flowly App',
    authorSecondaryInfo: 'Dijital ürün kampanyası'
  },
  {
    title: 'Kahve Markası Ürün Çekimleri',
    description:
      'Masaüstü çekim seti ve ürün kullanım sahneleri. Reels ve story için önerilen görseller.',
    mediaType: 'photo',
    authorName: 'Roast Lab',
    authorSecondaryInfo: 'Yiyecek & İçecek'
  },
  {
    title: 'Spor Giyim Kampanya Teaseri',
    description:
      'Lansman öncesi teaser videosu. İstenen ses tonu, kurgu hızı ve hashtag önerileri ekli.',
    mediaType: 'video',
    authorName: 'Move Active',
    authorSecondaryInfo: 'Spor giyim markası'
  },
  {
    title: 'Ev Dekor Ürün Vitrini',
    description:
      'Dekoratif ürünlerin atmosfer fotoğrafları. Marka renk kimliğiyle uyumlu storyboard örnekleri.',
    mediaType: 'photo',
    authorName: 'Luna Home',
    authorSecondaryInfo: 'Ev & Yaşam'
  },
  {
    title: 'Finans Uygulaması Eğitim Klibi',
    description:
      'Kısa eğitim videosu formatında hazırlanmış kampanya briefi. Güven ve sade anlatım odaklı.',
    mediaType: 'video',
    authorName: 'ParaPlan',
    authorSecondaryInfo: 'Fintech'
  },
  {
    title: 'Kişisel Bakım Ürün Moodboard',
    description:
      'İçerik üreticiler için çekim ilhamı veren moodboard ve ürün odaklı fotoğraf planları.',
    mediaType: 'photo',
    authorName: 'Glow Skin',
    authorSecondaryInfo: 'Kişisel bakım markası'
  }
];

const advertiserFallbackItems: SwipeFeedItem[] = advertiserFallbackTemplates.map((item, index) => ({
  id: `adv-fallback-${index + 1}`,
  ...item,
  mediaUrl: null
}));

const influencerFallbackItems: SwipeFeedItem[] = influencerFallbackTemplates.map((item, index) => ({
  id: `inf-fallback-${index + 1}`,
  ...item,
  mediaUrl: null
}));

function formatDate(value?: string | null) {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleDateString('tr-TR');
}

export function SwipeScreen({
  showBottomTabs = true,
  onTabPress,
  role = 'advertiser',
  items,
  useFallbackItems = true,
  favoriteIds: externalFavoriteIds,
  onFavoriteAdd,
  onFavoriteRemove,
  isLoading = false,
  onRefresh
}: SwipeScreenProps) {
  const dimensions = useWindowDimensions();
  const listRef = useRef<FlatList<SwipeFeedItem>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [mode, setMode] = useState<SwipeMode>('feed');
  const [localFavoriteIds, setLocalFavoriteIds] = useState<string[]>([]);
  const [isHorizontalSwiping, setIsHorizontalSwiping] = useState(false);
  const swipeX = useRef(new Animated.Value(0)).current;
  const swipeThreshold = Math.max(58, dimensions.width * 0.15);
  const swipeVelocityThreshold = 0.32;
  const cardHeight = Math.max(420, dimensions.height - 360);

  const feedItems = useMemo(() => {
    const fallbackItems = role === 'advertiser' ? advertiserFallbackItems : influencerFallbackItems;
    const normalizedItems = Array.isArray(items) ? items : [];

    if (!useFallbackItems) {
      return normalizedItems;
    }

    const baseItems = normalizedItems.length > 0 ? normalizedItems : fallbackItems;
    if (baseItems.length >= 10) {
      return baseItems;
    }

    const usedIds = new Set(baseItems.map((item) => item.id));
    const fillers = fallbackItems
      .filter((item) => !usedIds.has(item.id))
      .slice(0, 10 - baseItems.length);

    return [...baseItems, ...fillers];
  }, [items, role, useFallbackItems]);
  const favoriteIds = useMemo(
    () => (Array.isArray(externalFavoriteIds) ? externalFavoriteIds : localFavoriteIds),
    [externalFavoriteIds, localFavoriteIds]
  );
  const displayedItems = useMemo(() => {
    if (mode === 'favorites') {
      return feedItems.filter((item) => favoriteIds.includes(item.id));
    }

    return feedItems;
  }, [favoriteIds, feedItems, mode]);

  const addFavorite = useCallback(
    async (item: SwipeFeedItem) => {
      if (!Array.isArray(externalFavoriteIds)) {
        setLocalFavoriteIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
      }
      if (onFavoriteAdd) {
        await onFavoriteAdd(item);
      }
    },
    [externalFavoriteIds, onFavoriteAdd]
  );

  const removeFavorite = useCallback(
    async (itemId: string) => {
      if (!Array.isArray(externalFavoriteIds)) {
        setLocalFavoriteIds((prev) => prev.filter((id) => id !== itemId));
      }
      if (onFavoriteRemove) {
        await onFavoriteRemove(itemId);
      }
    },
    [externalFavoriteIds, onFavoriteRemove]
  );

  useEffect(() => {
    swipeX.setValue(0);
    setActiveIndex(0);
    if (displayedItems.length > 0) {
      setTimeout(() => {
        listRef.current?.scrollToIndex({ index: 0, animated: false });
      }, 0);
    }
  }, [displayedItems.length, mode, swipeX]);

  useEffect(() => {
    if (displayedItems.length === 0) {
      setActiveIndex(0);
      return;
    }

    if (activeIndex > displayedItems.length - 1) {
      setActiveIndex(displayedItems.length - 1);
    }
  }, [activeIndex, displayedItems.length]);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 65 }).current;
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: { index: number | null }[] }) => {
      const nextIndex = viewableItems[0]?.index;
      if (typeof nextIndex === 'number') {
        setActiveIndex(nextIndex);
      }
    }
  ).current;

  const moveCard = useCallback(
    (offset: number) => {
      if (displayedItems.length === 0) {
        return;
      }

      const nextIndex = Math.min(Math.max(activeIndex + offset, 0), displayedItems.length - 1);
      listRef.current?.scrollToIndex({ index: nextIndex, animated: true });
      setActiveIndex(nextIndex);
    },
    [activeIndex, displayedItems.length]
  );

  const runCardSwipe = useCallback(
    (direction: 'left' | 'right') => {
      const currentItem = displayedItems[activeIndex];
      if (!currentItem) {
        setIsHorizontalSwiping(false);
        return;
      }

      const toValue = direction === 'right' ? dimensions.width : -dimensions.width;
      Animated.timing(swipeX, {
        toValue,
        duration: 150,
        useNativeDriver: true
      }).start(() => {
        if (direction === 'right') {
          void addFavorite(currentItem);
        } else if (mode === 'favorites') {
          void removeFavorite(currentItem.id);
        }
        swipeX.setValue(0);
        setIsHorizontalSwiping(false);

        if (direction === 'left' && mode === 'favorites') {
          return;
        }

        moveCard(1);
      });
    },
    [activeIndex, addFavorite, dimensions.width, displayedItems, mode, moveCard, removeFavorite, swipeX]
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, gestureState) =>
          Math.abs(gestureState.dx) > 4 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 0.8,
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.abs(gestureState.dx) > 4 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 0.8,
        onPanResponderGrant: () => {
          setIsHorizontalSwiping(true);
        },
        onPanResponderMove: (_, gestureState) => {
          swipeX.setValue(gestureState.dx * 0.95);
        },
        onPanResponderRelease: (_, gestureState) => {
          if (
            gestureState.dx >= swipeThreshold ||
            gestureState.vx >= swipeVelocityThreshold
          ) {
            runCardSwipe('right');
            return;
          }

          if (
            gestureState.dx <= -swipeThreshold ||
            gestureState.vx <= -swipeVelocityThreshold
          ) {
            runCardSwipe('left');
            return;
          }

          setIsHorizontalSwiping(false);
          Animated.spring(swipeX, {
            toValue: 0,
            useNativeDriver: true,
            speed: 22,
            bounciness: 6
          }).start();
        },
        onPanResponderTerminate: () => {
          setIsHorizontalSwiping(false);
          Animated.spring(swipeX, {
            toValue: 0,
            useNativeDriver: true,
            speed: 22,
            bounciness: 6
          }).start();
        }
      }),
    [runCardSwipe, swipeThreshold, swipeVelocityThreshold, swipeX]
  );

  const openMedia = async (item: SwipeFeedItem) => {
    if (!item.mediaUrl) {
      Alert.alert('Medya hazırlığı', 'Bu içerik için henüz dış bağlantı eklenmemiş.');
      return;
    }

    const canOpen = await Linking.canOpenURL(item.mediaUrl);
    if (!canOpen) {
      Alert.alert('Bağlantı açılamadı', 'Medya bağlantısı şu an açılamıyor.');
      return;
    }

    await Linking.openURL(item.mediaUrl);
  };

  const renderCard = ({ item, index }: { item: SwipeFeedItem; index: number }) => {
    const authorInitial = encodeURIComponent(item.authorName || 'Kullanıcı');
    const avatarSource =
      item.authorAvatarUrl ||
      `https://ui-avatars.com/api/?name=${authorInitial}&background=E7F7ED&color=1F3A2F&size=180`;
    const dateText = formatDate(item.createdAt);
    const isActiveCard = index === activeIndex;
    const animatedCardStyle = isActiveCard
      ? ({
          transform: [
            { translateX: swipeX },
            {
              rotate: swipeX.interpolate({
                inputRange: [-dimensions.width, 0, dimensions.width],
                outputRange: ['-7deg', '0deg', '7deg']
              })
            }
          ]
        } as any)
      : undefined;

    return (
      <View style={[styles.cardWrap, { height: cardHeight }]}>
        <Animated.View
          style={[styles.mediaCard, animatedCardStyle]}
          {...(isActiveCard ? panResponder.panHandlers : {})}
        >
          {item.mediaType === 'photo' && item.mediaUrl ? (
            <Image source={{ uri: item.mediaUrl }} style={styles.media} resizeMode="cover" />
          ) : (
            <View style={styles.mediaFallback}>
              <MaterialCommunityIcons
                name={item.mediaType === 'video' ? 'play-circle-outline' : 'image-outline'}
                size={52}
                color="#E5F3EB"
              />
              <Text style={styles.mediaFallbackText}>
                {item.mediaType === 'video' ? 'Video Önizleme' : 'Görsel Önizleme'}
              </Text>
            </View>
          )}

          <View style={styles.overlay}>
            <View style={styles.overlayTopRow}>
              <View style={styles.rolePill}>
                <Text style={styles.rolePillText}>
                  {role === 'advertiser' ? 'Creator Vitrini' : 'Marka Vitrini'}
                </Text>
              </View>
              <Text style={styles.counterText}>
                {activeIndex + 1}/{displayedItems.length}
              </Text>
            </View>

            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardDescription} numberOfLines={3}>
              {item.description}
            </Text>
            <Text style={styles.swipeHintText}>
              {mode === 'favorites'
                ? 'Sağa kaydır: favoride tut • Sola kaydır: favoriden çıkar'
                : 'Sola kaydır: geç • Sağa kaydır: favorilere ekle'}
            </Text>

            <View style={styles.authorRow}>
              <Image source={{ uri: avatarSource }} style={styles.authorAvatar} />
              <View style={styles.authorMeta}>
                <Text style={styles.authorName}>{item.authorName}</Text>
                <Text style={styles.authorSub}>
                  {item.authorSecondaryInfo || 'İş birliği içeriği'}
                  {dateText ? ` • ${dateText}` : ''}
                </Text>
              </View>
            </View>

            <View style={styles.actionsRow}>
              <Pressable style={styles.passButton} onPress={() => runCardSwipe('left')}>
                <Text style={styles.passButtonText}>Geç</Text>
              </Pressable>
              <Pressable style={styles.favoriteButton} onPress={() => runCardSwipe('right')}>
                <Text style={styles.favoriteButtonText}>Favori</Text>
              </Pressable>
              <Pressable style={styles.inspectButton} onPress={() => openMedia(item)}>
                <Text style={styles.inspectButtonText}>
                  {item.mediaType === 'video' ? 'Videoyu Aç' : 'Detayı Gör'}
                </Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.brand}>reklamMatch</Text>
          <Text style={styles.title}>Kaydır Akışı</Text>
          <Text style={styles.subtitle}>
            {role === 'advertiser'
              ? 'Creator video/foto içeriklerini hızla kaydır, sana uyanları seç.'
              : 'Marka ürün ve kampanya içeriklerini hızlıca incele.'}
          </Text>
        </View>
        <Pressable style={styles.refreshButton} onPress={onRefresh}>
          <MaterialCommunityIcons name="refresh" size={18} color={colors.textPrimary} />
        </Pressable>
      </View>

      <View style={styles.modeRow}>
        <Pressable
          style={[styles.modeButton, mode === 'feed' && styles.modeButtonActive]}
          onPress={() => setMode('feed')}
        >
          <Text style={[styles.modeButtonText, mode === 'feed' && styles.modeButtonTextActive]}>
            Akış
          </Text>
        </Pressable>
        <Pressable
          style={[styles.modeButton, mode === 'favorites' && styles.modeButtonActive]}
          onPress={() => setMode('favorites')}
        >
          <Text style={[styles.modeButtonText, mode === 'favorites' && styles.modeButtonTextActive]}>
            Favoriler ({favoriteIds.length})
          </Text>
        </Pressable>
      </View>

      {isLoading && !items?.length ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : mode === 'feed' && displayedItems.length === 0 ? (
        <View style={styles.emptyFavoritesCard}>
          <Text style={styles.emptyFavoritesTitle}>Akışta henüz içerik yok</Text>
          <Text style={styles.emptyFavoritesText}>
            Supabase `discovery_posts` tablosuna yeni kartlar eklendikçe burada görünecek.
          </Text>
          <Pressable style={styles.emptyFavoritesButton} onPress={onRefresh}>
            <Text style={styles.emptyFavoritesButtonText}>Yenile</Text>
          </Pressable>
        </View>
      ) : mode === 'favorites' && displayedItems.length === 0 ? (
        <View style={styles.emptyFavoritesCard}>
          <Text style={styles.emptyFavoritesTitle}>Henüz favori içeriğin yok</Text>
          <Text style={styles.emptyFavoritesText}>
            Akışta kartı sağa kaydırdığında buraya eklenir.
          </Text>
          <Pressable style={styles.emptyFavoritesButton} onPress={() => setMode('feed')}>
            <Text style={styles.emptyFavoritesButtonText}>Akışa Dön</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          key={mode}
          ref={listRef}
          data={displayedItems}
          keyExtractor={(item) => item.id}
          renderItem={renderCard}
          pagingEnabled
          decelerationRate="fast"
          scrollEnabled={!isHorizontalSwiping}
          showsVerticalScrollIndicator={false}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          onScrollToIndexFailed={(info) => {
            setTimeout(() => {
              listRef.current?.scrollToIndex({
                index: Math.min(info.index, Math.max(displayedItems.length - 1, 0)),
                animated: false
              });
            }, 80);
          }}
          contentContainerStyle={styles.listContent}
        />
      )}

      <View style={styles.quickNavRow}>
        <Pressable style={styles.quickNavButton} onPress={() => moveCard(-1)}>
          <MaterialCommunityIcons name="chevron-up" size={18} color={colors.textPrimary} />
          <Text style={styles.quickNavText}>Önceki</Text>
        </Pressable>
        <Pressable style={styles.quickNavButton} onPress={() => moveCard(1)}>
          <Text style={styles.quickNavText}>Sonraki</Text>
          <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textPrimary} />
        </Pressable>
      </View>

      {showBottomTabs ? <BottomTabs activeTab="swipe" onTabPress={onTabPress} /> : null}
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.md
  },
  brand: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '700'
  },
  title: {
    marginTop: 2,
    color: colors.textPrimary,
    fontSize: typography.h2,
    fontWeight: '800'
  },
  subtitle: {
    marginTop: spacing.xs,
    color: colors.textSecondary,
    fontSize: typography.caption,
    maxWidth: 272,
    lineHeight: 18
  },
  refreshButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.sm
  },
  modeButton: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  modeButtonActive: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary
  },
  modeButtonText: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: '700'
  },
  modeButtonTextActive: {
    color: colors.surface
  },
  listContent: {
    paddingBottom: spacing.md
  },
  cardWrap: {
    marginBottom: spacing.sm
  },
  mediaCard: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#1A3D33',
    borderWidth: 1,
    borderColor: '#295649',
    ...shadow.card
  },
  media: {
    ...StyleSheet.absoluteFillObject
  },
  mediaFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#21473B',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  mediaFallbackText: {
    color: '#E8F7EF',
    fontSize: typography.body,
    fontWeight: '700'
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: spacing.md,
    backgroundColor: 'rgba(12, 31, 24, 0.45)'
  },
  overlayTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm
  },
  rolePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(233, 247, 239, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(233, 247, 239, 0.45)'
  },
  rolePillText: {
    color: '#E9F7EF',
    fontSize: 11,
    fontWeight: '700'
  },
  counterText: {
    color: '#E9F7EF',
    fontSize: typography.caption,
    fontWeight: '700'
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: typography.h3,
    fontWeight: '800'
  },
  cardDescription: {
    marginTop: spacing.xs,
    color: '#E8F7EF',
    fontSize: typography.body,
    lineHeight: 20
  },
  swipeHintText: {
    marginTop: 4,
    color: '#D5E9DE',
    fontSize: 11,
    fontWeight: '600'
  },
  authorRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  authorAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#D8F0E3'
  },
  authorMeta: {
    flex: 1
  },
  authorName: {
    color: '#FFFFFF',
    fontSize: typography.body,
    fontWeight: '700'
  },
  authorSub: {
    marginTop: 1,
    color: '#DDEEE5',
    fontSize: typography.caption
  },
  actionsRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    gap: spacing.xs
  },
  passButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  passButtonText: {
    color: '#FFFFFF',
    fontSize: typography.body,
    fontWeight: '700'
  },
  favoriteButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#8EE3B3',
    backgroundColor: 'rgba(50, 183, 104, 0.22)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  favoriteButtonText: {
    color: '#E8F7EF',
    fontSize: typography.body,
    fontWeight: '700'
  },
  inspectButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  inspectButtonText: {
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '700'
  },
  quickNavRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.sm
  },
  quickNavButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4
  },
  quickNavText: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: '700'
  },
  emptyFavoritesCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm
  },
  emptyFavoritesTitle: {
    color: colors.textPrimary,
    fontSize: typography.h3,
    fontWeight: '800',
    textAlign: 'center'
  },
  emptyFavoritesText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    textAlign: 'center',
    lineHeight: 18
  },
  emptyFavoritesButton: {
    marginTop: spacing.xs,
    minHeight: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg
  },
  emptyFavoritesButtonText: {
    color: colors.surface,
    fontSize: typography.caption,
    fontWeight: '700'
  }
});
