import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  MAX_LOGO_BYTES,
  QR_CORNER_OPTIONS,
  QR_DOT_OPTIONS,
  QR_LOGO_PRESETS,
  QR_THEMES,
  type QrConfig,
  type QrCornerType,
  type QrDotType,
  type QrLogoPresetId,
  type QrThemeId,
} from '../lib/qrPresets'
import { QrCanvas } from './QrCanvas'

interface QrStudioProps {
  shortUrl: string
  code: string
  config: QrConfig
  onChange: (next: QrConfig) => void
  onExpand: () => void
  onDownload: (extension: 'svg' | 'png') => void
}

export function QrStudio({
  shortUrl,
  code,
  config,
  onChange,
  onExpand,
  onDownload,
}: QrStudioProps) {
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const updateTimerRef = useRef<number | null>(null)

  const configKey = `${shortUrl}|${config.theme}|${config.dotType}|${config.cornerType}|${config.logoPreset}|${config.customLogoDataUrl ? '1' : '0'}`
  const prevKeyRef = useRef(configKey)

  useEffect(() => {
    if (prevKeyRef.current === configKey) return
    prevKeyRef.current = configKey
    setIsUpdating(true)
    if (updateTimerRef.current) window.clearTimeout(updateTimerRef.current)
    updateTimerRef.current = window.setTimeout(() => {
      setIsUpdating(false)
    }, 150)
  }, [configKey])

  useEffect(() => {
    return () => {
      if (updateTimerRef.current) window.clearTimeout(updateTimerRef.current)
    }
  }, [])

  function setTheme(theme: QrThemeId) {
    onChange({ ...config, theme })
  }

  function setDotType(dotType: QrDotType) {
    onChange({ ...config, dotType })
  }

  function setCornerType(cornerType: QrCornerType) {
    onChange({ ...config, cornerType })
  }

  function setLogoPreset(logoPreset: Exclude<QrLogoPresetId, 'custom'>) {
    setLogoError(null)
    onChange({ ...config, logoPreset })
  }

  function handleLogoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setLogoError('Envie uma imagem válida (PNG, JPG, WebP ou SVG).')
      return
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('A imagem deve ter no máximo 2 MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoError(null)
        onChange({
          ...config,
          logoPreset: 'custom',
          customLogoDataUrl: reader.result,
        })
      }
    }
    reader.onerror = () => {
      setLogoError('Não foi possível ler o arquivo selecionado.')
    }
    reader.readAsDataURL(file)
  }

  return (
    <aside className="qr-studio" aria-label="Estúdio de QR Code">
      <div className="qr-studio-head">
        <span>QR Code</span>
        <span className="qr-code-tag">/{code}</span>
      </div>

      <button
        type="button"
        className={`qr-preview-btn qr-theme-${config.theme} qr-reveal${isUpdating ? ' is-updating' : ''}`}
        onClick={onExpand}
        aria-label={`Ampliar QR Code de ${shortUrl}`}
      >
        <QrCanvas data={shortUrl} config={config} size={172} className="qr-mount" />
        <span className="qr-expand-hint">Clique para ampliar</span>
      </button>

      <div className="qr-theme-group" role="group" aria-label="Cor do QR Code">
        {(Object.keys(QR_THEMES) as QrThemeId[]).map((themeId) => {
          const theme = QR_THEMES[themeId]
          const active = config.theme === themeId
          return (
            <button
              key={themeId}
              type="button"
              className={`seg-btn${active ? ' is-active' : ''}`}
              aria-pressed={active}
              onClick={() => setTheme(themeId)}
            >
              <span
                className="theme-dot"
                style={{ background: theme.swatch }}
                aria-hidden="true"
              />
              {theme.label}
            </button>
          )
        })}
      </div>

      <button
        type="button"
        className="customize-toggle"
        aria-expanded={customizeOpen}
        aria-controls="qr-customize-panel"
        onClick={() => setCustomizeOpen((prev) => !prev)}
      >
        <span>Personalizar QR</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`chevron${customizeOpen ? ' is-open' : ''}`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div
        id="qr-customize-panel"
        className={`drawer${customizeOpen ? ' is-open' : ''}`}
        aria-hidden={!customizeOpen}
      >
        <div className="drawer-inner customize-fields">
          <div className="custom-block">
            <span className="custom-label">Formato dos pontos</span>
            <div className="chip-grid" role="group" aria-label="Formato dos pontos">
              {QR_DOT_OPTIONS.map((opt) => {
                const active = config.dotType === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    tabIndex={customizeOpen ? 0 : -1}
                    className={`option-chip${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => setDotType(opt.id)}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="custom-block">
            <span className="custom-label">Estilo dos cantos</span>
            <div className="chip-grid chip-grid-3" role="group" aria-label="Estilo dos cantos">
              {QR_CORNER_OPTIONS.map((opt) => {
                const active = config.cornerType === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    tabIndex={customizeOpen ? 0 : -1}
                    className={`option-chip${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => setCornerType(opt.id)}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="custom-block">
            <span className="custom-label">Desenho ou logo no centro</span>
            <div className="chip-grid" role="group" aria-label="Desenho no centro do QR Code">
              {QR_LOGO_PRESETS.map((preset) => {
                const active = config.logoPreset === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    tabIndex={customizeOpen ? 0 : -1}
                    className={`option-chip${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => setLogoPreset(preset.id)}
                  >
                    {preset.label}
                  </button>
                )
              })}
              <button
                type="button"
                tabIndex={customizeOpen ? 0 : -1}
                className={`option-chip${config.logoPreset === 'custom' ? ' is-active' : ''}`}
                onClick={() => fileInputRef.current?.click()}
              >
                {config.logoPreset === 'custom' ? 'Trocar logo' : 'Enviar logo'}
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              tabIndex={-1}
              onChange={handleLogoUpload}
            />
            {logoError && (
              <p className="field-error" role="alert">
                {logoError}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="qr-download-row">
        <button type="button" className="btn btn-purple" onClick={() => onDownload('svg')}>
          Baixar SVG
        </button>
        <button type="button" className="btn btn-outline" onClick={() => onDownload('png')}>
          Baixar PNG
        </button>
      </div>
    </aside>
  )
}
