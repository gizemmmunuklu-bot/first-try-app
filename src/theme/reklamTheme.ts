export const colors = {
  bg: '#F3F7F5',
  surface: '#FFFFFF',
  surfaceSoft: '#F6FBF8',
  textPrimary: '#123C31',
  textSecondary: '#5D7A71',
  border: '#D9E7E0',
  borderSoft: '#E5EFEA',
  primary: '#32B768',
  primaryDark: '#1F8A55',
  mint: '#E9F7EF',
  mintStrong: '#CDEFD9',
  danger: '#E06464',
  warning: '#F2A33A'
} as const;

export const spacing = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  pill: 999
} as const;

export const shadow = {
  card: {
    shadowColor: '#123C31',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2
  }
} as const;

export const typography = {
  h1: 30,
  h2: 22,
  h3: 18,
  body: 14,
  caption: 12
} as const;

export type AppTabKey = 'home' | 'explore' | 'swipe' | 'profile';

export const tabItems: { key: AppTabKey; label: string; icon: string }[] = [
  { key: 'home', label: 'Anasayfa', icon: 'home-variant-outline' },
  { key: 'explore', label: 'Keşfet', icon: 'compass-outline' },
  { key: 'swipe', label: 'Kaydır', icon: 'swap-vertical' },
  { key: 'profile', label: 'Profil', icon: 'account-outline' }
];
