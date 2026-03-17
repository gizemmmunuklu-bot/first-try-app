import { CreatorItem } from '../../components/ui/CreatorCard';

export const homeStats = [
  { key: 'campaigns', icon: 'bullhorn-variant-outline' as const, label: 'Aktif Kampanyalar', value: 3 },
  { key: 'applications', icon: 'account-multiple-outline' as const, label: 'Gelen Başvurular', value: 8 },
  { key: 'offers', icon: 'clock-outline' as const, label: 'Bekleyen Teklifler', value: 2 }
];

export type HomeActivityItem = {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  status: string;
  actionLabel: string;
};

export const recentActivities: HomeActivityItem[] = [
  {
    id: 'a1',
    title: 'Zeynep K. başvurusu geldi',
    subtitle: 'YouTube kampanyası',
    time: '5 dk önce',
    status: 'Yeni başvuru',
    actionLabel: 'Başvuruları İncele'
  },
  {
    id: 'a2',
    title: 'Ali Demir teklif gönderdi',
    subtitle: '20.000 TL · Teknoloji videosu',
    time: '42 dk önce',
    status: 'Teklif bekliyor',
    actionLabel: 'Teklifleri Gör'
  },
  {
    id: 'a3',
    title: 'İlkbahar kampanyası yayında',
    subtitle: '3 saat önce',
    time: '3 saat',
    status: 'Yayında',
    actionLabel: 'Kampanyaya Git'
  },
  {
    id: 'a4',
    title: 'Elif Yılmaz ile iş birliği başlatıldı',
    subtitle: 'Instagram Reels kampanyası',
    time: 'Dün',
    status: 'Planlandı',
    actionLabel: 'İçerik Planını Aç'
  },
  {
    id: 'a5',
    title: 'Kış sezonu bütçe güncellendi',
    subtitle: '35.000 TL · Çoklu platform',
    time: '2 gün önce',
    status: 'Güncellendi',
    actionLabel: 'Bütçe Detaylarını Aç'
  }
];

export type SuggestedCreatorItem = {
  id: string;
  name: string;
  category: string;
  followers: string;
  avatarUrl: string;
  verified: boolean;
  platforms: string;
  responseTime: string;
  budget: string;
};

export const suggestedCreators: SuggestedCreatorItem[] = [
  {
    id: 's1',
    name: 'Elif Yılmaz',
    category: 'Moda & Stil',
    followers: '67K',
    avatarUrl: 'https://ui-avatars.com/api/?name=Elif+Yilmaz&background=E7F7ED&color=1F3A2F&size=180',
    verified: true,
    platforms: 'Instagram, TikTok',
    responseTime: '1 saat',
    budget: '10.000 - 16.000 TL'
  },
  {
    id: 's2',
    name: 'Yusuf M.',
    category: 'Teknoloji',
    followers: '120K',
    avatarUrl: 'https://ui-avatars.com/api/?name=Yusuf+M&background=E7F7ED&color=1F3A2F&size=180',
    verified: true,
    platforms: 'YouTube, TikTok',
    responseTime: '2 saat',
    budget: '18.000 - 26.000 TL'
  },
  {
    id: 's3',
    name: 'Deniz Ö.',
    category: 'Oyun',
    followers: '89K',
    avatarUrl: 'https://ui-avatars.com/api/?name=Deniz+O&background=E7F7ED&color=1F3A2F&size=180',
    verified: false,
    platforms: 'Twitch, YouTube',
    responseTime: '3 saat',
    budget: '12.000 - 22.000 TL'
  },
  {
    id: 's4',
    name: 'Buse A.',
    category: 'Güzellik',
    followers: '54K',
    avatarUrl: 'https://ui-avatars.com/api/?name=Buse+A&background=E7F7ED&color=1F3A2F&size=180',
    verified: true,
    platforms: 'Instagram, YouTube',
    responseTime: '4 saat',
    budget: '9.000 - 14.000 TL'
  },
  {
    id: 's5',
    name: 'Mert K.',
    category: 'Fitness',
    followers: '142K',
    avatarUrl: 'https://ui-avatars.com/api/?name=Mert+K&background=E7F7ED&color=1F3A2F&size=180',
    verified: true,
    platforms: 'Instagram, TikTok',
    responseTime: '2 saat',
    budget: '16.000 - 24.000 TL'
  }
];

export const creators: CreatorItem[] = [
  {
    id: 'c1',
    name: 'Zeynep Kılıç',
    avatarUrl: 'https://ui-avatars.com/api/?name=Zeynep+Kilic&background=E7F7ED&color=1F3A2F&size=180',
    platforms: ['Instagram', 'TikTok'],
    category: 'Moda · Güzellik',
    city: 'İstanbul',
    followers: '50K - 200K',
    budget: '15.000 - 20.000 TL',
    responseTime: '2 saat',
    verified: true,
    favorite: true
  },
  {
    id: 'c2',
    name: 'Deniz Özkan',
    avatarUrl: 'https://ui-avatars.com/api/?name=Deniz+Ozkan&background=E7F7ED&color=1F3A2F&size=180',
    platforms: ['YouTube', 'TikTok'],
    category: 'Oyun · Teknoloji',
    city: 'Ankara',
    followers: '100K - 500K',
    budget: '25.000 - 40.000 TL',
    responseTime: '5 saat',
    verified: true,
    favorite: false
  },
  {
    id: 'c3',
    name: 'Elif Yılmaz',
    avatarUrl: 'https://ui-avatars.com/api/?name=Elif+Yilmaz&background=E7F7ED&color=1F3A2F&size=180',
    platforms: ['Instagram', 'TikTok'],
    category: 'Moda · Seyahat',
    city: 'İzmir',
    followers: '20K - 250K',
    budget: '10.000 - 15.000 TL',
    responseTime: '1 saat',
    verified: true,
    favorite: false
  }
];

export const exploreHighlights = [
  {
    id: 'h1',
    name: 'Yusuf Mete',
    detail: 'Teknoloji Influencer, İlanı',
    price: '0.000 - 15.000 TL',
    time: '02:18'
  },
  {
    id: 'h2',
    name: 'Zeynep Kılıç',
    detail: 'Instagram, TikTok',
    price: '4.000 - 6.000 TL',
    time: '1 gün'
  },
  {
    id: 'h3',
    name: 'Deniz Özkan',
    detail: 'Instagram, TikTok',
    price: '20.000 - 26.000 TL',
    time: '20:30'
  }
];

export const profileStats = [
  { key: 'views', label: 'Profil Görüntüleme', value: 237 },
  { key: 'offers', label: 'Gelen Teklif', value: 23 },
  { key: 'accepted', label: 'Kabul Edilen İş', value: 8 }
];
