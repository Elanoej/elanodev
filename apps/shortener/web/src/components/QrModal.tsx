import { useEffect, useRef } from 'react'
import type { QrConfig } from '../lib/qrPresets'
import { QrCanvas } from './QrCanvas'

interface QrModalProps {
  open: boolean
  shortUrl: string
  displayUrl: string
  config: QrConfig
  onClose: () => void
  onDownload: (extension: 'svg' | 'png') => void
}

export function QrModal({
  open,
  shortUrl,
  displayUrl,
  config,
  onClose,
  onDownload,
}: QrModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null)
  const lastFocusedRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return

    lastFocusedRef.current = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      lastFocusedRef.current?.focus()
    }
  }, [open, onClose])

  return (
    <div
      className={`modal-backdrop${open ? ' is-open' : ''}`}
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-modal-title"
      >
        <div className="modal-head">
          <h2 id="qr-modal-title" className="modal-title">
            {displayUrl}
          </h2>
          <p className="modal-subtitle">
            Aponte a câmera para testar ou baixe em alta resolução.
          </p>
        </div>

        <div className={`modal-qr-frame qr-theme-${config.theme}`}>
          <QrCanvas data={shortUrl} config={config} size={248} className="qr-mount" />
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-purple"
            tabIndex={open ? 0 : -1}
            onClick={() => onDownload('svg')}
          >
            Baixar SVG
          </button>
          <button
            type="button"
            className="btn btn-outline"
            tabIndex={open ? 0 : -1}
            onClick={() => onDownload('png')}
          >
            Baixar PNG
          </button>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          className="btn btn-ghost modal-close"
          tabIndex={open ? 0 : -1}
          onClick={onClose}
        >
          Fechar
        </button>
      </div>
    </div>
  )
}
