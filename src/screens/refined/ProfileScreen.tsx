import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from 'react-native';
import { BottomTabs } from '../../components/ui/BottomTabs';
import { FilterChip } from '../../components/ui/FilterChip';
import { InfoBadge } from '../../components/ui/InfoBadge';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ProfileRow } from '../../components/ui/ProfileRow';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { SecondaryButton } from '../../components/ui/SecondaryButton';
import { StatCard } from '../../components/ui/StatCard';
import { supabase } from '../../services/supabaseClient';
import { AppTabKey, colors, radius, shadow, spacing, typography } from '../../theme/reklamTheme';

const WORK_MODE_OPTIONS = ['Ücretli', 'Barter', 'Uzun Dönem', 'Proje Bazlı'] as const;
const LANGUAGE_OPTIONS = ['Türkçe', 'English'] as const;
const PLATFORM_OPTIONS = ['Instagram', 'TikTok', 'YouTube', 'Twitch', 'LinkedIn'] as const;

const PROFILE_SETTINGS_DEFAULT = {
  pushNotifications: true,
  emailNotifications: true,
  profileVisible: true,
  showOnlineStatus: true,
  blockedAccounts: [] as string[]
};

const PROFILE_SETTINGS_KEY_PREFIX = 'profile-settings:';
const PROFILE_MEDIA_BUCKET = 'discovery-media';

let ImagePickerModule: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ImagePickerModule = require('expo-image-picker');
} catch {
  ImagePickerModule = null;
}

type SessionLike = {
  user?: {
    id?: string;
    email?: string | null;
    user_metadata?: Record<string, any> | null;
  } | null;
} | null;

type ProfileForm = {
  fullName: string;
  bio: string;
  location: string;
  accountType: string | null;
  avatarUrl: string;
  platforms: string[];
  priceRangeMin: string;
  priceRangeMax: string;
  mediaKit: string;
  workModes: string[];
  languages: string[];
  profileCompleted: boolean;
};

type OfferRow = {
  id: string;
  offer_title: string | null;
  status: string | null;
  created_at: string | null;
};

type ListingRow = {
  id: string;
  title: string | null;
  created_at: string | null;
};

type ApplicationRow = {
  id: string;
  listing_id: string | null;
  status: string | null;
  created_at: string | null;
  listingTitle: string;
};

type AnalyticsState = {
  incomingOffers: OfferRow[];
  outgoingOffers: OfferRow[];
  ownListings: ListingRow[];
  ownListingApplications: ApplicationRow[];
  creatorApplications: ApplicationRow[];
};

type QuickEditTarget = 'platforms' | 'price' | 'media-kit' | null;

type StatDetailPayload = {
  title: string;
  items: string[];
};

type ProfileScreenProps = {
  showBottomTabs?: boolean;
  onTabPress?: (tab: AppTabKey) => void;
  onSignOut?: () => void;
  session?: SessionLike;
};

function createInitialForm(session: SessionLike): ProfileForm {
  const fallbackName =
    session?.user?.user_metadata?.contact_name ??
    session?.user?.user_metadata?.full_name ??
    session?.user?.email?.split('@')[0] ??
    'Kullanıcı';

  return {
    fullName: String(fallbackName),
    bio: '',
    location: '',
    accountType: null,
    avatarUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(
      String(fallbackName)
    )}&background=E7F7ED&color=1F3A2F&size=240`,
    platforms: [],
    priceRangeMin: '',
    priceRangeMax: '',
    mediaKit: '',
    workModes: [],
    languages: [],
    profileCompleted: false
  };
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => String(item ?? '').trim())
    .filter((item) => item.length > 0);
}

function parsePreferencePayload(
  value: string | null
): Pick<ProfileForm, 'workModes' | 'languages'> {
  if (!value?.trim()) {
    return { workModes: [], languages: [] };
  }

  try {
    const parsed = JSON.parse(value);
    return {
      workModes: normalizeStringArray(parsed?.workModes),
      languages: normalizeStringArray(parsed?.languages)
    };
  } catch {
    const rawItems = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const workModes = rawItems.filter((item) => WORK_MODE_OPTIONS.includes(item as never));
    const languages = rawItems.filter((item) => LANGUAGE_OPTIONS.includes(item as never));
    return { workModes, languages };
  }
}

function formatDate(value: string | null) {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleDateString('tr-TR');
}

function mapStatusLabel(status: string | null) {
  if (status === 'accepted') {
    return 'Kabul';
  }
  if (status === 'rejected') {
    return 'Reddedildi';
  }
  if (status === 'pending') {
    return 'Beklemede';
  }
  if (status === 'withdrawn') {
    return 'Geri çekildi';
  }
  return 'Bilinmiyor';
}

function toNumberOrNull(value: string) {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number.parseFloat(value.replace(/\./g, '').replace(',', '.'));
  return Number.isNaN(parsed) ? null : parsed;
}

function toggleArrayValue(list: string[], value: string) {
  if (list.includes(value)) {
    return list.filter((item) => item !== value);
  }
  return [...list, value];
}

function extractStoragePathFromPublicUrl(url: string, bucketName: string) {
  const normalized = String(url ?? '').trim();
  if (!normalized) {
    return null;
  }

  const marker = `/storage/v1/object/public/${bucketName}/`;
  const markerIndex = normalized.indexOf(marker);
  if (markerIndex < 0) {
    return null;
  }

  const rawPath = normalized.slice(markerIndex + marker.length);
  if (!rawPath) {
    return null;
  }

  return decodeURIComponent(rawPath);
}

export function ProfileScreen({
  showBottomTabs = true,
  onTabPress,
  onSignOut,
  session
}: ProfileScreenProps) {
  const userId = session?.user?.id ?? null;
  const [isBooting, setIsBooting] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isAvatarUploading, setIsAvatarUploading] = useState(false);
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [activeView, setActiveView] = useState<'profile' | 'settings'>('profile');
  const [isProfileEditOpen, setIsProfileEditOpen] = useState(false);
  const [quickEditTarget, setQuickEditTarget] = useState<QuickEditTarget>(null);
  const [statDetail, setStatDetail] = useState<StatDetailPayload | null>(null);
  const [newBlockedAccount, setNewBlockedAccount] = useState('');
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [nextPassword, setNextPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isPasswordUpdating, setIsPasswordUpdating] = useState(false);
  const [form, setForm] = useState<ProfileForm>(createInitialForm(session));
  const [settings, setSettings] = useState(PROFILE_SETTINGS_DEFAULT);
  const [analytics, setAnalytics] = useState<AnalyticsState>({
    incomingOffers: [],
    outgoingOffers: [],
    ownListings: [],
    ownListingApplications: [],
    creatorApplications: []
  });

  const profileCompletionChecklist = useMemo(
    () => [
      Boolean(form.avatarUrl),
      form.fullName.trim().length >= 2,
      form.bio.trim().length >= 10,
      form.location.trim().length > 0,
      form.platforms.length > 0,
      (toNumberOrNull(form.priceRangeMin) ?? 0) > 0,
      (() => {
        const min = toNumberOrNull(form.priceRangeMin);
        const max = toNumberOrNull(form.priceRangeMax);
        if (min == null || max == null) {
          return false;
        }
        return max >= min;
      })(),
      form.mediaKit.trim().length > 0,
      form.workModes.length > 0,
      form.languages.length > 0
    ],
    [
      form.avatarUrl,
      form.bio,
      form.fullName,
      form.languages.length,
      form.location,
      form.mediaKit,
      form.platforms.length,
      form.priceRangeMax,
      form.priceRangeMin,
      form.workModes.length
    ]
  );

  const profileCompletion = useMemo(() => {
    const completedCount = profileCompletionChecklist.filter(Boolean).length;
    return Math.round((completedCount / profileCompletionChecklist.length) * 100);
  }, [profileCompletionChecklist]);

  const isAdvertiserLike = form.accountType === 'advertiser' || form.accountType === 'agency';
  const accountTypeLabel = isAdvertiserLike
    ? 'Reklam Veren'
    : form.accountType === 'influencer'
      ? 'İçerik Üreticisi'
      : 'Kullanıcı';

  const profileViewsValue = isAdvertiserLike
    ? analytics.ownListings.length + analytics.outgoingOffers.length + analytics.ownListingApplications.length
    : analytics.incomingOffers.length + analytics.creatorApplications.length;

  const incomingOffersValue = isAdvertiserLike
    ? analytics.ownListingApplications.length
    : analytics.incomingOffers.length;

  const acceptedJobsValue = isAdvertiserLike
    ? analytics.ownListingApplications.filter((item) => item.status === 'accepted').length
    : analytics.incomingOffers.filter((item) => item.status === 'accepted').length;

  const platformValue = form.platforms.length > 0 ? form.platforms.join(', ') : 'Platform seçilmedi';
  const priceValue =
    form.priceRangeMin.trim() || form.priceRangeMax.trim()
      ? `${form.priceRangeMin || '0'} - ${form.priceRangeMax || '0'} TL`
      : 'Fiyat aralığı girilmedi';
  const mediaKitValue = form.mediaKit.trim().length > 0 ? form.mediaKit : 'Medya kit linki eklenmedi';

  const settingsStorageKey = userId ? `${PROFILE_SETTINGS_KEY_PREFIX}${userId}` : null;

  const persistSettings = async (nextSettings: typeof PROFILE_SETTINGS_DEFAULT) => {
    setSettings(nextSettings);
    if (!settingsStorageKey) {
      return;
    }

    await AsyncStorage.setItem(settingsStorageKey, JSON.stringify(nextSettings));
  };

  const loadAnalytics = async (uid: string) => {
    setIsStatsLoading(true);
    try {
      const [
        incomingOffersResponse,
        outgoingOffersResponse,
        ownListingsResponse,
        creatorApplicationsResponse
      ] = await Promise.all([
        supabase
          .from('campaign_offers')
          .select('id, offer_title, status, created_at')
          .eq('influencer_id', uid)
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('campaign_offers')
          .select('id, offer_title, status, created_at')
          .eq('advertiser_id', uid)
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('campaign_listings')
          .select('id, title, created_at')
          .eq('advertiser_id', uid)
          .order('created_at', { ascending: false })
          .limit(60),
        supabase
          .from('campaign_listing_applications')
          .select('id, listing_id, status, created_at')
          .eq('creator_id', uid)
          .order('created_at', { ascending: false })
          .limit(60)
      ]);

      if (
        incomingOffersResponse.error ||
        outgoingOffersResponse.error ||
        ownListingsResponse.error ||
        creatorApplicationsResponse.error
      ) {
        return;
      }

      const ownListings = (ownListingsResponse.data ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        created_at: item.created_at
      }));

      const ownListingMap = ownListings.reduce<Record<string, string>>((acc, item) => {
        acc[item.id] = item.title || 'Kampanya';
        return acc;
      }, {});

      const listingIdsForAdvertiser = ownListings.map((item) => item.id);
      let ownListingApplications: ApplicationRow[] = [];
      if (listingIdsForAdvertiser.length > 0) {
        const ownApplicationsResponse = await supabase
          .from('campaign_listing_applications')
          .select('id, listing_id, status, created_at')
          .in('listing_id', listingIdsForAdvertiser)
          .order('created_at', { ascending: false })
          .limit(120);

        if (!ownApplicationsResponse.error) {
          ownListingApplications = (ownApplicationsResponse.data ?? []).map((item) => ({
            id: item.id,
            listing_id: item.listing_id,
            status: item.status,
            created_at: item.created_at,
            listingTitle: ownListingMap[item.listing_id] || 'Kampanya'
          }));
        }
      }

      const creatorApplicationsRaw = creatorApplicationsResponse.data ?? [];
      const creatorListingIds = Array.from(
        new Set(creatorApplicationsRaw.map((item) => item.listing_id).filter(Boolean))
      ) as string[];

      let creatorListingTitleMap: Record<string, string> = {};
      if (creatorListingIds.length > 0) {
        const creatorListingsResponse = await supabase
          .from('campaign_listings')
          .select('id, title')
          .in('id', creatorListingIds);

        if (!creatorListingsResponse.error) {
          creatorListingTitleMap = (creatorListingsResponse.data ?? []).reduce<Record<string, string>>(
            (acc, item) => {
              acc[item.id] = item.title || 'Kampanya';
              return acc;
            },
            {}
          );
        }
      }

      const creatorApplications = creatorApplicationsRaw.map((item) => ({
        id: item.id,
        listing_id: item.listing_id,
        status: item.status,
        created_at: item.created_at,
        listingTitle: creatorListingTitleMap[item.listing_id] || 'Kampanya'
      }));

      setAnalytics({
        incomingOffers: incomingOffersResponse.data ?? [],
        outgoingOffers: outgoingOffersResponse.data ?? [],
        ownListings,
        ownListingApplications,
        creatorApplications
      });
    } finally {
      setIsStatsLoading(false);
    }
  };

  useEffect(() => {
    if (!userId) {
      setIsBooting(false);
      return;
    }

    let isMounted = true;

    const bootstrap = async () => {
      setIsBooting(true);
      try {
        const [profileResponse, persistedSettings] = await Promise.all([
          supabase
            .from('user_profiles')
            .select(
              [
                'full_name',
                'avatar_url',
                'bio',
                'location',
                'account_type',
                'profile_completed',
                'influencer_platforms',
                'price_range_min',
                'price_range_max',
                'special_criteria',
                'ad_preferences'
              ].join(', ')
            )
            .eq('id', userId)
            .maybeSingle(),
          settingsStorageKey ? AsyncStorage.getItem(settingsStorageKey) : Promise.resolve(null)
        ]);

        if (!isMounted) {
          return;
        }

        const metadata = session?.user?.user_metadata ?? {};
        const fallbackName =
          profileResponse.data?.full_name ??
          metadata?.contact_name ??
          metadata?.full_name ??
          session?.user?.email?.split('@')[0] ??
          'Kullanıcı';
        const parsedPreferences = parsePreferencePayload(profileResponse.data?.ad_preferences ?? null);

        setForm({
          fullName: profileResponse.data?.full_name ?? fallbackName,
          bio: profileResponse.data?.bio ?? '',
          location: profileResponse.data?.location ?? '',
          accountType: profileResponse.data?.account_type ?? null,
          avatarUrl:
            profileResponse.data?.avatar_url ||
            metadata?.avatar_url ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(
              String(fallbackName)
            )}&background=E7F7ED&color=1F3A2F&size=240`,
          platforms: normalizeStringArray(profileResponse.data?.influencer_platforms),
          priceRangeMin:
            profileResponse.data?.price_range_min != null
              ? String(profileResponse.data.price_range_min)
              : '',
          priceRangeMax:
            profileResponse.data?.price_range_max != null
              ? String(profileResponse.data.price_range_max)
              : '',
          mediaKit: profileResponse.data?.special_criteria ?? '',
          workModes: parsedPreferences.workModes,
          languages: parsedPreferences.languages,
          profileCompleted: Boolean(profileResponse.data?.profile_completed)
        });

        if (persistedSettings) {
          try {
            const parsedSettings = JSON.parse(persistedSettings);
            setSettings({
              ...PROFILE_SETTINGS_DEFAULT,
              ...parsedSettings,
              blockedAccounts: normalizeStringArray(parsedSettings?.blockedAccounts)
            });
          } catch {
            setSettings(PROFILE_SETTINGS_DEFAULT);
          }
        } else {
          setSettings(PROFILE_SETTINGS_DEFAULT);
        }

        await loadAnalytics(userId);
      } finally {
        if (isMounted) {
          setIsBooting(false);
        }
      }
    };

    bootstrap();

    return () => {
      isMounted = false;
    };
  }, [session?.user?.email, session?.user?.user_metadata, settingsStorageKey, userId]);

  const updateForm = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const openStatDetail = (key: 'views' | 'incoming' | 'accepted') => {
    if (key === 'views') {
      const viewItems = isAdvertiserLike
        ? [
            ...analytics.ownListings.map(
              (item) => `Kampanya: ${item.title || 'Kampanya'} • ${formatDate(item.created_at)}`
            ),
            ...analytics.outgoingOffers.map(
              (item) => `Gönderilen teklif: ${item.offer_title || 'Teklif'} • ${formatDate(item.created_at)}`
            ),
            ...analytics.ownListingApplications.map(
              (item) =>
                `Başvuru: ${item.listingTitle} • ${mapStatusLabel(item.status)} • ${formatDate(item.created_at)}`
            )
          ]
        : [
            ...analytics.incomingOffers.map(
              (item) => `Teklif: ${item.offer_title || 'Teklif'} • ${formatDate(item.created_at)}`
            ),
            ...analytics.creatorApplications.map(
              (item) =>
                `Başvuru: ${item.listingTitle} • ${mapStatusLabel(item.status)} • ${formatDate(item.created_at)}`
            )
          ];

      if (viewItems.length === 0) {
        Alert.alert('Detay bulunamadı', 'Henüz görüntüleme metriği için veri yok.');
        return;
      }

      setStatDetail({ title: 'Profil Görüntüleme Detayı', items: viewItems.slice(0, 20) });
      return;
    }

    if (key === 'incoming') {
      const incomingItems = isAdvertiserLike
        ? analytics.ownListingApplications.map(
            (item) =>
              `Başvuru: ${item.listingTitle} • ${mapStatusLabel(item.status)} • ${formatDate(item.created_at)}`
          )
        : analytics.incomingOffers.map(
            (item) =>
              `Teklif: ${item.offer_title || 'Teklif'} • ${mapStatusLabel(item.status)} • ${formatDate(item.created_at)}`
          );

      if (incomingItems.length === 0) {
        Alert.alert('Detay bulunamadı', 'Henüz gelen teklif kaydı yok.');
        return;
      }

      setStatDetail({ title: 'Gelen Teklif Detayı', items: incomingItems.slice(0, 20) });
      return;
    }

    const acceptedItems = isAdvertiserLike
      ? analytics.ownListingApplications
          .filter((item) => item.status === 'accepted')
          .map((item) => `Kabul edilen: ${item.listingTitle} • ${formatDate(item.created_at)}`)
      : analytics.incomingOffers
          .filter((item) => item.status === 'accepted')
          .map((item) => `Kabul edilen: ${item.offer_title || 'Teklif'} • ${formatDate(item.created_at)}`);

    if (acceptedItems.length === 0) {
      Alert.alert('Detay bulunamadı', 'Henüz kabul edilen iş kaydı yok.');
      return;
    }

    setStatDetail({ title: 'Kabul Edilen İş Detayı', items: acceptedItems.slice(0, 20) });
  };

  const saveProfile = async () => {
    if (!userId) {
      Alert.alert('Oturum hatası', 'Kullanıcı bilgisi bulunamadı.');
      return;
    }

    if (!form.fullName.trim()) {
      Alert.alert('Eksik bilgi', 'Ad soyad zorunlu.');
      return;
    }

    const minPrice = toNumberOrNull(form.priceRangeMin);
    const maxPrice = toNumberOrNull(form.priceRangeMax);
    if (minPrice != null && maxPrice != null && maxPrice < minPrice) {
      Alert.alert('Eksik bilgi', 'Fiyat aralığında maksimum değer minimumdan küçük olamaz.');
      return;
    }

    setIsSavingProfile(true);

    const isCompleted = profileCompletion >= 70;
    const payload = {
      id: userId,
      full_name: form.fullName.trim(),
      avatar_url: form.avatarUrl.trim() || null,
      bio: form.bio.trim() || null,
      location: form.location.trim() || null,
      account_type: form.accountType,
      influencer_platforms: form.platforms,
      price_range_min: minPrice,
      price_range_max: maxPrice,
      special_criteria: form.mediaKit.trim() || null,
      ad_preferences: JSON.stringify({
        workModes: form.workModes,
        languages: form.languages
      }),
      profile_completed: isCompleted,
      updated_at: new Date().toISOString()
    };

    const { error } = await supabase.from('user_profiles').upsert(payload, { onConflict: 'id' });
    setIsSavingProfile(false);

    if (error) {
      Alert.alert('Profil kaydedilemedi', error.message);
      return;
    }

    setForm((prev) => ({ ...prev, profileCompleted: isCompleted }));
    setIsProfileEditOpen(false);
    Alert.alert('Başarılı', 'Profil bilgileri güncellendi.');
  };

  const handlePickAvatar = async () => {
    if (!userId) {
      Alert.alert('Oturum hatası', 'Kullanıcı bilgisi bulunamadı.');
      return;
    }

    if (!ImagePickerModule) {
      Alert.alert(
        'Özellik hazır değil',
        'Fotoğraf seçimi için şu komutu çalıştır: npx expo install expo-image-picker'
      );
      return;
    }

    const permission = await ImagePickerModule.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('İzin gerekli', 'Profil fotoğrafı seçmek için galeri izni vermelisin.');
      return;
    }

    const result = await ImagePickerModule.launchImageLibraryAsync({
      mediaTypes: ImagePickerModule.MediaTypeOptions?.Images ?? ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8
    });

    if (result.canceled) {
      return;
    }

    const asset = result.assets?.[0];
    if (!asset?.uri) {
      return;
    }

    setIsAvatarUploading(true);
    try {
      const previousAvatarPath = extractStoragePathFromPublicUrl(form.avatarUrl, PROFILE_MEDIA_BUCKET);
      const response = await fetch(asset.uri);
      const fileBuffer = await response.arrayBuffer();
      const extensionMatch = /\.([a-zA-Z0-9]+)(?:\?|$)/.exec(asset.uri);
      const extension = extensionMatch ? extensionMatch[1].toLowerCase() : 'jpg';
      const mimeType = asset.mimeType || (extension === 'png' ? 'image/png' : 'image/jpeg');
      const filePath = `${userId}/profile/avatar-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from(PROFILE_MEDIA_BUCKET)
        .upload(filePath, fileBuffer, {
          contentType: mimeType,
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data: publicUrlData } = supabase.storage
        .from(PROFILE_MEDIA_BUCKET)
        .getPublicUrl(filePath);
      const uploadedPublicUrl = publicUrlData.publicUrl ?? null;
      if (!uploadedPublicUrl) {
        throw new Error('Yuklenen görselin public URL bilgisi alınamadı.');
      }

      const { error: profileError } = await supabase
        .from('user_profiles')
        .upsert(
          {
            id: userId,
            avatar_url: uploadedPublicUrl,
            updated_at: new Date().toISOString()
          },
          { onConflict: 'id' }
        );

      if (profileError) {
        throw profileError;
      }

      updateForm('avatarUrl', uploadedPublicUrl);

      if (
        previousAvatarPath &&
        previousAvatarPath !== filePath &&
        previousAvatarPath.startsWith(`${userId}/profile/`)
      ) {
        await supabase.storage.from(PROFILE_MEDIA_BUCKET).remove([previousAvatarPath]);
      }
    } catch (error: any) {
      const message = String(error?.message ?? '');
      const normalized = message.toLowerCase();
      if (normalized.includes('bucket') || normalized.includes('storage')) {
        Alert.alert(
          'Storage ayarı gerekli',
          "Supabase Storage'da discovery-media bucket'ı public olmalı ve policy izinleri açık olmalı."
        );
      } else {
        Alert.alert('Profil fotoğrafı güncellenemedi', message || 'Beklenmeyen bir hata oluştu.');
      }
    } finally {
      setIsAvatarUploading(false);
    }
  };

  const addBlockedAccount = async () => {
    const normalized = newBlockedAccount.trim();
    if (!normalized) {
      return;
    }

    if (settings.blockedAccounts.includes(normalized)) {
      Alert.alert('Bilgi', 'Bu hesap zaten engellenmiş.');
      return;
    }

    const nextSettings = {
      ...settings,
      blockedAccounts: [...settings.blockedAccounts, normalized]
    };
    await persistSettings(nextSettings);
    setNewBlockedAccount('');
  };

  const removeBlockedAccount = async (name: string) => {
    const nextSettings = {
      ...settings,
      blockedAccounts: settings.blockedAccounts.filter((item) => item !== name)
    };
    await persistSettings(nextSettings);
  };

  const closePasswordModal = () => {
    if (isPasswordUpdating) {
      return;
    }

    setIsPasswordModalOpen(false);
    setNextPassword('');
    setConfirmPassword('');
  };

  const changePassword = async () => {
    if (!userId) {
      Alert.alert('Oturum hatası', 'Kullanıcı bilgisi bulunamadı.');
      return;
    }

    const normalizedPassword = nextPassword.trim();
    const normalizedConfirm = confirmPassword.trim();

    if (normalizedPassword.length < 6) {
      Alert.alert('Geçersiz şifre', 'Yeni şifre en az 6 karakter olmalı.');
      return;
    }

    if (normalizedPassword !== normalizedConfirm) {
      Alert.alert('Geçersiz şifre', 'Şifre ve tekrar şifre aynı olmalı.');
      return;
    }

    setIsPasswordUpdating(true);
    const { error } = await supabase.auth.updateUser({ password: normalizedPassword });
    setIsPasswordUpdating(false);

    if (error) {
      Alert.alert('Şifre değiştirilemedi', error.message);
      return;
    }

    closePasswordModal();
    Alert.alert('Başarılı', 'Şifren güncellendi.');
  };

  const renderStatCards = () => (
    <>
      <SectionHeader
        title="İstatistikler"
        actionLabel={isStatsLoading ? 'Yükleniyor...' : 'Yenile'}
        onActionPress={userId ? () => loadAnalytics(userId) : undefined}
      />
      <View style={styles.statsRow}>
        <Pressable style={styles.statPressable} onPress={() => openStatDetail('views')}>
          <StatCard icon="eye-outline" label="Profil Görüntüleme" value={isStatsLoading ? '...' : profileViewsValue} />
        </Pressable>
        <Pressable style={styles.statPressable} onPress={() => openStatDetail('incoming')}>
          <StatCard icon="email-outline" label="Gelen Teklif" value={isStatsLoading ? '...' : incomingOffersValue} />
        </Pressable>
        <Pressable style={styles.statPressable} onPress={() => openStatDetail('accepted')}>
          <StatCard
            icon="check-decagram-outline"
            label="Kabul Edilen İş"
            value={isStatsLoading ? '...' : acceptedJobsValue}
          />
        </Pressable>
      </View>
    </>
  );

  const renderProfileView = () => (
    <>
      <View style={styles.topRow}>
        <Text style={styles.title}>Profil</Text>
        <Pressable style={styles.iconButton} onPress={() => setActiveView('settings')}>
          <MaterialCommunityIcons name="cog-outline" size={20} color={colors.textPrimary} />
        </Pressable>
      </View>

      <View style={styles.profileHeaderCard}>
        <Pressable style={styles.avatarRing} onPress={handlePickAvatar} disabled={isAvatarUploading}>
          <Image source={{ uri: form.avatarUrl }} style={styles.avatar} />
          <View style={styles.avatarEditBadge}>
            {isAvatarUploading ? (
              <ActivityIndicator size="small" color={colors.surface} />
            ) : (
              <MaterialCommunityIcons name="camera-outline" size={13} color={colors.surface} />
            )}
          </View>
        </Pressable>
        <Text style={styles.name}>{form.fullName || 'İsimsiz Kullanıcı'}</Text>
        <Text style={styles.role}>{accountTypeLabel}</Text>
        <Text style={styles.location}>{form.location || 'Konum bilgisi eklenmedi'}</Text>

        <View style={styles.progressWrap}>
          <View style={styles.progressLabelRow}>
            <Text style={styles.progressLabel}>Profil Tamamlama</Text>
            <Text style={styles.progressLabel}>%{profileCompletion}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${profileCompletion}%` }]} />
          </View>
        </View>

        <PrimaryButton label="Profili Düzenle" style={styles.fullButton} onPress={() => setIsProfileEditOpen(true)} />
      </View>

      {renderStatCards()}

      <SectionHeader title="Hızlı Düzenle" actionLabel="Düzenle" onActionPress={() => setIsProfileEditOpen(true)} />
      <ProfileRow label="Platform Bilgileri" value={platformValue} onPress={() => setQuickEditTarget('platforms')} />
      <ProfileRow label="Fiyat Aralığı" value={priceValue} onPress={() => setQuickEditTarget('price')} />
      <ProfileRow label="Medya Kit" value={mediaKitValue} onPress={() => setQuickEditTarget('media-kit')} />

      <SectionHeader title="Çalışma Tercihleri" />
      <Text style={styles.preferenceTitle}>Çalışma Modeli</Text>
      <View style={styles.preferenceRow}>
        {WORK_MODE_OPTIONS.map((item) => (
          <FilterChip
            key={item}
            label={item}
            selected={form.workModes.includes(item)}
            onPress={() => updateForm('workModes', toggleArrayValue(form.workModes, item))}
          />
        ))}
      </View>

      <Text style={styles.preferenceTitle}>Dil</Text>
      <View style={styles.preferenceRow}>
        {LANGUAGE_OPTIONS.map((item) => (
          <FilterChip
            key={item}
            label={item}
            selected={form.languages.includes(item)}
            onPress={() => updateForm('languages', toggleArrayValue(form.languages, item))}
          />
        ))}
      </View>

      <SectionHeader title="Rozetler" actionLabel="Tümü" />
      <View style={styles.badgeRow}>
        <InfoBadge label={form.profileCompleted ? 'Doğrulanmış Hesap' : 'Profil Beklemede'} tone={form.profileCompleted ? 'success' : 'warning'} />
        <InfoBadge label={incomingOffersValue > 0 ? 'Aktif Teklifler' : 'Yeni Başlayan'} />
        <InfoBadge label={`%${profileCompletion} Profil`} tone={profileCompletion >= 90 ? 'success' : 'default'} />
      </View>

      <View style={styles.noteCard}>
        <Text style={styles.noteText}>
          Profilini güncel tutman eşleşme kalitesini artırır. Değişikliklerini kaydetmeyi unutma.
        </Text>
      </View>

      <PrimaryButton label="Profili Kaydet" onPress={saveProfile} loading={isSavingProfile} style={styles.fullButton} />
      {onSignOut ? <PrimaryButton label="Çıkış Yap" onPress={onSignOut} style={styles.fullButton} /> : null}
    </>
  );

  const renderSettingsView = () => (
    <>
      <View style={styles.topRow}>
        <Pressable style={styles.backButton} onPress={() => setActiveView('profile')}>
          <MaterialCommunityIcons name="chevron-left" size={20} color={colors.textPrimary} />
          <Text style={styles.backButtonText}>Profil</Text>
        </Pressable>
        <Text style={styles.title}>Ayarlar</Text>
        <View style={styles.iconButtonPlaceholder} />
      </View>

      <View style={styles.settingsCard}>
        <Text style={styles.settingsCardTitle}>Bildirimler</Text>
        <View style={styles.settingsRow}>
          <Text style={styles.settingsLabel}>Push Bildirimleri</Text>
          <Switch
            value={settings.pushNotifications}
            onValueChange={(value) => persistSettings({ ...settings, pushNotifications: value })}
            trackColor={{ false: '#C9D9D2', true: '#32B768' }}
          />
        </View>
        <View style={styles.settingsRow}>
          <Text style={styles.settingsLabel}>E-posta Bildirimleri</Text>
          <Switch
            value={settings.emailNotifications}
            onValueChange={(value) => persistSettings({ ...settings, emailNotifications: value })}
            trackColor={{ false: '#C9D9D2', true: '#32B768' }}
          />
        </View>
      </View>

      <View style={styles.settingsCard}>
        <Text style={styles.settingsCardTitle}>Gizlilik</Text>
        <View style={styles.settingsRow}>
          <Text style={styles.settingsLabel}>Profil Görünür</Text>
          <Switch
            value={settings.profileVisible}
            onValueChange={(value) => persistSettings({ ...settings, profileVisible: value })}
            trackColor={{ false: '#C9D9D2', true: '#32B768' }}
          />
        </View>
        <View style={styles.settingsRow}>
          <Text style={styles.settingsLabel}>Çevrimiçi Durum</Text>
          <Switch
            value={settings.showOnlineStatus}
            onValueChange={(value) => persistSettings({ ...settings, showOnlineStatus: value })}
            trackColor={{ false: '#C9D9D2', true: '#32B768' }}
          />
        </View>
      </View>

      <View style={styles.settingsCard}>
        <Text style={styles.settingsCardTitle}>Engellenen Hesaplar</Text>
        <View style={styles.blockInputRow}>
          <TextInput
            value={newBlockedAccount}
            onChangeText={setNewBlockedAccount}
            placeholder="@kullanici_adi"
            placeholderTextColor={colors.textSecondary}
            style={styles.blockInput}
          />
          <PrimaryButton label="Ekle" onPress={addBlockedAccount} style={styles.blockAddButton} />
        </View>
        {settings.blockedAccounts.length === 0 ? (
          <Text style={styles.settingsMutedText}>Henüz engellenen hesap yok.</Text>
        ) : (
          settings.blockedAccounts.map((item) => (
            <View key={item} style={styles.blockedRow}>
              <Text style={styles.blockedName}>{item}</Text>
              <Pressable onPress={() => removeBlockedAccount(item)}>
                <Text style={styles.blockedRemove}>Kaldır</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <View style={styles.settingsCard}>
        <Text style={styles.settingsCardTitle}>Diğer</Text>
        <Pressable style={styles.settingsActionRow} onPress={() => setIsPasswordModalOpen(true)}>
          <Text style={styles.settingsActionText}>Şifre Değiştir</Text>
          <MaterialCommunityIcons name="chevron-right" size={18} color={colors.textSecondary} />
        </Pressable>
        <Pressable style={styles.settingsActionRow} onPress={() => Alert.alert('Yakında', 'Yardım merkezi yakında eklenecek.')}>
          <Text style={styles.settingsActionText}>Yardım ve Destek</Text>
          <MaterialCommunityIcons name="chevron-right" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
    </>
  );

  if (isBooting) {
    return (
      <View style={styles.screen}>
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {activeView === 'profile' ? renderProfileView() : renderSettingsView()}
      </ScrollView>

      {showBottomTabs ? <BottomTabs activeTab="profile" onTabPress={onTabPress} /> : null}

      <Modal transparent visible={isProfileEditOpen} animationType="slide" onRequestClose={() => setIsProfileEditOpen(false)}>
        <View style={styles.modalWrap}>
          <Pressable style={styles.modalOverlay} onPress={() => setIsProfileEditOpen(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Profili Düzenle</Text>

            <Pressable style={styles.modalAvatarRow} onPress={handlePickAvatar}>
              <Image source={{ uri: form.avatarUrl }} style={styles.modalAvatar} />
              <View style={styles.modalAvatarMeta}>
                <Text style={styles.modalAvatarTitle}>Profil Fotoğrafı</Text>
                <Text style={styles.modalAvatarSub}>Dokun ve galeriden değiştir</Text>
              </View>
              <MaterialCommunityIcons name="camera-outline" size={18} color={colors.textSecondary} />
            </Pressable>

            <Text style={styles.inputLabel}>Ad Soyad</Text>
            <TextInput
              value={form.fullName}
              onChangeText={(value) => updateForm('fullName', value)}
              placeholder="Ad soyad"
              placeholderTextColor={colors.textSecondary}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Bio</Text>
            <TextInput
              value={form.bio}
              onChangeText={(value) => updateForm('bio', value)}
              placeholder="Kısa açıklama"
              placeholderTextColor={colors.textSecondary}
              style={[styles.input, styles.multiInput]}
              multiline
              textAlignVertical="top"
            />

            <Text style={styles.inputLabel}>Konum</Text>
            <TextInput
              value={form.location}
              onChangeText={(value) => updateForm('location', value)}
              placeholder="İstanbul, Türkiye"
              placeholderTextColor={colors.textSecondary}
              style={styles.input}
            />

            <View style={styles.modalActions}>
              <SecondaryButton label="Kapat" style={styles.flexButton} onPress={() => setIsProfileEditOpen(false)} />
              <PrimaryButton label="Kaydet" style={styles.flexButton} onPress={saveProfile} loading={isSavingProfile} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={quickEditTarget !== null} animationType="slide" onRequestClose={() => setQuickEditTarget(null)}>
        <View style={styles.modalWrap}>
          <Pressable style={styles.modalOverlay} onPress={() => setQuickEditTarget(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            {quickEditTarget === 'platforms' ? (
              <>
                <Text style={styles.modalTitle}>Platform Bilgileri</Text>
                <Text style={styles.modalSubTitle}>Birden fazla platform seçebilirsin.</Text>
                <View style={styles.preferenceRow}>
                  {PLATFORM_OPTIONS.map((item) => (
                    <FilterChip
                      key={item}
                      label={item}
                      selected={form.platforms.includes(item)}
                      onPress={() => updateForm('platforms', toggleArrayValue(form.platforms, item))}
                    />
                  ))}
                </View>
              </>
            ) : null}

            {quickEditTarget === 'price' ? (
              <>
                <Text style={styles.modalTitle}>Fiyat Aralığı</Text>
                <Text style={styles.modalSubTitle}>Minimum ve maksimum reklam bütçesi gir.</Text>
                <Text style={styles.inputLabel}>Minimum (TL)</Text>
                <TextInput
                  value={form.priceRangeMin}
                  onChangeText={(value) => updateForm('priceRangeMin', value.replace(/[^0-9.,]/g, ''))}
                  placeholder="Örn. 5000"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="numeric"
                  style={styles.input}
                />
                <Text style={styles.inputLabel}>Maksimum (TL)</Text>
                <TextInput
                  value={form.priceRangeMax}
                  onChangeText={(value) => updateForm('priceRangeMax', value.replace(/[^0-9.,]/g, ''))}
                  placeholder="Örn. 15000"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </>
            ) : null}

            {quickEditTarget === 'media-kit' ? (
              <>
                <Text style={styles.modalTitle}>Medya Kit</Text>
                <Text style={styles.modalSubTitle}>Portföy veya medya kit bağlantısı ekle.</Text>
                <Text style={styles.inputLabel}>Bağlantı</Text>
                <TextInput
                  value={form.mediaKit}
                  onChangeText={(value) => updateForm('mediaKit', value)}
                  placeholder="https://..."
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="none"
                  style={styles.input}
                />
              </>
            ) : null}

            <View style={styles.modalActions}>
              <SecondaryButton label="Kapat" style={styles.flexButton} onPress={() => setQuickEditTarget(null)} />
              <PrimaryButton label="Uygula" style={styles.flexButton} onPress={() => setQuickEditTarget(null)} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={Boolean(statDetail)} animationType="slide" onRequestClose={() => setStatDetail(null)}>
        <View style={styles.modalWrap}>
          <Pressable style={styles.modalOverlay} onPress={() => setStatDetail(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{statDetail?.title}</Text>
            <ScrollView style={styles.statDetailList}>
              {statDetail?.items.map((item, index) => (
                <View key={`${item}-${index}`} style={styles.statDetailRow}>
                  <View style={styles.statDetailDot} />
                  <Text style={styles.statDetailText}>{item}</Text>
                </View>
              ))}
            </ScrollView>
            <PrimaryButton label="Kapat" onPress={() => setStatDetail(null)} />
          </View>
        </View>
      </Modal>

      <Modal transparent visible={isPasswordModalOpen} animationType="slide" onRequestClose={closePasswordModal}>
        <View style={styles.modalWrap}>
          <Pressable style={styles.modalOverlay} onPress={closePasswordModal} />
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Şifre Değiştir</Text>
            <Text style={styles.modalSubTitle}>Yeni şifreni belirle ve onayla.</Text>

            <Text style={styles.inputLabel}>Yeni Şifre</Text>
            <TextInput
              value={nextPassword}
              onChangeText={setNextPassword}
              secureTextEntry
              placeholder="En az 6 karakter"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>Yeni Şifre (Tekrar)</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="Şifreyi tekrar yaz"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />

            <View style={styles.modalActions}>
              <SecondaryButton
                label="Vazgeç"
                style={styles.flexButton}
                onPress={closePasswordModal}
              />
              <PrimaryButton
                label="Güncelle"
                style={styles.flexButton}
                onPress={changePassword}
                loading={isPasswordUpdating}
                disabled={isPasswordUpdating}
              />
            </View>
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
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.h2,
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
  iconButtonPlaceholder: {
    width: 36
  },
  backButton: {
    minWidth: 64,
    flexDirection: 'row',
    alignItems: 'center'
  },
  backButtonText: {
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: typography.caption
  },
  profileHeaderCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.lg,
    ...shadow.card
  },
  avatarRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 2,
    borderColor: colors.mintStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatar: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.mintStrong
  },
  avatarEditBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center'
  },
  name: {
    marginTop: spacing.sm,
    color: colors.textPrimary,
    fontSize: typography.h2,
    fontWeight: '800'
  },
  role: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.body,
    fontWeight: '600'
  },
  location: {
    marginTop: 2,
    color: colors.textSecondary,
    fontSize: typography.caption
  },
  progressWrap: {
    marginTop: spacing.md,
    width: '100%'
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  progressLabel: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '600'
  },
  progressTrack: {
    marginTop: spacing.xs,
    height: 10,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: '#E5EFEA'
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary
  },
  fullButton: {
    width: '100%',
    marginTop: spacing.md
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg
  },
  statPressable: {
    flex: 1
  },
  preferenceTitle: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    fontWeight: '700',
    marginBottom: spacing.xs
  },
  preferenceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.md
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.lg
  },
  noteCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm
  },
  noteText: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    lineHeight: 18
  },
  settingsCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadow.card
  },
  settingsCardTitle: {
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: typography.body,
    marginBottom: spacing.sm
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs
  },
  settingsLabel: {
    color: colors.textPrimary,
    fontSize: typography.body,
    fontWeight: '600'
  },
  settingsMutedText: {
    color: colors.textSecondary,
    fontSize: typography.caption
  },
  blockInputRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.sm
  },
  blockInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: spacing.sm,
    color: colors.textPrimary,
    fontSize: typography.body
  },
  blockAddButton: {
    minWidth: 84
  },
  blockedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingVertical: spacing.sm
  },
  blockedName: {
    color: colors.textPrimary,
    fontWeight: '600'
  },
  blockedRemove: {
    color: '#B23A3A',
    fontWeight: '700',
    fontSize: typography.caption
  },
  settingsActionRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  settingsActionText: {
    color: colors.textPrimary,
    fontSize: typography.body,
    fontWeight: '600'
  },
  modalWrap: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18, 60, 49, 0.28)'
  },
  modalCard: {
    minHeight: '56%',
    maxHeight: '92%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg
  },
  modalHandle: {
    width: 42,
    height: 5,
    borderRadius: radius.pill,
    alignSelf: 'center',
    backgroundColor: colors.border,
    marginBottom: spacing.sm
  },
  modalTitle: {
    color: colors.textPrimary,
    fontSize: typography.h3,
    fontWeight: '800',
    marginBottom: spacing.xs
  },
  modalSubTitle: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    marginBottom: spacing.sm
  },
  modalAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm
  },
  modalAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.mintStrong
  },
  modalAvatarMeta: {
    flex: 1
  },
  modalAvatarTitle: {
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: typography.body
  },
  modalAvatarSub: {
    color: colors.textSecondary,
    fontSize: typography.caption
  },
  inputLabel: {
    color: colors.textPrimary,
    fontSize: typography.caption,
    fontWeight: '700',
    marginBottom: spacing.xs,
    marginTop: spacing.sm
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
  multiInput: {
    minHeight: 100,
    paddingTop: spacing.sm
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md
  },
  flexButton: {
    flex: 1
  },
  statDetailList: {
    maxHeight: 320,
    marginVertical: spacing.sm
  },
  statDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    paddingVertical: spacing.xs
  },
  statDetailDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
    backgroundColor: colors.primary
  },
  statDetailText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: typography.caption,
    lineHeight: 18
  }
});
