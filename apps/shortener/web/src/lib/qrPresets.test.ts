import { describe, expect, it } from 'bun:test'
import {
  DEFAULT_QR_CONFIG,
  QR_CORNER_OPTIONS,
  QR_DOT_OPTIONS,
  QR_THEMES,
  buildQrStylingOptions,
  resolveQrLogoImage,
} from './qrPresets'

describe('qrPresets', () => {
  it('exposes the 3 theme presets (light, purple, dark)', () => {
    expect(Object.keys(QR_THEMES)).toEqual(['light', 'purple', 'dark'])
    expect(QR_THEMES.light.bg).toBe('#ffffff')
    expect(QR_THEMES.purple.fg).toBe('#6b21a8')
    expect(QR_THEMES.dark.bg).toBe('#09090b')
  })

  it('exposes dot and corner customization options', () => {
    expect(QR_DOT_OPTIONS.map((o) => o.id)).toEqual([
      'square',
      'rounded',
      'dots',
      'classy-rounded',
    ])
    expect(QR_CORNER_OPTIONS.map((o) => o.id)).toEqual([
      'square',
      'extra-rounded',
      'dot',
    ])
  })

  it('builds options with high error correction and hidden dots behind logo', () => {
    const opts = buildQrStylingOptions(
      'https://go.elanodev.com.br/easybus',
      {
        ...DEFAULT_QR_CONFIG,
        theme: 'purple',
        dotType: 'dots',
        cornerType: 'extra-rounded',
        logoPreset: 'elano',
      },
      220,
    )
    expect(opts.width).toBe(220)
    expect(opts.height).toBe(220)
    expect(opts.data).toBe('https://go.elanodev.com.br/easybus')
    expect(opts.qrOptions?.errorCorrectionLevel).toBe('H')
    expect(opts.dotsOptions?.type).toBe('dots')
    expect(opts.dotsOptions?.color).toBe(QR_THEMES.purple.fg)
    expect(opts.backgroundOptions?.color).toBe(QR_THEMES.purple.bg)
    expect(opts.cornersSquareOptions?.type).toBe('extra-rounded')
    expect(opts.imageOptions?.hideBackgroundDots).toBe(true)
    expect(opts.image).toStartWith('data:image/svg+xml')
  })

  it('omits image when logoPreset is none', () => {
    const image = resolveQrLogoImage({
      ...DEFAULT_QR_CONFIG,
      logoPreset: 'none',
    })
    expect(image).toBeUndefined()
  })

  it('uses customLogoDataUrl when logoPreset is custom', () => {
    const customUrl = 'data:image/png;base64,iVBORw0KGgo='
    expect(
      resolveQrLogoImage({
        ...DEFAULT_QR_CONFIG,
        logoPreset: 'custom',
        customLogoDataUrl: customUrl,
      }),
    ).toBe(customUrl)
  })
})
