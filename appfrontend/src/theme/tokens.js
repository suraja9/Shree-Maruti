export const colors = {
  primary: '#173B78',
  primaryDark: '#102A56',
  primarySoft: '#EBF0F8',
  brandRed: '#D7192D',
  brandRedSoft: '#FCEBEE',
  background: '#E8EEF6',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5FB',
  success: '#16804A',
  successSoft: '#E8F5EE',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  text: '#1E293B',
  secondaryText: '#64748B',
  mutedText: '#94A3B8',
  border: '#D5DFEE',
  borderStrong: '#B8C7DD',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
};

export const typography = {
  h1: { fontSize: 22, fontWeight: '700', color: colors.text },
  h2: { fontSize: 18, fontWeight: '700', color: colors.text },
  h3: { fontSize: 15, fontWeight: '700', color: colors.text },
  body: { fontSize: 14, fontWeight: '400', color: colors.text },
  bodyStrong: { fontSize: 14, fontWeight: '600', color: colors.text },
  caption: { fontSize: 12, fontWeight: '400', color: colors.secondaryText },
  captionStrong: { fontSize: 12, fontWeight: '600', color: colors.secondaryText },
  micro: { fontSize: 11, fontWeight: '600', color: colors.secondaryText },
};

export const shadows = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 3,
  },
  floating: {
    shadowColor: '#173B78',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
};
