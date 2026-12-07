import { Platform } from 'react-native';

export const liquidSurfaceProps = Platform.OS === 'web' ? { dataSet: { liquidSurface: 'true' } } : {};
export const fieldFrameProps = Platform.OS === 'web' ? { dataSet: { fieldFrame: 'true' } } : {};
export const liquidChromeProps = Platform.OS === 'web' ? { dataSet: { liquidChrome: 'true' } } : {};
export const liquidAccentChromeProps = Platform.OS === 'web' ? { dataSet: { liquidChrome: 'accent' } } : {};
export const liquidRowProps = Platform.OS === 'web' ? { dataSet: { liquidRow: 'true' } } : {};
export const liquidBackdropProps = Platform.OS === 'web' ? { dataSet: { liquidBackdrop: 'true' } } : {};

export function liquidModeProps(mode: 'light' | 'dark') {
  return Platform.OS === 'web' ? { dataSet: { liquidGloss: mode } } : {};
}

export function liquidFillProps(fill: 'strong' | 'brand' | 'danger') {
  return Platform.OS === 'web' ? { dataSet: { liquidFill: fill } } : {};
}
