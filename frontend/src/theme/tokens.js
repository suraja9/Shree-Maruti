// Each colour has one job, so it means something when it appears:
// navy (primary) = brand and the main action; red = danger, plus one brand accent line;
// green (success) = only "paid" / done; amber (warning) = only things that need attention.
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
  // At least 4.5:1 on background/surface, so small grey text stays readable outdoors.
  secondaryText: '#5C6B80',
  // Icons and placeholders only (3:1); text that must be read uses secondaryText.
  mutedText: '#7B8799',
  border: '#D5DFEE',
  borderStrong: '#B8C7DD',
};

// Six text sizes and three weights. Pick from these instead of adding new numbers.
// (InvoicePreviewDocument keeps its own small sizes: it mirrors the printed A4 invoice.)
export const fonts = {
  caption: 11,
  small: 12,
  body: 14,
  title: 16,
  heading: 20,
  display: 26,
  regular: '400',
  semibold: '600',
  bold: '700',
};

// One speed for every screen animation (ms), so the app moves the same way everywhere.
// reduced: the phone's "remove animations" setting is on (App.js keeps it current).
export const motion = {
  duration: 250,
  reduced: false,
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
