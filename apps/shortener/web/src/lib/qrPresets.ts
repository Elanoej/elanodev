import type { CornerSquareType, DotType, Options } from 'qr-code-styling'

export type QrThemeId = 'light' | 'purple' | 'dark'
export type QrDotType = Extract<DotType, 'square' | 'rounded' | 'dots' | 'classy-rounded'>
export type QrCornerType = Extract<CornerSquareType, 'square' | 'extra-rounded' | 'dot'>
export type QrLogoPresetId = 'none' | 'elano' | 'link' | 'custom'

export interface QrTheme {
  id: QrThemeId
  label: string
  fg: string
  bg: string
  cornerFg: string
  swatch: string
}

export interface QrConfig {
  theme: QrThemeId
  dotType: QrDotType
  cornerType: QrCornerType
  logoPreset: QrLogoPresetId
  customLogoDataUrl?: string
}

export const QR_THEMES: Record<QrThemeId, QrTheme> = {
  light: {
    id: 'light',
    label: 'Claro',
    fg: '#09090b',
    bg: '#ffffff',
    cornerFg: '#09090b',
    swatch: '#ffffff',
  },
  purple: {
    id: 'purple',
    label: 'Roxo',
    fg: '#6b21a8',
    bg: '#faf5ff',
    cornerFg: '#581c87',
    swatch: '#9333ea',
  },
  dark: {
    id: 'dark',
    label: 'Escuro',
    fg: '#e9d5ff',
    bg: '#09090b',
    cornerFg: '#c084fc',
    swatch: '#18181b',
  },
}

export const QR_DOT_OPTIONS: Array<{ id: QrDotType; label: string }> = [
  { id: 'square', label: 'Quadrado' },
  { id: 'rounded', label: 'Arredondado' },
  { id: 'dots', label: 'Bolinhas' },
  { id: 'classy-rounded', label: 'Classy' },
]

export const QR_CORNER_OPTIONS: Array<{ id: QrCornerType; label: string }> = [
  { id: 'square', label: 'Reto' },
  { id: 'extra-rounded', label: 'Suave' },
  { id: 'dot', label: 'Circular' },
]

export const QR_LOGO_PRESETS: Array<{ id: Exclude<QrLogoPresetId, 'custom'>; label: string }> = [
  { id: 'none', label: 'Nenhum' },
  { id: 'elano', label: 'elano.dev' },
  { id: 'link', label: 'Link' },
]

export const DEFAULT_QR_CONFIG: QrConfig = {
  theme: 'light',
  dotType: 'rounded',
  cornerType: 'extra-rounded',
  logoPreset: 'none',
}

export const MAX_LOGO_BYTES = 2 * 1024 * 1024

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function buildPresetSvg(preset: 'elano' | 'link', fg: string, bg: string): string {
  if (preset === 'elano') {
    return svgToDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">` +
        `<rect x="4" y="4" width="88" height="88" rx="22" fill="${bg}" stroke="${fg}" stroke-width="4"/>` +
        `<text x="48" y="61" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="38" font-weight="700" fill="${fg}">e.</text>` +
        `</svg>`,
    )
  }

  return svgToDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">` +
      `<rect x="4" y="4" width="88" height="88" rx="22" fill="${bg}" stroke="${fg}" stroke-width="4"/>` +
      `<g transform="translate(24 24)" fill="none" stroke="${fg}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">` +
      `<path d="M20 26a10 10 0 0 0 15.08 1.08l6-6a10 10 0 0 0-14.14-14.14l-3.44 3.42"/>` +
      `<path d="M28 22a10 10 0 0 0-15.08-1.08l-6 6a10 10 0 0 0 14.14 14.14l3.42-3.42"/>` +
      `</g></svg>`,
  )
}

export function resolveQrLogoImage(config: QrConfig): string | undefined {
  if (config.logoPreset === 'none') return undefined
  if (config.logoPreset === 'custom') return config.customLogoDataUrl
  const theme = QR_THEMES[config.theme]
  return buildPresetSvg(config.logoPreset, theme.fg, theme.bg)
}

export function buildQrStylingOptions(
  data: string,
  config: QrConfig,
  size: number,
): Options {
  const theme = QR_THEMES[config.theme]
  const image = resolveQrLogoImage(config)
  const cornerDotType = config.cornerType === 'square' ? 'square' : 'dot'

  return {
    width: size,
    height: size,
    type: 'svg',
    data,
    margin: 8,
    qrOptions: {
      errorCorrectionLevel: 'H',
    },
    dotsOptions: {
      color: theme.fg,
      type: config.dotType,
    },
    cornersSquareOptions: {
      color: theme.cornerFg,
      type: config.cornerType,
    },
    cornersDotOptions: {
      color: theme.cornerFg,
      type: cornerDotType,
    },
    backgroundOptions: {
      color: theme.bg,
    },
    image,
    imageOptions: {
      hideBackgroundDots: true,
      imageSize: 0.34,
      margin: 4,
      crossOrigin: 'anonymous',
    },
  }
}
