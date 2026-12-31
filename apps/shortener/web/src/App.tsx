import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { QrModal } from './components/QrModal'
import { QrStudio } from './components/QrStudio'
import { downloadQrCode } from './lib/qrDownload'
import {
  SHORT_DOMAIN,
  createShortLink,
  formatShortDisplay,
  loadLinks,
  saveLinks,
  type ShortLink,
} from './lib/links'
import { DEFAULT_QR_CONFIG, type QrConfig } from './lib/qrPresets'
import './App.css'

export function App() {
  const [links, setLinks] = useState<ShortLink[]>(() => loadLinks())
  const [activeId, setActiveId] = useState<string>('')
  const [urlInput, setUrlInput] = useState('')
  const [aliasInput, setAliasInput] = useState('')
  const [aliasOpen, setAliasOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [shakeTick, setShakeTick] = useState(0)

  const [qrConfig, setQrConfig] = useState<QrConfig>(DEFAULT_QR_CONFIG)
  const [qrModalOpen, setQrModalOpen] = useState(false)

  const [copyState, setCopyState] = useState<'idle' | 'copied'>('idle')
  const [copySwapping, setCopySwapping] = useState(false)
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)

  const copySwapTimerRef = useRef<number | null>(null)
  const copyResetTimerRef = useRef<number | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const activeLink = links.find((item) => item.id === activeId) ?? links[0]

  useEffect(() => {
    saveLinks(links)
  }, [links])

  useEffect(() => {
    return () => {
      if (copySwapTimerRef.current) window.clearTimeout(copySwapTimerRef.current)
      if (copyResetTimerRef.current) window.clearTimeout(copyResetTimerRef.current)
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message })
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
    }, 2400)
  }, [])

  function triggerCopyLabel(next: 'idle' | 'copied') {
    setCopySwapping(true)
    if (copySwapTimerRef.current) window.clearTimeout(copySwapTimerRef.current)
    copySwapTimerRef.current = window.setTimeout(() => {
      setCopyState(next)
      setCopySwapping(false)
    }, 115)
  }

  async function handleCopy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = url
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      textarea.remove()
    }

    triggerCopyLabel('copied')
    showToast('Link copiado')

    if (copyResetTimerRef.current) window.clearTimeout(copyResetTimerRef.current)
    copyResetTimerRef.current = window.setTimeout(() => {
      triggerCopyLabel('idle')
    }, 1800)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = createShortLink(
      { url: urlInput, alias: aliasOpen ? aliasInput : '' },
      links,
    )

    if (!result.ok) {
      setFormError(result.error)
      setShakeTick((tick) => tick + 1)
      return
    }

    setFormError(null)
    setLinks((prev) => [result.link, ...prev].slice(0, 12))
    setActiveId(result.link.id)
    setUrlInput('')
    setAliasInput('')
    setAliasOpen(false)
    setCopyState('idle')
    showToast(`Criado: ${formatShortDisplay(result.link.code)}`)
  }

  function handleSelectLink(id: string) {
    if (id === activeLink.id) return
    setActiveId(id)
    setCopyState('idle')
  }

  async function handleDownload(extension: 'svg' | 'png') {
    await downloadQrCode(activeLink.shortUrl, qrConfig, activeLink.code, extension)
    showToast(`QR Code baixado em ${extension.toUpperCase()}`)
  }

  const activeDisplay = formatShortDisplay(activeLink.code)

  return (
    <div className="page-shell">
      <header className="site-header">
        <a href="https://elanodev.com.br" className="brand-logo" target="_blank" rel="noopener noreferrer">
          elano<span>.dev</span>
        </a>
        <div className="header-right">
          <span className="domain-chip">{SHORT_DOMAIN}</span>
        </div>
      </header>

      <main className="main-stage">
        <section className="hero">
          <h1 className="hero-title">
            Links curtos, rápidos e com QR Code personalizado
          </h1>
          <p className="hero-subtitle">
            Cole uma URL longa para gerar um link curto e ajustar cores, formato dos pontos e ícone central do QR Code direto no navegador.
          </p>

          <form
            className="cmd-wrapper"
            onSubmit={handleSubmit}
            noValidate
          >
            <div
              key={shakeTick}
              className={`cmd-bar${formError ? ' is-invalid error-shake' : ''}`}
            >
              <svg
                className="cmd-icon"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <input
                type="url"
                inputMode="url"
                className="cmd-input"
                placeholder="https://sua-url-longa.com.br/pagina"
                aria-label="URL longa para encurtar"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value)
                  if (formError) setFormError(null)
                }}
              />
              <button type="submit" className="btn btn-purple cmd-submit">
                Encurtar
              </button>
            </div>

            <div className="cmd-meta">
              <button
                type="button"
                className="alias-toggle"
                aria-expanded={aliasOpen}
                aria-controls="alias-drawer"
                onClick={() => setAliasOpen((prev) => !prev)}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d={aliasOpen ? 'M5 12h14' : 'M12 5v14M5 12h14'} />
                </svg>
                {aliasOpen ? 'Ocultar apelido' : 'Apelido personalizado (opcional)'}
              </button>

              {formError && (
                <p className="field-error" role="alert">
                  {formError}
                </p>
              )}
            </div>

            <div
              id="alias-drawer"
              className={`drawer${aliasOpen ? ' is-open alias-spaced' : ''}`}
              aria-hidden={!aliasOpen}
            >
              <div className="drawer-inner">
                <div className="alias-field">
                  <span className="alias-prefix">{SHORT_DOMAIN}/</span>
                  <input
                    type="text"
                    className="alias-input"
                    placeholder="meu-link"
                    aria-label="Apelido personalizado"
                    tabIndex={aliasOpen ? 0 : -1}
                    value={aliasInput}
                    onChange={(e) => {
                      setAliasInput(e.target.value)
                      if (formError) setFormError(null)
                    }}
                  />
                </div>
              </div>
            </div>
          </form>
        </section>

        <section className="result-stage" aria-label="Link ativo e QR Code">
          <div className="result-info">
            <div key={activeLink.id} className="pop-in">
              <div className="short-heading-row">
                <a
                  href={activeLink.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="short-url-display"
                >
                  {SHORT_DOMAIN}/<span>{activeLink.code}</span>
                </a>
                <span className="clicks-badge">
                  ▲ {activeLink.clicks} {activeLink.clicks === 1 ? 'clique' : 'cliques'}
                </span>
              </div>

              <p className="original-url" title={activeLink.originalUrl}>
                {activeLink.originalUrl}
              </p>
            </div>

            <div className="result-actions">
              <button
                type="button"
                className={`btn btn-primary-light${copySwapping ? ' is-swapping' : ''}${copyState === 'copied' ? ' is-copied' : ''}`}
                onClick={() => handleCopy(activeLink.shortUrl)}
              >
                <span className="swap-label">
                  {copyState === 'copied' ? (
                    <>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                      Copiado
                    </>
                  ) : (
                    <>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect x="9" y="9" width="13" height="13" rx="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                      Copiar link
                    </>
                  )}
                </span>
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setQrModalOpen(true)}
              >
                Ampliar QR
              </button>
            </div>

            <p className="client-note">
              Prévia local salva no navegador. O QR Code é gerado 100% no cliente para exportação em SVG e PNG sem custo de servidor.
            </p>
          </div>

          <QrStudio
            shortUrl={activeLink.shortUrl}
            code={activeLink.code}
            config={qrConfig}
            onChange={setQrConfig}
            onExpand={() => setQrModalOpen(true)}
            onDownload={handleDownload}
          />
        </section>

        <section className="recent-strip" aria-label="Links recentes">
          <span className="recent-label">Recentes</span>
          <div className="recent-pills">
            {links.map((item) => {
              const isCurrent = item.id === activeLink.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`recent-pill${isCurrent ? ' is-active' : ''}`}
                  aria-pressed={isCurrent}
                  onClick={() => handleSelectLink(item.id)}
                >
                  /{item.code}
                </button>
              )
            })}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        go.elanodev.com.br — Parte do ecossistema elano.dev
      </footer>

      <QrModal
        open={qrModalOpen}
        shortUrl={activeLink.shortUrl}
        displayUrl={activeDisplay}
        config={qrConfig}
        onClose={() => setQrModalOpen(false)}
        onDownload={handleDownload}
      />

      {toast && (
        <div key={toast.id} className="toast" role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </div>
  )
}

export default App
