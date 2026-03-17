import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Alert,
  Easing,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import CreatorCard from '../components/CreatorCard';
import {
  BrandHomeScreen,
  ProfileScreen as RefinedProfileScreen,
  SwipeScreen as RefinedSwipeScreen
} from './refined';
import { supabase } from '../services/supabaseClient';

let ImagePickerModule = null;
try {
  ImagePickerModule = require('expo-image-picker');
} catch {
  ImagePickerModule = null;
}

const DISCOVERY_MEDIA_BUCKET = 'discovery-media';
const FORCE_ROLE_SELECTION_EVERY_LOGIN = true;

const ALL_TABS = [
  { key: 'home', label: 'Anasayfa', icon: 'home-variant-outline' },
  { key: 'explore', label: 'Keşfet', icon: 'compass-outline' },
  { key: 'swipe', label: 'Kaydır', icon: 'swap-vertical' },
  { key: 'profile', label: 'Profil', icon: 'account-outline' }
];

const ROLE_OPTIONS = [
  {
    key: 'advertiser',
    label: 'Reklam Veren',
    description: 'Markan için doğru içerik üreticilerini bul, teklif gönder ve kampanya yönet.',
    badge: 'MARKA',
    icon: 'bullhorn-variant-outline'
  },
  {
    key: 'influencer',
    label: 'Reklam Alan',
    description: 'Profilini öne çıkar, markalardan teklif al ve iş birliklerini büyüt.',
    badge: 'ÜRETİCİ',
    icon: 'account-star-outline'
  }
];

const ROLE_HIGHLIGHTS = [
  { key: 'match', label: 'Akıllı eşleşme', icon: 'target' },
  { key: 'safe', label: 'Güvenli teklif', icon: 'shield-check-outline' },
  { key: 'fast', label: 'Hızlı başlangıç', icon: 'rocket-launch-outline' }
];

const ACCOUNT_TYPE_LABELS = {
  advertiser: 'Reklam Veren',
  influencer: 'Reklam Alan',
  agency: 'Ajans'
};

const ROLE_UI_THEME = {
  advertiser: {
    accent: '#1f8a68',
    accentDark: '#15634b',
    accentSoft: '#e2f4ed',
    accentBorder: '#c8e4d8'
  },
  influencer: {
    accent: '#2fa866',
    accentDark: '#1f7f4e',
    accentSoft: '#e9f6ec',
    accentBorder: '#cfe2d6'
  }
};

const PLATFORM_FILTERS = [
  { key: 'all', label: 'Tum Platformlar' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'youtube', label: 'YouTube' }
];

const FOLLOWER_FILTERS = [
  { key: 'all', label: 'Tum Takipciler', min: 0, max: Number.POSITIVE_INFINITY },
  { key: 'nano', label: '0 - 50K', min: 0, max: 50000 },
  { key: 'mid', label: '50K - 250K', min: 50001, max: 250000 },
  { key: 'macro', label: '250K+', min: 250001, max: Number.POSITIVE_INFINITY }
];

function normalizeStringArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => String(item ?? '').trim())
    .filter((item) => item.length > 0);
}

function toInt(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function toNumberOrNull(value) {
  if (!value || !value.trim()) {
    return null;
  }

  const parsed = Number.parseFloat(value.replace(',', '.'));
  return Number.isNaN(parsed) ? null : parsed;
}

function formatDate(value) {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  })}`;
}

function formatCompactNumber(value) {
  const number = Number(value) || 0;
  if (number >= 1000000) {
    return `${(number / 1000000).toFixed(1)}M`;
  }
  if (number >= 1000) {
    return `${(number / 1000).toFixed(1)}K`;
  }
  return String(number);
}

function estimateEngagementRate(followersCount) {
  const followers = Number(followersCount) || 0;
  if (followers <= 10000) {
    return 6.2;
  }
  if (followers <= 50000) {
    return 4.8;
  }
  if (followers <= 200000) {
    return 3.6;
  }
  if (followers <= 500000) {
    return 2.8;
  }
  return 2.1;
}

function resolveAveragePrice(minValue, maxValue) {
  const min = minValue == null ? null : Number(minValue);
  const max = maxValue == null ? null : Number(maxValue);

  if (min == null && max == null) {
    return null;
  }

  if (min != null && max != null) {
    return (min + max) / 2;
  }

  return min ?? max;
}

function formatPrice(value) {
  if (value == null || Number.isNaN(Number(value))) {
    return 'Belirtilmedi';
  }
  return `${Math.round(Number(value)).toLocaleString('tr-TR')} TL`;
}

function getOfferStatusLabel(status) {
  if (status === 'accepted') {
    return 'Kabul Edildi';
  }
  if (status === 'rejected') {
    return 'Reddedildi';
  }
  if (status === 'withdrawn') {
    return 'Geri Cekildi';
  }
  return 'Beklemede';
}

function getApplicationStatusLabel(status) {
  if (status === 'accepted') {
    return 'Kabul Edildi';
  }
  if (status === 'rejected') {
    return 'Reddedildi';
  }
  if (status === 'withdrawn') {
    return 'Geri Cekildi';
  }
  if (status === 'pending') {
    return 'Beklemede';
  }
  return 'Basvuruldu';
}

function formatApproxPriceRange(averagePrice) {
  const normalized = Number(averagePrice);
  if (!Number.isFinite(normalized) || normalized <= 0) {
    return 'Belirtilmedi';
  }

  const min = Math.round(normalized * 0.8);
  const max = Math.round(normalized * 1.2);
  return `${min.toLocaleString('tr-TR')} - ${max.toLocaleString('tr-TR')} TL`;
}

function getAccountTypeLabel(accountType) {
  if (!accountType) {
    return 'Belirtilmedi';
  }

  return ACCOUNT_TYPE_LABELS[accountType] ?? accountType;
}

function getDefaultAdDraft(email, metadata) {
  return {
    companyName: metadata?.company_name ?? email?.split('@')[0] ?? '',
    sector: '',
    budgetRangeMin: '',
    budgetRangeMax: '',
    targetAudience: '',
    campaignType: '',
    location: '',
    campaignDuration: '',
    expectedEngagement: '',
    minFollowers: '',
    preferredPlatform: '',
    contentStyle: ''
  };
}

function getDefaultOfferDraft(influencer) {
  if (!influencer) {
    return {
      title: '',
      brief: '',
      budget: '',
      preferredPlatform: '',
      campaignType: '',
      campaignDuration: ''
    };
  }

  return {
    title: '',
    brief: '',
    budget: influencer.averagePrice != null ? String(Math.round(influencer.averagePrice)) : '',
    preferredPlatform: influencer.platforms?.[0] ?? '',
    campaignType: '',
    campaignDuration: ''
  };
}

function getDefaultListingDraft() {
  return {
    title: '',
    minFollowers: '',
    budget: '',
    platform: 'Instagram'
  };
}

export default function DashboardScreen({ session, onSignOut }) {
  const defaultProfile = useMemo(
    () => ({
      fullName: session.user.user_metadata?.contact_name ?? '',
      bio: '',
      accountType: null,
      profileCompleted: false
    }),
    [session.user.user_metadata]
  );

  const defaultAdDraft = useMemo(
    () => getDefaultAdDraft(session.user.email, session.user.user_metadata),
    [session.user.email, session.user.user_metadata]
  );

  const [activeTab, setActiveTab] = useState('home');
  const [profile, setProfile] = useState(defaultProfile);
  const [adDraft, setAdDraft] = useState(defaultAdDraft);
  const [showWhoAreYou, setShowWhoAreYou] = useState(true);
  const [isRoleSaving, setIsRoleSaving] = useState(false);
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [isProfileSaving, setIsProfileSaving] = useState(false);
  const [isPersonalInfoOpen, setIsPersonalInfoOpen] = useState(true);

  const [posts, setPosts] = useState([]);
  const [isPostsLoading, setIsPostsLoading] = useState(true);
  const [swipeFavoriteIds, setSwipeFavoriteIds] = useState([]);
  const [isSwipeFavoritesLoading, setIsSwipeFavoritesLoading] = useState(true);
  const [influencers, setInfluencers] = useState([]);
  const [isInfluencersLoading, setIsInfluencersLoading] = useState(true);
  const [incomingOffers, setIncomingOffers] = useState([]);
  const [isIncomingOffersLoading, setIsIncomingOffersLoading] = useState(true);
  const [outgoingOffers, setOutgoingOffers] = useState([]);
  const [isOutgoingOffersLoading, setIsOutgoingOffersLoading] = useState(true);
  const [statusUpdatingOfferId, setStatusUpdatingOfferId] = useState(null);
  const [listings, setListings] = useState([]);
  const [isListingsLoading, setIsListingsLoading] = useState(true);
  const [creatorListingApplications, setCreatorListingApplications] = useState({});
  const [isCreatorApplicationsLoading, setIsCreatorApplicationsLoading] = useState(true);
  const [advertiserApplications, setAdvertiserApplications] = useState([]);
  const [isAdvertiserApplicationsLoading, setIsAdvertiserApplicationsLoading] = useState(true);
  const [advertiserApplicationUpdatingId, setAdvertiserApplicationUpdatingId] = useState(null);
  const [isListingFormOpen, setIsListingFormOpen] = useState(false);
  const [isListingCreating, setIsListingCreating] = useState(false);
  const [listingApplyingId, setListingApplyingId] = useState(null);
  const [listingDraft, setListingDraft] = useState(getDefaultListingDraft());
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [followersFilter, setFollowersFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('Tum Kategoriler');
  const [isAdvertiserFilterPanelOpen, setIsAdvertiserFilterPanelOpen] = useState(false);
  const [selectedInfluencer, setSelectedInfluencer] = useState(null);
  const [isOfferFormOpen, setIsOfferFormOpen] = useState(false);
  const [offerDraft, setOfferDraft] = useState(getDefaultOfferDraft(null));
  const [isOfferSending, setIsOfferSending] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [isCreatePostScreenOpen, setIsCreatePostScreenOpen] = useState(false);
  const [advertiserExploreMode, setAdvertiserExploreMode] = useState('discover');
  const [creatorExploreMode, setCreatorExploreMode] = useState('campaigns');
  const [postTitle, setPostTitle] = useState('');
  const [postDescription, setPostDescription] = useState('');
  const [postMediaType, setPostMediaType] = useState('photo');
  const [postMediaUrl, setPostMediaUrl] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const roleHeroAnim = useRef(new Animated.Value(0)).current;
  const roleAuraAnim = useRef(new Animated.Value(0)).current;
  const roleCardAnims = useRef(ROLE_OPTIONS.map(() => new Animated.Value(0))).current;
  const roleSelectionAnim = useRef(new Animated.Value(0)).current;
  const roleCtaAnim = useRef(new Animated.Value(0)).current;
  const roleCtaPulseAnim = useRef(new Animated.Value(0)).current;

  const visibleTabs = ALL_TABS;
  const isAdvertiserLike = profile.accountType === 'advertiser' || profile.accountType === 'agency';
  const useRefinedScreens = true;
  const roleTheme = isAdvertiserLike ? ROLE_UI_THEME.advertiser : ROLE_UI_THEME.influencer;
  const profileDisplayName =
    profile.fullName?.trim() ||
    session.user.user_metadata?.contact_name?.trim() ||
    session.user.email?.split('@')[0] ||
    'Kullanıcı';
  const ownListingCount = useMemo(
    () => listings.filter((item) => item.advertiser_id === session.user.id).length,
    [listings, session.user.id]
  );
  const refinedProfileCompletion = useMemo(() => {
    const checks = [
      Boolean(profile.accountType),
      Boolean(profile.fullName?.trim()),
      Boolean(profile.bio?.trim()),
      Boolean(profile.profileCompleted)
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [profile.accountType, profile.bio, profile.fullName, profile.profileCompleted]);
  const profileAvatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    profileDisplayName
  )}&background=E7F7ED&color=1F3A2F&size=220`;

  const categoryFilterOptions = useMemo(() => {
    const uniqueCategories = new Set();

    influencers.forEach((influencer) => {
      influencer.categories.forEach((category) => {
        uniqueCategories.add(category);
      });
    });

    return ['Tum Kategoriler', ...Array.from(uniqueCategories).sort((a, b) => a.localeCompare(b))];
  }, [influencers]);

  const filteredInfluencers = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    const selectedFollowerFilter =
      FOLLOWER_FILTERS.find((filterItem) => filterItem.key === followersFilter) ??
      FOLLOWER_FILTERS[0];

    return influencers.filter((influencer) => {
      const platformMatch =
        platformFilter === 'all' ||
        influencer.platforms.some((item) => item.toLowerCase().includes(platformFilter));
      const followerMatch =
        influencer.followersCount >= selectedFollowerFilter.min &&
        influencer.followersCount <= selectedFollowerFilter.max;
      const categoryMatch =
        categoryFilter === 'Tum Kategoriler' ||
        influencer.categories.some(
          (category) => category.toLowerCase() === categoryFilter.toLowerCase()
        );
      const searchMatch =
        normalizedSearch.length === 0 ||
        influencer.fullName.toLowerCase().includes(normalizedSearch) ||
        influencer.platforms.join(' ').toLowerCase().includes(normalizedSearch) ||
        influencer.categories.join(' ').toLowerCase().includes(normalizedSearch);

      return platformMatch && followerMatch && categoryMatch && searchMatch;
    });
  }, [categoryFilter, followersFilter, influencers, platformFilter, searchQuery]);
  const advertiserHomeListings = useMemo(
    () => listings.filter((item) => item.advertiser_id === session.user.id),
    [listings, session.user.id]
  );
  const refinedAdvertiserHomeStats = useMemo(() => {
    const pendingOutgoingOffers = outgoingOffers.filter((item) => item.status === 'pending').length;

    return [
      {
        key: 'campaigns',
        icon: 'bullhorn-variant-outline',
        label: 'Aktif Kampanyalar',
        value: advertiserHomeListings.length
      },
      {
        key: 'applications',
        icon: 'account-multiple-outline',
        label: 'Gelen Başvurular',
        value: advertiserApplications.length
      },
      {
        key: 'offers',
        icon: 'clock-outline',
        label: 'Bekleyen Teklifler',
        value: pendingOutgoingOffers
      }
    ];
  }, [advertiserApplications.length, advertiserHomeListings.length, outgoingOffers]);
  const refinedAdvertiserHomeActivities = useMemo(() => {
    const listingActivities = advertiserHomeListings.slice(0, 8).map((item) => ({
      id: `listing-${item.id}`,
      title: `${item.title} kampanyası oluşturuldu`,
      subtitle: `${item.platform || 'Platform belirtilmedi'} • ${formatPrice(item.budget)}`,
      time: formatDate(item.created_at) || 'Az once',
      status: 'Kampanya Yayında',
      actionLabel: 'Kampanyayı Gör',
      actionTarget: 'explore',
      createdAt: item.created_at
    }));

    const applicationActivities = advertiserApplications.slice(0, 10).map((item) => ({
      id: `application-${item.id}`,
      title: `${item.creatorName || 'Creator'} başvuru gönderdi`,
      subtitle: `${item.listingTitle || 'İlan'} • ${
        item.creatorPlatforms || 'Platform belirtilmedi'
      }`,
      time: formatDate(item.created_at) || 'Az once',
      status: getApplicationStatusLabel(item.status),
      actionLabel: 'Başvuruları Gör',
      actionTarget: 'explore',
      createdAt: item.created_at
    }));

    const outgoingOfferActivities = outgoingOffers.slice(0, 10).map((item) => ({
      id: `offer-${item.id}`,
      title: `${item.influencerName || 'Creator'} için teklif gönderildi`,
      subtitle: `${item.offer_title || 'Teklif'} • ${formatPrice(item.budget)}`,
      time: formatDate(item.created_at) || 'Az once',
      status: getOfferStatusLabel(item.status),
      actionLabel: 'Teklifleri Gör',
      actionTarget: 'explore',
      createdAt: item.created_at
    }));

    return [...listingActivities, ...applicationActivities, ...outgoingOfferActivities]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 20)
      .map(({ createdAt, ...activity }) => activity);
  }, [advertiserApplications, advertiserHomeListings, outgoingOffers]);
  const refinedAdvertiserSuggestedCreators = useMemo(
    () =>
      influencers.slice(0, 12).map((influencer) => ({
        id: influencer.id,
        name: influencer.fullName || 'Creator',
        category: influencer.categories[0] || 'Kategori belirtilmedi',
        followers: formatCompactNumber(influencer.followersCount),
        avatarUrl: influencer.avatarUrl,
        verified: influencer.followersCount >= 50000,
        platforms: influencer.platforms.join(', '),
        responseTime: 'Ortalama 2 saat',
        budget: formatApproxPriceRange(influencer.averagePrice)
      })),
    [influencers]
  );
  const refinedSwipeFeedItems = useMemo(() => {
    const preferredPosts = posts.filter((post) => {
      const authorType = post.authorAccountType;

      if (isAdvertiserLike) {
        return authorType === 'influencer';
      }

      return authorType === 'advertiser' || authorType === 'agency';
    });

    const sourcePosts = preferredPosts.length > 0 ? preferredPosts : [];

    return sourcePosts.map((post) => ({
      id: post.id,
      title: post.title || 'İçerik',
      description: post.description || 'Detay eklenmemiş.',
      mediaType: post.media_type === 'video' ? 'video' : 'photo',
      mediaUrl: post.media_url || null,
      authorName: post.authorName || 'reklamMatch kullanıcısı',
      authorSecondaryInfo: post.authorSecondaryInfo || '',
      authorAvatarUrl: post.authorAvatarUrl || '',
      createdAt: post.created_at || null
    }));
  }, [isAdvertiserLike, posts]);
  const createSwipeItemSnapshot = (item) => ({
    id: item.id,
    title: item.title ?? 'İçerik',
    description: item.description ?? '',
    mediaType: item.mediaType === 'video' ? 'video' : 'photo',
    mediaUrl: item.mediaUrl ?? null,
    authorName: item.authorName ?? 'reklamMatch kullanıcısı',
    authorSecondaryInfo: item.authorSecondaryInfo ?? '',
    authorAvatarUrl: item.authorAvatarUrl ?? '',
    createdAt: item.createdAt ?? null
  });

  const showSchemaAlert = (error) => {
    const message = error?.message ?? '';
    const code = error?.code ?? '';
    const normalizedMessage = message.toLowerCase();

    const isSchemaMissing =
      code === '42P01' ||
      normalizedMessage.includes('does not exist') ||
      normalizedMessage.includes('schema cache') ||
      normalizedMessage.includes('could not find the table') ||
      String(code).startsWith('PGRST');

    if (isSchemaMissing) {
      Alert.alert(
        'Supabase tablo eksik',
        "Supabase SQL Editor icinde supabase/schema.sql dosyasini tekrar calistir, sonra su komutu calistir: NOTIFY pgrst, 'reload schema';"
      );
      return true;
    }

    return false;
  };

  const applyProfileData = (data) => {
    if (!data) {
      setProfile(defaultProfile);
      setAdDraft(defaultAdDraft);
      setShowWhoAreYou(true);
      return;
    }

    const nextProfile = {
      fullName: data.full_name ?? '',
      bio: data.bio ?? '',
      accountType: data.account_type ?? null,
      profileCompleted: Boolean(data.profile_completed)
    };

    const nextAdDraft = {
      companyName: data.company_name ?? defaultAdDraft.companyName,
      sector: data.sector ?? '',
      budgetRangeMin: data.budget_range_min != null ? String(data.budget_range_min) : '',
      budgetRangeMax: data.budget_range_max != null ? String(data.budget_range_max) : '',
      targetAudience: data.target_audience ?? '',
      campaignType: data.campaign_type ?? '',
      location: data.location ?? '',
      campaignDuration: data.campaign_duration ?? '',
      expectedEngagement: data.expected_engagement ?? '',
      minFollowers: data.min_followers != null ? String(data.min_followers) : '',
      preferredPlatform: data.preferred_platform ?? '',
      contentStyle: data.content_style ?? ''
    };

    setProfile(nextProfile);
    setAdDraft(nextAdDraft);
    setShowWhoAreYou(
      FORCE_ROLE_SELECTION_EVERY_LOGIN ? true : !nextProfile.accountType
    );
  };

  const loadProfile = async () => {
    setIsProfileLoading(true);

    const { data, error } = await supabase
      .from('user_profiles')
      .select(
        [
          'id',
          'full_name',
          'bio',
          'account_type',
          'profile_completed',
          'company_name',
          'sector',
          'budget_range_min',
          'budget_range_max',
          'target_audience',
          'campaign_type',
          'location',
          'campaign_duration',
          'expected_engagement',
          'min_followers',
          'preferred_platform',
          'content_style'
        ].join(', ')
      )
      .eq('id', session.user.id)
      .maybeSingle();

    setIsProfileLoading(false);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Profil yuklenemedi', error.message);
      }
      return;
    }

    applyProfileData(data);
  };

  const loadPosts = async () => {
    setIsPostsLoading(true);

    const { data: postsData, error: postsError } = await supabase
      .from('discovery_posts')
      .select('id, author_id, title, description, media_type, media_url, created_at')
      .order('created_at', { ascending: false })
      .limit(100);

    if (postsError) {
      setIsPostsLoading(false);
      if (!showSchemaAlert(postsError)) {
        Alert.alert('Keşfet yüklenemedi', postsError.message);
      }
      return;
    }

    const authorIds = [...new Set((postsData ?? []).map((item) => item.author_id))];
    let authorMap = {};

    if (authorIds.length > 0) {
      const { data: authorsData, error: authorsError } = await supabase
        .from('user_profiles')
        .select(
          'id, full_name, company_name, account_type, influencer_platforms, followers_count, bio, avatar_url'
        )
        .in('id', authorIds);

      if (authorsError) {
        if (!showSchemaAlert(authorsError)) {
          Alert.alert('Yazar profili yuklenemedi', authorsError.message);
        }
      } else {
        authorMap = (authorsData ?? []).reduce((acc, item) => {
          acc[item.id] = item;
          return acc;
        }, {});
      }
    }

    setPosts(
      (postsData ?? []).map((item) => {
        const author = authorMap[item.author_id];
        const displayName = author?.full_name || author?.company_name || 'Anonim hesap';
        const encodedName = encodeURIComponent(displayName);
        const platforms = normalizeStringArray(author?.influencer_platforms);
        const roleLabel = getAccountTypeLabel(author?.account_type);
        const followers = Number(author?.followers_count) || 0;
        const infoParts = [roleLabel];
        if (platforms.length > 0) {
          infoParts.push(platforms[0]);
        }
        if (followers > 0) {
          infoParts.push(`${formatCompactNumber(followers)} takipçi`);
        }
        const bioText = String(author?.bio ?? '').trim();
        const bioPreview = bioText.length > 96 ? `${bioText.slice(0, 93)}...` : bioText;

        return {
          ...item,
          authorAccountType: author?.account_type ?? null,
          authorName: displayName,
          authorSecondaryInfo: infoParts.join(' • '),
          authorBioPreview: bioPreview,
          authorAvatarUrl:
            String(author?.avatar_url ?? '').trim() ||
            `https://ui-avatars.com/api/?name=${encodedName}&background=E7F7ED&color=1F3A2F&size=180`
        };
      })
    );
    setIsPostsLoading(false);
  };

  const loadSwipeFavorites = async () => {
    setIsSwipeFavoritesLoading(true);

    const { data, error } = await supabase
      .from('swipe_favorites')
      .select('item_id')
      .eq('user_id', session.user.id);

    setIsSwipeFavoritesLoading(false);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Favoriler yüklenemedi', error.message);
      }
      return;
    }

    const ids = [...new Set((data ?? []).map((item) => String(item.item_id ?? '')))].filter(Boolean);
    const legacyFallbackIds = ids.filter(
      (id) => /^adv-fallback-\d+$/i.test(id) || /^inf-fallback-\d+$/i.test(id)
    );

    if (legacyFallbackIds.length > 0) {
      await supabase
        .from('swipe_favorites')
        .delete()
        .eq('user_id', session.user.id)
        .in('item_id', legacyFallbackIds);
    }

    setSwipeFavoriteIds(ids.filter((id) => !legacyFallbackIds.includes(id)));
  };

  const addSwipeFavorite = async (item) => {
    const itemId = String(item?.id ?? '');
    if (!itemId) {
      return;
    }

    setSwipeFavoriteIds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));

    const { error } = await supabase.from('swipe_favorites').upsert(
      {
        user_id: session.user.id,
        item_id: itemId,
        item_snapshot: createSwipeItemSnapshot(item)
      },
      { onConflict: 'user_id,item_id' }
    );

    if (error) {
      setSwipeFavoriteIds((prev) => prev.filter((id) => id !== itemId));
      if (!showSchemaAlert(error)) {
        Alert.alert('Favori kaydedilemedi', error.message);
      }
      loadSwipeFavorites();
    }
  };

  const removeSwipeFavorite = async (itemId) => {
    const normalizedId = String(itemId ?? '');
    if (!normalizedId) {
      return;
    }

    setSwipeFavoriteIds((prev) => prev.filter((id) => id !== normalizedId));

    const { error } = await supabase
      .from('swipe_favorites')
      .delete()
      .eq('user_id', session.user.id)
      .eq('item_id', normalizedId);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Favori silinemedi', error.message);
      }
      loadSwipeFavorites();
    }
  };

  const loadInfluencers = async () => {
    setIsInfluencersLoading(true);

    const { data, error } = await supabase
      .from('user_profiles')
      .select(
        [
          'id',
          'full_name',
          'avatar_url',
          'bio',
          'influencer_platforms',
          'followers_count',
          'content_categories',
          'price_range_min',
          'price_range_max'
        ].join(', ')
      )
      .eq('account_type', 'influencer')
      .eq('profile_completed', true)
      .order('followers_count', { ascending: false })
      .limit(150);

    if (error) {
      setIsInfluencersLoading(false);
      if (!showSchemaAlert(error)) {
        Alert.alert('Influencer listesi yuklenemedi', error.message);
      }
      return;
    }

    setInfluencers(
      (data ?? []).map((item) => {
        const fullName = item.full_name?.trim() || 'Influencer';
        const platforms = normalizeStringArray(item.influencer_platforms);
        const categories = normalizeStringArray(item.content_categories);
        const followersCount = Number(item.followers_count) || 0;
        const averagePrice = resolveAveragePrice(item.price_range_min, item.price_range_max);
        const encodedName = encodeURIComponent(fullName);

        return {
          id: item.id,
          fullName,
          bio: item.bio?.trim() || '',
          platforms: platforms.length > 0 ? platforms : ['Instagram'],
          followersCount,
          categories,
          engagementRate: estimateEngagementRate(followersCount),
          averagePrice,
          avatarUrl:
            String(item.avatar_url ?? '').trim() ||
            `https://ui-avatars.com/api/?name=${encodedName}&background=E7F7ED&color=1F3A2F&size=180`
        };
      })
    );
    setIsInfluencersLoading(false);
  };

  const loadIncomingOffers = async () => {
    setIsIncomingOffersLoading(true);

    const { data: offersData, error: offersError } = await supabase
      .from('campaign_offers')
      .select(
        [
          'id',
          'advertiser_id',
          'influencer_id',
          'offer_title',
          'offer_brief',
          'budget',
          'preferred_platform',
          'campaign_type',
          'campaign_duration',
          'status',
          'created_at'
        ].join(', ')
      )
      .eq('influencer_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (offersError) {
      setIsIncomingOffersLoading(false);
      if (!showSchemaAlert(offersError)) {
        Alert.alert('Teklifler yuklenemedi', offersError.message);
      }
      return;
    }

    const advertiserIds = [...new Set((offersData ?? []).map((item) => item.advertiser_id))];
    let advertiserMap = {};

    if (advertiserIds.length > 0) {
      const { data: advertisersData, error: advertisersError } = await supabase
        .from('user_profiles')
        .select('id, full_name, company_name')
        .in('id', advertiserIds);

      if (advertisersError) {
        if (!showSchemaAlert(advertisersError)) {
          Alert.alert('Reklam veren bilgileri yuklenemedi', advertisersError.message);
        }
      } else {
        advertiserMap = (advertisersData ?? []).reduce((acc, item) => {
          acc[item.id] = item;
          return acc;
        }, {});
      }
    }

    setIncomingOffers(
      (offersData ?? []).map((item) => {
        const advertiser = advertiserMap[item.advertiser_id];
        return {
          ...item,
          advertiserName: advertiser?.company_name || advertiser?.full_name || 'Reklam veren'
        };
      })
    );
    setIsIncomingOffersLoading(false);
  };

  const loadOutgoingOffers = async () => {
    setIsOutgoingOffersLoading(true);

    const { data: offersData, error: offersError } = await supabase
      .from('campaign_offers')
      .select(
        [
          'id',
          'advertiser_id',
          'influencer_id',
          'offer_title',
          'offer_brief',
          'budget',
          'preferred_platform',
          'campaign_type',
          'campaign_duration',
          'status',
          'created_at'
        ].join(', ')
      )
      .eq('advertiser_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(100);

    if (offersError) {
      setIsOutgoingOffersLoading(false);
      if (!showSchemaAlert(offersError)) {
        Alert.alert('Giden teklifler yüklenemedi', offersError.message);
      }
      return;
    }

    const influencerIds = [...new Set((offersData ?? []).map((item) => item.influencer_id))];
    let influencerMap = {};

    if (influencerIds.length > 0) {
      const { data: influencersData, error: influencersError } = await supabase
        .from('user_profiles')
        .select('id, full_name')
        .in('id', influencerIds);

      if (influencersError) {
        if (!showSchemaAlert(influencersError)) {
          Alert.alert('Creator bilgileri yüklenemedi', influencersError.message);
        }
      } else {
        influencerMap = (influencersData ?? []).reduce((acc, item) => {
          acc[item.id] = item;
          return acc;
        }, {});
      }
    }

    setOutgoingOffers(
      (offersData ?? []).map((item) => ({
        ...item,
        influencerName: influencerMap[item.influencer_id]?.full_name || 'Creator'
      }))
    );
    setIsOutgoingOffersLoading(false);
  };

  const loadListings = async () => {
    setIsListingsLoading(true);

    const { data: listingsData, error: listingsError } = await supabase
      .from('campaign_listings')
      .select('id, advertiser_id, title, min_followers, budget, platform, status, created_at')
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(150);

    if (listingsError) {
      setIsListingsLoading(false);
      if (!showSchemaAlert(listingsError)) {
        Alert.alert('Ilanlar yuklenemedi', listingsError.message);
      }
      return;
    }

    const advertiserIds = [...new Set((listingsData ?? []).map((item) => item.advertiser_id))];
    let advertiserMap = {};

    if (advertiserIds.length > 0) {
      const { data: advertisersData, error: advertisersError } = await supabase
        .from('user_profiles')
        .select('id, full_name, company_name')
        .in('id', advertiserIds);

      if (advertisersError) {
        if (!showSchemaAlert(advertisersError)) {
          Alert.alert('Ilan sahibi bilgileri yuklenemedi', advertisersError.message);
        }
      } else {
        advertiserMap = (advertisersData ?? []).reduce((acc, item) => {
          acc[item.id] = item;
          return acc;
        }, {});
      }
    }

    setListings(
      (listingsData ?? []).map((item) => {
        const advertiser = advertiserMap[item.advertiser_id];
        return {
          ...item,
          advertiserName: advertiser?.company_name || advertiser?.full_name || 'Reklam veren'
        };
      })
    );
    setIsListingsLoading(false);
  };

  const loadCreatorListingApplications = async () => {
    setIsCreatorApplicationsLoading(true);

    const { data, error } = await supabase
      .from('campaign_listing_applications')
      .select('listing_id, status')
      .eq('creator_id', session.user.id);

    if (error) {
      setIsCreatorApplicationsLoading(false);
      if (!showSchemaAlert(error)) {
        Alert.alert('Basvurular yuklenemedi', error.message);
      }
      return;
    }

    const applicationMap = (data ?? []).reduce((acc, item) => {
      acc[item.listing_id] = item.status;
      return acc;
    }, {});

    setCreatorListingApplications(applicationMap);
    setIsCreatorApplicationsLoading(false);
  };

  const loadAdvertiserListingApplications = async () => {
    setIsAdvertiserApplicationsLoading(true);

    const { data: ownListingsData, error: ownListingsError } = await supabase
      .from('campaign_listings')
      .select('id, title, platform, budget, min_followers')
      .eq('advertiser_id', session.user.id);

    if (ownListingsError) {
      setIsAdvertiserApplicationsLoading(false);
      if (!showSchemaAlert(ownListingsError)) {
        Alert.alert('Ilan-basvuru verisi yuklenemedi', ownListingsError.message);
      }
      return;
    }

    const listingIds = (ownListingsData ?? []).map((item) => item.id);
    const listingMap = (ownListingsData ?? []).reduce((acc, item) => {
      acc[item.id] = item;
      return acc;
    }, {});

    if (listingIds.length === 0) {
      setAdvertiserApplications([]);
      setIsAdvertiserApplicationsLoading(false);
      return;
    }

    const { data: applicationsData, error: applicationsError } = await supabase
      .from('campaign_listing_applications')
      .select('id, listing_id, creator_id, status, created_at')
      .in('listing_id', listingIds)
      .order('created_at', { ascending: false })
      .limit(200);

    if (applicationsError) {
      setIsAdvertiserApplicationsLoading(false);
      if (!showSchemaAlert(applicationsError)) {
        Alert.alert('Basvurular yuklenemedi', applicationsError.message);
      }
      return;
    }

    const creatorIds = [...new Set((applicationsData ?? []).map((item) => item.creator_id))];
    let creatorMap = {};

    if (creatorIds.length > 0) {
      const { data: creatorsData, error: creatorsError } = await supabase
        .from('user_profiles')
        .select(
          [
            'id',
            'full_name',
            'avatar_url',
            'influencer_platforms',
            'followers_count',
            'content_categories',
            'price_range_min',
            'price_range_max'
          ].join(', ')
        )
        .in('id', creatorIds);

      if (creatorsError) {
        if (!showSchemaAlert(creatorsError)) {
          Alert.alert('Creator profilleri yuklenemedi', creatorsError.message);
        }
      } else {
        creatorMap = (creatorsData ?? []).reduce((acc, item) => {
          acc[item.id] = item;
          return acc;
        }, {});
      }
    }

    setAdvertiserApplications(
      (applicationsData ?? []).map((item) => {
        const listing = listingMap[item.listing_id];
        const creator = creatorMap[item.creator_id];
        const creatorName = creator?.full_name?.trim() || 'Creator';
        const encodedName = encodeURIComponent(creatorName);
        const creatorPlatforms = normalizeStringArray(creator?.influencer_platforms).join(' / ');
        const creatorFollowers = Number(creator?.followers_count) || 0;
        const creatorAveragePrice = resolveAveragePrice(
          creator?.price_range_min,
          creator?.price_range_max
        );

        return {
          ...item,
          listingTitle: listing?.title || 'Ilan',
          listingPlatform: listing?.platform || '-',
          listingBudget: listing?.budget ?? null,
          listingMinFollowers: listing?.min_followers ?? 0,
          creatorName,
          creatorPlatforms: creatorPlatforms || 'Platform belirtilmedi',
          creatorFollowers,
          creatorAveragePrice,
          creatorAvatarUrl:
            String(creator?.avatar_url ?? '').trim() ||
            `https://ui-avatars.com/api/?name=${encodedName}&background=E7F7ED&color=1F3A2F&size=180`
        };
      })
    );
    setIsAdvertiserApplicationsLoading(false);
  };

  useEffect(() => {
    loadProfile();
    loadPosts();
    loadSwipeFavorites();
    loadInfluencers();
    loadIncomingOffers();
    loadOutgoingOffers();
    loadListings();
    loadCreatorListingApplications();
    loadAdvertiserListingApplications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const isActiveTabAllowed = visibleTabs.some((item) => item.key === activeTab);
    if (!isActiveTabAllowed) {
      setActiveTab('profile');
    }
  }, [activeTab, visibleTabs]);

  useEffect(() => {
    if (!categoryFilterOptions.includes(categoryFilter)) {
      setCategoryFilter('Tum Kategoriler');
    }
  }, [categoryFilter, categoryFilterOptions]);

  useEffect(() => {
    if (!showWhoAreYou) {
      return undefined;
    }

    roleHeroAnim.setValue(0);
    roleAuraAnim.setValue(0);
    roleSelectionAnim.setValue(0);
    roleCtaAnim.setValue(0);
    roleCtaPulseAnim.setValue(0);
    roleCardAnims.forEach((anim) => anim.setValue(0));

    // Rol secim ekraninda premium acilis hissi icin asamali giris animasyonu.
    const roleEntryAnimation = Animated.sequence([
      Animated.parallel([
        Animated.timing(roleHeroAnim, {
          toValue: 1,
          duration: 480,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        }),
        Animated.timing(roleAuraAnim, {
          toValue: 1,
          duration: 760,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true
        })
      ]),
      Animated.stagger(
        120,
        roleCardAnims.map((anim) =>
          Animated.timing(anim, {
            toValue: 1,
            duration: 340,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true
          })
        )
      ),
      Animated.parallel([
        Animated.timing(roleSelectionAnim, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        }),
        Animated.timing(roleCtaAnim, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        })
      ])
    ]);

    const ctaPulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(roleCtaPulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        }),
        Animated.timing(roleCtaPulseAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        })
      ])
    );

    roleEntryAnimation.start();
    ctaPulseLoop.start();

    return () => {
      roleEntryAnimation.stop();
      ctaPulseLoop.stop();
    };
  }, [
    roleAuraAnim,
    roleCardAnims,
    roleCtaAnim,
    roleCtaPulseAnim,
    roleHeroAnim,
    roleSelectionAnim,
    showWhoAreYou
  ]);

  const saveRoleSelection = async () => {
    if (!profile.accountType) {
      Alert.alert('Seçim gerekli', 'Devam etmek için önce bir hesap tipi seç.');
      return;
    }

    setIsRoleSaving(true);

    const { error } = await supabase.from('user_profiles').upsert(
      {
        id: session.user.id,
        account_type: profile.accountType,
        profile_completed: profile.profileCompleted,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'id' }
    );

    setIsRoleSaving(false);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Kayit hatasi', error.message);
      }
      return;
    }

    setShowWhoAreYou(false);
    setActiveTab('home');
  };

  const saveProfile = async () => {
    if (!profile.accountType) {
      Alert.alert('Eksik bilgi', 'Lutfen once hesap tipini sec.');
      return;
    }

    setIsProfileSaving(true);

    const payload = {
      id: session.user.id,
      full_name: profile.fullName.trim() || null,
      bio: profile.bio.trim() || null,
      account_type: profile.accountType,
      profile_completed: true,
      updated_at: new Date().toISOString()
    };

    const { error } = await supabase.from('user_profiles').upsert(payload, {
      onConflict: 'id'
    });

    setIsProfileSaving(false);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Profil kaydedilemedi', error.message);
      }
      return;
    }

    setShowWhoAreYou(false);
    setProfile((prev) => ({ ...prev, profileCompleted: true }));
    Alert.alert('Basarili', 'Profil kaydedildi.');
  };

  const validateAdDraft = () => {
    if (!adDraft.companyName.trim()) {
      return 'Firma adi zorunlu.';
    }
    if (!adDraft.sector.trim()) {
      return 'Sektor bilgisi zorunlu.';
    }
    if (!adDraft.targetAudience.trim()) {
      return 'Hedef kitle zorunlu.';
    }
    if (!adDraft.campaignType.trim()) {
      return 'Kampanya turu zorunlu.';
    }
    if (!adDraft.location.trim()) {
      return 'Lokasyon zorunlu.';
    }
    if (!adDraft.campaignDuration.trim()) {
      return 'Reklam suresi zorunlu.';
    }
    if (!adDraft.expectedEngagement.trim()) {
      return 'Beklenen etkilesim zorunlu.';
    }
    if (toInt(adDraft.minFollowers) <= 0) {
      return 'Minimum takipci sayisi zorunlu.';
    }
    if (!adDraft.preferredPlatform.trim()) {
      return 'Platform bilgisi zorunlu.';
    }
    if (!adDraft.contentStyle.trim()) {
      return 'Icerik tarzi zorunlu.';
    }

    const budgetMin = toNumberOrNull(adDraft.budgetRangeMin);
    const budgetMax = toNumberOrNull(adDraft.budgetRangeMax);
    if (budgetMin != null && budgetMax != null && budgetMin > budgetMax) {
      return 'Butce araliginda min deger max degerden buyuk olamaz.';
    }

    return null;
  };

  const openExternalUrl = async (url) => {
    if (!url) {
      return;
    }

    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      Alert.alert('Link acilamadi', 'Bu URL cihazinda acilamiyor.');
      return;
    }

    await Linking.openURL(url);
  };

  const pickPhotoFromLibrary = async () => {
    if (!ImagePickerModule) {
      Alert.alert(
        'Ozellik hazir degil',
        'Fotograf secmek icin once su komutu calistir: npx expo install expo-image-picker'
      );
      return;
    }

    const permission = await ImagePickerModule.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Izin gerekli', 'Galeriden fotograf secmek icin medya izni vermelisin.');
      return;
    }

    const mediaTypes = ImagePickerModule.MediaTypeOptions?.Images ?? ['images'];
    const result = await ImagePickerModule.launchImageLibraryAsync({
      mediaTypes,
      allowsEditing: false,
      quality: 0.8
    });

    if (result.canceled) {
      return;
    }

    const asset = result.assets?.[0];
    if (!asset?.uri) {
      return;
    }

    setPostMediaType('photo');
    setPostMediaUrl('');
    setSelectedVideo(null);
    setSelectedPhoto({
      uri: asset.uri,
      mimeType: asset.mimeType || 'image/jpeg'
    });
  };

  const pickVideoFromLibrary = async () => {
    if (!ImagePickerModule) {
      Alert.alert(
        'Ozellik hazir degil',
        'Video secmek icin once su komutu calistir: npx expo install expo-image-picker'
      );
      return;
    }

    const permission = await ImagePickerModule.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Izin gerekli', 'Galeriden video secmek icin medya izni vermelisin.');
      return;
    }

    const mediaTypes = ImagePickerModule.MediaTypeOptions?.Videos ?? ['videos'];
    const result = await ImagePickerModule.launchImageLibraryAsync({
      mediaTypes,
      allowsEditing: false,
      quality: 0.8
    });

    if (result.canceled) {
      return;
    }

    const asset = result.assets?.[0];
    if (!asset?.uri) {
      return;
    }

    setPostMediaType('video');
    setPostMediaUrl('');
    setSelectedPhoto(null);
    setSelectedVideo({
      uri: asset.uri,
      mimeType: asset.mimeType || 'video/mp4'
    });
  };

  const uploadSelectedPhoto = async () => {
    if (!selectedPhoto?.uri) {
      return null;
    }

    const response = await fetch(selectedPhoto.uri);
    const arrayBuffer = await response.arrayBuffer();
    const extensionMatch = /\.([a-zA-Z0-9]+)(?:\?|$)/.exec(selectedPhoto.uri);
    const extension = extensionMatch ? extensionMatch[1].toLowerCase() : 'jpg';
    const contentType =
      selectedPhoto.mimeType ||
      (extension === 'jpg' ? 'image/jpeg' : `image/${extension}`);
    const filePath = `${session.user.id}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(DISCOVERY_MEDIA_BUCKET)
      .upload(filePath, arrayBuffer, {
        contentType,
        upsert: false
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage.from(DISCOVERY_MEDIA_BUCKET).getPublicUrl(filePath);
    return data.publicUrl ?? null;
  };

  const uploadSelectedVideo = async () => {
    if (!selectedVideo?.uri) {
      return null;
    }

    const response = await fetch(selectedVideo.uri);
    const arrayBuffer = await response.arrayBuffer();
    const extensionMatch = /\.([a-zA-Z0-9]+)(?:\?|$)/.exec(selectedVideo.uri);
    const extension = extensionMatch ? extensionMatch[1].toLowerCase() : 'mp4';
    const contentType =
      selectedVideo.mimeType ||
      (extension === 'mov' ? 'video/quicktime' : `video/${extension}`);
    const filePath = `${session.user.id}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(DISCOVERY_MEDIA_BUCKET)
      .upload(filePath, arrayBuffer, {
        contentType,
        upsert: false
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage.from(DISCOVERY_MEDIA_BUCKET).getPublicUrl(filePath);
    return data.publicUrl ?? null;
  };

  const createExplorePost = async () => {
    if (profile.accountType !== 'advertiser') {
      Alert.alert(
        'Yetki siniri',
        'Keşfet paylaşımı şu an sadece reklam veren hesaplar için açık.'
      );
      return;
    }

    if (!postTitle.trim() || !postDescription.trim()) {
      Alert.alert('Eksik bilgi', 'Baslik ve aciklama zorunludur.');
      return;
    }

    const adValidationError = validateAdDraft();
    if (adValidationError) {
      Alert.alert('Eksik bilgi', adValidationError);
      return;
    }

    const normalizedMediaUrl = postMediaUrl.trim();

    if (postMediaType === 'video') {
      if (!normalizedMediaUrl && !selectedVideo?.uri) {
        Alert.alert('Eksik bilgi', 'Video secildiginde video linki veya galeriden bir video gerekli.');
        return;
      }
      if (normalizedMediaUrl && !/^https?:\/\/.+/i.test(normalizedMediaUrl)) {
        Alert.alert('Gecersiz URL', 'Medya linki http:// veya https:// ile baslamali.');
        return;
      }
    }

    if (
      postMediaType === 'photo' &&
      normalizedMediaUrl.length > 0 &&
      !/^https?:\/\/.+/i.test(normalizedMediaUrl)
    ) {
      Alert.alert('Gecersiz URL', 'Medya linki http:// veya https:// ile baslamali.');
      return;
    }

    setIsPosting(true);

    const profilePayload = {
      id: session.user.id,
      account_type: profile.accountType,
      profile_completed: true,
      company_name: adDraft.companyName.trim(),
      sector: adDraft.sector.trim(),
      budget_range_min: toNumberOrNull(adDraft.budgetRangeMin),
      budget_range_max: toNumberOrNull(adDraft.budgetRangeMax),
      target_audience: adDraft.targetAudience.trim(),
      campaign_type: adDraft.campaignType.trim(),
      location: adDraft.location.trim(),
      campaign_duration: adDraft.campaignDuration.trim(),
      expected_engagement: adDraft.expectedEngagement.trim(),
      min_followers: toInt(adDraft.minFollowers),
      preferred_platform: adDraft.preferredPlatform.trim(),
      content_style: adDraft.contentStyle.trim(),
      updated_at: new Date().toISOString()
    };

    const { error: profileError } = await supabase.from('user_profiles').upsert(profilePayload, {
      onConflict: 'id'
    });

    if (profileError) {
      setIsPosting(false);
      if (!showSchemaAlert(profileError)) {
        Alert.alert('Reklam bilgileri kaydedilemedi', profileError.message);
      }
      return;
    }

    let resolvedMediaUrl = normalizedMediaUrl || null;

    if (postMediaType === 'photo' && selectedPhoto?.uri) {
      try {
        resolvedMediaUrl = await uploadSelectedPhoto();
      } catch (uploadError) {
        setIsPosting(false);
        const message = uploadError?.message ?? '';
        if (String(message).toLowerCase().includes('bucket')) {
          Alert.alert(
            'Storage ayari gerekli',
            "Supabase Storage'da discovery-media adli public bucket olusturup tekrar dene."
          );
        } else {
          Alert.alert('Fotograf yuklenemedi', message || 'Beklenmeyen bir hata olustu.');
        }
        return;
      }
    }

    if (postMediaType === 'video' && selectedVideo?.uri) {
      try {
        resolvedMediaUrl = await uploadSelectedVideo();
      } catch (uploadError) {
        setIsPosting(false);
        const message = uploadError?.message ?? '';
        if (String(message).toLowerCase().includes('bucket')) {
          Alert.alert(
            'Storage ayari gerekli',
            "Supabase Storage'da discovery-media adli public bucket olusturup tekrar dene."
          );
        } else {
          Alert.alert('Video yuklenemedi', message || 'Beklenmeyen bir hata olustu.');
        }
        return;
      }
    }

    const { error } = await supabase.from('discovery_posts').insert({
      author_id: session.user.id,
      title: postTitle.trim(),
      description: postDescription.trim(),
      media_type: postMediaType,
      media_url: resolvedMediaUrl
    });

    setIsPosting(false);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Paylasim yapilamadi', error.message);
      }
      return;
    }

    setPostTitle('');
    setPostDescription('');
    setPostMediaType('photo');
    setPostMediaUrl('');
    setSelectedPhoto(null);
    setSelectedVideo(null);
    setIsCreatePostScreenOpen(false);
    loadPosts();
    Alert.alert('Başarılı', 'Keşfette paylaşımın yayınlandı.');
  };

  const renderRoleSelector = () => {
    const selectedRole = ROLE_OPTIONS.find((role) => role.key === profile.accountType) ?? null;
    const heroAnimatedStyle = {
      opacity: roleHeroAnim,
      transform: [
        {
          translateY: roleHeroAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [20, 0]
          })
        }
      ]
    };
    const selectionAnimatedStyle = {
      opacity: roleSelectionAnim,
      transform: [
        {
          translateY: roleSelectionAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [16, 0]
          })
        }
      ]
    };
    const ctaAnimatedStyle = {
      opacity: roleCtaAnim,
      transform: [
        {
          translateY: roleCtaAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [18, 0]
          })
        },
        {
          scale:
            profile.accountType && !isRoleSaving
              ? roleCtaPulseAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.02]
                })
              : 1
        }
      ]
    };

    return (
      <ScrollView
        style={styles.whoContainer}
        contentContainerStyle={styles.whoContentContainer}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View pointerEvents="none" style={styles.whoBackdropLayer}>
          <Animated.View
            style={[
              styles.whoBackdropOrbA,
              {
                opacity: roleAuraAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 0.8]
                }),
                transform: [
                  {
                    scale: roleAuraAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.7, 1]
                    })
                  }
                ]
              }
            ]}
          />
          <Animated.View
            style={[
              styles.whoBackdropOrbB,
              {
                opacity: roleAuraAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 0.65]
                }),
                transform: [
                  {
                    scale: roleAuraAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.75, 1]
                    })
                  }
                ]
              }
            ]}
          />
        </View>

        <Animated.View style={[styles.whoHeroWrap, heroAnimatedStyle]}>
          <View style={styles.whoHeroCard}>
            <Animated.View
              style={[
                styles.whoGlowOne,
                {
                  opacity: roleAuraAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.2, 1]
                  })
                }
              ]}
            />
            <Animated.View
              style={[
                styles.whoGlowTwo,
                {
                  opacity: roleAuraAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.15, 1]
                  })
                }
              ]}
            />
            <Animated.View
              style={[
                styles.whoGlowThree,
                {
                  opacity: roleAuraAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.2, 1]
                  })
                }
              ]}
            />
            <Text style={styles.whoEyebrow}>REKLAMMATCH</Text>
            <Text style={styles.whoTitle}>İş birliği modelini seç</Text>
            <Text style={styles.whoSubtitle}>
              Seçtiğinde panelin, keşfet akışın ve teklif adımların role göre otomatik özelleşir.
            </Text>
            <View style={styles.whoFeatureRow}>
              {ROLE_HIGHLIGHTS.map((item) => (
                <View key={item.key} style={styles.whoFeaturePill}>
                  <MaterialCommunityIcons name={item.icon} size={14} color="#dff7e8" />
                  <Text style={styles.whoFeatureText}>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </Animated.View>

        <View style={styles.whoOptionsList}>
          {/* Rol kartları seçime göre farklı ürün akışlarını açıyor. */}
          {ROLE_OPTIONS.map((role, index) => {
            const isActive = profile.accountType === role.key;
            const optionAnim = roleCardAnims[index] ?? roleCardAnims[0];
            return (
              <Animated.View
                key={role.key}
                style={{
                  opacity: optionAnim,
                  transform: [
                    {
                      translateY: optionAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [18, 0]
                      })
                    },
                    {
                      scale: optionAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.98, 1]
                      })
                    }
                  ]
                }}
              >
                <Pressable
                  onPress={() => setProfile((prev) => ({ ...prev, accountType: role.key }))}
                  style={({ pressed }) => [
                    styles.whoOption,
                    isActive && styles.whoOptionActive,
                    pressed && styles.whoOptionPressed
                  ]}
                >
                  <View style={styles.whoOptionHead}>
                    <View style={styles.whoOptionMeta}>
                      <View
                        style={[
                          styles.whoOptionIconWrap,
                          isActive && styles.whoOptionIconWrapActive
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={role.icon}
                          size={20}
                          color={isActive ? '#7be7ad' : '#b5d0c3'}
                        />
                      </View>
                      <Text style={[styles.whoOptionBadge, isActive && styles.whoOptionBadgeActive]}>
                        {role.badge}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.whoOptionIndicator,
                        isActive && styles.whoOptionIndicatorActive
                      ]}
                    >
                      {isActive ? <View style={styles.whoOptionIndicatorDot} /> : null}
                    </View>
                  </View>
                  <Text style={[styles.whoOptionTitle, isActive && styles.whoOptionTitleActive]}>
                    {role.label}
                  </Text>
                  <Text
                    style={[
                      styles.whoOptionDescription,
                      isActive && styles.whoOptionDescriptionActive
                    ]}
                  >
                    {role.description}
                  </Text>
                </Pressable>
              </Animated.View>
            );
          })}
        </View>

        <Animated.View style={[styles.whoMetaBlock, selectionAnimatedStyle]}>
          <View style={styles.whoSelectionCard}>
            <Text style={styles.whoSelectionLabel}>Seçili rol</Text>
            <Text style={styles.whoSelectionValue}>
              {selectedRole ? selectedRole.label : 'Devam etmek için bir rol seç'}
            </Text>
          </View>

          <Text style={styles.whoFootnote}>
            Bu seçimi daha sonra profil ayarlarından değiştirebilirsin.
          </Text>
        </Animated.View>

        <Animated.View style={[styles.whoCtaWrap, ctaAnimatedStyle]}>
          <Pressable
            onPress={saveRoleSelection}
            style={({ pressed }) => [
              styles.primaryButton,
              styles.whoCtaButton,
              (!profile.accountType || isRoleSaving) && styles.buttonDisabled,
              pressed && profile.accountType && !isRoleSaving && styles.whoCtaButtonPressed
            ]}
            disabled={!profile.accountType || isRoleSaving}
          >
            {isRoleSaving ? (
              <ActivityIndicator color="#f8fdf7" />
            ) : (
              <View style={styles.whoCtaContent}>
                <Text style={styles.primaryButtonText}>Devam Et</Text>
                <MaterialCommunityIcons name="arrow-right" size={19} color="#f8fdf7" />
              </View>
            )}
          </Pressable>
        </Animated.View>
      </ScrollView>
    );
  };

  const renderProfileTab = () => {
    return (
      <ScrollView contentContainerStyle={styles.contentContainer}>
        {renderProfileHeroCard()}
        {renderProfileActionSections()}

        <View style={[styles.card, styles.profileEditCard]}>
          <Pressable
            style={styles.accordionHeader}
            onPress={() => setIsPersonalInfoOpen((prev) => !prev)}
          >
            <Text style={styles.cardTitle}>Profil Bilgilerini Düzenle</Text>
            <Text style={styles.accordionIcon}>{isPersonalInfoOpen ? '-' : '+'}</Text>
          </Pressable>

          <Text style={styles.cardHint}>
            {isAdvertiserLike
              ? 'Bu alanda profil ve marka bilgilerini güncel tut. Creator keşfet sonuçlarında bu alanlar güven sinyali olur.'
              : 'Bu alanda kişisel profilini güncel tut. Markalar seni bu bilgilere göre değerlendirir.'}
          </Text>

          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>
              Hesap tipi: {getAccountTypeLabel(profile.accountType)}
            </Text>
          </View>

          {isPersonalInfoOpen ? (
            <>
              <Text style={styles.inputLabel}>Ad soyad</Text>
              <TextInput
                value={profile.fullName}
                onChangeText={(value) => setProfile((prev) => ({ ...prev, fullName: value }))}
                placeholder="Ad soyad"
                autoCapitalize="words"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>Bio / Aciklama</Text>
              <TextInput
                value={profile.bio}
                onChangeText={(value) => setProfile((prev) => ({ ...prev, bio: value }))}
                placeholder="Kisa aciklama"
                multiline
                textAlignVertical="top"
                style={[styles.input, styles.multiInput]}
              />

              <Pressable
                onPress={saveProfile}
                style={[
                  styles.primaryButton,
                  {
                    backgroundColor: roleTheme.accent
                  },
                  isProfileSaving && styles.buttonDisabled
                ]}
                disabled={isProfileSaving}
              >
                {isProfileSaving ? (
                  <ActivityIndicator color="#f8fdf7" />
                ) : (
                  <Text style={styles.primaryButtonText}>Profili Kaydet</Text>
                )}
              </Pressable>
            </>
          ) : null}
        </View>

        {isAdvertiserLike ? (
          isPersonalInfoOpen ? renderAdCreateSection() : null
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Creator Profili</Text>
            <Text style={styles.cardHint}>
              Profil metnini güçlü tut, gelen teklifleri düzenli takip et ve kabul ettiğin işleri
              zamanında tamamla.
            </Text>
          </View>
        )}

        <Pressable style={styles.signOutButton} onPress={onSignOut}>
          <Text style={styles.signOutText}>Cikis Yap</Text>
        </Pressable>
      </ScrollView>
    );
  };

  const renderPostFeed = () => {
    if (isPostsLoading) {
      return (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#2fa866" />
        </View>
      );
    }

    if (posts.length === 0) {
      return (
        <View style={styles.card}>
          <Text style={styles.emptyText}>Henuz paylasim veya ilan yok.</Text>
        </View>
      );
    }

    return posts.map((post) => (
      <View key={post.id} style={styles.postCard}>
        <View style={styles.postHeaderRow}>
          <View style={styles.postAuthorRow}>
            <Image source={{ uri: post.authorAvatarUrl }} style={styles.postAuthorAvatar} />
            <View style={styles.postAuthorMeta}>
              <Text style={styles.postAuthor}>{post.authorName}</Text>
              <Text style={styles.postAuthorSub}>{post.authorSecondaryInfo}</Text>
            </View>
          </View>
          <Text style={styles.postDate}>{formatDate(post.created_at)}</Text>
        </View>
        {post.authorBioPreview ? (
          <Text style={styles.postAuthorBio} numberOfLines={2}>
            {post.authorBioPreview}
          </Text>
        ) : null}
        <Text style={styles.postTitle}>{post.title}</Text>
        <Text style={styles.postBody}>{post.description}</Text>

        {post.media_url && post.media_type === 'photo' ? (
          <Image source={{ uri: post.media_url }} style={styles.postImage} resizeMode="cover" />
        ) : null}

        {post.media_url && post.media_type === 'video' ? (
          <View style={styles.videoPlaceholder}>
            <Text style={styles.videoText}>Video</Text>
            <Pressable onPress={() => openExternalUrl(post.media_url)}>
              <Text style={styles.videoUrl}>Videoyu ac</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    ));
  };

  const renderDashboardMetricCards = (items) => (
    <View style={styles.dashboardMetricsRow}>
      {items.map((item) => (
        <View key={item.key} style={styles.dashboardMetricCard}>
          <Text style={styles.dashboardMetricLabel}>{item.label}</Text>
          <Text style={styles.dashboardMetricValue}>{item.value}</Text>
          {item.helper ? <Text style={styles.dashboardMetricHelper}>{item.helper}</Text> : null}
        </View>
      ))}
    </View>
  );

  const renderDashboardEmptyState = ({ title, description, actionLabel, onPress }) => (
    <View style={styles.dashboardEmptyCard}>
      <View style={styles.dashboardEmptyIconWrap}>
        <MaterialCommunityIcons name="star-four-points-outline" size={20} color="#2fa866" />
      </View>
      <Text style={styles.dashboardEmptyTitle}>{title}</Text>
      <Text style={styles.dashboardEmptyDescription}>{description}</Text>
      {actionLabel ? (
        <Pressable onPress={onPress} style={styles.dashboardGhostButton}>
          <Text style={styles.dashboardGhostButtonText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const renderExploreModeCard = ({ title, subtitle, options, activeMode, onChange, onRefresh }) => (
    <View style={styles.roleSwitchCard}>
      <View style={styles.rowBetween}>
        <View style={styles.roleSwitchHead}>
          <Text style={styles.roleSwitchTitle}>{title}</Text>
          <Text style={styles.roleSwitchSubtitle}>{subtitle}</Text>
        </View>
        <Pressable
          onPress={onRefresh}
          style={[
            styles.roleSwitchRefresh,
            {
              backgroundColor: roleTheme.accentSoft,
              borderColor: roleTheme.accentBorder
            }
          ]}
        >
          <MaterialCommunityIcons name="refresh" size={16} color={roleTheme.accentDark} />
          <Text style={[styles.roleSwitchRefreshText, { color: roleTheme.accentDark }]}>Yenile</Text>
        </Pressable>
      </View>
      <View style={styles.roleSwitchModeRow}>
        {options.map((option) => {
          const isActive = activeMode === option.key;
          return (
            <Pressable
              key={option.key}
              onPress={() => onChange(option.key)}
              style={[
                styles.roleSwitchModeButton,
                isActive && [styles.roleSwitchModeButtonActive, { backgroundColor: roleTheme.accentDark, borderColor: roleTheme.accentDark }]
              ]}
            >
              <MaterialCommunityIcons
                name={option.icon}
                size={16}
                color={isActive ? '#f8fdf7' : roleTheme.accentDark}
              />
              <Text
                style={[
                  styles.roleSwitchModeText,
                  { color: roleTheme.accentDark },
                  isActive && styles.roleSwitchModeTextActive
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const renderProfileHeroCard = () => {
    const ownListingsCount = listings.filter((item) => item.advertiser_id === session.user.id).length;
    const acceptedOffers = incomingOffers.filter((item) => item.status === 'accepted').length;
    const pendingOffers = incomingOffers.filter((item) => item.status === 'pending').length;
    const advertiserPendingOffers = outgoingOffers.filter((item) => item.status === 'pending').length;
    const roleTag = isAdvertiserLike ? 'Reklam Veren' : 'Reklam Alan';
    const roleSubtitle = isAdvertiserLike
      ? `${adDraft.companyName || 'Marka hesabı'}${adDraft.sector ? `, ${adDraft.sector}` : ''}`
      : `${incomingOffers.length} teklif • ${acceptedOffers} kabul edilen iş`;
    const statusLine = profile.profileCompleted
      ? 'Profilin doğrulandı'
      : 'Profilini tamamlayarak görünürlüğünü artır';
    const metrics = isAdvertiserLike
      ? [
          { key: 'listings', label: 'Aktif Kampanya', value: String(ownListingsCount) },
          { key: 'apps', label: 'Gelen Başvuru', value: String(advertiserApplications.length) },
          { key: 'offers', label: 'Bekleyen Teklif', value: String(advertiserPendingOffers) }
        ]
      : [
          { key: 'campaigns', label: 'Yeni Kampanya', value: String(listings.length) },
          { key: 'offers', label: 'Gelen Teklif', value: String(incomingOffers.length) },
          { key: 'pending', label: 'Beklemede', value: String(pendingOffers) }
        ];

    return (
      <View style={[styles.profileHeroCard, styles.profileHeroCardCentered]}>
        <View style={[styles.profileHeroAvatarRing, { borderColor: roleTheme.accentBorder }]}>
          <Image source={{ uri: profileAvatarUrl }} style={styles.profileHeroAvatar} />
        </View>
        <Text style={styles.profileHeroNameCentered}>{profileDisplayName}</Text>
        <Text style={styles.profileHeroSubCentered}>{roleSubtitle}</Text>
        <View
          style={[
            styles.profileHeroEmailPill,
            {
              backgroundColor: roleTheme.accentSoft,
              borderColor: roleTheme.accentBorder
            }
          ]}
        >
          <Text style={[styles.profileHeroEmailText, { color: roleTheme.accentDark }]}>
            {session.user.email}
          </Text>
        </View>
        <View
          style={[
            styles.profileHeroRoleBadge,
            { backgroundColor: roleTheme.accentSoft, alignSelf: 'center' }
          ]}
        >
          <Text style={[styles.profileHeroRoleBadgeText, { color: roleTheme.accentDark }]}>
            {roleTag}
          </Text>
        </View>
        <View style={styles.profileHeroMetricRow}>
          {metrics.map((item) => (
            <View key={item.key} style={styles.profileHeroMetricItem}>
              <Text style={styles.profileHeroMetricValue}>{item.value}</Text>
              <Text style={styles.profileHeroMetricLabel}>{item.label}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.profileHeroStatus}>{statusLine}</Text>
        <Pressable
          onPress={() => setIsPersonalInfoOpen((prev) => !prev)}
          style={[
            styles.primaryButton,
            styles.profileHeroEditButton,
            {
              backgroundColor: roleTheme.accent
            }
          ]}
        >
          <Text style={styles.primaryButtonText}>
            {isPersonalInfoOpen ? 'Düzenlemeyi Kapat' : 'Profili Düzenle'}
          </Text>
        </Pressable>
      </View>
    );
  };

  const renderProfileActionSections = () => {
    const ownListingsCount = listings.filter((item) => item.advertiser_id === session.user.id).length;
    const openOffersCount = incomingOffers.filter((item) => item.status === 'pending').length;
    const profileActions = isAdvertiserLike
      ? [
          {
            key: 'profile',
            icon: 'account-edit-outline',
            title: 'Profil Bilgileri',
            subtitle: 'Hesap ve marka bilgilerini düzenle',
            onPress: () => setIsPersonalInfoOpen(true)
          },
          {
            key: 'listings',
            icon: 'bullhorn-variant-outline',
            title: 'İlanlarım',
            subtitle: `${ownListingsCount} aktif ilan`,
            onPress: () => {
              setActiveTab('explore');
              setAdvertiserExploreMode('listings');
            }
          },
          {
            key: 'discover',
            icon: 'compass-outline',
            title: 'Creator Keşfet',
            subtitle: 'Yeni creator ve ilan akışını incele',
            onPress: () => {
              setActiveTab('explore');
              setAdvertiserExploreMode('discover');
            }
          }
        ]
      : [
          {
            key: 'profile',
            icon: 'account-edit-outline',
            title: 'Profil Bilgileri',
            subtitle: 'Kişisel profil detaylarını güncelle',
            onPress: () => setIsPersonalInfoOpen(true)
          },
          {
            key: 'campaigns',
            icon: 'briefcase-outline',
            title: 'Kampanyaları Gör',
            subtitle: `${listings.length} açık kampanya`,
            onPress: () => {
              setActiveTab('explore');
              setCreatorExploreMode('campaigns');
            }
          },
          {
            key: 'offers',
            icon: 'email-outline',
            title: 'Tekliflerim',
            subtitle: `${openOffersCount} teklif beklemede`,
            onPress: () => {
              setActiveTab('explore');
              setCreatorExploreMode('offers');
            }
          }
        ];

    const dynamicCategories = isAdvertiserLike
      ? [adDraft.sector, adDraft.campaignType, adDraft.preferredPlatform, adDraft.contentStyle].filter(
          Boolean
        )
      : Array.from(
          new Set(
            [
              ...incomingOffers.map((item) => item.preferred_platform),
              ...listings.map((item) => item.platform)
            ]
              .map((item) => String(item ?? '').trim())
              .filter(Boolean)
          )
        ).slice(0, 6);
    const fallbackCategories = isAdvertiserLike
      ? ['Moda', 'Güzellik', 'Teknoloji', 'Seyahat']
      : ['UGC', 'Reels', 'Lifestyle', 'Teknoloji'];
    const categoryItems = dynamicCategories.length > 0 ? dynamicCategories : fallbackCategories;

    return (
      <>
        <View style={styles.profileActionCard}>
          <Text style={styles.profileActionTitle}>Profesyonel Aksiyonlar</Text>
          {profileActions.map((item) => (
            <Pressable key={item.key} onPress={item.onPress} style={styles.profileActionItem}>
              <View
                style={[
                  styles.profileActionIconWrap,
                  { backgroundColor: roleTheme.accentSoft, borderColor: roleTheme.accentBorder }
                ]}
              >
                <MaterialCommunityIcons name={item.icon} size={18} color={roleTheme.accentDark} />
              </View>
              <View style={styles.profileActionMeta}>
                <Text style={styles.profileActionItemTitle}>{item.title}</Text>
                <Text style={styles.profileActionItemSub}>{item.subtitle}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color="#8aa296" />
            </Pressable>
          ))}
        </View>

        <View style={styles.profileCategoryCard}>
          <Text style={styles.profileCategoryTitle}>
            {isAdvertiserLike
              ? 'Çalışmak İstediğin Creator Kategorileri'
              : 'Öne Çıkardığın İçerik Alanları'}
          </Text>
          <View style={styles.profileCategoryRow}>
            {categoryItems.map((item) => (
              <View
                key={`${profile.accountType ?? 'user'}-${item}`}
                style={[
                  styles.profileCategoryChip,
                  {
                    backgroundColor: roleTheme.accentSoft,
                    borderColor: roleTheme.accentBorder
                  }
                ]}
              >
                <Text style={[styles.profileCategoryChipText, { color: roleTheme.accentDark }]}>
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </>
    );
  };

  const renderBrandHomeTab = () => {
    const ownListings = listings.filter((item) => item.advertiser_id === session.user.id);
    const pendingOutgoingOffers = outgoingOffers.filter((item) => item.status === 'pending').length;

    const recentActivities = [
      ...ownListings.slice(0, 4).map((item) => ({
        id: `listing-${item.id}`,
        title: `İlan yayınlandı: ${item.title}`,
        subtitle: `${item.platform} • ${formatPrice(item.budget)}`,
        createdAt: item.created_at
      })),
      ...advertiserApplications.slice(0, 4).map((item) => ({
        id: `application-${item.id}`,
        title: `Yeni başvuru: ${item.creatorName}`,
        subtitle: `${item.listingTitle} • ${getListingApplicationMeta(item.status).label}`,
        createdAt: item.created_at
      })),
      ...outgoingOffers.slice(0, 4).map((item) => ({
        id: `offer-${item.id}`,
        title: `Teklif gönderildi: ${item.influencerName}`,
        subtitle: `${item.offer_title} • ${getOfferStatusMeta(item.status).label}`,
        createdAt: item.created_at
      }))
    ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);

    const suggestedCreators = influencers.slice(0, 4);
    const hasBrandData =
      ownListings.length > 0 || advertiserApplications.length > 0 || outgoingOffers.length > 0;

    return (
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <View style={[styles.dashboardHeroCard, styles.dashboardHeroCardBrand]}>
          <View style={styles.dashboardHeroGlow} />
          <Text style={[styles.dashboardHeroBadge, styles.dashboardHeroBadgeBrand]}>Reklam Veren Paneli</Text>
          <Text style={styles.dashboardHeroTitle}>Hoş geldin, {profileDisplayName}</Text>
          <Text style={styles.dashboardHeroSubtitle}>
            Kampanyalarını, başvuruları ve teklif sürecini tek ekrandan yönetebilirsin.
          </Text>
          <Pressable
            onPress={() => {
              loadListings();
              loadAdvertiserListingApplications();
              loadOutgoingOffers();
              loadInfluencers();
            }}
            style={styles.dashboardHeroLink}
          >
            <Text style={styles.dashboardHeroLinkText}>Paneli yenile</Text>
            <MaterialCommunityIcons name="refresh" size={15} color="#dff7e8" />
          </Pressable>
        </View>

        {renderDashboardMetricCards([
          {
            key: 'active-campaigns',
            label: 'Aktif Kampanyalar',
            value: isListingsLoading ? '...' : String(ownListings.length)
          },
          {
            key: 'incoming-apps',
            label: 'Gelen Başvurular',
            value: isAdvertiserApplicationsLoading ? '...' : String(advertiserApplications.length)
          },
          {
            key: 'pending-offers',
            label: 'Bekleyen Teklifler',
            value: isOutgoingOffersLoading ? '...' : String(pendingOutgoingOffers)
          }
        ])}

        <View style={styles.dashboardSectionCard}>
          <Text style={styles.dashboardSectionTitle}>Hızlı Aksiyonlar</Text>
          <View style={styles.dashboardActionsRow}>
            <Pressable
              onPress={() => {
                setActiveTab('explore');
                setIsListingFormOpen(true);
              }}
              style={[styles.dashboardActionButton, styles.dashboardActionPrimary, styles.dashboardActionPrimaryBrand]}
            >
              <MaterialCommunityIcons name="plus-circle-outline" size={18} color="#f8fdf7" />
              <Text style={styles.dashboardActionPrimaryText}>Yeni Kampanya Oluştur</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setSearchQuery('');
                setActiveTab('explore');
              }}
              style={[styles.dashboardActionButton, styles.dashboardActionSecondary]}
            >
              <MaterialCommunityIcons name="compass-outline" size={18} color="#1f3a2f" />
              <Text style={styles.dashboardActionSecondaryText}>Creator Keşfet</Text>
            </Pressable>
          </View>
        </View>

        {!hasBrandData ? (
          renderDashboardEmptyState({
            title: 'Henüz panel verin oluşmadı',
            description:
              'İlk kampanyanı oluşturduğunda burası son aktiviteler ve başvuru özetleriyle dolacak.',
            actionLabel: 'İlk Kampanyayı Oluştur',
            onPress: () => {
              setActiveTab('explore');
              setIsListingFormOpen(true);
            }
          })
        ) : (
          <View style={styles.dashboardSectionCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.dashboardSectionTitle}>Son Aktiviteler</Text>
              <Pressable
                onPress={() => {
                  loadListings();
                  loadAdvertiserListingApplications();
                  loadOutgoingOffers();
                }}
              >
                <Text style={styles.linkText}>Yenile</Text>
              </Pressable>
            </View>

            {recentActivities.length === 0 ? (
              <Text style={styles.dashboardMutedText}>Henüz gösterilecek aktivite bulunmuyor.</Text>
            ) : (
              recentActivities.map((item) => (
                <View key={item.id} style={styles.dashboardActivityRow}>
                  <View style={styles.dashboardActivityDot} />
                  <View style={styles.dashboardActivityBody}>
                    <Text style={styles.dashboardActivityTitle}>{item.title}</Text>
                    <Text style={styles.dashboardActivitySubtitle}>{item.subtitle}</Text>
                  </View>
                  <Text style={styles.dashboardActivityDate}>{formatDate(item.createdAt)}</Text>
                </View>
              ))
            )}
          </View>
        )}

        <View style={styles.dashboardSectionCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.dashboardSectionTitle}>Önerilen Creatorlar</Text>
            <Pressable
              onPress={() => {
                setSearchQuery('');
                setActiveTab('explore');
              }}
            >
              <Text style={styles.linkText}>Tümünü Gör</Text>
            </Pressable>
          </View>

          {isInfluencersLoading ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator size="small" color="#2fa866" />
            </View>
          ) : null}

          {!isInfluencersLoading && suggestedCreators.length === 0 ? (
            <Text style={styles.dashboardMutedText}>Sana uygun creator önerisi henüz yok.</Text>
          ) : null}

          {!isInfluencersLoading
            ? suggestedCreators.map((influencer) => (
                <View key={`suggested-${influencer.id}`} style={styles.dashboardCreatorRow}>
                  <Image source={{ uri: influencer.avatarUrl }} style={styles.dashboardCreatorAvatar} />
                  <View style={styles.dashboardCreatorMeta}>
                    <Text style={styles.dashboardCreatorName}>{influencer.fullName}</Text>
                    <Text style={styles.dashboardCreatorSub}>
                      {influencer.platforms.join(' / ')} • {formatCompactNumber(influencer.followersCount)} takipçi
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      openOfferFormForInfluencer(influencer);
                      setActiveTab('explore');
                    }}
                    style={styles.dashboardMiniCta}
                  >
                    <Text style={styles.dashboardMiniCtaText}>Teklif</Text>
                  </Pressable>
                </View>
              ))
            : null}
        </View>
      </ScrollView>
    );
  };

  const renderCreatorHomeTab = () => {
    const acceptedOffers = incomingOffers.filter((item) => item.status === 'accepted').length;
    const suggestedListings = listings.slice(0, 5);
    const profileChecks = [
      Boolean(profile.accountType),
      Boolean(profile.fullName?.trim()),
      Boolean(profile.bio?.trim()),
      Boolean(profile.profileCompleted)
    ];
    const profileCompletionRate = Math.round(
      (profileChecks.filter(Boolean).length / profileChecks.length) * 100
    );
    const hasCreatorData = listings.length > 0 || incomingOffers.length > 0;

    return (
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <View style={[styles.dashboardHeroCard, styles.dashboardHeroCardCreator]}>
          <View style={styles.dashboardHeroGlow} />
          <Text style={[styles.dashboardHeroBadge, styles.dashboardHeroBadgeCreator]}>Reklam Alan Paneli</Text>
          <Text style={styles.dashboardHeroTitle}>Hoş geldin, {profileDisplayName}</Text>
          <Text style={styles.dashboardHeroSubtitle}>
            Yeni kampanyaları keşfet, tekliflerini takip et ve iş birliklerini büyüt.
          </Text>
          <Pressable
            onPress={() => {
              loadListings();
              loadIncomingOffers();
              loadCreatorListingApplications();
            }}
            style={styles.dashboardHeroLink}
          >
            <Text style={styles.dashboardHeroLinkText}>Paneli yenile</Text>
            <MaterialCommunityIcons name="refresh" size={15} color="#dff7e8" />
          </Pressable>
        </View>

        {renderDashboardMetricCards([
          {
            key: 'new-campaigns',
            label: 'Yeni Kampanyalar',
            value: isListingsLoading ? '...' : String(listings.length)
          },
          {
            key: 'incoming-offers',
            label: 'Gelen Teklifler',
            value: isIncomingOffersLoading ? '...' : String(incomingOffers.length)
          },
          {
            key: 'accepted-jobs',
            label: 'Kabul Edilen İşler',
            value: isIncomingOffersLoading ? '...' : String(acceptedOffers)
          }
        ])}

        <View style={styles.dashboardSectionCard}>
          <Text style={styles.dashboardSectionTitle}>Hızlı Aksiyonlar</Text>
          <View style={styles.dashboardActionsRow}>
            <Pressable
              onPress={() => setActiveTab('profile')}
              style={[styles.dashboardActionButton, styles.dashboardActionPrimary, styles.dashboardActionPrimaryCreator]}
            >
              <MaterialCommunityIcons name="account-cog-outline" size={18} color="#f8fdf7" />
              <Text style={styles.dashboardActionPrimaryText}>Profili Düzenle</Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveTab('explore')}
              style={[styles.dashboardActionButton, styles.dashboardActionSecondary]}
            >
              <MaterialCommunityIcons name="magnify" size={18} color="#1f3a2f" />
              <Text style={styles.dashboardActionSecondaryText}>Kampanya Keşfet</Text>
            </Pressable>
          </View>
        </View>

        {!hasCreatorData ? (
          renderDashboardEmptyState({
            title: 'Sana uygun içerikler yolda',
            description:
              'Şu an aktif kampanya veya teklif görünmüyor. Keşfet ekranını düzenli kontrol ederek ilk başvurunu yapabilirsin.',
            actionLabel: 'Keşfete Git',
            onPress: () => setActiveTab('explore')
          })
        ) : null}

        <View style={styles.dashboardSectionCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.dashboardSectionTitle}>Sana Uygun Kampanyalar</Text>
            <Pressable onPress={() => setActiveTab('explore')}>
              <Text style={styles.linkText}>Tümünü Gör</Text>
            </Pressable>
          </View>

          {isListingsLoading ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator size="small" color="#2fa866" />
            </View>
          ) : null}

          {!isListingsLoading && suggestedListings.length === 0 ? (
            <Text style={styles.dashboardMutedText}>Şu anda açık kampanya bulunmuyor.</Text>
          ) : null}

          {!isListingsLoading
            ? suggestedListings.map((listing) => {
                const applicationStatus = creatorListingApplications[listing.id];
                const applyMeta = getListingApplicationMeta(applicationStatus);
                const isAlreadyApplied =
                  applicationStatus && applicationStatus !== 'rejected' && applicationStatus !== 'withdrawn';

                return (
                  <View key={`home-listing-${listing.id}`} style={styles.dashboardCampaignRow}>
                    <View style={styles.dashboardCampaignMeta}>
                      <Text style={styles.dashboardCampaignTitle}>{listing.title}</Text>
                      <Text style={styles.dashboardCampaignSub}>
                        {listing.advertiserName} • {listing.platform} • {formatPrice(listing.budget)}
                      </Text>
                    </View>
                    {isAlreadyApplied ? (
                      <View style={[styles.dashboardCampaignStatus, applyMeta.style]}>
                        <Text style={styles.dashboardCampaignStatusText}>{applyMeta.label}</Text>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => applyToListing(listing)}
                        style={styles.dashboardMiniCta}
                        disabled={listingApplyingId === listing.id || isCreatorApplicationsLoading}
                      >
                        {listingApplyingId === listing.id ? (
                          <ActivityIndicator color="#f8fdf7" size="small" />
                        ) : (
                          <Text style={styles.dashboardMiniCtaText}>Başvur</Text>
                        )}
                      </Pressable>
                    )}
                  </View>
                );
              })
            : null}
        </View>

        <View style={styles.dashboardSectionCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.dashboardSectionTitle}>Profil Tamamlama</Text>
            <Text style={styles.dashboardProgressValue}>{profileCompletionRate}%</Text>
          </View>
          <Text style={styles.dashboardMutedText}>
            Profilin ne kadar dolu olursa teklif alma olasılığın o kadar artar.
          </Text>
          <View style={styles.dashboardProgressTrack}>
            <View style={[styles.dashboardProgressFill, { width: `${profileCompletionRate}%` }]} />
          </View>
          <Pressable
            onPress={() => setActiveTab('profile')}
            style={[styles.dashboardGhostButton, styles.dashboardGhostButtonCompact]}
          >
            <Text style={styles.dashboardGhostButtonText}>Profili Tamamla</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  };

  const renderHomeTab = () => {
    if (isAdvertiserLike) {
      return renderBrandHomeTab();
    }

    if (profile.accountType === 'influencer') {
      return renderCreatorHomeTab();
    }

    return (
      <ScrollView contentContainerStyle={styles.contentContainer}>
        {renderDashboardEmptyState({
          title: 'Rol seçimi bekleniyor',
          description: 'Devam edebilmek için önce bir hesap tipi seçmelisin.',
          actionLabel: 'Profiline Git',
          onPress: () => setActiveTab('profile')
        })}
      </ScrollView>
    );
  };

  const handleViewInfluencerProfile = (influencer) => {
    Alert.alert(
      influencer.fullName,
      [
        `Platform: ${influencer.platforms.join(', ')}`,
        `Takipci: ${formatCompactNumber(influencer.followersCount)}`,
        `Etkilesim Orani: %${influencer.engagementRate.toFixed(1)}`,
        `Ortalama Reklam Fiyati: ${formatPrice(influencer.averagePrice)}`,
        influencer.categories.length > 0
          ? `Kategori: ${influencer.categories.join(', ')}`
          : 'Kategori: Belirtilmedi'
      ].join('\n')
    );
  };

  const closeOfferForm = () => {
    setIsOfferFormOpen(false);
    setSelectedInfluencer(null);
    setOfferDraft(getDefaultOfferDraft(null));
    setIsOfferSending(false);
  };

  const openOfferFormForInfluencer = (influencer, draftOverrides = {}) => {
    if (!influencer?.id) {
      return;
    }

    const baseDraft = getDefaultOfferDraft(influencer);
    setSelectedInfluencer(influencer);
    setOfferDraft({ ...baseDraft, ...draftOverrides });
    setIsOfferFormOpen(true);
  };

  const handleSendOffer = (influencer) => {
    if (profile.accountType !== 'advertiser') {
      Alert.alert('Yetki siniri', 'Teklif gonderme ozelligi sadece reklam veren hesaplar icin.');
      return;
    }

    openOfferFormForInfluencer(influencer);
  };

  const validateOfferDraft = () => {
    if (!selectedInfluencer?.id) {
      return 'Influencer secimi bulunamadi.';
    }
    if (!offerDraft.title.trim()) {
      return 'Teklif basligi zorunlu.';
    }
    if (!offerDraft.brief.trim()) {
      return 'Teklif aciklamasi zorunlu.';
    }

    const budgetValue = toNumberOrNull(offerDraft.budget);
    if (budgetValue == null || budgetValue <= 0) {
      return 'Butce zorunlu ve 0dan buyuk olmali.';
    }

    return null;
  };

  const submitOffer = async () => {
    if (profile.accountType !== 'advertiser') {
      Alert.alert('Yetki siniri', 'Teklif gonderme ozelligi sadece reklam veren hesaplar icin.');
      return;
    }

    const validationError = validateOfferDraft();
    if (validationError) {
      Alert.alert('Eksik bilgi', validationError);
      return;
    }

    const influencerId = selectedInfluencer.id;
    const influencerName = selectedInfluencer.fullName;
    setIsOfferSending(true);

    const payload = {
      advertiser_id: session.user.id,
      influencer_id: influencerId,
      offer_title: offerDraft.title.trim(),
      offer_brief: offerDraft.brief.trim(),
      budget: toNumberOrNull(offerDraft.budget),
      preferred_platform: offerDraft.preferredPlatform.trim() || null,
      campaign_type: offerDraft.campaignType.trim() || null,
      campaign_duration: offerDraft.campaignDuration.trim() || null
    };

    const { error } = await supabase.from('campaign_offers').insert(payload);

    setIsOfferSending(false);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Teklif gonderilemedi', error.message);
      }
      return;
    }

    closeOfferForm();
    Alert.alert('Basarili', `${influencerName} icin teklif gonderildi.`);
  };

  const closeListingForm = () => {
    setIsListingFormOpen(false);
    setIsListingCreating(false);
    setListingDraft(getDefaultListingDraft());
  };

  const validateListingDraft = () => {
    if (!listingDraft.title.trim()) {
      return 'Ilan basligi zorunlu.';
    }

    if (toInt(listingDraft.minFollowers) <= 0) {
      return 'Minimum takipci sayisi zorunlu.';
    }

    const budgetValue = toNumberOrNull(listingDraft.budget);
    if (budgetValue == null || budgetValue <= 0) {
      return 'Butce zorunlu ve 0dan buyuk olmali.';
    }

    if (!listingDraft.platform.trim()) {
      return 'Platform bilgisi zorunlu.';
    }

    return null;
  };

  const insertCampaignListing = async ({ title, minFollowers, budget, platform }) => {
    const payload = {
      advertiser_id: session.user.id,
      title: title.trim(),
      min_followers: Math.max(0, toInt(String(minFollowers))),
      budget: Number(budget),
      platform: platform.trim(),
      status: 'open'
    };

    const { data, error } = await supabase
      .from('campaign_listings')
      .insert(payload)
      .select('id, title, platform, budget, created_at')
      .maybeSingle();

    return { data, error };
  };

  const createCampaignListing = async () => {
    if (!isAdvertiserLike) {
      Alert.alert('Yetki siniri', 'Ilan acma ozelligi sadece reklam veren hesaplar icin.');
      return;
    }

    const validationError = validateListingDraft();
    if (validationError) {
      Alert.alert('Eksik bilgi', validationError);
      return;
    }

    setIsListingCreating(true);

    const { error } = await insertCampaignListing({
      title: listingDraft.title,
      minFollowers: listingDraft.minFollowers,
      budget: toNumberOrNull(listingDraft.budget),
      platform: listingDraft.platform
    });

    setIsListingCreating(false);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Ilan acilamadi', error.message);
      }
      return;
    }

    closeListingForm();
    loadListings();
    Alert.alert('Basarili', 'Ilanin yayinlandi.');
  };

  const createCampaignListingFromRefinedHome = async ({
    title,
    platform,
    budget,
    minFollowers = 0
  }) => {
    if (!isAdvertiserLike) {
      return { ok: false, error: 'Bu işlem sadece reklam veren hesaplarda kullanılabilir.' };
    }

    if (!profile.profileCompleted) {
      setActiveTab('profile');
      return {
        ok: false,
        error:
          'Profil tamamlanmadan kampanya oluşturulamaz. Profil sekmesinden bilgilerini kaydedip tekrar dene.'
      };
    }

    if (!String(title ?? '').trim()) {
      return { ok: false, error: 'Kampanya adı zorunlu.' };
    }

    if (!String(platform ?? '').trim()) {
      return { ok: false, error: 'Platform bilgisi zorunlu.' };
    }

    const normalizedBudget = Number(budget);
    if (!Number.isFinite(normalizedBudget) || normalizedBudget <= 0) {
      return { ok: false, error: 'Bütçe 0’dan büyük bir sayı olmalı.' };
    }

    setIsListingCreating(true);
    const { data, error } = await insertCampaignListing({
      title,
      minFollowers,
      budget: normalizedBudget,
      platform
    });
    setIsListingCreating(false);

    if (error) {
      if (!showSchemaAlert(error)) {
        const normalizedMessage = String(error?.message ?? '').toLowerCase();
        const isRlsIssue =
          String(error?.code ?? '') === '42501' || normalizedMessage.includes('row-level security');

        if (isRlsIssue) {
          return {
            ok: false,
            error:
              'Supabase izinleri bu hesabı kampanya açmaya yetkili görmüyor. account_type=advertiser/agency ve profile_completed=true olmalı.'
          };
        }

        return { ok: false, error: error.message };
      }

      return { ok: false };
    }

    await loadListings();
    await loadAdvertiserListingApplications();

    return { ok: true, listingId: data?.id, createdAt: data?.created_at };
  };

  const getListingApplicationMeta = (status) => {
    if (status === 'accepted') {
      return { label: 'Kabul Edildi', style: styles.listingApplyInfoAccepted };
    }
    if (status === 'rejected') {
      return { label: 'Reddedildi', style: styles.listingApplyInfoRejected };
    }
    if (status === 'withdrawn') {
      return { label: 'Geri Cekildi', style: styles.listingApplyInfoMuted };
    }
    if (status === 'pending') {
      return { label: 'Basvuruldu', style: styles.listingApplyInfoPending };
    }
    return { label: 'Basvur', style: styles.listingApplyInfoPending };
  };

  const applyToListing = async (listing) => {
    if (profile.accountType !== 'influencer') {
      Alert.alert('Yetki siniri', 'Basvuru ozelligi sadece reklam alan hesaplar icin acik.');
      return;
    }

    if (!listing?.id) {
      return;
    }

    const currentStatus = creatorListingApplications[listing.id];
    if (currentStatus && currentStatus !== 'rejected' && currentStatus !== 'withdrawn') {
      Alert.alert('Bilgi', 'Bu ilana zaten basvurdun.');
      return;
    }

    setListingApplyingId(listing.id);

    let error = null;

    if (currentStatus === 'rejected' || currentStatus === 'withdrawn') {
      const { error: updateError } = await supabase
        .from('campaign_listing_applications')
        .update({ status: 'pending', updated_at: new Date().toISOString() })
        .eq('listing_id', listing.id)
        .eq('creator_id', session.user.id);
      error = updateError;
    } else {
      const { error: insertError } = await supabase.from('campaign_listing_applications').insert({
        listing_id: listing.id,
        creator_id: session.user.id,
        status: 'pending'
      });
      error = insertError;
    }

    setListingApplyingId(null);

    if (error) {
      const code = error?.code ?? '';
      const message = String(error?.message ?? '').toLowerCase();
      const isDuplicate = code === '23505' || message.includes('duplicate key');

      if (isDuplicate) {
        loadCreatorListingApplications();
        Alert.alert('Bilgi', 'Bu ilana daha once basvurmussun.');
        return;
      }

      if (!showSchemaAlert(error)) {
        Alert.alert('Basvuru gonderilemedi', error.message);
      }
      return;
    }

    setCreatorListingApplications((prev) => ({ ...prev, [listing.id]: 'pending' }));
    Alert.alert('Basarili', 'Basvurun reklam verene iletildi.');
  };

  const getOfferStatusMeta = (status) => {
    if (status === 'accepted') {
      return { label: 'Kabul Edildi', style: styles.offerBadgeAccepted };
    }
    if (status === 'rejected') {
      return { label: 'Reddedildi', style: styles.offerBadgeRejected };
    }
    if (status === 'withdrawn') {
      return { label: 'Geri Cekildi', style: styles.offerBadgeMuted };
    }
    return { label: 'Beklemede', style: styles.offerBadgePending };
  };

  const updateIncomingOfferStatus = async (offerId, nextStatus) => {
    if (profile.accountType !== 'influencer') {
      Alert.alert('Yetki siniri', 'Teklif durumu sadece reklam alan hesapta guncellenebilir.');
      return;
    }

    setStatusUpdatingOfferId(offerId);

    const { error } = await supabase
      .from('campaign_offers')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', offerId)
      .eq('influencer_id', session.user.id);

    setStatusUpdatingOfferId(null);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Teklif guncellenemedi', error.message);
      }
      return;
    }

    setIncomingOffers((prev) =>
      prev.map((offer) => (offer.id === offerId ? { ...offer, status: nextStatus } : offer))
    );
  };

  const updateAdvertiserApplicationStatus = async (applicationId, nextStatus) => {
    if (!isAdvertiserLike) {
      Alert.alert('Yetki siniri', 'Bu islem sadece reklam veren hesaplarda acik.');
      return;
    }

    setAdvertiserApplicationUpdatingId(applicationId);

    const { error } = await supabase
      .from('campaign_listing_applications')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', applicationId);

    setAdvertiserApplicationUpdatingId(null);

    if (error) {
      if (!showSchemaAlert(error)) {
        Alert.alert('Basvuru guncellenemedi', error.message);
      }
      return;
    }

    setAdvertiserApplications((prev) =>
      prev.map((item) => (item.id === applicationId ? { ...item, status: nextStatus } : item))
    );
  };

  const createInfluencerFromApplication = (application) => {
    const inferredPlatforms = (application.creatorPlatforms || '')
      .split('/')
      .map((item) => item.trim())
      .filter(Boolean);

    return {
      id: application.creator_id,
      fullName: application.creatorName || 'Creator',
      platforms:
        inferredPlatforms.length > 0
          ? inferredPlatforms
          : [application.listingPlatform || 'Instagram'],
      averagePrice: application.creatorAveragePrice,
      avatarUrl: application.creatorAvatarUrl
    };
  };

  const quickOfferFromApplication = (application) => {
    if (profile.accountType !== 'advertiser') {
      Alert.alert('Yetki siniri', 'Bu islem sadece reklam veren hesapta acik.');
      return;
    }

    const influencer = createInfluencerFromApplication(application);
    const suggestedTitle = `${application.listingTitle} - Teklif`;
    const budgetFromListing =
      application.listingBudget != null ? String(application.listingBudget) : undefined;

    openOfferFormForInfluencer(influencer, {
      title: suggestedTitle,
      budget:
        budgetFromListing ??
        (influencer.averagePrice != null ? String(Math.round(influencer.averagePrice)) : ''),
      preferredPlatform: application.listingPlatform || influencer.platforms[0] || ''
    });
  };

  const renderIncomingOffersSection = () => {
    if (isIncomingOffersLoading) {
      return (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#2fa866" />
        </View>
      );
    }

    if (incomingOffers.length === 0) {
      return (
        <View style={styles.card}>
          <Text style={styles.emptyText}>Henuz sana gelen teklif yok.</Text>
        </View>
      );
    }

    return incomingOffers.map((offer) => {
      const statusMeta = getOfferStatusMeta(offer.status);
      const isUpdating = statusUpdatingOfferId === offer.id;
      const offerSummary = [
        offer.preferred_platform ? `Platform: ${offer.preferred_platform}` : null,
        offer.campaign_type ? `Kampanya: ${offer.campaign_type}` : null,
        offer.campaign_duration ? `Sure: ${offer.campaign_duration}` : null
      ]
        .filter(Boolean)
        .join('  |  ');

      return (
        <View key={offer.id} style={styles.offerCard}>
          <View style={styles.rowBetween}>
            <View style={styles.offerHeaderBody}>
              <Text style={styles.offerAdvertiserName}>{offer.advertiserName}</Text>
              <Text style={styles.offerDate}>{formatDate(offer.created_at)}</Text>
            </View>
            <View style={[styles.offerBadge, statusMeta.style]}>
              <Text style={styles.offerBadgeText}>{statusMeta.label}</Text>
            </View>
          </View>

          <Text style={styles.offerTitle}>{offer.offer_title}</Text>
          <Text style={styles.offerBrief}>{offer.offer_brief}</Text>

          <View style={styles.offerMetaRow}>
            <Text style={styles.offerBudget}>{formatPrice(offer.budget)}</Text>
            {offerSummary ? <Text style={styles.offerSummary}>{offerSummary}</Text> : null}
          </View>

          {offer.status === 'pending' ? (
            <View style={styles.offerStatusActions}>
              <Pressable
                style={[styles.offerRejectButton, isUpdating && styles.buttonDisabled]}
                onPress={() => updateIncomingOfferStatus(offer.id, 'rejected')}
                disabled={isUpdating}
              >
                <Text style={styles.offerRejectButtonText}>Reddet</Text>
              </Pressable>
              <Pressable
                style={[styles.offerAcceptButton, isUpdating && styles.buttonDisabled]}
                onPress={() => updateIncomingOfferStatus(offer.id, 'accepted')}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator color="#f8fdf7" />
                ) : (
                  <Text style={styles.offerAcceptButtonText}>Kabul Et</Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </View>
      );
    });
  };

  const renderAdvertiserApplicationsSection = () => {
    if (isAdvertiserApplicationsLoading) {
      return (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#2fa866" />
        </View>
      );
    }

    if (advertiserApplications.length === 0) {
      return (
        <View style={styles.card}>
          <Text style={styles.emptyText}>Henuz ilanlarina basvuru gelmedi.</Text>
        </View>
      );
    }

    return advertiserApplications.map((application) => {
      const statusMeta = getListingApplicationMeta(application.status);
      const isUpdating = advertiserApplicationUpdatingId === application.id;

      return (
        <View key={application.id} style={styles.applicantCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.applicantListingTitle}>{application.listingTitle}</Text>
            <Text style={styles.applicantDate}>{formatDate(application.created_at)}</Text>
          </View>

          <View style={styles.applicantHeader}>
            <Image source={{ uri: application.creatorAvatarUrl }} style={styles.applicantAvatar} />
            <View style={styles.applicantHeaderBody}>
              <Text style={styles.applicantName}>{application.creatorName}</Text>
              <Text style={styles.applicantMeta}>{application.creatorPlatforms}</Text>
            </View>
            <View style={[styles.listingApplyInfo, statusMeta.style]}>
              <Text style={styles.listingApplyInfoText}>{statusMeta.label}</Text>
            </View>
          </View>

          <View style={styles.applicantInfoRow}>
            <Text style={styles.applicantInfoText}>
              Takipci: {formatCompactNumber(application.creatorFollowers)}
            </Text>
            <Text style={styles.applicantInfoText}>
              Ortalama Fiyat: {formatPrice(application.creatorAveragePrice)}
            </Text>
          </View>

          <View style={styles.applicantInfoRow}>
            <Text style={styles.applicantInfoText}>
              Ilan Kosulu: {formatCompactNumber(application.listingMinFollowers)}+ /{' '}
              {application.listingPlatform}
            </Text>
            <Text style={styles.applicantInfoText}>Ilan Butcesi: {formatPrice(application.listingBudget)}</Text>
          </View>

          <Pressable
            style={styles.applicantOfferButton}
            onPress={() => quickOfferFromApplication(application)}
          >
            <Text style={styles.applicantOfferButtonText}>Teklif Olustur</Text>
          </Pressable>

          {application.status === 'pending' ? (
            <View style={styles.applicantActionRow}>
              <Pressable
                style={[styles.applicantRejectButton, isUpdating && styles.buttonDisabled]}
                onPress={() => updateAdvertiserApplicationStatus(application.id, 'rejected')}
                disabled={isUpdating}
              >
                <Text style={styles.applicantRejectButtonText}>Reddet</Text>
              </Pressable>
              <Pressable
                style={[styles.applicantAcceptButton, isUpdating && styles.buttonDisabled]}
                onPress={() => updateAdvertiserApplicationStatus(application.id, 'accepted')}
                disabled={isUpdating}
              >
                {isUpdating ? (
                  <ActivityIndicator color="#f8fdf7" />
                ) : (
                  <Text style={styles.applicantAcceptButtonText}>Kabul Et</Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </View>
      );
    });
  };

  const renderListingCard = (listing, showApplyButton) => {
    const minFollowersText = `${formatCompactNumber(listing.min_followers)}+`;
    const applicationStatus = creatorListingApplications[listing.id];
    const applyMeta = getListingApplicationMeta(applicationStatus);
    const isApplying = listingApplyingId === listing.id;
    const isAlreadyApplied =
      applicationStatus && applicationStatus !== 'rejected' && applicationStatus !== 'withdrawn';

    return (
      <View key={listing.id} style={styles.listingCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.listingTitle}>{listing.title}</Text>
          <Text style={styles.listingDate}>{formatDate(listing.created_at)}</Text>
        </View>

        <Text style={styles.listingOwner}>{listing.advertiserName}</Text>

        <View style={styles.listingInfoRow}>
          <View style={styles.listingInfoChip}>
            <Text style={styles.listingInfoText}>Takipci: {minFollowersText}</Text>
          </View>
          <View style={styles.listingInfoChip}>
            <Text style={styles.listingInfoText}>Butce: {formatPrice(listing.budget)}</Text>
          </View>
          <View style={styles.listingInfoChip}>
            <Text style={styles.listingInfoText}>Platform: {listing.platform}</Text>
          </View>
        </View>

        {showApplyButton ? (
          <View style={styles.listingActionRow}>
            <View style={[styles.listingApplyInfo, applyMeta.style]}>
              <Text style={styles.listingApplyInfoText}>{applyMeta.label}</Text>
            </View>
            <Pressable
              onPress={() => applyToListing(listing)}
              style={[
                styles.listingApplyButton,
                (isApplying || isAlreadyApplied || isCreatorApplicationsLoading) &&
                  styles.buttonDisabled
              ]}
              disabled={isApplying || isAlreadyApplied || isCreatorApplicationsLoading}
            >
              {isApplying ? (
                <ActivityIndicator color="#f8fdf7" />
              ) : (
                <Text style={styles.listingApplyButtonText}>
                  {isAlreadyApplied ? 'Basvuruldu' : 'Basvur'}
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  };

  const renderFilterChips = (title, options, selectedValue, onSelect) => {
    return (
      <View style={styles.filterGroup}>
        <Text style={styles.filterGroupTitle}>{title}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipRow}
        >
          {options.map((option) => {
            const key = typeof option === 'string' ? option : option.key;
            const label = typeof option === 'string' ? option : option.label;
            const isActive = selectedValue === key;
            return (
              <Pressable
                key={key}
                onPress={() => onSelect(key)}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const renderInfluencerExploreTab = () => {
    const pendingCount = incomingOffers.filter((item) => item.status === 'pending').length;
    const acceptedCount = incomingOffers.filter((item) => item.status === 'accepted').length;

    return (
      <ScrollView contentContainerStyle={styles.contentContainer}>
        {renderExploreModeCard({
          title: 'Reklam Alan Keşfet',
          subtitle: 'Kampanyaları, tekliflerini ve topluluk akışını tek ekrandan yönet.',
          options: [
            { key: 'campaigns', label: 'Kampanyalar', icon: 'briefcase-outline' },
            { key: 'offers', label: 'Teklifler', icon: 'email-outline' },
            { key: 'feed', label: 'Akış', icon: 'view-list-outline' }
          ],
          activeMode: creatorExploreMode,
          onChange: setCreatorExploreMode,
          onRefresh: () => {
            loadListings();
            loadCreatorListingApplications();
            loadIncomingOffers();
            loadPosts();
          }
        })}

        {creatorExploreMode === 'campaigns' ? (
          <>
            <Text style={styles.subSectionTitle}>Sana Uygun Açık Kampanyalar</Text>
            {isListingsLoading ? (
              <View style={styles.loaderBox}>
                <ActivityIndicator size="large" color="#2fa866" />
              </View>
            ) : null}
            {!isListingsLoading && listings.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>Henüz açık kampanya yok.</Text>
              </View>
            ) : null}
            {!isListingsLoading ? listings.map((listing) => renderListingCard(listing, true)) : null}
          </>
        ) : null}

        {creatorExploreMode === 'offers' ? (
          <>
            <View style={styles.influencerSummaryCard}>
              <Text style={styles.cardTitle}>Gelen Teklif Özeti</Text>
              <Text style={styles.cardHint}>
                Bekleyen teklifleri hızlıca değerlendir, kabul ettiklerini iş planına al.
              </Text>
              <View style={styles.summaryRow}>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>Bekleyen</Text>
                  <Text style={styles.summaryMetricValue}>{pendingCount}</Text>
                </View>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>Kabul</Text>
                  <Text style={styles.summaryMetricValue}>{acceptedCount}</Text>
                </View>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>Toplam</Text>
                  <Text style={styles.summaryMetricValue}>{incomingOffers.length}</Text>
                </View>
              </View>
            </View>

            <Text style={styles.subSectionTitle}>Gelen Teklifler</Text>
            {renderIncomingOffersSection()}
          </>
        ) : null}

        {creatorExploreMode === 'feed' ? (
          <>
            <Text style={styles.subSectionTitle}>Keşfet Akışı</Text>
            {renderPostFeed()}
          </>
        ) : null}
      </ScrollView>
    );
  };

  const renderAdvertiserExploreTab = () => {
    const ownListings = listings.filter((item) => item.advertiser_id === session.user.id);
    const pendingApplications = advertiserApplications.filter((item) => item.status === 'pending').length;
    const acceptedApplications = advertiserApplications.filter((item) => item.status === 'accepted').length;
    const activeFilterCount = [
      searchQuery.trim().length > 0,
      platformFilter !== 'all',
      followersFilter !== 'all',
      categoryFilter !== 'Tum Kategoriler'
    ].filter(Boolean).length;
    const hasActiveFilters = activeFilterCount > 0;
    const clearAdvertiserFilters = () => {
      setSearchQuery('');
      setPlatformFilter('all');
      setFollowersFilter('all');
      setCategoryFilter('Tum Kategoriler');
    };

    if (isOfferFormOpen && selectedInfluencer) {
      return (
        <ScrollView contentContainerStyle={styles.contentContainer}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Teklif Gonder</Text>
            <Pressable onPress={closeOfferForm}>
              <Text style={styles.linkText}>Geri Don</Text>
            </Pressable>
          </View>

          <View style={styles.offerTargetCard}>
            <View style={styles.influencerHeader}>
              <Image
                source={{ uri: selectedInfluencer.avatarUrl }}
                style={styles.influencerAvatar}
              />
              <View style={styles.influencerHeaderBody}>
                <Text style={styles.influencerName}>{selectedInfluencer.fullName}</Text>
                <Text style={styles.influencerPlatform}>
                  {selectedInfluencer.platforms.join(' / ')}
                </Text>
              </View>
            </View>
            <Text style={styles.offerTargetHint}>
              Bu influencer icin kampanya detaylarini girip dogrudan teklif gonderebilirsin.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.inputLabel}>Teklif basligi</Text>
            <TextInput
              value={offerDraft.title}
              onChangeText={(value) => setOfferDraft((prev) => ({ ...prev, title: value }))}
              placeholder="Yaz sezonu urun tanitimi"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Teklif aciklamasi</Text>
            <TextInput
              value={offerDraft.brief}
              onChangeText={(value) => setOfferDraft((prev) => ({ ...prev, brief: value }))}
              placeholder="Kampanya beklentisi, teslim tarihi ve brief detaylari"
              multiline
              textAlignVertical="top"
              style={[styles.input, styles.multiInput]}
            />

            <Text style={styles.inputLabel}>Butce (TL)</Text>
            <TextInput
              value={offerDraft.budget}
              onChangeText={(value) =>
                setOfferDraft((prev) => ({ ...prev, budget: value.replace(/[^0-9.,]/g, '') }))
              }
              placeholder="25000"
              keyboardType="decimal-pad"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Platform</Text>
            <TextInput
              value={offerDraft.preferredPlatform}
              onChangeText={(value) =>
                setOfferDraft((prev) => ({ ...prev, preferredPlatform: value }))
              }
              placeholder="Instagram"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Kampanya turu</Text>
            <TextInput
              value={offerDraft.campaignType}
              onChangeText={(value) => setOfferDraft((prev) => ({ ...prev, campaignType: value }))}
              placeholder="Lansman / bilinirlik"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Kampanya suresi</Text>
            <TextInput
              value={offerDraft.campaignDuration}
              onChangeText={(value) =>
                setOfferDraft((prev) => ({ ...prev, campaignDuration: value }))
              }
              placeholder="10 gun"
              style={styles.input}
            />

            <View style={styles.offerActionRow}>
              <Pressable
                style={[styles.offerCancelButton, isOfferSending && styles.buttonDisabled]}
                onPress={closeOfferForm}
                disabled={isOfferSending}
              >
                <Text style={styles.offerCancelButtonText}>Iptal</Text>
              </Pressable>
              <Pressable
                onPress={submitOffer}
                style={[styles.primaryButton, styles.offerSubmitButton, isOfferSending && styles.buttonDisabled]}
                disabled={isOfferSending}
              >
                {isOfferSending ? (
                  <ActivityIndicator color="#f8fdf7" />
                ) : (
                  <Text style={styles.primaryButtonText}>Teklifi Gonder</Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      );
    }

    return (
      <ScrollView contentContainerStyle={styles.contentContainer}>
        {renderExploreModeCard({
          title: 'Reklam Veren Keşfet',
          subtitle: 'Creator keşfet, ilanlarını yönet ve başvuruları değerlendir.',
          options: [
            { key: 'discover', label: 'Creator Keşfet', icon: 'compass-outline' },
            { key: 'listings', label: 'İlanlarım', icon: 'bullhorn-variant-outline' },
            { key: 'applications', label: 'Başvurular', icon: 'account-multiple-outline' }
          ],
          activeMode: advertiserExploreMode,
          onChange: setAdvertiserExploreMode,
          onRefresh: () => {
            loadInfluencers();
            loadListings();
            loadAdvertiserListingApplications();
            loadPosts();
          }
        })}

        {advertiserExploreMode === 'listings' ? (
          <>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Yeni İlan Aç</Text>
                {isListingFormOpen ? (
                  <Pressable onPress={closeListingForm}>
                    <Text style={styles.linkText}>Kapat</Text>
                  </Pressable>
                ) : null}
              </View>

              {!isListingFormOpen ? (
                <>
                  <Text style={styles.cardHint}>
                    Tek satırda net bir brief yaz: sektör, minimum takipçi, bütçe ve platform.
                  </Text>
                  <Pressable style={styles.plusButton} onPress={() => setIsListingFormOpen(true)}>
                    <Text style={styles.plusButtonText}>+ İlan Aç</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={styles.inputLabel}>İlan başlığı</Text>
                  <TextInput
                    value={listingDraft.title}
                    onChangeText={(value) => setListingDraft((prev) => ({ ...prev, title: value }))}
                    placeholder="Teknoloji influencer arıyoruz"
                    style={styles.input}
                  />

                  <Text style={styles.inputLabel}>Minimum takipçi</Text>
                  <TextInput
                    value={listingDraft.minFollowers}
                    onChangeText={(value) =>
                      setListingDraft((prev) => ({
                        ...prev,
                        minFollowers: value.replace(/[^0-9]/g, '')
                      }))
                    }
                    placeholder="50000"
                    keyboardType="number-pad"
                    style={styles.input}
                  />

                  <Text style={styles.inputLabel}>Bütçe (TL)</Text>
                  <TextInput
                    value={listingDraft.budget}
                    onChangeText={(value) =>
                      setListingDraft((prev) => ({ ...prev, budget: value.replace(/[^0-9.,]/g, '') }))
                    }
                    placeholder="3000"
                    keyboardType="decimal-pad"
                    style={styles.input}
                  />

                  <Text style={styles.inputLabel}>Platform</Text>
                  <TextInput
                    value={listingDraft.platform}
                    onChangeText={(value) => setListingDraft((prev) => ({ ...prev, platform: value }))}
                    placeholder="Instagram"
                    style={styles.input}
                  />

                  <View style={styles.listingFormActionRow}>
                    <Pressable
                      style={[styles.listingCancelButton, isListingCreating && styles.buttonDisabled]}
                      onPress={closeListingForm}
                      disabled={isListingCreating}
                    >
                      <Text style={styles.listingCancelButtonText}>İptal</Text>
                    </Pressable>
                    <Pressable
                      onPress={createCampaignListing}
                      style={[
                        styles.primaryButton,
                        styles.listingPublishButton,
                        isListingCreating && styles.buttonDisabled
                      ]}
                      disabled={isListingCreating}
                    >
                      {isListingCreating ? (
                        <ActivityIndicator color="#f8fdf7" />
                      ) : (
                        <Text style={styles.primaryButtonText}>İlanı Yayınla</Text>
                      )}
                    </Pressable>
                  </View>
                </>
              )}
            </View>

            <View style={styles.rowBetween}>
              <Text style={styles.subSectionTitle}>Açılan İlanların</Text>
              <Pressable onPress={loadListings}>
                <Text style={styles.linkText}>Yenile</Text>
              </Pressable>
            </View>

            {isListingsLoading ? (
              <View style={styles.loaderBox}>
                <ActivityIndicator size="large" color="#2fa866" />
              </View>
            ) : null}
            {!isListingsLoading && ownListings.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>Henüz bir ilan açmadın.</Text>
              </View>
            ) : null}
            {!isListingsLoading ? ownListings.map((listing) => renderListingCard(listing, false)) : null}
          </>
        ) : null}

        {advertiserExploreMode === 'applications' ? (
          <>
            <View style={styles.influencerSummaryCard}>
              <Text style={styles.cardTitle}>Başvuru Özeti</Text>
              <Text style={styles.cardHint}>
                Uygun creatorları hızlıca seç, teklif sürecini tek panelden ilerlet.
              </Text>
              <View style={styles.summaryRow}>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>Bekleyen</Text>
                  <Text style={styles.summaryMetricValue}>{pendingApplications}</Text>
                </View>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>Kabul</Text>
                  <Text style={styles.summaryMetricValue}>{acceptedApplications}</Text>
                </View>
                <View style={styles.summaryMetric}>
                  <Text style={styles.summaryMetricLabel}>Toplam</Text>
                  <Text style={styles.summaryMetricValue}>{advertiserApplications.length}</Text>
                </View>
              </View>
            </View>

            <View style={styles.rowBetween}>
              <Text style={styles.subSectionTitle}>Başvuran Creatorlar</Text>
              <Pressable onPress={loadAdvertiserListingApplications}>
                <Text style={styles.linkText}>Yenile</Text>
              </Pressable>
            </View>
            {renderAdvertiserApplicationsSection()}
          </>
        ) : null}

        {advertiserExploreMode === 'discover' ? (
          <>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Creator Keşfet</Text>
              <View style={styles.rowActions}>
                <Pressable
                  onPress={() => setIsAdvertiserFilterPanelOpen((prev) => !prev)}
                  style={[
                    styles.filterToggleButton,
                    (isAdvertiserFilterPanelOpen || hasActiveFilters) && styles.filterToggleButtonActive
                  ]}
                >
                  <MaterialCommunityIcons
                    name={isAdvertiserFilterPanelOpen ? 'filter-off-outline' : 'filter-variant'}
                    size={15}
                    color={isAdvertiserFilterPanelOpen || hasActiveFilters ? '#f8fdf7' : '#1f3a2f'}
                  />
                  <Text
                    style={[
                      styles.filterToggleText,
                      (isAdvertiserFilterPanelOpen || hasActiveFilters) && styles.filterToggleTextActive
                    ]}
                  >
                    Filtrele
                  </Text>
                  {hasActiveFilters ? (
                    <View style={styles.filterToggleCountBadge}>
                      <Text style={styles.filterToggleCountText}>{activeFilterCount}</Text>
                    </View>
                  ) : null}
                </Pressable>

                <Pressable
                  onPress={() => {
                    clearAdvertiserFilters();
                    setIsAdvertiserFilterPanelOpen(false);
                  }}
                >
                  <Text style={styles.linkText}>Sıfırla</Text>
                </Pressable>
              </View>
            </View>

            {isAdvertiserFilterPanelOpen ? (
              <View style={styles.filterPanelCard}>
                <Text style={styles.filterPanelTitle}>Filtreler</Text>
                <Text style={styles.filterPanelSubtitle}>
                  Aradığın creatorları daha hızlı bulmak için filtreleri birlikte kullan.
                </Text>

                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="İsim, platform veya kategori ara"
                  autoCorrect={false}
                  style={styles.searchInput}
                />

                {renderFilterChips('Platform', PLATFORM_FILTERS, platformFilter, setPlatformFilter)}
                {renderFilterChips(
                  'Takipçi Sayısı',
                  FOLLOWER_FILTERS,
                  followersFilter,
                  setFollowersFilter
                )}
                {renderFilterChips(
                  'Kategori',
                  categoryFilterOptions,
                  categoryFilter,
                  setCategoryFilter
                )}
              </View>
            ) : (
              <View style={styles.filterPanelCollapsedCard}>
                <Text style={styles.filterPanelCollapsedText}>
                  {hasActiveFilters
                    ? `${activeFilterCount} filtre aktif. “Filtrele” ile düzenleyebilirsin.`
                    : 'Filtreleri açarak sonuçları daraltabilirsin.'}
                </Text>
              </View>
            )}

            {isInfluencersLoading ? (
              <View style={styles.loaderBox}>
                <ActivityIndicator size="large" color="#2fa866" />
              </View>
            ) : null}

            {!isInfluencersLoading && filteredInfluencers.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>Filtrelere uygun influencer bulunamadı.</Text>
              </View>
            ) : null}

            {!isInfluencersLoading
              ? filteredInfluencers.map((influencer) => (
                  <View key={influencer.id}>
                    <CreatorCard
                      name={influencer.fullName}
                      profileImage={influencer.avatarUrl}
                      platform={influencer.platforms.join(' / ')}
                      followers={influencer.followersCount}
                      engagementRate={influencer.engagementRate}
                      price={influencer.averagePrice}
                      onViewProfile={() => handleViewInfluencerProfile(influencer)}
                      onSendOffer={() => handleSendOffer(influencer)}
                    />

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.categoryChipRow}
                    >
                      {(influencer.categories.length > 0
                        ? influencer.categories
                        : ['Kategori girilmemiş']
                      ).map((category) => (
                        <View key={`${influencer.id}-${category}`} style={styles.categoryChip}>
                          <Text style={styles.categoryChipText}>{category}</Text>
                        </View>
                      ))}
                    </ScrollView>
                  </View>
                ))
              : null}

            <View style={styles.rowBetween}>
              <Text style={styles.subSectionTitle}>Keşfet Akışı</Text>
              <Pressable onPress={loadPosts}>
                <Text style={styles.linkText}>Yenile</Text>
              </Pressable>
            </View>
            {renderPostFeed()}
          </>
        ) : null}
      </ScrollView>
    );
  };

  const renderAdCreateSection = () => {
    if (profile.accountType !== 'advertiser') {
      return (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Reklam Ver</Text>
          <Text style={styles.cardHint}>
            Reklam verme ozelligi su an sadece reklam veren hesaplar icin acik.
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Reklam Ver</Text>
          {isCreatePostScreenOpen ? (
            <Pressable onPress={() => setIsCreatePostScreenOpen(false)}>
              <Text style={styles.linkText}>Kapat</Text>
            </Pressable>
          ) : null}
        </View>

        {!isCreatePostScreenOpen ? (
          <>
            <Text style={styles.cardHint}>
              Kampanya oluşturup keşfet akışına paylaşmak için aşağıdaki butonu kullan.
            </Text>
            <Pressable style={styles.plusButton} onPress={() => setIsCreatePostScreenOpen(true)}>
              <Text style={styles.plusButtonText}>+ Reklam Ver</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.cardHint}>
              Bu adimda reklam detaylarini girersin. Firma guven skoru kullanici tarafindan
              belirlenmez; sistem tarafinda degerlendirilir.
            </Text>

            <Text style={styles.inputLabel}>Baslik</Text>
            <TextInput
              value={postTitle}
              onChangeText={setPostTitle}
              placeholder="Kampanya basligi"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Aciklama</Text>
            <TextInput
              value={postDescription}
              onChangeText={setPostDescription}
              placeholder="Urun, hedef kitle, beklenti"
              multiline
              textAlignVertical="top"
              style={[styles.input, styles.multiInput]}
            />

            <Text style={styles.inputLabel}>Medya tipi</Text>
            <View style={styles.segmentedRow}>
              <Pressable
                onPress={() => {
                  setPostMediaType('photo');
                  setSelectedVideo(null);
                }}
                style={[styles.optionButton, postMediaType === 'photo' && styles.segmentButtonActive]}
              >
                <Text
                  style={[styles.segmentText, postMediaType === 'photo' && styles.segmentTextActive]}
                >
                  Fotograf
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setPostMediaType('video');
                  setSelectedPhoto(null);
                }}
                style={[styles.optionButton, postMediaType === 'video' && styles.segmentButtonActive]}
              >
                <Text
                  style={[styles.segmentText, postMediaType === 'video' && styles.segmentTextActive]}
                >
                  Video
                </Text>
              </Pressable>
            </View>

            {postMediaType === 'photo' ? (
              <View style={styles.photoPickerSection}>
                <Pressable style={styles.plusButton} onPress={pickPhotoFromLibrary}>
                  <Text style={styles.plusButtonText}>
                    {selectedPhoto ? 'Fotografi Degistir' : 'Galeriden Fotograf Sec'}
                  </Text>
                </Pressable>
                {selectedPhoto?.uri ? (
                  <>
                    <Image source={{ uri: selectedPhoto.uri }} style={styles.pickedPhoto} />
                    <Pressable onPress={() => setSelectedPhoto(null)}>
                      <Text style={styles.linkText}>Fotografi Kaldir</Text>
                    </Pressable>
                  </>
                ) : null}
              </View>
            ) : null}

            {postMediaType === 'video' ? (
              <View style={styles.photoPickerSection}>
                <Pressable style={styles.plusButton} onPress={pickVideoFromLibrary}>
                  <Text style={styles.plusButtonText}>
                    {selectedVideo ? 'Videoyu Degistir' : 'Galeriden Video Sec'}
                  </Text>
                </Pressable>
                {selectedVideo?.uri ? (
                  <>
                    <Text style={styles.selectedMediaText}>Secilen video: {selectedVideo.uri}</Text>
                    <Pressable onPress={() => setSelectedVideo(null)}>
                      <Text style={styles.linkText}>Videoyu Kaldir</Text>
                    </Pressable>
                  </>
                ) : null}
              </View>
            ) : null}

            <Text style={styles.inputLabel}>
              Medya URL (opsiyonel{postMediaType === 'video' ? ', video secmediysen zorunlu' : ''})
            </Text>
            <TextInput
              value={postMediaUrl}
              onChangeText={setPostMediaUrl}
              placeholder="https://..."
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Firma adi</Text>
            <TextInput
              value={adDraft.companyName}
              onChangeText={(value) => setAdDraft((prev) => ({ ...prev, companyName: value }))}
              placeholder="Nova Beauty"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Sektor</Text>
            <TextInput
              value={adDraft.sector}
              onChangeText={(value) => setAdDraft((prev) => ({ ...prev, sector: value }))}
              placeholder="Kozmetik"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Butce araligi</Text>
            <View style={styles.rowInputs}>
              <TextInput
                value={adDraft.budgetRangeMin}
                onChangeText={(value) =>
                  setAdDraft((prev) => ({ ...prev, budgetRangeMin: value.replace(/[^0-9.,]/g, '') }))
                }
                placeholder="Min"
                keyboardType="decimal-pad"
                style={[styles.input, styles.halfInput]}
              />
              <TextInput
                value={adDraft.budgetRangeMax}
                onChangeText={(value) =>
                  setAdDraft((prev) => ({ ...prev, budgetRangeMax: value.replace(/[^0-9.,]/g, '') }))
                }
                placeholder="Max"
                keyboardType="decimal-pad"
                style={[styles.input, styles.halfInput]}
              />
            </View>

            <Text style={styles.inputLabel}>Hedef kitle</Text>
            <TextInput
              value={adDraft.targetAudience}
              onChangeText={(value) => setAdDraft((prev) => ({ ...prev, targetAudience: value }))}
              placeholder="18-30 kadin, sehirli, online alisveris yapan"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Kampanya turu</Text>
            <TextInput
              value={adDraft.campaignType}
              onChangeText={(value) => setAdDraft((prev) => ({ ...prev, campaignType: value }))}
              placeholder="Lansman, marka bilinirligi, satis"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Lokasyon</Text>
            <TextInput
              value={adDraft.location}
              onChangeText={(value) => setAdDraft((prev) => ({ ...prev, location: value }))}
              placeholder="Istanbul / Turkiye"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Reklam suresi</Text>
            <TextInput
              value={adDraft.campaignDuration}
              onChangeText={(value) => setAdDraft((prev) => ({ ...prev, campaignDuration: value }))}
              placeholder="2 hafta"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Beklenen etkilesim</Text>
            <TextInput
              value={adDraft.expectedEngagement}
              onChangeText={(value) => setAdDraft((prev) => ({ ...prev, expectedEngagement: value }))}
              placeholder="100K erisim, 10K tiklama"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Minimum takipci sayisi</Text>
            <TextInput
              value={adDraft.minFollowers}
              onChangeText={(value) =>
                setAdDraft((prev) => ({ ...prev, minFollowers: value.replace(/[^0-9]/g, '') }))
              }
              placeholder="50000"
              keyboardType="number-pad"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Platform</Text>
            <TextInput
              value={adDraft.preferredPlatform}
              onChangeText={(value) => setAdDraft((prev) => ({ ...prev, preferredPlatform: value }))}
              placeholder="Instagram, TikTok"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Icerik tarzi</Text>
            <TextInput
              value={adDraft.contentStyle}
              onChangeText={(value) => setAdDraft((prev) => ({ ...prev, contentStyle: value }))}
              placeholder="UGC, lifestyle, reels"
              style={styles.input}
            />

            <Pressable
              onPress={createExplorePost}
              style={[styles.primaryButton, isPosting && styles.buttonDisabled]}
              disabled={isPosting}
            >
              {isPosting ? (
                <ActivityIndicator color="#f8fdf7" />
              ) : (
                <Text style={styles.primaryButtonText}>Keşfette Yayınla</Text>
              )}
            </Pressable>
          </>
        )}
      </View>
    );
  };

  const renderExploreTab = () => {
    if (isAdvertiserLike) {
      return renderAdvertiserExploreTab();
    }

    if (profile.accountType === 'influencer') {
      return renderInfluencerExploreTab();
    }

    return (
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Keşfet</Text>
          <Pressable onPress={loadPosts}>
            <Text style={styles.linkText}>Yenile</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardHint}>
            Keşfet akışını görüntüleyebilirsin. Influencer arama ekranı reklam veren hesap tipine
            özeldir.
          </Text>
        </View>

        {renderPostFeed()}
      </ScrollView>
    );
  };

  if (isProfileLoading) {
    return (
      <View style={styles.screen}>
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color="#2fa866" />
        </View>
      </View>
    );
  }

  if (showWhoAreYou) {
    return (
      <View style={[styles.screen, styles.screenWhoMode]}>
        <View style={[styles.header, styles.headerWhoMode]}>
          <View>
            <Text style={[styles.headerTitle, styles.headerTitleWhoMode]}>reklamMatch</Text>
            <Text style={[styles.headerSubtitle, styles.headerSubtitleWhoMode]}>
              {session.user.email}
            </Text>
          </View>
        </View>
        {renderRoleSelector()}
      </View>
    );
  }

  if (useRefinedScreens && activeTab !== 'explore') {
    const refinedRole = isAdvertiserLike ? 'advertiser' : 'influencer';

    if (activeTab === 'home') {
      return (
        <BrandHomeScreen
          onTabPress={setActiveTab}
          userName={profileDisplayName}
          role={refinedRole}
          profileCompletion={refinedProfileCompletion}
          campaignTotal={isAdvertiserLike ? ownListingCount : incomingOffers.length}
          homeStatsData={isAdvertiserLike ? refinedAdvertiserHomeStats : undefined}
          activityFeedData={isAdvertiserLike ? refinedAdvertiserHomeActivities : undefined}
          suggestedCreatorsData={isAdvertiserLike ? refinedAdvertiserSuggestedCreators : undefined}
          isCampaignCreating={isListingCreating}
          onCreateCampaign={isAdvertiserLike ? createCampaignListingFromRefinedHome : undefined}
          onOpenProfile={() => setActiveTab('profile')}
        />
      );
    }

    if (activeTab === 'swipe') {
      return (
        <RefinedSwipeScreen
          onTabPress={setActiveTab}
          role={refinedRole}
          items={refinedSwipeFeedItems}
          useFallbackItems={false}
          favoriteIds={swipeFavoriteIds}
          onFavoriteAdd={addSwipeFavorite}
          onFavoriteRemove={removeSwipeFavorite}
          isLoading={isPostsLoading || isSwipeFavoritesLoading}
          onRefresh={() => {
            loadPosts();
            loadSwipeFavorites();
          }}
        />
      );
    }

    return <RefinedProfileScreen onTabPress={setActiveTab} onSignOut={onSignOut} session={session} />;
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, styles.headerMain]}>
        <View style={styles.headerMainLeft}>
          <Text style={styles.headerTitle}>reklamMatch</Text>
          <Text style={styles.headerSubtitle}>{session.user.email}</Text>
        </View>
        <View
          style={[
            styles.headerRolePill,
            {
              backgroundColor: roleTheme.accentSoft,
              borderColor: roleTheme.accentBorder
            }
          ]}
        >
          <MaterialCommunityIcons
            name={isAdvertiserLike ? 'bullhorn-variant-outline' : 'account-star-outline'}
            size={14}
            color={roleTheme.accentDark}
          />
          <Text style={[styles.headerRolePillText, { color: roleTheme.accentDark }]}>
            {isAdvertiserLike ? 'Reklam Veren' : 'Reklam Alan'}
          </Text>
        </View>
      </View>

      <View style={styles.content}>
        {activeTab === 'home' ? renderHomeTab() : null}
        {activeTab === 'explore' ? renderExploreTab() : null}
        {activeTab === 'swipe' ? (
        <RefinedSwipeScreen
          showBottomTabs={false}
          onTabPress={setActiveTab}
          role={isAdvertiserLike ? 'advertiser' : 'influencer'}
          items={refinedSwipeFeedItems}
          useFallbackItems={false}
          favoriteIds={swipeFavoriteIds}
          onFavoriteAdd={addSwipeFavorite}
            onFavoriteRemove={removeSwipeFavorite}
            isLoading={isPostsLoading || isSwipeFavoritesLoading}
            onRefresh={() => {
              loadPosts();
              loadSwipeFavorites();
            }}
          />
        ) : null}
        {activeTab === 'profile' ? renderProfileTab() : null}
      </View>

      <View style={styles.tabRow}>
        {visibleTabs.map((tab) => (
          <Pressable
            key={tab.key}
            onPress={() => setActiveTab(tab.key)}
            style={[
              styles.tabButton,
              activeTab === tab.key && [styles.tabButtonActive, { backgroundColor: roleTheme.accentDark }]
            ]}
          >
            <View style={styles.tabButtonInner}>
              <MaterialCommunityIcons
                name={tab.icon}
                size={18}
                color={activeTab === tab.key ? '#f8fdf7' : '#6a8072'}
              />
              <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f3f8f1',
    paddingHorizontal: 16,
    paddingTop: 12
  },
  screenWhoMode: {
    backgroundColor: '#e9f4ec'
  },
  header: {
    marginBottom: 12
  },
  headerMain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between'
  },
  headerMainLeft: {
    flex: 1,
    marginRight: 10
  },
  headerRolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#e4f2e8',
    borderWidth: 1,
    borderColor: '#cfe2d6',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  headerRolePillText: {
    color: '#1f3a2f',
    fontSize: 12,
    fontWeight: '700'
  },
  headerWhoMode: {
    marginBottom: 8
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1f3a2f'
  },
  headerTitleWhoMode: {
    color: '#1f3a2f'
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#6a8072',
    marginTop: 2
  },
  headerSubtitleWhoMode: {
    color: '#5f7a6d'
  },
  signOutButton: {
    marginTop: 4,
    backgroundColor: '#1f3a2f',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center'
  },
  signOutText: {
    color: '#f8fdf7',
    fontWeight: '700'
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#e6f0e4',
    borderRadius: 14,
    padding: 5,
    marginTop: 8,
    marginBottom: 8
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10
  },
  tabButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  },
  tabButtonActive: {
    backgroundColor: '#1f3a2f'
  },
  tabText: {
    textAlign: 'center',
    color: '#6a8072',
    fontWeight: '600'
  },
  tabTextActive: {
    color: '#f8fdf7'
  },
  content: {
    flex: 1
  },
  whoContainer: {
    flex: 1
  },
  whoContentContainer: {
    position: 'relative',
    paddingBottom: 22
  },
  whoBackdropLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  },
  whoBackdropOrbA: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    top: -44,
    right: -58,
    backgroundColor: 'rgba(47, 168, 102, 0.2)'
  },
  whoBackdropOrbB: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    bottom: 120,
    left: -66,
    backgroundColor: 'rgba(94, 177, 133, 0.18)'
  },
  whoHeroWrap: {
    marginBottom: 2
  },
  whoHeroCard: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: '#2f5446',
    borderWidth: 1,
    borderColor: '#527866',
    paddingHorizontal: 18,
    paddingVertical: 20,
    marginBottom: 14
  },
  whoGlowOne: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    right: -55,
    top: -70,
    backgroundColor: 'rgba(47, 168, 102, 0.3)'
  },
  whoGlowTwo: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    left: -40,
    bottom: -54,
    backgroundColor: 'rgba(80, 133, 107, 0.2)'
  },
  whoGlowThree: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    right: 24,
    bottom: -42,
    backgroundColor: 'rgba(109, 218, 156, 0.22)'
  },
  whoEyebrow: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(111, 201, 153, 0.16)',
    color: '#f8fdf7',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 14
  },
  whoTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#f8fdf7',
    lineHeight: 38
  },
  whoSubtitle: {
    marginTop: 10,
    fontSize: 14,
    color: '#d5e7dc',
    lineHeight: 21
  },
  whoFeatureRow: {
    marginTop: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  whoFeaturePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(117, 180, 147, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5
  },
  whoFeatureText: {
    color: '#dff7e8',
    fontSize: 11,
    fontWeight: '600'
  },
  whoOptionsList: {
    gap: 10
  },
  whoOption: {
    backgroundColor: '#1c332a',
    borderWidth: 1.2,
    borderColor: '#476b5a',
    borderRadius: 16,
    padding: 15,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 2
  },
  whoOptionActive: {
    backgroundColor: '#27463a',
    borderColor: '#43bc7b',
    borderWidth: 2,
    shadowOpacity: 0.28
  },
  whoOptionPressed: {
    transform: [{ scale: 0.995 }]
  },
  whoOptionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  whoOptionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  whoOptionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#345849',
    alignItems: 'center',
    justifyContent: 'center'
  },
  whoOptionIconWrapActive: {
    backgroundColor: '#40735e'
  },
  whoOptionBadge: {
    backgroundColor: '#3a6451',
    color: '#e4f4ec',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  whoOptionBadgeActive: {
    backgroundColor: '#438261',
    color: '#dff8ea'
  },
  whoOptionIndicator: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#7ca48f',
    alignItems: 'center',
    justifyContent: 'center'
  },
  whoOptionIndicatorActive: {
    borderColor: '#54d08d'
  },
  whoOptionIndicatorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2fa866'
  },
  whoOptionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#edf7f1'
  },
  whoOptionTitleActive: {
    color: '#ffffff'
  },
  whoOptionDescription: {
    marginTop: 7,
    color: '#a6c3b5',
    fontSize: 14,
    lineHeight: 20
  },
  whoOptionDescriptionActive: {
    color: '#d8ecdf'
  },
  whoSelectionCard: {
    marginTop: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#4f7663',
    backgroundColor: '#1f382f'
  },
  whoSelectionLabel: {
    fontSize: 12,
    color: '#8eb4a0',
    fontWeight: '700',
    letterSpacing: 0.3
  },
  whoSelectionValue: {
    marginTop: 5,
    fontSize: 16,
    color: '#eef9f2',
    fontWeight: '700'
  },
  whoMetaBlock: {
    marginTop: 2
  },
  whoFootnote: {
    marginTop: 8,
    color: '#93b3a2',
    fontSize: 12,
    lineHeight: 17
  },
  whoCtaWrap: {
    marginTop: 2
  },
  whoCtaButton: {
    minHeight: 52,
    marginTop: 14,
    borderRadius: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 4
  },
  whoCtaButtonPressed: {
    backgroundColor: '#1f9256'
  },
  whoCtaContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  dashboardHeroCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#1f3a2f',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2f5644',
    padding: 16,
    marginBottom: 12
  },
  dashboardHeroCardBrand: {
    backgroundColor: '#164d3e',
    borderColor: '#2a6b59'
  },
  dashboardHeroCardCreator: {
    backgroundColor: '#1f3a2f',
    borderColor: '#2f5644'
  },
  dashboardHeroGlow: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    right: -38,
    top: -50,
    backgroundColor: 'rgba(74, 196, 130, 0.35)'
  },
  dashboardHeroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(221, 245, 231, 0.18)',
    color: '#e8f8ee',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 10
  },
  dashboardHeroBadgeBrand: {
    backgroundColor: 'rgba(195, 237, 220, 0.18)'
  },
  dashboardHeroBadgeCreator: {
    backgroundColor: 'rgba(221, 245, 231, 0.18)'
  },
  dashboardHeroTitle: {
    fontSize: 24,
    color: '#f8fdf7',
    fontWeight: '800',
    lineHeight: 30
  },
  dashboardHeroSubtitle: {
    marginTop: 7,
    color: '#d0e6d8',
    lineHeight: 20,
    fontSize: 14
  },
  dashboardHeroLink: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  dashboardHeroLinkText: {
    color: '#dff7e8',
    fontWeight: '700',
    fontSize: 12
  },
  dashboardMetricsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12
  },
  dashboardMetricCard: {
    flex: 1,
    backgroundColor: '#f8fdf7',
    borderWidth: 1,
    borderColor: '#d7e6db',
    borderRadius: 14,
    padding: 12,
    shadowColor: '#173527',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2
  },
  dashboardMetricLabel: {
    color: '#628070',
    fontSize: 11,
    fontWeight: '700'
  },
  dashboardMetricValue: {
    marginTop: 6,
    color: '#1f3a2f',
    fontWeight: '800',
    fontSize: 24
  },
  dashboardMetricHelper: {
    marginTop: 4,
    color: '#6a8072',
    fontSize: 12
  },
  dashboardSectionCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    padding: 14,
    marginBottom: 12
  },
  dashboardSectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1f3a2f'
  },
  dashboardActionsRow: {
    marginTop: 10,
    gap: 8
  },
  dashboardActionButton: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  dashboardActionPrimary: {
    backgroundColor: '#2fa866'
  },
  dashboardActionPrimaryBrand: {
    backgroundColor: '#1f8a68'
  },
  dashboardActionPrimaryCreator: {
    backgroundColor: '#2fa866'
  },
  dashboardActionSecondary: {
    backgroundColor: '#ebf5ee',
    borderWidth: 1,
    borderColor: '#cfe1d5'
  },
  dashboardActionPrimaryText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 14
  },
  dashboardActionSecondaryText: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 14
  },
  dashboardActivityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#edf3ef'
  },
  dashboardActivityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2fa866',
    marginRight: 10
  },
  dashboardActivityBody: {
    flex: 1,
    marginRight: 10
  },
  dashboardActivityTitle: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 13
  },
  dashboardActivitySubtitle: {
    marginTop: 2,
    color: '#6a8072',
    fontSize: 12
  },
  dashboardActivityDate: {
    color: '#8ca393',
    fontSize: 11
  },
  dashboardCreatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10
  },
  dashboardCreatorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#dce9df'
  },
  dashboardCreatorMeta: {
    flex: 1
  },
  dashboardCreatorName: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 14
  },
  dashboardCreatorSub: {
    marginTop: 2,
    color: '#6a8072',
    fontSize: 12
  },
  dashboardMiniCta: {
    backgroundColor: '#2fa866',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
    minWidth: 68,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dashboardMiniCtaText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 12
  },
  dashboardCampaignRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#edf3ef'
  },
  dashboardCampaignMeta: {
    flex: 1
  },
  dashboardCampaignTitle: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 14
  },
  dashboardCampaignSub: {
    marginTop: 2,
    color: '#6a8072',
    fontSize: 12
  },
  dashboardCampaignStatus: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5
  },
  dashboardCampaignStatusText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 11
  },
  dashboardProgressTrack: {
    marginTop: 10,
    width: '100%',
    height: 10,
    borderRadius: 999,
    backgroundColor: '#e1eee4',
    overflow: 'hidden'
  },
  dashboardProgressFill: {
    height: '100%',
    backgroundColor: '#2fa866'
  },
  dashboardProgressValue: {
    color: '#2fa866',
    fontWeight: '800',
    fontSize: 14
  },
  dashboardMutedText: {
    color: '#6a8072',
    lineHeight: 20,
    marginTop: 8
  },
  dashboardEmptyCard: {
    backgroundColor: '#f8fdf7',
    borderWidth: 1,
    borderColor: '#dce9df',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12
  },
  dashboardEmptyIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#e9f6ec',
    alignItems: 'center',
    justifyContent: 'center'
  },
  dashboardEmptyTitle: {
    marginTop: 10,
    color: '#1f3a2f',
    fontSize: 16,
    fontWeight: '700'
  },
  dashboardEmptyDescription: {
    marginTop: 6,
    color: '#6a8072',
    lineHeight: 20,
    fontSize: 13,
    textAlign: 'center'
  },
  dashboardGhostButton: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#2fa866',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  dashboardGhostButtonCompact: {
    alignSelf: 'flex-start'
  },
  dashboardGhostButtonText: {
    color: '#1f7f4e',
    fontSize: 13,
    fontWeight: '700'
  },
  roleSwitchCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#dce9df',
    padding: 14,
    marginBottom: 12,
    shadowColor: '#143826',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 2
  },
  roleSwitchHead: {
    flex: 1,
    marginRight: 10
  },
  roleSwitchTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1f3a2f'
  },
  roleSwitchSubtitle: {
    marginTop: 4,
    color: '#5d7567',
    fontSize: 12,
    lineHeight: 17
  },
  roleSwitchRefresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#cde0d3',
    backgroundColor: '#edf6f0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  roleSwitchRefreshText: {
    color: '#1f3a2f',
    fontSize: 12,
    fontWeight: '700'
  },
  roleSwitchModeRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8
  },
  roleSwitchModeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    backgroundColor: '#edf7ef',
    borderWidth: 1,
    borderColor: '#d2e4d7',
    paddingVertical: 10,
    paddingHorizontal: 8
  },
  roleSwitchModeButtonActive: {
    backgroundColor: '#1f3a2f',
    borderColor: '#1f3a2f'
  },
  roleSwitchModeText: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 12
  },
  roleSwitchModeTextActive: {
    color: '#f8fdf7'
  },
  profileHeroCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#dce9df',
    padding: 14,
    marginBottom: 12,
    shadowColor: '#143826',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 7 },
    shadowRadius: 12,
    elevation: 2
  },
  profileHeroCardCentered: {
    alignItems: 'center',
    paddingTop: 16
  },
  profileHeroAvatarRing: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8
  },
  profileHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  profileHeroAvatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#dce9df',
    borderWidth: 2,
    borderColor: '#c8ddcf'
  },
  profileHeroNameCentered: {
    marginTop: 2,
    color: '#1f3a2f',
    fontSize: 35,
    lineHeight: 40,
    fontWeight: '800',
    textAlign: 'center'
  },
  profileHeroSubCentered: {
    marginTop: 4,
    color: '#5b7465',
    lineHeight: 20,
    fontSize: 14,
    textAlign: 'center'
  },
  profileHeroMeta: {
    flex: 1
  },
  profileHeroName: {
    color: '#1f3a2f',
    fontSize: 22,
    fontWeight: '800'
  },
  profileHeroSub: {
    marginTop: 3,
    color: '#5b7465',
    lineHeight: 19,
    fontSize: 13
  },
  profileHeroRoleBadge: {
    marginTop: 8,
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: '#e9f6ec',
    borderWidth: 1,
    borderColor: '#cfe2d6',
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  profileHeroRoleBadgeText: {
    color: '#1f7f4e',
    fontWeight: '700',
    fontSize: 12
  },
  profileHeroEmailPill: {
    marginTop: 8,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  profileHeroEmailText: {
    fontSize: 13,
    fontWeight: '600'
  },
  profileHeroMetricRow: {
    marginTop: 12,
    width: '100%',
    flexDirection: 'row',
    gap: 8
  },
  profileHeroMetricItem: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#edf7ef',
    borderWidth: 1,
    borderColor: '#d7e7db',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  profileHeroMetricValue: {
    color: '#1f3a2f',
    fontSize: 18,
    fontWeight: '800'
  },
  profileHeroMetricLabel: {
    marginTop: 2,
    color: '#5d7567',
    fontSize: 11,
    fontWeight: '700'
  },
  profileHeroStatus: {
    marginTop: 10,
    color: '#5d7567',
    fontSize: 13,
    textAlign: 'center'
  },
  profileHeroPillRow: {
    gap: 8,
    paddingRight: 8,
    marginTop: 10
  },
  profileHeroPill: {
    borderRadius: 999,
    backgroundColor: '#e6f2ea',
    borderWidth: 1,
    borderColor: '#d2e3d7',
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  profileHeroPillText: {
    color: '#2f5a46',
    fontSize: 12,
    fontWeight: '600'
  },
  profileHeroEditButton: {
    marginTop: 12,
    width: '100%'
  },
  profileActionCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    padding: 14,
    marginBottom: 12
  },
  profileActionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f3a2f',
    marginBottom: 8
  },
  profileActionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#edf3ef'
  },
  profileActionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  profileActionMeta: {
    flex: 1
  },
  profileActionItemTitle: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 14
  },
  profileActionItemSub: {
    marginTop: 2,
    color: '#6a8072',
    fontSize: 12
  },
  profileCategoryCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    padding: 14,
    marginBottom: 12
  },
  profileCategoryTitle: {
    color: '#1f3a2f',
    fontSize: 17,
    fontWeight: '700'
  },
  profileCategoryRow: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  profileCategoryChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  profileCategoryChipText: {
    fontSize: 12,
    fontWeight: '600'
  },
  profileEditCard: {
    marginTop: 2
  },
  contentContainer: {
    paddingBottom: 24
  },
  loaderBox: {
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center'
  },
  card: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    marginBottom: 12
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  accordionIcon: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1f3a2f',
    lineHeight: 22
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f3a2f',
    marginBottom: 4
  },
  cardHint: {
    fontSize: 13,
    color: '#6a8072',
    lineHeight: 19,
    marginBottom: 10
  },
  subSectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1f3a2f',
    marginBottom: 8
  },
  influencerSummaryCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    marginBottom: 12
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4
  },
  summaryMetric: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#edf7ef',
    borderWidth: 1,
    borderColor: '#d7e7db',
    padding: 10
  },
  summaryMetricLabel: {
    color: '#6a8072',
    fontSize: 11,
    fontWeight: '600'
  },
  summaryMetricValue: {
    marginTop: 4,
    color: '#1f3a2f',
    fontSize: 16,
    fontWeight: '800'
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3f5a4b',
    marginBottom: 6,
    marginTop: 4
  },
  input: {
    borderWidth: 1,
    borderColor: '#d0dfd3',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#f8fdf7'
  },
  multiInput: {
    minHeight: 84
  },
  segmentedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#e6f0e4',
    borderRadius: 12,
    padding: 4,
    marginBottom: 8
  },
  optionButton: {
    flex: 1,
    minWidth: 64,
    borderRadius: 10,
    paddingVertical: 9
  },
  segmentButtonActive: {
    backgroundColor: '#1f3a2f'
  },
  segmentText: {
    textAlign: 'center',
    color: '#6a8072',
    fontWeight: '600',
    fontSize: 12
  },
  segmentTextActive: {
    color: '#f8fdf7'
  },
  primaryButton: {
    marginTop: 12,
    backgroundColor: '#2fa866',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center'
  },
  primaryButtonText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 15
  },
  buttonDisabled: {
    opacity: 0.7
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#e9f6ec',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 10
  },
  roleBadgeText: {
    color: '#2fa866',
    fontWeight: '700',
    fontSize: 12
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f3a2f'
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  filterToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cfe0d2',
    backgroundColor: '#f8fdf7'
  },
  filterToggleButtonActive: {
    backgroundColor: '#1f3a2f',
    borderColor: '#1f3a2f'
  },
  filterToggleText: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 12
  },
  filterToggleTextActive: {
    color: '#f8fdf7'
  },
  filterToggleCountBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: '#2fa866',
    alignItems: 'center',
    justifyContent: 'center'
  },
  filterToggleCountText: {
    color: '#f8fdf7',
    fontSize: 11,
    fontWeight: '800'
  },
  filterPanelCard: {
    marginBottom: 12,
    backgroundColor: '#f8fdf7',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#dce9df',
    padding: 12
  },
  filterPanelTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f3a2f'
  },
  filterPanelSubtitle: {
    marginTop: 4,
    marginBottom: 10,
    color: '#6a8072',
    fontSize: 12,
    lineHeight: 18
  },
  filterPanelCollapsedCard: {
    marginBottom: 12,
    backgroundColor: '#eff6f1',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d4e2d8',
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  filterPanelCollapsedText: {
    color: '#5c7567',
    fontSize: 12,
    lineHeight: 17
  },
  searchCard: {
    marginBottom: 12,
    backgroundColor: '#f8fdf7',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#dce9df',
    padding: 12
  },
  searchInput: {
    borderWidth: 1,
    borderColor: '#cfe0d2',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    fontSize: 14,
    color: '#1f3a2f'
  },
  filterGroup: {
    marginBottom: 10
  },
  filterGroupTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3f5a4b',
    marginBottom: 6
  },
  filterChipRow: {
    gap: 8,
    paddingRight: 8
  },
  filterChip: {
    borderWidth: 1,
    borderColor: '#cfe0d2',
    backgroundColor: '#f8fdf7',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8
  },
  filterChipActive: {
    backgroundColor: '#1f3a2f',
    borderColor: '#1f3a2f'
  },
  filterChipText: {
    color: '#4f6a5a',
    fontWeight: '600',
    fontSize: 12
  },
  filterChipTextActive: {
    color: '#f8fdf7'
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 8
  },
  halfInput: {
    flex: 1
  },
  plusButton: {
    backgroundColor: '#2fa866',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  plusButtonText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 12
  },
  photoPickerSection: {
    gap: 8,
    marginBottom: 4
  },
  selectedMediaText: {
    color: '#2c4a3a',
    fontSize: 12
  },
  pickedPhoto: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d0dfd3',
    backgroundColor: '#eef7f0'
  },
  linkText: {
    color: '#2fa866',
    fontWeight: '600'
  },
  emptyText: {
    color: '#6a8072',
    lineHeight: 21
  },
  postCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    marginBottom: 10
  },
  postHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10
  },
  postAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1
  },
  postAuthorAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#deede2'
  },
  postAuthorMeta: {
    flex: 1
  },
  postAuthor: {
    fontWeight: '700',
    color: '#1f3a2f'
  },
  postAuthorSub: {
    marginTop: 2,
    color: '#6a8072',
    fontSize: 12
  },
  postAuthorBio: {
    marginTop: 8,
    color: '#476151',
    fontSize: 12,
    lineHeight: 18
  },
  postDate: {
    color: '#8ca393',
    fontSize: 11
  },
  postTitle: {
    marginTop: 8,
    fontSize: 17,
    fontWeight: '700',
    color: '#1f3a2f'
  },
  postBody: {
    marginTop: 6,
    color: '#3f5a4b',
    lineHeight: 21
  },
  postImage: {
    marginTop: 10,
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: '#d4e5d8'
  },
  offerCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    marginBottom: 10
  },
  offerHeaderBody: {
    flex: 1
  },
  offerAdvertiserName: {
    fontWeight: '700',
    color: '#1f3a2f'
  },
  offerDate: {
    marginTop: 2,
    color: '#8ca393',
    fontSize: 12
  },
  offerBadge: {
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 10
  },
  offerBadgeText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 11
  },
  offerBadgePending: {
    backgroundColor: '#f09b24'
  },
  offerBadgeAccepted: {
    backgroundColor: '#2fa866'
  },
  offerBadgeRejected: {
    backgroundColor: '#e26d5a'
  },
  offerBadgeMuted: {
    backgroundColor: '#9daf9f'
  },
  offerTitle: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: '700',
    color: '#1f3a2f'
  },
  offerBrief: {
    marginTop: 6,
    color: '#4d6558',
    lineHeight: 20
  },
  offerMetaRow: {
    marginTop: 10
  },
  offerBudget: {
    fontWeight: '800',
    color: '#1f3a2f',
    fontSize: 15
  },
  offerSummary: {
    marginTop: 4,
    color: '#6a8072',
    fontSize: 12
  },
  offerStatusActions: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8
  },
  offerRejectButton: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1f3a2f',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  offerRejectButtonText: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 13
  },
  offerAcceptButton: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#2fa866',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  offerAcceptButtonText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 13
  },
  listingCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    marginBottom: 10
  },
  listingTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#1f3a2f',
    marginRight: 10
  },
  listingDate: {
    color: '#8ca393',
    fontSize: 11
  },
  listingOwner: {
    marginTop: 4,
    color: '#4d6558',
    fontWeight: '600'
  },
  listingInfoRow: {
    marginTop: 10,
    gap: 8
  },
  listingInfoChip: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: '#edf7ef',
    borderWidth: 1,
    borderColor: '#d7e7db',
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  listingInfoText: {
    color: '#3f5a4b',
    fontWeight: '600',
    fontSize: 12
  },
  listingActionRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8
  },
  listingApplyInfo: {
    flex: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  listingApplyInfoText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 12
  },
  listingApplyInfoPending: {
    backgroundColor: '#f09b24'
  },
  listingApplyInfoAccepted: {
    backgroundColor: '#2fa866'
  },
  listingApplyInfoRejected: {
    backgroundColor: '#e26d5a'
  },
  listingApplyInfoMuted: {
    backgroundColor: '#9daf9f'
  },
  listingApplyButton: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#2fa866',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  listingApplyButtonText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 13
  },
  listingFormActionRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8
  },
  listingCancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#1f3a2f',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12
  },
  listingCancelButtonText: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 14
  },
  listingPublishButton: {
    flex: 1,
    marginTop: 0
  },
  applicantCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    marginBottom: 10
  },
  applicantListingTitle: {
    flex: 1,
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 15,
    marginRight: 10
  },
  applicantDate: {
    color: '#8ca393',
    fontSize: 11
  },
  applicantHeader: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  applicantAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#deede2'
  },
  applicantHeaderBody: {
    flex: 1
  },
  applicantName: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 14
  },
  applicantMeta: {
    marginTop: 2,
    color: '#5c7567',
    fontSize: 12
  },
  applicantInfoRow: {
    marginTop: 8,
    gap: 4
  },
  applicantInfoText: {
    color: '#4d6558',
    fontSize: 12
  },
  applicantOfferButton: {
    marginTop: 10,
    borderRadius: 10,
    backgroundColor: '#2fa866',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  applicantOfferButtonText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 13
  },
  applicantActionRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8
  },
  applicantRejectButton: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1f3a2f',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  applicantRejectButtonText: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 13
  },
  applicantAcceptButton: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#2fa866',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  applicantAcceptButtonText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 13
  },
  influencerCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    marginBottom: 12,
    shadowColor: '#143826',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 2
  },
  influencerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  influencerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#deede2'
  },
  influencerHeaderBody: {
    flex: 1
  },
  influencerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1f3a2f'
  },
  influencerPlatform: {
    marginTop: 3,
    color: '#5c7567',
    fontSize: 13,
    fontWeight: '600'
  },
  metricGrid: {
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
  categoryChipRow: {
    gap: 8,
    paddingTop: 10,
    paddingRight: 8
  },
  categoryChip: {
    borderRadius: 999,
    backgroundColor: '#e4f2e8',
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  categoryChipText: {
    color: '#3f5a4b',
    fontWeight: '600',
    fontSize: 11
  },
  cardActionRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8
  },
  secondaryCardButton: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1f3a2f',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  secondaryCardButtonText: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 13
  },
  primaryCardButton: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#2fa866',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10
  },
  primaryCardButtonText: {
    color: '#f8fdf7',
    fontWeight: '700',
    fontSize: 13
  },
  offerTargetCard: {
    backgroundColor: '#f8fdf7',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#dce9df',
    marginBottom: 12
  },
  offerTargetHint: {
    marginTop: 10,
    color: '#5c7567',
    lineHeight: 20
  },
  offerActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12
  },
  offerCancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#1f3a2f',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12
  },
  offerCancelButtonText: {
    color: '#1f3a2f',
    fontWeight: '700',
    fontSize: 14
  },
  offerSubmitButton: {
    flex: 1,
    marginTop: 0
  },
  videoPlaceholder: {
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: '#eef7f0',
    borderWidth: 1,
    borderColor: '#d4e5d8',
    padding: 10
  },
  videoText: {
    fontWeight: '700',
    color: '#1f3a2f'
  },
  videoUrl: {
    color: '#2fa866',
    marginTop: 4
  }
});
