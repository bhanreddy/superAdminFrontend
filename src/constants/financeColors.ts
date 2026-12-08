import type { ThemeColors } from './theme';

export const financeColors = {
  light: {
    background: '#F2F6F5', surface: '#FFFFFF', card: '#FFFFFF', elevated: '#FFFFFF',
    border: '#D8E4E0', borderSubtle: '#E6EEEB', divider: '#E6EEEB',
    textPrimary: '#142B35', textSecondary: '#435E66', textTertiary: '#526D74',
    primary: '#09664F', primaryFill: '#09664F', primaryHover: '#084F3F',
    primaryMuted: '#E3F2EB', primaryDim: '#D5EBE2', inputBg: '#F8FBFA',
    hover: '#EDF6F2', active: '#DEEEE7', focus: '#09664F',
    info: '#285E87', infoDim: '#E5F0F7', success: '#09664F', successDim: '#E3F2EB',
    warning: '#875019', warningDim: '#FFF0D6', error: '#A63045', errorDim: '#FDE9ED',
    clayBorderColor: '#D8E4E0',
  },
  dark: {
    background: '#101A21', surface: '#17262F', card: '#17262F', elevated: '#1D303A',
    border: '#30454D', borderSubtle: '#263B43', divider: '#263B43',
    textPrimary: '#EEF7F5', textSecondary: '#B7CCC9', textTertiary: '#9BB2B0',
    primary: '#9DE4CB', primaryFill: '#18745C', primaryHover: '#13654F',
    primaryMuted: '#213D3A', primaryDim: '#274944', inputBg: '#122028',
    hover: '#213942', active: '#28454C', focus: '#9DE4CB',
    info: '#9BC5F3', infoDim: '#263D54', success: '#9DE4CB', successDim: '#213D3A',
    warning: '#F4C782', warningDim: '#473824', error: '#FFA4B1', errorDim: '#482D38',
    clayBorderColor: '#30454D',
  },
} satisfies Record<'light' | 'dark', Partial<ThemeColors>>;
